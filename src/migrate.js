const BASE = "https://firestore.googleapis.com/v1/projects/yuki-820b3/databases/(default)/documents/";
const MARK = "appSettings/imported";

let profilesDone = false;
const friendsSeen = new Set();
const messagesSeen = new Set();

function parseValue(v) {
  if ("mapValue" in v) return parseFields(v.mapValue.fields);
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(parseValue);
  if ("timestampValue" in v) return { __ts: Date.parse(v.timestampValue) };
  if ("integerValue" in v) return Number(v.integerValue);
  if ("nullValue" in v) return null;
  return Object.values(v)[0];
}

function parseFields(raw = {}) {
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, parseValue(v)]));
}

async function readAll(col, token) {
  const out = [];
  let page = "";
  do {
    const res = await fetch(`${BASE}${col}?pageSize=300&pageToken=${page}`, {
      headers: { Authorization: "Bearer " + token },
    });
    if (!res.ok) throw new Error(`import failed: ${col} ${res.status}`);
    const body = await res.json();
    for (const doc of body.documents || []) {
      out.push({ id: doc.name.split("/").pop(), data: parseFields(doc.fields) });
    }
    page = body.nextPageToken || "";
  } while (page);
  return out;
}

async function importFriends(env, token) {
  const uid = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;
  if (friendsSeen.has(uid)) return;

  const existing = await env.DB.prepare("SELECT 1 FROM docs WHERE path=?").bind("_mig/" + uid).first();
  if (existing) {
    friendsSeen.add(uid);
    return;
  }

  const res = await fetch(BASE.slice(0, -1) + ":runQuery", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "chats" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "users" },
            op: "ARRAY_CONTAINS",
            value: { stringValue: uid },
          },
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`import failed: chats ${res.status}`);

  const rows = (await res.json())
    .filter((entry) => entry.document)
    .map((entry) => {
      const { lastMsg, lastMsgBy, unread, typing, ...keep } = parseFields(entry.document.fields);
      return ["chats/" + entry.document.name.split("/").pop(), "chats", JSON.stringify(keep)];
    });

  await env.DB.batch([
    env.DB.prepare(
      "INSERT OR IGNORE INTO docs SELECT json_extract(value,'$[0]'), json_extract(value,'$[1]'), json_extract(value,'$[2]'), ? FROM json_each(?) WHERE true"
    ).bind(Date.now() * 1000, JSON.stringify(rows)),
    env.DB.prepare("INSERT OR IGNORE INTO docs VALUES(?,?,?,?)").bind("_mig/" + uid, "_mig", "{}", 1),
  ]);
  friendsSeen.add(uid);
}

async function importProfiles(env, token) {
  if (profilesDone) return;

  const existing = await env.DB.prepare("SELECT 1 FROM docs WHERE path=?").bind(MARK).first();
  if (existing) {
    profilesDone = true;
    return;
  }

  const users = await readAll("users", token);
  const groups = await readAll("groups", token);
  const rows = [];
  const names = [];
  const add = (parent, id, data) => rows.push([parent + "/" + id, parent, JSON.stringify(data)]);

  for (const u of users) {
    add("users", u.id, u.data);
    if (u.data.username) {
      add("usernames", u.data.username, { uid: u.id });
      names.push([u.id, "usernames/" + u.data.username]);
    }
  }

  for (const g of groups) {
    add("groups", g.id, g.data);
    if (g.data.username) {
      add("usernames", g.data.username, { uid: g.data.ownerUid, group: true, gid: g.id });
    }
  }

  const stmts = [];
  for (let i = 0; i < names.length; i += 500) {
    stmts.push(
      env.DB.prepare(
        "DELETE FROM docs WHERE parent='usernames' AND EXISTS(SELECT 1 FROM json_each(?) n WHERE json_extract(n.value,'$[0]')=json_extract(docs.data,'$.uid') AND json_extract(n.value,'$[1]')!=docs.path) AND json_extract(data,'$.group') IS NULL"
      ).bind(JSON.stringify(names.slice(i, i + 500)))
    );
  }

  for (let i = 0; i < rows.length; i += 200) {
    stmts.push(
      env.DB.prepare(
        "INSERT OR REPLACE INTO docs SELECT json_extract(value,'$[0]'), json_extract(value,'$[1]'), json_extract(value,'$[2]'), ? FROM json_each(?)"
      ).bind(Date.now() * 1000, JSON.stringify(rows.slice(i, i + 200)))
    );
  }

  stmts.push(
    env.DB.prepare("INSERT OR REPLACE INTO docs VALUES(?,?,?,?)").bind(
      MARK,
      "appSettings",
      JSON.stringify({ users: users.length, groups: groups.length }),
      1
    )
  );

  await env.DB.batch(stmts);
  profilesDone = true;
}

export async function migrate(env, token) {
  try {
    await importProfiles(env, token);
  } catch (e) {
    console.error("migrate profiles", e);
  }
  try {
    await importFriends(env, token);
  } catch (e) {
    console.error("migrate friends", e);
  }
}

export async function oldMessages(env, token, parent) {
  const match = /^chats\/([^/]+)\/messages$/.exec(parent || "");
  if (!match) return;

  const mark = "_mig/m_" + match[1];
  if (messagesSeen.has(mark)) return;

  const existing = await env.DB.prepare("SELECT 1 FROM docs WHERE path=?").bind(mark).first();
  if (existing) {
    messagesSeen.add(mark);
    return;
  }

  // grab the marker first, otherwise two requests can import the same chat
  const lock = await env.DB.prepare("INSERT OR IGNORE INTO docs VALUES(?,?,?,?)")
    .bind(mark, "_mig", "{}", 1)
    .run();
  if (!lock.meta.changes) return;

  try {
    const rows = [];
    let page = "";
    let last;

    for (let i = 0; i < 30; i++) {
      const res = await fetch(`${BASE}${parent}?pageSize=300&pageToken=${page}`, {
        headers: { Authorization: "Bearer " + token },
      });
      if (!res.ok) throw new Error(`import failed: messages ${res.status}`);
      const body = await res.json();
      for (const doc of body.documents || []) {
        const data = parseFields(doc.fields);
        if (!data.deleted && data.at?.__ts > (last?.at?.__ts || 0)) last = data;
        rows.push([parent + "/" + doc.name.split("/").pop(), parent, JSON.stringify(data)]);
      }
      page = body.nextPageToken || "";
      if (!page) break;
    }

    const stmts = [];
    for (let i = 0; i < rows.length; i += 500) {
      stmts.push(
        env.DB.prepare(
          "INSERT OR IGNORE INTO docs SELECT json_extract(value,'$[0]'), json_extract(value,'$[1]'), json_extract(value,'$[2]'), ? FROM json_each(?) WHERE true"
        ).bind(Date.now() * 1000, JSON.stringify(rows.slice(i, i + 500)))
      );
    }

    if (last) {
      stmts.push(
        env.DB.prepare(
          "UPDATE docs SET data=json_set(data,'$.lastMsg',?,'$.lastMsgBy',?,'$.lastMsgAt',COALESCE(json_extract(data,'$.lastMsgAt'),json(?))), ver=ver+1 WHERE path=? AND json_extract(data,'$.lastMsg') IS NULL"
        ).bind(
          String(last.text || "").slice(0, 80),
          last.by || "",
          last.at ? JSON.stringify(last.at) : "null",
          "chats/" + match[1]
        )
      );
    }

    if (stmts.length) await env.DB.batch(stmts);
    return rows.length > 0;
  } catch (e) {
    await env.DB.prepare("DELETE FROM docs WHERE path=?").bind(mark).run();
    throw e;
  }
}
