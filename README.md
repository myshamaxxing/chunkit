# Task Chunker

A browser extension that breaks big tasks into small, timed chunks.

**Stack:** WXT · React · TypeScript · Tailwind CSS · Chrome Manifest V3

## Run it

```bash
npm install
npm run dev
```

`npm run dev` opens a Chrome window with the extension loaded. It reloads when you save.

AI suggestions need a Claude API key: open the panel, go to **Settings** and paste it there.
Everything else works without one.

To chunk an assignment: select its text on a page, right-click, choose **Send to Task Chunker**.
If you just added a task and its details box is on screen, the text goes there instead of making a new task.

Set **Make my chunks** to the length you want. The AI sizes the work to take about half that, so
the time can be beaten. Double-click any title, chunk, time or assignment text to edit it.

## Test it

```bash
npm test
```

Checks the rules in `src/core/` in under a second. Run it after every change.

```bash
npm run test:browser
```

Builds the extension and clicks through it in a hidden, temporary Chrome. Run it before you commit.
It uses a stand-in for Claude, so it costs nothing and needs no API key.

## Folder map

| Path | What it is |
|---|---|
| `entrypoints/popup/` | Small toolbar popup: quick actions |
| `entrypoints/sidepanel/` | Panel beside the page: chunk list + stopwatch |
| `entrypoints/background.ts` | Service worker: right-click menu, timers, notifications |
| `src/core/` | Plain TypeScript logic (data model, stopwatch, log), reusable later |
| `src/lib/` | Saved data, and the Claude call that suggests chunks |
| `src/ui/` | Components shared by the popup and side panel |
| `src/core/*.test.ts` | Tests for the rules. They read like a list of what the app promises |
| `e2e/` | Tests that use the real extension in Chrome |
| `assets/main.css` | Tailwind entry + the few classes the whole UI uses. Restyle here first |
| `public/icon/` | Placeholder gray icons. Replace with your own, same names and sizes |
| `wxt.config.ts` | Extension name, permissions, build config |

## Version 1 plan

1. Add a big task
2. AI suggests chunks → I pick the ones I'll actually do
3. Stopwatch each chunk
4. Log estimated vs. actual time
