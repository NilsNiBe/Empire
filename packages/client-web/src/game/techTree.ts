import type { Technology } from "@empire/engine";

/** Position of every technology in the tree: column by prerequisites, row close to its prerequisites. */
export type TreeNode = { readonly tech: Technology; readonly column: number; readonly row: number };

export type TreeLink = { readonly from: string; readonly to: string };

export type TechTree = {
  readonly nodes: readonly TreeNode[];
  readonly links: readonly TreeLink[];
  readonly columns: number;
  readonly rows: number;
};

/** Pure layout of any technology list (mods may change it); unknown prerequisites are ignored. */
export function layoutTechTree(technologies: readonly Technology[]): TechTree {
  const byId = new Map(technologies.map((t) => [t.id, t]));
  const columnOf = new Map<string, number>();
  const column = (tech: Technology, path: readonly string[]): number => {
    const known = columnOf.get(tech.id);
    if (known !== undefined) return known;
    // A circle of prerequisites would be a broken mod; do not follow it forever.
    const parents = tech.requires.filter((id) => byId.has(id) && !path.includes(id));
    const result = Math.max(-1, ...parents.map((id) => column(byId.get(id)!, [...path, tech.id]))) + 1;
    columnOf.set(tech.id, result);
    return result;
  };
  technologies.forEach((t) => column(t, []));

  const leadsOn = (tech: Technology) => technologies.some((t) => t.requires.includes(tech.id));
  const rowOf = new Map<string, number>();
  const columns = Math.max(0, ...columnOf.values()) + 1;
  for (let c = 0; c < columns; c++) {
    const wanted = (tech: Technology) => {
      const rows = tech.requires.flatMap((id) => rowOf.get(id) ?? []);
      return rows.length === 0 ? 0 : rows.reduce((sum, r) => sum + r, 0) / rows.length;
    };
    // First column: technologies that lead somewhere come first, so the links stay short.
    const members = technologies
      .filter((t) => columnOf.get(t.id) === c)
      .sort((a, b) => (c === 0 ? Number(leadsOn(b)) - Number(leadsOn(a)) : wanted(a) - wanted(b)));
    let next = 0;
    for (const tech of members) {
      const row = Math.max(next, Math.round(wanted(tech)));
      rowOf.set(tech.id, row);
      next = row + 1;
    }
  }

  const nodes = technologies.map((tech) => ({ tech, column: columnOf.get(tech.id)!, row: rowOf.get(tech.id)! }));
  const links = technologies.flatMap((t) => t.requires.filter((id) => byId.has(id)).map((id) => ({ from: id, to: t.id })));
  return { nodes, links, columns, rows: Math.max(0, ...rowOf.values()) + 1 };
}
