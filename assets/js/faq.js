/* FAQ: 주소 뒤 #질문 으로 들어오면 그 질문을 펼쳐서 보여 준다 */
(function () {
  function open() {
    var id = decodeURIComponent(location.hash.slice(1));
    var d = id && document.getElementById(id);
    if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView(); d.querySelector("summary").focus({ preventScroll: true }); }
  }
  open();
  window.addEventListener("hashchange", open);
})();
