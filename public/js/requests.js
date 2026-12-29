// Message requests: anyone who is not in my Chats (never replied to, or
// deleted since my last reply) is listed in a separate box. An entry stays
// there after I reply, until that chat is deleted.

export function createRequestBox(app) {
  const button = document.getElementById("btnRequests");
  const dot = document.getElementById("requestsDot");
  const card = document.getElementById("requestsCard");
  const scrim = document.getElementById("requestsScrim");
  const listEl = document.getElementById("requestsList");
  const emptyEl = document.getElementById("requestsEmpty");

  const checks = new Map();
  let entries = [];
  let repliedCache = { uid: null, set: new Set() };

  const storageKey = (me) => "yk_replied_v2:" + me;

  function repliedSet(me) {
    if (repliedCache.uid !== me) {
      let saved = [];
      try {
        saved = JSON.parse(localStorage.getItem(storageKey(me)) || "[]");
      } catch (err) {
        console.warn(err);
      }
      repliedCache = { uid: me, set: new Set(saved) };
    }
    return repliedCache.set;
  }

  // a reply only counts until the chat is deleted, so the delete time is part of the key
  const replyKey = (chatId) => chatId + "|" + app.deletedAt(chatId);

  function markReplied(me, chatId) {
    const set = repliedSet(me);
    if (set.has(replyKey(chatId))) return;
    set.add(replyKey(chatId));
    try {
      localStorage.setItem(storageKey(me), JSON.stringify([...set]));
    } catch (err) {
      console.warn(err);
    }
  }

  // asks the server once per new message whether I ever wrote in this chat
  function checkMessages(me, chatId, stamp) {
    const known = checks.get(chatId);
    if (known && known.stamp === stamp) return known.state;

    const check = { stamp, state: known ? known.state : "checking" };
    checks.set(chatId, check);
    app.repliedAfter(chatId, me, app.deletedAt(chatId))
      .then((found) => {
        check.state = found ? "replied" : "request";
        app.rerender();
      })
      .catch((err) => {
        // when unsure, show the chat normally so nothing goes missing
        console.warn(err);
        check.state = "replied";
        app.rerender();
      });
    return check.state;
  }

  function stateOf(me, conv, pinned) {
    if (repliedSet(me).has(replyKey(conv.chatId))) return "replied";
    const lastBy = conv.data.lastMsgBy;
    if (!lastBy) return "replied";

    const deletedAt = app.deletedAt(conv.chatId);
    const lastAt = app.toMs(conv.data.lastMsgAt);
    if (deletedAt && lastAt <= deletedAt) {
      // nothing new since I deleted it, so it belongs in neither list
      if (lastBy === me || !conv.data.unread?.[me]) return "deleted";
    } else if (lastBy === me || (!deletedAt && pinned.includes(conv.otherUid))) {
      markReplied(me, conv.chatId);
      return "replied";
    }

    const state = checkMessages(me, conv.chatId, lastAt + "|" + deletedAt);
    if (state === "replied") markReplied(me, conv.chatId);
    return state;
  }

  // the stored entry, unless the chat was deleted after it
  function savedRecord(me, conv) {
    const saved = conv.data.req && conv.data.req[me];
    return saved && saved.at > app.deletedAt(conv.chatId) ? saved : null;
  }

  // keeps the message and its time on the chat, so the entry outlives my reply
  function remember(me, conv) {
    const live = app.liveMeta(conv);
    const at = app.toMs(live.at);
    const saved = savedRecord(me, conv);
    if (!at || !live.text || live.by === me) return saved;
    if (saved && saved.at >= at) return saved;

    const record = { text: live.text.slice(0, 80), at };
    conv.data = { ...conv.data, req: { ...(conv.data.req || {}), [me]: record } };
    app.saveRecord(conv.chatId, me, record);
    return record;
  }

  // returns the chats that belong in the main list and refreshes the box
  function split(list, pinned) {
    const me = app.uid();
    if (!me) return list;

    const chats = [];
    const next = [];
    list.forEach((conv) => {
      const state = stateOf(me, conv, pinned);
      if (state === "replied") chats.push(conv);

      if (state === "checking" || state === "deleted") return;

      const record = state === "request" ? remember(me, conv) : savedRecord(me, conv);
      if (record) {
        next.push({ conv, record, replied: state === "replied" });
      }
    });

    entries = next.sort((a, b) => b.record.at - a.record.at);
    paint();
    return chats;
  }

  const unreadOf = (entry) => entry.conv.data.unread?.[app.uid()] || 0;

  function paint() {
    dot.hidden = !entries.some((entry) => !entry.replied && unreadOf(entry) > 0);
    emptyEl.hidden = entries.length > 0;
    const html = entries.map((entry) => app.rowHtml(entry, unreadOf(entry))).join("");
    if (listEl.__html !== html) {
      listEl.innerHTML = html;
      listEl.__html = html;
    }
  }

  function setOpen(open) {
    card.classList.toggle("open", open);
    scrim.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
  }

  button.addEventListener("click", () => setOpen(!card.classList.contains("open")));
  scrim.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });
  listEl.addEventListener("click", (event) => {
    const uid = event.target.closest("[data-uid]")?.dataset.uid;
    const entry = entries.find((item) => item.conv.otherUid === uid);
    if (!entry) return;
    setOpen(false);
    app.openChat(entry.conv);
  });

  // someone I have not replied to yet (or still checking)
  function isStranger(conv, pinned) {
    const me = app.uid();
    if (!me) return false;
    const state = stateOf(me, conv, pinned);
    return state === "request" || state === "checking";
  }

  return { split, isStranger };
}
