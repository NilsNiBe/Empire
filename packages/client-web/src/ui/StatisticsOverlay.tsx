import { useEffect, useMemo, useRef, useState } from "react";
import type { GameState, PlayerRecord } from "@empire/engine";

type Metric = keyof PlayerRecord;
const METRICS: readonly (readonly [Metric, string])[] = [
  ["cities", "Cities"],
  ["citizens", "Citizens"],
  ["army", "Army strength"],
  ["technologies", "Technologies"],
  ["culture", "Culture"],
  ["gold", "Gold"],
];

const SIZE = { width: 720, height: 300 };
/** Room for the axis on the left and the names on the right. */
const PAD = { left: 40, right: 84, top: 12, bottom: 26 };
/** Black would vanish on the dark ground. */
const ON_DARK: Readonly<Record<string, string>> = { "#30343b": "#c3c9d1" };
/** Every player also has an own line pattern, so nobody depends on telling the colors apart. */
const DASHES = [undefined, "7 4", "2 4", "10 4 2 4"];

type Props = { state: GameState; playerColors: Readonly<Record<string, string>>; onClose: () => void };

/** Round steps for the vertical axis, about four of them. */
export function axisSteps(min: number, max: number): number[] {
  const span = Math.max(1, max - min);
  const raw = span / 4;
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((f) => f * unit).find((s) => s >= raw)!);
  const steps: number[] = [];
  for (let v = Math.floor(min / step) * step; ; v += step) {
    steps.push(v);
    if (v >= max) return steps;
  }
}

/** Moves labels apart that would overlap; keeps their order. */
export function spreadLabels(ys: readonly number[], gap: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < order.length; k++) order[k]!.y = Math.max(order[k]!.y, order[k - 1]!.y + gap);
  const result = [...ys];
  for (const { y, i } of order) result[i] = y;
  return result;
}

