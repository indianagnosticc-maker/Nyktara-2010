(function () {
  const blurTargets =
    ".chat-card, .gx-row, .gx-mr, .msg-menu-row, .profile-pill-btn, .gx-empty-create, .settings-row, .ai-companion-card, button";

  function dropFocus() {
    const active = document.activeElement;
    if (
      active &&
      active !== document.body &&
      active.matches &&
      active.matches(blurTargets) &&
      !active.matches("input,textarea,select,[contenteditable]")
    ) {
      try {
        active.blur();
      } catch (err) {
        console.warn(err);
      }
    }
  }

  ["pointerup", "touchend", "click"].forEach((evt) => {
    document.addEventListener(evt, () => {
      setTimeout(dropFocus, 60);
      setTimeout(dropFocus, 350);
    }, true);
  });

  let lastGroupTouch = 0;

  document.addEventListener("pointerdown", (event) => {
    if (event.target && event.target.closest && event.target.closest(".gx-row[data-id]")) {
      lastGroupTouch = Date.now();
    }
  }, true);

  document.addEventListener("pointerup", (event) => {
    if (
      event.target &&
      event.target.closest &&
      event.target.closest(".gx-row[data-id], #msgMenu, .msg-menu-scrim")
    ) {
      lastGroupTouch = Date.now();
    }
  }, true);

  function shouldBlockFileClick(el) {
    return (
      el.type === "file" &&
      Date.now() - lastGroupTouch < 1500 &&
      !document.querySelector(".gx-ov, #pfpPicker, .pc-sheet-wrap.on, .pc-wrap")
    );
  }

  const origInputClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (shouldBlockFileClick(this)) return;
    return origInputClick.apply(this, arguments);
  };

  const origElClick = HTMLElement.prototype.click;
  HTMLElement.prototype.click = function () {
    if (this instanceof HTMLInputElement && shouldBlockFileClick(this)) return;
    return origElClick.apply(this, arguments);
  };

  document.addEventListener("contextmenu", (event) => {
    if (event.target && event.target.closest && event.target.closest(".gx-row[data-id]")) {
      event.preventDefault();
    }
  }, true);
})();
