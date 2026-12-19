/* 모든 화면 공통: 메뉴 열고 닫기, 이벤트 띠 닫기, 설정 값 채우기 */
(function () {
  var cfg = window.SITE_CONFIG, L = window.SiteLib;
  if (cfg && L) L.fill(cfg);

  /* 메뉴 (모바일) */
  var btn = document.querySelector(".menu-btn");
  var panel = document.getElementById("menu-panel");
  if (btn && panel) {
    var setOpen = function (open, back) {
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "닫기" : "메뉴";
      if (!open && back) btn.focus();
    };
    btn.addEventListener("click", function () { setOpen(panel.hidden); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) setOpen(false, true);
    });
    document.addEventListener("click", function (e) {
      if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    panel.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });
  }

  /* 이벤트 띠: 지금도 진행 중인지 확인하고, 닫았으면 이 브라우저 세션 동안 숨김 */
  var band = document.getElementById("event-band");
  if (band) {
    var id = band.getAttribute("data-event");
    var ev = cfg && cfg.events.filter(function (e) { return String(e.id) === id; })[0];
    var off = false;
    try { off = sessionStorage.getItem("band_off_" + id) === "1"; } catch (e) {}
    if (off || !ev || L.eventStatus(ev, new Date()) !== "ACTIVE") band.remove();
    var x = band.querySelector(".band-x");
    if (x) x.addEventListener("click", function () {
      try { sessionStorage.setItem("band_off_" + id, "1"); } catch (e) {}
      var next = document.querySelector("main") || document.body;
      band.remove();
      var h1 = next.querySelector("h1");
      if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus(); }
    });
  }
})();
