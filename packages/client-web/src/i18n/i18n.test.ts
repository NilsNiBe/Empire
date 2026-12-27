import { afterEach, describe, expect, it } from "vitest";
import { rules } from "../game/content";
import { DE } from "./de";
import { localize, setLanguage } from "./index";
import { localizeChildren, localizeProps } from "./jsx-runtime";
import { createTranslator, parseDictionary } from "./translate";

afterEach(() => setLanguage("en"));

describe("translator", () => {
  const t = createTranslator(
    parseDictionary(`
# comment
Red|Rot
Infantry|Infanterie
turns|Runden
{0} built {1}.|{0} hat gebaut: {1}.
{0} built {1} near {2}.|{0} hat bei {2} gebaut: {1}.
grows in {0} {1}|wächst in {0} {1}
`),
  );

  it("fills patterns, translates their parts and prefers the most specific one", () => {
    expect(t("Red built Infantry.")).toBe("Rot hat gebaut: Infanterie.");
    expect(t("Red built Infantry near Lorne.")).toBe("Rot hat bei Lorne gebaut: Infanterie.");
    expect(t("grows in 3 turns")).toBe("wächst in 3 Runden");
  });

  it("keeps spaces, numbers and unknown texts, and translates lists piece by piece", () => {
    expect(t("  Red ")).toBe("  Rot ");
    expect(t("12 / 3")).toBe("12 / 3");
    expect(t("Something else")).toBe("Something else");
    expect(t("Red, Infantry · 3 turns")).toBe("Rot, Infanterie · 3 turns");
  });
});

describe("translated elements", () => {
  it("see neighboring pieces of text as one sentence and keep the places of elements", () => {
    setLanguage("de");
    const element = { type: "b" };
    expect(localizeChildren(["Turn ", 5, element, " next", null])).toEqual(["Runde 5", null, element, " next", null]);
    expect(localizeProps("button", { title: "Close", className: "City", children: "End turn" })).toEqual({
      title: "Schließen",
      className: "City",
      children: "Runde beenden",
    });
    // Components pass their texts on to elements; translating twice would be wrong.
    expect(localizeProps(() => null, { title: "Close" })).toEqual({ title: "Close" });
    expect(localizeProps("option", { translate: "no", children: "Close" }).children).toBe("Close");
  });

  it("stay as they are in English", () => {
    expect(localize("End turn")).toBe("End turn");
  });
});

describe("German dictionary", () => {
  it("knows every name in the rules", () => {
    const names = new Set<string>(rules.technologies.epochs);
    const collect = (value: unknown): void => {
      if (typeof value !== "object" || value === null) return;
      for (const [key, v] of Object.entries(value)) {
        if (typeof v === "string" && ["name", "description", "trait"].includes(key)) names.add(v);
        else collect(v);
      }
    };
    collect(rules);
    expect([...names].filter((n) => !DE.has(n))).toEqual([]);
  });

  it("uses only parts in its translations that the English text has", () => {
    const parts = (s: string) => new Set((s.match(/\{\d+/g) ?? []));
    const wrong = [...DE].filter(([en, de]) => [...parts(de)].some((p) => !parts(en).has(p)));
    expect(wrong).toEqual([]);
  });

  it("covers typical messages completely", () => {
    setLanguage("de");
    expect(localize("Red Infantry attacked Blue Tank for 4 damage, target destroyed, no counterattack.")).toBe(
      "Infanterie (Rot) griff Panzer (Blau) an: 4 Schaden, Ziel zerstört, keine Gegenwehr.",
    );
    expect(localize("+1 production per city, +1 gold per city; own unit: Hussars")).toBe("+1 Produktion pro Stadt, +1 Gold pro Stadt; eigene Einheit: Husaren");
    expect(localize("+1 research per 2 citizens, costs 1 gold per turn")).toBe("+1 Forschung je 2 Einwohner, kostet 1 Gold pro Runde");
    expect(localize("fires over 2 hexes; only at sea and in own harbors; needs Oil and Iron; weak against aircraft −50%")).toBe(
      "feuert über 2 Felder; nur auf See und in eigenen Häfen; braucht Öl und Eisen; schwach gegen Flugzeuge −50 %",
    );
    expect(localize("Attack 6 · Defense 6 · Moves 3")).toBe("Angriff 6 · Verteidigung 6 · Bewegung 3");
  });
});
