/**
 * Public API of the rules engine.
 *
 * Contract (see ARCHITECTURE.md): the engine is a pure function of
 * (state, action) -> new state. State and actions are plain JSON-serializable
 * data so that saves, replays and test fixtures can be shared with a future
 * implementation in another language.
 */
export const ENGINE_VERSION = "0.10.0";

export * from "./actions";
export * from "./combat";
export * from "./hex";
export * from "./map";
export * from "./movement";
export * from "./rng";
export * from "./scenario";
export * from "./state";
export * from "./terrain";
export * from "./units";
