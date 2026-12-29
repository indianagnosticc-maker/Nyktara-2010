import { getApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

export class Timestamp {
  constructor(ms) {
    this.ms = ms;
    this.seconds = Math.floor(ms / 1000);
    this.nanoseconds = (ms % 1000) * 1e6;
  }

  static now() {
    return new Timestamp(Date.now());
  }

  static fromMillis(ms) {
    return new Timestamp(ms);
  }

  static fromDate(d) {
    return new Timestamp(d.getTime());
  }

  toMillis() {
    return this.ms;
  }

  toDate() {
    return new Date(this.ms);
  }

  toJSON() {
    return { __ts: this.ms };
  }
}

function encode(val) {
  if (val instanceof Date) return { __ts: val.getTime() };
  if (val instanceof Timestamp) return val.toJSON();
  if (Array.isArray(val)) return val.map(encode);
  if (val && typeof val === "object") {
    return Object.fromEntries(
      Object.entries(val)
        .filter((entry) => entry[1] !== undefined)
        .map(([k, v]) => [k, encode(v)])
    );
  }
  return val;
}

function decode(val) {
  if (val?.__ts !== undefined) return new Timestamp(val.__ts);
  if (Array.isArray(val)) return val.map(decode);
  if (val && typeof val === "object") {
    return Object.fromEntries(Object.entries(val).map(([k, v]) => [k, decode(v)]));
  }
  return val;
}

async function getToken() {
  const auth = getAuth(getApp());
  await auth.authStateReady();
  return auth.currentUser ? auth.currentUser.getIdToken() : "";
}

async function callApi(body) {
  const payload = JSON.stringify(body);
  const res = await fetch("/api/db", {
    method: "POST",
    keepalive: body.op === "commit" && payload.length < 20000,
    headers: { Authorization: "Bearer " + (await getToken()) },
    body: payload,
  });
  const out = await res.json();
  if (!res.ok) {
    const code =
      res.status === 403 ? "permission-denied" : res.status === 409 ? "aborted" : "unavailable";
    throw Object.assign(new Error(out.error), { code });
  }
  return out;
}

export const getFirestore = () => ({ path: "" });
export const initializeFirestore = getFirestore;
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});

const makeRef = (path) => ({ path, id: path.split("/").pop() });
const joinPath = (base, parts) => [base.path, ...parts].filter(Boolean).join("/");
const parentOf = (path) => path.slice(0, path.lastIndexOf("/"));

export const collection = (base, ...parts) => makeRef(joinPath(base, parts));
export const doc = (base, ...parts) =>
  makeRef(joinPath(base, parts.length ? parts : [crypto.randomUUID().replace(/-/g, "")]));
export const where = (...args) => ({ where: args });
export const orderBy = (field, dir = "asc") => ({ orderBy: [field, dir] });
export const limit = (n) => ({ limit: n });
export const startAfter = (val) => ({ after: val });

export const query = (base, ...parts) => {
  const q = {
    path: base.path,
    where: [...(base.where || [])],
    orderBy: base.orderBy,
    limit: base.limit,
    after: base.after,
  };
  for (const part of parts) {
    if (part.where) q.where.push(part.where);
    else Object.assign(q, part);
  }
  return q;
};

export const serverTimestamp = () => ({ __t: "ts" });
export const increment = (n) => ({ __t: "inc", n });
export const deleteField = () => ({ __t: "del" });
export const arrayUnion = (...vals) => ({ __t: "union", v: vals.map(encode) });
export const arrayRemove = (...vals) => ({ __t: "remove", v: vals.map(encode) });

const isDocRef = (r) => r.path.split("/").length % 2 === 0;
const snapMeta = { fromCache: false, hasPendingWrites: false };

function makeSnap(path, data, ver) {
  return {
    ...makeRef(path),
    ref: makeRef(path),
    ver,
    metadata: snapMeta,
    exists: () => !!data,
    data: () => (data ? decode(data) : undefined),
  };
}

function makeList(docs) {
  const all = docs.map((d) => makeSnap(d.path, d.data, d.ver));
  return {
    docs: all,
    size: all.length,
    empty: !all.length,
    metadata: snapMeta,
    forEach: (fn) => all.forEach(fn),
  };
}

function currentUid() {
  try {
    return getAuth(getApp()).currentUser?.uid || "";
  } catch {
    return "";
  }
}

