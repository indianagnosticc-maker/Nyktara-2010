import { handleYuki, json } from "./yuki.js";
import { handleCoco } from "./coco.js";
import { handleDb } from "./db.js";
export { Hub } from "./db.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/db" || path === "/api/live") {
      return handleDb(request, env, ctx);
    }

    if (path === "/api/yuki") {
      if (request.method !== "POST") {
        return json(405, { error: "Method not allowed" });
      }
      return handleYuki(request, env);
    }

    if (path === "/api/coco") {
      if (request.method !== "POST") {
        return json(405, { error: "Method not allowed" });
      }
      return handleCoco(request, env);
    }

    if (path === "/login.html") {
      return Response.redirect(new URL("/login" + url.search, url), 302);
    }

    if (path === "/index.html" || path === "/index") {
      return Response.redirect(new URL("/chat" + url.search, url), 302);
    }

    if (path === "/" || path === "/login") {
      return env.ASSETS.fetch(new Request(new URL("/login.html", url), request));
    }

    if (path === "/chat" || path === "/chat/" || path.startsWith("/u/")) {
      return env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    }

    if (/^\/(avatar-\d+\.jpg|flags\/)/.test(path)) {
      const res = await env.ASSETS.fetch(request);
      if (!res.ok) return res;
      const out = new Response(res.body, res);
      out.headers.set("Cache-Control", "public, max-age=604800");
      return out;
    }

    return env.ASSETS.fetch(request);
  },
};
