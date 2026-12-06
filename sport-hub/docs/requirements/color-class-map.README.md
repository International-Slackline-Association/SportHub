# Color class map (ISA-6)

Input for ISA-7 (batched color replacement). Mapping only; no source colors were changed.

- Base: branch `roberto/isa-6-color-class-map` off `roberto/isa-10-onsight-upgrade` at `e6cd3fa` (`origin/main` has since moved, so rows can drift).
- Mapped against Onsight **0.25.0** (roles unchanged since 0.20.0; 0.25.0 only adds `identity.*` and `category.isa-*`). SportHub is still on 0.20.0, so ISA-7 needs a version bump first.
- `kind`: `class-noop` (already an Onsight utility, one row per class), `raw-use` (hex, rgb, named, SVG or JS colors), `primitive-use` (`--isa-color-<hue>-<shade>`).
- `status`: `confident`, `decided` (was decision-needed; has a `fallback` and contrast numbers), `no-op`, `exempt`.
- Method: `onsight-audit` 0.25.0 over `src` (66 color errors, all covered by a row), plus a scan of utility classes against the 0.25.0 Tailwind theme, plus a scan for SVG, inline and JS colors. No default-palette classes remain and no class is dead.
