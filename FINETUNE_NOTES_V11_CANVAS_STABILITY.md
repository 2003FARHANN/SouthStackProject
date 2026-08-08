# SouthStack Studio V11 — Canvas Stability + A2Z Audit Fixes

This build keeps the same core architecture and improves the UI Builder drag system after a full review.

## What was improved

- Reworked builder drag math to use canvas-relative coordinates from `getBoundingClientRect()`
- Removed live `requestBuilderAction()` commits during pointer move
- Drag now updates DOM preview locally and commits only once on `pointerup`
- Fixed canvas drift / right-shift during drag when the viewport reflows or scrolls
- Added right-click protection so drag only starts on left click
- Added cleanup for `contextmenu`, `pointercancel`, `blur`, and `visibilitychange`
- Fixed live builder clamping to use `canvas.minHeight` instead of a missing `canvas.height`
- Locked builder shell scrolling during active drag for steadier pointer tracking

## What I verified

- `server.js` syntax check passed
- `compiler.js` syntax check passed
- `public/app.js` syntax check passed
- HTTPS server booted successfully on alternate ports and `/health` responded correctly

## Honest note

This version is more stable, especially for builder drag behavior, but it is still not CRDT-grade collaboration. The biggest remaining future upgrades would be undo/redo, z-index controls, multi-select, and fully local Pyodide for stronger offline support.
