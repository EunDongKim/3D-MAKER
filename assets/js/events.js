/* 이벤트 목록(event.html)과 상세(eventdetail.html?id=N). 데이터는 config.js 의 events. */
(function () {
  var cfg = window.SITE_CONFIG, L = window.SiteLib, now = new Date();
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  var list = document.getElementById("ev-list");
  if (list) {
    var all = L.visibleEvents(cfg, now);
    var groups = {
      ACTIVE: all.filter(function (e) { return L.eventStatus(e, now) === "ACTIVE"; }).sort(function (a, b) { return a.priority - b.priority || (a.end < b.end ? -1 : 1); }),
      ENDED: all.filter(function (e) { return L.eventStatus(e, now) === "ENDED"; }).sort(function (a, b) { return a.end < b.end ? 1 : -1; })
    };
    var tabs = [document.getElementById("tab-active"), document.getElementById("tab-ended")];
    var panel = document.getElementById("ev-panel"), empty = document.getElementById("ev-empty");
    var show = function (which) {
      var key = which === 0 ? "ACTIVE" : "ENDED";
      tabs.forEach(function (t, i) { t.setAttribute("aria-selected", i === which ? "true" : "false"); t.tabIndex = i === which ? 0 : -1; });
      panel.setAttribute("aria-labelledby", tabs[which].id);
      list.textContent = "";
      groups[key].forEach(function (ev) {
        var a = el("a"); a.href = "eventdetail.html?id=" + ev.id;
        a.appendChild(el("span", "badge" + (key === "ENDED" ? " is-end" : ""), key === "ENDED" ? "종료" : "진행 중"));
        a.appendChild(el("strong", "", ev.title));
        a.appendChild(el("span", "sub small", L.period(ev)));
        a.appendChild(el("span", "small", ev.summary));
        var li = el("li"); li.appendChild(a); list.appendChild(li);
      });
      empty.hidden = !(key === "ACTIVE" && !groups.ACTIVE.length);
    };
    if (groups.ENDED.length) document.getElementById("ev-tabs").hidden = false;
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { show(i); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { var n = 1 - i; show(n); tabs[n].focus(); }
      });
    });
    show(0);
    return;
  }

  var box = document.getElementById("ev-detail");
  if (!box) return;
  var id = new URLSearchParams(location.search).get("id");
  var ev = cfg.events.filter(function (e) { return String(e.id) === id; })[0];
  if (!ev || L.eventStatus(ev, now) === "SCHEDULED") {
    document.title = "찾는 이벤트가 없어요 | 3DMAKER";
    var m = document.createElement("meta"); m.name = "robots"; m.content = "noindex"; document.head.appendChild(m);
    var h = el("h1", "", "찾는 이벤트가 없어요"); h.tabIndex = -1;
    box.appendChild(h); box.appendChild(el("p", "sub", "주소가 바뀌었거나 없는 이벤트예요."));
    var back = el("a", "btn btn-2", "이벤트 목록으로"); back.href = "event.html"; back.style.marginTop = "20px"; box.appendChild(back);
    return;
  }
  var ended = L.eventStatus(ev, now) === "ENDED";
  document.title = ev.title + " | 3DMAKER";
  box.appendChild(el("span", "badge" + (ended ? " is-end" : ""), ended ? "종료" : "진행 중"));
  var h1 = el("h1", "", ev.title); h1.style.marginTop = "8px"; box.appendChild(h1);
  box.appendChild(el("p", "sub", L.period(ev)));
  if (ended) { var n = el("p", "notice", "종료된 이벤트예요"); n.style.marginTop = "16px"; box.appendChild(n); }
  var ul = el("ul", "ev-body"); ul.style.marginTop = "20px";
  ev.body.forEach(function (t) { ul.appendChild(el("li", "", t)); });
  box.appendChild(ul);
  box.appendChild(el("p", "sub small", "혜택은 견적 금액에 반영해 안내해요.")).style.marginTop = "16px";
  if (!ended) {
    var row = el("div", "btn-row"); row.style.marginTop = "24px";
    var b = el("a", "btn", "출력 문의하기"); b.href = "inquiry.html"; row.appendChild(b);
    if (ev.link && ev.link.url) {
      var b2 = el("a", "btn btn-2", ev.link.text || "자세히 보기"); b2.href = ev.link.url;
      b2.target = "_blank"; b2.rel = "noopener noreferrer"; row.appendChild(b2);
    }
    box.appendChild(row);
  }
})();
