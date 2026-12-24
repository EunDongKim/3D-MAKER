/* 출력 문의 작성 화면. 설정은 config.js, 바깥으로 나가는 동작은 api.js 만 쓴다. */
(function () {
  "use strict";
  var cfg = window.SITE_CONFIG, L = window.SiteLib, api = window.SiteApi;
  var $ = function (id) { return document.getElementById(id); };
  var form = $("inq");
  var MAX = cfg.file.maxMB * 1024 * 1024;

  var state = { file: null, tried: false, submitting: false, infillDefault: null, hadColor: false, key: uuid() };
  var pendingHref = null;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "k" + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function checked(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; }
  function setChecked(name, value) {
    var r = form.querySelector('input[name="' + name + '"][value="' + value + '"]');
    if (r) r.checked = true;
    return r;
  }
  function mat(id) { return cfg.materials.filter(function (m) { return m.id === id; })[0]; }
  function preset(id) { return cfg.presets.filter(function (p) { return p.id === id; })[0]; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function mb(size) { return size > 0 && size < 104858 ? "0.1MB 미만" : (size / 1048576).toFixed(1) + "MB"; }

  /* ---------- 화면 만들기 ---------- */
  function buildMaterials() {
    var box = $("mat-list");
    cfg.materials.filter(function (m) { return m.enabled && m.colors.some(function (c) { return c.enabled; }); }).forEach(function (m) {
      var inp = el("input", { type: "radio", name: "material", value: m.id });
      box.appendChild(el("label", { class: "opt" }, [inp, el("span", { class: "dot" }), el("span", {}, [el("b", { text: m.name }), el("span", { class: "d", text: m.desc })])]));
    });
    if (!box.children.length) { $("band-closed").hidden = false; $("submit").disabled = true; }
  }
  function buildPresets() {
    var box = $("preset-list");
    cfg.presets.forEach(function (p) {
      var inp = el("input", { type: "radio", name: "preset", value: p.id });
      var help = el("button", { type: "button", class: "help", "aria-label": p.name + " 설명 보기", "aria-expanded": "false", "aria-controls": "tip-" + p.id, text: "?" });
      var lab = el("label", { class: "opt card", "data-preset": p.id }, [inp, el("span", { class: "dot" }),
        el("span", {}, [el("b", { text: p.name }), el("span", { class: "d", text: "기본 인필 " + p.infill + "%" }), el("span", { class: "d", text: "이럴 때 좋아요: " + p.good })]), help]);
      var tip = el("div", { class: "tip", id: "tip-" + p.id, role: "tooltip", hidden: "" }, [
        el("span", { text: p.tip + " " }), el("a", { class: "link", href: "faq.html#preset", target: "_blank", rel: "noopener", text: "자세히: 자주 묻는 질문 ›" })]);
      box.appendChild(lab); box.appendChild(tip);
      var show = function (v) { tip.hidden = !v; help.setAttribute("aria-expanded", v ? "true" : "false"); };
      help.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); show(tip.hidden); });
      if (window.matchMedia("(hover: hover)").matches) {
        help.addEventListener("mouseenter", function () { show(true); });
        lab.addEventListener("mouseleave", function () { show(false); });
      }
      help.addEventListener("keydown", function (e) { if (e.key === "Escape") { show(false); } });
    });
  }
  function buildPurposes() {
    var s = $("f-purpose");
    cfg.purposes.forEach(function (p) { s.appendChild(el("option", { value: p.id, text: p.name })); });
  }

  /* ---------- 소재·색상 ---------- */
  function onMaterial() {
    var m = mat(checked("material"));
    var had = !!checked("color");
    if (had) { state.hadColor = true; }
    $("color-reset").hidden = !state.hadColor;
    var list = $("color-list");
    list.textContent = "";
    $("color-lock").hidden = !!m;
    list.hidden = !m;
    if (m) {
      m.colors.filter(function (c) { return c.enabled; }).forEach(function (c) {
        var inp = el("input", { type: "radio", name: "color", value: c.id });
        var sw = el("i"); sw.style.background = c.hex;
        list.appendChild(el("label", { class: "chip" }, [inp, sw, c.name]));
      });
    }
    setErr("color", "");
    update();
  }
  function onColor() { state.hadColor = false; $("color-reset").hidden = true; }

  /* ---------- 추천 ---------- */
  function updateRec() {
    var p = cfg.purposes.filter(function (x) { return x.id === $("f-purpose").value; })[0];
    var box = $("rec-box");
    document.querySelectorAll(".opt .rec").forEach(function (n) { n.remove(); });
    if (!p) { box.hidden = true; return; }
    box.hidden = false;
    var btn = $("rec-apply"), now = $("rec-now");
    if (!p.rec) {
      $("rec-text").textContent = "요청사항에 용도를 적어 주시면 맞는 설정을 견적 때 알려 드려요.";
      now.textContent = ""; btn.hidden = true; return;
    }
    var m = mat(p.rec.material), ps = preset(p.rec.preset);
    var mOn = m && m.enabled && m.colors.some(function (c) { return c.enabled; });
    $("rec-text").textContent = "이 용도에는 " + (mOn ? m.name + " · " : "") + ps.name + " 설정을 추천해요.";
    var curM = mat(checked("material")), curP = preset(checked("preset"));
    now.textContent = "지금 고른 값: " + (curM ? curM.name : "소재 선택 전") + " · " + (curP ? curP.name : "출력 설정 선택 전");
    btn.hidden = (!mOn || checked("material") === p.rec.material) && checked("preset") === p.rec.preset;
    var card = document.querySelector('[data-preset="' + ps.id + '"] b');
    if (card) card.appendChild(el("span", { class: "rec", text: "추천" }));
  }
  $("rec-apply").addEventListener("click", function () {
    var p = cfg.purposes.filter(function (x) { return x.id === $("f-purpose").value; })[0];
    if (!p || !p.rec) return;
    var m = mat(p.rec.material);
    if (m && m.enabled && checked("material") !== m.id) { setChecked("material", m.id); onMaterial(); }
    if (checked("preset") !== p.rec.preset) { setChecked("preset", p.rec.preset); onPreset(); }
    revalidate("material"); revalidate("preset"); updateRec(); /* 코드로 고르면 change 가 안 생겨 직접 갱신 */
    update();
  });

  /* ---------- 인필·수량 ---------- */
  var infill = $("f-infill"), qty = $("f-qty");
  function infillVal() { var v = infill.value.trim(); return /^\d+$/.test(v) ? parseInt(v, 10) : NaN; }
  function onPreset() {
    var p = preset(checked("preset"));
    if (!p) return;
    var edited = state.infillDefault !== null && infill.value !== "" && String(state.infillDefault) !== infill.value.trim();
    infill.disabled = false; $("infill-minus").disabled = false; $("infill-plus").disabled = false;
    infill.value = String(p.infill);
    state.infillDefault = p.infill;
    $("infill-changed").textContent = edited ? "출력 설정을 바꿔 인필이 기본값 " + p.infill + "%로 바뀌었어요." : "";
    setErr("infill", "");
    infillUi();
  }
  function infillUi() {
    var d = state.infillDefault, v = infillVal();
    $("infill-def").hidden = d === null;
    if (d !== null) $("infill-def").textContent = "이 설정의 기본값: " + d + "%";
    $("infill-reset").hidden = d === null || String(d) === infill.value.trim();
    $("infill-minus").disabled = infill.disabled || (!isNaN(v) && v <= 5);
    $("infill-plus").disabled = infill.disabled || (!isNaN(v) && v >= 100);
  }
  function stepInfill(n) {
    var v = infillVal(); if (isNaN(v)) v = state.infillDefault || 15;
    infill.value = String(Math.min(100, Math.max(5, v + n)));
    $("infill-changed").textContent = ""; setErr("infill", ""); infillUi(); update();
  }
  $("infill-minus").addEventListener("click", function () { stepInfill(-1); });
  $("infill-plus").addEventListener("click", function () { stepInfill(1); });
  $("infill-reset").addEventListener("click", function () {
    infill.value = String(state.infillDefault); $("infill-changed").textContent = ""; setErr("infill", ""); infillUi(); update(); infill.focus();
  });
  infill.addEventListener("input", function () { $("infill-changed").textContent = ""; infillUi(); });

  function qtyVal() { var v = qty.value.trim(); return /^\d+$/.test(v) ? parseInt(v, 10) : NaN; }
  function qtyUi() { var v = qtyVal(); $("qty-minus").disabled = !isNaN(v) && v <= 1; $("qty-plus").disabled = !isNaN(v) && v >= 50; }
  function stepQty(n) { var v = qtyVal(); if (isNaN(v)) v = 1; qty.value = String(Math.min(50, Math.max(1, v + n))); setErr("qty", ""); qtyUi(); update(); }
  $("qty-minus").addEventListener("click", function () { stepQty(-1); });
  $("qty-plus").addEventListener("click", function () { stepQty(1); });
  qty.addEventListener("input", qtyUi);

  /* ---------- 수령 방법 ---------- */
  function onRecv() {
    var parcel = checked("recv") === "PARCEL";
    $("parcel-note").hidden = !parcel; $("addr-box").hidden = !parcel;
    $("phone-req").textContent = parcel ? "(필수)" : "(선택)";
    $("h-name").hidden = !parcel;
    if (!parcel) { setErr("addr", ""); setErr("addr2", ""); setErr("phone", ""); }
    setErr("recv", "");
  }

  /* ---------- 파일 ---------- */
  function fileError(f) {
    var ext = (f.name.split(".").pop() || "").toLowerCase();
    if (f.name.indexOf(".") < 0 || cfg.file.exts.indexOf(ext) < 0) return "STL·3MF·ZIP 파일만 받을 수 있어요. 다른 형식은 STL이나 3MF로 내보내 올리거나 문의로 보내 주세요.";
    if (f.size === 0) return "빈 파일이에요. 파일을 다시 내보내 올려 주세요.";
    if (f.size > MAX) return cfg.file.maxMB + "MB를 초과한 파일은 첨부할 수 없습니다. 파일을 최적화해 주세요.";
    return "";
  }
  function takeFile(f) {
    var msg = f ? fileError(f) : "";
    if (msg) {
      state.file = null; $("f-file").value = "";
      $("file-name").hidden = true; $("file-state").hidden = false; $("file-state").textContent = "선택된 파일 없음";
      $("file-btn").firstChild.nodeValue = "파일 고르기";
      setErr("file", msg, f.size > MAX ? { text: "파일을 줄이는 방법 보기 (자주 묻는 질문)", href: "faq.html#file-size" } : null);
    } else if (f) {
      state.file = f; setErr("file", "");
      $("file-state").hidden = true;
      var n = $("file-name"); n.hidden = false; n.textContent = f.name + " · " + mb(f.size);
      $("file-btn").firstChild.nodeValue = "다른 파일로 바꾸기";
    }
    update();
  }
  $("f-file").addEventListener("change", function () { takeFile(this.files[0]); });
  var drop = $("drop");
  ["dragenter", "dragover"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("is-over"); }); });
  ["dragleave", "drop"].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove("is-over"); }); });
  drop.addEventListener("drop", function (e) {
    e.preventDefault();
    var fs = e.dataTransfer && e.dataTransfer.files;
    if (!fs || !fs.length) return;
    if (fs.length > 1) { setErr("file", "파일은 1개만 올릴 수 있어요. 여러 부품은 ZIP 하나로 묶어 주세요."); return; }
    takeFile(fs[0]);
  });

  /* ---------- 오류 표시 ---------- */
  var LABEL = { file: "파일", material: "소재", color: "색상", preset: "출력 설정", infill: "인필", qty: "수량", recv: "수령 방법", addr: "배송 주소", addr2: "상세 주소", date: "희망 완료일", note: "요청사항", name: "이름", email: "이메일", phone: "휴대폰 번호", agree: "동의" };
  var CTRL = {
    file: ["f-file"], material: ["g-material"], color: ["g-color"], preset: ["g-preset"], infill: ["f-infill"], qty: ["f-qty"], recv: ["g-recv"],
    addr: ["f-zip", "f-addr"], addr2: ["f-addr2"], date: ["f-date"], note: ["f-note"], name: ["f-name"], email: ["f-email"], phone: ["f-phone"],
    agree: ["a-terms", "a-priv", "a-age"]
  };
  var FOCUS = { material: 'input[name="material"]', color: 'input[name="color"]', preset: 'input[name="preset"]', recv: 'input[name="recv"]', addr: "#addr-open" };
  function setErr(id, msg, link) {
    var e = $("e-" + id);
    e.textContent = msg || "";
    if (msg && link) { e.appendChild(document.createTextNode(" ")); e.appendChild(el("a", { class: "link", href: link.href, target: "_blank", rel: "noopener", text: link.text })); }
    e.hidden = !msg;
    CTRL[id].forEach(function (c) {
      var n = $(c); if (!n) return;
      if (msg) n.setAttribute("aria-invalid", "true"); else n.removeAttribute("aria-invalid");
      if (id === "file" && c === "f-file") $("drop").classList.toggle("is-err", !!msg);
    });
    if (id === "agree" && !msg) ["a-terms", "a-priv", "a-age"].forEach(function (c) { $(c).removeAttribute("aria-invalid"); });
  }
  function focusField(id) {
    var c = $(CTRL[id][0]), t = c;
    if (FOCUS[id]) t = (c.querySelector && c.querySelector(FOCUS[id])) || document.querySelector(FOCUS[id]);
    if (id === "agree") t = ["a-terms", "a-priv", "a-age"].map($).filter(function (x) { return !x.checked; })[0] || c;
    if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }

  /* 오류가 2개 이상이면 요약 상자로, 1개면 그 칸으로 */
  function goError(count, first) {
    if (count < 2) return focusField(first);
    var box = $("err-sum");
    box.focus({ preventScroll: true }); box.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  /* ---------- 검사 ---------- */
  var V = {
    file: function () { return state.file ? "" : "STL·3MF·ZIP 파일을 골라 주세요"; },
    material: function () { return checked("material") ? "" : "소재를 골라 주세요"; },
    color: function () { return checked("color") ? "" : "색상을 골라 주세요"; },
    preset: function () { return checked("preset") ? "" : "출력 설정을 골라 주세요"; },
    infill: function () { var v = infillVal(); return (!isNaN(v) && v >= 5 && v <= 100) ? "" : "인필은 5~100% 사이에서 1% 단위로 입력해 주세요"; },
    qty: function () { var v = qtyVal(); return (!isNaN(v) && v >= 1 && v <= 50) ? "" : "1~50개까지 입력할 수 있어요"; },
    recv: function () { return checked("recv") ? "" : "수령 방법을 골라 주세요"; },
    addr: function () { return checked("recv") !== "PARCEL" || ($("f-zip").value && $("f-addr").value) ? "" : "주소를 검색해 주세요"; },
    addr2: function () { var n = $("f-addr2").value.trim().length; return checked("recv") !== "PARCEL" || (n >= 1 && n <= 100) ? "" : "상세 주소를 입력해 주세요"; },
    date: function () {
      var v = $("f-date").value;
      if (!v) return "내일 이후 날짜를 골라 주세요";
      if (v < $("f-date").min) return "내일 이후 날짜를 골라 주세요";
      if (v > $("f-date").max) return "오늘부터 90일 이내 날짜를 골라 주세요";
      return "";
    },
    note: function () { var n = $("f-note").value.trim().length; return n >= 1 && n <= 1000 ? "" : "요청사항을 적어 주세요. 없으면 '없음'이라고 적어 주세요"; },
    name: function () { var v = $("f-name").value.trim(); return v.length >= 1 && v.length <= 30 && !/[\u0000-\u001f\u007f]/.test(v) ? "" : "이름을 30자 이내로 입력해 주세요"; },
    email: function () { var v = $("f-email").value.trim(); return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "이메일 형식을 확인해 주세요"; },
    phone: function () {
      var d = $("f-phone").value.replace(/\D/g, "");
      if (!d) return checked("recv") === "PARCEL" ? "휴대폰 번호를 확인해 주세요" : "";
      return /^01\d{8,9}$/.test(d) ? "" : "휴대폰 번호를 확인해 주세요";
    },
    agree: function () {
      if (!$("a-terms").checked || !$("a-priv").checked) return "필수 항목에 동의해 주세요";
      return $("a-age").checked ? "" : "만 14세 미만은 보호자가 문의해 주세요.";
    }
  };
  var ORDER = ["file", "material", "color", "preset", "infill", "qty", "recv", "addr", "addr2", "date", "note", "name", "email", "phone", "agree"];
  function validateAll() {
    var errs = [];
    ORDER.forEach(function (id) {
      var m = V[id]();
      /* 파일 형식 오류 등 이미 나온 파일 메시지는 그대로 둔다 */
      if (id === "file" && !state.file && !$("e-file").hidden) { errs.push(id); return; }
      setErr(id, m);
      if (m) errs.push(id);
    });
    return errs;
  }
  function showSummary(errs) {
    var box = $("err-sum");
    box.textContent = "";
    if (!errs.length) { box.hidden = true; return; }
    box.appendChild(el("strong", { text: "확인할 항목이 " + errs.length + "개 있어요" }));
    var ul = el("ul");
    errs.forEach(function (id) {
      var a = el("a", { href: "#", text: LABEL[id] });
      a.addEventListener("click", function (e) { e.preventDefault(); focusField(id); });
      ul.appendChild(el("li", {}, [a, " · " + ($("e-" + id).textContent || "")]));
    });
    box.appendChild(ul);
    box.hidden = false;
  }
  function revalidate(id) {
    if (!id) return;
    if (!state.tried) { var raw = id === "note" || id === "name" || id === "email" || id === "phone"; if (!raw) return; if (!$(CTRL[id][0]).value) return; }
    var keep = id === "file" && !state.file && !$("e-file").hidden;
    if (keep) return;
    setErr(id, V[id]());
    if (state.tried) showSummary(ORDER.filter(function (k) { return !$("e-" + k).hidden; }));
  }
  var ID_OF = { "f-infill": "infill", "f-qty": "qty", "f-date": "date", "f-note": "note", "f-name": "name", "f-email": "email", "f-phone": "phone", "f-addr2": "addr2", "a-terms": "agree", "a-priv": "agree", "a-age": "agree" };
  form.addEventListener("change", function (e) {
    var t = e.target, id = ID_OF[t.id];
    if (t.name === "material") { onMaterial(); revalidate("material"); }
    else if (t.name === "color") { onColor(); revalidate("color"); }
    else if (t.name === "preset") { onPreset(); revalidate("preset"); }
    else if (t.name === "recv") { onRecv(); revalidate("recv"); }
    else if (t.id === "f-purpose") {}
    else if (id) revalidate(id);
    if (t.id === "f-purpose" || t.name === "material" || t.name === "preset") updateRec();
    update();
  });
  form.addEventListener("focusout", function (e) { var id = ID_OF[e.target.id]; if (id && id !== "agree") revalidate(id); });
  form.addEventListener("input", function (e) {
    if (e.target.id === "f-note") $("note-n").textContent = e.target.value.length.toLocaleString("en-US");
    if (e.target.id === "f-phone") e.target.value = e.target.value.replace(/[^\d\-\s]/g, "");
    if (state.tried && ID_OF[e.target.id]) revalidate(ID_OF[e.target.id]);
    update();
  });

  /* ---------- 요약 ---------- */
  function update() {
    var rows = [], m = mat(checked("material")), c = m && m.colors.filter(function (x) { return x.id === checked("color"); })[0];
    var p = preset(checked("preset")), v = infillVal(), pu = cfg.purposes.filter(function (x) { return x.id === $("f-purpose").value; })[0];
    rows.push(["파일", state.file ? state.file.name + " · " + mb(state.file.size) : "", "sec-file"]);
    rows.push(["소재·색상", m ? m.name + (c ? " · " + c.name : " · 색상 선택 전") : "", "sec-print"]);
    rows.push(["출력 설정", p ? p.name + " · 인필 " + (isNaN(v) ? "-" : v) + "%" + (state.infillDefault !== null && v !== state.infillDefault ? " (기본 " + state.infillDefault + "%에서 바꿈)" : "") : "", "sec-print"]);
    var q = qtyVal();
    rows.push(["수량·수령", "수량 " + (isNaN(q) ? "-" : q) + "개" + (checked("recv") ? " · " + (checked("recv") === "PARCEL" ? "택배" : "직접 수령") : "") + (pu ? " · 제작 용도 " + pu.name : ""), "sec-recv"]);
    rows.push(["희망 완료일", $("f-date").value, "sec-recv"]);
    rows.push(["견적 받을 이메일", $("f-email").value.trim(), "sec-me"]); /* 화면에만. summaryRows()(저장되는 요약)에는 넣지 않는다 */
    var ul = $("sum-list"); ul.textContent = "";
    rows.forEach(function (r) {
      var li = el("li", r[1] ? {} : { class: "empty" }, [el("span", { class: "k", text: r[0] })]);
      if (r[1]) li.appendChild(document.createTextNode(r[1]));
      else li.appendChild(el("a", { href: "#" + r[2], text: "아직 입력 안 함" }));
      ul.appendChild(li);
    });
  }
  function summaryRows() {
    var m = mat(checked("material")), c = m.colors.filter(function (x) { return x.id === checked("color"); })[0];
    var p = preset(checked("preset")), v = infillVal(), pu = cfg.purposes.filter(function (x) { return x.id === $("f-purpose").value; })[0];
    return [
      state.file.name + " · " + mb(state.file.size),
      m.name + " · " + c.name,
      p.name + " · 인필 " + v + "%" + (v !== state.infillDefault ? " (기본 " + state.infillDefault + "%에서 바꿈)" : ""),
      "수량 " + qtyVal() + "개" + (pu ? " · 제작 용도 " + pu.name : ""),
      (checked("recv") === "PARCEL" ? "택배" : "직접 수령") + " · 희망 완료일 " + $("f-date").value
    ];
  }

  /* ---------- 레이어 ---------- */
  function wireDialog(d) {
    d.addEventListener("click", function (e) { if (e.target === d || e.target.hasAttribute("data-close")) d.close(); });
  }
  ["dlg-leave", "dlg-addr", "dlg-doc"].forEach(function (i) { wireDialog($(i)); });

  /* 약관·처리방침: 창을 열 때 terms.html·privacy.html 의 본문을 가져와 보여 준다. 문안은 그 두 파일에서만 고친다. */
  var DOC_URL = { terms: "terms.html", privacy: "privacy.html" };
  var docSeq = 0;
  function docLink(k, text) {
    return el("p", { style: "margin-top:16px" }, [el("a", { class: "link", href: DOC_URL[k], target: "_blank", rel: "noopener", text: text })]);
  }
  /* 가져온 조각 정리: 실행·삽입 위험 태그와 on* 속성, id(화면의 다른 id와 겹침), 쪽 안 이동 링크 제거 */
  function docClean(n) {
    n.querySelectorAll("script,style,iframe,object,embed,link,form,base,meta").forEach(function (x) { x.remove(); });
    [n].concat([].slice.call(n.querySelectorAll("*"))).forEach(function (x) {
      x.removeAttribute("id");
      [].slice.call(x.attributes).forEach(function (a) { if (/^on/i.test(a.name)) x.removeAttribute(a.name); });
      var h = x.getAttribute("href");
      if (h !== null && !/^(https?:|mailto:|tel:|sms:)/i.test(h) && !/^[\w-]+\.html$/.test(h)) x.removeAttribute("href");
    });
    return n;
  }
  function docShow(k, html, body) {
    var d = new DOMParser().parseFromString(html, "text/html");
    var doc = d.querySelector("main .doc");
    if (!doc) throw new Error("no doc");
    var ver = d.querySelector("main .page-head p");
    if (ver) body.appendChild(el("p", { class: "sub", text: ver.textContent }));
    [].slice.call(doc.children).forEach(function (n, i) {
      if (n.classList.contains("toc") || (i === 0 && n.tagName === "H2")) return;   /* 목차는 창에서 뺀다 */
      n = docClean(document.importNode(n, true));
      if (n.tagName === "H2") n = el("h3", { text: n.textContent, style: "margin-top:20px;font-size:16px;line-height:24px" });
      else if (/^(P|OL|UL)$/.test(n.tagName)) n.setAttribute("style", "margin-top:8px");
      body.appendChild(n);
    });
    L.fill(cfg, body);
    body.appendChild(docLink(k, k === "terms" ? "이용약관 페이지에서 보기" : "개인정보처리방침 페이지에서 보기"));
  }
  function docOpen(k) {
    var body = $("doc-body"), my = ++docSeq;
    body.textContent = "";
    body.scrollTop = 0;
    body.appendChild(el("p", { class: "sub", text: "불러오는 중이에요…" }));
    $("t-doc").textContent = k === "terms" ? "이용약관" : "개인정보 수집·이용 동의";
    $("dlg-doc").showModal();
    var u = new URL(DOC_URL[k], location.href);
    fetch(u.href).then(function (r) {
      if (!r.ok || new URL(r.url).origin !== location.origin) throw new Error("fetch");
      return r.text();
    }).then(function (html) {
      if (my !== docSeq) return;
      body.textContent = "";
      docShow(k, html, body);
    }).catch(function () {
      if (my !== docSeq) return;
      body.textContent = "";
      body.appendChild(el("p", { text: "내용을 불러오지 못했어요." }));
      body.appendChild(docLink(k, "새 창에서 보기"));
    });
  }
  document.querySelectorAll("[data-doc]").forEach(function (b) {
    b.addEventListener("click", function () { docOpen(b.getAttribute("data-doc")); });
  });

  /* 주소 검색 (카카오 우편번호 서비스. 불러오지 못하면 직접 입력) */
  function pick(r) {
    $("f-zip").value = r.zip; $("f-addr").value = r.addr; $("f-addr2").value = "";
    $("remote-note").hidden = !(/^제주/.test(r.sido || "") || (/^63\d{3}$/.test(r.zip) && +r.zip <= 63644));
    setErr("addr", ""); $("dlg-addr").dataset.picked = "1"; $("dlg-addr").close(); update();
  }
  function openAddr() {
    $("addr-fail").hidden = true; $("addr-embed").hidden = false; $("addr-status").textContent = "주소 검색을 불러오는 중이에요…";
    api.openPostcode($("addr-embed"), pick).then(function () { $("addr-status").textContent = ""; }).catch(function () {
      $("addr-status").textContent = ""; $("addr-embed").hidden = true;
      var f = $("addr-fail");
      if (!f.querySelector(".ch")) { var ch = document.querySelector(".ft .ch"); if (ch) f.appendChild(ch.cloneNode(true)); }
      f.hidden = false;
    });
  }
  $("addr-open").addEventListener("click", function () { $("dlg-addr").dataset.picked = ""; $("dlg-addr").showModal(); openAddr(); });
  $("addr-retry").addEventListener("click", openAddr);
  $("addr-pickup").addEventListener("click", function () { setChecked("recv", "PICKUP"); onRecv(); $("dlg-addr").close(); update(); });
  $("dlg-addr").addEventListener("close", function () { if (this.dataset.picked === "1") $("f-addr2").focus(); });

  /* ---------- 작성 중 이탈 확인 ---------- */
  function hasInput() {
    return !!(state.file || checked("material") || checked("preset") || checked("recv") || $("f-purpose").value || $("f-date").value ||
      $("f-note").value.trim() || $("f-name").value.trim() || $("f-email").value.trim() || $("f-phone").value.trim() ||
      $("a-terms").checked || $("a-priv").checked || $("a-age").checked || qtyVal() !== 1);
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var h = a.getAttribute("href");
    if (!h || h.charAt(0) === "#" || /^(mailto|tel|sms|javascript):/.test(h)) return;
    if (!hasInput() || state.leaving) return;
    e.preventDefault(); pendingHref = a.href; $("dlg-leave").showModal();
  }, true);
  $("leave-ok").addEventListener("click", function () { state.leaving = true; location.href = pendingHref; });
  $("leave-stay").addEventListener("click", function () { $("dlg-leave").close(); });
  function beforeUnload(e) { e.preventDefault(); e.returnValue = ""; }

  /* ---------- 제출 ---------- */
  function lock(on) {
    ["sec-file", "sec-print", "sec-recv", "sec-me", "consent-box"].forEach(function (i) { if (on) $(i).setAttribute("inert", ""); else $(i).removeAttribute("inert"); });
    document.querySelector(".sum").toggleAttribute("inert", on);
    $("submit").disabled = on || !$("band-closed").hidden;
  }
  function collect() {
    return {
      submitKey: state.key, file: state.file, material: checked("material"), color: checked("color"), purpose: $("f-purpose").value,
      preset: checked("preset"), infill: infillVal(), qty: qtyVal(), recv: checked("recv"), zip: $("f-zip").value, addr: $("f-addr").value,
      addr2: $("f-addr2").value.trim(), date: $("f-date").value, note: $("f-note").value.trim(), name: $("f-name").value.trim(),
      email: $("f-email").value.trim(), phone: $("f-phone").value.replace(/\D/g, ""), agreed: { terms: true, privacy: true, age14: true },
      hp: $("f-hp").value
    };
  }
  function send() {
    if (state.submitting) return;
    state.submitting = true; lock(true);
    $("net-err").hidden = true; $("send-err").hidden = true;
    $("progress").hidden = false; $("progress-text").textContent = "파일 보내는 중 0%"; $("progress-bar").style.width = "0";
    window.addEventListener("beforeunload", beforeUnload);
    var rows = summaryRows();
    api.submitInquiry(collect(), function (p) {
      $("progress-bar").style.width = p + "%";
      $("progress-text").textContent = p >= 100 ? "접수하고 있어요. 이 화면을 닫지 말아 주세요." : "파일 보내는 중 " + p + "%";
    }).then(function (res) {
      end();
      if (res.ok) {
        try { sessionStorage.setItem("inq_done", JSON.stringify({ no: res.no, rows: rows, mailFailed: !!res.mailFailed })); sessionStorage.setItem("inq_fresh", "1"); } catch (e) {}
        state.leaving = true; location.href = "inquirydone.html"; return;
      }
      if (res.type === "validation") {
        res.errors.forEach(function (x) { setErr(x.field, x.msg); });
        if (res.errors.some(function (x) { return x.field === "color"; })) { /* 꺼진 색상은 고르기 전 상태로 */ }
        var bad = ORDER.filter(function (k) { return !$("e-" + k).hidden; });
        showSummary(bad);
        goError(bad.length, res.errors[0].field); return;
      }
      var T = {
        closed: "지금은 접수할 수 없어요. 잠시 후 다시 시도하거나 아래 문의로 연락해 주세요.",
        ip: "짧은 시간에 접수가 많아 잠시 막혔어요. 1시간 뒤 다시 시도하거나 아래 문의로 연락해 주세요.",
        maintenance: "지금 점검 중이에요. 입력한 내용은 그대로 있어요. 점검이 끝난 뒤 다시 제출해 주세요."
      };
      if (res.type === "closed") { $("band-closed").hidden = false; $("submit").disabled = true; }
      $("send-err").textContent = T[res.type] || T.closed; $("send-err").hidden = false;
    }).catch(function (err) {
      end();
      $("net-err-text").textContent = err && err.type === "mail"
        ? "파일은 저장됐지만 접수 알림을 보내지 못했어요. '다시 제출'을 눌러 주세요. 그래도 안 되면 문의번호(" + err.no + ")를 아래 문의로 알려 주세요."
        : "전송이 끊겨 접수되지 않았어요. '다시 제출'을 눌러 주세요. 계속 안 되면 아래 문의로 연락해 주세요.";
      $("net-err").hidden = false; $("retry").focus();
    });
  }
  function end() { state.submitting = false; lock(false); $("progress").hidden = true; window.removeEventListener("beforeunload", beforeUnload); }
  /* '문의 보내기'와 '다시 제출'이 같은 검사를 거친다 */
  function trySubmit() {
    if (state.submitting) return;
    state.tried = true;
    var errs = validateAll();
    showSummary(errs);
    if (errs.length) { goError(errs.length, errs[0]); return; }
    send();
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); trySubmit(); });
  $("retry").addEventListener("click", trySubmit);

  /* ---------- 시작 ---------- */
  var tom = new Date(); tom.setDate(tom.getDate() + 1);
  var last = new Date(); last.setDate(last.getDate() + 90);
  $("f-date").min = ymd(tom); $("f-date").max = ymd(last);
  buildMaterials(); buildPresets(); buildPurposes(); qtyUi(); update();
  /* 진행 중인 이벤트에 join 값이 있을 때만 참여 방법 안내. 끝나면 저절로 사라진다 */
  var joinEv = cfg.events.filter(function (e) { return e.join && L.eventStatus(e, new Date()) === "ACTIVE"; })[0];
  if (joinEv) { $("h-event").textContent = "당근 이벤트에 참여하시면 '" + joinEv.join + "'와 당근 닉네임을 적어 주세요."; $("h-event").hidden = false; }
  api.getStatus().then(function (s) {
    if (!s.open) { $("band-closed").hidden = false; $("submit").disabled = true; }
    if (s.inApp || /KAKAOTALK|NAVER\(inapp|Instagram/i.test(navigator.userAgent)) $("band-inapp").hidden = false;
  });
  window.addEventListener("pageshow", function (e) {
    var fresh = null; try { fresh = sessionStorage.getItem("inq_fresh"); sessionStorage.removeItem("inq_fresh"); } catch (x) {}
    if (fresh === "1" && e.persisted) location.reload();
  });
})();
