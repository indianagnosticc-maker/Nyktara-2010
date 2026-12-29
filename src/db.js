import { DurableObject } from "cloudflare:workers";
import { allow } from "./rules.js";
import { json } from "./yuki.js";
import { migrate, oldMessages } from "./migrate.js";

const PROJECT = "yuki-820b3";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const decodeBase64Url = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
const decodeJwtPart = (s) => JSON.parse(new TextDecoder().decode(decodeBase64Url(s)));

let cachedKeys;
let keysFetchedAt = 0;

async function verifyToken(token) {
  const [headerPart, payloadPart, sigPart] = token.split(".");
  if (Date.now() - keysFetchedAt > 3600e3) {
    const res = await fetch(JWKS_URL);
    cachedKeys = (await res.json()).keys;
    keysFetchedAt = Date.now();
  }

  const head = decodeJwtPart(headerPart);
  const claims = decodeJwtPart(payloadPart);
  const jwk = cachedKeys.find((k) => k.kid === head.kid);
  if (head.alg !== "RS256" || !jwk) throw new Error("bad token");

  const alg = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("jwk", jwk, alg, false, ["verify"]);
  const valid = await crypto.subtle.verify(
    alg,
    key,
    decodeBase64Url(sigPart),
    new TextEncoder().encode(headerPart + "." + payloadPart)
  );

  if (
    !valid ||
    claims.aud !== PROJECT ||
    claims.iss !== "https://securetoken.google.com/" + PROJECT ||
    claims.exp * 1000 < Date.now() ||
    !claims.sub
  ) {
    throw new Error("bad token");
  }

  return { uid: claims.sub, provider: claims.firebase?.sign_in_provider };
}

async function readDoc(env, path) {
  const r = await env.DB.prepare("SELECT data, ver FROM docs WHERE path=?").bind(path).first();
  return r ? { data: JSON.parse(r.data), ver: r.ver } : { data: null, ver: 0 };
}

function createGetter(env) {
  const seen = new Map();
  return (path) => {
    if (!seen.has(path)) {
      seen.set(path, readDoc(env, path).then((r) => r.data));
    }
    return seen.get(path);
  };
}

const parentOf = (path) => path.slice(0, path.lastIndexOf("/"));

function fieldExpr(name) {
  if (!/^[A-Za-z0-9_.]+$/.test(name)) throw new Error("bad field");
  return `json_extract(data,'$.${name}${name === "at" ? ".__ts" : ""}')`;
}

async function runQuery(env, user, q) {
  let sql = "SELECT path, data, ver FROM docs WHERE parent=?";
  const args = [q.parent];

  for (const [name, op, val] of q.where || []) {
    if (op === "array-contains") {
      fieldExpr(name);
      sql += ` AND EXISTS(SELECT 1 FROM json_each(data,'$.${name}') WHERE value=?)`;
    } else if (["==", ">=", "<="].includes(op)) {
      sql += ` AND ${fieldExpr(name)} ${op === "==" ? "=" : op} ?`;
    } else {
      throw new Error("bad operator");
    }
    args.push(val?.__ts ?? val);
  }

  if (q.orderBy) {
    sql += ` ORDER BY ${fieldExpr(q.orderBy[0])} ${q.orderBy[1] === "desc" ? "DESC" : "ASC"}`;
  }
  if (q.after !== undefined && q.orderBy) {
    const cmp = q.orderBy[1] === "desc" ? "<" : ">";
    sql = sql.replace(" ORDER BY", ` AND ${fieldExpr(q.orderBy[0])} ${cmp} ? ORDER BY`);
    args.push(q.after?.__ts ?? q.after);
  }

  sql += " LIMIT " + Math.min(Math.max(q.limit | 0 || 500, 1), 500);

  const { results } = await env.DB.prepare(sql).bind(...args).all();
  const out = [];
  const get = createGetter(env);
  for (const r of results) {
    const data = JSON.parse(r.data);
    if (await allow("list", r.path, user, data, null, get)) {
      out.push({ path: r.path, data, ver: r.ver });
    }
  }
  return out;
}

const isMap = (v) => v && typeof v === "object" && !Array.isArray(v);

function setField(target, key, val, merge) {
  if (val?.__t === "del") {
    delete target[key];
  } else if (val?.__t === "inc") {
    target[key] = (Number(target[key]) || 0) + val.n;
  } else if (val?.__t === "union") {
    target[key] = [...new Set([...(target[key] || []), ...val.v])];
  } else if (val?.__t === "remove") {
    target[key] = (target[key] || []).filter((x) => !val.v.includes(x));
  } else if (val?.__t === "ts") {
    target[key] = { __ts: Date.now() };
  } else if (isMap(val) && val.__ts === undefined) {
    const nested = merge && isMap(target[key]) ? target[key] : {};
    for (const [k, v] of Object.entries(val)) setField(nested, k, v, merge);
    target[key] = nested;
  } else {
    target[key] = val;
  }
}

