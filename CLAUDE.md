# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Task Chunker is a Chrome MV3 extension (WXT, React, TypeScript, Tailwind) for people with ADHD: a to-do list whose tasks can be broken into small chunks. See `README.md` for the user-facing behavior and folder map.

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
- **Stopwatch:** no ticking state is saved. Chunks and tasks store `loggedMs` plus `runningSince`, and `elapsedMs` in `src/core/stopwatch.ts` derives the rest. Only one runs at a time, and starting one stops all others. A task's own stopwatch only runs while it has no chunks.
- **"Still working on this?"** is derived too: `checkAtMs` is the time spent at which to ask (60 minutes after starting or answering), and `elapsedMs` never counts more than 10 minutes past it.
- **Finished tasks are locked** inside the rules: change tasks through `updateTask`, `updateChunk` or `mapWatches`, which skip finished ones. `undo` is on a task only while finishing can be undone.
- **Start, pause and finish** from the UI through `src/lib/actions.ts`, which also keeps the shared "Done!" message right.
- **Background worker:** Chrome kills it when idle, so it must hold no in-memory state. It re-derives its alarms (still working, pause) whenever tasks change.

### Importing tasks

One short line typed in `AddTask` becomes a task directly. Any other text (pasted, a `.txt` file, or sent from a page) is saved in `importsItem`, and nothing joins the list until the user picks from it. The rules are in `src/core/imports.ts`.

`ImportReview.tsx` in the side panel looks through one import at a time. `found: null` means it still has to be looked through: by `src/lib/findTasks.ts`, or by `splitLines` without an API key. A Web Lock per import stops two windows' panels paying for the same text twice.

Right-click "Send to Task Chunker" spans `entrypoints/background.ts`, `src/lib/detailsTarget.ts` and the side panel:

1. The worker opens the side panel before awaiting any storage, because Chrome only allows it right after the user's click. The popup looks up its window id early for the same reason.
2. If a task's details box is on screen in that window, the text goes there through `addedTextItem`. The panel signals this by holding a Web Lock named with the window and task ids, which the browser releases if the panel closes.
3. Otherwise it is saved as an import, and `openRequestItem` tells that window's panel to show the list, where the review is.

`titleSettled` controls naming: a task made by keeping a whole text as one starts with its heading or opening words, which the AI may replace once when it suggests chunks. A title the user wrote or picked is never replaced.

### Lenses

Lenses are defined in `src/core/lenses.ts`, switched on through `lensesItem`, and all off at first. What a lens marks is an optional field on the task or chunk (`TaskTags`, `ChunkTags`), so a new one needs no upgrade of saved tasks. `groupTasks` arranges the list for each view, and `TaskTagControls.tsx` has the controls.

Choices for a day are saved with that day's name and ignored on any other, so nothing has to run at midnight.

### AI suggestions

`src/lib/claude.ts` calls Claude directly from the side panel with the user's own API key. Errors it throws have messages meant to be shown to the user. `findTasks.ts`, `suggest.ts`, `pickStars.ts`, `findKinds.ts` and `quest.ts` hold the prompts, and `aiTags.ts` the tags asked for with every found task and suggested chunk. 

When suggesting chunks, the AI returns a title and chunk titles, and decides how many suit the task. "Chunk more" uses the same call for the unfinished chunks: the ideas are saved with `replacing`, the ids they would replace, and nothing changes until the user accepts. Time on replaced chunks moves to the task's own `loggedMs`.

Nothing in the app sets a target time. That is on purpose. The one comparison is a speedrun, which the user picks, against their own last time on that kind of work.

### Boring flag

`src/core/boring.ts` has the rules and `Boring.tsx` the flag and remedies. Quest mode replaces `title` and keeps the original in `plainTitle`, so anything sent to the AI must use `plainTitle(item)`. "Shrink it" is `suggestChunks` with `split` and `tiny`, and ends in the same review as "Chunk more".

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
