/* 가격 화면: 진행 중이고 '가격 화면 표시'를 켠 이벤트가 있을 때만 한 줄 안내 */
(function () {
  var cfg = window.SITE_CONFIG, L = window.SiteLib, now = new Date();
  var ev = cfg.events.filter(function (e) { return e.showOnPrice && L.eventStatus(e, now) === "ACTIVE"; })
    .sort(function (a, b) { return a.priority - b.priority; })[0];
  if (!ev) return;
  var box = document.getElementById("price-event"), a = document.createElement("a");
  a.href = "eventdetail.html?id=" + ev.id; a.className = "link"; a.textContent = "이벤트 보기 ›";
  box.appendChild(document.createTextNode(ev.title + " "));
  box.appendChild(a);
  box.hidden = false;
})();
