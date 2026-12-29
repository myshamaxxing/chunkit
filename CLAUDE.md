# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Task Chunker is a Chrome MV3 extension (WXT, React, TypeScript, Tailwind) that breaks big tasks into small, timed chunks. It is designed for people with ADHD. See `README.md` for the user-facing behavior and folder map.

## Commands

```bash
npm run dev            # Chrome window with the extension loaded, reloads on save
npm run compile        # type-check (there is no linter)
npm test               # rules in src/core, under a second; run after every change
npm run test:browser   # builds, then drives the real extension in headless Chrome; run before committing

# One file, or one test by name
npx vitest run --project rules src/core/tasks.test.ts
npx vitest run --project rules -t "part of the test name"

# One browser test. Vitest tests the build in .output/chrome-mv3, so rebuild first
npm run build && npx vitest run --project browser e2e/editing.test.ts
```

`tsconfig.json` extends the generated `.wxt/tsconfig.json`. If it is missing, run `npx wxt prepare` (`npm install` does this too).

## Architecture

**The popup, side panel and background worker never message each other.** They share state only through browser storage items defined in `src/lib/store.ts`; pages subscribe with `useStored`, the worker with `item.watch`.

- **Changing tasks:** every change is a pure function in `src/core/tasks.ts` (old list in, new list out), applied with `changeTasks(...)`. Never call `tasksItem.setValue` directly: `changeTasks` holds a Web Lock so contexts don't overwrite each other.
- **`src/core/` stays plain TypeScript**, with no React or extension APIs. Functions there that depend on the time take `now` as an argument.
- **Saved data:** when the shape of a saved task changes, raise the `version` of `tasksItem` and add an upgrade to `src/core/migrate.ts`.
- **Stopwatch:** no ticking state is saved. Chunks and big tasks store `loggedMs` plus `runningSince`, and `elapsedMs` in `src/core/stopwatch.ts` derives the rest. Only one runs at a time, and starting one stops all others. A big task's own stopwatch only runs while it has no chunks.
- **"Still working on this?"** is derived too: `checkAtMs` is the time spent at which to ask, and `elapsedMs` never counts more than 10 minutes past it.
- **Finished big tasks are locked** inside the rules: change tasks through `updateTask`, `updateChunk` or `mapWatches`, which skip finished ones. `undo` is on a task only while finishing can be undone.
- **Start and finish** from the UI through `src/lib/actions.ts`, which also keeps the shared "Done!" message right.
- **Background worker:** Chrome kills it when idle, so it must hold no in-memory state. It re-derives its alarms (time is up, still working, pause) whenever tasks change.

### Right-click "Send to Task Chunker"

This flow spans `entrypoints/background.ts`, `src/lib/detailsTarget.ts`, and the side panel's `App.tsx` and `TaskView.tsx`:

1. The worker opens the side panel before awaiting any storage, because Chrome only allows it right after the user's click. The popup looks up its window id early for the same reason.
2. If a task's details box is on screen in that window, the text goes there through `addedTextItem`. The panel signals this by holding a Web Lock named with the window and task ids, which the browser releases if the panel closes.
3. Otherwise a new task is made, and `openRequestItem` tells that window's panel to open it and suggest chunks automatically.

`titleSettled` controls naming: a task made from a description (selected on a page, or pasted into the add box) starts with its heading or opening words as a provisional title, which the AI may replace once. A title the user wrote is never replaced.

### AI suggestions

`src/lib/suggest.ts` calls Claude directly from the side panel with the user's own API key. Errors it throws have messages meant to be shown to the user. The AI returns a title, chunk titles, which chunk is final and, only with mixed lengths, a time limit per chunk; otherwise every time limit is the user's chosen chunk length. The prompt sizes the work to a target share of the limit (`src/core/targetShare.ts`, 50% at first) on purpose, so the time can be beaten.

## Browser tests

Import `test` from `e2e/fixture.ts`: it gives each test a fresh extension and fails on uncaught page errors. `e2e/app.ts` has the page helpers, which find elements by visible text and aria-label, so changing UI wording can break tests. Use `fakeClaude` there instead of the real API. These tests need Chrome installed.

## Styling

The look is a deliberate placeholder built from a few classes in `assets/main.css` (`btn`, `input`, `box`, `row`, `stack`, `muted`, `editable`). Restyle there first rather than in components.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `myshamaxxing/chunkit`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels, each named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