/** Review of a finished game: one line per player over the turns, or the same numbers as a table. */
export function StatisticsOverlay({ state, playerColors, onClose }: Props) {
  const history = useMemo(() => state.history ?? [], [state.history]);
  const [metric, setMetric] = useState<Metric>("cities");
  const [asTable, setAsTable] = useState(false);
  /** Index of the round under the pointer or chosen with the arrow keys. */
  const [index, setIndex] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const value = (i: number, playerId: string) => history[i]!.players[playerId]?.[metric] ?? 0;
  const all = history.flatMap((_, i) => state.players.map((p) => value(i, p.id)));
  const steps = axisSteps(Math.min(0, ...all), Math.max(1, ...all));
  const [low, high] = [steps[0]!, steps.at(-1)!];
  const last = history.length - 1;
  const x = (i: number) => PAD.left + (last > 0 ? (i / last) * (SIZE.width - PAD.left - PAD.right) : 0);
  const y = (v: number) => SIZE.height - PAD.bottom - ((v - low) / (high - low)) * (SIZE.height - PAD.top - PAD.bottom);
  const color = (id: string) => ON_DARK[playerColors[id] ?? ""] ?? playerColors[id] ?? "#c3c9d1";
  const labelY = history.length > 0 ? spreadLabels(state.players.map((p) => y(value(last, p.id))), 15) : [];
  const turnTicks = history.map((r, i) => ({ turn: r.turn, i })).filter(({ turn, i }) => i === 0 || turn % (last > 60 ? 20 : last > 25 ? 10 : 5) === 0);

  const pointAt = (clientX: number) => {
    const box = svg.current!.getBoundingClientRect();
    const at = ((clientX - box.left) / box.width) * SIZE.width;
    setIndex(Math.max(0, Math.min(last, Math.round(((at - PAD.left) / (SIZE.width - PAD.left - PAD.right)) * last))));
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay-box stats-box" role="dialog" aria-label="Statistics" onClick={(e) => e.stopPropagation()}>
        <div className="tech-head">
          <h2>How the game went</h2>
          <button type="button" className="secondary-button" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
        {history.length < 2 ? (
          <p className="muted">There are no records for this game: it was too short or began in an older version.</p>
        ) : (
          <>
            <div className="new-game-row" role="group" aria-label="What to show">
              {METRICS.map(([id, label]) => (
                <button key={id} type="button" className={id === metric ? "build-option active" : "build-option"} aria-pressed={id === metric} onClick={() => setMetric(id)}>
                  {label}
                </button>
              ))}
              <button type="button" className="secondary-button" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
                {asTable ? "Show as chart" : "Show as table"}
              </button>
            </div>
            <div className="chart-legend">
              {state.players.map((p, i) => (
                <span key={p.id}>
                  <svg width="26" height="8" aria-hidden="true">
                    <line x1="1" x2="25" y1="4" y2="4" stroke={color(p.id)} strokeWidth="2.5" strokeDasharray={DASHES[i % DASHES.length]} />
                  </svg>
                  {p.name}
                </span>
              ))}
            </div>
            {asTable ? (
              <div className="chart-table">
                <table>
                  <thead>
                    <tr>
                      <th>Turn</th>
                      {state.players.map((p) => (
                        <th key={p.id}>{p.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((r, i) => (
                      <tr key={r.turn}>
                        <td>{r.turn}</td>
                        {state.players.map((p) => (
                          <td key={p.id}>{value(i, p.id)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="chart-frame">
                <svg
                  ref={svg}
                  viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
                  role="img"
                  aria-label={`${METRICS.find(([id]) => id === metric)![1]} of every player by turn; arrow keys read out single turns`}
                  tabIndex={0}
                  onPointerMove={(e) => pointAt(e.clientX)}
                  onPointerDown={(e) => pointAt(e.clientX)}
                  onPointerLeave={() => setIndex(null)}
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                    e.preventDefault();
                    setIndex(Math.max(0, Math.min(last, (index ?? last) + (e.key === "ArrowRight" ? 1 : -1))));
                  }}
                  onBlur={() => setIndex(null)}
                >
                  {steps.map((v) => (
                    <g key={v}>
                      <line x1={PAD.left} x2={SIZE.width - PAD.right} y1={y(v)} y2={y(v)} className={v === 0 ? "chart-zero" : "chart-grid"} />
                      <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end">
                        {v}
                      </text>
                    </g>
                  ))}
                  {turnTicks.map(({ turn, i }) => (
                    <text key={turn} x={x(i)} y={SIZE.height - 8} textAnchor="middle">
                      {i === 0 ? `Turn ${turn}` : turn}
                    </text>
                  ))}
                  {index !== null && <line x1={x(index)} x2={x(index)} y1={PAD.top} y2={SIZE.height - PAD.bottom} className="chart-cross" />}
                  {state.players.map((p, i) => (
                    <g key={p.id}>
                      <polyline
                        points={history.map((_, k) => `${x(k)},${y(value(k, p.id))}`).join(" ")}
                        fill="none"
                        stroke={color(p.id)}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeDasharray={DASHES[i % DASHES.length]}
                      />
                      {index !== null && <circle cx={x(index)} cy={y(value(index, p.id))} r="4.5" fill={color(p.id)} className="chart-dot" />}
                      <text x={SIZE.width - PAD.right + 8} y={labelY[i]! + 4} className="chart-label">
                        {p.name} {value(last, p.id)}
                      </text>
                    </g>
                  ))}
                </svg>
                {index !== null && (
                  <div className={index > last / 2 ? "chart-tip left" : "chart-tip"} style={{ left: `${(x(index) / SIZE.width) * 100}%` }} aria-live="polite">
                    <div className="muted">Turn {history[index]!.turn}</div>
                    {state.players.map((p) => (
                      <div key={p.id}>
                        <span className="chart-key" style={{ background: color(p.id) }} />
                        <strong>{value(index, p.id)}</strong> <span className="muted">{p.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
