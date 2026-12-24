/*
 * 바깥으로 나가는 동작은 전부 이 파일 한 곳에 있다.
 *
 * 파일: config.js 의 DRIVE.url (Google Apps Script 웹 앱, 도구 폴더의 drive-upload.gs)로 보낸다. 성공하면 드라이브 링크를 받는다.
 * 메일: config.js 의 EMAILJS 가 enabled:true 이고 publicKey 가 있으면, 파일 저장 뒤 EmailJS REST 로 2통(대표님 알림·고객 확인)을 보낸다.
 *        메일에는 파일을 붙이지 않고 이름·크기·드라이브 링크(file_url)만 적는다.
 * 시트: 파일을 보내는 같은 요청에 접수 내용(info)을 넣으면 스크립트가 접수목록 시트에 한 줄 적는다. 휴대폰·상세 주소·우편번호는 넣지 않는다.
 * 접수 불가: DRIVE.url 또는 EmailJS 키가 비어 있으면 getStatus().open 이 false → 문의 화면이 '접수 불가'로 보이고 제출이 막힌다.
 * 숨은 칸(honeypot): form.hp 가 채워져 있으면 아무것도 보내지 않고 접수된 것처럼 끝낸다(자동 입력 프로그램용).
 *
 * 시험 모드(localhost·127.0.0.1에서만): 주소 뒤에 ?mock=값 (값이 있으면 실제로는 아무데도 보내지 않는다. 값이 아래에 없으면 'ok' 와 같다)
 *   ok             정상 접수
 *   server-error   서버 검증 오류 (파일·색상·휴대폰)
 *   network        전송 끊김 (첫 제출만. '다시 제출'하면 처음 받은 문의번호로 성공)
 *   closed         접수 불가
 *   ip             같은 IP 시간당 10건 초과
 *   maintenance    점검 중(503)
 *   address-fail   주소 검색 서비스 장애
 *   inapp          인앱 브라우저 안내 띠
 */
