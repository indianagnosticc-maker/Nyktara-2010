(function () {
  var header = document.getElementById("appHeader");
  if (!header) return;
  var actions = header.querySelector(".header-actions");
  if (!actions) return;

  var homeSvg =
    '<svg viewBox="0 0 24 24"><path d="M3.5 10.5 12 3.5l8.5 7v9a1.5 1.5 0 0 1-1.5 1.5h-4.5v-5.5a2.5 2.5 0 0 0-5 0V21H5a1.5 1.5 0 0 1-1.5-1.5z"/></svg>';

  var slideBtn = document.getElementById("btnToggleSlide");
  var homeBtn = document.createElement("button");
  homeBtn.className = "action-btn-circle";
  homeBtn.id = "btnHdrHome";
  homeBtn.setAttribute("aria-label", "Home");
  homeBtn.title = "Home";
  homeBtn.innerHTML = homeSvg;
  actions.insertBefore(homeBtn, actions.firstChild);

  var searchToSlide = document.getElementById("btnSearchToSlide");
  if (searchToSlide) {
    searchToSlide.innerHTML = homeSvg;
    searchToSlide.setAttribute("aria-label", "Home");
    searchToSlide.title = "Home";
  }

  var indicator = document.createElement("span");
  indicator.className = "hdr-ind";
  actions.appendChild(indicator);

  var pop = document.createElement("div");
  pop.className = "hdr-pop";
  pop.id = "hdrPop";
  pop.setAttribute("role", "menu");
  pop.innerHTML =
    '<button class="hdr-pop-item" data-go="0" role="menuitem">' +
    homeSvg +
    "<span>Home</span></button>" +
    '<button class="hdr-pop-item" data-go="1" role="menuitem">' +
    '<svg viewBox="0 0 24 24">' +
    '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.2"/>' +
    '<rect x="13" y="3.5" width="7.5" height="7.5" rx="2.2"/>' +
    '<rect x="3.5" y="13" width="7.5" height="7.5" rx="2.2"/>' +
    '<rect x="13" y="13" width="7.5" height="7.5" rx="2.2"/>' +
    "</svg><span>Room</span></button>";
  header.appendChild(pop);

  var popOpen = false;
  var indicatorPlaced = false;

  function curTab() {
    var active = document.querySelector(".inbox-tab.active");
    return active ? active.getAttribute("data-tab") : "0";
  }

  function goTab(idx) {
    var tab = document.querySelector('.inbox-tab[data-tab="' + idx + '"]');
    if (tab) tab.click();
  }

  function sync() {
    var activeBtn = curTab() === "1" ? slideBtn : homeBtn;
    if (!activeBtn || !activeBtn.offsetWidth) return;

    var x = activeBtn.offsetLeft + (activeBtn.offsetWidth - 20) / 2;
    if (!indicatorPlaced) {
      indicator.style.transition = "none";
      indicator.style.transform = "translateX(" + x + "px)";
      void indicator.offsetWidth;
      indicator.style.transition = "";
      indicatorPlaced = true;
    } else {
      indicator.style.transform = "translateX(" + x + "px)";
    }

    indicator.classList.add("on");
    homeBtn.classList.toggle("hdr-sel", activeBtn === homeBtn);
    slideBtn.classList.toggle("hdr-sel", activeBtn === slideBtn);
  }

  function placePop() {
    pop.style.right =
      Math.max(8, header.clientWidth - (actions.offsetLeft + slideBtn.offsetLeft + slideBtn.offsetWidth)) + "px";
  }

  function setOpen(open) {
    popOpen = open;
    if (open) {
      placePop();
      var tab = curTab();
      [].forEach.call(pop.children, function (item) {
        item.classList.toggle("cur", item.getAttribute("data-go") === tab);
      });
    }
    pop.classList.toggle("open", open);
    slideBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  slideBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    setOpen(false);
    goTab(1);
  });

  homeBtn.addEventListener("click", function () {
    setOpen(false);
    goTab(0);
  });

  if (searchToSlide) {
    searchToSlide.addEventListener("click", function () {
      goTab(0);
    });
  }

  pop.addEventListener("click", function (e) {
    var item = e.target.closest(".hdr-pop-item");
    if (!item) return;
    goTab(item.getAttribute("data-go"));
    setOpen(false);
  });

  document.addEventListener("pointerdown", function (e) {
    if (popOpen && !pop.contains(e.target) && !e.target.closest("#btnToggleSlide")) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && popOpen) setOpen(false);
  });

  var observer = new MutationObserver(sync);
  [].forEach.call(document.querySelectorAll(".inbox-tab"), function (tab) {
    observer.observe(tab, { attributes: true, attributeFilter: ["class"] });
  });

  window.addEventListener("resize", function () {
    sync();
    if (popOpen) placePop();
  });
  if (window.ResizeObserver) new ResizeObserver(sync).observe(actions);

  sync();
  requestAnimationFrame(sync);
  setTimeout(sync, 400);
})();
