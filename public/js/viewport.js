try {
  (function () {
    var vv = window.visualViewport;
    var root = document.documentElement;
    var body = document.body;
    if (!vv) return;

    var lastHeight = 0;
    var lastOffsetTop = -1;
    var scrollEls = null;

    function lockScroll() {
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
      if (root.scrollTop) root.scrollTop = 0;
      if (body.scrollTop) body.scrollTop = 0;
      if (!scrollEls || !scrollEls.length) {
        scrollEls = document.querySelectorAll(".device-wrapper, .screen");
      }
      for (var i = 0; i < scrollEls.length; i++) {
        if (scrollEls[i].scrollTop) scrollEls[i].scrollTop = 0;
        if (scrollEls[i].scrollLeft) scrollEls[i].scrollLeft = 0;
      }
    }

    function sync() {
      if (vv.scale > 1.02) {
        if (lastOffsetTop !== 0) {
          lastOffsetTop = 0;
          body.style.transform = "";
        }
        return;
      }

      var h = Math.round(vv.height);
      if (h > 0 && h !== lastHeight) {
        lastHeight = h;
        if (!(window.__kbHold && window.__kbHold(h))) {
          root.style.setProperty("--app-h", h + "px");
        }
      }

      var offsetTop = Math.round(vv.offsetTop) || 0;
      if (offsetTop !== lastOffsetTop) {
        lastOffsetTop = offsetTop;
        body.style.top = "0px";
        body.style.transform = offsetTop ? "translate3d(0," + offsetTop + "px,0)" : "";
      }

      lockScroll();
    }

    var burstId = 0;
    function burstSync() {
      var start = performance.now();
      var id = ++burstId;
      var stable = 0;
      var prevH = lastHeight;
      var prevOff = lastOffsetTop;

      function tick(now) {
        if (id !== burstId) return;
        sync();
        if (lastHeight === prevH && lastOffsetTop === prevOff) {
          stable++;
        } else {
          stable = 0;
          prevH = lastHeight;
          prevOff = lastOffsetTop;
        }
        if (now - start < 500 && stable < 6) {
          requestAnimationFrame(tick);
        }
      }

      tick(start);
    }

    vv.addEventListener("resize", sync, { passive: true });
    vv.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("scroll", lockScroll, { passive: true });
    document.addEventListener("focusin", function (e) {
      var target = e.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        burstSync();
      }
    }, true);
    document.addEventListener("focusout", burstSync, true);
    window.addEventListener("orientationchange", function () {
      setTimeout(sync, 150);
    }, { passive: true });

    sync();
  })();
} catch (err) {
  console.error(err);
}

