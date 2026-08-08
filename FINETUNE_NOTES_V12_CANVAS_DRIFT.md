SouthStack Studio v12 Canvas Drift Fixes

Key fixes:
- Removed live drag dependence on frame-center reflow by using builderCanvas rect for pointer math.
- Avoided full workspace rerender on pointerdown selection.
- Avoided host-side rerender for ephemeral lock/unlock builder actions.
- Stabilized canvas shell width during drag with stable scrollbar gutter.
- Stopped drag-mode CSS from hiding scrollbars, which could shift the centered stage.
- Left-aligned the builder viewport to prevent visual recenter drift during interaction.

Validation:
- node --check public/app.js
- node --check server.js
- node --check compiler.js