const idb = new Promise((resolve) => {
  try {
    const req = indexedDB.open("nyfs2", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  } catch {
    resolve(null);
  }
});

async function runStore(mode, fn) {
  const db = await idb;
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const req = fn(db.transaction("kv", mode).objectStore("kv"));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

const cacheGet = (key) =>
  currentUid() ? runStore("readonly", (s) => s.get(currentUid() + ":" + key)) : Promise.resolve();
const cacheSet = (key, val) =>
  currentUid() && runStore("readwrite", (s) => s.put(val, currentUid() + ":" + key));

try {
  Object.keys(localStorage)
    .filter((k) => k.startsWith("nyfs1:"))
    .forEach((k) => localStorage.removeItem(k));
} catch {}

const queryKey = (q) => JSON.stringify([q.path, encode(q.where), q.orderBy, q.limit, encode(q.after)]);
const queryCache = new Map();

async function fetchDoc(path) {
  const res = await callApi({ op: "get", path });
  cacheSet("d:" + path, { ...res, time: Date.now() });
  return res;
}

function fetchQuery(q) {
  let after = q.after;
  if (after?.data && q.orderBy) after = after.data()[q.orderBy[0]];
  return callApi({
    op: "query",
    parent: q.path,
    where: encode(q.where),
    orderBy: q.orderBy,
    limit: q.limit,
    after: encode(after),
  });
}

export async function getDoc(r, fresh) {
  const cached = await cacheGet("d:" + r.path);
  if (
    !fresh &&
    cached?.data &&
    r.path.startsWith("users/") &&
    r.id !== currentUid() &&
    Date.now() - cached.time < 600000
  ) {
    return makeSnap(r.path, cached.data, cached.ver);
  }

  try {
    const res = await fetchDoc(r.path);
    return makeSnap(r.path, res.data, res.ver);
  } catch (e) {
    if (cached && !fresh) return makeSnap(r.path, cached.data, cached.ver);
    throw e;
  }
}

export async function getDocs(q, fresh) {
  const key = currentUid() + queryKey({ ...q, after: q.after?.data ? q.after.id : q.after });
  const cached = queryCache.get(key);
  if (!fresh && cached && Date.now() - cached.time < 120000) {
    return makeList(cached.docs);
  }

  try {
    const { docs, at } = await fetchQuery(q);
    if (fresh) cacheSet("l:" + queryKey(q), { docs, at: at - 2000, full: Date.now() });
    if (docs.length) queryCache.set(key, { docs, time: Date.now(), path: q.path });
    return makeList(docs);
  } catch (e) {
    if (cached) return makeList(cached.docs);
    throw e;
  }
}

export async function getCountFromServer(q) {
  const { size } = await getDocs(q);
  return { data: () => ({ count: size }) };
}

async function commit(writes, reads) {
  for (let i = 0; ; i++) {
    try {
      await callApi({ op: "commit", writes, reads });
      break;
    } catch (e) {
      if (e.code !== "aborted" || reads || i > 4) throw e;
    }
  }

  const affected = writes.flatMap((w) => [w.path, parentOf(w.path)]);
  for (const [key, entry] of queryCache) {
    if (affected.includes(entry.path)) queryCache.delete(key);
  }
  for (const w of writes) {
    await runStore("readwrite", (s) => s.delete(currentUid() + ":d:" + w.path));
  }

  refreshLocal(writes.map((w) => w.path));
  if (writes.some((w) => w.path.startsWith("groups/"))) subscribe();
}

const writeOps = {
  set: (r, data, opts) => ({
    type: "set",
    path: r.path,
    data: encode(data),
    merge: !!(opts?.merge || opts?.mergeFields),
  }),
  update: (r, data) => ({ type: "update", path: r.path, data: encode(data) }),
  delete: (r) => ({ type: "delete", path: r.path }),
};

export const setDoc = (r, data, opts) => commit([writeOps.set(r, data, opts)]);
export const updateDoc = (r, data) => commit([writeOps.update(r, data)]);
export const deleteDoc = (r) => commit([writeOps.delete(r)]);

export async function addDoc(colRef, data) {
  const docRef = doc(colRef);
  await setDoc(docRef, data);
  return docRef;
}

function makeCollector(writes) {
  const batch = {};
  for (const op in writeOps) {
    batch[op] = (...args) => {
      writes.push(writeOps[op](...args));
      return batch;
    };
  }
  return batch;
}

export function writeBatch() {
  const writes = [];
  return Object.assign(makeCollector(writes), { commit: () => commit(writes) });
}

export async function runTransaction(_, fn) {
  for (let i = 0; ; i++) {
    const writes = [];
    const reads = [];
    const tx = makeCollector(writes);
    tx.get = async (r) => {
      const s = await getDoc(r, true);
      reads.push({ path: r.path, ver: s.ver });
      return s;
    };
    const result = await fn(tx);
    try {
      await commit(writes, reads);
      return result;
    } catch (e) {
      if (e.code !== "aborted" || i > 4) throw e;
    }
  }
}

const listeners = new Set();
let ws;
let reconnectTimer;
let subTimer;
let lastHeard = 0;

function targetOf(r) {
  const mine = r.where?.find((w) => w[1] === "array-contains");
  return mine ? r.path + "#" + mine[2] : r.path;
}

function refreshLocal(paths) {
  for (const listener of listeners) {
    const hit = paths.filter((p) => p === listener.r.path || parentOf(p) === listener.r.path);
    if (hit.length) listener.run(hit);
  }
}

function wantedTargets() {
  const map = new Map();
  for (const listener of listeners) {
    if (listener.at != null) {
      map.set(listener.target, Math.min(listener.at, map.get(listener.target) ?? Infinity));
    }
  }
  return [...map];
}

const activeTargets = () => [...new Set([...listeners].map((l) => l.target))];

function handleMessage({ seq, hits = {}, deny = [], done = {} }) {
  let retrySub = false;
  for (const listener of listeners) {
    if (deny.includes(listener.target)) {
      if (!listener.denied) {
        listener.denied = true;
        retrySub = true;
      }
      continue;
    }

    const covered = seq && listener.at != null && listener.at >= done[listener.target];
    const targetHits = hits[listener.target];
    if (covered) listener.at = Math.max(listener.at, seq);
    if (!(listener.target in hits)) continue;
    if (!targetHits) {
      listener.run();
      continue;
    }

    const unseen = targetHits.filter(([p, t]) => !(listener.seen.get(p) >= t));
    unseen.forEach(([p, t]) => listener.seen.set(p, t));
    if (unseen.length) listener.run(unseen.map((entry) => entry[0]));
  }

  if (retrySub) subscribe();
}

function subscribe() {
  clearTimeout(subTimer);
  subTimer = setTimeout(async () => {
    const t = await getToken();
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify({ token: t, targets: activeTargets(), want: wantedTargets() }));
    }
  }, 30);
}

