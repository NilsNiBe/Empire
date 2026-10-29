# @empire/data

Language-neutral game data: terrain, unit types, city, combat, technology and supply rules, maps, scenarios and golden test scenarios (`golden/`, see ARCHITECTURE.md).

Rules:

- JSON only. No code in this package.
- Every file is readable without TypeScript, so a port (C#, Rust, GDScript, ...) can load it unchanged.
- Balance values live here, not in engine code.
