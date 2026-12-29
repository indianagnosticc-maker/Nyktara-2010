window.nyAsk = function (message, okLabel = "OK", isDanger = false, copyValue) {
  return new Promise((resolve) => {
    document.querySelector(".nyc")?.remove();

    const overlay = document.createElement("div");
    overlay.className = "nyc";
    overlay.innerHTML =
      '<div class="nyc-box" role="dialog" aria-modal="true">' +
      "<p></p>" +
      '<div class="nyc-btns">' +
      '<button type="button" class="nyc-no">Cancel</button>' +
      '<button type="button" class="nyc-ok"></button>' +
      "</div>" +
      "</div>";

    const textEl = overlay.querySelector("p");
    const okBtn = overlay.querySelector(".nyc-ok");
    const cancelBtn = overlay.querySelector(".nyc-no");

    textEl.textContent = message;
    okBtn.textContent = okLabel;
    if (isDanger) okBtn.classList.add("danger");

    const details = {
      "Log out": [
        "You will be signed out of your account on this device. Your profile and chats remain saved.",
        "To continue where you left off, simply sign in again with your email and password.",
      ],
      Leave: ["You will stop receiving messages from this group."],
      Delete: ["This action is permanent and cannot be undone."],
      Clear: ["Cleared messages cannot be brought back."],
    }[okLabel];

    // the question is the title, anything after it joins the paragraph
    if (details) {
      const [, title, rest] = message.match(/^([^?]*\?)\s*(.*)$/s) || [null, message, ""];
      textEl.textContent = title;
      const copy = document.createElement("div");
      copy.className = "acct-copy";
      [rest, ...details].filter(Boolean).forEach((line) => {
        const p = document.createElement("p");
        p.textContent = line;
        copy.append(p);
      });
      textEl.after(copy);
    }

    if (copyValue) {
      const input = document.createElement("input");
      input.readOnly = true;
      input.value = copyValue;
      input.onfocus = () => input.select();
      textEl.after(input);
      cancelBtn.remove();
    }

    function done(result) {
      overlay.remove();
      resolve(result);
    }

    ["pointerdown", "touchstart", "touchmove", "touchend"].forEach((evt) => {
      overlay.addEventListener(evt, (e) => e.stopPropagation(), { passive: true });
    });

    overlay.addEventListener("click", (e) => {
      e.stopPropagation();
      if (e.target === okBtn) {
        done(true);
      } else if (e.target === overlay || e.target === cancelBtn) {
        done(false);
      }
    });

    document.body.appendChild(overlay);
    okBtn.focus({ preventScroll: true });
  });
};
