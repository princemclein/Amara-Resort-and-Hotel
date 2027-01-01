import { createHash, randomBytes } from "node:crypto";
import { AuthClient } from "@supabase/auth-js";
import { query } from "./store.mjs";

const secure = process.env.NODE_ENV === "production" || !!process.env.VERCEL;
const cookieName = secure ? "__Host-amara" : "amara-local";
const digest = (str) => createHash("sha256").update(str).digest("hex");
const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const deny = (
  error = "Sign-in unsuccessful. Check your credentials.",
  status = 401,
) => reply({ error }, status);
const getToken = (req) =>
  req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((s) => s.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
function cookie(res, token, seconds) {
  res.headers.set(
    "Set-Cookie",
    cookieName +
      "=" +
      token +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      seconds +
      (secure ? "; Secure" : ""),
  );
  return res;
}
export function sameOrigin(req) {
  const origin = req.headers.get("origin");
  const local =
    !secure &&
    /^127\.0\.0\.1:\d+$/.test(req.headers.get("host")) &&
    origin === "http://" + req.headers.get("host");
  return (
    !!origin &&
    (local || origin === new URL(req.url).origin) &&
    req.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}
export async function staffSession(req) {
  const token = getToken(req);
  if (!token || !sameOrigin(req)) return false;
  const [row] = await query(
    `update amara.staff_sessions set expires_at=least(created_at+interval '8 hours',now()+interval '15 minutes')
 where digest=$1 and pending is null and expires_at>now() returning user_id`,
    [digest(token)],
  );
  return !!row;
}
async function limit(bucket, max) {
  const [row] = await query(
    `insert into amara.login_limits as l values($1,1,now()+interval '15 minutes')
 on conflict(bucket) do update set
 attempts=case when l.reset_at<=now() then 1 else l.attempts+1 end,
 reset_at=case when l.reset_at<=now() then now()+interval '15 minutes' else l.reset_at end
 where l.reset_at<=now() or l.attempts <= $2 returning attempts`,
    [bucket, max],
  );
  return row?.attempts;
}
function client() {
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!key || !process.env.DATABASE_URL) return null;
  const ref = new URL(process.env.DATABASE_URL).username.split(".")[1];
  if (!/^[a-z0-9]{20}$/.test(ref)) return null;
  return new AuthClient({
    url: "https://" + ref + ".supabase.co/auth/v1",
    headers: { apikey: key },
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  });
}
export async function authenticate(req, { action, email, password }) {
  if (!sameOrigin(req)) return deny("Invalid request origin.", 403);
  const old = digest(getToken(req) || "");
  const ip = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for") ||
      req.headers.get("x-forwarded-for")
    : "local";
  const source = digest(ip || "unknown");
  const log = (event, id = null) =>
    query(
      "insert into amara.login_events(event,source_hash,user_id) values($1,$2,$3)",
      [event, source, id],
    );
  if (action === "logout") {
    await query("delete from amara.staff_sessions where digest=$1", [old]);
    return cookie(reply(true), "", 0);
  }
  const auth = client();
  if (!auth) return deny("Staff sign-in is not configured.", 503);

  const account = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (
    !account ||
    account.length > 254 ||
    typeof password !== "string" ||
    !password ||
    password.length > 512
  )
    return deny();
  const key = "email:" + digest(account);
  const limited = () =>
    deny("Too many attempts. Try again in 15 minutes.", 429);
  const hits = await limit("source:" + source, 20);
  if (!hits || hits > 20) {
    if (hits) await log("source_blocked");
    return limited();
  }
  await query("delete from amara.login_limits where reset_at<=now()");
  await query("delete from amara.staff_sessions where expires_at<=now()");
  const attempts = await limit(key, 5);
  if (!attempts || attempts > 5) {
    if (attempts) await log("attempts_blocked");
    return limited();
  }
  const token = randomBytes(32).toString("hex");

  const { data, error } = await auth.signInWithPassword({
    email: account,
    password,
  });
  const user = data?.user;
  if (
    error ||
    !user?.email_confirmed_at ||
    !data.session ||
    !(
      await query("select user_id from amara.staff where user_id=$1", [user.id])
    ).length
  ) {
    await log("login_denied");
    return deny();
  }
  await query("delete from amara.staff_sessions where digest=$1", [old]);
  await query(
    "insert into amara.staff_sessions(digest,user_id,expires_at) values($1,$2,now()+interval '15 minutes')",
    [digest(token), user.id],
  );
  await query("delete from amara.login_limits where bucket=$1", [key]);
  await log("signed_in", user.id);
  await auth.signOut({ scope: "local" }).catch(() => {});
  return cookie(reply(true), token, 28800);
}