try {
  (function () {
    var drawer = document.getElementById("settingsDrawer");
    if (drawer) {
      function syncDrawerCtx() {
        if (drawer.classList.contains("chat-context")) {
          drawer.dataset.ctx = "chat";
        } else if (drawer.classList.contains("menu-context")) {
          drawer.dataset.ctx = "menu";
        }
      }
      new MutationObserver(syncDrawerCtx).observe(drawer, {
        attributes: true,
        attributeFilter: ["class"],
      });
      syncDrawerCtx();
    }

    var prefsKey = "yukiPrefs";
    var root = document.documentElement;
    var defaults = {
      amoled: 1,
      fs: 1,
      accent: 0,
      rm: 0,
      hc: 0,
      cl: 0,
      hp: 0,
      ts: 0,
      mav: 1,
      cb: 1,
      bub: 0,
      notif: 1,
    };

    var prefs = {};
    var key;
    for (key in defaults) prefs[key] = defaults[key];
    try {
      var stored = JSON.parse(localStorage.getItem(prefsKey) || "{}");
      for (key in defaults) {
        if (typeof stored[key] === "number") prefs[key] = stored[key];
      }
    } catch (err) {
      console.warn(err);
    }
    prefs.amoled = 1;
    prefs.ts = 0;
    prefs.cb = 1;

    var labels = {
      fs: ["Small", "Medium", "Large"],
      accent: ["Ocean", "Royal", "Sky", "Indigo", "Grey"],
    };
    var attrMap = {
      amoled: "pAmoled",
      fs: "pFs",
      accent: "pAccent",
      rm: "pRm",
      hc: "pHc",
      cl: "pCl",
      ts: "pTs",
      mav: "pMav",
      cb: "pCb",
      bub: "pBub",
    };

    var deferRootAttrs = false;

    function apply() {
      var amoled = prefs.amoled && root.getAttribute("data-theme") === "dark" ? 1 : 0;
      if (!deferRootAttrs) {
        for (var k in attrMap) root.dataset[attrMap[k]] = String(prefs[k]);
        root.dataset.pAmoled = String(amoled);
        if (!prefs.bub) root.dataset.pMav = "1";
      }

      var rows = document.querySelectorAll("[data-pref]");
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var name = row.dataset.pref;
        if (name === "reset") continue;

        var sw = row.querySelector("[data-sw]");
        var val = row.querySelector("[data-val]");
        if (sw) sw.classList.toggle("on", name === "amoled" ? !!amoled : !!prefs[name]);
        if (val && labels[name]) val.textContent = labels[name][prefs[name]];
      }
      syncAvatarRow();
    }

    function avatarRowLocked() {
      return !!prefs.bub;
    }

    function syncAvatarRow() {
      var row = document.getElementById("rowChatAvatars");
      if (!row) return;
      var locked = avatarRowLocked();
      row.classList.toggle("pref-disabled", locked);
      row.style.opacity = locked ? ".45" : "";
      row.style.pointerEvents = locked ? "none" : "";
    }

    function save() {
      prefs.amoled = 1;
      prefs.ts = 0;
      prefs.cb = 1;
      try {
        localStorage.setItem(prefsKey, JSON.stringify(prefs));
      } catch (err) {
        console.warn(err);
      }
    }

    document.addEventListener("click", function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      if (prefs.hp && navigator.vibrate && target.closest("button,.settings-row,.chat-card")) {
        try {
          navigator.vibrate(8);
        } catch (err) {
          console.warn(err);
        }
      }

      var row = target.closest("[data-pref]");
      if (!row) return;
      var name = row.dataset.pref;
      if (name === "mav" && avatarRowLocked()) return;

      if (name === "reset") {
        for (var k in defaults) prefs[k] = defaults[k];
      } else if (row.dataset.type === "cycle") {
        prefs[name] = (prefs[name] + 1) % Number(row.dataset.n);
      } else {
        prefs[name] = prefs[name] ? 0 : 1;
      }

      var messages = document.getElementById("messagesContainer");
      if (
        name === "bub" &&
        messages &&
        messages.animate &&
        !prefs.rm &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        save();
        var nearBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 90;
        var boxTop = messages.getBoundingClientRect().top;
        var midY = boxTop + messages.clientHeight / 2;
        var anchor = null;
        var anchorOffset = 0;
        if (!nearBottom) {
          var rowList = messages.querySelectorAll(".chat-message-row");
          for (var r = 0; r < rowList.length; r++) {
            var rr = rowList[r].getBoundingClientRect();
            if (rr.bottom > midY) {
              anchor = rowList[r];
              anchorOffset = rr.top - boxTop;
              break;
            }
          }
        }

        function keepAnchor() {
          var prevBehavior = messages.style.scrollBehavior;
          messages.style.scrollBehavior = "auto";
          if (nearBottom) {
            messages.scrollTop = messages.scrollHeight;
          } else if (anchor && anchor.isConnected) {
            var nextTop = anchor.getBoundingClientRect().top - messages.getBoundingClientRect().top;
            messages.scrollTop += nextTop - anchorOffset;
          }
          messages.style.scrollBehavior = prevBehavior;
          window.__nySyncScrollState && window.__nySyncScrollState();
        }

        deferRootAttrs = true;
        apply();
        deferRootAttrs = false;

        if (messages.__bubAnim) {
          messages.__bubAnim.cancel();
          messages.__bubAnim = null;
        }
        messages.style.willChange = "filter, opacity";

        var fadeOut = messages.animate(
          [{ filter: "blur(0px)", opacity: 1 }, { filter: "blur(5px)", opacity: 0 }],
          { duration: 180, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }
        );
        messages.__bubAnim = fadeOut;

        fadeOut.onfinish = function () {
          apply();
          window.__rg_bubbleGroupJs && window.__rg_bubbleGroupJs();
          window.__rg_dcGroupJs && window.__rg_dcGroupJs();
          window.__nyFit && window.__nyFit(true);
          keepAnchor();
          requestAnimationFrame(function () {
            window.__nyFit && window.__nyFit(true);
            keepAnchor();
            requestAnimationFrame(function () {
              keepAnchor();
              var fadeIn = messages.animate(
                [
                  { filter: "blur(5px)", opacity: 0 },
                  { filter: "blur(0px)", opacity: 1 },
                ],
                { duration: 280, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" }
              );
              messages.__bubAnim = fadeIn;
              fadeOut.cancel();
              fadeIn.onfinish = function () {
                fadeIn.cancel();
                messages.__bubAnim = null;
                messages.style.willChange = "";
              };
            });
          });
        };
      } else {
        save();
        apply();
      }
    });

    apply();

    var chatBox = document.getElementById("messagesContainer");
    if (chatBox) {
      new MutationObserver(syncAvatarRow).observe(chatBox, { attributes: true, attributeFilter: ["class"] });
    }
  })();
} catch (err) {
  console.error(err);
}

