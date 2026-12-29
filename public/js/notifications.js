try {
  (function () {
    var items = {};
    var wrap, bubble, card, dimEl, dismissEl;
    var pos = { side: "right", y: null };
    var feedSeenMs = {};

    function clearDragOverlay() {
      if (dimEl) {
        dimEl.remove();
        dimEl = null;
      }
      if (dismissEl) {
        dismissEl.remove();
        dismissEl = null;
      }
      if (wrap) wrap.classList.remove("drag");
    }

    function makeEl(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      return node;
    }

    function makeAvatar(item, extraClass) {
      var av = makeEl("span", "yn-av " + (extraClass || ""));
      var letter = (item.name.charAt(0) || "?").toUpperCase();
      var src = item.profile && window.yukiPfp ? window.yukiPfp(item.profile) : item.photo;
      if (src) {
        var img = makeEl("img");
        img.alt = "";
        img.onerror = function () {
          av.textContent = letter;
        };
        img.src = src;
        av.appendChild(img);
      } else {
        av.textContent = letter;
      }
      return av;
    }

    function formatAgo(ms) {
      var mins = Math.floor((Date.now() - ms) / 6e4);
      if (mins < 1) return "now";
      if (mins < 60) return mins + "m";
      if (mins < 1440) return Math.floor(mins / 60) + "h";
      return Math.floor(mins / 1440) + "d";
    }

    function clampY(y) {
      var inChat = document.querySelector(".device-wrapper.in-chat");
      var topEl = document.querySelector(inChat ? "#screenChat .chat-top-header" : "#screenInbox #appHeader");
      var bottomEl = document.querySelector(inChat ? "#screenChat .composer-dock" : "#botNav");
      var lo = topEl ? topEl.getBoundingClientRect().bottom + 8 : 72;
      var bottomRect = bottomEl && bottomEl.getBoundingClientRect();
      var hi = (bottomRect && bottomRect.height && bottomRect.top > lo ? bottomRect.top : window.innerHeight) - 56;
      return Math.max(lo, Math.min(y, hi));
    }

    function place() {
      if (!wrap) return;
      var y = clampY(pos.y == null ? window.innerHeight / 2 - 24 : pos.y);
      wrap.style.right = "auto";
      wrap.style.left = (pos.side === "left" ? 10 : document.documentElement.clientWidth - 58) + "px";
      wrap.style.top = y + "px";
      wrap.classList.toggle("left", pos.side === "left");
      wrap.classList.toggle("up", y > window.innerHeight * .55);
    }

    window.addEventListener("resize", place);

    function bindDrag() {
      var startX, startY, startLeft, startTop;
      var down = false;
      var dragged = false;
      var holdTimer = 0;

      bubble.addEventListener("contextmenu", function (e) {
        e.preventDefault();
      });

      function startHold() {
        if (!down || !wrap) return;
        dragged = true;
        wrap.classList.remove("open");
        wrap.classList.add("drag");

        dimEl = makeEl("div");
        dimEl.id = "ynDim";
        dismissEl = makeEl("div");
        dismissEl.id = "ynX";
        dismissEl.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        document.body.append(dimEl, dismissEl);

        try {
          if (navigator.vibrate) navigator.vibrate(35);
        } catch (err) {
          console.warn(err);
        }
      }

      function isOverDismiss() {
        if (!dismissEl) return false;
        var br = bubble.getBoundingClientRect();
        var xr = dismissEl.getBoundingClientRect();
        return Math.hypot(
          br.left + br.width / 2 - xr.left - xr.width / 2,
          br.top + br.height / 2 - xr.top - xr.height / 2
        ) < 56;
      }

      bubble.addEventListener("pointerdown", function (e) {
        var rect = wrap.getBoundingClientRect();
        down = true;
        dragged = false;
        startX = e.clientX;
        startY = e.clientY;
        startLeft = rect.left;
        startTop = rect.top;
        bubble.setPointerCapture(e.pointerId);
        clearTimeout(holdTimer);
        holdTimer = setTimeout(startHold, 450);
      });

      bubble.addEventListener("pointermove", function (e) {
        if (!down) return;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) < 7) return;

        clearTimeout(holdTimer);
        dragged = true;
        wrap.classList.remove("open");
        wrap.classList.add("drag");
        wrap.style.left = Math.max(0, Math.min(startLeft + dx, document.documentElement.clientWidth - 48)) + "px";
        wrap.style.top = clampY(startTop + dy) + "px";

        if (dismissEl) {
          var hit = isOverDismiss();
          if (hit && !dismissEl.classList.contains("on") && navigator.vibrate) {
            navigator.vibrate(15);
          }
          dismissEl.classList.toggle("on", hit);
        }
      });

      function onEnd(e) {
        clearTimeout(holdTimer);
        if (!down) return;
        down = false;
        var dismissed = e.type === "pointerup" && isOverDismiss();
        clearDragOverlay();
        if (dismissed) {
          items = {};
          render();
          return;
        }
        if (!dragged || !wrap) return;
        var rect = wrap.getBoundingClientRect();
        pos = {
          side: rect.left + 24 < document.documentElement.clientWidth / 2 ? "left" : "right",
          y: rect.top,
        };
        wrap.classList.remove("drag");
        void wrap.offsetWidth;
        place();
      }

      bubble.addEventListener("pointerup", onEnd);
      bubble.addEventListener("pointercancel", onEnd);
      bubble.addEventListener("click", function () {
        if (dragged) {
          dragged = false;
          return;
        }
        render();
        wrap.classList.toggle("open");
      });
    }

    function build() {
      wrap = makeEl("div");
      wrap.id = "ynWrap";
      bubble = makeEl("button");
      bubble.id = "ynBub";
      bubble.type = "button";
      card = makeEl("div");
      card.id = "ynCard";
      wrap.append(bubble, card);
      document.body.appendChild(wrap);
      bindDrag();
      place();
      document.addEventListener("pointerdown", function (e) {
        if (wrap && !wrap.contains(e.target)) wrap.classList.remove("open");
      }, true);
    }

    function render() {
      var list = Object.keys(items)
        .filter(function (id) {
          return !(window.yukiIsStranger && window.yukiIsStranger(id));
        })
        .map(function (id) {
          return items[id];
        })
        .sort(function (a, b) {
          return b.ms - a.ms;
        });

      if (!list.length) {
        clearDragOverlay();
        pos = { side: "right", y: null };
        if (wrap) {
          var dying = wrap;
          wrap = null;
          dying.classList.remove("open");
          dying.classList.add("gone");
          setTimeout(function () {
            dying.remove();
          }, 260);
        }
        return;
      }

      if (!wrap) build();

      var total = list.reduce(function (sum, item) {
        return sum + item.count;
      }, 0);
      bubble.setAttribute("aria-label", total + " new messages");
      bubble.textContent = "";
      bubble.append(makeAvatar(list[0]), makeEl("b"));

      card.className = "many";
      card.textContent = "";
      var listEl = makeEl("div", "yn-list");

      list.forEach(function (item) {
        var row = makeEl("button", "yn-row");
        row.type = "button";
        var txt = makeEl("span", "yn-txt");
        txt.append(makeEl("strong", null, item.name), makeEl("span", null, item.text));
        row.append(makeAvatar(item), txt);
        if (item.count > 1) row.appendChild(makeEl("i"));
        row.appendChild(makeEl("small", null, formatAgo(item.ms)));
        row.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>');
        row.onclick = function () {
          wrap.classList.remove("open");
          setTimeout(function () {
            delete items[item.chatId];
            render();
          }, 240);
          if (item.open) {
            item.open();
          } else if (window.yukiOpenDM) {
            window.yukiOpenDM(item.uid, item.profile);
          }
        };
        listEl.appendChild(row);
      });

      card.appendChild(listEl);
    }

    function notifOn() {
      try {
        return JSON.parse(localStorage.getItem("yukiPrefs") || "{}").notif !== 0;
      } catch (err) {
        return true;
      }
    }

    setInterval(function () {
      var activeId = window.yukiActive && window.yukiActive();
      if (activeId && items[activeId]) {
        delete items[activeId];
        render();
      }
    }, 600);

    window.yukiPop = {
      refresh: function () {
        if (wrap || Object.keys(items).length) render();
      },

      push: function (item) {
        if (!notifOn() || (window.yukiActive && window.yukiActive() === item.chatId)) return;
        var prev = items[item.chatId];
        item.ext = true;
        item.count = (prev ? prev.count : 0) + 1;
        item.ms = item.ms || Date.now();
        items[item.chatId] = item;
        var hadBubble = !!wrap;
        render();
        if (hadBubble && bubble.animate) {
          bubble.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 320, easing: "ease-out" });
        }
        if (window.yukiSysNotify) window.yukiSysNotify(item.name, item.text, item.chatId);
      },

      feed: function (isSelf, item) {
        var prevMs = feedSeenMs[item.chatId];
        feedSeenMs[item.chatId] = Math.max(prevMs || 0, item.ms);
        if (item.ms < prevMs && items[item.chatId]) {
          delete items[item.chatId];
          if (wrap) render();
        }
        if (prevMs === undefined || item.ms <= prevMs || isSelf || !item.text) return;
        this.push(item);
      },

      add: function (conv, myUid, ms) {
        var data = conv.data || {};
        var profile = conv.profile || {};
        var prev = items[conv.chatId];
        var unread = (data.unread && data.unread[myUid]) || 0;
        items[conv.chatId] = {
          chatId: conv.chatId,
          uid: conv.otherUid,
          profile: conv.profile,
          ms: ms,
          text: data.lastMsg,
          name: profile.display || profile.username || "New message",
          photo: profile.photoURL || "",
          count: unread || (prev ? prev.count : 0) + 1,
        };
        render();
      },

      sync: function (convs, myUid, activeChatId, enabled, mutedUids, blockedUids) {
        var keep = {};
        convs.forEach(function (conv) {
          var unread = conv.data && conv.data.unread;
          if (
            conv.chatId !== activeChatId &&
            !(unread && unread[myUid] === 0) &&
            mutedUids.indexOf(conv.otherUid) < 0 &&
            blockedUids.indexOf(conv.otherUid) < 0
          ) {
            keep[conv.chatId] = 1;
          }
          var shown = items[conv.chatId];
          if (shown && conv.data.unsentId && shown.text !== conv.data.lastMsg) delete items[conv.chatId];
          if (items[conv.chatId] && conv.profile) {
            items[conv.chatId].profile = conv.profile;
            items[conv.chatId].photo = conv.profile.photoURL || items[conv.chatId].photo;
            items[conv.chatId].name = conv.profile.display || conv.profile.username || items[conv.chatId].name;
          }
        });
        Object.keys(items).forEach(function (id) {
          if (!enabled || (!items[id].ext && !keep[id])) delete items[id];
        });
        if (wrap) render();
      },
    };
  })();
} catch (err) {
  console.error(err);
}

