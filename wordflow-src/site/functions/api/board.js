import { board, json, utcDay, LAUNCH } from "../_lib.js";
export async function onRequestGet({ request, env }) {
  const day = Number(new URL(request.url).searchParams.get("day"));
  if (!Number.isInteger(day) || day < LAUNCH || day > utcDay() + 1) return json({ error: "Bad day" }, 400);
  return json({ day, entries: (await board(env, day)).slice(0, 200) });
}
