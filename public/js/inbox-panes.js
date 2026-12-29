(function () {
  var track = document.getElementById("panesTrack");
  if (!track) return;

  var scrollBody = document.querySelector(".inbox-scroll-body");
  var directsPane = document.getElementById("paneDirects");
  var roomsPane = document.getElementById("paneRooms");
  if (!directsPane || !roomsPane) return;

  var prevActive = null;

  function sync() {
    var active = track.dataset.active === "1" ? 1 : 0;
    var shown = active ? roomsPane : directsPane;
    var hidden = active ? directsPane : roomsPane;

    shown.classList.remove("pane-collapsed");
    hidden.classList.add("pane-collapsed");

    if (prevActive !== null && active !== prevActive && scrollBody) {
      scrollBody.scrollTop = 0;
    }

    prevActive = active;
  }

  new MutationObserver(sync).observe(track, {
    attributes: true,
    attributeFilter: ["data-active"],
  });
  sync();
})();
