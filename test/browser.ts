// Drives a real browser the way a person would: it looks for what can be seen, and clicks and types there. It
// speaks to Edge or Chrome directly, so that no package is needed.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLACES = [
  process.env['BROWSER_PATH'] ?? '',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
export const BROWSER = PLACES.find((path) => path && existsSync(path));

const PATIENCE = 8000;

type Answer = { [name: string]: any };

/** Runs in the page: finds what can be seen and used. */
const HELPERS = `
  window.__seen = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length > 0;
  window.__top = () => document.querySelector('dialog[open]') ?? document.body;
  window.__named = (name) => {
    const clean = (text) => text.replace(/\\s+/g, ' ').trim();
    const all = [...__top().querySelectorAll('button, a, summary, input, select, textarea, label')].filter(__seen);
    const label = (e) => clean(e.getAttribute('aria-label') ?? e.title) || clean(e.textContent);
    const exact = all.filter((e) => clean(e.textContent) === name || label(e) === name);
    return exact[0] ?? all.find((e) => clean(e.textContent).startsWith(name));
  };
  window.__field = (name) => {
    const label = [...__top().querySelectorAll('label')].find((e) => __seen(e) && e.textContent.trim().startsWith(name));
    return label?.control ?? [...__top().querySelectorAll('input, select, textarea')].find((e) => e.ariaLabel === name);
  };
  window.__place = (e) => {
    if (!e || e.disabled || e.ariaDisabled === 'true') return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const r = e.getBoundingClientRect();
    // What still moves cannot be hit.
    const was = window.__was;
    window.__was = { e, x: r.x, y: r.y };
    if (was?.e !== e || was.x !== r.x || was.y !== r.y) return null;
    const [x, y] = [r.x + r.width / 2, r.y + Math.min(r.height / 2, 40)];
    const hit = document.elementFromPoint(x, y);
    return hit && (e.contains(hit) || hit.contains(e)) ? { x, y } : null;
  };`;

/** A connection to the browser or to one of its pages. */
class Control {
  protected heard?: (method: string, params: Answer) => void;
  readonly #socket: WebSocket;
  readonly #waiting = new Map<number, { resolve: (a: Answer) => void; reject: (e: Error) => void }>();
  #last = 0;

  constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.addEventListener('message', ({ data }) => {
      const { id, method, params, result, error } = JSON.parse(String(data));
      if (id) {
        const waiting = this.#waiting.get(id);
        this.#waiting.delete(id);
        if (error) waiting?.reject(new Error(error.message));
        else waiting?.resolve(result);
      } else this.heard?.(method, params);
    });
  }

  static async open<T extends Control>(this: new (socket: WebSocket) => T, address: string): Promise<T> {
    const socket = new WebSocket(address);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve);
      socket.addEventListener('error', reject);
    });
    return new this(socket);
  }

  send(method: string, params: Answer = {}): Promise<Answer> {
    const id = ++this.#last;
    this.#socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.#waiting.set(id, { resolve, reject }));
  }
}

export class Page extends Control {
  /** What went wrong in the page: errors and everything its rules forbid. */
  readonly problems: string[] = [];

  protected override heard = (method: string, params: Answer): void => {
    if (method === 'Runtime.exceptionThrown') {
      this.problems.push(params['exceptionDetails'].exception?.description ?? params['exceptionDetails'].text);
    } else if (method === 'Log.entryAdded' && params['entry'].level === 'error') {
      this.problems.push(`${params['entry'].text} ${params['entry'].url ?? ''}`);
    } else if (method === 'Runtime.consoleAPICalled' && params['type'] === 'error') {
      this.problems.push(params['args'].map((a: Answer) => a['description'] ?? a['value']).join(' '));
    }
  };

