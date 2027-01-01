export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila" }).format(
    new Date(),
  );
export const add = (day, n) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
export const nights = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
