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
      home: "Home",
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
        if (!btn.querySelector(".nl")) {
          var label = document.createElement("span");
          label.className = "nl";
          label.textContent = labelsMap[btn.dataset.n] || "";
          btn.appendChild(label);
        }
      });

      var lastRect = null;
      var queued = 0;
      var searchSyncQueued = 0;

      function measureBtn(btn) {
        return {
          x: btn.offsetLeft,
          y: btn.offsetTop,
          w: btn.offsetWidth,
          h: btn.offsetHeight,
        };
      }

      function paint(rect) {
        lastRect = rect;
        nav.style.setProperty("--bx", rect.x + "px");
        nav.style.setProperty("--by", rect.y + "px");
        nav.style.setProperty("--bw", rect.w + "px");
        nav.style.setProperty("--bh", rect.h + "px");
      }

      function syncLabels() {
        buttons.forEach(function (btn) {
          var label = btn.querySelector(".nl");
          if (label) {
            label.style.maxWidth = "";
          }
        });
      }

      function moveBubble() {
        var active = nav.querySelector("button.on");
        syncLabels();
        if (!active || !active.offsetWidth) {
          nav.classList.remove("has-bubble");
          lastRect = null;
          return;
        }
        paint(measureBtn(active));
        nav.classList.add("has-bubble");
      }

      function scheduleMove() {
        if (queued) return;
        queued = 1;
        requestAnimationFrame(function () {
          queued = 0;
          try {
            moveBubble(true);
          } catch (err) {
            console.warn(err);
          }
        });
      }

      buttons.forEach(function (btn) {
        new MutationObserver(scheduleMove).observe(btn, {
          attributes: true,
          attributeFilter: ["class"],
        });
      });

      var relayoutTimer = 0;
      function relayout() {
        clearTimeout(relayoutTimer);
        relayoutTimer = setTimeout(function () {
          try {
            moveBubble(false);
          } catch (err) {
            console.warn(err);
          }
        }, 60);
      }

      if (window.ResizeObserver) new ResizeObserver(relayout).observe(nav.parentElement);
      window.addEventListener("resize", relayout);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

      var header = document.getElementById("appHeader");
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

      moveBubble(false);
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
