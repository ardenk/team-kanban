# Flowboard UX improvements (usability only)

## Context

Usability review of the Flowboard kanban app (React + Vite + Supabase). Accessibility and security are out of scope. This review is based on reading the code, not on a signed-in browser session, so visual polish and real-device feel were not assessed.

Suggested order: start with the quick wins, then reordering and search/filters, which are the largest but most valuable changes.

## Quick wins

1. **Optional assignee** *(done, commit fec8260)*: `CardModal.tsx` required an assignee. It now has an "Unassigned" option and still defaults to the current user. No migration was needed, since `cards.assignee` already allows null.
2. **Quick-add and shortcuts**: every card needs the full modal today. Add an inline title-only input per column (Enter creates the card) and Cmd/Ctrl+Enter to save in the card form.
3. **Undo instead of confirm for card delete**: replace the confirmation dialog with an optimistic delete and a "Card deleted · Undo" toast. Keep a stronger confirmation for board deletion.
4. **Make due dates meaningful**: highlight overdue cards in red and cards due soon in amber, show relative text ("Due tomorrow", "3 days overdue"), and add a sort by due date or priority.
5. **Fix the "3 columns" label** in the board breadcrumb. It is constant and tells users nothing. Show the card count instead.

## Larger, most valuable

6. **Reorder within a column and add a "Move to…" menu**: dropping a card only changes its column, and order comes from a timestamp, so moved cards land at the bottom. Add drop-position indicators and a stored order (needs a new migration). HTML5 drag-and-drop does not work on touch devices, so also add a "Move to…" menu on each card.
7. **Search and filters**: add a search box, a "My cards" toggle, and priority and assignee filters in the board header. Filtering can be done client-side.

## Medium

8. **Scannable cards**: show an assignee avatar or initials instead of name plus email, and add a description indicator or short preview.
9. **More informative Boards page**: tiles show only a creation date. Add card counts and last activity, a sort order, rename "My Boards" to "Team boards" (boards are shared), and add a "Create board" button to the empty state.
10. **Protect unsaved edits**: Escape, backdrop click or Cancel silently discards typing in the card form. Warn only when fields have changed.
11. **Fix the sign-up dead end**: anyone can sign up but only invited emails get in. Say so on the Sign up tab, and remember the last-used tab and email.

## Polish

12. Loading skeletons instead of plain "Loading…" text.
13. Success toasts for saves and invites (only errors show today).
14. Briefly highlight cards a teammate just changed via realtime.
15. Keyboard shortcuts: `N` for a new card, `/` for search.
16. Remove the duplicate "Boards" link in the header (the logo already goes there).

## Verification when implementing

- Run the type-check (`npx tsc -b`) after each change.
- Run `npm run dev` and exercise each flow in Chrome with a signed-in test account: create, edit, delete and undo a card; drag between and within columns; filters; empty states.
- Any schema change (item 6) goes in a new `supabase/migrations/` file and is applied to the Flowboard project only after approval.
