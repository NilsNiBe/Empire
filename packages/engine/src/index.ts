/**
 * Public API of the rules engine.
 *
 * Contract (see ARCHITECTURE.md): the engine is a pure function of
 * (state, action) -> new state. State and actions are plain JSON-serializable
 * data so that saves, replays and test fixtures can be shared with a future
 * implementation in another language.
 */
export * from "./actions";
export * from "./ai";
export { strength as militaryStrength } from "./aiCommon";
export * from "./buildings";
export * from "./cities";
export * from "./civics";
export * from "./combat";
export * from "./difficulty";
export * from "./diplomacy";
export * from "./distance";
export * from "./domain";
export * from "./economy";
export * from "./effects";
export * from "./experience";
export * from "./fortification";
export * from "./hex";
export * from "./history";
export * from "./upgrade";
export * from "./transport";
export * from "./infrastructure";
export * from "./knowledge";
export * from "./map";
export * from "./mapgen";
export * from "./mods";
export * from "./movement";
export * from "./population";
export * from "./rail";
export * from "./resources";
export * from "./rng";
export * from "./sabotage";
export * from "./savegame";
export * from "./scenario";
export * from "./stability";
export * from "./state";
export * from "./supply";
export * from "./technology";
export * from "./terrain";
export * from "./territory";
export * from "./units";
export * from "./version";
export * from "./victory";
export * from "./vision";
export * from "./world";
