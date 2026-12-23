// Worker «Библия с пометками»: вход по своему коду, страницы из site/ и синхронизация пометок через D1.
//
// Секреты (Cloudflare → Worker bible-markup → Settings → Variables and Secrets, тип Secret):
//   LOGIN_CODE — код входа (смена кода сразу выходит со всех устройств);
//   LOGIN_HINT — подсказка к коду (необязательно).
// Пока LOGIN_CODE не задан, программа закрыта полностью.
// Вход запоминается на устройстве на год. Подбор: 5 неверных попыток с адреса — пауза 15 минут.
const YEAR = 365 * 24 * 3600, MAX_FAIL = 5, PAUSE = 15 * 60;
const PUBLIC = new Set(["/robots.txt", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/sw.js"]);
const J = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const enc = new TextEncoder();

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function same(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function cookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : null;
}
async function authed(req, env) {
  if (!env.LOGIN_CODE) return false;
  const c = cookie(req, "bm_auth"); if (!c) return false;
  const [exp, sig] = c.split(".");
  if (!exp || !sig || +exp < Date.now() / 1000) return false;
  return same(sig, await hmac(env.LOGIN_CODE, "bm:" + exp));
}
const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function loginPage(env, { error = "", next = "/", blocked = 0 } = {}) {
  const hint = env.LOGIN_HINT ? esc(env.LOGIN_HINT) : "";
  return new Response(`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow">
<meta name="apple-mobile-web-app-capable" content="yes"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>Вход · Библия</title><style>
:root{--bg:#F5F6F8;--paper:#fff;--ink:#1B2230;--muted:#5D6678;--line:#DCE0E7;--acc:#7D2232;--err:#9B2C2C}
@media (prefers-color-scheme: dark){:root{--bg:#13161C;--paper:#1B1F27;--ink:#E5E8ED;--muted:#98A1B2;--line:#2B313D;--acc:#E07C8B;--err:#F19C9C;color-scheme:dark}}
*,*::before,*::after{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font-family:Georgia,"PT Serif",serif;font-size:17px;padding:16px}
form{width:min(24rem,100%);background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:1.6rem 1.4rem;display:grid;gap:.9rem}
h1{margin:0;font-size:1.5rem;font-weight:400}
p{margin:0;color:var(--muted);font-size:.95rem}
input{font:inherit;font-size:1.05rem;padding:.7rem .8rem;border:1px solid var(--line);border-radius:.55rem;background:var(--bg);color:var(--ink);width:100%}
input:focus{outline:2px solid var(--acc);outline-offset:1px}
.row{display:flex;gap:.6rem;align-items:center;justify-content:space-between;flex-wrap:wrap}
button{font-family:system-ui,sans-serif;font-size:.95rem;font-weight:600;border-radius:.55rem;cursor:pointer}
.go{background:var(--acc);color:var(--paper);border:0;padding:.7rem 1.2rem}
.hb{background:none;border:1.5px solid var(--line);color:var(--muted);padding:.45rem .8rem}
.hint{display:none;padding:.7rem .8rem;border-radius:.55rem;background:var(--bg);font-style:italic}
.hint.on{display:block}
.err{color:var(--err);font-family:system-ui,sans-serif;font-size:.9rem}
label{display:flex;gap:.45rem;align-items:center;font-family:system-ui,sans-serif;font-size:.85rem;color:var(--muted)}
label input{width:auto}
</style></head><body>
<form method="post" action="/login" autocomplete="on">
  <h1>Библия с пометками</h1>
  <p>Введите ваш код. Устройство запомнится на год.</p>
  <input type="hidden" name="next" value="${esc(next)}">
  <input name="code" type="password" autocomplete="current-password" placeholder="Код" ${blocked ? "disabled" : "autofocus"} required>
  <label><input type="checkbox" onclick="this.form.code.type=this.checked?'text':'password'"> показать код</label>
  ${error ? `<div class="err">${esc(error)}</div>` : ""}
  <div class="row">
    ${hint ? `<button type="button" class="hb" onclick="document.getElementById('h').classList.toggle('on')">Подсказка</button>` : "<span></span>"}
    <button class="go" type="submit" ${blocked ? "disabled" : ""}>Войти</button>
  </div>
  ${hint ? `<div class="hint" id="h">${hint}</div>` : ""}
</form><script>if(location.hash){const n=document.querySelector('[name=next]');if(n&&!n.value.includes('#'))n.value+=location.hash;}<\/script></body></html>`,
    { status: error ? 401 : 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

async function login(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "?";
  const now = Math.floor(Date.now() / 1000);
  const f = await request.formData().catch(() => null);
  const next = (f && f.get("next") || "/").toString();
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const row = await env.DB.prepare("SELECT n, first FROM login_fail WHERE ip = ?").bind(ip).first();
  if (row && row.n >= MAX_FAIL && now - row.first < PAUSE)
    return loginPage(env, { error: `Слишком много попыток. Подождите ${Math.ceil((PAUSE - (now - row.first)) / 60)} мин.`, next: safeNext, blocked: 1 });
  const code = (f && f.get("code") || "").toString().trim();
  const ok = env.LOGIN_CODE && same(await hmac("cmp", code), await hmac("cmp", env.LOGIN_CODE.trim()));
  if (!ok) {
    if (!row || now - row.first >= PAUSE) await env.DB.prepare("INSERT OR REPLACE INTO login_fail (ip, n, first) VALUES (?, 1, ?)").bind(ip, now).run();
    else await env.DB.prepare("UPDATE login_fail SET n = n + 1 WHERE ip = ?").bind(ip).run();
    const left = MAX_FAIL - ((row && now - row.first < PAUSE ? row.n : 0) + 1);
    return loginPage(env, { error: left > 0 ? `Код не подошёл. Осталось попыток: ${left}.` : "Код не подошёл. Вход приостановлен на 15 минут.", next: safeNext });
  }
  await env.DB.prepare("DELETE FROM login_fail WHERE ip = ?").bind(ip).run();
  const exp = now + YEAR;
  const val = exp + "." + await hmac(env.LOGIN_CODE, "bm:" + exp);
  return new Response(null, { status: 303, headers: {
    location: safeNext,
    "set-cookie": `bm_auth=${val}; Max-Age=${YEAR}; Path=/; HttpOnly; Secure; SameSite=Lax`,
    "cache-control": "no-store" } });
}

// Синхронизация: клиент присылает свои изменения и номер последней известной ему версии (since),
// сервер сохраняет то, что новее (по времени изменения u), и возвращает всё, что изменилось после since.
async function sync(request, env) {
  const b = await request.json().catch(() => null);
  if (!b) return J({ error: "bad json" }, 400);
  const since = Number.isFinite(b.since) ? b.since : 0;
  const changes = Array.isArray(b.changes) ? b.changes.slice(0, 3000) : [];
  const stmts = [];
  for (const c of changes) {
    if (!c || typeof c.id !== "string" || c.id.length > 64 || !Number.isFinite(c.u)) continue;
    const d = c.d === null ? null : String(c.d);
    if (d !== null && d.length > 200000) continue;
    stmts.push(env.DB.prepare("UPDATE meta SET v = v + 1 WHERE k = 'seq'"));
    stmts.push(env.DB.prepare(
      "INSERT INTO ann (id, u, seq, data, deleted) VALUES (?1, ?2, (SELECT v FROM meta WHERE k = 'seq'), ?3, ?4) " +
      "ON CONFLICT(id) DO UPDATE SET u = excluded.u, seq = excluded.seq, data = excluded.data, deleted = excluded.deleted WHERE excluded.u >= ann.u")
      .bind(c.id, Math.floor(c.u), d, d === null ? 1 : 0));
  }
  for (let i = 0; i < stmts.length; i += 400) await env.DB.batch(stmts.slice(i, i + 400));
  const LIMIT = 2000;
  const { results } = await env.DB.prepare("SELECT id, u, seq, data, deleted FROM ann WHERE seq > ?1 ORDER BY seq LIMIT ?2").bind(since, LIMIT).all();
  const seq = results.length ? results[results.length - 1].seq : since;
  return J({ seq, more: results.length === LIMIT, rows: results.map(r => ({ id: r.id, u: r.u, d: r.data, x: r.deleted })) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (PUBLIC.has(url.pathname)) return env.ASSETS.fetch(request);
    if (url.pathname === "/login") {
      if (!env.LOGIN_CODE) return new Response("Код входа ещё не задан (секрет LOGIN_CODE в настройках Worker).", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
      if (request.method === "POST") return login(request, env);
      return loginPage(env, { next: url.searchParams.get("next") || "/" });
    }
    if (url.pathname === "/logout") return new Response(null, { status: 303, headers: {
      location: "/login", "set-cookie": "bm_auth=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax" } });
    if (!(await authed(request, env))) {
      if (url.pathname.startsWith("/api/")) return J({ error: "нет входа" }, 401);
      return new Response(null, { status: 303, headers: { location: "/login?next=" + encodeURIComponent(url.pathname + url.search), "cache-control": "no-store" } });
    }
    if (url.pathname === "/api/ping") return J({ bm: 1, ok: true });
    if (url.pathname === "/api/sync" && request.method === "POST") return sync(request, env);
    if (url.pathname === "/api/sermons") {
      // Указатель проповедей из архива (база sermons-db, только чтение)
      if (!env.SERMONS) return J({ list: [] });
      const r = await env.SERMONS.prepare("SELECT data FROM rec WHERE id = 'idx' AND deleted = 0").first();
      return new Response((r && r.data) || '{"list":[]}', { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    if (url.pathname.startsWith("/api/")) return J({ error: "не найдено" }, 404);
    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers);
    h.set("cache-control", url.pathname.startsWith("/data/") ? "private, max-age=86400" : "private, no-cache");
    return new Response(res.body, { status: res.status, headers: h });
  }
};
