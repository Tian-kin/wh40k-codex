/* SC module: egg | version 1.3.0 | generated from single-file build */
(function () {
  "use strict";
  var V = window.SC_VOICES || [];
  var clicks = 0, idx = 0, last = 0, audio = null;

  function play(i) {
    if (!V[i]) return;
    try {
      if (audio) { audio.pause(); audio = null; }
      audio = new Audio(V[i].src);
      audio.volume = 0.92;
      if (window.SC && SC.toast && V[i].title) SC.toast('♪ ' + V[i].title);
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* 忽略：浏览器策略或环境不支持 */ }
  }

  function onClick() {
    var now = Date.now();
    if (now - last > 30000) { clicks = 0; idx = 0; }
    last = now;
    clicks++;
    if (clicks <= 3) return;            /* 前三次点击只计数 */
    var i = Math.min(idx, V.length - 1); /* 第 4 次播第 1 句，之后依次，末句循环 */
    idx++;
    play(i);
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest(".brand .mark") || e.target.closest("[data-egg]")) onClick();
  });
})();
