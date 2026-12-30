import type { GameRules, UnitType } from "@empire/engine";
import { resourceName } from "./moveText";

const CLASS_NAMES: Readonly<Record<string, string>> = { antitank: "anti-tank guns", mounted: "mounted units", spears: "spears and pikes", ranged: "archers", civilian: "civilians", naval: "ships", air: "aircraft" };

/** Target class in words. */
export function className(id: string): string {
  return CLASS_NAMES[id] ?? id;
}

/** Attack bonuses and penalties of a unit type by enemy class, in words. */
export function unitMatchups(rules: GameRules, type: UnitType): { readonly strong: string[]; readonly weak: string[] } {
  const strong: string[] = [];
  const weak: string[] = [];
  for (const [target, percent] of Object.entries(rules.combat.classModifiersPercent[type.targetClass] ?? {})) {
    const name = className(target);
    if (percent > 100) strong.push(`${name} +${percent - 100}%`);
    if (percent < 100) weak.push(`${name} −${100 - percent}%`);
  }
  return { strong, weak };
}

/** What a unit type can do beyond fighting, and what it needs. */
export function unitAbilities(type: UnitType): string[] {
  const abilities: string[] = [];
  if (type.rangedAttack) abilities.push(`fires over ${type.range} hexes`);
  if (type.domain === "sea") abilities.push("only at sea and in own harbors");
  if (type.transportCapacity) abilities.push(`carries land units (${type.transportCapacity} space)`);
  if (type.domain === "air") abilities.push("strikes from own airfields, over any terrain");
  if (type.intercepts) abilities.push(`fights off air raids within ${type.range} hexes`);
  if (type.foundsCity) abilities.push("founds a city");
  if (type.populationCost) abilities.push(`costs the city ${type.populationCost} ${type.populationCost === 1 ? "citizen" : "citizens"}`);
  if (type.canFortify) abilities.push("builds fortifications");
  if (type.canBuildDepot) abilities.push("builds supply depots");
  if (type.requiresResources?.length) abilities.push(`needs ${type.requiresResources.map(resourceName).join(" and ")}`);
  return abilities;
}
