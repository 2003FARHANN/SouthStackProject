# SouthStack Studio — V9 Canvas Pro

This build focuses on the UI Builder canvas behavior and studio workspace feel.

## Builder canvas fixes
- Switched the canvas scaling model so the layout box uses scaled dimensions instead of centering a transformed full-size frame.
- This removes the previous jitter / horizontal drift behavior where the canvas could appear to move right while dragging.
- The scaled width/height are now reflected in the viewport layout variables.

## Dragging improvements
- Added pointer capture and explicit preventDefault() during builder drag/resize.
- Added live preview updates directly on the dragged node for smoother movement.
- Reduced full collaborative sync spam during drag with a throttled push interval and a forced final sync on pointer-up.
- Added a dragging state class to reduce transition jitter while moving components.

## Studio workspace tweaks
- Builder now enters in focus/studio mode on first open for a canvas-first feel.
- Monaco and terminal remain hidden in studio builder mode.
- Canvas shell uses overscroll containment and stronger full-workspace presentation.

## Validation
- public/app.js syntax check passed.
- server.js syntax check passed.
