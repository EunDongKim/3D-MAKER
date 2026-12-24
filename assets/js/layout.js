/* 모든 화면 공통 머리·꼬리·문의 줄. config.js 값으로 그린다. 문구·순서를 바꿀 곳은 이 파일 한 곳.
 * 쓰는 법: <site-header page="home"></site-header> <site-footer></site-footer> <site-channels></site-channels>
 * page: home price faq events inquiry done terms privacy simple(404·500·점검: 로고만)
 * <head>에서 config.js, lib.js 다음에 defer 없이 불러 와야 깜박이지 않는다. */
(function () {
  var cfg = window.SITE_CONFIG, L = window.SiteLib;
  if (!cfg || !L) return;

  /* 주소 앞머리: 이 파일을 불러온 주소(src)에서 assets/js/layout.js 앞부분을 떼어 낸다.
   * 일반 화면은 "", 404.html 은 "/3D-MAKER/" 처럼 절대 경로가 되어 어느 깊이에서도 맞는다. */
  var s = document.currentScript && document.currentScript.getAttribute("src");
  var P = s ? s.replace(/assets\/js\/layout\.js.*$/, "") : "";

  var esc = function (v) { return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var digits = function (v) { return String(v).replace(/[^0-9+]/g, ""); };
  var EXT = ' target="_blank" rel="noopener noreferrer"';

  /* 문의 수단: 값이 [자리표시]면 링크를 만들지 않는다 */
  function channels() {
    var c = cfg.contact;
    return [
      { k: "이메일", href: "mailto:" + c.email, v: c.email, raw: c.email },
      { k: "전화", href: "tel:" + digits(c.phone), v: c.phone, raw: c.phone },
      { k: "문자", href: "sms:" + digits(c.phone), v: c.phone, raw: c.phone },
      { k: "카카오톡", href: c.kakao, v: "오픈채팅방 열기", raw: c.kakao, ext: true },
      { k: "네이버 톡톡", href: c.naver, v: "톡톡 열기", raw: c.naver, ext: true }
    ];
  }
  function link(x, text) {
    return L.isPh(x.raw) ? "<span>" + esc(text) + "</span>" : '<a href="' + esc(x.href) + '"' + (x.ext ? EXT : "") + ">" + esc(text) + "</a>";
  }
  function chInline() {
    return channels().map(function (x) { return '<span class="it">' + link(x, x.k) + "</span>"; }).join("");
  }

  function header(page) {
    var logo = '<a class="logo" href="' + P + 'index.html"><img src="' + P + 'assets/img/logo.png" alt="3DMAKER 메인으로" width="154" height="22"></a>';
    if (page === "simple") return '<header class="hd">\n  <div class="wrap hd-in">\n    ' + logo + "\n  </div>\n</header>";
    var cur = function (p) { return page === p ? ' aria-current="page"' : ""; };
    var nav = '<a href="' + P + 'price.html"' + cur("price") + '>가격·이용 안내</a><a href="' + P + 'faq.html"' + cur("faq") + ">자주 묻는 질문</a>";
    var cta = page === "inquiry" ? "" : '      <a class="btn btn-sm hd-cta" href="' + P + 'inquiry.html"><span class="m">문의하기</span><span class="pc">출력 문의하기</span></a>\n';
    var rows = channels().map(function (x) { return "        <li><span>" + esc(x.k) + "</span>" + link(x, x.v) + "</li>"; }).join("\n");
    var out = '<a class="skip" href="#main">본문 바로가기</a>\n<header class="hd">\n  <div class="wrap hd-in">\n    ' + logo + "\n" +
      '    <nav class="hd-nav" aria-label="주요 메뉴">' + nav + "</nav>\n" +
      '    <div class="hd-act">\n' + cta +
      '      <button type="button" class="menu-btn" aria-expanded="false" aria-controls="menu-panel">메뉴</button>\n    </div>\n  </div>\n</header>\n' +
      '<div id="menu-panel" class="menu" hidden>\n  <div class="menu-in">\n' +
      '    <nav class="menu-links" aria-label="페이지 메뉴">' + nav + "</nav>\n" +
      '    <div class="menu-ch">\n      <h2>문의</h2>\n      <ul>\n' + rows + "\n      </ul>\n    </div>\n" +
      '    <a class="menu-ev" href="' + P + 'event.html">이벤트</a>\n  </div>\n</div>';
    /* 이벤트 띠: 문의·완료 화면은 없음. 진행 중인 이벤트가 없으면 그리지 않는다 */
    var ev = page === "inquiry" || page === "done" ? null : L.bandEvent(cfg, new Date());
    if (ev) {
      var i = ev.title.indexOf(":");
      var t = i > 0 ? "<b>" + esc(ev.title.slice(0, i + 1)) + "</b>" + esc(ev.title.slice(i + 1)) : esc(ev.title);
      out += '\n<div class="band" id="event-band" data-event="' + esc(ev.id) + '">\n  <div class="wrap band-in">\n' +
        '    <a href="' + P + "eventdetail.html?id=" + esc(ev.id) + '">' + t + " ›</a>\n" +
        '    <button type="button" class="band-x" aria-label="이벤트 안내 닫기">&times;</button>\n  </div>\n</div>';
    }
    return out;
  }

  function footer() {
    var b = cfg.business, c = cfg.contact;
    return '<footer class="ft">\n  <div class="wrap">\n' +
      '    <p class="ch"><strong>문의</strong>' + chInline() + "</p>\n" +
      '    <p class="biz"><span>' + esc(b.name) + "</span><span>대표 " + esc(b.ceo) + "</span><span>사업자등록번호 " + esc(b.regNo) + "</span><span>" +
        esc(cfg.pickupAddress) + "</span><span>전화 " + esc(c.phone) + "</span><span>이메일 " + esc(c.email) + "</span><span>호스팅 제공: " + esc(b.hosting) + "</span></p>\n" +
      '    <p class="nav"><span class="it"><a href="' + P + 'terms.html">이용약관</a></span><span class="it"><b><a href="' + P + 'privacy.html">개인정보처리방침</a></b></span><span class="it"><a href="' + P +
        'event.html">이벤트</a></span><span class="copy">© ' + esc(b.name) + (cfg.version ? '<span class="ver">v' + esc(cfg.version) + "</span>" : "") + "</span></p>\n  </div>\n</footer>";
  }

  function define(name, html) {
    customElements.define(name, class extends HTMLElement {
      connectedCallback() { this.innerHTML = html(this); }
    });
  }
  define("site-header", function (el) { return header(el.getAttribute("page") || ""); });
  define("site-footer", footer);
  define("site-channels", function () { return '<p class="ch"><strong>문의</strong> ' + chInline() + "</p>"; });
})();
