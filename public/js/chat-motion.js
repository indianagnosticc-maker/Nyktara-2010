(function () {
  var list = document.getElementById("messagesContainer");
  var dock = document.querySelector("#screenChat .composer-dock");
  var screen = document.getElementById("screenChat");
  var replyBar = document.getElementById("replyBar");

  function isReduced() {
    return (
      document.documentElement.getAttribute("data-p-rm") === "1" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  var lastDockPad = 0;
  var dockRaf = 0;
  var lastBarH = 0;

  function syncDockPad() {
    if (dockRaf) {
      cancelAnimationFrame(dockRaf);
      dockRaf = 0;
    }
    if (!list || !dock || !screen) return;

    var dockH = dock.offsetHeight;
    if (!dockH) return;
    var pad = dockH + 6;
    if (pad === lastDockPad) return;

    var atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 12;
    var barH = replyBar ? replyBar.offsetHeight : 0;
    lastBarH = barH;

    if (
      lastDockPad &&
      list.getAnimations({ subtree: true }).some(function (anim) {
        return anim.id === "ny-slide";
      })
    ) {
      atBottom = false;
    }

    lastDockPad = pad;
    screen.style.setProperty("--dock-pad", pad + "px");

    if (atBottom) {
      var prev = list.style.scrollBehavior;
      list.style.scrollBehavior = "auto";
      list.scrollTop = list.scrollHeight;
      list.style.scrollBehavior = prev;
    }

    window.__nySyncScrollState && window.__nySyncScrollState();
  }

  function scheduleDockPad() {
    if (!dockRaf) dockRaf = requestAnimationFrame(syncDockPad);
  }

  window.__nySyncDockPad = syncDockPad;
  if (list && dock && window.ResizeObserver) {
    new ResizeObserver(scheduleDockPad).observe(dock);
  }

  window.__nyGlide = function (box) {
    if (isReduced()) return;
    var rows = [].slice.call(box.querySelectorAll(".chat-message-row"));
    var tops = new Map(
      rows.map(function (row) {
        return [row, row.getBoundingClientRect().top];
      })
    );

    return function () {
      if (
        !rows.some(function (row) {
          return !row.isConnected;
        }) ||
        [].some.call(box.querySelectorAll(".chat-message-row"), function (row) {
          return !tops.has(row);
        })
      ) {
        return;
      }

      var boxRect = box.getBoundingClientRect();
      rows.forEach(function (row) {
        if (!row.isConnected) return;
        var rect = row.getBoundingClientRect();
        if (rect.bottom < boxRect.top - 120 || rect.top > boxRect.bottom + 120) return;

        var delta = tops.get(row) - rect.top;
        if (Math.abs(delta) >= 2 && Math.abs(delta) < 500) {
          row.getAnimations().forEach(function (anim) {
            if (anim.id === "ny-slide" || anim.id === "ny-glide") anim.cancel();
          });
          var anim = row.animate(
            [{ transform: "translate3d(0," + delta.toFixed(2) + "px,0)" }, { transform: "translate3d(0,0,0)" }],
            { duration: 200, easing: "cubic-bezier(.22,1,.36,1)" }
          );
          anim.id = "ny-glide";
        }
      });
    };
  };

  var backBtn = document.getElementById("btnChatBack");
  var vv = window.visualViewport;
  var fullHeight = 0;
  var wasOpen = false;
  var replaying = false;

  if (backBtn && vv) {
    function measure() {
      fullHeight = Math.max(fullHeight, vv.height);
    }

    measure();
    vv.addEventListener("resize", measure);
    window.addEventListener("orientationchange", function () {
      fullHeight = 0;
    });

    backBtn.addEventListener("pointerdown", function () {
      wasOpen = fullHeight - vv.height > 150;
    }, true);

    window.addEventListener("click", function (e) {
      if (replaying || !wasOpen || !backBtn.contains(e.target)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      wasOpen = false;
      if (document.activeElement) document.activeElement.blur();

      var idleTimer;
      var capTimer;

      function proceed() {
        clearTimeout(idleTimer);
        clearTimeout(capTimer);
        vv.removeEventListener("resize", waitForSettle);
        replaying = true;
        backBtn.click();
        replaying = false;
      }

      function waitForSettle() {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(proceed, 90);
      }

      vv.addEventListener("resize", waitForSettle);
      capTimer = setTimeout(proceed, 400);
    }, true);
  }
})();
