"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  CalendarDays,
  UsersRound,
  Menu,
  X,
  MoveRight,
} from "lucide-react";
import { today, add, nights } from "../lib/date.mjs";

const money = (n) => "₱" + n.toLocaleString("en-US");
const format = (x) =>
  new Date(x + "T00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const slides = [
  [1, "Palm-lined infinity pool overlooking blue water"],
  [15, "Limestone cliffs and turquoise water in Palawan"],
  [3, "Poolside cabanas at dusk"],
];
const details = {
  1: [
    6,
    "One king bed",
    "Wake up to garden views and step straight out onto your private terrace.",
  ],
  2: [
    7,
    "One king bed",
    "An airy retreat for two with a private balcony facing the bay.",
  ],
  3: [
    10,
    "Two queen beds",
    "Room for four with a sitting area and space to unwind after a day on the water.",
  ],
};
const explore = [
  [
    15,
    "Island hopping",
    "Explore sheltered lagoons with a local guide. Boats leave at 8 am.",
  ],
  [
    14,
    "Coastal dining",
    "Fresh seafood and Filipino favourites served on the terrace from 6 pm.",
  ],
  [
    3,
    "Poolside",
    "Swim at sunset or settle into a shaded cabana. Open from 7 am to 9 pm.",
  ],
];
const nav = [
  ["Rooms & Suites", "rooms"],
  ["Experiences", "experiences"],
  ["Gallery", "gallery"],
  ["Contact", "contact"],
];
function Logo() {
  return (
    <a href="#" className="logo">
      <svg
        viewBox="0 0 80 43"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        {Array.from({ length: 17 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + (i - 8) * 10 + " 40 32)"}
            d={"M40 16 V" + (i % 2 ? 6 : 1)}
          />
        ))}
        <path d="M27 32a13 13 0 0126 0M5 32H75M18 37H62M30 42H50" />
      </svg>
      AMARA<small>RESORT & HOTEL</small>
    </a>
  );
}
async function api(action, data) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  const value = await res.json();
  if (!res.ok) throw Object.assign(Error(value.error), { status: res.status });
  if (!value)
    throw Error("No matching reservation. Check your reference and email.");
  return value;
}
function DateField({ label, value, min, change }) {
  return (
    <label className="date">
      <CalendarDays />
      <span>
        <small>{label}</small>
        {value && format(value)}
      </span>
      <ChevronDown size={16} />
      <input
        aria-label={label}
        type="date"
        min={min}
        required
        value={value}
        onClick={(e) => e.target.showPicker?.()}
        onChange={(e) => e.target.value && change(e.target.value)}
      />
    </label>
  );
}
export default function Home() {
  const [a, A] = useState(""),
    [b, B] = useState(""),
    [count, C] = useState(2),
    [rooms, R] = useState([]),
    [slide, S] = useState(0),
    [panel, P] = useState(""),
    [menu, M] = useState(false),
    [room, U] = useState(null),
    [stay, T] = useState(null),
    [error, E] = useState(""),
    [busy, W] = useState(false),
    [challenge, setChallenge] = useState(null),
    [rows, D] = useState(null),
    [photo, F] = useState(1),
    [version, V] = useState(0),
    [warning, H] = useState("");
  const dialog = useRef(null);
  const generation = useRef(0);
  useEffect(() => {
    if (!rows && !challenge) return;
    const end = Date.now() + (rows ? 15 : 5) * 60000;
    const expire = () => {
      if (Date.now() < end) return;
      generation.current++;
      D(null);
      setChallenge(null);
      W(false);
      E("Your session expired. Please sign in again.");
      api("logout").catch(() => {});
    };
    const timer = setTimeout(expire, end - Date.now() + 50);
    document.addEventListener("visibilitychange", expire);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [rows, challenge]);
  const dates = { a, b, count },
    duration = nights(a, b);
  useEffect(() => {
    A(today());
    B(add(today(), 1));
  }, []);
  useEffect(() => {
    if (!a || !b) return;
    let live = true;
    R([]);
    H("");
    function load() {
      api("rooms", { a, b })
        .then((data) => {
          if (live) {
            R(data);
            H("");
          }
        })
        .catch((e) => {
          if (live) {
            H(e.message);
            R([]);
          }
        });
    }
    load();
    const id = setInterval(load, 20000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [a, b, version]);
  function open(p) {
    E("");
    P(p);
    M(false);
    if (!dialog.current.open) dialog.current.showModal();
    dialog.current.scrollTop = 0;
  }
  function close() {
    generation.current++;
    if (panel === "admin") api("logout").catch(() => {});
    dialog.current.close();
    P("");
    E("");
    setChallenge(null);
    W(false);
    D(null);
    T(null);
  }
  function search() {
    M(false);
    document.getElementById("rooms").scrollIntoView();
  }
  async function run(action, data = {}) {
    const request = generation.current;
    W(true);
    E("");
    try {
      const value = await api(action, data);
      if (request !== generation.current) return;
      if (action === "login") {
        setChallenge(value);
        return;
      }
      if (["book", "find", "cancel"].includes(action) && !rows) {
        T(value);
        open("stay");
      } else {
        const list = action === "dashboard" ? value : await api("dashboard");
        if (request === generation.current) {
          D(list);
          setChallenge(null);
        }
      }
    } catch (e) {
      if (request !== generation.current) return;
      if (e.status === 403 || e.status === 429) {
        D(null);
        setChallenge(null);
      }
      E(e.message);
    } finally {
      if (request === generation.current) {
        W(false);
        if (!["login", "verify", "dashboard"].includes(action)) V((n) => n + 1);
      }
    }
  }
  const form = (fn) => (e) => {
    e.preventDefault();
    fn(Object.fromEntries(new FormData(e.currentTarget)));
  };
  const active = rows?.filter((s) => !s.cancelled) || [];
  const pending = active.filter(
    (s) => !s.confirmed && !s.maintenance && s.departure > today(),
  );
  const confirmed = active.filter((s) => s.confirmed && !s.maintenance);
  const occupied = confirmed.filter(
    (s) => s.checked_in && today() < s.departure,
  );
  const pictures = [1, 6, 15, 7, 14, 3];
  return (
    <main>
      <section className="hero">
        <img
          className="back"
          key={slide}
          src={"/" + slides[slide][0] + ".jpg"}
          alt={slides[slide][1]}
          fetchPriority="high"
        />
        <header>
          <Logo />
          <nav className={menu ? "show" : ""}>
            {nav.map(([title, id]) => (
              <a key={id} onClick={() => M(false)} href={"#" + id}>
                {title}
              </a>
            ))}
            <button onClick={() => open("find")}>My booking</button>
          </nav>
          <button className="outline" onClick={search}>
            Book a stay <ArrowRight size={17} />
          </button>
          <button
            className="hamb"
            aria-label="Menu"
            aria-expanded={menu}
            onClick={() => M(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </header>
        <div className="intro">
          <small>El Nido, Palawan</small>
          <h1>
            A slower side of <i>Palawan</i>
          </h1>
          <p>A beachfront retreat between the palms and the sea.</p>
        </div>
        <div className="controls">
          <span>0{slide + 1}</span>
          <b>
            <em style={{ width: ((slide + 1) * 100) / 3 + "%" }} />
          </b>
          03
          <div />
          <button
            aria-label="Previous photo"
            onClick={() => S((slide + 2) % 3)}
          >
            <ArrowLeft />
          </button>
          <button aria-label="Next photo" onClick={() => S((slide + 1) % 3)}>
            <ArrowRight />
          </button>
        </div>
      </section>
      <form id="search" className="search" onSubmit={form(search)}>
        <DateField
          label="Check-in"
          min={today()}
          value={a}
          change={(x) => {
            A(x);
            if (b <= x) B(add(x, 1));
          }}
        />
        <DateField
          label="Check-out"
          min={a && add(a, 1)}
          value={b}
          change={B}
        />
        <label className="date">
          <UsersRound />
          <span>
            <small>Guests</small>
            {count} Guest{count !== 1 ? "s" : ""}
          </span>
          <ChevronDown size={16} />
          <select
            aria-label="Guests"
            value={count}
            onChange={(e) => C(+e.target.value)}
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} guest{n > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">
          Check availability <ArrowRight size={19} />
        </button>
      </form>
      <section className="wrap" id="rooms">
        <small>Accommodation</small>
        <h2>Rooms & Suites</h2>
        {a && (
          <p>
            {format(a)} – {format(b)} · {duration} night
            {duration !== 1 ? "s" : ""} · {count} guest{count !== 1 ? "s" : ""}
            　<a href="#search">Change dates</a>
          </p>
        )}
        <p role="status">
          {warning || (!rooms.length ? "Checking availability…" : "")}
        </p>
        <div className="grid">
          {rooms.map((r) => {
            const ok = r.available && count <= r.capacity;
            return (
              <article key={r.id}>
                <div className="frame">
                  <img src={"/" + details[r.id][0] + ".jpg"} alt={r.title} />
                  <span className={ok ? "yes" : ""}>
                    {!r.available
                      ? "Unavailable"
                      : ok
                        ? "Available"
                        : "Max " + r.capacity + " guests"}
                  </span>
                </div>
                <h3>{r.title}</h3>
                <p>
                  {details[r.id][1]} · Sleeps {r.capacity}
                </p>
                <strong>{money(r.rate)}</strong> / night
                <button
                  className="link"
                  onClick={() => {
                    U(r);
                    open("room");
                  }}
                >
                  View room <MoveRight />
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <section id="experiences" className="wrap">
        <small>Life at Amara</small>
        <h2>Experiences</h2>
        <div className="grid">
          {explore.map(([id, title, desc]) => (
            <article key={id}>
              <img loading="lazy" src={"/" + id + ".jpg"} alt={title} />
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap" id="gallery">
        <h2>Gallery</h2>
        <div className="grid photos">
          {pictures.map((id) => (
            <button
              key={id}
              aria-label={"Enlarge photograph " + id}
              onClick={() => {
                F(id);
                open("photo");
              }}
            >
              <img
                loading="lazy"
                src={"/" + id + ".jpg"}
                alt="Amara resort collection"
              />
            </button>
          ))}
        </div>
      </section>
      <footer id="contact">
        <Logo />
        <div>
          El Nido, Palawan, Philippines
          <p>
            <a href="mailto:stay@amara.example">stay@amara.example</a>
          </p>
          Portfolio demo · Fictional property
        </div>
        <button onClick={() => open("find")}>My booking</button>
        <button onClick={() => open("admin")}>Staff access</button>
      </footer>
      <dialog
        ref={dialog}
        onCancel={close}
        aria-label="Amara"
        className={rows || panel === "photo" ? "wide" : ""}
      >
        <button
          type="button"
          className="close"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
        {panel === "photo" && (
          <img src={"/" + photo + ".jpg"} alt="Resort gallery" />
        )}
        {panel === "room" && (
          <>
            <img src={"/" + details[room.id][0] + ".jpg"} alt={room.title} />
            <h3>{room.title}</h3>
            <p>{details[room.id][2]}</p>
            <p>
              {details[room.id][1]} · Sleeps {room.capacity} · Breakfast
              included
            </p>
            <p>Check-in from 2 pm · Check-out by 11 am</p>
            {room.available && room.capacity >= count ? (
              <button className="primary" onClick={() => open("book")}>
                Reserve for {money(room.rate * duration)} <ArrowRight />
              </button>
            ) : (
              <button
                className="primary"
                onClick={() => {
                  close();
                  location.hash = "search";
                }}
              >
                Change dates or guests
              </button>
            )}
          </>
        )}
        {panel === "book" && (
          <form
            onSubmit={form((data) =>
              run("book", {
                ...dates,
                ...data,
                room: room.id,
                rate: room.rate,
              }),
            )}
          >
            <small>Reserve your stay</small>
            <h3>{room.title}</h3>
            <p>
              {format(a)} – {format(b)} · {count} guest(s)
            </p>
            <p>
              {money(room.rate)} × {duration} nights · Total{" "}
              {money(room.rate * duration)}
            </p>
            <label>
              Full name
              <input required name="name" maxLength="100" autoComplete="name" />
            </label>
            <label>
              Email
              <input required name="email" type="email" autoComplete="email" />
            </label>
            <p>
              Staff will review your request. Pay at the hotel once confirmed.
              You can cancel online while your request is pending. After
              confirmation, contact the hotel before check-in to cancel. This
              demo accepts test details only.
            </p>
            <button disabled={busy} className="primary">
              Request booking
            </button>
          </form>
        )}
        {panel === "find" && (
          <form onSubmit={form((data) => run("find", data))}>
            <h3>My booking</h3>
            <label>
              Booking reference
              <input name="ref" required />
            </label>
            <label>
              Email
              <input required type="email" name="email" />
            </label>
            <button className="primary" disabled={busy}>
              Find reservation
            </button>
          </form>
        )}
        {panel === "stay" && stay && (
          <>
            <small>
              {stay.cancelled
                ? "Reservation cancelled"
                : stay.confirmed && stay.departure <= today()
                  ? "Stay ended"
                  : stay.checked_in
                    ? "Checked in"
                    : stay.confirmed
                      ? "Booking confirmed"
                      : stay.departure <= today()
                        ? "Request expired"
                        : "Awaiting staff confirmation"}
            </small>
            <h3>{rooms.find((r) => r.id === stay.room)?.title}</h3>
            <p>
              {stay.guest} · {stay.guests} guest(s)
            </p>
            <p>
              {format(stay.arrival)} – {format(stay.departure)}
            </p>
            <p>Booking reference</p>
            <strong>{stay.ref}</strong>
            {!stay.cancelled && (
              <>
                <p>
                  Save this reference and use My booking with your email to
                  check the status. No email will be sent.
                </p>
                <p>
                  {stay.confirmed ? "Due at check-in" : "Requested stay total"}{" "}
                  · {money(stay.rate * nights(stay.arrival, stay.departure))}
                </p>
                <button onClick={() => window.print()}>
                  {stay.confirmed ? "Print confirmation" : "Print request"}
                </button>
                {stay.confirmed &&
                  !stay.checked_in &&
                  stay.departure > today() && (
                    <p>
                      To cancel before check-in, contact the hotel with your
                      booking reference.
                    </p>
                  )}
                {!stay.confirmed && stay.departure > today() && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      confirm("Cancel your stay?") &&
                      run("cancel", { ref: stay.ref, email: stay.email })
                    }
                  >
                    Cancel reservation
                  </button>
                )}
              </>
            )}
          </>
        )}
        {panel === "admin" &&
          (!rows ? (
            <form
              key={challenge ? "verify" : "login"}
              onSubmit={form((data) =>
                run(challenge ? "verify" : "login", data),
              )}
            >
              <small>Amara · Front desk</small>
              <h3>{challenge ? "Verify your identity" : "Staff access"}</h3>
              {challenge ? (
                <>
                  {challenge.qr && (
                    <>
                      <p>
                        Scan this QR code with your authenticator app. Keep it
                        private.
                      </p>
                      <img
                        className="totp"
                        src={challenge.qr}
                        alt="Authenticator setup QR code"
                      />
                    </>
                  )}
                  <label>
                    Six-digit authenticator code
                    <input
                      name="code"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                    />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    Staff email
                    <input
                      name="email"
                      autoComplete="username"
                      type="email"
                      required
                    />
                  </label>
                  <label>
                    Password
                    <input
                      required
                      name="password"
                      autoComplete="current-password"
                      type="password"
                    />
                  </label>
                </>
              )}
              <button className="primary" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : challenge
                    ? "Verify and sign in"
                    : "Sign in"}
              </button>
              {challenge && (
                <button
                  type="button"
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    setChallenge(null);
                    E("");
                    api("logout").catch(() => {});
                  }}
                >
                  Start again
                </button>
              )}
            </form>
          ) : (
            <>
              <h3>Front desk</h3>
              <div className="staff-actions">
                <button disabled={busy} onClick={() => run("dashboard")}>
                  Refresh
                </button>
                <button onClick={close}>Sign out</button>
              </div>
              <h4 aria-live="polite">
                Awaiting confirmation ({pending.length})
              </h4>
              {!pending.length && <p>No bookings need confirmation.</p>}
              {pending.map((s) => (
                <div className="request" key={s.ref}>
                  <div>
                    <strong>
                      {s.guest} · {rooms.find((r) => r.id === s.room)?.title}
                    </strong>
                    <div>
                      {format(s.arrival)} – {format(s.departure)} · {s.guests}{" "}
                      guest(s) ·{" "}
                      {money(s.rate * nights(s.arrival, s.departure))}
                    </div>
                    {s.email}
                  </div>
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => run("confirm", { ref: s.ref })}
                  >
                    Confirm booking
                  </button>
                </div>
              ))}
              <details>
                <summary>Calendar, rates and maintenance</summary>
                <p>
                  {occupied.length} of 3 occupied today ·{" "}
                  {money(
                    confirmed.reduce(
                      (v, s) =>
                        v +
                        (s.maintenance
                          ? 0
                          : s.rate * nights(s.arrival, s.departure)),
                      0,
                    ),
                  )}{" "}
                  total booked value
                </p>
                <h4>Calendar · next 7 days</h4>
                <div className="calendar">
                  {Array.from({ length: 7 }, (_, i) => add(today(), i)).map(
                    (day) => (
                      <div key={day}>
                        {format(day).slice(0, 6)}
                        {rooms.map((r) => (
                          <p key={r.id}>
                            {r.title.split(" ")[0]} ·{" "}
                            {active.find(
                              (s) =>
                                s.room === r.id &&
                                s.arrival <= day &&
                                day < s.departure,
                            )?.guest || "Free"}
                          </p>
                        ))}
                      </div>
                    ),
                  )}
                </div>
                <h4>Rates and maintenance</h4>
                {rooms.map((r) => (
                  <details key={r.id}>
                    <summary>
                      {r.title} · {money(r.rate)}
                    </summary>
                    <form
                      onSubmit={form((d) =>
                        run("price", { room: r.id, rate: +d.rate }),
                      )}
                    >
                      <label>
                        Nightly rate
                        <input
                          name="rate"
                          type="number"
                          min="1"
                          defaultValue={r.rate}
                          required
                        />
                      </label>
                      <button disabled={busy}>Save rate</button>
                    </form>
                    <form
                      onSubmit={form((d) =>
                        run("block", { room: r.id, rate: r.rate, ...d }),
                      )}
                    >
                      <label>
                        From
                        <input required name="a" type="date" min={today()} />
                      </label>
                      <label>
                        Until
                        <input
                          required
                          name="b"
                          type="date"
                          min={add(today(), 1)}
                        />
                      </label>
                      <button disabled={busy}>Block dates</button>
                    </form>
                  </details>
                ))}
              </details>
              <h4>Reservations and blocks</h4>
              {!rows.length && "No reservations yet."}
              {rows.map((s) => (
                <p key={s.ref}>
                  {format(s.arrival)} – {format(s.departure)} ·{" "}
                  {rooms.find((r) => r.id === s.room)?.title} · {s.guest}{" "}
                  {s.email} · {s.guests} guests ·{" "}
                  {s.cancelled ? (
                    "Cancelled"
                  ) : s.departure <= today() ? (
                    s.confirmed ? (
                      "Ended"
                    ) : (
                      "Expired"
                    )
                  ) : s.checked_in ? (
                    "Checked in"
                  ) : (
                    <>
                      {s.maintenance
                        ? "Blocked"
                        : s.confirmed
                          ? "Confirmed"
                          : "Pending"}{" "}
                      {s.confirmed &&
                        !s.maintenance &&
                        s.arrival <= today() && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              confirm(
                                "Check this guest in? This permanently closes cancellation.",
                              ) && run("checkin", { ref: s.ref })
                            }
                          >
                            Check in
                          </button>
                        )}
                      ·{" "}
                      <button
                        disabled={busy}
                        onClick={() =>
                          confirm("Release these dates?") &&
                          run("staffCancel", { ref: s.ref })
                        }
                      >
                        {s.maintenance ? "Release dates" : "Cancel booking"}
                      </button>
                    </>
                  )}
                </p>
              ))}
            </>
          ))}
        <div role="alert">{error}</div>
      </dialog>
    </main>
  );
}