function applyWrite(old, write) {
  const out = write.type === "update" || write.merge ? structuredClone(old || {}) : {};
  for (let [key, val] of Object.entries(write.data)) {
    let target = out;
    if (write.type === "update") {
      const parts = key.split(".");
      key = parts.pop();
      for (const seg of parts) target = target[seg] ??= {};
    }
    setField(target, key, val, !!write.merge);
  }
  return out;
}

// writes are {type, path, data, merge}, reads are {path, ver}
async function commit(env, user, writes, reads = []) {
  const get = createGetter(env);
  const cache = new Map();
  const before = new Map();
  const touched = new Map();
  const stmts = [];

  const versionGuard = (path, ver) =>
    env.DB.prepare(
      "INSERT INTO guard SELECT 1 WHERE COALESCE((SELECT ver FROM docs WHERE path=?),0) != ?"
    ).bind(path, ver);

  for (const r of reads) stmts.push(versionGuard(r.path, r.ver));

  for (const w of writes) {
    if (w.path.split("/").length % 2) throw new Error("bad path");
    if (!cache.has(w.path)) {
      const existing = await readDoc(env, w.path);
      cache.set(w.path, existing.data);
      before.set(w.path, JSON.stringify(existing.data));
      stmts.push(versionGuard(w.path, existing.ver));
    }

    const old = cache.get(w.path);
    if (w.type === "update" && !old) throw new Error("not found");

    const next = w.type === "delete" ? null : applyWrite(old, w);
    const op = !next ? "delete" : old ? "update" : "create";
    if (!(op === "delete" && !old) && !(await allow(op, w.path, user, old, next, get))) {
      throw new Error("permission-denied");
    }

    cache.set(w.path, next);
    const who = touched.get(w.path) || new Set();
    for (const member of [old, next].flatMap((d) => [...(d?.users || []), ...(d?.members || [])])) {
      who.add(member);
    }
    touched.set(w.path, who);
  }

  for (const [path, data] of cache) {
    if (JSON.stringify(data) === before.get(path)) {
      touched.delete(path);
      continue;
    }
    if (data) {
      stmts.push(
        env.DB.prepare(
          "INSERT INTO docs VALUES(?,?,?,?) ON CONFLICT(path) DO UPDATE SET data=excluded.data, ver=excluded.ver"
        ).bind(path, parentOf(path), JSON.stringify(data), Date.now() * 1000 + ((Math.random() * 1000) | 0))
      );
    } else {
      stmts.push(env.DB.prepare("DELETE FROM docs WHERE path=?").bind(path));
    }
  }

  if (stmts.length) await env.DB.batch(stmts);
  return [...touched].map(([path, who]) => [path, [...who]]);
}

const migrated = new Set();
let indexPromise;

const ensureIndexes = (env) =>
  (indexPromise ||= env.DB.batch([
    env.DB.prepare("CREATE INDEX IF NOT EXISTS docs_at ON docs(parent, json_extract(data,'$.at.__ts'))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS docs_username ON docs(parent, json_extract(data,'$.username'))"),
  ]).catch((e) => {
    indexPromise = null;
    console.error("index", e);
  }));

async function filterPermitted(env, user, targets) {
  const get = createGetter(env);
  const allowed = [];
  for (const target of (targets || []).slice(0, 300)) {
    const [path, owner] = target.split("#");
    if (owner && owner !== user.uid) continue;
    if (!owner && (path === "chats" || path === "groups")) continue;
    const seg = path.split("/");
    const chatDoc = seg[0] === "chats" && seg[1] ? seg.slice(0, 2).join("/") : null;
    if (!chatDoc || (await allow("get", chatDoc, user, null, null, get))) {
      allowed.push(target);
    }
  }
  return allowed;
}

const getHub = (env) => env.HUB.get(env.HUB.idFromName("main"));

