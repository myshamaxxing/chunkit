// Opens the built extension in a hidden, temporary Chrome, for the browser tests.
// Your own Chrome, tasks and API key are never touched.
import { fileURLToPath } from 'node:url';
import puppeteer, { type Page } from 'puppeteer-core';

const EXTENSION = fileURLToPath(new URL('../.output/chrome-mv3', import.meta.url));

// Exists inside the extension's pages, where the evaluate() callbacks run.
declare const chrome: any;

export async function openApp() {
  const browser = await puppeteer.launch({
    channel: 'chrome',
    headless: true,
    enableExtensions: [EXTENSION],
  });
  try {
    const target = await browser.waitForTarget(
      (t) => t.type() === 'service_worker' && t.url().endsWith('background.js'),
      { timeout: 15_000 },
    );
    const background = (await target.worker())!;
    const pageErrors: string[] = [];

    const open = async (file: string) => {
      const page = await browser.newPage();
      page.on('pageerror', (e) => pageErrors.push(String(e)));
      page.on('dialog', (d) => d.accept());
      await page.setViewport({ width: 380, height: 700 });
      await page.goto(new URL(file, target.url()).href);
      await page.waitForSelector('h1');
      return screen(page);
    };

    const panel = await open('sidepanel.html');
    return {
      panel,
      pageErrors,
      openPopup: () => open('popup.html'),
      close: () => browser.close(),

      /** Same event Chrome sends when the right-click item is chosen. */
      async sendSelection(text: string) {
        const windowId = await panel.page.evaluate(async () => (await chrome.windows.getCurrent()).id);
        await background.evaluate(
          (selectionText, windowId) =>
            chrome.contextMenus.onClicked.dispatch({ menuItemId: 'chunk-selection', selectionText }, { windowId }),
          text,
          windowId,
        );
      },

      saveTasks: (tasks: unknown[]) =>
        background.evaluate((tasks) => chrome.storage.local.set({ tasks }), tasks),
      saved: (key: string): Promise<any> =>
        background.evaluate(async (key) => (await chrome.storage.local.get(key))[key], key),
      /** As if the tasks were saved by an older version of the app. */
      forgetVersion: () => background.evaluate(() => chrome.storage.local.remove(['tasks$', 'tasksBeforeV3'])),
      saveApiKey: () => background.evaluate(() => chrome.storage.local.set({ apiKey: 'test-key' })),
      notifications: async (): Promise<number> =>
        Object.keys(await panel.page.evaluate(() => chrome.notifications.getAll())).length,
    };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

/** What a person can do on a page: read, click, type. */
function screen(page: Page) {
  const has = (text: string, wanted: boolean) =>
    page
      .waitForFunction((t, w) => document.body.innerText.includes(t) === w, { timeout: 8000, polling: 100 }, text, wanted)
      .catch(async () => {
        const shown = await page.evaluate(() => document.body.innerText);
        throw new Error(`Expected ${wanted ? 'to see' : 'not to see'} "${text}". The page showed:\n${shown}`);
      });

  return {
    page,
    sees: (text: string) => has(text, true),
    doesNotSee: (text: string) => has(text, false),
    click: (button: string) =>
      page.locator(`::-p-xpath(//button[normalize-space()="${button}"])`).setTimeout(8000).click(),
    /** Tick or untick the box with this label. */
    tick: (label: string) => page.locator(`input[type=checkbox][aria-label="${label}"]`).setTimeout(8000).click(),

    /** Pick from the first drop-down with this label. */
    async choose(label: string, value: string) {
      await page.waitForSelector(`select[aria-label="${label}"]`, { timeout: 8000 });
      await page.select(`select[aria-label="${label}"]`, value);
    },

    openTask: () => page.locator('::-p-xpath(//li//button[normalize-space()="Open"])').setTimeout(8000).click(),

    /** All at once, line breaks included, like pasting. */
    async paste(label: string, text: string) {
      const box = await page.waitForSelector(`::-p-aria([name="${label}"])`, { timeout: 8000 });
      await box!.focus();
      await page.keyboard.sendCharacter(text);
    },

    /** Replace what is in the box with this label. */
    async fill(label: string, text: string) {
      const box = await page.waitForSelector(`::-p-aria([name="${label}"])`, { timeout: 8000 });
      await box!.focus();
      await box!.evaluate((el) => (el as HTMLInputElement).select());
      await page.keyboard.type(text);
    },

    async doubleClickAndType(current: string, text: string) {
      await page
        .locator(`::-p-xpath(//*[@role="button"][normalize-space()="${current}"])`)
        .setTimeout(8000)
        .click({ count: 2 });
      await page.waitForFunction(() => document.activeElement?.matches('input, textarea'));
      await page.evaluate(() => (document.activeElement as HTMLInputElement).select());
      await page.keyboard.type(text);
    },
  };
}

type Reply =
  | { title: string; chunks: { title: string; kind?: string }[] }
  | { picks: number[] }
  | { mission: string }
  | { tasks: ({ title: string; details: string } | { number: number; kind: string })[] }
  | { status: number };

/** Stands in for Claude, so tests are free and never use the network. Returns the messages sent. */
export async function fakeClaude(page: Page, reply: Reply) {
  const sent: string[] = [];
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    if (!request.url().startsWith('https://api.anthropic.com')) return request.continue();
    if (request.method() === 'OPTIONS') return request.respond({ status: 200, headers });

    sent.push(JSON.parse(request.postData()!).messages[0].content);
    const failed = 'status' in reply;
    return request.respond({
      status: failed ? reply.status : 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(
        failed
          ? { type: 'error', error: { type: 'error', message: 'nope' } }
          : {
              id: 'msg', type: 'message', role: 'assistant', model: 'fake', stop_reason: 'end_turn',
              usage: {}, content: [{ type: 'text', text: JSON.stringify(reply) }],
            },
      ),
    });
  });
  return sent;
}
