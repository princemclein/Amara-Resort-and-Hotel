import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import postgres from "postgres";
import { PGlite } from "@electric-sql/pglite";

async function connect(url) {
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
export async function query(...args) {
  // A Next.js environment reload can switch from the local demo to Supabase.
  const url = process.env.DATABASE_URL;
  const key = url ? createHash("sha256").update(url).digest("hex") : "local";
  const pools = (globalThis.amaraPools ??= new Map());
  if (!pools.has(key))
    pools.set(
      key,
      connect(url).catch((error) => {
        pools.delete(key);
        throw error;
      }),
    );
  const run = await pools.get(key);
  return run(...args);
}
export const fields =
  "ref,room,arrival::text,departure::text,guests,guest,email,rate,maintenance,cancelled,confirmed,checked_in";
export const insert = `insert into amara.stays(ref,room,arrival,departure,guests,guest,email,rate,maintenance,confirmed)
 select $1,id,$3,$4,$5,$6,$7,rate,$8,$8 from amara.rooms where id=$2 and capacity >= $5 and rate=$9 returning ${fields}`;
