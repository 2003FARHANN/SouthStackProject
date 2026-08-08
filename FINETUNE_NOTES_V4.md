# SouthStack Finetune Notes V4

This build keeps the original distributed / peer / WebLLM / browser-IDE architecture intact and focuses on stability and terminal quality.

## Added in V4
- Reworked terminal output into structured log cards
- Added timestamps for each terminal entry
- Added run/model/debug section separators for readability
- Added repeated-log compression (`×N`) to reduce noise
- Added Copy Terminal button
- Clear Terminal now resets terminal status correctly
- Better terminal status pill tones for running / warning / error / success
- Labeled execution output blocks (`stdout`, `stderr`, `compile`, `python`, `worker`, `html`)
- Added a dedicated terminal section for model diagnostics
- Terminal now trims old entries to avoid unbounded growth

## Carried forward from prior fixes
- Safer Auto Debug output validation
- Reconnect + room rejoin recovery
- Host promotion recovery improvements
- Less aggressive WebRTC renegotiation
- Faster-feeling model load path (idle preload + non-blocking preflight)

## Validation performed
- `node --check public/app.js`
- `node --check server.js`

A full browser/WebGPU/P2P runtime verification still needs real-device testing.
