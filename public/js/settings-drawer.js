try {
  (function () {
    function bind() {
      const drawer = document.getElementById("settingsDrawer");
      const scrim = document.getElementById("masterScrim");
      const openBtn = document.getElementById("btnOpenSettings");
      const navBtn = document.getElementById("btnNavSettings");
      const closeBtn = document.getElementById("btnDrawerClose");
      if (!drawer || !scrim) return;

      function show() {
        drawer.classList.remove("chat-context", "dp-ctx");
        drawer.classList.add("menu-context");

        var mainView = document.getElementById("drawerMainView");
        var profileView = document.getElementById("drawerProfileView");
        var blockView = document.getElementById("drawerBlockView");
        var backBtn = document.getElementById("btnDrawerBack");
        if (mainView) {
          mainView.classList.remove("hidden");
          delete mainView.dataset.page;
          mainView.dataset.context = "menu";
        }
        if (profileView) profileView.classList.remove("active");
        if (blockView) blockView.classList.remove("active");
        if (backBtn) backBtn.style.display = "none";

        const chatActions = document.getElementById("chatContextActions");
        if (chatActions) chatActions.style.display = "none";

        const title = document.getElementById("drawerTitle");
        if (title) title.textContent = "Settings";

        drawer.classList.add("active");
        scrim.classList.add("active");
        document.documentElement.style.overflow = "hidden";
      }

      function hide() {
        drawer.classList.remove("chat-context", "menu-context");
        const chatActions = document.getElementById("chatContextActions");
        const mainView = document.getElementById("drawerMainView");
        if (chatActions) chatActions.style.display = "none";
        if (mainView) delete mainView.dataset.context;

        drawer.classList.remove("active");
        scrim.classList.remove("active");
        document.documentElement.style.overflow = "";
      }

      if (openBtn && !openBtn.dataset.yukiSettingsBound) {
        openBtn.dataset.yukiSettingsBound = "1";
        openBtn.addEventListener("click", show);
      }
      if (navBtn && !navBtn.dataset.yukiSettingsBound) {
        navBtn.dataset.yukiSettingsBound = "1";
        navBtn.addEventListener("click", show);
      }
      if (closeBtn && !closeBtn.dataset.yukiSettingsBound) {
        closeBtn.dataset.yukiSettingsBound = "1";
        closeBtn.addEventListener("click", hide);
      }
      if (!scrim.dataset.yukiSettingsBound) {
        scrim.dataset.yukiSettingsBound = "1";
        scrim.addEventListener("click", hide);
      }
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bind, { once: true });
    } else {
      bind();
    }
  })();
} catch (err) {
  console.error(err);
}
