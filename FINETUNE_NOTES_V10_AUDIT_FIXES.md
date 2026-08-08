SouthStack Studio V10 — audit-driven fixes

Applied fixes:
- default room snapshot now starts with a real newline in main.js
- compiler microservice now sends JSON content-type, responds to GET health-style checks, and returns 405 for unsupported methods
- chat code-block rendering no longer double-escapes HTML entities
- JavaScript runner now waits for worker completion before clearing run-busy state
- Pyodide loader now resets its promise on failure so retry works
- task scheduler now retries when all workers are busy instead of leaving queued tasks stuck
- builder drag now clamps movement inside the canvas during live drag
- ZIP export now fails gracefully if JSZip is not ready
- voice target switching is safer when moving between prompt and chat input
- service worker cache name bumped to refresh the shell cleanly
- server authority hardened:
  - join_room always enters as peer unless create_room/promoted host path
  - only the host can push snapshot_update
  - only the host can task_assign
  - update_profile cannot self-promote a peer into host mode

Notes:
- Pyodide is still CDN-backed in this build. That means first-load internet is still required for Python unless you local-bundle Pyodide next.
- Collaboration is still snapshot/op-message based, not CRDT-grade.
