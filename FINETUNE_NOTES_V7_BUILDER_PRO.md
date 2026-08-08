SouthStack UI Builder Pro (v7) improvements

- Reworked builder layout into a premium studio-style workspace
- Larger default canvas (1440x900) with fitter viewport handling
- Added Focus Canvas mode for near full-workspace editing
- Added Desktop / Tablet / Mobile presets
- Added canvas width / height / background controls
- Added zoom in / out / fit controls with persistent zoom state
- Added landing, dashboard, and mobile starter templates
- Added resize handle for components
- Added builder keyboard shortcuts:
  - Delete / Backspace: remove selected component
  - Ctrl/Cmd + D: duplicate selected component
  - Ctrl/Cmd + +/-: zoom
  - Ctrl/Cmd + 0: fit canvas
  - Esc: clear selection
- Kept host-authoritative collaboration and builder sync flow intact
- Preserved code workspace / Monaco layout and did not change the core architecture

Validation
- public/app.js syntax check passed via node --check
- server.js syntax check passed via node --check

Known honest note
- This is a substantial UX upgrade, but true "Figma-level" requires a much deeper system
  (layers panel, snapping engine, responsive constraints, grouping, multi-select, CRDT op-merge, design tokens, etc.)
- This version is much more spacious, polished, and industry-style, while staying inside the current project architecture.
