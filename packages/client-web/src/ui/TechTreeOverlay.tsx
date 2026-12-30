import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  availableTechs,
  canBuildUnit,
  domainOf,
  getUnitType,
  isUnitForCivilization,
  playerEpoch,
  researchOf,
  researchPath,
  researchPerTurn,
  type Action,
  type GameRules,
  type GameState,
  type Technology,
} from "@empire/engine";
import { describeBuilding, describeEffect, describeTechnology } from "../game/effectText";
import { ageName } from "../game/ages";
import { layoutTechTree } from "../game/techTree";
import { CitySkyline } from "./CitySkyline";
import { ProductionIcon, UnitIcon } from "./UnitIcon";
import { UnitTable } from "./UnitTable";

const CARD = { width: 214, height: 70 };
const GAP = { x: 52, y: 10 };
/** Height of the row with the names of the ages. */
const AGE_HEIGHT = 40;

type Props = {
  state: GameState;
  rules: GameRules;
  playerColors: Readonly<Record<string, string>>;
  onAction: (action: Action) => void;
  onClose: () => void;
};

/**
 * The whole technology tree. A technology that can be started is researched
 * next; a later one becomes the goal and its prerequisites follow by themselves.
 */
export function TechTreeOverlay({ state, rules, playerColors, onAction, onClose }: Props) {
  const me = state.currentPlayerId;
  const research = researchOf(state, me);
  const perTurn = researchPerTurn(state, rules, me);
  const tree = useMemo(() => layoutTechTree(rules.technologies.technologies), [rules]);
  const [hovered, setHovered] = useState<string | null>(null);
  /** Technology whose units are described below the tree; stays when the pointer moves on. */
  const [described, setDescribed] = useState<string | null>(research.goal ?? research.current);
  const point = (techId: string) => {
    setHovered(techId);
    setDescribed(techId);
  };
  const available = new Set(availableTechs(state, rules, me).map((t) => t.id));
  /** Steps shown with numbers: to the technology under the pointer, otherwise to the goal. */
  const shownTarget = hovered && !research.known.includes(hovered) ? hovered : (research.goal ?? research.current);
  const path = shownTarget ? researchPath(state, rules, me, shownTarget) : [];
  const order = new Map(path.map((t, i) => [t.id, i + 1]));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  /** Turns until the technology is known when everything missing is researched first. */
  const turnsFor = (tech: Technology): number | null => {
    const cost = researchPath(state, rules, me, tech.id).reduce((sum, t) => sum + t.cost, 0);
    return perTurn > 0 ? Math.max(1, Math.ceil((cost - research.progress) / perTurn)) : null;
  };
  const choose = (tech: Technology) =>
    onAction(available.has(tech.id) ? { type: "setResearch", techId: tech.id } : { type: "setResearchGoal", techId: tech.id });

  const unitsOf = (tech: Technology) =>
    tech.unlocks.map((id) => getUnitType(rules.units, id)).filter((t) => isUnitForCivilization(state, me, t.uniqueTo));
  const shown = rules.technologies.technologies.find((t) => t.id === described);
  const shownUnits = shown ? unitsOf(shown) : [];
  /** The strongest unit on foot the player can build now, as a yardstick. */
  const basic = rules.units.unitTypes
    .filter((t) => t.attack > 0 && !t.canFortify && domainOf(t) === "land" && !t.requiresResources && canBuildUnit(state, rules, me, t.id) && !shownUnits.includes(t))
    .sort((a, b) => b.attack + b.defense - a.attack - a.defense)[0];

  const step = CARD.width + GAP.x;
  const place = new Map(tree.nodes.map((n) => [n.tech.id, { x: n.column * step + GAP.x / 2, y: AGE_HEIGHT + n.row * (CARD.height + GAP.y) }]));
  const width = tree.columns * step;
  const height = AGE_HEIGHT + tree.rows * (CARD.height + GAP.y) - GAP.y;
  const age = playerEpoch(state, rules, me);

  // Open where the research goes on, not in the Stone Age.
  const scroller = useRef<HTMLDivElement>(null);
  const start = Math.min(...tree.nodes.filter((n) => n.tech.id === research.current || available.has(n.tech.id)).map((n) => n.column));
  const firstColumn = useRef(Number.isFinite(start) ? start : 0);
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = Math.max(0, firstColumn.current * step - GAP.x);
  }, [step]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay-box tech-box" role="dialog" aria-label="Research" onClick={(e) => e.stopPropagation()}>
        <div className="tech-head">
          <h2>Research</h2>
          <span className="muted">
            {perTurn} points per turn · {research.progress} collected. Click a technology to research it; a later one becomes your goal.
          </span>
          <button type="button" className="secondary-button" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
        <div className="tech-legend muted">
          <span className="tech-key known">known</span>
          <span className="tech-key current">in progress</span>
          <span className="tech-key available">can be started</span>
          <span className="tech-key locked">needs others first</span>
        </div>
        <div className="tech-scroll" ref={scroller}>
          <div className="tech-canvas" style={{ width, height }}>
            {tree.ages.map(({ epoch, from, to }) => (
              <div key={epoch} className={epoch === age ? "tech-age now" : "tech-age"} style={{ left: from * step, width: (to - from + 1) * step }}>
                <span className="tech-age-name">
                  <CitySkyline epoch={epoch} population={8} width={44} />
                  {ageName(rules, epoch)}
                </span>
              </div>
            ))}
            <svg width={width} height={height} aria-hidden="true">
              {tree.links.map(({ from, to }) => {
                const a = place.get(from)!;
                const b = place.get(to)!;
                const [x1, y1, x2, y2] = [a.x + CARD.width, a.y + CARD.height / 2, b.x, b.y + CARD.height / 2];
                const onPath = order.has(to) && (order.has(from) || research.known.includes(from));
                const bend = GAP.x / 2;
                const passes = x2 - x1 > GAP.x;
                // Links past other columns run in the gap between two rows, so they never cross a card.
                const lane = b.y - GAP.y / 2;
                const curve = (x: number, from: number, to: number) => `C${x + bend},${from} ${x + bend},${to} ${x + 2 * bend},${to}`;
                return (
                  <path
                    key={`${from}-${to}`}
                    className={onPath ? "tech-link on-path" : "tech-link"}
                    d={
                      passes
                        ? `M${x1},${y1} ${curve(x1, y1, lane)} L${x2 - 2 * bend},${lane} ${curve(x2 - 2 * bend, lane, y2)}`
                        : `M${x1},${y1} ${curve(x1, y1, y2)}`
                    }
                  />
                );
              })}
            </svg>
            {tree.nodes.map(({ tech }) => {
              const known = research.known.includes(tech.id);
              const current = tech.id === research.current;
              const status = known ? "known" : current ? "current" : available.has(tech.id) ? "available" : "locked";
              const units = unitsOf(tech);
              const turns = turnsFor(tech);
              const at = place.get(tech.id)!;
              const step = order.get(tech.id);
              return (
                <button
                  key={tech.id}
                  type="button"
                  className={`tech-card ${status}${step ? " on-path" : ""}${research.goal === tech.id ? " goal" : ""}`}
                  style={{ left: at.x, top: at.y, width: CARD.width, height: CARD.height }}
                  aria-disabled={known}
                  onMouseEnter={() => point(tech.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => point(tech.id)}
                  onBlur={() => setHovered(null)}
                  onClick={() => !known && choose(tech)}
                >
                  <span className="tech-name">
                    {step !== undefined && path.length > 1 && <span className="tech-step">{step}</span>}
                    {tech.name}
                    <span className="tech-cost">{known ? "✓" : turns === null ? tech.cost : `${turns} ${turns === 1 ? "turn" : "turns"}`}</span>
                  </span>
                  <span className="tech-gives">
                    {units.map((u) => (
                      <span key={u.id} className="tech-unit">
                        <UnitIcon typeId={u.id} color={playerColors[me]} width={24} /> {u.name}
                      </span>
                    ))}
                    {rules.buildings.buildings
                      .filter((b) => b.requires === tech.id)
                      .map((b) => (
                        <span key={b.id} className="tech-unit" title={describeBuilding(b)}>
                          <ProductionIcon producing={b.id} kind="building" color={undefined} width={24} /> {b.name}
                        </span>
                      ))}
                    {rules.wonders.wonders
                      .filter((w) => w.requires === tech.id)
                      .map((w) => (
                        <span key={w.id} className="tech-unit" title={w.effects.map(describeEffect).join(", ")}>
                          <span className="capital-star">★</span> {w.name}
                        </span>
                      ))}
                    {tech.id === rules.economy.railTechnology && "railways "}
                    {(tech.effects ?? []).map(describeEffect).join(", ")}
                    {tech.id === rules.diplomacy.scienceVictoryTech && "Wins the game"}
                  </span>
                  {current && (
                    <span className="progress">
                      <span className="progress-fill" style={{ width: `${Math.min(100, (100 * research.progress) / tech.cost)}%` }} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="tech-details" aria-live="polite">
          {!shown ? (
            <p className="muted">Point at a technology to see the properties of its units.</p>
          ) : shownUnits.length === 0 ? (
            <p>
              <strong>{shown.name}</strong> <span className="muted">unlocks no units: {describeTechnology(state, rules, shown)}.</span>
            </p>
          ) : (
            <UnitTable rules={rules} units={shownUnits} compareWith={basic} color={playerColors[me]} />
          )}
        </div>
      </div>
    </div>
  );
}
