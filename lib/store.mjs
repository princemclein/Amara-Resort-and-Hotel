import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { PGlite } from "@electric-sql/pglite";

async function connect() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const sql = postgres(url, { prepare: false, max: 4, ssl: "require" });
    return (query, args = []) => sql.unsafe(query, args);
  }
  if (process.env.VERCEL) throw Error("Set DATABASE_URL for deployment");
  const db = new PGlite("./.hotel");
  await db.exec(await readFile("schema.sql", "utf8"));
  await db.exec(await readFile("staff.sql", "utf8"));
  return async (query, args) => (await db.query(query, args)).rows;
}
// The dev server keeps the connection alive across module reloads.
let devMigration;
export async function query(...args) {
  const run = await (globalThis.amaraDB ??= connect());
  if (process.env.NODE_ENV === "development" && !process.env.DATABASE_URL) {
    await (devMigration ??= run(
      "alter table amara.stays add column if not exists confirmed boolean not null default true, add column if not exists checked_in boolean not null default false",
    ));
  }
  return run(...args);
}
export const fields =
  "ref,room,arrival::text,departure::text,guests,guest,email,rate,maintenance,cancelled,confirmed,checked_in";
export const insert = `insert into amara.stays(ref,room,arrival,departure,guests,guest,email,rate,maintenance,confirmed)
 select $1,id,$3,$4,$5,$6,$7,rate,$8,$8 from amara.rooms where id=$2 and capacity >= $5 and rate=$9 returning ${fields}`;
