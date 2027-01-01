import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { POST } from "./app/api/route.js";
const db = new PGlite();
await db.exec(await readFile("schema.sql", "utf8"));
await db.exec(await readFile("staff.sql", "utf8"));
globalThis.amaraDB = async (q, args) => (await db.query(q, args)).rows;
const user = {
  id: crypto.randomUUID(),
  email_confirmed_at: new Date().toISOString(),
  factors: [],
};
process.env.SUPABASE_PUBLISHABLE_KEY = "fake";
process.env.DATABASE_URL =
  "postgres://postgres.abcdefghijklmnopqrst:example@localhost/postgres";
const origin = "https://example.com";
let cookie = "";
const call = (action, data = {}, source = origin) =>
  POST(
    new Request(origin + "/api", {
      method: "POST",
      headers: { origin: source, "Content-Type": "application/json", cookie },
      body: JSON.stringify({ action, ...data }),
    }),
  );
function accept(r) {
  const h = r.headers.get("set-cookie");
  assert.match(h, /HttpOnly; SameSite=Strict/);
  if (process.env.NODE_ENV === "production") assert.match(h, /; Secure/);
  cookie = h.split(";")[0];
}
const jwtPart = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
const session = {
  access_token: [
    jwtPart({ alg: "HS256" }),
    jwtPart({ exp: Math.floor(Date.now() / 1000) + 3600, sub: user.id }),
    "YWJj",
  ].join("."),
  refresh_token: "fixture",
  expires_in: 3600,
  user,
};
const credentials = { email: "test@example.com", password: "example" };
const bad = () =>
  Response.json({ message: "Invalid credentials" }, { status: 400 });
globalThis.fetch = async (url, opts) => {
  const path = new URL(url).pathname.split("/").pop();
  const data = JSON.parse(opts.body || "{}");
  if (path === "token")
    return data.password === credentials.password
      ? Response.json(session)
      : bad();
  if (path === "user") return Response.json(user);
  if (path === "factors")
    return Response.json({
      id: "factor",
      type: "totp",
      totp: { qr_code: "<svg/>" },
    });
  if (path === "challenge") return Response.json({ id: "challenge" });
  if (path === "verify")
    return data.code === "123456" ? Response.json(session) : bad();
  if (path === "logout") return new Response(null, { status: 204 });
  throw Error(path);
};
async function signIn() {
  const r = await call("login", credentials);
  assert.equal(r.status, 200);
  accept(r);
  const pending = cookie;
  assert.equal((await call("dashboard")).status, 403);
  assert.equal((await call("verify", { code: "123455" })).status, 401);
  const ok = await call("verify", { code: "123456" });
  assert.equal(ok.status, 200);
  accept(ok);
  assert.notEqual(cookie, pending);
  assert.equal((await call("dashboard")).status, 200);
  assert.equal(
    (await call("dashboard", {}, "https://other.example")).status,
    403,
  );
}
try {
  process.env.ADMIN_PASSWORD = "legacy";
  assert.equal((await call("dashboard", { password: "legacy" })).status, 403);
  assert.equal((await call("login", credentials)).status, 401);
  await db.query("insert into amara.staff values ($1)", [user.id]);
  await signIn();
  const saved = cookie;
  assert.equal((await call("logout")).status, 200);
  cookie = saved;
  assert.equal((await call("dashboard")).status, 403);
  user.factors = [{ id: "factor", factor_type: "totp", status: "verified" }];
  await signIn();
  await db.exec(
    "update amara.staff_sessions set expires_at=now()-interval '1 second'",
  );
  assert.equal((await call("dashboard")).status, 403);
  for (let i = 0; i < 5; i++)
    assert.equal(
      (await call("login", { ...credentials, password: "bad" })).status,
      401,
    );
  assert.equal((await call("login", credentials)).status, 429);
  assert.equal(
    (
      await db.query(
        "select * from amara.login_events where event='attempts_blocked'",
      )
    ).rows.length,
    1,
  );
  console.log("Staff authentication checks passed with mocked Supabase Auth");
} finally {
  await db.close();
}
