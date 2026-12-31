# Task Chunker

A browser extension for people with ADHD: a to-do list that can break any task into small chunks.

**Stack:** WXT · React · TypeScript · Tailwind CSS · Chrome Manifest V3

## Run it

```bash
npm install
npm run dev
```

`npm run dev` opens a Chrome window with the extension loaded. It reloads when you save.

AI suggestions need a Claude API key: open the panel, go to **Settings** and paste it there.
Everything else works without one.

The main screen is a to-do list. Add tasks in any of these ways:

- **Type** one line and press Enter.
- **Paste** a list, an email, notes or an assignment.
- **Upload** a `.txt` file.
- **From a page:** select text, right-click, choose **Send to Task Chunker**. If a task's details box is
  on screen, the text goes there instead.

Longer text goes to the AI, which finds the tasks in it, and you pick which ones to keep. Without an
API key, each line becomes a task to pick from.

Chunking is optional: open a task and choose **Suggest chunks**, or add chunks yourself. The AI decides
how many chunks suit the task. If they still feel too big, **Chunk more** breaks the unfinished ones
into smaller pieces. Double-click any title, chunk or details to edit it.

The stopwatch only counts up. There are no time limits, and nothing to beat unless
you choose a speedrun.

**Settings** has optional lenses, all off at first. Switch on only what helps:

- **Priority matrix:** sorts tasks by urgent and important.
- **80/20:** the AI stars the few tasks or chunks that matter most.
- **1-3-5:** a Today view with room for 1 big, 3 medium and 5 small tasks. It empties overnight.
- **Time batching:** puts similar tasks together, such as all your emails.
- **Time blocking:** puts tasks in the morning, afternoon or evening, without clock times. It empties overnight too.
- **2-minute rule:** keeps tiny tasks and chunks in a Quick wins pile.
- **Flowtime:** when you stop, suggests a break that fits how long you worked.

If something is boring, flag it with 🥱 and pick a remedy, or none:

- **Quest mode:** the AI rewrites it as a fun mission. You can switch back.
- **Speedrun:** race your own last time on the same kind of work.
- **Pair it:** do it with something nice, such as music or a snack.
- **Shrink it:** the AI splits off even tinier first steps.

The one you pick most is offered first.

A task can be timed without chunks too. Mark it done whenever you like, or finish its last chunk.
Finished tasks move to the **Log**, which can also show unfinished ones.

After an hour on the stopwatch, the app asks "Still working on this?" and pauses it after 10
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
| `entrypoints/sidepanel/` | Panel beside the page: to-do list, one task, log, settings |
| `entrypoints/background.ts` | Service worker: right-click menu, "Still working on this?" |
| `src/core/` | Plain TypeScript logic (data model, imports, stopwatch, log), reusable later |
| `src/lib/` | Saved data, and the Claude calls that find tasks and suggest chunks |
| `src/ui/` | Components shared by the popup and side panel |
| `src/core/*.test.ts` | Tests for the rules. They read like a list of what the app promises |
| `e2e/` | Tests that use the real extension in Chrome |
| `assets/main.css` | Tailwind entry + the few classes the whole UI uses. Restyle here first |
| `public/icon/` | Placeholder gray icons. Replace with your own, same names and sizes |
| `wxt.config.ts` | Extension name, permissions, build config |

## Plan

1. A to-do list, with importing and review (done)
2. Chunking without time limits, sized to each task, and "Chunk more" (done)
3. Optional lenses, switched on in Settings: what to do (done), when to do it (done), how to work (done)
4. A "boring" flag with ways to make the work easier to face (done)
