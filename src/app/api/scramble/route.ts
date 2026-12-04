/**
 * Random-state scramble endpoint. cubing.js's search runs in a module worker, which browser
 * bundles (Turbopack/webpack) currently break, so generation runs server-side in Node where
 * cubing.js loads natively (see `serverExternalPackages`). The client keeps a prefetched queue
 * in localStorage so the timer still works offline.
 */
import { randomScrambleForEvent } from "cubing/scramble";

export async function GET(req: Request) {
  const n = Math.min(50, Math.max(1, Number(new URL(req.url).searchParams.get("n") ?? 1)));
  const scrambles: string[] = [];
  for (let i = 0; i < n; i++) scrambles.push((await randomScrambleForEvent("333")).toString());
  return Response.json({ event: "333", source: "cubing.js", scrambles });
}
