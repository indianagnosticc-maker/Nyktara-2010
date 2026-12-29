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
    el.style.pointerEvents = "none";
    if (isReduced()) return el.remove();
    el.animate(
      [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.85)" }],
      { duration: 180, easing: "ease", fill: "forwards" }
    ).onfinish = () => el.remove();
  }

  function show({ app, menu, left, top, mine, current, pick }) {
    hide();
    const placeX = (w) =>
      Math.max(10, Math.min(mine ? left + menu.offsetWidth - w : left, app.clientWidth - w - 10));
    const width = 216;
    const x = placeX(width);
    const y = top - 56;

    const popup = (box = makeEl("div", "ny-react"));
    Object.assign(popup.style, {
      left: x + "px",
      top: y + "px",
      width: width + "px",
      transformOrigin: mine ? "bottom right" : "bottom left",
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

    if (!isReduced()) {
      popup.animate(
        [{ opacity: 0, transform: "scale(.88)" }, { opacity: 1, transform: "none" }],
        { duration: 220, easing: EASE }
      );
      [...bar.children].forEach((child, i) => {
        child.animate(
          [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "none" }],
          { duration: 180, delay: 25 + i * 20, easing: EASE, fill: "backwards" }
        );
      });
    }

    const morph = (from, to) => {
      Object.assign(popup.style, to);
      if (!isReduced()) popup.animate([from, to], { duration: 360, easing: EASE });
    };
    const fadeIn = (node) =>
      isReduced() || node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });

    const closedStyle = {
      width: width + "px",
      height: "48px",
      left: x + "px",
      top: y + "px",
      borderRadius: "24px",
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
        const from = { ...openStyle };
        popup.replaceChildren(bar);
        morph(from, closedStyle);
        fadeIn(bar);
        menu.classList.add("open");
      };

      const w = Math.min(320, app.clientWidth - 20);
      const openStyle = {
        width: w + "px",
        height: "230px",
        left: placeX(w) + "px",
        top: Math.max(64, Math.min(y, app.clientHeight - 242)) + "px",
        borderRadius: "18px",
      };

      popup.replaceChildren(grid, less);
      menu.classList.remove("open");
      Object.assign(popup.style, openStyle);
      if (isReduced()) return;

      const dx = x - parseFloat(openStyle.left);
      const dy = y - parseFloat(openStyle.top);
      popup.animate(
        [
          { clipPath: `inset(${dy}px ${w - width - dx}px ${230 - 48 - dy}px ${dx}px round 24px)` },
          { clipPath: "inset(0px 0px 0px 0px round 18px)" },
        ],
        { duration: 180, easing: EASE }
      );
      fadeIn(grid);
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
    const before = getComputedStyle(row).marginBottom;
    const old = bubble.querySelector(":scope > .ny-chips");
    const had = new Set([...(old?.querySelectorAll(".ny-chip") || [])].map((c) => c.dataset.em));
    old?.remove();

    chipsCorner(row, msg);
    const keepBottom = () => {
      if (pinned) scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
    };
    keepBottom();

    if (isReduced() || !row.isConnected) return;

    bubble.querySelectorAll(":scope > .ny-chips > .ny-chip").forEach((chip) => {
      if (!had.has(chip.dataset.em)) {
        chip.animate(
          [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "none" }],
          { duration: 280, easing: EASE }
        );
      }
    });

    const after = getComputedStyle(row).marginBottom;
    if (before === after) return;
    const move = row.animate([{ marginBottom: before }, { marginBottom: after }], {
      duration: 220,
      easing: EASE,
    });
    const follow = () => {
      keepBottom();
      if (move.playState === "running") requestAnimationFrame(follow);
    };
    follow();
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
    const fromH = bubble.offsetHeight;
    const old = bubble.querySelector(":scope > .ny-chips");
    const had = new Set([...(old?.querySelectorAll(".ny-chip") || [])].map((c) => c.dataset.em));
    old?.remove();

    bubble.style.removeProperty("width");
    bubble.__fit = null;
    chipsPlain(row, msg, uid, person);
    window.__nyFit?.();
    if (isReduced() || !bubble.isConnected) return;

    const toH = bubble.offsetHeight;
    const fresh = bubble.querySelector(":scope > .ny-chips");
    fresh?.querySelectorAll(".ny-chip").forEach((chip) => {
      if (!had.has(chip.dataset.em)) {
        chip.animate(
          [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }],
          { duration: 280, easing: EASE }
        );
      }
    });

    const setProp = (k, v) => bubble.style.setProperty(k, v);
    const prevPos = bubble.style.position;
    setProp("box-sizing", "border-box");
    setProp("overflow", "hidden");
    if (getComputedStyle(bubble).position === "static") setProp("position", "relative");

    let raf = 0;
    const start = performance.now();
    const done = () => {
      cancelAnimationFrame(raf);
      bubble.__stop = null;
      ["box-sizing", "overflow", "height"].forEach((k) => bubble.style.removeProperty(k));
      bubble.style.position = prevPos;
    };

    const frame = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 260));
      const eased = 1 - Math.pow(1 - t, 3);
      setProp("height", fromH + (toH - fromH) * eased + "px");
      if (pinned) scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
      if (t < 1) raf = requestAnimationFrame(frame);
      else done();
    };

    bubble.__stop = done;
    frame(start);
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
