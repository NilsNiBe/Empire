import type { MoveMode } from "./domain";
import { hexKey, type Hex, type HexKey } from "./hex";
import { stepsFrom } from "./movement";
import type { GameRules, GameState } from "./state";

/** Path costs over the whole map, for planning beyond a single turn. Units in the way are ignored. */

const cache = new WeakMap<GameState["map"], { readonly rules: GameRules; readonly fields: Map<string, ReadonlyMap<HexKey, number>> }>();

/** Movement points from `from` to every hex that can be reached at all. */
export function distanceField(state: GameState, rules: GameRules, from: Hex, mode: MoveMode): ReadonlyMap<HexKey, number> {
  let byMap = cache.get(state.map);
  if (!byMap || byMap.rules !== rules) cache.set(state.map, (byMap = { rules, fields: new Map() }));
  const id = `${mode}|${hexKey(from)}`;
  let field = byMap.fields.get(id);
  if (!field) byMap.fields.set(id, (field = compute(state, rules, from, mode)));
  return field;
}

function compute(state: GameState, rules: GameRules, from: Hex, mode: MoveMode): Map<HexKey, number> {
  const cost = new Map<HexKey, number>([[hexKey(from), 0]]);
  // Costs are small whole numbers: one list per cost keeps the order without sorting.
  const byCost: HexKey[][] = [[hexKey(from)]];
  for (let c = 0; c < byCost.length; c++) {
    for (const key of byCost[c] ?? []) {
      if (cost.get(key) !== c) continue;
      for (const step of stepsFrom(state, rules, key, mode)) {
        const total = c + step.cost;
        if (total >= (cost.get(step.key) ?? Infinity)) continue;
        cost.set(step.key, total);
        (byCost[total] ??= []).push(step.key);
      }
    }
  }
  return cost;
}
