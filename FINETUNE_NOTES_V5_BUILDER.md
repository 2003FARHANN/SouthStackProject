SouthStack V5 Builder Finetune

Added:
- Collaborative drag-and-drop UI Builder mode
- Host-authoritative shared builder state to reduce peer conflicts
- Builder component locks with expiry
- Builder prompt-to-layout generation using the local browser model
- Reference image upload, palette extraction, and collaborative canvas overlay
- Save builder output as HTML or JSON into the project file tree
- Sync builder state through room snapshots and peer relays

Files changed:
- public/index.html
- public/style.css
- public/app.js
- server.js

Notes:
- The prompt-to-UI flow uses the browser model, so quality depends on the model loaded on that laptop.
- Reference images are used for collaborative tracing and palette guidance. Full vision-level image understanding still depends on having a multimodal model.