window.SiteApi = (function () {
  var MOCK = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search).get("mock") || "" : "";
  var mem = {}; /* sessionStorage를 못 써도 같은 화면 안에서는 기억한다 */
  var store = {
    get: function (k) { if (mem[k]) return mem[k]; try { return JSON.parse(sessionStorage.getItem(k) || "{}"); } catch (e) { return {}; } },
    set: function (k, v) { mem[k] = v; try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function makeNo() {
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
    for (var i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return "Q-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + s;
  }

  var LABEL = { PICKUP: "직접 수령", PARCEL: "택배" };
  function nameOf(list, id) { for (var i = 0; list && i < list.length; i++) if (list[i].id === id) return list[i].name; return id || ""; }
  function mailCfg() {
    var m = (window.SITE_CONFIG || {}).EMAILJS;
    return m && m.enabled && m.publicKey ? m : null;
  }
  function sizeText(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
  function mailParams(form, no, fileUrl) {
    var c = window.SITE_CONFIG || {}, mat = nameOf(c.materials, form.material), col = form.color, i, j;
    for (i = 0; i < (c.materials || []).length; i++) for (j = 0; j < c.materials[i].colors.length; j++) if (c.materials[i].colors[j].id === form.color) col = c.materials[i].colors[j].name;
    return {
      to_email: form.email, inquiry_no: no, name: form.name, email: form.email, phone: form.phone,
      material: mat, color: col, preset: nameOf(c.presets, form.preset), infill: form.infill, qty: form.qty,
      purpose: nameOf(c.purposes, form.purpose), recv: LABEL[form.recv] || form.recv,
      address: form.recv === "PARCEL" ? ("(" + form.zip + ") " + form.addr + " " + form.addr2) : "",
      date: form.date || "정하지 않음", note: form.note || "없음",
      file_name: form.file ? form.file.name : "", file_size: form.file ? sizeText(form.file.size) : "", file_url: fileUrl || ""
    };
  }
  function sendMail(cfg, template, params) {
    return fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service_id: cfg.serviceId, template_id: template, user_id: cfg.publicKey, template_params: params })
    }).then(function (r) { if (!r.ok) throw new Error("mail " + r.status); });
  }
  /* 메일 2통. 대표님 알림이 먼저. 알림이 실패하면 owner:false(접수 실패로 처리해 다시 제출하게 함).
     고객 확인 메일만 실패하면 customer:false. 같은 화면·같은 문의번호는 메일마다 한 번만 보낸다 */
  async function sendMails(form, no, fileUrl) {
    var cfg = mailCfg(), sent = store.get("mail_sent"), p = mailParams(form, no, fileUrl), r = { owner: true, customer: true };
    var k = form.submitKey + ":" + no;
    if (!sent[k + ":o"]) {
      try { await sendMail(cfg, cfg.templateOwner, p); sent[k + ":o"] = 1; store.set("mail_sent", sent); }
      catch (e) { if (window.console) console.warn("알림 메일 발송 실패", e && e.message); r.owner = false; return r; }
    }
    if (!sent[k + ":c"]) {
      try { await sendMail(cfg, cfg.templateCustomer, p); sent[k + ":c"] = 1; store.set("mail_sent", sent); }
      catch (e) { if (window.console) console.warn("확인 메일 발송 실패", e && e.message); r.customer = false; }
    }
    return r;
  }

  /* 접수 시트에 적을 내용. 휴대폰·상세 주소·우편번호는 일부러 뺀다(메일에만). 지역은 택배일 때 주소 첫 단어(시·도)만 */
  function infoOf(form, no) {
    var p = mailParams(form, no, "");
    return {
      name: p.name, email: p.email, material: p.material, color: p.color, preset: p.preset, infill: p.infill, qty: p.qty,
      purpose: p.purpose, recv: p.recv, region: form.recv === "PARCEL" ? String(form.addr || "").trim().split(/\s+/)[0] : "",
      date: form.date || "", note: form.note || ""
    };
  }
  /* 시트 내용이 바뀌었는지만 보는 지문(cyrb53). 고객 정보 원문은 세션 저장소에 남기지 않고 숫자 하나만 남긴다 */
  function fingerprint(s) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57, i, c;
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return String(4294967296 * (2097151 & h2) + (h1 >>> 0));
  }

  /* 파일을 Apps Script 웹 앱으로 보낸다. text/plain 이라 preflight 가 없다. 어떤 실패든 {type:"network"} 로 던진다 */
  function readBase64(file, onPct) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onprogress = function (e) { if (e.lengthComputable) onPct(Math.round(e.loaded / e.total * 100)); };
      fr.onerror = function () { rej({ type: "network" }); };
      fr.onload = function () { var d = String(fr.result), i = d.indexOf(","); res(i < 0 ? "" : d.slice(i + 1)); };
      fr.readAsDataURL(file);
    });
  }
  async function uploadFile(form, no, info, onProgress) {
    var cfg = window.SITE_CONFIG.DRIVE;
    /* 읽기 0~20% → 전송 20~100% */
    var b64 = await readBase64(form.file, function (p) { onProgress && onProgress(Math.round(p * 0.2)); });
    var body = JSON.stringify({ inquiryId: no, fileName: form.file.name, mimeType: form.file.type || "application/octet-stream", data: b64, hp: "", info: info });
    /* x.upload 리스너를 붙이면 preflight(OPTIONS)가 나가 Apps Script 에서 막힌다. 진행률은 시간 기반으로 20→95% 천천히 올린다 */
    var pct = 20, tick = setInterval(function () { pct += (95 - pct) * 0.04; onProgress && onProgress(Math.round(pct)); }, 500);
    var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 300000);
    try {
      var r = await fetch(cfg.url, { method: "POST", body: body, headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", signal: ac.signal });
      var j = null;
      try { j = JSON.parse(await r.text()); } catch (e) {}
      if (r.ok && j && j.ok && j.url) {
        if (j.sheetSkipped && window.console) console.warn("처리 중인 문의라 시트 줄은 덮지 않음", j.sheetSkipped);
        if (j.sheetFailed && window.console) console.warn("접수 시트 저장 실패(접수는 계속)", j.sheetFailed);
        onProgress && onProgress(100); return j;
      }
      throw { type: "network" };
    } catch (e) { throw { type: "network" }; }
    finally { clearInterval(tick); clearTimeout(to); }
  }
  /* 접수 가능한가: 파일 저장 주소와 메일 키가 모두 있어야 한다 */
  function ready() {
    var c = window.SITE_CONFIG || {};
    return !!(c.DRIVE && c.DRIVE.url && mailCfg());
  }

  /* 시험 모드: 어디로도 보내지 않는다 */
  function mockSubmit(form, onProgress) {
    var attempts = store.get("mock_attempts"), done = store.get("mock_done");
    var tries = attempts[form.submitKey] = (attempts[form.submitKey] || 0) + 1;
    store.set("mock_attempts", attempts);
    return (async function () {
      for (var p = 0; p <= 100; p += 14) {
        await wait(120);
        if (MOCK === "network" && tries === 1 && p >= 42) { onProgress && onProgress(42); throw { type: "network" }; }
        onProgress && onProgress(Math.min(p, 100));
      }
      onProgress && onProgress(100);
      await wait(500);
      if (MOCK === "maintenance") return { ok: false, type: "maintenance" };
      if (MOCK === "closed") return { ok: false, type: "closed" };
      if (MOCK === "ip") return { ok: false, type: "ip" };
      if (MOCK === "server-error") {
        return { ok: false, type: "validation", errors: [
          { field: "file", msg: "올바른 STL·3MF·ZIP 파일이 아니에요. 파일을 다시 내보내 올려 주세요." },
          { field: "color", msg: "지금은 제공하지 않는 소재(색상)예요. 다시 골라 주세요." },
          { field: "phone", msg: "휴대폰 번호를 확인해 주세요" }
        ] };
      }
      if (!done[form.submitKey]) { done[form.submitKey] = makeNo(); store.set("mock_done", done); }
      return { ok: true, no: done[form.submitKey] };
    })();
  }

  return {
    mock: MOCK,

    /* 화면을 열 때 서버가 알려 줄 상태: 접수 가능 여부, 인앱 브라우저 여부 */
    getStatus: function () {
      return Promise.resolve({ open: MOCK ? MOCK !== "closed" : ready(), inApp: MOCK === "inapp" });
    },

    /* 문의 제출. form = { submitKey, file(File), hp, fields... } */
    submitInquiry: function (form, onProgress) {
      /* 숨은 칸이 채워져 있으면 사람이 아니다. 조용히 끝난 것처럼 보이고 아무것도 보내지 않는다 */
      if (form.hp) return wait(600).then(function () { return { ok: true, no: makeNo() }; });
      if (MOCK) return mockSubmit(form, onProgress);
      if (!ready()) return Promise.resolve({ ok: false, type: "closed" });
      return (async function () {
        /* 문의번호는 파일 지문(이름·크기·수정 시각)마다 하나. 올리기 전에 저장해야 응답이 끊겨도 같은 번호로 다시 올린다.
           접수에 성공하면 지워서 다음 문의는 새 번호를 받는다 */
        var done = store.get("drive_done"), f = form.file, key = JSON.stringify([f.name, f.size, f.lastModified]);
        var d = done[key] || (done[key] = { no: makeNo() }), no = d.no;
        store.set("drive_done", done);
        /* 올린 링크는 시트에 적을 내용이 그대로일 때만 다시 쓴다. 고쳐서 다시 제출했거나 시트 저장이 실패했으면 같은 번호로 다시 보낸다 */
        var info = infoOf(form, no), fp = fingerprint(JSON.stringify(info)), fileUrl = d.fp === fp ? d.url : "";
        if (!fileUrl) {
          delete d.fp; store.set("drive_done", done); /* 이번 전송의 응답이 끊기면 옛 지문을 믿지 않는다 */
          var up = await uploadFile(form, no, info, onProgress);
          fileUrl = d.url = up.url;
          if (!up.sheetFailed) d.fp = fp;
          store.set("drive_done", done);
        } else onProgress && onProgress(100);
        var m = await sendMails(form, no, fileUrl);
        if (!m.owner) throw { type: "mail", no: no };
        delete done[key]; store.set("drive_done", done);
        return m.customer ? { ok: true, no: no } : { ok: true, no: no, mailFailed: true };
      })();
    },

    /* 주소 검색: 카카오(다음) 우편번호 서비스. 키 없음. 주소 검색을 누를 때 처음 불러온다. 실패하면 {type:"address"} */
    openPostcode: function (box, onPick) {
      if (MOCK === "address-fail") return Promise.reject({ type: "address" });
      return new Promise(function (res, rej) {
        function show() {
          if (!window.daum || !window.daum.Postcode) return rej({ type: "address" });
          box.textContent = "";
          new window.daum.Postcode({
            width: "100%", height: "100%",
            oncomplete: function (d) {
              var road = d.userSelectedType === "J" ? d.jibunAddress : d.roadAddress;
              if (d.userSelectedType !== "J" && d.buildingName) road += " (" + d.buildingName + ")";
              onPick({ zip: d.zonecode, addr: road, sido: d.sido });
            }
          }).embed(box);
          res();
        }
        if (window.daum && window.daum.Postcode) return show();
        var sc = document.createElement("script"), t = setTimeout(function () { sc.remove(); rej({ type: "address" }); }, 10000);
        sc.src = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
        sc.onload = function () { clearTimeout(t); show(); };
        sc.onerror = function () { clearTimeout(t); sc.remove(); rej({ type: "address" }); };
        document.head.appendChild(sc);
      });
    }
  };
})();
