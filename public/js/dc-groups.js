(function () {
  var container = document.getElementById("messagesContainer");
  if (!container) return;

  function isRow(node) {
    return !!(node && node.nodeType === 1 && node.classList.contains("chat-message-row"));
  }

  function isVisible(el) {
    return el.style.display !== "none" && !el.hidden;
  }

  function hasReply(row) {
    if (row.__dcRep === undefined) {
      row.__dcRep = !!row.querySelector(".dc-reply");
    }
    return row.__dcRep;
  }

  function prevVisible(node) {
    var cur = node.previousElementSibling;
    while (cur && (cur.id === "typingIndicator" || !isVisible(cur))) {
      cur = cur.previousElementSibling;
    }
    return cur;
  }

  function updateDividers() {
    var list = container.querySelectorAll(".message-date-divider");
    var today = new Date();
    var todayMs = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var day = el.dataset.day || "";
      if (el.__dcDay === day && el.__dcNow === todayMs) continue;

      var parts = day.split("-");
      if (parts.length !== 3) continue;

      var date = new Date(+parts[0], +parts[1], +parts[2]);
      var isOld = Math.round((todayMs - date.getTime()) / 864e5) >= 7;

      var label = el.querySelector(".dc-date-full");
      if (!label) {
        label = document.createElement("span");
        label.className = "dc-date-full";
        el.appendChild(label);
      }

      var text = date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      if (label.textContent !== text) label.textContent = text;
      if (el.classList.contains("dc-old") !== isOld) el.classList.toggle("dc-old", isOld);

      el.__dcDay = day;
      el.__dcNow = todayMs;
    }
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
      var prev = rows[i - 1];
      var isStart = true;
      var adjacent = false;

      if (prev && prev === prevVisible(row)) {
        adjacent = true;
        if (
          prev.dataset.by === row.dataset.by &&
          prev.classList.contains("is-mine") === row.classList.contains("is-mine") &&
          !hasReply(row)
        ) {
          isStart = false;
        }
      }

      if (row.classList.contains("grp-start") !== isStart) {
        row.classList.toggle("grp-start", isStart);
      }

      if (prev) {
        var needsGap = adjacent && isStart;
        if (prev.classList.contains("dc-gap") !== needsGap) {
          prev.classList.toggle("dc-gap", needsGap);
        }
      }
    }

    if (rows.length && rows[rows.length - 1].classList.contains("dc-gap")) {
      rows[rows.length - 1].classList.remove("dc-gap");
    }

    updateDividers();
  }

  function schedule() {
    if (!rafId) rafId = requestAnimationFrame(regroup);
  }

  new MutationObserver(schedule).observe(container, { childList: true });
  regroup();
  window.__rg_dcGroupJs = regroup;
})();
