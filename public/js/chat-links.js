(() => {
  const btn = document.getElementById("btnChatLinks");
  const app = document.getElementById("appShell");
  if (!btn || !app) return;

  const chainIcon = btn.innerHTML;
  const arrowIcon = '<svg viewBox="0 0 24 24" class="cl-go"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const socialIcons = {
    github: "IMG_20261225_143322.png",
    youtube: "IMG_20261225_143247.png",
    discord: "Discord.jpg",
    instagram: "Instagram.png",
    x: "x.png",
  };

  function makeEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function close() {
    const wrap = document.querySelector(".cl-wrap");
    if (!wrap) return;
    wrap.classList.remove("show");
    setTimeout(() => wrap.remove(), 180);
  }

  btn.addEventListener("click", () => {
    if (document.querySelector(".cl-wrap.show")) return close();
    document.querySelector(".cl-wrap")?.remove();

    const peer = window.__nyPeer?.();
    const kit = window.__nyLinks;
    if (!peer || !kit) return;

    const links = Object.entries(peer.links || {}).filter(
      ([key, value]) => kit.map[key] && kit.url(key, value)
    );

    const wrap = makeEl("div", "cl-wrap");
    const pop = makeEl("div", "cl-pop");
    const head = makeEl("div", "cl-head");
    head.innerHTML = chainIcon;
    head.append(makeEl("span", null, "Links"));
    if (links.length) head.append(makeEl("small", null, links.length));
    pop.append(head);

    if (!links.length) {
      pop.append(makeEl("div", "cl-empty", "No links added yet"));
    }

    for (const [key, value] of links) {
      const [name, color, svg] = kit.map[key];
      const row = makeEl("a", "cl-row");
      const icon = makeEl("span", "cl-ico");
      row.href = kit.url(key, value);
      row.target = "_blank";
      row.rel = "noopener noreferrer";

      if (socialIcons[key]) {
        icon.style.background = "none";
        icon.innerHTML =
          '<img src="/socialmedia/' +
          socialIcons[key] +
          '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:10px;display:block">';
      } else {
        icon.style.background = color;
        icon.innerHTML = '<svg viewBox="0 0 24 24">' + svg + "</svg>";
      }

      row.append(icon, makeEl("span", "cl-name", name));
      row.insertAdjacentHTML("beforeend", arrowIcon);
      row.addEventListener("click", close);
      pop.append(row);
    }

    wrap.append(pop);
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) close();
    });
    app.append(wrap);

    const btnRect = btn.getBoundingClientRect();
    const appRect = app.getBoundingClientRect();
    const actionsRight = btn.parentElement.getBoundingClientRect().right;
    pop.style.top = btnRect.bottom - appRect.top + 8 + "px";
    pop.style.right = appRect.right - actionsRight + "px";

    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add("show")));
  });

  document.getElementById("btnChatBack")?.addEventListener("click", () => {
    document.querySelector(".cl-wrap")?.remove();
  });
})();
