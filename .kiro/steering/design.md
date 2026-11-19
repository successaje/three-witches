---
inclusion: fileMatch
fileMatchPattern: ["apps/**/*.tsx", "apps/**/*.css", "apps/**/*.html", "coven/ui/**"]
---

# Design

Build every screen from the design system below. Take tokens from `coven/ui/tokens.css` and never hard-code a colour, size or duration. When a screen needs something the system doesn't cover, add it to `docs/DESIGN_SYSTEM.md` first, then build it.

Before calling a screen done:
- Screenshot it with Playwright at 390, 768 and 1280 wide, in both themes.
- Check its empty, loading, error and partial states.
- Tab through it with the keyboard.

The approved screenshots are in `docs/design/screens/`. When building a screen, ask for its image to be attached to the chat. Its behaviour is described here:

#[[file:docs/design/README.md]]

#[[file:docs/DESIGN_SYSTEM.md]]
