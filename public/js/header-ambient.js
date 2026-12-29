(function () {
  var hdr = document.querySelector("#screenInbox #appHeader");
  if (!hdr) return;

  var box = document.createElement("div");
  var canvas = document.createElement("canvas");
  var observedRow = null;
  var rafId = 0;
  var lastPinH = -1;

  box.id = "hdrAmbient";
  box.className = "no-pins";
  box.setAttribute("aria-hidden", "true");
  canvas.id = "hdrFluid";
  box.appendChild(canvas);
  hdr.appendChild(box);

  function measure() {
    rafId = 0;
    var row = document.getElementById("pinnedRow");
    var label = document.getElementById("pinnedLabel");
    var labelH = label && !label.hidden ? label.offsetHeight : 0;
    var pinH = (row && row.style.display !== "none" ? row.offsetHeight : 0) + labelH;
    if (pinH !== lastPinH) {
      lastPinH = pinH;
      box.classList.toggle("no-pins", !pinH);
      hdr.parentNode.style.setProperty("--pin-h", pinH + "px");
    }
  }

  function schedule() {
    if (!rafId) rafId = requestAnimationFrame(measure);
  }

  new MutationObserver(schedule).observe(hdr, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "style"],
  });

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(schedule);
    ro.observe(hdr);
    new MutationObserver(function () {
      var row = document.getElementById("pinnedRow");
      if (row && row !== observedRow) {
        observedRow = row;
        ro.observe(row);
      }
    }).observe(hdr, { childList: true });
  }

  schedule();
})();
