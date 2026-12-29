(() => {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches || !CSS.supports("scale", "1 1")) {
    return;
  }

  let stretchEl = null;
  let cardScroll = null;
  let lastY = 0;
  let lastX = 0;
  let pull = 0;

  function findScrollable(el) {
    for (; el && el !== document.body; el = el.parentElement) {
      if (
        el.scrollHeight > el.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(el).overflowY)
      ) {
        return el;
      }
    }
    return null;
  }

  function release() {
    const el = stretchEl;
    stretchEl = null;
    if (!el || !pull) return;
    pull = 0;

    const currentScale = getComputedStyle(el).scale;
    el.style.scale = "";
    if (currentScale === "none") return;

    el._an = el.animate([{ scale: currentScale }, { scale: "1 1" }], {
      duration: 900,
      easing: "cubic-bezier(.37,0,.25,1)",
    });
    el._an.onfinish = () => {
      if (!el.classList.contains("pc-card")) {
        el.style.transition = el.style.transformOrigin = "";
      }
    };
  }

  addEventListener("touchstart", (event) => {
    release();
    stretchEl = cardScroll = null;
    pull = 0;

    if (
      event.touches.length !== 1 ||
      event.target.closest("textarea, input, select, .pc-btns, .pc-pop, .pc-sh-top")
    ) {
      return;
    }

    const card = !event.target.closest(".pc-sheet-wrap") && event.target.closest(".pc-card");
    if (card) {
      if (+card.dataset.p < .999) return;
      stretchEl = card;
      cardScroll = card.querySelector(".pc-scroll") || card;
    } else {
      stretchEl =
        findScrollable(event.target) ||
        event.target.closest(
          ".yg-pg, .pc-sheet, .drawer-body, .user-sheet-modal, .inbox-scroll-body, .messages-container"
        );
    }

    if (!stretchEl) return;
    stretchEl.style.overscrollBehaviorY = "none";
    lastY = event.touches[0].clientY;
    lastX = event.touches[0].clientX;
  }, { passive: true, capture: true });

  addEventListener("touchmove", (event) => {
    if (!stretchEl) return;

    const y = event.touches[0].clientY;
    const x = event.touches[0].clientX;
    const dy = y - lastY;
    const dx = x - lastX;
    lastY = y;
    lastX = x;

    if (!pull && Math.abs(dx) > Math.abs(dy)) return;

    const scroller = cardScroll || stretchEl;
    const atTop = !cardScroll && stretchEl.scrollTop <= 0;
    const atBottom = scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 1;
    if (!pull && !(atTop && dy > 0) && !(atBottom && dy < 0)) return;

    const nextPull = pull + dy;
    pull = pull && nextPull * pull <= 0 ? 0 : nextPull;

    const amount = (cardScroll ? .06 : .025) * (1 - Math.exp(-Math.abs(pull) / 220));
    stretchEl._an?.cancel();
    if (!cardScroll) stretchEl.style.transition = "none";
    stretchEl.style.transformOrigin = pull > 0 ? "50% 0" : "50% 100%";
    stretchEl.style.scale = "1 " + (1 + amount);
  }, { passive: true, capture: true });

  addEventListener("touchend", release, { passive: true, capture: true });
  addEventListener("touchcancel", release, { passive: true, capture: true });
})();
