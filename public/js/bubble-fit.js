(() => {
  const box = document.getElementById("messagesContainer");
  if (!box) return;

  const root = document.documentElement;
  let queued = false;
  let rafId = 0;
  let gen = 0;
  let lastBub = root.dataset.pBub;
  let lastCw = 0;
  let needAll = true;
  const dirty = new Set();

  function skipTarget(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return true;
    return !!el.closest("#typingIndicator,.ny-chips,.swipe-reply-ic,.msg-time,.dc-name,.msg-avatar");
  }

  function markNode(node) {
    if (!node || skipTarget(node)) return;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return;

    const own = el.closest(".msg-bubble");
    if (own) {
      dirty.add(own);
      return;
    }
    if (el === box) {
      needAll = true;
      return;
    }
    if (el.classList?.contains("chat-message-row")) {
      const bubble = el.querySelector(".msg-bubble");
      if (bubble) dirty.add(bubble);
      return;
    }
    el.querySelectorAll?.(".msg-bubble").forEach((bubble) => dirty.add(bubble));
  }

  function measure(bubble, minTwoLines) {
    bubble.style.removeProperty("width");
    if (!bubble.offsetWidth) return;

    const setWidth = (w) => { bubble.style.width = w + "px"; };
    bubble.classList.add("ny-measure");
    const height = bubble.offsetHeight;

    if (height < minTwoLines) {
      bubble.classList.remove("ny-measure");
      return;
    }

    let lo = 40;
    let hi = bubble.offsetWidth;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      setWidth(mid);
      if (bubble.offsetHeight > height || bubble.scrollWidth > bubble.clientWidth) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }

    bubble.classList.remove("ny-measure");
    setWidth(hi);
  }

  function fit(targets) {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    queued = false;

    if (targets) {
      if (targets === true) {
        needAll = true;
      } else if (Array.isArray(targets)) {
        targets.forEach(markNode);
      } else {
        markNode(targets);
      }
    }

    const bubOn = root.dataset.pBub === "1";
    if (!bubOn) {
      if (lastBub === "1" || needAll) {
        box.querySelectorAll(".msg-bubble[style]").forEach((bubble) => {
          bubble.style.removeProperty("width");
          bubble.__fit = null;
        });
      }
      lastBub = root.dataset.pBub;
      dirty.clear();
      needAll = false;
      return;
    }

    const cw = box.clientWidth;
    if (!cw) return;
    if (lastBub !== "1" || cw !== lastCw) {
      lastBub = "1";
      lastCw = cw;
      needAll = true;
    }

    const list = needAll
      ? box.querySelectorAll(".msg-bubble:not(.emo):not(.ph):not(.is-deleted)")
      : [...dirty];
    needAll = false;
    dirty.clear();
    if (!list.length) return;

    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 6;
    let minTwoLines = 0;
    let changed = false;

    for (let i = 0; i < list.length; i++) {
      const bubble = list[i];
      if (!bubble.isConnected || bubble.__stop || bubble.__popping) continue;
      if (
        bubble.classList.contains("emo") ||
        bubble.classList.contains("ph") ||
        bubble.classList.contains("is-deleted")
      ) {
        continue;
      }
      if (bubble.querySelector(".msg-quote,.msg-fwd,.msg-photo")) continue;
      if (
        bubble.__fit &&
        bubble.__fit.g === gen &&
        bubble.__fit.cw === cw &&
        bubble.__fit.w === bubble.style.width
      ) {
        continue;
      }

      if (!minTwoLines) {
        minTwoLines = 2 * (parseFloat(getComputedStyle(bubble).lineHeight) || 20);
      }
      const prevW = bubble.style.width;
      measure(bubble, minTwoLines);
      bubble.__fit = { g: gen, cw, w: bubble.style.width };
      if (bubble.style.width !== prevW) changed = true;
    }

    if (changed && atEnd) {
      const prev = box.style.scrollBehavior;
      box.style.scrollBehavior = "auto";
      box.scrollTop = box.scrollHeight;
      box.style.scrollBehavior = prev;
      window.__nySyncScrollState?.();
    }
  }

  function schedule() {
    if (!queued) {
      queued = true;
      rafId = requestAnimationFrame(() => fit());
    }
  }

  window.__nyFit = fit;

  new MutationObserver((records) => {
    let any = false;
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      if (rec.type === "characterData") {
        if (!skipTarget(rec.target)) {
          markNode(rec.target);
          any = true;
        }
      } else {
        for (let j = 0; j < rec.addedNodes.length; j++) {
          const node = rec.addedNodes[j];
          if (!skipTarget(node)) {
            markNode(node);
            any = true;
          }
        }
      }
    }
    if (any) schedule();
  }).observe(box, { childList: true, subtree: true, characterData: true });

  new MutationObserver(() => {
    gen++;
    needAll = true;
    schedule();
  }).observe(root, { attributes: true, attributeFilter: ["data-p-bub", "data-p-fs", "data-p-cb"] });

  new ResizeObserver(() => {
    const cw = box.clientWidth;
    if (cw && cw !== lastCw) {
      needAll = true;
      schedule();
    }
  }).observe(box);

  document.fonts?.ready.then(() => {
    gen++;
    needAll = true;
    schedule();
  });

  schedule();
})();
