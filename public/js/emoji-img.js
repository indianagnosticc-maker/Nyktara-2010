(() => {
  const base = "https://cdn.jsdelivr.net/gh/jdecked/twemoji@main/assets/svg/";
  const emojiRe = /\p{Regional_Indicator}{2}|[#*0-9]\ufe0f?\u20e3|(?![©®™])\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier}|[\u{E0020}-\u{E007F}])*(?:\u200d\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*)*/gu;
  const nonAscii = /[^\x00-\x7F]/;
  const failed = new Set();
  const skipSelector = "textarea,input,script,style,title,svg,.ny-emoji,#fmtMirror";

  const emojiUrl = (emoji) =>
    base +
    [...(emoji.includes("\u200d") ? emoji : emoji.replace(/\ufe0f/g, ""))]
      .map((ch) => ch.codePointAt(0).toString(16))
      .join("-") +
    ".svg";

  function hasEmoji(text) {
    if (!text || !nonAscii.test(text)) return false;
    emojiRe.lastIndex = 0;
    const found = emojiRe.test(text);
    emojiRe.lastIndex = 0;
    return found;
  }

  function createEmojiImg(emoji) {
    const img = document.createElement("img");
    img.className = "ny-emoji";
    img.alt = emoji;
    img.draggable = false;
    img.decoding = "async";
    img.onerror = () => {
      failed.add(emoji);
      img.replaceWith(document.createTextNode(emoji));
    };
    img.src = emojiUrl(emoji);
    return img;
  }

  function convertTextNode(node) {
    const text = node.nodeValue;
    if (!text || !nonAscii.test(text)) return false;
    const parent = node.parentElement;
    if (!parent || parent.closest(skipSelector) || !hasEmoji(text)) return false;

    const frag = document.createDocumentFragment();
    let last = 0;
    let changed = false;

    for (const match of text.matchAll(emojiRe)) {
      if (failed.has(match[0])) continue;
      frag.append(text.slice(last, match.index), createEmojiImg(match[0]));
      last = match.index + match[0].length;
      changed = true;
    }

    if (!changed) return false;
    frag.append(text.slice(last));
    node.replaceWith(frag);
    return true;
  }

  function walk(root) {
    if (!root) return false;
    if (root.nodeType === 3) return convertTextNode(root);
    if (root.nodeType !== 1) return false;
    if (
      root.classList?.contains("ny-emoji") ||
      root.tagName === "SVG" ||
      root.tagName === "IMG" ||
      root.tagName === "SCRIPT" ||
      root.tagName === "STYLE"
    ) {
      return false;
    }
    const content = root.textContent;
    if (!content || !nonAscii.test(content)) return false;

    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (nonAscii.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    }

    let changed = false;
    for (let i = 0; i < nodes.length; i++) {
      if (convertTextNode(nodes[i])) changed = true;
    }
    return changed;
  }

  window.__nyHasEm = hasEmoji;
  window.__nyEmNow = walk;

  window.__nyEmWrap = (root) => {
    if (!root || !nonAscii.test(root.textContent || "")) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      if (nonAscii.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    }

    nodes.forEach((node) => {
      if (!hasEmoji(node.nodeValue)) return;
      const frag = document.createDocumentFragment();
      let last = 0;

      for (const match of node.nodeValue.matchAll(emojiRe)) {
        if (failed.has(match[0])) continue;
        const box = document.createElement("span");
        box.className = "fm-em";
        box.style.backgroundImage = `url("${emojiUrl(match[0])}")`;

        const ghost = document.createElement("span");
        ghost.textContent = match[0];
        box.append(ghost);

        const probe = new Image();
        probe.onerror = () => {
          failed.add(match[0]);
          box.style.backgroundImage = "";
          ghost.style.opacity = "1";
        };
        probe.src = emojiUrl(match[0]);

        frag.append(node.nodeValue.slice(last, match.index), box);
        last = match.index + match[0].length;
      }

      frag.append(node.nodeValue.slice(last));
      node.replaceWith(frag);
    });
  };

  function start() {
    walk(document.body);
    const msgBox = document.getElementById("messagesContainer");

    const observer = new MutationObserver((records) => {
      const fitNodes = [];
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        if (rec.type === "characterData") {
          const node = rec.target;
          if (node.isConnected && walk(node) && msgBox && msgBox.contains(node)) fitNodes.push(node);
        } else {
          for (let j = 0; j < rec.addedNodes.length; j++) {
            const node = rec.addedNodes[j];
            if (node.isConnected && walk(node) && msgBox && msgBox.contains(node)) fitNodes.push(node);
          }
        }
      }
      observer.takeRecords();
      if (fitNodes.length) window.__nyFit?.(fitNodes);
    });

    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  const preloadCodes = ["2764","1f44d","1f525","1f970","1f602","1f923","1f60d","1f62d","1f64f","1f60a","1f605","1f60e","1f914","1f621","1f973","1f634","1f44f","1f4af","2728","1f389","1f44b","1f918","1f92d","1f60f","1f622","1f631","1f92f","1f929"];
  const preload = () => {
    const panel = (window.__nyEmojis?.() || []).flatMap((cat) => cat.list);
    const urls = [...new Set([...preloadCodes.map((code) => base + code + ".svg"), ...panel.map(emojiUrl)])];
    let at = 0;
    const next = () => {
      if (at >= urls.length) return;
      if (document.hidden) {
        document.addEventListener("visibilitychange", next, { once: true });
        return;
      }
      const img = new Image();
      img.onload = img.onerror = () => setTimeout(next, 30);
      img.src = urls[at++];
    };
    for (let i = 0; i < 4; i++) next();
  };

  if ("requestIdleCallback" in window) {
    requestIdleCallback(preload);
  } else {
    setTimeout(preload, 800);
  }
})();
