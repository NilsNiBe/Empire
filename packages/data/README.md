# @empire/data

Language-neutral game data: terrain, unit types, maps and (later) golden test scenarios.

Rules:

- JSON only. No code in this package.
- Every file is readable without TypeScript, so a port (C#, Rust, GDScript, ...) can load it unchanged.
- Balance values live here, not in engine code.
