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

Type a short title to add a big task, or paste a whole description (an assignment, a PRD, an email):
the app then finds the title itself and suggests chunks right away.

To chunk something on a page: select its text, right-click, choose **Send to Task Chunker**.
If you just added a task and its details box is on screen, the text goes there instead of making a new task.

Set **Make my chunks** to the length you want, or choose **Mixed lengths** to let the AI give each
chunk its own time limit. Chunks start out sized to take about half their limit, so the time can be
beaten, and come closer to it as you keep beating them. Double-click any title, chunk, time or details to edit it.

A big task can be timed without chunks too. It finishes when its **final chunk** is done (such as
handing it in), or when every chunk is. Finished big tasks move to the **Log**.

If a stopwatch runs far too long, the app asks "Still working on this?" and pauses it after 10
minutes without an answer.

### Use it without `npm run dev`

`.output/chrome-mv3-dev` only works while `npm run dev` is running; otherwise its panel is blank.
For everyday use, run `npm run build`, then load `.output/chrome-mv3` in `chrome://extensions`
(Developer mode, **Load unpacked**). Chrome treats it as a separate extension, so its tasks and API
key are separate too.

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
4. Log each big task's progress and time spent