export async function handleDb(request, env, ctx) {
  try {
    const url = new URL(request.url);
    if (url.pathname === "/api/live") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return json(426, { error: "websocket only" });
      }
      return getHub(env).fetch(request);
    }

    const token = (request.headers.get("Authorization") || "").slice(7);
    const user = token ? await verifyToken(token) : { uid: null };

    if (user.uid && !migrated.has(user.uid)) {
      await migrate(env, token);
      migrated.add(user.uid);
    }

    const body = await request.json();
    const at = Date.now();

    if (body.op === "sync") {
      return json(200, await getHub(env).sync(await filterPermitted(env, user, body.targets), body.want));
    }

    await ensureIndexes(env);

    if (body.op === "get") {
      const doc = await readDoc(env, body.path);
      if (!(await allow("get", body.path, user, doc.data, null, createGetter(env)))) {
        throw new Error("permission-denied");
      }
      return json(200, { ...doc, at });
    }

    if (body.op === "query" && user.uid) {
      await oldMessages(env, token, body.parent);
    }

    if (body.op === "query") {
      let docs = await runQuery(env, user, body);
      if (body.parent === "chats" && user.uid && docs.some((d) => !d.data.lastMsg)) {
        let imported = false;
        for (const d of docs.filter((d) => !d.data.lastMsg).slice(0, 60)) {
          try {
            imported = (await oldMessages(env, token, d.path + "/messages")) || imported;
          } catch (e) {
            console.error("oldMessages", d.path, e);
          }
        }
        if (imported) docs = await runQuery(env, user, body);
      }
      return json(200, { docs, at });
    }

    if (body.op === "commit") {
      const paths = await commit(env, user, body.writes, body.reads);
      if (paths.length) ctx.waitUntil(getHub(env).changed(paths));
      return json(200, { ok: true });
    }

    return json(400, { error: "bad op" });
  } catch (e) {
    const message = String(e.message);
    const status =
      message === "bad token"
        ? 401
        : message === "permission-denied"
          ? 403
          : message.includes("CHECK constraint")
            ? 409
            : 400;
    return json(status, { error: message });
  }
}

export class Hub extends DurableObject {
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  // change log lives here so live sync never has to hit D1
  async log() {
    return (this.l ||= (await this.ctx.storage.get("log")) || {
      floor: Date.now(),
      last: Date.now(),
      paths: {},
    });
  }

  answer(log, ok, want = []) {
    const hits = {};
    const deny = [];
    const done = {};

    for (const [target, since] of want) {
      if (!ok.includes(target)) {
        deny.push(target);
        continue;
      }
      done[target] = since;
      if (since < log.floor) {
        hits[target] = null;
        continue;
      }
      const [base, uid] = target.split("#");
      const found = Object.entries(log.paths)
        .filter(
          ([p, [t, who]]) =>
            t > since &&
            (uid ? parentOf(p) === base && who.includes(uid) : p === base || parentOf(p) === base)
        )
        .map(([p, [t]]) => [p, t]);
      if (found.length) hits[target] = found;
    }

    return { seq: log.last, hits, deny, done };
  }

  async sync(ok, want) {
    return this.answer(await this.log(), ok, want);
  }

  async allowed(ws) {
    const id = ws.deserializeAttachment()?.id;
    if (!id) return [];
    this.ok ||= new Map();
    if (!this.ok.has(id)) {
      this.ok.set(id, (await this.ctx.storage.get("t:" + id)) || []);
    }
    return this.ok.get(id);
  }

  async webSocketMessage(ws, msg) {
    try {
      const { token, targets, want } = JSON.parse(msg);
      if (token) {
        const user = await verifyToken(token);
        const id = ws.deserializeAttachment()?.id || crypto.randomUUID();
        ws.serializeAttachment({ id });
        const prev = await this.allowed(ws);
        const ok = [
          ...targets.filter((x) => prev.includes(x)),
          ...(await filterPermitted(
            this.env,
            user,
            targets.filter((x) => !prev.includes(x))
          )),
        ];
        this.ok.set(id, ok);
        if (JSON.stringify(prev) !== JSON.stringify(ok)) {
          await this.ctx.storage.put("t:" + id, ok);
        }
      }

      (this.want ||= new Map()).set(ws, want || []);
      ws.send(JSON.stringify(this.answer(await this.log(), await this.allowed(ws), want)));
    } catch {
      ws.close(4001, "bad request");
    }
  }

  async webSocketClose(ws) {
    await this.drop(ws);
  }

  async webSocketError(ws) {
    await this.drop(ws);
  }

  async drop(ws) {
    this.want?.delete(ws);
    const id = ws.deserializeAttachment()?.id;
    if (id) {
      this.ok?.delete(id);
      await this.ctx.storage.delete("t:" + id);
    }
  }

  async changed(items) {
    const log = await this.log();
    const now = Math.max(Date.now(), log.last + 1);
    log.last = now;
    for (const [path, who] of items) log.paths[path] = [now, who];

    const keys = Object.keys(log.paths);
    if (keys.length > 4000) {
      keys.sort((a, b) => log.paths[a][0] - log.paths[b][0]);
      for (const k of keys.slice(0, 1000)) {
        log.floor = Math.max(log.floor, log.paths[k][0]);
        delete log.paths[k];
      }
    }

    await this.ctx.storage.put("log", log);

    for (const ws of this.ctx.getWebSockets()) {
      const ok = await this.allowed(ws);
      const seen = new Map(this.want?.get(ws) || []);
      const out = this.answer(
        log,
        ok,
        ok.map((x) => [x, seen.get(x) ?? now - 1])
      );
      if (Object.keys(out.hits).length) {
        try {
          ws.send(JSON.stringify(out));
        } catch {}
      }
    }
  }
}
