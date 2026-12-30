import { citySkyline } from "../render/citySkylines";

/** A city of the given age as a picture, the same as on the map. */
export function CitySkyline({ epoch, population, width }: { epoch: number; population: number; width: number }) {
  return (
    <svg className="skyline" width={width} height={(width * 23) / 34} viewBox="-17 -21.5 34 23" aria-hidden="true">
      {citySkyline(epoch, population).map((s, i) =>
        s.kind === "dot" ? (
          <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.color} />
        ) : (
          <polygon key={i} points={s.points.map((p) => `${p.x},${p.y}`).join(" ")} fill={s.color} />
        ),
      )}
    </svg>
  );
}
