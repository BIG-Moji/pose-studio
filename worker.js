/**
 * Pose Studio link helper (Cloudflare Worker, free plan).
 *
 * Why it exists: a web page cannot read Pinterest directly (browsers block it),
 * so this tiny server-side helper does two jobs for the app:
 *
 *   GET /ping                  -> {"ok":true}
 *   GET /resolve?url=<link>    -> {"type":"pin"|"board","images":[{"url","pin"}]}
 *   GET /img?u=<pinimg url>    -> the image bytes, with CORS headers so the app can read the pixels
 *
 * It only talks to Pinterest hosts (pinterest.* and pin.it) and only serves images
 * from i.pinimg.com. It is best effort: Pinterest changes its pages and may block
 * requests, in which case the app tells you and you can drop the photo in instead.
 *
 * Optional setting (Worker > Settings > Variables): ALLOWED_ORIGIN, for example
 * https://yourname.github.io  (leave unset while testing; it then allows any origin).
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function cors(env, extra = {}) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    ...extra,
  };
}

function json(env, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: cors(env, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }),
  });
}

function isPinterestHost(hostname) {
  return /(^|\.)pinterest\.[a-z.]+$/i.test(hostname) || /^pin\.it$/i.test(hostname);
}

function decodeEscapes(s) {
  return s.replace(/\\u002F/gi, "/").replace(/\\\//g, "/").replace(/&amp;/g, "&");
}

function upgrade(url) {
  // i.pinimg.com/236x/ab/cd/ef/hash.jpg -> /736x/ (a good size for illustrating)
  return url.replace(/\/(?:\d+x|originals)\//, "/736x/");
}

function metaContent(html, prop) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`,
    "i"
  );
  const m = html.match(re);
  return m ? decodeEscapes(m[1] || m[2] || "") : "";
}

async function fetchPage(url) {
  const res = await fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", Accept: "text/html,application/xhtml+xml" },
  });
  const finalUrl = new URL(res.url);
  if (!isPinterestHost(finalUrl.hostname)) throw new Error("redirected away from Pinterest");
  return { html: await res.text(), url: finalUrl.toString(), status: res.status };
}

async function resolve(env, link) {
  let target;
  try {
    target = new URL(link);
  } catch {
    return json(env, { error: "That doesn't look like a link." }, 400);
  }
  if (!/^https?:$/.test(target.protocol) || !isPinterestHost(target.hostname)) {
    return json(env, { error: "Only Pinterest links are supported." }, 400);
  }

  let page;
  try {
    page = await fetchPage(target.toString());
  } catch (e) {
    return json(env, { error: "Couldn't open that Pinterest link." }, 502);
  }

  const isPin = /\/pin\/\d+/.test(new URL(page.url).pathname);
  if (isPin) {
    const og = metaContent(page.html, "og:image");
    if (og && /i\.pinimg\.com/.test(og)) {
      return json(env, { type: "pin", images: [{ url: upgrade(og), pin: page.url }] });
    }
  }

  // Board (or a pin page without og:image): collect pinimg URLs from the page data.
  const html = decodeEscapes(page.html);
  const re = /https:\/\/i\.pinimg\.com\/(?:\d+x|originals)\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]+\.(?:jpg|jpeg|png|webp)/gi;
  const seen = new Set();
  const images = [];
  for (const m of html.matchAll(re)) {
    const key = m[0].split("/").slice(-4).join("/"); // hash path, ignoring the size folder
    if (seen.has(key)) continue;
    seen.add(key);
    images.push({ url: upgrade(m[0]), pin: page.url });
    if (images.length >= 40) break;
  }
  if (!images.length) {
    return json(env, { error: "No photos found. The board may be private, or Pinterest blocked the request." }, 404);
  }
  return json(env, { type: isPin ? "pin" : "board", images });
}

async function image(env, u) {
  let target;
  try {
    target = new URL(u);
  } catch {
    return new Response("bad url", { status: 400, headers: cors(env) });
  }
  if (target.protocol !== "https:" || target.hostname !== "i.pinimg.com") {
    return new Response("only i.pinimg.com images", { status: 400, headers: cors(env) });
  }
  const res = await fetch(target.toString(), { headers: { "User-Agent": UA, Referer: "https://www.pinterest.com/" } });
  if (!res.ok) return new Response("not found", { status: 502, headers: cors(env) });
  const type = res.headers.get("Content-Type") || "image/jpeg";
  if (!/^image\//.test(type)) return new Response("not an image", { status: 400, headers: cors(env) });
  return new Response(res.body, {
    headers: cors(env, { "Content-Type": type, "Cache-Control": "public, max-age=86400" }),
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });
    if (request.method !== "GET") return new Response("method not allowed", { status: 405, headers: cors(env) });
    const url = new URL(request.url);
    try {
      if (url.pathname === "/ping") return json(env, { ok: true });
      if (url.pathname === "/resolve") return await resolve(env, url.searchParams.get("url") || "");
      if (url.pathname === "/img") return await image(env, url.searchParams.get("u") || "");
    } catch (e) {
      return json(env, { error: "Something went wrong on the helper." }, 500);
    }
    return json(env, { error: "Not found" }, 404);
  },
};
