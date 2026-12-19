/* 접수 완료: 문의번호와 요약은 이 브라우저 세션(sessionStorage)에만 있다. 개인정보는 저장하지 않는다. */
(function () {
  var data = null;
  try { data = JSON.parse(sessionStorage.getItem("inq_done") || "null"); } catch (e) {}
  var ok = document.getElementById("done-ok"), none = document.getElementById("done-none");
  if (!data || !data.no) { none.hidden = false; document.getElementById("done-h1b").focus(); return; }
  ok.hidden = false;
  document.getElementById("d-no").textContent = data.no;
  var ul = document.getElementById("d-sum");
  data.rows.forEach(function (r) { var li = document.createElement("li"); li.textContent = r; ul.appendChild(li); });
  if (data.mailFailed) document.getElementById("d-mailfail").hidden = false;
  document.getElementById("done-h1").focus();
  var msg = document.getElementById("d-copied");
  document.getElementById("d-copy").addEventListener("click", function () {
    var done = function () { msg.textContent = "문의번호를 복사했어요."; };
    var fail = function () { msg.textContent = "복사하지 못했어요. 문의번호를 직접 선택해 복사해 주세요."; };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(data.no).then(done, fail);
    else {
      var t = document.createElement("textarea"); t.value = data.no; document.body.appendChild(t); t.select();
      try { document.execCommand("copy") ? done() : fail(); } catch (e) { fail(); } t.remove();
    }
  });
})();
