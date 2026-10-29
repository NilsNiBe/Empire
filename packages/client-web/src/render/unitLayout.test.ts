import { describe, expect, it } from "vitest";
import unitRules from "@empire/data/units.json";
import { boxFitsInHex, footprintHeight, layoutUnits, type LayoutItem, type UnitBox } from "./unitLayout";

const costs = [...new Set(unitRules.unitTypes.map((t) => t.spaceCost))].sort((a, b) => a - b);

/** Every multiset of unit sizes whose total fits the hex capacity. */
function allLegalHexContents(): number[][] {
  const result: number[][] = [];
  const walk = (start: number, current: number[], sum: number) => {
    if (current.length > 0) result.push([...current]);
    for (let i = start; i < costs.length; i++) {
      const c = costs[i]!;
      if (sum + c <= unitRules.hexCapacity) walk(i, [...current, c], sum + c);
    }
  };
  walk(0, [], 0);
  return result;
}

function toItems(spaceCosts: number[]): LayoutItem[] {
  return spaceCosts.map((spaceCost, i) => ({ id: `u${i + 1}`, spaceCost }));
}

function overlaps(a: UnitBox, b: UnitBox): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + footprintHeight(b) &&
    b.y < a.y + footprintHeight(a)
  );
}

describe("layoutUnits", () => {
  const contents = allLegalHexContents();

  it("covers many combinations, including full 12-point hexes", () => {
    expect(contents.length).toBeGreaterThan(20);
    expect(contents).toContainEqual([2, 2, 2, 2, 2, 2]);
    expect(contents).toContainEqual([6, 6]);
  });

  it("keeps every unit inside the hex without overlap for every legal combination", () => {
    for (const spaceCosts of contents) {
      const boxes = layoutUnits(toItems(spaceCosts));
      expect(boxes).toHaveLength(spaceCosts.length);
      for (const box of boxes) expect(boxFitsInHex(box), `${spaceCosts} ${box.id}`).toBe(true);
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(overlaps(boxes[i]!, boxes[j]!), `${spaceCosts}: ${boxes[i]!.id} / ${boxes[j]!.id}`).toBe(false);
        }
      }
    }
  });

  it("makes area proportional to space cost, independent of the hex contents", () => {
    const boxes = layoutUnits(toItems([2, 6]));
    const area = (id: string) => {
      const b = boxes.find((x) => x.id === id)!;
      return b.width * b.height;
    };
    expect(area("u2") / area("u1")).toBeCloseTo(3);
    const alone = layoutUnits(toItems([2]))[0]!;
    expect(alone.width * alone.height).toBeCloseTo(area("u1"));
  });

  it("scales uniformly for larger hex sizes", () => {
    const items = toItems([2, 3, 6]);
    const base = layoutUnits(items);
    const big = layoutUnits(items, 96);
    big.forEach((b, i) => {
      expect(b.x).toBeCloseTo(base[i]!.x * 3);
      expect(b.width).toBeCloseTo(base[i]!.width * 3);
    });
  });

  it("is deterministic and places larger units first", () => {
    const items = toItems([2, 4, 2, 6]);
    expect(layoutUnits(items)).toEqual(layoutUnits(items));
    expect(layoutUnits(items).map((b) => b.id)).toEqual(["u4", "u2", "u1", "u3"]);
  });
});
