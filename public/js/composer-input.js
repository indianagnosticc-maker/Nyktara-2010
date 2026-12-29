(function () {
  var input = document.getElementById("chatInputText");
  if (!input) return;

  var sendBtn = document.getElementById("btnSendMessage");
  var messages = document.getElementById("messagesContainer");
  var msgMenu = document.getElementById("msgMenu");
  var msgScrim = document.getElementById("msgMenuScrim");

  var focused = false;
  var holdUntil = 0;
  var keepSelector = ".msg-bubble, #msgMenu, #msgMenuScrim, #btnSendMessage, .ny-react";

  input.addEventListener("focus", function () {
    focused = true;
  });

  var vv = window.visualViewport;
  var maxHeightByWidth = {};
  var wasKbOpen = false;

  function isKbOpen() {
    if (!vv) return true;
    var w = Math.round(vv.width);
    var h = vv.height * vv.scale;
    maxHeightByWidth[w] = Math.max(
      maxHeightByWidth[w] || 0,
      h,
      w === Math.round(window.innerWidth) ? window.innerHeight : 0
    );
    return maxHeightByWidth[w] - h > 150;
  }

  function release() {
    holdUntil = 0;
    focused = false;
    if (document.activeElement === input) input.blur();
  }

  if (vv) {
    isKbOpen();
    vv.addEventListener("resize", function () {
      var open = isKbOpen();
      if (wasKbOpen && !open) release();
      wasKbOpen = open;
    });
  }

  document.addEventListener("pointerdown", function (e) {
    if (
      e.pointerType === "touch" &&
      e.target.closest &&
      e.target.closest(".msg-bubble, #msgMenu, #msgMenuScrim") &&
      !isKbOpen()
    ) {
      release();
    }
  }, true);

  function refocus() {
    try {
      input.focus({ preventScroll: true });
    } catch (err) {
      console.warn(err);
    }
  }

  input.addEventListener("blur", function () {
    if (Date.now() > holdUntil) {
      focused = false;
      return;
    }
    refocus();
    if (window.queueMicrotask) {
      queueMicrotask(function () {
        if (document.activeElement !== input) refocus();
      });
    }
  });

  document.addEventListener("pointerdown", function (e) {
    var target = e.target;
    if (!target || !target.closest) return;
    if (focused && target.closest(keepSelector)) {
      holdUntil = Date.now() + 3000;
    } else if (!target.closest(keepSelector)) {
      holdUntil = 0;
    }
  }, true);

  function blockFocusSteal(el) {
    if (!el) return;
    el.addEventListener("mousedown", function (e) {
      if (focused) e.preventDefault();
    });
  }

  blockFocusSteal(sendBtn);
  blockFocusSteal(msgMenu);
  blockFocusSteal(msgScrim);
  blockFocusSteal(document.getElementById("replyBarClose"));

  document.addEventListener("mousedown", function (e) {
    if (focused && e.target.closest && e.target.closest(".ny-react")) {
      e.preventDefault();
    }
  }, true);

  if (messages) {
    messages.addEventListener("mousedown", function (e) {
      if (focused && e.target.closest && e.target.closest(".msg-bubble")) {
        e.preventDefault();
      }
    });
    messages.addEventListener("selectstart", function (e) {
      var el = e.target && (e.target.nodeType === 1 ? e.target : e.target.parentElement);
      if (focused && el && el.closest && el.closest(".msg-bubble")) {
        e.preventDefault();
      }
    });
  }

  if (sendBtn) {
    sendBtn.addEventListener("click", function () {
      holdUntil = Date.now() + 1500;
      refocus();
    });
  }
})();
