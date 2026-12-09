# Backlog

Technical debt and future improvements tracked here.

## DEBT

_No open items._ DEBT-001 (snapshot shape drift masked by `as any` in `main.ts::hydrateStores`) and DEBT-002 (`CardDebt.dueDate` vs `CardSchema`) were resolved: `snapshotsStore` now reuses the Zod `Snapshot` type and `hydrateStores` goes through `useAppState().applyAppState` with no cast (ADR-4, 20260609-dashboard-fintech-redesign); `CardSchema.dueDate` is an ISO date string since V3, matching the store (option B).