try {
  (function () {
    function byId(id) {
      return document.getElementById(id);
    }

    var header = byId("appHeader");
    var searchWrap = byId("searchBoxWrap");
    var searchInput = byId("searchInput");
    var searchLayer = byId("hdrSearchLayer");
    var slideLayer = byId("hdrSlideLayer");
    var unreadBadge = byId("directsUnreadBadge");
    var slideBtn = byId("btnToggleSlide");
    if (!header || !searchWrap || !searchLayer || !slideLayer) return;

    var mode = "";

    function setMode(nextMode, clearSearch) {
      var prev = mode;
      var wasSearch = prev === "search" || header.classList.contains("mode-search");
      mode = nextMode;

      header.classList.toggle("mode-search", nextMode === "search");
      header.classList.toggle("mode-slide", nextMode === "slide");
      searchWrap.classList.toggle("search-open", nextMode === "search");
      searchLayer.setAttribute("aria-hidden", nextMode === "search" ? "false" : "true");
      slideLayer.setAttribute("aria-hidden", nextMode === "slide" ? "false" : "true");
      byId("btnToggleSearch").setAttribute("aria-expanded", nextMode === "search" ? "true" : "false");
      slideBtn.setAttribute("aria-expanded", nextMode === "slide" ? "true" : "false");

      if (wasSearch && nextMode !== "search") {
        if (searchInput) searchInput.blur();
        var clearBtn = byId("searchClear");
        if (clearSearch && clearBtn && searchInput && searchInput.value) clearBtn.click();
        if (clearSearch) {
          var results = byId("searchResultsView");
          if (results) {
            results.classList.remove("active");
            results.innerHTML = "";
          }
          if (searchInput) searchInput.value = "";
          searchWrap.classList.remove("has-value");
        }
      }
    }

    byId("btnToggleSearch").addEventListener("click", function () {
      setMode("search");
    });
    byId("btnSearchToSlide").addEventListener("click", function () {
      setMode("", true);
    });
    byId("btnSlideToSearch").addEventListener("click", function () {
      setMode("search");
    });

    if (searchInput) {
      searchInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          searchInput.blur();
        }
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && mode) setMode("", true);
    });

    document.addEventListener("click", function (e) {
      if (!mode || !e.target || !e.target.closest) return;
      if (header.contains(e.target)) return;
      var clickedResult = !!e.target.closest("#searchResultsView .chat-card");
      if (clickedResult && window.innerWidth < 900) {
        mode = "";
        return;
      }
      setMode("", !clickedResult);
    });

    function syncDot() {
      var hasUnread =
        unreadBadge &&
        unreadBadge.style.display !== "none" &&
        unreadBadge.textContent.trim() !== "" &&
        unreadBadge.textContent.trim() !== "0";
      slideBtn.classList.toggle("unread-dot", !!hasUnread);
    }

    if (unreadBadge) {
      new MutationObserver(syncDot).observe(unreadBadge, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true,
      });
      syncDot();
    }
  })();
} catch (err) {
  console.error(err);
}

try {
  (function () {
    var view = document.getElementById("drawerProfileView");
    var saveAllBtn = document.getElementById("btnProfileSaveAll");
    var nameInput = document.getElementById("inputDisplayName");
    var userInput = document.getElementById("inputUsername");
    var saveNameBtn = document.getElementById("btnSaveDisplayName");
    var saveUserBtn = document.getElementById("btnSaveUsername");
    if (!view || !saveAllBtn || !nameInput || !userInput || !saveNameBtn || !saveUserBtn) return;

    var initial = { name: "", user: "" };

    function snapshot() {
      initial.name = nameInput.value;
      initial.user = userInput.value;
    }

    new MutationObserver(function () {
      if (view.classList.contains("active")) snapshot();
    }).observe(view, { attributes: true, attributeFilter: ["class"] });

    saveAllBtn.addEventListener("click", function () {
      var nameChanged = nameInput.value !== initial.name;
      var userChanged = userInput.value !== initial.user;
      if (nameChanged) saveNameBtn.click();
      if (userChanged) saveUserBtn.click();
      if (nameChanged || userChanged) setTimeout(snapshot, 0);
    });
  })();
} catch (err) {
  console.error(err);
}

(function () {
  let rafId = 0;

  function stop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  document.addEventListener("touchstart", (e) => {
    if (e.target.closest(".messages-container")) stop();
  }, { capture: true, passive: true });

  document.addEventListener("click", (e) => {
    const prefRow = e.target.closest("[data-pref]");
    if (!prefRow) return;
    const pref = prefRow.dataset.pref;
    if (pref === "bub" && document.documentElement.dataset.pRm !== "1" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stop();
      return;
    }
    const box = document.querySelector(".messages-container");
    if (!box || !box.clientHeight) return;

    stop();
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
    const boxTop = box.getBoundingClientRect().top;
    const midY = boxTop + box.clientHeight / 2;
    const anchor = nearBottom
      ? null
      : [...box.querySelectorAll(".chat-message-row")].find((row) => row.getBoundingClientRect().bottom > midY);
    const offset = anchor ? anchor.getBoundingClientRect().top - boxTop : 0;
    const deadline = performance.now() + 500;

    function fix() {
      const prev = box.style.scrollBehavior;
      box.style.scrollBehavior = "auto";
      if (nearBottom) {
        box.scrollTop = box.scrollHeight;
      } else if (anchor && anchor.isConnected) {
        const nextTop = anchor.getBoundingClientRect().top - box.getBoundingClientRect().top;
        box.scrollTop += nextTop - offset;
      }
      box.style.scrollBehavior = prev;
      rafId = performance.now() < deadline ? requestAnimationFrame(fix) : 0;
    }

    rafId = requestAnimationFrame(fix);
  }, true);
})();
