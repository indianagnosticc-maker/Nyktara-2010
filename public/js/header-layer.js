try {
  var root = document.documentElement;
  var syncing = false;

  function syncAmoledToggle() {
    if (syncing) return;
    syncing = true;
    var amoledOn =
      root.getAttribute("data-theme") === "dark" &&
      root.getAttribute("data-p-amoled") === "1";
    var toggle = document.querySelector("#rowPrefAmoled [data-sw]");
    if (toggle) toggle.classList.toggle("on", amoledOn);
    syncing = false;
  }

  new MutationObserver(syncAmoledToggle).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "data-p-amoled"],
  });

  syncAmoledToggle();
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

    new MutationObserver(function () {
      var isActive = drawer.classList.contains("active");
      if (isActive === wasActive) return;
      wasActive = isActive;
      resetMorePage();
    }).observe(drawer, {
      attributes: true,
      attributeFilter: ["class"],
    });
  })();
} catch (err) {
  console.error(err);
}
