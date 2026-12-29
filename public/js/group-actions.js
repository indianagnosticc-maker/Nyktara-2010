try {
  document.getElementById("btnGroupAdd").addEventListener("click", function (e) {
    e.stopPropagation();
    if (window.__ygCreate) window.__ygCreate();
  });
} catch (err) {
  console.error(err);
}

try {
  (function () {
    var attempts = 0;
    var labelsMap = {
      home: "Chats",
      search: "Search",
      groups: "Groups",
      square: "Channels",
      me: "Profile",
    };

    function boot() {
      var nav = document.getElementById("botNav");
      if (!nav) return false;
      if (nav.__bb) return true;
      nav.__bb = 1;

      var buttons = [].slice.call(nav.querySelectorAll("button"));
      buttons.forEach(function (btn) {
        var label = btn.querySelector(".nl");
        if (!label) {
          label = document.createElement("span");
          label.className = "nl";
          btn.appendChild(label);
        }
        label.textContent = labelsMap[btn.dataset.n] || "";
        label.style.maxWidth = "";
      });

      var header = document.getElementById("appHeader");
      var searchSyncQueued = 0;
      if (header) {
        new MutationObserver(function () {
          if (searchSyncQueued) return;
          searchSyncQueued = 1;
          setTimeout(function () {
            searchSyncQueued = 0;
            if (header.classList.contains("mode-search")) return;
            var searchBtn = nav.querySelector('button[data-n="search"].on');
            var homeBtn = nav.querySelector('button[data-n="home"]');
            if (searchBtn && homeBtn) {
              searchBtn.classList.remove("on");
              homeBtn.classList.add("on");
            }
          }, 60);
        }).observe(header, { attributes: true, attributeFilter: ["class"] });
      }

      return true;
    }

    var timer = setInterval(function () {
      attempts++;
      var ready = false;
      try {
        ready = boot();
      } catch (err) {
        ready = true;
      }
      if (ready || attempts > 200) clearInterval(timer);
    }, 150);
  })();
} catch (err) {
  console.error(err);
}