try {
  (function () {
    var seenAt = null;
    var asked = false;

    try {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      }
    } catch (err) {
      console.warn(err);
    }

    function askPermission() {
      if (asked || !("Notification" in window) || Notification.permission !== "default") return;
      asked = true;
      try {
        Notification.requestPermission();
      } catch (err) {
        console.warn(err);
      }
    }

    async function showNotification(title, body, tag) {
      var opts = { body: body, tag: tag, renotify: true, badge: undefined, data: { tag: tag } };
      try {
        var reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, opts);
          return;
        }
      } catch (err) {
        console.warn(err);
      }
      try {
        var notif = new Notification(title, opts);
        notif.onclick = function () {
          window.focus();
          notif.close();
        };
      } catch (err) {
        console.warn(err);
      }
    }

    document.addEventListener("click", function (e) {
      var row = e.target && e.target.closest && e.target.closest('[data-pref="notif"]');
      if (!row) return;
      setTimeout(function () {
        try {
          var prefs = JSON.parse(localStorage.getItem("yukiPrefs") || "{}");
          if (prefs.notif !== 0) {
            asked = false;
            askPermission();
          } else if (window.yukiPop) {
            window.yukiPop.sync([], null, null, false, [], []);
          }
        } catch (err) {
          console.warn(err);
        }
      }, 0);
    });

    window.yukiSysNotify = function (title, body, tag) {
      if ("Notification" in window && Notification.permission === "granted") {
        showNotification(title, body, tag);
      }
    };

    window.yukiNotifyCheck = function (convs, myUid, activeChatId, mutedUids, blockedUids) {
      if (!myUid || !Array.isArray(convs)) return;

      var enabled = true;
      try {
        var prefs = JSON.parse(localStorage.getItem("yukiPrefs") || "{}");
        if (prefs.notif === 0) enabled = false;
      } catch (err) {
        console.warn(err);
      }

      document.addEventListener("pointerdown", askPermission, { once: true });

      var isFirstLoad = seenAt === null;
      if (isFirstLoad) seenAt = {};

      if (window.yukiPop) {
        window.yukiPop.sync(convs, myUid, activeChatId, enabled, mutedUids, blockedUids);
      }

      convs.forEach(function (conv) {
        var data = conv.data || {};
        var ts = data.lastMsgAt || data.touchAt;
        var ms = ts && ts.toMillis ? ts.toMillis() : 0;
        var prevMs = seenAt[conv.chatId] || 0;
        if (ms > prevMs) seenAt[conv.chatId] = ms;

        if (isFirstLoad || ms <= prevMs) return;
        if (!data.lastMsgBy || data.lastMsgBy === myUid || !data.lastMsg) return;
        if (mutedUids.indexOf(conv.otherUid) > -1 || blockedUids.indexOf(conv.otherUid) > -1) return;
        if (conv.chatId === activeChatId && !document.hidden) return;
        if (!enabled) return;

        if (window.yukiPop && conv.chatId !== activeChatId) {
          window.yukiPop.add(conv, myUid, ms);
        }
        if (!("Notification" in window) || Notification.permission !== "granted") return;

        var profile = conv.profile || {};
        showNotification(profile.display || profile.username || "New message", data.lastMsg, conv.chatId);
      });
    };
  })();
} catch (err) {
  console.error(err);
}