function connect() {
  if (ws && ws.readyState < 2) return subscribe();
  const socket = (ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/live"));
  lastHeard = Date.now();
  socket.onopen = subscribe;
  socket.onmessage = (e) => {
    if (socket !== ws) return;
    lastHeard = Date.now();
    handleMessage(JSON.parse(e.data));
  };
  socket.onclose = () => {
    if (socket !== ws) return;
    clearTimeout(reconnectTimer);
    if (listeners.size) reconnectTimer = setTimeout(connect, 1000);
  };
}

const connecting = () => ws?.readyState === 0 && Date.now() - lastHeard < 8000;

// phones kill sockets quietly, so just open a new one
function reconnect() {
  if (connecting()) return;
  const old = ws;
  ws = null;
  try {
    old?.close();
  } catch {}
  if (listeners.size) connect();
}

setInterval(async () => {
  if (document.hidden || !listeners.size || connecting()) return;
  if (ws?.readyState === 1 && Date.now() - lastHeard < 8000) {
    return ws.send(JSON.stringify({ want: wantedTargets() }));
  }
  if (!ws || ws.readyState !== 0 || Date.now() - lastHeard > 8000) reconnect();
  try {
    handleMessage(await callApi({ op: "sync", targets: activeTargets(), want: wantedTargets() }));
  } catch {}
}, 3000);

const saveListener = (listener) =>
  listener.raw &&
  listener.at != null &&
  !listener.pending.size &&
  cacheSet(listener.key, { docs: listener.raw, at: listener.at, full: listener.full });

document.addEventListener("visibilitychange", () => {
  if (document.hidden) listeners.forEach(saveListener);
  else reconnect();
});
window.addEventListener("online", reconnect);

function matchesQuery(q, data) {
  return (q.where || []).every(([field, op, val]) => {
    const raw = field.split(".").reduce((obj, k) => obj?.[k], data);
    const rhs = val?.ms ?? val;
    const lhs = raw?.__ts ?? raw;
    if (op === "array-contains") return !!raw?.includes(rhs);
    if (op === "==") return lhs === rhs;
    if (op === ">=") return lhs >= rhs;
    return lhs <= rhs;
  });
}

async function applyDelta(q, rows, paths) {
  if (paths.length > 20) return null;
  const map = new Map(rows.map((d) => [d.path, d]));
  const max = q.limit || 500;
  let removed = false;

  await Promise.all(
    paths.map(async (p) => {
      let res;
      try {
        res = await fetchDoc(p);
      } catch (e) {
        if (e.code !== "permission-denied") throw e;
      }
      if (res?.data && matchesQuery(q, res.data)) {
        map.set(p, { path: p, data: res.data, ver: res.ver });
      } else if (map.delete(p)) {
        removed = true;
      }
    })
  );

  if (removed && rows.length >= max) return null;

  const all = [...map.values()];
  if (q.orderBy) {
    const [field, dir] = q.orderBy;
    const sortVal = (d) => d.data[field]?.__ts ?? d.data[field];
    all.sort((a, b) => (sortVal(a) > sortVal(b) ? 1 : sortVal(a) < sortVal(b) ? -1 : 0) * (dir === "desc" ? -1 : 1));
  }
  return all.slice(0, max);
}

export function onSnapshot(r, ...args) {
  const [onNext, onError] = args.filter((a) => typeof a === "function");
  const isSingle = isDocRef(r);
  let busy = true;
  let needsFull = false;
  let lastSig;
  let prevDocs = new Map();

  function emit(rows, fromCache = false) {
    const snapshot = isSingle ? makeSnap(r.path, rows[0].data, rows[0].ver) : makeList(rows);
    const sig = JSON.stringify([fromCache, rows.map((d) => [d.path, d.ver])]);
    if (fromCache) snapshot.metadata = { ...snapMeta, fromCache };
    if (sig === lastSig || !listeners.has(listener)) return false;
    lastSig = sig;

    if (!isSingle) {
      const current = new Map(snapshot.docs.map((d, i) => [d.path, { d, i }]));
      const changes = [];
      for (const [p, { d, i }] of prevDocs) {
        if (!current.has(p)) {
          changes.push({ type: "removed", doc: d, oldIndex: i, newIndex: -1 });
        }
      }
      for (const [p, { d, i }] of current) {
        const old = prevDocs.get(p);
        if (!old || old.d.ver !== d.ver) {
          changes.push({
            type: old ? "modified" : "added",
            doc: d,
            oldIndex: old ? old.i : -1,
            newIndex: i,
          });
        }
      }
      prevDocs = current;
      snapshot.docChanges = () => changes;
    }

    try {
      onNext(snapshot);
    } catch (e) {
      console.error(e);
    }
    return true;
  }

  const listener = {
    r,
    target: targetOf(r),
    at: null,
    seen: new Map(),
    pending: new Set(),
    raw: null,
    full: 0,
    async run(paths) {
      if (paths) paths.forEach((p) => listener.pending.add(p));
      else needsFull = true;

      if (busy) return;
      busy = true;
      let changed = [];
      let whole = false;

      try {
        while (listeners.has(listener) && (needsFull || listener.pending.size)) {
          changed = [...listener.pending];
          whole = needsFull || !listener.raw || !!r.after;
          listener.pending.clear();
          needsFull = false;

          let rows = null;
          if (!whole && !isSingle) rows = await applyDelta(r, listener.raw, changed);
          if (!rows) {
            const res = isSingle ? await fetchDoc(r.path) : await fetchQuery(r);
            rows = isSingle ? [{ path: r.path, data: res.data, ver: res.ver }] : res.docs;
            listener.at ??= res.at - 2000;
            listener.full = Date.now();
            subscribe();
          }

          listener.raw = rows;
          if (emit(rows) || whole) saveListener(listener);
        }
      } catch (e) {
        if (e.code !== "permission-denied") {
          changed.forEach((p) => listener.pending.add(p));
          needsFull ||= whole;
          setTimeout(() => listeners.has(listener) && listener.run([]), 3000);
        }
        if (!listener.raw || e.code === "permission-denied") {
          if (onError) onError(e);
          else console.warn(e);
        }
      }

      busy = false;
    },
  };

  listeners.add(listener);

  // don't wait for a fresh token, show the saved messages right away
  getAuth(getApp())
    .authStateReady()
    .then(async () => {
      listener.key = "l:" + (isSingle ? r.path : queryKey(r));
      const cached = await cacheGet(listener.key);
      if (!listeners.has(listener)) return;
      busy = false;

      if (cached && !r.after) {
        listener.raw = cached.docs;
        listener.full = cached.full;
        emit(cached.docs, true);
        if (Date.now() - cached.full < 3 * 864e5) listener.at = cached.at;
        else needsFull = true;
      } else {
        needsFull = true;
      }

      if (needsFull || listener.pending.size) listener.run([]);
      connect();
    })
    .catch((e) => onError?.(e));

  connect();

  return () => {
    saveListener(listener);
    listeners.delete(listener);
    subscribe();
  };
}
