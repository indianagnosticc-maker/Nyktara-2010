try {
  (function () {
    var root = document.documentElement;
    var syncing = false;

    function sync() {
      if (syncing) return;
      syncing = true;
      var amoled = root.getAttribute("data-theme") === "dark" ? "1" : "0";
      if (root.getAttribute("data-p-amoled") !== amoled) {
        root.setAttribute("data-p-amoled", amoled);
      }
      var toggle = document.querySelector("#rowPrefAmoled [data-sw]");
      if (toggle) toggle.classList.toggle("on", amoled === "1");
      syncing = false;
    }

    new MutationObserver(sync).observe(root, {
      attributes: true,
      attributeFilter: ["data-theme", "data-p-amoled"],
    });

    var amoledRow = document.getElementById("rowPrefAmoled");
    if (amoledRow) {
      amoledRow.addEventListener("click", function (event) {
        event.stopPropagation();
        event.preventDefault();
      }, true);
    }

    sync();
  })();
} catch (err) {
  console.error(err);
}

try {
  (function () {
    var drawer = document.getElementById("settingsDrawer");
    var mainView = document.getElementById("drawerMainView");
    if (!drawer || !mainView) return;

    function resetMorePage() {
      if (mainView.dataset.page !== "more") return;
      delete mainView.dataset.page;
      var backBtn = document.getElementById("btnDrawerBack");
      var title = document.getElementById("drawerTitle");
      if (backBtn) backBtn.style.display = "none";
      if (title) title.textContent = "Settings";
    }

    var wasActive = drawer.classList.contains("active");
    var resetTimer = 0;

    new MutationObserver(function () {
      var isActive = drawer.classList.contains("active");
      if (isActive === wasActive) return;
      wasActive = isActive;
      clearTimeout(resetTimer);
      if (isActive) {
        resetMorePage();
      } else {
        resetTimer = setTimeout(resetMorePage, 650);
      }
    }).observe(drawer, {
      attributes: true,
      attributeFilter: ["class"],
    });
  })();
} catch (err) {
  console.error(err);
}
