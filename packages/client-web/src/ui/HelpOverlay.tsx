import { useEffect } from "react";
import type { GameRules } from "@empire/engine";

const CONTROLS: readonly (readonly [string, string])[] = [
  ["Left click", "Select a unit, city or hex"],
  ["Shift + click", "Add a unit to the group or remove it"],
  ["Double click", "Select all your units on a hex"],
  ["Right click", "Move the selection there, or attack; on your city: choose its production"],
  ["Right click elsewhere", "Properties of the terrain, when no selected unit can go there"],
  ["Shift + right click", "City menu or terrain, also with units selected"],
  ["Wheel / drag", "Zoom and pan the map"],
  ["Touch screen", "Tap to select; tap a marked hex twice to move or attack; hold for the right click; two fingers zoom"],
  ["N", "Next unit waiting for orders"],
  ["Space bar", "Skip the selected units this turn and go to the next one"],
  ["T", "Technology tree"],
  ["Enter", "End the turn"],
  ["Esc", "Clear the selection"],
  ["H", "Hold position for good (defense bonus, no reminder); again to stop"],
  ["B", "Settlers: found a city"],
  ["F / D / R", "Pioneers: fortify / build a supply depot / repair track"],
  ["U", "Upgrade an outdated unit in one of your cities"],
  ["E", "Go aboard a ship in the harbor, or leave it"],
  ["X", "Fighting unit on a railway: destroy the track"],
  ["S", "Artillery: shell the fortification under the pointer"],
  ["?", "Show or hide this help"],
];

type Props = { rules: GameRules; onClose: () => void };

/** Controls, map symbols and the ways to win. */
export function HelpOverlay({ rules, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="overlay-box help-box" role="dialog" aria-label="Help" onClick={(e) => e.stopPropagation()}>
        <h2>How to play</h2>
        <h3>Win the game</h3>
        <p>
          Take every enemy city, be the first to research the Space Program, or collect{" "}
          {rules.diplomacy.cultureVictoryPoints} culture. A city is captured when a unit ends its move in it. Whoever loses the capital (★)
          governs from the largest city left, which becomes less loyal.
        </p>
        <h3>The ages</h3>
        <p>
          Your people begin in the Stone Age. The first technology of a new age opens it: cities change their looks, and new units,
          buildings and wonders come within reach. Once a better unit is available, cities build it instead of the old one, and your old
          units can be upgraded for gold in a city (U).
        </p>
        <h3>Controls</h3>
        <dl className="stats">
          {CONTROLS.map(([key, text]) => (
            <div key={key} className="help-row">
              <dt>{key}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <h3>Cities</h3>
        <p>
          A new city has one citizen and grows to {rules.cities.maxPopulation}. Every citizen works one hex beside the city, from size{" "}
          {rules.cities.fieldPopulation[1]} on also those behind them, the best first: forest gives production and food, hills and mountains only production, plains the most food. Citizens eat, and what is
          left over brings the next one. Settlers take a citizen with them. A city does not grow while enemies stand beside it, and it
          loses a citizen when it is captured. Select a city to see the hexes it works.
        </p>
        <p>
          Buildings stand once per city and help only there. Library, market and factory pay per citizen, so build them where the city is
          large; walls protect a city at the front and fall with it.
        </p>
        <p>
          Every city claims the land around it, and its borders widen as it collects culture. Resources on your land are yours, you see
          everything on it, and others cannot found cities there. Land nobody owns can be used wherever your supply reaches.
        </p>
        <h3>Fights</h3>
        <p>
          Attack and defense start from the unit's values; wounds, terrain, fortifications, supply, experience and the kind of enemy
          add or take away percentages. The larger the attacker's share of both together, the more damage: at most{" "}
          {rules.combat.damageScale}, plus or minus 1 by the dice. A surviving target strikes back the same way. Point at an enemy with
          a unit selected to see the calculation, or click "How?" beside a message afterwards.
        </p>
        <h3>Sea and air</h3>
        <p>
          Land units cross water aboard ships, which come with Sailing. Move a unit from the shore onto the ship's hex, or let it board
          in a harbor (E); going aboard costs {rules.terrain.embarkedMoveCost} movement points. Then move the ship: its passengers travel
          along, safe until the ship is sunk. Beside the coast, select the passengers and move them ashore. In your harbors they
          leave the ship by themselves. Larger ships carry more.
        </p>
        <p>
          Harbors in cities on the coast build ships; artillery and aircraft reach ships as well. Aircraft start from airfields, strike without moving and fly over everything; only enemy fighters
          near the target can hit them. Ships and aircraft cannot take cities.
        </p>
        <h3>Railways</h3>
        <p>
          Railways need Railway Engineering. Track belongs to whoever holds the cities on it. Your units ride any distance along it, it carries supply over its whole
          length, and every city joined to your capital brings {rules.supply.railLinkSupply} extra supply. Enemies can tear it up, so
          guard it. New lines lead to cities or supply depots (Empire, Infrastructure).
        </p>
        <h3>On the map</h3>
        <ul>
          <li>Blue dot on a unit: full movement. Ring: partly used. None: done for this turn. Shield: holds its position.</li>
          <li>
            Ring on an occupied hex: every bright segment is one space point in use. Orange means no unit fits any more.
          </li>
          <li>Number before a city's name: its citizens. Dots around the selected city: food (yellow) and production (orange) of the hexes they work.</li>
          <li>Below your cities: what they build and the turns left. An orange ! means the city builds nothing.</li>
          <li>Green bar below your cities: food collected for the next citizen, with the turns until the city grows. Settlers need a city of size 2.</li>
          <li>Gold pips: experience, up to three for elite units.</li>
          <li>Corner mark: supply is limited (amber) or cut off (red); the unit fights worse and does not heal.</li>
          <li>Diamonds: resources, with their first letter. Colored lines: borders.</li>
          <li>Black hexes are unexplored: send units there to find land, resources and the enemy.</li>
          <li>Dark hexes are out of sight. Units that march into hidden enemies stop and lose their movement.</li>
        </ul>
        <div className="victory-actions">
          <button type="button" className="end-turn" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
