/** Display names and colors of stability levels and sources (design doc 10.5). */
export const LEVEL_COLORS: Readonly<Record<string, string>> = {
  content: "#8bc34a",
  unrest: "#ffd54a",
  protest: "#ffb74d",
  crisis: "#ff6b5f",
};

export const STABILITY_SOURCE_LABELS: Readonly<Record<string, string>> = {
  base: "base",
  capital: "capital",
  garrison: "garrison",
  distance: "distance to a center",
  loyalty: "low loyalty",
  debt: "treasury in debt",
  culture: "culture",
  luxury: "luxuries",
  buildings: "buildings",
  effects: "bonuses",
};
