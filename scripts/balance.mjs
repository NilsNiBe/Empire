// Balance report: plays AI against AI on many seeds in parallel and prints every game plus a summary.
// Usage: npm run balance
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const OUT_DIR = join(import.meta.dirname, "../node_modules/.cache/balance");
rmSync(OUT_DIR, { recursive: true, force: true });
const run = spawnSync("npx vitest run tests/balance --mode balance --reporter=dot", { shell: true, encoding: "utf8" });
if (run.status !== 0) {
  console.error(run.stdout + run.stderr);
  process.exit(1);
}

const games = readdirSync(OUT_DIR).flatMap((f) => JSON.parse(readFileSync(join(OUT_DIR, f), "utf8")));
games.sort((a, b) => a.scenario.localeCompare(b.scenario) || a.seed - b.seed);
for (const g of games) {
  console.log(
    `${g.scenario} seed ${g.seed}: ${g.winner} by ${g.condition}, turn ${g.turn}, cities ${g.cities}, ` +
      `founded ${g.founded}, captured ${g.captured}, wonders ${g.wonders}, gold ${g.gold}`,
  );
}
const count = (list, key) => {
  const totals = {};
  for (const item of list) totals[key(item)] = (totals[key(item)] ?? 0) + 1;
  return Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ");
};
for (const id of new Set(games.map((g) => g.scenario))) {
  const own = games.filter((g) => g.scenario === id);
  const turns = own.map((g) => g.turn).sort((a, b) => a - b);
  const built = {};
  for (const g of own) for (const [type, n] of Object.entries(g.built)) built[type] = (built[type] ?? 0) + n;
  console.log(`\n${id}: ${own.length} games`);
  console.log(`  winners: ${count(own, (g) => g.winner)}`);
  if (new Set(own.map((g) => g.people)).size > 2) console.log(`  winning civilizations: ${count(own, (g) => g.people)}`);
  console.log(`  conditions: ${count(own, (g) => g.condition)}`);
  console.log(`  turns: ${turns[0]} to ${turns.at(-1)}, median ${turns[Math.floor(turns.length / 2)]}`);
  const reached = [2, 3, 4, 5, 6, 7].map((age) => own.flatMap((g) => g.ages[age] ?? []).sort((a, b) => a - b));
  console.log(`  ages (games, median turn): ${reached.map((t, i) => `${i + 2}: ${t.length} in ${t[Math.floor(t.length / 2)] ?? "-"}`).join(", ")}`);
  const perGame = (key) => (own.reduce((sum, g) => sum + g.rail[key], 0) / own.length).toFixed(1);
  console.log(`  rail per game: rides ${perGame("rides")}, lines finished ${perGame("lines")}, cut ${perGame("cuts")}, repaired ${perGame("repairs")}`);
  console.log(`  citizens per city at the end: ${(own.reduce((sum, g) => sum + g.citizens, 0) / own.length).toFixed(1)}`);
  console.log(`  units built per game: ${Object.entries(built).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / own.length).toFixed(1)}`).join(", ")}`);
}
