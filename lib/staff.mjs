import {
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { AuthClient } from "@supabase/auth-js";
import { query } from "./store.mjs";

const secure = process.env.NODE_ENV === "production" || !!process.env.VERCEL;
const cookieName = secure ? "__Host-amara" : "amara-local";
const digest = (str) => createHash("sha256").update(str).digest("hex");
// Only the short-lived HttpOnly cookie holds the key to an unfinished MFA exchange.
function seal(token, data) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(token, "hex"), iv);
  const body = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
  ]);
  return JSON.stringify({
    iv: iv.toString("base64"),
    body: body.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  });
}
function unseal(token, { iv, body, tag }) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(token, "hex"),
    Buffer.from(iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(body, "base64")),
      decipher.final(),
    ]).toString("utf8"),
  );
}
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
  return (
    !!origin &&
    origin === new URL(req.url).origin &&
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
export async function authenticate(req, { action, email, password, code }) {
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
  const login = action === "login";
  const account = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (
    login &&
    (!account ||
      account.length > 254 ||
      typeof password !== "string" ||
      !password ||
      password.length > 512)
  )
    return deny();
  if (
    !login &&
    (!getToken(req) || typeof code !== "string" || !/^\d{6}$/.test(code))
  )
    return deny("Enter a six-digit code.");
  const key = login ? "email:" + digest(account) : "factor:" + old;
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
  if (login) {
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
        await query("select user_id from amara.staff where user_id=$1", [
          user.id,
        ])
      ).length
    ) {
      await log("login_denied");
      return deny();
    }
    const listed = await auth.mfa.listFactors();
    if (listed.error)
      return deny(
        "Unable to check your authenticator. Please sign in again.",
        503,
      );
    const factors = listed.data.all;
    let factor = factors.find(
      (f) => f.factor_type === "totp" && f.status === "verified",
    );
    let qr;
    if (!factor) {
      if (factors.some((f) => f.status === "verified"))
        return deny(
          "Contact the hotel administrator about your authenticator.",
        );
      for (const item of factors.filter(
        (f) => f.factor_type === "totp" && f.status === "unverified",
      ))
        await auth.mfa.unenroll({ factorId: item.id });
      const result = await auth.mfa.enroll({
        factorType: "totp",
        issuer: "Amara Resort",
      });
      if (result.error)
        return deny("Authenticator setup failed. Please sign in again.", 503);
      factor = result.data;
      const svg = factor.totp.qr_code;
      qr =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(svg.slice(svg.indexOf(",") + 1));
    }
    const pending = {
      factorId: factor.id,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      bucket: key,
    };
    await query("delete from amara.staff_sessions where digest=$1", [old]);
    await query(
      `insert into amara.staff_sessions(digest,user_id,expires_at,pending) values($1,$2,now()+interval '5 minutes',$3::text::jsonb)`,
      [digest(token), user.id, seal(token, pending)],
    );
    await log("password_verified", user.id);
    return cookie(reply({ qr: qr || null }), token, 300);
  }
  const [session] = await query(
    "select pending,user_id from amara.staff_sessions where digest=$1 and pending is not null and expires_at>now()",
    [old],
  );
  if (!session) return deny("Sign in again to get a new challenge.");
  const { user_id } = session;
  const pending = unseal(getToken(req), session.pending);
  const restored = await auth.setSession({
    access_token: pending.access_token,
    refresh_token: pending.refresh_token,
  });
  if (restored.error || restored.data.user?.id !== user_id)
    return deny("Please sign in again.");
  const result = await auth.mfa.challengeAndVerify({
    factorId: pending.factorId,
    code,
  });
  if (result.error || !result.data?.access_token) {
    await log("code_denied", user_id);
    return deny("Code not accepted. Try a fresh code.");
  }
  const [updated] = await query(
    `update amara.staff_sessions set digest=$2,pending=null,created_at=now(),expires_at=now()+interval '15 minutes'
 where digest=$1 and pending is not null and expires_at>now() returning user_id`,
    [old, digest(token)],
  );
  if (!updated) return deny("Sign in again.");
  await query("delete from amara.login_limits where bucket in ($1,$2)", [
    key,
    pending.bucket,
  ]);
  await log("signed_in", user_id);
  await auth.signOut({ scope: "local" }).catch(() => {});
  return cookie(reply(true), token, 28800);
}
