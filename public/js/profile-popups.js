(function () {
  const popups = document.getElementsByClassName("pc-pop");

  function sweep() {
    if (!popups.length) return;
    document.querySelectorAll(".pc-pop").forEach(function (popup) {
      var wrap = popup.closest(".pc-wrap");
      if (
        !wrap ||
        wrap.classList.contains("out") ||
        !wrap.isConnected ||
        wrap.querySelector(".pc-sheet-wrap") ||
        wrap.classList.contains("pc-flight")
      ) {
        popup.remove();
      }
    });
  }

  new MutationObserver(sweep).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
  });
})();

setTimeout(function () {
  window.__yCatT = true;
  try {
    var list = document.getElementById("directsListContainer");
    var emptyState = document.getElementById("homeEmptyState");
    if (
      list &&
      emptyState &&
      !list.querySelector(".chat-card") &&
      (window.__yRosterReady || !localStorage.getItem("yk_roster"))
    ) {
      emptyState.hidden = false;
      list.style.display = "none";
    }
  } catch (err) {
    console.warn(err);
  }
}, 1800);

document.addEventListener("click", function (event) {
  var btn = event.target.closest && event.target.closest("#homeCatAdd, #homeCatShare");
  if (!btn) return;

  if (btn.id === "homeCatAdd") {
    var searchBtn = document.getElementById("btnToggleSearch");
    if (searchBtn) searchBtn.click();
    setTimeout(function () {
      var input = document.getElementById("searchInput");
      if (input) input.focus();
    }, 60);
  } else if (window.__yShareMyProfile) {
    window.__yShareMyProfile();
  }
});
