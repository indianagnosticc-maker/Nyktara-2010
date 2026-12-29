(function () {
  var track = document.getElementById("panesTrack");
  if (!track) return;

  var scrollBody = document.querySelector(".inbox-scroll-body");
  var directsPane = document.getElementById("paneDirects");
  var roomsPane = document.getElementById("paneRooms");
  if (!directsPane || !roomsPane) return;

  var prevActive = null;
  var collapseTimer = 0;

  function sync() {
    var active = track.dataset.active === "1" ? 1 : 0;
    var shown = active ? roomsPane : directsPane;
    var hidden = active ? directsPane : roomsPane;

    shown.classList.remove("pane-collapsed");
    clearTimeout(collapseTimer);

    var switched = prevActive !== null && active !== prevActive;
    if (switched && scrollBody) {
      var prevBehavior = scrollBody.style.scrollBehavior;
      scrollBody.style.scrollBehavior = "auto";
      scrollBody.scrollTop = 0;
      scrollBody.style.scrollBehavior = prevBehavior;
    }

    function collapseInactive() {
      if ((track.dataset.active === "1" ? 1 : 0) === active) {
        hidden.classList.add("pane-collapsed");
      }
    }

    if (switched) {
      collapseTimer = setTimeout(collapseInactive, 380);
    } else {
      collapseInactive();
    }

    prevActive = active;
  }

  new MutationObserver(sync).observe(track, {
    attributes: true,
    attributeFilter: ["data-active"],
  });
  sync();
})();
