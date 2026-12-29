(function () {
  function closeAll(exceptMenu) {
    document.querySelectorAll(".pc-smenu.open").forEach(function (menu) {
      if (menu === exceptMenu) return;
      menu.classList.remove("open");
      var btn = menu.previousElementSibling;
      if (btn && btn.classList && btn.classList.contains("pc-smore")) {
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var toggle = target.closest(".pc-smore");
    if (toggle) {
      var menu = toggle.nextElementSibling;
      var willOpen = !menu.classList.contains("open");
      closeAll(willOpen ? menu : null);
      menu.classList.toggle("open", willOpen);
      toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
      return;
    }

    if (target.closest(".pc-smenu")) {
      setTimeout(function () {
        closeAll();
      }, 0);
      return;
    }

    closeAll();
  }, true);
})();
