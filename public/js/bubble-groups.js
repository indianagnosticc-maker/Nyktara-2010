(function () {
  var container = document.getElementById("messagesContainer");
  if (!container) return;

  function isRow(node) {
    return !!(node && node.nodeType === 1 && node.classList.contains("chat-message-row"));
  }

  function isVisible(el) {
    return el.style.display !== "none" && !el.hidden;
  }

  function hasIgReply(row) {
    if (row.__igRep === undefined) {
      row.__igRep = !!row.querySelector(".ig-reply");
    }
    return row.__igRep;
  }

  function nextVisible(node) {
    var cur = node.nextElementSibling;
    while (cur && (cur.id === "typingIndicator" || !isVisible(cur))) {
      cur = cur.nextElementSibling;
    }
    return cur;
  }

  var rafId = 0;

  function regroup() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    var children = container.children;
    var rows = [];
    for (var i = 0; i < children.length; i++) {
      if (isRow(children[i]) && isVisible(children[i])) {
        rows.push(children[i]);
      }
    }

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var next = rows[i + 1];
      var isEnd = true;

      if (
        next &&
        next === nextVisible(row) &&
        next.classList.contains("is-mine") === row.classList.contains("is-mine") &&
        next.dataset.by === row.dataset.by &&
        !hasIgReply(next)
      ) {
        isEnd = false;
      }

      if (row.classList.contains("grp-end") !== isEnd) {
        row.classList.toggle("grp-end", isEnd);
      }

      var prev = rows[i - 1];
      var isCont = !!(
        prev &&
        prev.classList.contains("is-mine") === row.classList.contains("is-mine") &&
        prev.dataset.by === row.dataset.by &&
        !hasIgReply(row) &&
        row === nextVisible(prev)
      );

      if (row.classList.contains("grp-cont") !== isCont) {
        row.classList.toggle("grp-cont", isCont);
      }
    }
  }

  function schedule() {
    if (!rafId) rafId = requestAnimationFrame(regroup);
  }

  new MutationObserver(schedule).observe(container, { childList: true });
  regroup();
  window.__rg_bubbleGroupJs = regroup;
})();
