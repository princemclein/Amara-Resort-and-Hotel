import { query, fields, insert } from "../../lib/store.mjs";
import { authenticate, staffSession } from "../../lib/staff.mjs";
import { today, nights, add } from "../../lib/date.mjs";
const json = Response.json.bind(Response);
const fail = (error, status = 400) => json({ error }, { status });
export async function POST(req) {
  try {
    const body = await req.json();
    const { action, room, a, b, count, name, email, ref, rate } = body;
    if (["login", "verify", "logout"].includes(action))
      return await authenticate(req, body);
    const admin = [
      "dashboard",
      "price",
      "block",
      "confirm",
      "checkin",
      "staffCancel",
    ].includes(action);
    if (admin && !(await staffSession(req)))
      return fail("Staff access required.", 403);
    if (action === "checkin") {
      const [updated] = await query(
        `update amara.stays set checked_in=true
         where ref=$1 and confirmed and not cancelled and not maintenance
         and not checked_in and arrival <= $2 and departure > $2 returning ref`,
        [ref, today()],
      );
      return updated
        ? json(updated)
        : fail("This booking cannot be checked in. Refresh the list.", 409);
    }
    if (action === "confirm") {
      const [updated] = await query(
        `update amara.stays set confirmed=true
         where ref=$1 and not confirmed and not cancelled and not maintenance
         and departure > $2 returning ref`,
        [ref, today()],
      );
      return updated
        ? json(updated)
        : fail("This request is no longer pending. Refresh the list.", 409);
    }
    if (action === "dashboard")
      return json(
        await query("select " + fields + " from amara.stays order by arrival"),
      );
    if (action === "price") {
      if (!Number.isInteger(rate) || rate < 1 || rate > 1000000)
        return fail("Enter a nightly rate from 1 to 1,000,000.");
      await query("update amara.rooms set rate=$1 where id=$2", [rate, room]);
      return json(true);
    }
    if (["find", "cancel", "staffCancel"].includes(action)) {
      if (!/^[a-f0-9-]{36}$/i.test(ref))
        return fail("Check your booking reference.");
      const match =
        " where ref=$1 and ($3 or (not maintenance and lower(email)=lower($2)))";
      const sql =
        action === "find"
          ? "select " + fields + " from amara.stays" + match
          : "update amara.stays set cancelled=true" +
            match +
            " and not cancelled and not checked_in and departure > $4 and ($3 or not confirmed) returning " +
            fields;
      const args = [ref, email || "", admin];
      if (action !== "find") args.push(today());
      const [stay] = await query(sql, args);
      if (stay) return json(stay);
      return action !== "find"
        ? fail(
            "Unable to cancel. Check the latest booking status or contact the hotel.",
            409,
          )
        : fail("No matching reservation. Check your reference and email.", 404);
    }
    if (
      ![a, b].every(
        (x) =>
          typeof x === "string" &&
          /^\d{4}-\d\d-\d\d$/.test(x) &&
          Number.isFinite(Date.parse(x)) &&
          add(x, 0) === x,
      ) ||
      a < today() ||
      b <= a ||
      nights(a, b) > 365
    )
      return fail("Choose future dates for a stay of 1–365 nights.");
    if (action === "rooms")
      return json(
        await query(
          `select *,not exists(select 1 from amara.stays where room=id and not cancelled and daterange(arrival,departure) && daterange($1,$2)) as available from amara.rooms order by id`,
          [a, b],
        ),
      );
    const block = action === "block";
    if (
      !block &&
      (action !== "book" ||
        !Number.isInteger(count) ||
        count < 1 ||
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 100 ||
        typeof email !== "string" ||
        email.length > 254 ||
        !/^\S+@\S+\.\S+$/.test(email))
    )
      return fail("Check your name, email and guest count.");
    const [stay] = await query(insert, [
      crypto.randomUUID(),
      room,
      a,
      b,
      block ? 0 : count,
      block ? "Maintenance" : name.trim(),
      block ? "" : email.trim(),
      block,
      rate,
    ]);
    return stay
      ? json(stay)
      : fail("Room details changed. Please check availability again.", 409);
  } catch (e) {
    if (e.code === "23P01")
      return fail(
        "These dates are already reserved. Please choose another stay.",
        409,
      );
    console.error(e.code);
    return fail(
      "Unable to process this request. Please check your details and try again.",
      500,
    );
  }
}
