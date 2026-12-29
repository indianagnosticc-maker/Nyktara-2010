const ADMIN = "i2mKbJUdnSSWTCVsIxIbg8Bg1q22";
const BOTS = ["__yuki_ai__", "__coco_ai__"];

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const changedKeys = (a = {}, b = {}) =>
  Object.keys({ ...a, ...b }).filter((k) => !sameValue(a[k], b[k]));

async function canChat(chatId, me, get) {
  if (!chatId.startsWith("grp_")) {
    return chatId.startsWith(me + "__") || chatId.endsWith("__" + me);
  }
  const group = await get("groups/" + chatId.slice(4));
  return !!group?.members?.includes(me);
}

export async function allow(op, path, user, old, next, get) {
  const me = user.uid;
  const isAdmin = me === ADMIN;
  const isRead = op === "get" || op === "list";
  const [col, id, sub, , extra] = path.split("/");

  if (extra) return false;
  if (!me) return op === "get" && col === "appSettings";

  if (col === "chats") {
    if (id === "updates_channel") {
      return (!sub || sub === "messages") && (isRead || isAdmin);
    }

    if (!sub) {
      if (op === "list") return !!old?.users?.includes(me);
      if (!(await canChat(id, me, get))) return false;
      if (op === "get") return true;
      if (op === "delete") return !id.startsWith("grp_");
      const users = next.users;
      return (
        users === undefined ||
        (users.length === 2 && (id === users[0] + "__" + users[1] || id === users[1] + "__" + users[0]))
      );
    }

    if (sub !== "messages" || !(await canChat(id, me, get))) return false;
    if (isRead || op === "delete") return true;

    const isBot = BOTS.includes(next.by) && id.includes(next.by);
    if (op === "create") return next.by === me || isBot;

    if (old.by === me && next.reactions?.[me] && next.reactions[me] !== old.reactions?.[me]) {
      return false;
    }

    if (next.by !== old.by) return false;
    if (old.by === me || isBot) return true;

    return changedKeys(old, next).every(
      (k) =>
        k === "seen" ||
        (k === "reactions" && changedKeys(old.reactions, next.reactions).every((uid) => uid === me))
    );
  }

  if (sub) return false;

  if (col === "users") {
    if (isRead) return true;
    return id === me && (op !== "create" || user.provider === "google.com");
  }

  if (col === "usernames") {
    if (op === "get") return true;
    if (op === "list") return isAdmin;
    if (op === "create") return next.uid === me;
    if (op === "update") return old.uid === me && next.uid === me;
    if (old.uid === me || isAdmin) return true;
    if (old.group !== true) return false;
    const group = await get("groups/" + old.gid);
    return !group || group.ownerUid === me;
  }

  if (col === "groups") {
    if (isRead) return true;
    if (op === "create") return next.ownerUid === me && sameValue(next.members, [me]);
    if (op === "delete" || old.ownerUid === me) return old.ownerUid === me;
    if (!sameValue(changedKeys(old, next), ["members"])) return false;

    const prevMembers = old.members;
    const nextMembers = next.members;
    const joined =
      nextMembers.length === prevMembers.length + 1 &&
      nextMembers.includes(me) &&
      prevMembers.every((uid) => nextMembers.includes(uid));
    const left =
      nextMembers.length === prevMembers.length - 1 &&
      !nextMembers.includes(me) &&
      nextMembers.every((uid) => prevMembers.includes(uid));
    return joined || left;
  }

  if (col === "feedback") return isAdmin || (op === "create" && next.uid === me);
  if (col === "appSettings") return isRead || isAdmin;
  if (col === "userMeta") return isAdmin || ((op === "create" || op === "update") && id === me);
  if (col === "bans") return isAdmin || (isRead && id === me);
  return false;
}
