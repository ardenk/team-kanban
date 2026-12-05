# Accessibility plan (WCAG 2.2 AA)

Findings from a code review of the UI, ordered into phases. Contrast ratios were computed from the
tokens in `src/styles/tokens.css`. Nothing here has been checked with an automated scanner or a screen
reader yet; that is Phase 6.

## Status

| Phase | Scope | Status |
|---|---|---|
| 1 | Keyboard-operable cards (C1, C3, M5) | Done (`49724fd`) |
| 2 | Dialog and menu behaviour (C2, S3) | Done (`49724fd`) |
| 3 | Colour and contrast tokens (S1, S2, S6, M1) | Planned |
| 4 | Announcements, titles, focus on navigation (S4, M3, M4, M8) | Planned |
| 5 | Targets and user preferences (S5, M2, M6, M7, M9) | Planned |
| 6 | Verification and regression guards | Planned |

## Phase 1 and 2 (done)

- Cards are list items with a real title button, a "Move to…" menu and a Status field in the card form,
  so moving a card no longer needs a drag (2.1.1, 2.5.7, 4.1.2). Moves are announced through a live region.
- `Modal` renders in a portal, traps Tab, makes `#root` inert and locks scroll. `Menu` follows the
  menu-button pattern (arrows, Home/End, type-ahead, Escape/Tab, focus return).

## Phase 3: Colour and contrast tokens

Mostly edits to `src/styles/tokens.css`, so it improves every screen at once.

- **S1, 1.4.11.** `--color-border` is 10% black / 12% white, about 1.26:1 against the surface. Split it into
  `--color-border-subtle` (decorative dividers) and `--color-border-control` (inputs, cards, secondary
  buttons, unselected segments, user-menu trigger) at 3:1 or better.
- **S2, 1.4.3.** Fix text that is under 4.5:1:
  - Low-priority badge text, 3.81:1 (light)
  - Muted text on the column background, 4.35:1
  - Success green, 4.37:1
  - Danger text on the banner, 4.49:1
  - Muted text on the focus fill, 3.89:1
  - White on the avatar indigo, 4.47:1
- **S6, 2.4.7 / 1.4.11 / 2.4.11.** Inputs remove the outline and rely on a pale fill (about 1.2:1) plus a 1px
  border change. Give focus a 3:1 indicator (2px border or the standard ring). Check rings aren't clipped
  by `overflow` containers on the board.
- **M1, 1.4.1.** Add a non-colour cue to errors ("Error:" prefix or icon). Priority already has a text label.
- Add a script that checks token pairs against WCAG thresholds and run it in CI.

Done when: every text/background pair is at least 4.5:1 and every control boundary and focus indicator at
least 3:1, in light and dark, enforced by the script.

## Phase 4: Announcements, titles and focus on navigation

- **S4, 4.1.3 / 2.4.2.** Set `document.title` per route ("My Boards – Flowboard", "{board} – Flowboard").
  On route change move focus to the page `<h1>`. Make loading text `role="status"`. Announce teammate
  changes that arrive over Realtime (card added, moved, deleted) through the existing `useAnnounce`.
- **M3, 3.3.1 / 3.3.3.** On submit error, focus the first invalid field or the alert, and link errors to the
  field with `aria-describedby`. Cover `AuthScreen`, `ResetPassword` (password mismatch on the confirm
  field), `TeamModal` and `BoardFormModal`.
- **M4, 4.1.2 / 1.3.1.** The Password / Magic link / Sign up control looks like tabs but is toggle buttons.
  Either implement `tablist`/`tab`/`tabpanel` or present it as a radio group. Announce the view change and
  keep focus sensible when the form swaps.
- **M8, 2.4.1 / 1.3.1.** Add a "Skip to main content" link. Hide the breadcrumb "/" from assistive tech. Don't
  render an empty `<h1>` while the board loads. Keep the logo link's accessible name aligned with its
  visible text (2.5.3).

Done when: a screen reader announces page changes and async results without sighted cues, and every form
error is reachable and attached to its field.

## Phase 5: Targets and user preferences

- **S5, 2.5.8.** Make every control at least 24x24px (44px on touch). The link-style small buttons ("Add card",
  "Delete card", "Forgot password?", "Move to…") are text height with no padding, and `IconButton` is 20px
  with margin tricks. Use `min-height` / padding, and `@media (pointer: coarse)` for the larger size.
- **M2, 1.3.1 / 3.3.2.** Don't rely on `title` for meaning (theme segments, `IconButton`). Use visible text or
  `aria-describedby`.
- **M6, 1.4.11 / 2.3.3.** Add `prefers-reduced-motion`, `forced-colors: active` (borders, focus, and the
  CSS-mask `Icon` need system colours) and `prefers-contrast: more`.
- **M7, 1.4.4 / 1.4.10.** Move font-size tokens from `px` to `rem`. Test at 200% and 400% zoom and 320px
  width, including modals (`max-height: calc(100vh - ...)`) and the horizontally scrolling board.
- **M9, 1.3.5.** Add `autocomplete="name"` on display-name fields.

Done when: all targets meet 24px, and the app is usable at 400% zoom, in forced-colors mode and with
reduced motion.

## Phase 6: Verification and regression guards

- Run axe (fix the Axe MCP connection, or use `@axe-core/playwright` or `vitest-axe`) over every screen and
  modal state, in both themes.
- Add a test runner (`vitest` + Testing Library) with tests for the Phase 2 behaviour: modal focus trap and
  focus return, menu keyboard handling, card Move menu.
- Add `eslint-plugin-jsx-a11y`.
- Manual passes: keyboard only, VoiceOver + Safari, NVDA + Firefox, 200% / 400% zoom, forced colours,
  reduced motion.
- Record the outcome and known gaps in `ACCESSIBILITY.md`.
