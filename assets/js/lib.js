/* 공통 도우미 — 브라우저와 tools/sync.mjs(Node)에서 같이 쓴다. 화면 문구 조립은 여기 한 곳. */
(function (g) {
  var L = {};

  L.won = function (n) { return Number(n).toLocaleString("en-US") + "원"; };
  L.isPh = function (v) { return typeof v === "string" && /^\[.*\]$/.test(v.trim()); };
  L.get = function (obj, path) {
    return path.split(".").reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  };

  /* 설정 값으로 만든 문구들. 페이지에서는 data-cfg="@이름" 으로 쓴다. */
  L.derived = {
    shipLong: function (c) {
      var s = c.shipping;
      return "택배 " + L.won(s.parcel) + " · 제주·도서산간 " + L.won(s.remote) + " · 상품 금액 " + L.won(s.freeOver) + " 이상 무료";
    },
    shipShort: function (c) {
      var s = c.shipping;
      return L.won(s.parcel) + " (제주·도서산간 " + L.won(s.remote) + ") · " + L.won(s.freeOver) + " 이상 무료";
    },
    shipPriceLine: function (c) {
      var s = c.shipping;
      return "수령 방법 (택배 " + L.won(s.parcel) + ", " + L.won(s.freeOver) + " 이상 무료)";
    },
    pickupRow: function (c) { return "0원 · " + c.pickupAddress; },
    faqDelivery: function (c) {
      var s = c.shipping;
      return "택배는 " + L.won(s.parcel) + "이에요. 제주·도서산간은 " + L.won(s.remote) + "이고, 상품 금액이 " +
        L.won(s.freeOver) + " 이상이면 무료예요. 직접 수령은 " + c.pickupAddress + "에서 받으실 수 있고 비용이 없어요.";
    },
    fileLine: function (c) { return "STL·3MF·ZIP 1개 · " + c.file.maxMB + "MB까지"; },
    sizeLine: function (c) { return "가로·세로·높이 최대 " + c.maxSizeMm + "mm"; }
  };

  L.fmt = function (cfg, key, fmt) {
    var v = key.charAt(0) === "@" ? L.derived[key.slice(1)](cfg) : L.get(cfg, key);
    if (fmt === "won") return L.won(v);
    return String(v);
  };

  /* DOM 안의 data-cfg 를 설정 값으로 채운다 (config.js 만 고쳐도 반영) */
  L.fill = function (cfg, root) {
    (root || document).querySelectorAll("[data-cfg]").forEach(function (el) {
      el.textContent = L.fmt(cfg, el.getAttribute("data-cfg"), el.getAttribute("data-fmt"));
    });
  };

  /* 이벤트 상태: 종료일 23:59까지 진행 중 */
  L.eventStatus = function (ev, now) {
    var s = new Date(ev.start + "T00:00:00");
    var e = new Date(ev.end + "T23:59:59");
    if (now < s) return "SCHEDULED";
    if (now > e) return "ENDED";
    return "ACTIVE";
  };
  L.visibleEvents = function (cfg, now) {
    return cfg.events.filter(function (ev) { return L.eventStatus(ev, now) !== "SCHEDULED"; });
  };
  L.bandEvent = function (cfg, now) {
    var list = cfg.events.filter(function (ev) { return ev.showBand && L.eventStatus(ev, now) === "ACTIVE"; });
    list.sort(function (a, b) { return a.priority - b.priority; });
    return list[0] || null;
  };
  L.period = function (ev) {
    function f(d) { var p = d.split("-"); return Number(p[1]) + "월 " + Number(p[2]) + "일"; }
    return f(ev.start) + " ~ " + f(ev.end);
  };

  g.SiteLib = L;
})(typeof window !== "undefined" ? window : this);
