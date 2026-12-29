(() => {
  const QUICK = ["❤️", "👍", "🔥", "🥰"];
  const EASE = "cubic-bezier(.22,1,.36,1)";
  let box = null;

  const isReduced = () =>
    document.documentElement.dataset.pRm === "1" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const makeEl = (tag, cls, text) =>
    Object.assign(document.createElement(tag), { className: cls, textContent: text || "" });

  function hide() {
    const el = box;
    if (!el) return;
    box = null;
    el.remove();
  }

  function show({ app, menu, left, top, mine, current, pick }) {
    hide();
    const placeX = (w) =>
      Math.max(10, Math.min(mine ? left + menu.offsetWidth - w : left, app.clientWidth - w - 10));
    const width = 204;
    const x = placeX(width);
    const y = Math.max(52, top - 50);

    const popup = (box = makeEl("div", "ny-react"));
    Object.assign(popup.style, {
      left: x + "px",
      top: y + "px",
      width: width + "px",
    });

    const makeEmojiBtn = (emoji) => {
      const btn = makeEl("button", "ny-em" + (emoji === current ? " on" : ""), emoji);
      btn.type = "button";
      btn.onclick = () => pick(emoji);
      return btn;
    };

    const bar = makeEl("div", "ny-bar");
    const more = makeEl("button", "ny-more");
    more.type = "button";
    more.setAttribute("aria-label", "All emojis");
    more.innerHTML = '<svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg>';
    bar.append(...QUICK.map(makeEmojiBtn), more);
    popup.append(bar);
    app.append(popup);

    const closedStyle = {
      width: width + "px",
      height: "44px",
      left: x + "px",
      top: y + "px",
    };

    more.onclick = () => {
      const all = [...new Set([...QUICK, ...(window.__nyEmojis?.() || []).flatMap((g) => g.list)])];
      const grid = makeEl("div", "ny-grid");
      grid.append(...all.map(makeEmojiBtn));

      const less = makeEl("button", "ny-more ny-less");
      less.type = "button";
      less.setAttribute("aria-label", "Show fewer");
      less.innerHTML = '<svg viewBox="0 0 24 24"><path d="m7 14 5-5 5 5"/></svg>';
      less.onclick = () => {
        popup.replaceChildren(bar);
        Object.assign(popup.style, closedStyle);
        menu.classList.add("open");
      };

      const w = Math.min(316, app.clientWidth - 20);
      const openStyle = {
        width: w + "px",
        height: "224px",
        left: placeX(w) + "px",
        top: Math.max(54, Math.min(y, app.clientHeight - 236)) + "px",
      };

      popup.replaceChildren(grid, less);
      menu.classList.remove("open");
      Object.assign(popup.style, openStyle);
    };
  }

  function chipsCorner(row, msg) {
    const bubble = row.querySelector(".msg-bubble");
    const list = Object.entries(msg.reactions || {});
    row.classList.remove("has-react");
    if (!bubble || msg.deleted || !list.length) return;

    const counts = new Map();
    list.forEach(([, emoji]) => counts.set(emoji, (counts.get(emoji) || 0) + 1));

    const wrap = makeEl("div", "ny-chips");
    counts.forEach((n, emoji) => {
      const chip = makeEl("button", "ny-chip");
      chip.type = "button";
      chip.dataset.em = emoji;
      chip.append(makeEl("span", "ny-chip-em", emoji));
      if (n > 1) chip.append(makeEl("span", "ny-count", String(n)));
      wrap.append(chip);
    });
    bubble.append(wrap);
    row.classList.add("has-react");
  }

  function updateCorner(row, msg) {
    const bubble = row.querySelector(".msg-bubble");
    if (!bubble) return;

    const scroller = bubble.closest(".messages-container") || bubble.parentElement;
    const pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4;
    bubble.querySelector(":scope > .ny-chips")?.remove();
    chipsCorner(row, msg);
    if (pinned) scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
  }

  function chipsPlain(row, msg, uid, person) {
    const bubble = row.querySelector(".msg-bubble");
    const list = Object.entries(msg.reactions || {});
    if (!bubble || msg.deleted || !list.length) return;

    const groups = new Map();
    list.forEach(([who, emoji]) => groups.set(emoji, [...(groups.get(emoji) || []), who]));

    const wrap = makeEl("div", "ny-chips");
    groups.forEach((users, emoji) => {
      const chip = makeEl("button", "ny-chip" + (users.includes(uid) ? " on" : ""));
      chip.type = "button";
      chip.dataset.em = emoji;
      chip.append(makeEl("span", "ny-chip-em", emoji));
      users.slice(0, 3).forEach((who) => {
        const p = person?.(who) || {};
        const av = p.src
          ? Object.assign(makeEl("img", "ny-av"), { src: p.src, alt: "" })
          : makeEl("span", "ny-av", (p.name || "?").charAt(0).toUpperCase());
        chip.append(av);
      });
      if (users.length > 3) chip.append(makeEl("span", "ny-count", "+" + (users.length - 3)));
      wrap.append(chip);
    });
    bubble.append(wrap);
  }

  function updatePlain(row, msg, uid, person) {
    const bubble = row.querySelector(".msg-bubble");
    if (!bubble) return;

    bubble.__stop?.();
    const scroller = bubble.closest(".messages-container") || bubble.parentElement;
    const pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4;
    bubble.querySelector(":scope > .ny-chips")?.remove();
    bubble.style.removeProperty("width");
    bubble.__fit = null;
    chipsPlain(row, msg, uid, person);
    window.__nyFit?.();
    if (pinned) scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
  }

  const isBubbleMode = () => document.documentElement.dataset.pBub === "1";

  const chips = (row, msg, uid, person) => {
    row.__react = [msg, uid, person];
    (isBubbleMode() ? chipsCorner : chipsPlain)(row, msg, uid, person);
  };

  const update = (row, msg, uid, person) => {
    row.__react = [msg, uid, person];
    (isBubbleMode() ? updateCorner : updatePlain)(row, msg, uid, person);
  };

  let mode = isBubbleMode();
  new MutationObserver(() => {
    if (mode === isBubbleMode()) return;
    mode = isBubbleMode();
    document.querySelectorAll("#messagesContainer .chat-message-row").forEach((row) => {
      if (!row.__react) return;
      const bubble = row.querySelector(".msg-bubble");
      bubble?.__stop?.();
      bubble?.querySelector(":scope > .ny-chips")?.remove();
      row.classList.remove("has-react");
      chips(row, ...row.__react);
    });
    window.__nyFit?.();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-p-bub"] });

  window.__nyReact = { show, hide, chips, update };
})();
