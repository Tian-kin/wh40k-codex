@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 集结部队 离线资料库

where python >nul 2>nul
if %errorlevel%==0 (
    python "serve.py" %*
    goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 "serve.py" %*
    goto :eof
)

echo 未检测到 Python，直接用默认浏览器打开 index.html ...
start "" "%~dp0index.html"
