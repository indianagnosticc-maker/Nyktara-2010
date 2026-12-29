(function () {
  function getGuardField(event) {
    var target = event.target;
    return target && target.matches && target.matches("textarea.no-af-field") ? target : null;
  }

  document.addEventListener("beforeinput", function (event) {
    var field = getGuardField(event);
    if (!field) return;
    if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") {
      event.preventDefault();
      field.blur();
    }
  }, true);

  document.addEventListener("keydown", function (event) {
    var field = getGuardField(event);
    if (field && event.key === "Enter") {
      event.preventDefault();
      field.blur();
    }
  }, true);

  document.addEventListener("paste", function (event) {
    var field = getGuardField(event);
    if (!field) return;
    var text = event.clipboardData && event.clipboardData.getData("text");
    if (text == null || !/[\r\n]/.test(text)) return;
    event.preventDefault();
    field.setRangeText(text.replace(/[\r\n]+/g, " "), field.selectionStart, field.selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
})();
