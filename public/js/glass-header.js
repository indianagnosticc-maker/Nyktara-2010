(() => {
  const header = document.querySelector("#screenInbox #appHeader");
  if (!header) return;

  const sync = () => {
    if (header.offsetHeight) {
      header.parentNode.style.setProperty("--hdr-h", header.offsetHeight + "px");
    }
  };

  sync();
  if (window.ResizeObserver) new ResizeObserver(sync).observe(header);
})();
