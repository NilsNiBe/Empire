# @empire/data

Language-neutral game data: terrain, unit types, city, combat, technology, supply, economy, stability, resource, government, wonder, civilization, diplomacy, climate, event and difficulty rules, example mods (`mods/`), maps, scenarios and golden test scenarios (`golden/`, see ARCHITECTURE.md).

Rules:

- JSON only. No code in this package.
- Every file is readable without TypeScript, so a port (C#, Rust, GDScript, ...) can load it unchanged.
- Balance values live here, not in engine code.