  static async start(address: string): Promise<Page> {
    const page = await Page.open(address);
    await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable'].map((name) => page.send(name)));
    // Several pages are used at once, and each has to behave like the one in front.
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: HELPERS });
    // SLOW=4 makes this computer like those of GitHub: slow, and without a graphics card.
    if (process.env['SLOW']) await page.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env['SLOW']) });
    return page;
  }

  async eval<T>(expression: string): Promise<T> {
    const params = { expression, returnByValue: true, awaitPromise: true };
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', params);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  /** Waits until the expression gives something, and gives it. */
  async until<T>(expression: string, what: string): Promise<T> {
    const end = Date.now() + PATIENCE;
    for (;;) {
      const value = await this.eval<T>(expression).catch(() => null);
      if (value) return value;
      if (Date.now() > end) {
        const text = await this.text().catch(() => '');
        await this.picture(`failed-${Date.now()}`);
        throw new Error(`${what} does not turn up. The page says:\n${text}\n${this.problems.join('\n')}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  async go(address: string): Promise<void> {
    await this.send('Page.navigate', { url: address });
    await this.until(`document.readyState === 'complete' && document.querySelector('main')`, address);
  }

  text(): Promise<string> {
    return this.eval('document.body.innerText');
  }

  async sees(...texts: string[]): Promise<void> {
    for (const text of texts) {
      const found = `document.body.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(text)})`;
      await this.until(found, `"${text}"`);
    }
  }

  async missesNow(text: string): Promise<void> {
    await this.until(`!document.body.innerText.includes(${JSON.stringify(text)})`, `A page without "${text}"`);
  }

  async #clickOn(expression: string, what: string, clicks = 1): Promise<void> {
    const { x, y } = await this.until<{ x: number; y: number }>(`__place(${expression})`, what);
    const mouse = { x, y, button: 'left', clickCount: clicks };
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse });
  }

  /** Clicks what has this name. */
  click(name: string): Promise<void> {
    return this.#clickOn(`__named(${JSON.stringify(name)})`, `Something to click with the name "${name}"`);
  }

  /** Clicks into the field, takes out what is there and types. */
  async fill(field: string, text: string): Promise<void> {
    await this.#clickOn(`__field(${JSON.stringify(field)})`, `The field "${field}"`);
    await this.press('a', 2);
    if (text) await this.send('Input.insertText', { text });
    else await this.press('Delete');
  }

  /** Chooses a file, as someone does in the window of the system. */
  async attach(field: string, path: string): Promise<void> {
    const params = { expression: `__field(${JSON.stringify(field)})` };
    await this.until(`!!${params.expression}`, `The field "${field}"`);
    const { result } = await this.send('Runtime.evaluate', params);
    await this.send('DOM.setFileInputFiles', { files: [path], objectId: result.objectId });
  }

  /** Files that the page saves go into this folder. */
  async saveTo(folder: string): Promise<void> {
    await this.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
  }

  async holds(field: string, text: string): Promise<void> {
    const found = `__field(${JSON.stringify(field)})?.value === ${JSON.stringify(text)}`;
    await this.until(found, `The field "${field}" with ${text}`);
  }

  value(field: string): Promise<string> {
    return this.until(`__field(${JSON.stringify(field)})?.value`, `The field "${field}"`);
  }

  async choose(field: string, option: string): Promise<void> {
    await this.until(
      `(() => { const e = __field(${JSON.stringify(field)});
        const o = [...(e?.options ?? [])].find((o) => o.textContent.trim() === ${JSON.stringify(option)});
        if (!o) return false; e.value = o.value; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`,
      `The choice "${option}" of "${field}"`,
    );
  }

  /** `modifiers`: 2 is Ctrl and 8 Shift. */
  async press(key: string, modifiers = 0): Promise<void> {
    const codes: { [key: string]: number } = { Enter: 13, Escape: 27, Tab: 9, Delete: 46, a: 65 };
    const text = key === 'Enter' && !modifiers ? '\r' : undefined;
    const commands = key === 'a' && modifiers === 2 ? ['selectAll'] : [];
    const params = { key, code: key === 'a' ? 'KeyA' : key, windowsVirtualKeyCode: codes[key], modifiers, text, commands };
    await this.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...params });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
  }

  /** Saves a picture, if a folder for them is wanted. */
  async picture(name: string): Promise<void> {
    const folder = process.env['PICTURES'];
    if (!folder) return;
    await this.eval('Promise.allSettled(document.getAnimations().map((fading) => fading.finished)).then(() => 1)');
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(folder, `${name}.png`), Buffer.from(data, 'base64'));
  }

  /** Text that is hard to read on its background, and controls without a name. */
  faults(): Promise<string[]> {
    return this.eval(`(async () => {
      // Colors fade when the theme changes.
      await Promise.allSettled(document.getAnimations().map((fading) => fading.finished));
      const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
      const rgba = (color) => {
        canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1);
        return [...canvas.getImageData(0, 0, 1, 1).data];
      };
      const light = (c) => {
        const [r, g, b] = c.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const behind = (e) => {
        for (; e; e = e.parentElement) {
          const color = rgba(getComputedStyle(e).backgroundColor);
          if (color[3] === 255) return color;
        }
        return [255, 255, 255, 255];
      };
      const faults = new Set();
      const walk = document.createTreeWalker(__top(), NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const e = walk.currentNode.parentElement;
        if (!walk.currentNode.data.trim() || !__seen(e) || e.closest('.unseen, :disabled, [aria-disabled=true], option')) continue;
        const [a, b] = [light(rgba(getComputedStyle(e).color)), light(behind(e))].sort((x, y) => y - x);
        const ratio = (a + 0.05) / (b + 0.05);
        if (ratio < 4.5) faults.add(ratio.toFixed(2) + ' ' + e.tagName + '.' + e.className + ' ' + e.textContent.slice(0, 40));
      }
      for (const e of __top().querySelectorAll('button, input, select, textarea')) {
        const name = e.ariaLabel || e.title || e.textContent.trim() && e.tagName === 'BUTTON' || e.labels?.length;
        if (__seen(e) && !name) faults.add('no name: ' + e.outerHTML.slice(0, 120));
      }
      for (const e of [document.documentElement, document.querySelector('main')]) {
        if (e.scrollWidth > e.clientWidth) faults.add('this is wider than its place: ' + e.tagName);
      }
      return [...faults];
    })()`);
  }
}

/** Starts a browser of its own, with nothing from the browser that the person uses. */
export async function startBrowser(): Promise<{ page: () => Promise<Page>; stop: () => Promise<void> }> {
  const folder = mkdtempSync(join(tmpdir(), 'geethdb-browser-'));
  const quiet = ['--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-sync'];
  const more = ['--disable-component-update', '--disable-extensions', '--window-size=1360,860', '--hide-scrollbars'];
  // Browsers slow down what is in the background, and here only one window can be in front.
  const awake = ['background-timer-throttling', 'renderer-backgrounding', 'backgrounding-occluded-windows'];
  more.push(...awake.map((name) => `--disable-${name}`));
  // The builders of GitHub have no mouse, and pages look at that. The numbers are those of Chrome: it can hover, and
  // points at things precisely.
  const mouse = { primaryHoverType: 2, availableHoverTypes: 2, primaryPointerType: 4, availablePointerTypes: 4 };
  more.push(`--blink-settings=${Object.entries(mouse).map(([name, value]) => `${name}=${value}`).join(',')}`);
  if (process.env['SLOW']) more.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${folder}`, ...quiet, ...more];
  const browser = spawn(BROWSER!, [...args, 'about:blank'], { stdio: 'ignore' });
  const ended = new Promise((resolve) => browser.on('exit', resolve));
  const file = join(folder, 'DevToolsActivePort');
  const end = Date.now() + 20_000;
  while (!existsSync(file) || !readFileSync(file, 'utf8').includes('\n')) {
    if (Date.now() > end) throw new Error('the browser does not start');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const [port, path] = readFileSync(file, 'utf8').split('\n');
  const control = await Control.open(`ws://127.0.0.1:${port}${path}`);
  return {
    async page() {
      const { targetId } = await control.send('Target.createTarget', { url: 'about:blank', newWindow: true });
      return Page.start(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
    },
    async stop() {
      void control.send('Browser.close');
      const timer = setTimeout(() => browser.kill(), 5000);
      await ended;
      clearTimeout(timer);
      rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}
