import type { Technology } from "@empire/engine";
import { describe, expect, it } from "vitest";
import { rules } from "./content";
import { layoutTechTree } from "./techTree";

const tech = (id: string, requires: string[]): Technology => ({ id, name: id, epoch: 1, cost: 1, requires, unlocks: [] });

describe("technology tree layout", () => {
  const tree = layoutTechTree(rules.technologies.technologies);
  const node = (id: string) => tree.nodes.find((n) => n.tech.id === id)!;

  it("places every technology to the right of its prerequisites, without overlaps", () => {
    expect(tree.nodes).toHaveLength(rules.technologies.technologies.length);
    for (const { from, to } of tree.links) expect(node(from).column).toBeLessThan(node(to).column);
    const places = tree.nodes.map((n) => `${n.column},${n.row}`);
    expect(new Set(places).size).toBe(places.length);
  });

  it("keeps the ages apart, one after the other", () => {
    expect(tree.ages.map((a) => a.epoch)).toEqual(rules.technologies.epochs.map((_, i) => i + 1));
    tree.ages.forEach((age, i) => {
      if (i > 0) expect(age.from).toBe(tree.ages[i - 1]!.to + 1);
      const columns = tree.nodes.filter((n) => n.tech.epoch === age.epoch).map((n) => n.column);
      expect([Math.min(...columns), Math.max(...columns)]).toEqual([age.from, age.to]);
    });
  });

  it("copes with broken mods: unknown and circular prerequisites", () => {
    const broken = layoutTechTree([tech("a", ["b"]), tech("b", ["a"]), tech("c", ["missing"])]);
    expect(broken.nodes).toHaveLength(3);
    expect(broken.links).toHaveLength(2);
  });
});
