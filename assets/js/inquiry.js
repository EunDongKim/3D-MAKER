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
    $("rec-text").textContent = "이 용도에는 " + (mOn ? m.name + " · " : "") + ps.name + "을 추천해요.";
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
    $("infill-changed").textContent = edited ? "프리셋을 바꿔 인필이 기본값 " + p.infill + "%로 바뀌었어요." : "";
    setErr("infill", "");
    infillUi();
  }
  function infillUi() {
    var d = state.infillDefault, v = infillVal();
    $("infill-def").hidden = d === null;
    if (d !== null) $("infill-def").textContent = "이 프리셋 기본값: " + d + "%";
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
    if (f.size > MAX) return "파일은 " + cfg.file.maxMB + "MB까지 올릴 수 있어요.";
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

  /* ---------- 검사 ---------- */
  var V = {
    file: function () { return state.file ? "" : "STL·3MF·ZIP 파일을 골라 주세요"; },
    material: function () { return checked("material") ? "" : "소재를 골라 주세요"; },
    color: function () { return checked("color") ? "" : "색상을 골라 주세요"; },
    preset: function () { return checked("preset") ? "" : "출력 설정(프리셋)을 골라 주세요"; },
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

  /* 약관·처리방침 문안 (terms.html·privacy.html 페이지와 같은 내용). {상호} 등은 config.js 값으로 채운다. */
  var DOC_DATA = {"terms":{"secs":[{"h":"제1조 (목적)","b":[["p","이 약관은 {상호}(이하 \"사업자\")가 제공하는 3D 프린팅 출력대행 서비스(이하 \"서비스\")를 이용할 때 사업자와 이용자의 권리·의무를 정합니다."]]},{"h":"제2조 (서비스 내용)","b":[["p","사업자는 이용자가 보낸 3D 모델 파일(STL·3MF·ZIP)을 FDM 방식 3D 프린터로 출력하고, 출력물을 택배 또는 직접 수령으로 전달합니다. 모델링·수정·후가공은 별도 안내가 없으면 포함되지 않습니다."]]},{"h":"제3조 (문의와 계약)","b":[["ol",["사이트 문의는 견적 요청이며, 문의만으로 계약이 성립하지 않습니다.","사업자는 파일을 확인한 뒤 금액·완료일·환불 기준을 이메일로 안내합니다.","이용자가 안내를 확인하고 금액을 입금하면 계약이 성립합니다.","출력이 어렵거나 부적절한 파일(제5조)은 견적 없이 거절할 수 있으며, 이 경우 사유를 알려 드립니다."]]]},{"h":"제4조 (금액과 결제)","b":[["p","금액은 기본료와 소재·크기·출력 시간 등에 따라 정하며, 사이트의 가격 안내와 견적 메일을 따릅니다. 결제는 견적 메일에 적힌 계좌로 입금합니다."]]},{"h":"제5조 (파일과 권리)","b":[["ol",["이용자는 보낸 파일을 출력할 권리가 있어야 합니다. 다른 사람의 저작권·상표권 등을 침해한 파일로 생긴 책임은 이용자에게 있습니다.","사업자는 법령에 어긋나거나 위험한 물건(총기·부품 등)으로 보이는 파일, 권리 침해가 뚜렷한 파일은 출력하지 않습니다.","받은 파일은 출력과 문의 처리에만 쓰고, 다른 목적으로 쓰거나 남에게 주지 않습니다.","사업자는 완성된 출력물을 찍은 사진을 사이트 등에 작업 사례로 실을 수 있습니다. 이때 이용자의 이름·연락처 등 개인정보는 싣지 않습니다. 원하지 않으면 문의할 때 요청사항에 적거나 언제든 연락해 주세요. 요청하시면 싣지 않거나 내립니다."]]]},{"h":"제6조 (출력물의 특성)","b":[["p","FDM 출력물에는 적층 무늬, 지지대 자국, 작은 치수 오차가 생길 수 있으며 이는 불량이 아닙니다."]]},{"h":"제7조 (취소와 환불)","b":[["ol",["입금 전에는 무료로 취소할 수 있습니다.","출력을 시작하기 전에는 전액 환불합니다.","출력을 시작한 뒤에는 환불할 수 없습니다. 다만 받은 파일과 현저히 달라 본래 사용하는 용도로 사용할 수 없거나, 출력물을 보고 모델을 알 수 없을 만큼 현저히 다른 불량 출력물은 다시 출력하거나 환불합니다."]]]},{"h":"제8조 (수령과 배송)","b":[["p","택배는 안내한 배송비 기준을 따르며, 배송 중 파손은 택배사 기준에 따라 처리를 돕습니다. 직접 수령은 안내한 장소·시간에 합니다. 완료 안내 후 30일 동안 연락 없이 찾아가지 않은 출력물은 처분할 수 있습니다."]]},{"h":"제9조 (책임의 한계)","b":[["p","사업자는 천재지변, 택배사 사정 등 사업자의 잘못이 없는 사유로 생긴 지연·손해에 책임지지 않습니다. 출력물의 사용 결과(조립·하중·식품 접촉 등)는 이용자 책임입니다."]]},{"h":"제10조 (약관 변경)","b":[["p","약관을 바꾸면 시행 7일 전부터 사이트에 알립니다."]]},{"h":"제11조 (분쟁)","b":[["p","분쟁은 서로 협의해 해결하고, 협의가 안 되면 관할 법원은 민사소송법에 따릅니다."]]}],"intro":[],"tail":["부칙: 이 약관은 2026-12-19부터 시행합니다."]},"privacy":{"secs":[{"h":"1. 처리 목적","b":[["p","출력 견적 안내, 출력·수령·배송 진행, 접수 확인 메일 발송, 문의 응대"]]},{"h":"2. 처리 항목","b":[["ul",["필수: 이름(닉네임), 이메일, 보낸 3D 모델 파일","택배를 고른 경우 필수: 휴대폰 번호, 배송 주소","선택: 휴대폰 번호, 요청사항","사이트는 쿠키를 쓰지 않으며, 접수 요약은 이용자 브라우저(세션 저장소)에만 잠시 남습니다."]]]},{"h":"3. 보유 기간","b":[["p","접수일로부터 1년 보관 후 파기합니다. 거래가 이루어진 경우 전자상거래법에 따라 계약·대금 결제·공급 기록 5년, 소비자 불만·분쟁 처리 기록 3년 보관합니다."]]},{"h":"4. 제3자 제공","b":[["p","하지 않습니다. 택배 발송 때 택배사에 이름·휴대폰 번호·주소를 전달하는 것은 배송을 위한 것입니다."]]},{"h":"5. 처리 위탁과 국외 이전","b":[["table",[["받는 곳","맡기는 일","항목","나라"],["Google LLC (Google 드라이브·Apps Script)","접수 파일 저장","3D 모델 파일, 문의번호","미국"],["EmailJS Pte. Ltd.","접수 확인·알림 메일 발송","이름, 이메일, 휴대폰 번호, 주소, 요청사항","싱가포르 법인 (서버 소재국 확인 필요)"],["GitHub, Inc. (GitHub Pages)","사이트 호스팅","접속 기록(IP 등, GitHub가 처리)","미국"]]],["ul",["이전 시기·방법: 문의를 제출할 때 인터넷으로 전송","보유 기간: 위 3번과 같음 (각 업체 정책에 따라 파기)","국외 이전을 원하지 않으면 문의 대신 이메일 {이메일}로 연락하실 수 있습니다.","주소 검색에는 카카오 우편번호 서비스를 쓰며, 검색어만 카카오에 전달되고 사업자는 저장하지 않습니다."]]]},{"h":"6. 파기","b":[["p","보유 기간이 끝나면 메일·드라이브 파일을 지체 없이 삭제합니다."]]},{"h":"7. 이용자의 권리","b":[["p","이용자는 언제든 개인정보 열람·정정·삭제·처리 정지를 {이메일}로 요청할 수 있고, 사업자는 지체 없이 처리합니다."]]},{"h":"8. 안전성 확보 조치","b":[["p","접수 파일과 메일은 사업자만 접근할 수 있는 계정에 보관합니다."]]},{"h":"9. 개인정보 보호책임자","b":[["p","{대표자} · {이메일} · {전화}"]]},{"h":"10. 변경","b":[["p","이 방침을 바꾸면 사이트에 알립니다. 시행일: 2026-12-19"]]}],"intro":[["p","{상호}(이하 \"사업자\")는 개인정보 보호법에 따라 이용자의 개인정보를 다음과 같이 처리합니다."]],"tail":[]}};
  var DOC_VAL = { "상호": "business.name", "대표자": "business.ceo", "이메일": "contact.email", "전화": "contact.phone" };
  function docText(s) {
    var f = document.createDocumentFragment();
    s.split(/(\{[^}]+\})/).forEach(function (t) {
      var m = /^\{(.+)\}$/.exec(t);
      f.appendChild(document.createTextNode(m && DOC_VAL[m[1]] ? String(L.get(cfg, DOC_VAL[m[1]])) : t));
    });
    return f;
  }
  function docBlock(b) {
    var k = b[0], n;
    if (k === "p") { n = el("p", { style: "margin-top:8px" }); n.appendChild(docText(b[1])); return n; }
    if (k === "ol" || k === "ul") {
      n = el(k, { class: k === "ul" ? "bullets" : "num", style: "margin-top:8px" });
      b[1].forEach(function (t) { var li = el("li"); li.appendChild(docText(t)); n.appendChild(li); });
      return n;
    }
    n = el("div", { class: "tbl" });
    var tb = el("table"), th = el("tr"), body = el("tbody");
    b[1][0].forEach(function (c) { var h = el("th", { scope: "col" }); h.appendChild(docText(c)); th.appendChild(h); });
    tb.appendChild(el("thead", {}, [th]));
    b[1].slice(1).forEach(function (row) {
      var tr = el("tr");
      row.forEach(function (c, j) { var td = el("td", { "data-label": b[1][0][j] }); td.appendChild(docText(c)); tr.appendChild(td); });
      body.appendChild(tr);
    });
    tb.appendChild(body); n.appendChild(tb); return n;
  }
  var DOCS = function (k, b) {
    var d = DOC_DATA[k];
    b.appendChild(el("p", { class: "sub", text: "버전 v1.0 · 시행일 2026-12-19" }));
    d.intro.forEach(function (x) { b.appendChild(docBlock(x)); });
    d.secs.forEach(function (s) {
      b.appendChild(el("h3", { text: s.h, style: "margin-top:20px;font-size:16px;line-height:24px" }));
      s.b.forEach(function (x) { b.appendChild(docBlock(x)); });
    });
    d.tail.forEach(function (t) { b.appendChild(docBlock(["p", t])); });
    b.appendChild(el("p", { style: "margin-top:16px" }, [el("a", { class: "link", href: k === "terms" ? "terms.html" : "privacy.html", target: "_blank", rel: "noopener", text: k === "terms" ? "이용약관 페이지에서 보기" : "개인정보처리방침 페이지에서 보기" })]));
  };
  document.querySelectorAll("[data-doc]").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.getAttribute("data-doc"), body = $("doc-body");
      body.textContent = "";
      $("t-doc").textContent = k === "terms" ? "이용약관" : "개인정보 수집·이용 동의";
      DOCS(k, body);
      $("dlg-doc").showModal();
    });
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
        showSummary(ORDER.filter(function (k) { return !$("e-" + k).hidden; }));
        $("err-sum").scrollIntoView({ block: "start", behavior: "smooth" });
        focusField(res.errors[0].field); return;
      }
      var T = {
        closed: "지금은 접수할 수 없어요. 잠시 후 다시 시도하거나 아래 문의로 연락해 주세요.",
        ip: "짧은 시간에 접수가 많아 잠시 막혔어요. 1시간 뒤 다시 시도하거나 아래 문의로 연락해 주세요.",
        maintenance: "지금 점검 중이에요. 입력한 내용은 그대로 있어요. 점검이 끝난 뒤 다시 제출해 주세요."
      };
      if (res.type === "closed") { $("band-closed").hidden = false; $("submit").disabled = true; }
      $("send-err").textContent = T[res.type] || T.closed; $("send-err").hidden = false;
    }).catch(function () {
      end();
      $("net-err-text").textContent = "전송이 끊겨 접수되지 않았어요. 입력한 내용은 그대로 있어요. '다시 제출'을 눌러 주세요.";
      $("net-err").hidden = false; $("retry").focus();
    });
  }
  function end() { state.submitting = false; lock(false); $("progress").hidden = true; window.removeEventListener("beforeunload", beforeUnload); }
  $("retry").addEventListener("click", send);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (state.submitting) return;
    state.tried = true;
    var errs = validateAll();
    showSummary(errs);
    if (errs.length) { focusField(errs[0]); return; }
    send();
  });

  /* ---------- 시작 ---------- */
  var tom = new Date(); tom.setDate(tom.getDate() + 1);
  var last = new Date(); last.setDate(last.getDate() + 90);
  $("f-date").min = ymd(tom); $("f-date").max = ymd(last);
  buildMaterials(); buildPresets(); buildPurposes(); qtyUi(); update();
  api.getStatus().then(function (s) {
    if (!s.open) { $("band-closed").hidden = false; $("submit").disabled = true; }
    if (s.inApp || /KAKAOTALK|NAVER\(inapp|Instagram/i.test(navigator.userAgent)) $("band-inapp").hidden = false;
  });
  window.addEventListener("pageshow", function (e) {
    var fresh = null; try { fresh = sessionStorage.getItem("inq_fresh"); sessionStorage.removeItem("inq_fresh"); } catch (x) {}
    if (fresh === "1" && e.persisted) location.reload();
  });
})();
