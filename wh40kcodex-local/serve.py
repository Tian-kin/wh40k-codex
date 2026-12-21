#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
集结部队 · 本地资料库 / 轻量同步服务

用法:
    python serve.py                  # 127.0.0.1:8765，仅本机可访问
    python serve.py --port 9000      # 指定端口
    python serve.py --no-open        # 不自动打开浏览器
    python serve.py --host 0.0.0.0   # 允许局域网内手机/其他电脑访问（注意先改密码）

说明:
    - 静态页面与数据都在本目录。
    - 数据文件: data/store.json（由 data/seed.json 初始化），修改后自动原子写盘。
    - 管理员密码: 环境变量 SC_ADMIN_PASSWORD > config.json 的 adminPassword > 默认 sc-tmg-admin。
    - 实时同步: /api/events 提供 Server-Sent Events，数据保存后推送给所有已打开页面。
    - 安全: 静态文件服务屏蔽 config.json 与 data/ 目录，避免密码与源数据被直接下载。
"""
import argparse
import copy
import http.server
import json
import os
import queue
import re
import secrets
import socketserver
import sys
import threading
import time
import urllib.parse
import webbrowser

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
STORE_FILE = os.path.join(DATA_DIR, "store.json")
SEED_FILE = os.path.join(DATA_DIR, "seed.json")
LEGACY_SEED = os.path.join(BASE_DIR, "docs", "offline-cards.json")
CONFIG_FILE = os.path.join(BASE_DIR, "config.json")

UNIT_ALLOWED = {"zh", "name", "utz", "cr", "sm", "lg", "st", "w", "a"}
TACTIC_ALLOWED = {"zh", "name", "cost", "res", "uniq", "slots"}
INT_FIELDS = {"cr", "cost", "res"}


def _now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def _read_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_json_atomic(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def load_config():
    cfg = {}
    if os.path.isfile(CONFIG_FILE):
        try:
            cfg = _read_json(CONFIG_FILE)
        except Exception:
            cfg = {}
    else:
        cfg = {"adminPassword": "sc-tmg-admin"}
        try:
            _write_json_atomic(CONFIG_FILE, cfg)
        except Exception:
            pass
    password = os.environ.get("SC_ADMIN_PASSWORD") or cfg.get("adminPassword") or "sc-tmg-admin"
    return {"password": str(password), "source": "env" if os.environ.get("SC_ADMIN_PASSWORD") else "config"}


def _clean_patch(kind, patch):
    if not isinstance(patch, dict):
        raise ValueError("patch 必须是对象")
    allowed = UNIT_ALLOWED if kind == "unit" else TACTIC_ALLOWED
    for k in patch:
        if k not in allowed:
            raise ValueError("不允许修改字段: %s" % k)
    return patch


def _merge_numeric(base, patch, fields):
    if not isinstance(base, dict) or not isinstance(patch, dict):
        raise ValueError("字段格式错误")
    for k, v in patch.items():
        if k not in fields:
            raise ValueError("不允许修改字段: %s" % k)
        if isinstance(v, bool):
            raise ValueError("字段必须是数字: %s" % k)
        try:
            base[k] = int(v)
        except Exception:
            raise ValueError("字段必须是数字: %s" % k)


def _merge_indexed(base_list, idx, sub, kind):
    if not isinstance(sub, dict):
        raise ValueError("条目格式错误")
    if idx < 0 or idx >= len(base_list):
        raise ValueError("条目索引超出范围")
    target = base_list[idx]
    if not isinstance(target, dict):
        raise ValueError("条目格式错误")
    allowed = {"cs", "cl"} if kind == "unit" else {"cs", "cl"}
    for k, v in sub.items():
        if k not in allowed:
            raise ValueError("不允许修改字段: %s" % k)
        if isinstance(v, bool):
            raise ValueError("字段必须是数字: %s" % k)
        try:
            target[k] = int(v)
        except Exception:
            raise ValueError("字段必须是数字: %s" % k)


def apply_patch(kind, item, patch):
    _clean_patch(kind, patch)
    for k, v in patch.items():
        if k in ("sm", "lg"):
            if not isinstance(item.get(k), dict):
                item[k] = {}
            _merge_numeric(item[k], v, {"m", "c", "s"})
        elif k == "st":
            if not isinstance(item.get(k), dict):
                item[k] = {}
            if not isinstance(v, dict):
                raise ValueError("st 必须是对象")
            for kk, vv in v.items():
                item[k][kk] = "" if vv is None else str(vv)
        elif k == "slots":
            if not isinstance(item.get(k), dict):
                item[k] = {}
            _merge_numeric(item[k], v, {"Core", "Elite", "Support", "Air", "Hero"})
        elif k in ("w", "a"):
            base = item.get(k)
            if not isinstance(base, list):
                raise ValueError("%s 不是数组" % k)
            if isinstance(v, list):
                for i, sub in enumerate(v):
                    if sub is None:
                        continue
                    _merge_indexed(base, i, sub, kind)
            elif isinstance(v, dict):
                for i, sub in v.items():
                    try:
                        idx = int(i)
                    except Exception:
                        raise ValueError("条目索引错误")
                    _merge_indexed(base, idx, sub, kind)
            else:
                raise ValueError("%s 格式错误" % k)
        elif k == "uniq":
            item[k] = bool(v) if not isinstance(v, str) else (v.strip().lower() in ("1", "true", "yes"))
        elif k in INT_FIELDS:
            try:
                item[k] = int(v)
            except Exception:
                raise ValueError("字段必须是数字: %s" % k)
        else:
            item[k] = "" if v is None else str(v)


_HEX_TAG_RE = re.compile(r"^[0-9A-F]{2,3}$")


def _next_tag(used):
    """分配一个未使用的分享编号：先用 01–FF，用完后用 100–FFF。00 预留表示“无”。"""
    for width, start, end in ((2, 1, 0xFF), (3, 0x100, 0xFFF)):
        pool = [format(i, "0%dX" % width) for i in range(start, end + 1)
                if format(i, "0%dX" % width) not in used]
        if pool:
            return secrets.choice(pool)
    raise ValueError("卡牌编号已用尽（最多 4095 张）")


def ensure_tags(data):
    """确保每张单位/战术卡都有稳定的十六进制分享编号。
    保留数据里已有的编号；缺失/冲突/非法的编号会重新分配。
    返回是否有改动。数据文件中的其它扩展字段原样保留。"""
    tags = data.get("tags")
    if not isinstance(tags, dict):
        tags = {}
        data["tags"] = tags
    changed = False
    used = set()
    for group, list_key in (("units", "units"), ("tactics", "tactics")):
        sub = tags.get(group)
        if not isinstance(sub, dict):
            sub = {}
            tags[group] = sub
            changed = True
        for k in list(sub.keys()):
            v = sub.get(k)
            v = v.strip().upper() if isinstance(v, str) else ""
            if v and _HEX_TAG_RE.match(v) and v != "00" and v not in used:
                sub[k] = v
                used.add(v)
            else:
                sub.pop(k)
                changed = True
        for card in data.get(list_key, []):
            if not isinstance(card, dict):
                continue
            cid = card.get("id")
            if not isinstance(cid, str) or not cid:
                continue
            if cid in sub and isinstance(sub[cid], str) and sub[cid] in used:
                continue
            tag = _next_tag(used)
            sub[cid] = tag
            used.add(tag)
            changed = True
    return changed


class DataStore:
    def __init__(self, password):
        self.password = password
        self.lock = threading.RLock()
        self.subscribers = set()
        self.sub_lock = threading.Lock()
        self.data = None
        os.makedirs(DATA_DIR, exist_ok=True)
        self._ensure_seed()
        self._load()

    def _ensure_seed(self):
        if not os.path.isfile(SEED_FILE):
            src = None
            if os.path.isfile(LEGACY_SEED):
                src = _read_json(LEGACY_SEED)
            elif os.path.isfile(STORE_FILE):
                src = _read_json(STORE_FILE)
            if src is None:
                raise RuntimeError("找不到数据种子: %s" % SEED_FILE)
            seed = copy.deepcopy(src) if isinstance(src, dict) else {}
            seed["rev"] = 1
            seed["updatedAt"] = _now()
            seed.setdefault("units", [])
            seed.setdefault("tactics", [])
            ensure_tags(seed)
            _write_json_atomic(SEED_FILE, seed)

    def _valid(self, obj):
        return isinstance(obj, dict) and isinstance(obj.get("units"), list) and isinstance(obj.get("tactics"), list)

    def _load(self):
        obj = None
        if os.path.isfile(STORE_FILE):
            try:
                obj = _read_json(STORE_FILE)
            except Exception as exc:
                print("[warn] data/store.json 损坏，尝试从 seed 恢复:", exc)
        if not self._valid(obj):
            obj = _read_json(SEED_FILE)
        if not self._valid(obj):
            raise RuntimeError("数据文件格式错误")
        if not isinstance(obj.get("rev"), int) or obj["rev"] < 1:
            obj["rev"] = 1
        if not obj.get("updatedAt"):
            obj["updatedAt"] = _now()
        if ensure_tags(obj):
            obj["rev"] = int(obj["rev"]) + 1
            obj["updatedAt"] = _now()
        self.data = obj
        self._write()

    def _write(self):
        _write_json_atomic(STORE_FILE, self.data)

    def info(self):
        with self.lock:
            return {
                "ok": True,
                "rev": self.data["rev"],
                "updatedAt": self.data.get("updatedAt", ""),
                "units": len(self.data["units"]),
                "tactics": len(self.data["tactics"]),
            }

    def snapshot(self):
        with self.lock:
            return copy.deepcopy(self.data)

    def subscribe(self):
        q = queue.Queue(maxsize=64)
        with self.sub_lock:
            self.subscribers.add(q)
        return q

    def unsubscribe(self, q):
        with self.sub_lock:
            self.subscribers.discard(q)

    def _notify(self):
        payload = json.dumps(self.info(), ensure_ascii=False)
        with self.sub_lock:
            subs = list(self.subscribers)
        for q in subs:
            try:
                q.put_nowait(payload)
            except queue.Full:
                pass

    def patch(self, kind, item_id, patch, base_rev=None):
        with self.lock:
            if base_rev is not None and int(base_rev) != self.data["rev"]:
                return None, "rev_conflict"
            items = self.data["units"] if kind == "unit" else self.data["tactics"]
            item = next((x for x in items if isinstance(x, dict) and x.get("id") == item_id), None)
            if item is None:
                return None, "not_found"
            new_data = copy.deepcopy(self.data)
            new_items = new_data["units"] if kind == "unit" else new_data["tactics"]
            new_item = next((x for x in new_items if isinstance(x, dict) and x.get("id") == item_id), None)
            try:
                apply_patch(kind, new_item, patch)
            except ValueError as exc:
                return None, str(exc)
            new_data["rev"] = int(self.data["rev"]) + 1
            new_data["updatedAt"] = _now()
            old = self.data
            self.data = new_data
            try:
                self._write()
            except Exception as exc:
                self.data = old
                return None, "写入失败: %s" % exc
            info = self.info()
        self._notify()
        return info, None

    def replace(self, new_obj):
        with self.lock:
            if not self._valid(new_obj):
                return None, "文件格式不对：需要 units 与 tactics 数组"
            # 保留所有扩展字段（tags、未来功能的数据命名空间等）。
            data = copy.deepcopy(new_obj)
            data["rev"] = int(self.data["rev"]) + 1
            data["updatedAt"] = _now()
            old_tags = self.data.get("tags") if isinstance(self.data.get("tags"), dict) else {}
            if not isinstance(data.get("tags"), dict):
                data["tags"] = {}
            for group in ("units", "tactics"):
                prev = old_tags.get(group) if isinstance(old_tags.get(group), dict) else {}
                cur = data["tags"].get(group) if isinstance(data["tags"].get(group), dict) else {}
                for cid, tag in prev.items():
                    if cid not in cur and isinstance(tag, str):
                        cur[cid] = tag
                data["tags"][group] = cur
            ensure_tags(data)
            old = self.data
            self.data = data
            try:
                self._write()
            except Exception as exc:
                self.data = old
                return None, "写入失败: %s" % exc
            info = self.info()
        self._notify()
        return info, None

    def reset(self):
        with self.lock:
            seed = _read_json(SEED_FILE)
            if not self._valid(seed):
                return None, "种子文件格式错误"
            data = copy.deepcopy(seed)
            data["rev"] = int(self.data["rev"]) + 1
            data["updatedAt"] = _now()
            ensure_tags(data)
            old = self.data
            self.data = data
            try:
                self._write()
            except Exception as exc:
                self.data = old
                return None, "写入失败: %s" % exc
            info = self.info()
        self._notify()
        return info, None


STORE = None
CONFIG = None


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        ".html": "text/html; charset=utf-8",
        ".htm": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".svg": "image/svg+xml",
        ".ico": "image/x-icon",
        ".woff": "font/woff",
        ".woff2": "font/woff2",
    })

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))
        sys.stdout.flush()

    # ---------- helpers ----------
    def _path(self):
        return urllib.parse.urlsplit(self.path).path

    def _blocked(self, path):
        if path.startswith("/data/"):
            return True
        if path in ("/config.json", "/config.json.tmp", "/serve.py", "/serve.pyc"):
            return True
        if "/.git" in path:
            return True
        return False

    def _json(self, obj, status=200, headers=None):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        te = (self.headers.get("Transfer-Encoding") or "").lower()
        if "chunked" in te:
            chunks = []
            total = 0
            while True:
                line = self.rfile.readline(65536)
                if not line:
                    raise ValueError("请求体不完整")
                try:
                    size = int(line.split(b";", 1)[0].strip(), 16)
                except Exception:
                    raise ValueError("chunked 请求格式错误")
                if size == 0:
                    while True:
                        tail = self.rfile.readline(65536)
                        if tail in (b"", b"\r\n", b"\n"):
                            break
                    break
                total += size
                if total > 64 * 1024 * 1024:
                    raise ValueError("请求体过大")
                data = self.rfile.read(size)
                if len(data) != size:
                    raise ValueError("请求体不完整")
                chunks.append(data)
                self.rfile.read(2)  # chunk 结尾 CRLF
            return b"".join(chunks)
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except Exception:
            n = 0
        if n <= 0:
            return b""
        if n > 64 * 1024 * 1024:
            raise ValueError("请求体过大")
        return self.rfile.read(n)

    def _json_body(self):
        raw = self._body()
        if not raw:
            return {}
        return json.loads(raw.decode("utf-8"))

    def _authorized(self):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return False
        token = auth[7:].strip()
        with TOKENS_LOCK:
            return token in TOKENS

    def _require_auth(self):
        if not self._authorized():
            self._json({"ok": False, "error": "未登录或登录已过期"}, 401)
            return False
        return True

    def send_head(self):
        path = self._path()
        if path.startswith("/api/"):
            # API 由 do_GET/do_POST/do_PATCH 处理；这里避免被静态文件逻辑接管
            self.send_error(404)
            return None
        if self._blocked(path):
            self.send_error(404)
            return None
        if path == "/":
            path = "/index.html"
            self.path = "/index.html"
        return super().send_head()

    # ---------- GET ----------
    def do_GET(self):
        path = self._path()
        if path.startswith("/api/"):
            return self._api_get(path)
        if path == "/":
            self.path = "/index.html"
            path = "/index.html"
        if self._blocked(path):
            return self.send_error(404)
        return super().do_GET()

    def _api_get(self, path):
        if path == "/api/info":
            return self._json(STORE.info())
        if path == "/api/data":
            return self._json(STORE.snapshot())
        if path == "/api/events":
            return self._sse()
        if path == "/api/export":
            if not self._require_auth():
                return
            data = STORE.snapshot()
            body = json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="wh40k-data.json"')
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return self._json({"ok": False, "error": "接口不存在"}, 404)

    def _sse(self):
        q = STORE.subscribe()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "close")
        self.send_header("X-Accel-Buffering", "no")
        self.close_connection = True
        self.end_headers()

        def put(text):
            self.wfile.write(text.encode("utf-8"))
            self.wfile.flush()

        try:
            put("retry: 3000\n\n")
            put("data: " + json.dumps(STORE.info(), ensure_ascii=False) + "\n\n")
            while True:
                try:
                    msg = q.get(timeout=15)
                except queue.Empty:
                    put(": ping\n\n")
                    continue
                put("data: " + msg + "\n\n")
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass
        finally:
            STORE.unsubscribe(q)

    # ---------- POST / PATCH ----------
    def do_POST(self):
        path = self._path()
        try:
            if path == "/api/login":
                return self._login()
            if path == "/api/logout":
                try:
                    self._body()
                except Exception:
                    pass
                if self._authorized():
                    tok = self.headers.get("Authorization", "")[7:].strip()
                    with TOKENS_LOCK:
                        TOKENS.pop(tok, None)
                return self._json({"ok": True})
            if path == "/api/reset":
                if not self._require_auth():
                    return
                try:
                    self._body()
                except Exception as exc:
                    return self._json({"ok": False, "error": str(exc)}, 400)
                info, err = STORE.reset()
                if err:
                    return self._json({"ok": False, "error": err}, 400)
                return self._json(info)
            if path == "/api/import":
                if not self._require_auth():
                    return
                raw = self._body()
                try:
                    obj = json.loads(raw.decode("utf-8"))
                except Exception:
                    return self._json({"ok": False, "error": "JSON 格式错误"}, 400)
                info, err = STORE.replace(obj)
                if err:
                    return self._json({"ok": False, "error": err}, 400)
                return self._json(info)
            return self._json({"ok": False, "error": "接口不存在"}, 404)
        except (ValueError, json.JSONDecodeError, UnicodeDecodeError) as exc:
            return self._json({"ok": False, "error": str(exc)}, 400)

    def do_PATCH(self):
        path = self._path()
        if not (path.startswith("/api/units/") or path.startswith("/api/tactics/")):
            return self._json({"ok": False, "error": "接口不存在"}, 404)
        if not self._require_auth():
            return
        kind = "unit" if path.startswith("/api/units/") else "tactic"
        item_id = urllib.parse.unquote(path.split("/", 4)[3] if kind == "unit" else path.split("/", 4)[3])
        try:
            body = self._json_body()
        except Exception as exc:
            return self._json({"ok": False, "error": "JSON 格式错误: %s" % exc}, 400)
        if not isinstance(body, dict):
            return self._json({"ok": False, "error": "请求格式错误"}, 400)
        patch = body.get("patch")
        if not isinstance(patch, dict):
            return self._json({"ok": False, "error": "缺少 patch"}, 400)
        base_rev = body.get("rev", None)
        if base_rev is not None:
            try:
                base_rev = int(base_rev)
            except Exception:
                return self._json({"ok": False, "error": "rev 必须是整数"}, 400)
        try:
            info, err = STORE.patch(kind, item_id, patch, base_rev)
        except ValueError as exc:
            return self._json({"ok": False, "error": str(exc)}, 400)
        if err == "rev_conflict":
            return self._json({"ok": False, "error": "数据已被其他设备修改，请刷新后再试", "rev": STORE.info()["rev"]}, 409)
        if err == "not_found":
            return self._json({"ok": False, "error": "找不到这张卡"}, 404)
        if err:
            return self._json({"ok": False, "error": err}, 400)
        return self._json(info)

    def _login(self):
        try:
            body = self._json_body()
        except Exception:
            return self._json({"ok": False, "error": "请求格式错误"}, 400)
        pwd = str((body or {}).get("password", ""))
        if not secrets.compare_digest(pwd, CONFIG["password"]):
            time.sleep(0.25)
            return self._json({"ok": False, "error": "密码错误"}, 401)
        token = secrets.token_urlsafe(32)
        with TOKENS_LOCK:
            TOKENS[token] = time.time()
            # 限制 token 数量，避免无限增长
            if len(TOKENS) > 200:
                oldest = sorted(TOKENS.items(), key=lambda kv: kv[1])[:50]
                for k, _ in oldest:
                    TOKENS.pop(k, None)
        return self._json({"ok": True, "token": token, "rev": STORE.info()["rev"]})


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


TOKENS = {}
TOKENS_LOCK = threading.Lock()


def main():
    global STORE, CONFIG
    parser = argparse.ArgumentParser(description="集结部队 本地资料库 / 同步服务")
    parser.add_argument("--port", type=int, default=8765, help="端口，默认 8765")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址，默认仅本机 127.0.0.1；局域网访问用 0.0.0.0")
    parser.add_argument("--no-open", action="store_true", help="不自动打开浏览器")
    args = parser.parse_args()

    os.chdir(BASE_DIR)
    CONFIG = load_config()
    try:
        STORE = DataStore(CONFIG["password"])
    except Exception as exc:
        print("数据初始化失败:", exc)
        sys.exit(1)

    port = args.port
    httpd = None
    for _ in range(20):
        try:
            httpd = ReusableTCPServer((args.host, port), Handler)
            break
        except OSError:
            port += 1
    if httpd is None:
        print("找不到可用端口，请用 --port 指定。")
        sys.exit(1)

    display_host = "127.0.0.1" if args.host in ("0.0.0.0", "::") else args.host
    url = "http://%s:%d/index.html" % (display_host, port)
    print("=" * 64)
    print("  集结部队 · 离线资料库 / 同步服务 已启动")
    print("  " + url)
    print("  数据文件: data/store.json  ·  rev %s" % STORE.info()["rev"])
    print("  实时同步: /api/events (SSE)  ·  保存后自动推送给所有页面")
    print("  管理员密码来源: %s（默认 sc-tmg-admin，可在 config.json 或 SC_ADMIN_PASSWORD 修改）" % CONFIG["source"])
    if args.host in ("0.0.0.0", "::"):
        print("  [注意] 已监听所有网卡，局域网内设备可通过本机 IP 访问；请先修改默认管理员密码。")
    print("  按 Ctrl+C 停止")
    print("=" * 64)
    sys.stdout.flush()

    if not args.no_open:
        threading.Thread(target=lambda: webbrowser.open(url), daemon=True).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止。")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
