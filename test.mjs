import assert from "node:assert/strict";
import { today, add } from "./lib/date.mjs";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { POST } from "./app/api/route.js";
const db = new PGlite();
await db.exec(await readFile("schema.sql", "utf8"));
delete process.env.DATABASE_URL;
globalThis.amaraPools = new Map([
  ["local", async (q, args) => (await db.query(q, args)).rows],
]);
await db.exec(await readFile("staff.sql", "utf8"));
const staff = crypto.randomUUID();
const cookie = "amara-local=" + crypto.randomUUID();
await db.query("insert into amara.staff values ($1)", [staff]);
const { createHash } = await import("node:crypto");
await db.query(
  "insert into amara.staff_sessions(digest,user_id,expires_at) values($1,$2,now()+interval '15 minutes')",
  [createHash("sha256").update(cookie.split("=")[1]).digest("hex"), staff],
);
const authorized = true;
const data = {
  a: add(today(), 3),
  b: add(today(), 5),
  count: 2,
  room: 1,
  rate: 6800,
  name: "Test Guest",
  email: "guest@example.com",
};
const call = (action, body = {}) =>
  POST(
    new Request("http://localhost/api", {
      method: "POST",
      headers: {
        origin: "http://localhost",
        "content-type": "application/json",
        cookie: body.authorized ? cookie : "",
      },
      body: JSON.stringify({
        ...data,
        ...body,
        action: action === "cancel" && body.authorized ? "staffCancel" : action,
      }),
    }),
  );
try {
  const result = await Promise.all([call("book"), call("book")]);
  assert.deepEqual(result.map((r) => r.status).sort(), [200, 409]);
  const { ref } = await result.find((r) => r.ok).json();
  assert.equal((await (await call("rooms")).json())[0].available, false);
  assert.equal(
    (await call("book", { a: data.b, b: add(today(), 7) })).status,
    200,
  );
  assert.equal((await call("dashboard")).status, 403);
  const lookup = async () => (await call("find", { ref })).json();
  assert.equal((await lookup()).confirmed, false);
  assert.equal((await call("confirm", { ref })).status, 403);
  assert.equal((await call("confirm", { ref, authorized })).status, 200);
  assert.equal((await lookup()).confirmed, true);
  assert.equal((await call("confirm", { ref, authorized })).status, 409);
  assert.equal(
    (await call("find", { ref }).then((r) => r.json())).guest,
    data.name,
  );
  assert.equal((await call("checkin", { ref, authorized })).status, 409);
  assert.equal((await call("cancel", { ref })).status, 409);
  assert.equal((await lookup()).cancelled, false);
  assert.equal(
    (await call("cancel", { ref, authorized }).then((r) => r.json())).cancelled,
    true,
  );
  assert.equal((await call("cancel", { ref, authorized })).status, 409);
  assert.equal((await call("block", { authorized })).status, 200);
  assert.equal((await call("book")).status, 409);
  assert.equal(
    (await call("book", { room: 2, rate: 9200, count: 3 })).status,
    409,
  );
  assert.equal(
    (await call("price", { authorized, room: 2, rate: 9500 })).status,
    200,
  );
  assert.equal(
    (await call("dashboard", { authorized }).then((r) => r.json())).length,
    3,
  );
  const sameDay = async () =>
    (await call("book", { a: today(), b: add(today(), 1) })).json();
  for (const actor of [{}, { authorized }]) {
    const { ref } = await sameDay();
    assert.equal(
      (await call("cancel", { ref, email: "other@example.com" })).status,
      409,
    );
    assert.equal((await call("cancel", { ref, ...actor })).status, 200);
    assert.equal((await call("confirm", { ref, authorized })).status, 409);
  }
  const current = { ref: (await sameDay()).ref, authorized };
  assert.equal((await call("checkin", current)).status, 409);
  assert.equal((await call("confirm", current)).status, 200);
  assert.equal((await call("checkin", { ref: current.ref })).status, 403);
  assert.equal((await call("checkin", current)).status, 200);
  assert.equal((await call("cancel", current)).status, 409);
  assert.equal((await call("cancel", { ref: current.ref })).status, 409);
  assert.equal(
    (await (await call("find", { ref: current.ref })).json()).checked_in,
    true,
  );
  console.log("Booking checks passed");
} finally {
  await db.close();
}
