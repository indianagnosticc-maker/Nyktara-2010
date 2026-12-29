(function () {
  var toggleBtn = document.getElementById("btnAttachFile");
  var panel = document.getElementById("emojiPanel");
  var tabs = document.getElementById("emojiTabs");
  var grid = document.getElementById("emojiGrid");
  var input = document.getElementById("chatInputText");
  if (!toggleBtn || !panel || !tabs || !grid || !input) return;

  var categories = [
    { i: "🕘", n: "Recent", e: "" },
    { i: "😀", n: "Smileys", e: "😀 😃 😄 😁 😆 😅 😂 🤣 🥲 ☺️ 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🫣 🤭 🫢 🤫 🫡 🤥 😶 😐 😑 😬 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👿 👻 💀 ☠️ 🤡 👽 🤖 💩" },
    { i: "👍", n: "People", e: "👍 👎 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👋 🤚 🖐️ ✋ 🖖 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🧠 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👨 👩 🧔 👱 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 💃 🕺 🚶 🏃 🧘" },
    { i: "❤️", n: "Hearts", e: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 💌 💋 💯 💢 💥 💫 💦 💨 🕊️ ✨ 🌟 ⭐ 🔥 🎉 🎊 🎈 🎁 🏆 🥇" },
    { i: "🐶", n: "Animals", e: "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐢 🐍 🦎 🐙 🦑 🦀 🐠 🐟 🐬 🐳 🦈 🐘 🦒 🦓 🐪 🌸 🌹 🌺 🌻 🌼 🌷 🌱 🌴 🌵 🍀 🍁 🌈 ☀️ 🌙 ⛅ ☁️ 🌧️ ⚡ ❄️" },
    { i: "🍕", n: "Food", e: "🍎 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥕 🌽 🌶️ 🥔 🍞 🧀 🥚 🍳 🥞 🥓 🥩 🍗 🍖 🌭 🍔 🍟 🍕 🌮 🌯 🥙 🍝 🍜 🍣 🍱 🍤 🍙 🍚 🍦 🍩 🍪 🎂 🍰 🍫 🍬 🍭 ☕ 🍵 🥤 🧋 🍺 🍷 🥂 🍹" },
    { i: "⚽", n: "Things", e: "⚽ 🏀 🏈 ⚾ 🎾 🏐 🎱 🏓 🥊 🎮 🕹️ 🎲 🎯 🎵 🎶 🎤 🎧 🎸 🎹 🎬 📷 📱 💻 ⌨️ 🖥️ 🔋 💡 📚 ✏️ 📌 📎 🔑 🔒 💰 💳 🚗 🚕 🏍️ 🚲 ✈️ 🚀 ⛵ 🏠 🏖️ ⏰ ⌛ 🔔 📢 💬 💭 ✅ ❌ ⚠️ ❓ ❗ 🔴 🟢 🔵 🟡" },
  ];

  categories.forEach(function (cat) {
    cat.list = cat.e ? cat.e.split(" ") : [];
  });

  window.__nyEmojis = function () {
    return categories.slice(1);
  };

  var recentKey = "yukiRecentEmoji";

  function getRecent() {
    try {
      return JSON.parse(localStorage.getItem(recentKey) || "[]");
    } catch (err) {
      return [];
    }
  }

  function addRecent(emoji) {
    var list = getRecent().filter(function (item) {
      return item !== emoji;
    });
    list.unshift(emoji);
    list = list.slice(0, 24);
    try {
      localStorage.setItem(recentKey, JSON.stringify(list));
    } catch (err) {
      console.warn(err);
    }
  }

  tabs.style.setProperty("--n", categories.length);
  categories.forEach(function (cat, idx) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "emoji-tab";
    btn.textContent = cat.i;
    btn.setAttribute("aria-label", cat.n);
    btn.addEventListener("click", function () {
      showCategory(idx, true);
    });
    tabs.appendChild(btn);
  });

  function showCategory(idx, animate) {
    tabs.style.setProperty("--k", idx);
    Array.prototype.forEach.call(tabs.children, function (tab, i) {
      if (tab.classList) tab.classList.toggle("active", i === idx);
    });

    var list = idx === 0 ? getRecent() : categories[idx].list;
    grid.textContent = "";

    if (!list.length) {
      var empty = document.createElement("div");
      empty.className = "emoji-empty";
      empty.textContent = "No recent emoji yet";
      grid.appendChild(empty);
    } else {
      var frag = document.createDocumentFragment();
      list.forEach(function (emoji) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "emoji-item";
        btn.textContent = emoji;
        btn.dataset.e = emoji;
        frag.appendChild(btn);
      });
      grid.appendChild(frag);
    }

    grid.scrollTop = 0;
    if (animate) {
      grid.classList.remove("swap");
      void grid.offsetWidth;
      grid.classList.add("swap");
    }
  }

  function insertEmoji(emoji) {
    var start = input.selectionStart;
    var end = input.selectionEnd;
    if (typeof start !== "number") {
      start = end = input.value.length;
    }
    input.setRangeText(emoji, start, end, "end");
    var caret = start + emoji.length;
    try {
      input.setSelectionRange(caret, caret);
    } catch (err) {
      console.warn(err);
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function setOpen(open) {
    if (open) {
      showCategory(getRecent().length ? 0 : 1, false);
    }
    panel.classList.toggle("open", open);
    toggleBtn.classList.toggle("open", open);
    toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    panel.setAttribute("aria-hidden", open ? "false" : "true");
  }

  [toggleBtn, panel].forEach(function (el) {
    el.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button")) e.preventDefault();
    });
    el.addEventListener("mousedown", function (e) {
      if (e.target.closest("button")) e.preventDefault();
    });
  });

  toggleBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    setOpen(!panel.classList.contains("open"));
  });

  grid.addEventListener("click", function (e) {
    var item = e.target.closest(".emoji-item");
    if (!item) return;
    var emoji = item.dataset.e || item.textContent;
    insertEmoji(emoji);
    addRecent(emoji);
  });

  document.addEventListener("pointerdown", function (e) {
    if (panel.classList.contains("open") && !panel.contains(e.target) && !toggleBtn.contains(e.target)) {
      setOpen(false);
    }
  }, true);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setOpen(false);
  });
})();
