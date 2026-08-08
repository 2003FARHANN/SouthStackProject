# V13 Scrollbar Gutter Fix

Fixed the canvas drift/layout shift bug in `public/style.css` by changing:

```css
.builder-canvas-shell {
  scrollbar-gutter: stable both-edges;
}
```

To:

```css
.builder-canvas-shell {
  scrollbar-gutter: stable;
}
```

Why:
- `both-edges` reserves gutter space on both left and right sides.
- When the scrollbar appears/disappears during drag or right-click interaction, the mirrored left gutter can shift the canvas to the right.
- `stable` keeps the right-side gutter reservation without introducing the mirrored left-side layout shift.

Core project logic was left unchanged.
