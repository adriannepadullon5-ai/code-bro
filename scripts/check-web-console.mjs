#!/usr/bin/env node
/**
 * Headless-browser console check for the exported web build.
 *
 * Exports Expo web, serves the static output, then visits every screen and
 * exercises the drawer and top bar in Chromium. Any console.error / warning /
 * uncaught exception fails the check and its full text is printed. DOM
 * assertions also catch the two original web regressions (leaked `accessible`
 * attribute and nested buttons) in the production build, where React strips
 * its development-only warnings.
 *
 * Usage:
 *   node scripts/check-web-console.mjs
 *   node scripts/check-web-console.mjs --base-url http://localhost:19006
 *   CHROME_PATH=/path/to/chromium node scripts/check-web-console.mjs
 */
import { spawn, spawnSync } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const projectRoot = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const baseUrlIndex = args.indexOf('--base-url');
const providedBase = baseUrlIndex === -1 ? null : args[baseUrlIndex + 1];
if (baseUrlIndex !== -1 && !providedBase) {
  console.error('--base-url needs a value');
  process.exit(2);
}

const chromiumPath =
  process.env.CHROME_PATH ||
  ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(existsSync);
if (!chromiumPath) {
  console.error('No Chromium found. Set CHROME_PATH to a Chromium/Chrome executable.');
  process.exit(2);
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const tempRoot = mkdtempSync(join(tmpdir(), 'codebro-web-console-'));
let server;
let chrome;
let ws;
let base = providedBase;
const messages = [];
const failures = [];

function cleanup() {
  try {
    ws?.close();
  } catch {}
  try {
    chrome?.kill('SIGKILL');
  } catch {}
  try {
    server?.close();
  } catch {}
  try {
    rmSync(tempRoot, { recursive: true, force: true });
  } catch {}
}

async function exportAndServe() {
  const outDir = join(tempRoot, 'web-export');
  const result = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['expo', 'export', '--platform', 'web', '--output-dir', outDir],
    {
      cwd: projectRoot,
      stdio: 'inherit',
      env: {
        ...process.env,
        EXPO_PUBLIC_BACKEND_MODE: 'demo',
        // Deterministic local fixtures for the screenshot build. No real
        // credentials are read, printed or written to the repository.
        EXPO_PUBLIC_DEMO_EMAIL: 'demo@codebro.test',
        EXPO_PUBLIC_DEMO_PASSWORD: 'DemoPass123!',
      },
    },
  );
  if (result.status !== 0) throw new Error(`web export failed with status ${result.status}`);

  const contentTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
  };
  server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    let file = join(outDir, normalize(pathname));
    if (!file.startsWith(outDir)) {
      response.writeHead(403).end();
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      // Expo Router uses clean URLs; unknown extensionless paths are routes.
      if (extname(pathname)) {
        response.writeHead(404).end();
        return;
      }
      file = join(outDir, 'index.html');
    }
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream',
    });
    createReadStream(file).pipe(response);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
}

async function connectChromium() {
  const port = 9500 + Math.floor(Math.random() * 300);
  const profile = join(tempRoot, 'chromium-profile');
  chrome = spawn(
    chromiumPath,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${port}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let target;
  for (let attempt = 0; attempt < 80 && !target; attempt += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((entry) => entry.type === 'page');
    } catch {}
    if (!target) await sleep(250);
  }
  if (!target) throw new Error('Chromium debugging target did not start');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    ws.addEventListener('open', done, { once: true });
    ws.addEventListener('error', fail, { once: true });
  });

  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message.result);
      pending.delete(message.id);
      return;
    }
    if (message.method === 'Runtime.consoleAPICalled') {
      const text = (message.params.args ?? [])
        .map((arg) => ('value' in arg ? String(arg.value) : arg.description ?? arg.type ?? ''))
        .join(' ');
      messages.push({ type: message.params.type, text });
    } else if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails;
      messages.push({
        type: 'exception',
        text: `${detail.exception?.description ?? detail.text ?? 'Uncaught exception'}`,
      });
    }
  });

  return (method, params = {}) => {
    const messageId = ++id;
    ws.send(JSON.stringify({ id: messageId, method, params }));
    return new Promise((done) => pending.set(messageId, done));
  };
}

async function main() {
  if (!providedBase) await exportAndServe();
  const send = await connectChromium();
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Log.enable');

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result?.exceptionDetails) {
      console.error(
        `EVAL EXCEPTION: ${result.exceptionDetails.text ?? ''}`,
        result.exceptionDetails.exception?.description ?? '',
      );
    }
    return result?.result?.value;
  };

  async function check(label, pathname, options = {}) {
    messages.length = 0;
    if (options.width) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: options.width,
        height: options.height ?? 844,
        deviceScaleFactor: 1,
        mobile: options.width < 700,
      });
    }
    await send('Page.navigate', { url: `${base}${pathname}` });
    await sleep(options.wait ?? 4000);
    if (options.action) {
      const clicked = await evaluate(options.action);
      console.log(`  action ${label}: ${clicked}`);
      await sleep(800);
    }
    const route = await evaluate('location.pathname');
    const errors = messages.filter((entry) =>
      ['error', 'warning', 'assert', 'exception'].includes(entry.type),
    );
    console.log(`CHECK ${label}: route=${route} console errors/warnings=${errors.length}`);
    for (const [index, error] of errors.entries()) {
      console.log(`--- ${label} message ${index + 1} (${error.type}) ---`);
      console.log(error.text);
    }
    if (errors.length) failures.push({ label, errors });
  }

  async function assertDom(label, expression, expected, description) {
    const actual = await evaluate(expression);
    const passed = JSON.stringify(actual) === JSON.stringify(expected);
    console.log(`ASSERT ${label}: ${description} — ${passed ? 'PASS' : 'FAIL'} ${JSON.stringify(actual)}`);
    if (!passed) {
      failures.push({
        label: `${label} (DOM assertion)`,
        errors: [
          {
            type: 'assertion',
            text: `${description}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
          },
        ],
      });
    }
  }

  const click = (testId) =>
    `(() => { const el = document.querySelector('[data-testid="${testId}"]'); if (!el) return 'MISSING'; el.click(); return 'clicked'; })()`;

  const setThemePreference = async (preference) =>
    evaluate(`(() => {
      const key = 'codebro.settings.v1';
      const raw = localStorage.getItem(key);
      const stored = raw ? JSON.parse(raw) : { state: {}, version: 0 };
      localStorage.setItem(key, JSON.stringify({
        ...stored,
        state: { ...stored.state, themePreference: '${preference}' },
      }));
      return '${preference}';
    })()`);

  const capturePng = async (filename) => {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(join(projectRoot, 'docs', 'screenshots', filename), Buffer.from(shot.data, 'base64'));
  };
  const captureDrawer = (filename) => capturePng(filename);

  const assertDrawerGeometry = (label) =>
    assertDom(
      label,
      `(() => {
        const rows = [...document.querySelectorAll('[data-testid^="nav-item-"], [data-testid="nav-sign-out"]')]
          .filter((el) => !/-icon$|-label$|-glyph$|-label-box$/.test(el.getAttribute('data-testid') || ''));
        const center = (el) => { const r = el.getBoundingClientRect(); return r.y + r.height / 2; };
        const number = (value) => parseFloat(value) || 0;
        const geometry = rows.every((row) => {
          const id = row.getAttribute('data-testid');
          const icon = row.querySelector('[data-testid="' + id + '-icon"]');
          const label = row.querySelector('[data-testid="' + id + '-label"]');
          if (!icon || !label) return false;
          const rowStyle = getComputedStyle(row);
          const iconStyle = getComputedStyle(icon);
          const labelRect = label.getBoundingClientRect();
          const iconRect = icon.getBoundingClientRect();
          const gap = number(rowStyle.columnGap || rowStyle.gap);
          return rowStyle.display === 'flex' && rowStyle.alignItems === 'center' &&
            row.getBoundingClientRect().height >= 48 &&
            number(rowStyle.paddingLeft) >= 16 && number(rowStyle.paddingRight) >= 16 &&
            number(iconStyle.width) === 24 && number(iconStyle.height) === 24 &&
            gap >= 12 && gap <= 16 &&
            Math.abs(center(icon) - center(label)) <= 1 &&
            Math.abs(center(icon) - center(row)) <= 1 &&
            labelRect.left >= iconRect.right + 12;
        });
        const scales = [1.3, 2].map((scale) => {
          const failures = [];
          rows.forEach((row) => {
            const id = row.getAttribute('data-testid');
            const label = row.querySelector('[data-testid="' + id + '-label"]');
            const original = getComputedStyle(label).fontSize;
            label.style.fontSize = (parseFloat(original) * scale) + 'px';
            const style = getComputedStyle(label);
            const fontSize = parseFloat(style.fontSize);
            const oneLine = label.getBoundingClientRect().height <= fontSize * 2 + 4;
            const fits = label.scrollWidth <= label.clientWidth + 1;
            const truncates = style.whiteSpace === 'nowrap' || style.textOverflow === 'ellipsis' ||
              style.webkitLineClamp === '1';
            label.style.removeProperty('font-size');
            if (!oneLine || (!fits && !truncates)) {
              failures.push({ id, fontSize, height: label.getBoundingClientRect().height,
                scrollWidth: label.scrollWidth, clientWidth: label.clientWidth,
                whiteSpace: style.whiteSpace, textOverflow: style.textOverflow,
                lineClamp: style.webkitLineClamp });
            }
          });
          return failures;
        });
        return { present: rows.length > 0, geometry, scales };
      })()`,
      { present: true, geometry: true, scales: [[], []] },
      ' centred 24px icon and single-line label with a 12-16px gap at 130% and 200% font scale',
    );

  const assertLeaderboardLayout = (label) =>
    assertDom(
      label,
      `(() => {
        const number = (value) => parseFloat(value) || 0;
        const rect = (el) => el.getBoundingClientRect();
        const parseRgb = (value) => (value.match(/[\\d.]+/g) ?? []).slice(0, 3).map(Number);
        const luminance = (value) => {
          const [r, g, b] = parseRgb(value);
          const channel = (c) => {
            const scaled = c / 255;
            return scaled <= 0.03928 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        };
        const contrast = (a, b) => {
          const first = luminance(a);
          const second = luminance(b);
          return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
        };
        const backgroundOf = (el) => {
          let node = el;
          while (node) {
            const value = getComputedStyle(node).backgroundColor;
            if (value && value !== 'transparent' && value !== 'rgba(0, 0, 0, 0)') return value;
            node = node.parentElement;
          }
          return 'rgb(255, 255, 255)';
        };

        const group = document.querySelector('[data-testid="leaderboard-segment"]');
        const options = [...document.querySelectorAll('[data-testid^="leaderboard-segment-"]')];
        const rows = [...document.querySelectorAll('[data-testid]')].filter((el) =>
          /^leaderboard-row-\\d+$/.test(el.getAttribute('data-testid') || ''),
        );
        const card = document.querySelector('[data-testid="leaderboard-list"]');
        const accent = document.querySelector('[data-testid^="leaderboard-row-accent-"]');
        const avatar = document.querySelector('[data-testid="leaderboard-avatar-1"]');
        const badge = document.querySelector('[data-testid="leaderboard-rank-1"]');
        const xpValue = document.querySelector('[data-testid="leaderboard-xp-value-1"]');
        const xpUnit = document.querySelector('[data-testid="leaderboard-xp-unit-1"]');
        const period = document.querySelector('[data-testid="leaderboard-period"]');
        const selected = options.find(
          (el) => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)',
        );

        const groupRect = group ? rect(group) : { width: 0 };
        const equalSegments =
          options.length === 2 &&
          options.every((el) => Math.abs(rect(el).width - groupRect.width / 2) <= 1);
        const selectedStyle = selected ? getComputedStyle(selected) : null;
        const indicator = selected && selected.querySelector('[data-testid^="segmented-indicator-"]');
        const heights = rows.map((row) => Math.round(rect(row).height));
        const badgeRect = badge ? rect(badge) : null;
        const avatarRect = avatar ? rect(avatar) : null;
        const scales = [1.3, 2].map((scale) => {
          const clipped = [];
          rows.forEach((row) => {
            const label = row.querySelector('[data-testid^="leaderboard-row-name-"]');
            if (!label) return;
            const base = getComputedStyle(label);
            const fontSize = parseFloat(base.fontSize);
            const lineHeight = parseFloat(base.lineHeight);
            label.style.fontSize = (fontSize * scale) + 'px';
            // Real dynamic type scales line height with the font; emulate both
            // so a fixed line box cannot create a false clipping failure.
            label.style.lineHeight =
              ((Number.isFinite(lineHeight) ? lineHeight : fontSize * 1.4) * scale) + 'px';
            const style = getComputedStyle(label);
            if (
              label.scrollHeight > label.clientHeight + 1 ||
              (label.scrollWidth > label.clientWidth + 1 && style.textOverflow !== 'ellipsis')
            ) {
              clipped.push(label.textContent);
            }
            label.style.removeProperty('font-size');
            label.style.removeProperty('line-height');
          });
          return clipped;
        });

        return {
          present: rows.length > 0 && Boolean(card),
          equalSegments,
          minSegmentHeight: options.every((el) => rect(el).height >= 44),
          selectedShape:
            Boolean(indicator) &&
            Boolean(selectedStyle) &&
            selectedStyle.borderTopLeftRadius === getComputedStyle(group).borderTopLeftRadius &&
            number(selectedStyle.paddingLeft) >= 0,
          rowHeightOk: heights.length > 0 && heights.every((height) => height >= 56 && height <= 64),
          oneCard: document.querySelectorAll('[data-testid="leaderboard-list"]').length === 1,
          paddedRows: rows.every(
            (row) =>
              number(getComputedStyle(row).paddingLeft) === 16 &&
              number(getComputedStyle(row).paddingRight) === 16,
          ),
          accentRounded:
            Boolean(accent) &&
            Boolean(card) &&
            getComputedStyle(accent).borderLeftWidth === '2px' &&
            getComputedStyle(accent).borderTopLeftRadius === getComputedStyle(card).borderTopLeftRadius,
          badgeOverAvatar:
            Boolean(badgeRect) &&
            Boolean(avatarRect) &&
            badgeRect.left < avatarRect.right &&
            badgeRect.right > avatarRect.right - 8 &&
            badgeRect.top < avatarRect.bottom,
          tabular: Boolean(xpValue) && getComputedStyle(xpValue).fontVariantNumeric.includes('tabular-nums'),
          captionSizes:
            Boolean(xpUnit) &&
            Boolean(period) &&
            number(getComputedStyle(xpUnit).fontSize) >= 12 &&
            number(getComputedStyle(period).fontSize) >= 12,
          contrastOk:
            Boolean(xpUnit) &&
            Boolean(card) &&
            Boolean(period) &&
            contrast(getComputedStyle(xpUnit).color, getComputedStyle(card).backgroundColor) >= 4.5 &&
            contrast(getComputedStyle(period).color, backgroundOf(period)) >= 4.5,
          scales,
          noHorizontalOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      })()`,
      {
        present: true,
        equalSegments: true,
        minSegmentHeight: true,
        selectedShape: true,
        rowHeightOk: true,
        oneCard: true,
        paddedRows: true,
        accentRounded: true,
        badgeOverAvatar: true,
        tabular: true,
        captionSizes: true,
        contrastOk: true,
        scales: [[], []],
        noHorizontalOverflow: true,
      },
      'leaderboard uses full-height segments, one rounded card, accessible contrast and no clipping',
    );

  // Check the public route before seeding a session, so it really renders
  // anonymously and exercises the CodeBroMark on Welcome.
  await check('Welcome (anonymous)', '/welcome', { width: 1280 });
  await assertDom(
    'Welcome (anonymous)',
    `document.querySelectorAll('svg[accessible]').length`,
    0,
    'no accessible attribute leaks onto SVG elements',
  );

  await check('Sign in (anonymous, narrow)', '/sign-in', { width: 390 });
  await assertDom(
    'Sign in (anonymous, narrow)',
    `(() => {
      const row = document.querySelector('[data-testid="password-row"]');
      const link = document.querySelector('[data-testid="forgot-password-link"]');
      const label = document.querySelector('[data-testid="forgot-password-label"]');
      if (!row || !link || !label) return { present: false };
      const linkRect = link.getBoundingClientRect();
      const labelRect = label.getBoundingClientRect();
      return {
        present: true,
        wrap: getComputedStyle(row).flexWrap === 'wrap',
        withinViewport: linkRect.left >= 0 && linkRect.right <= innerWidth + 1,
        textInsideLink: labelRect.left >= linkRect.left - 1 && labelRect.right <= linkRect.right + 1,
        notClipped: label.scrollWidth <= label.clientWidth + 1,
      };
    })()`,
    {
      present: true,
      wrap: true,
      withinViewport: true,
      textInsideLink: true,
      notClipped: true,
    },
    'forgot password link is fully visible in a wrapping row at 390px',
  );

  // Let the demo backend persist its seeded state, then add a non-admin learner
  // for the student screens. Admins are redirected to /admin by design.
  const sessionEmails = await evaluate(`(() => {
    const key = 'codebro.demo.state.v1';
    const raw = localStorage.getItem(key);
    if (!raw) return { admin: 'MISSING', learner: 'MISSING' };
    const state = JSON.parse(raw);
    const admin = Object.keys(state.users)[0];
    const learner = 'learner@example.test';
    if (!admin) return { admin: 'MISSING', learner: 'MISSING' };
    if (!state.users[learner]) {
      const seeded = state.users[admin];
      state.users[learner] = {
        ...seeded,
        profile: {
          ...seeded.profile,
          id: 'demo-learner',
          email: learner,
          displayName: 'Maya Learner',
          isAdmin: false,
        },
      };
      state.progress[learner] = state.progress[admin];
    }
    state.sessionEmail = learner;
    localStorage.setItem(key, JSON.stringify(state));
    return { admin, learner };
  })()`);
  console.log(`DEMO_SESSION_EMAIL ${sessionEmails.learner}`);
  if (sessionEmails.admin === 'MISSING') throw new Error('Demo backend state was not persisted');

  await check('Home', '/home', { width: 1280 });
  await check('Learn', '/learn', { width: 1280 });
  await assertDom(
    'Learn',
    `(() => {
      const cards = [...document.querySelectorAll('[data-testid^="module-card-"]')];
      return {
        present: cards.length > 0,
        singleButton: cards.every((card) => card.querySelector('button') === null),
        tallEnough: cards.every((card) => card.getBoundingClientRect().height >= 44),
        focusable: cards.every((card) => card.tagName === 'BUTTON' || card.tabIndex >= 0),
      };
    })()`,
    { present: true, singleButton: true, tallEnough: true, focusable: true },
    'module cards are single focusable buttons of at least 44px',
  );
  await check('Module detail', '/module/mod-phishing', { width: 1280 });
  await assertDom(
    'Module detail',
    `(() => {
      const rows = [...document.querySelectorAll('[data-testid^="lesson-row-"]')];
      return {
        present: rows.length > 0,
        singleButton: rows.every((row) => row.querySelectorAll('button').length === 0),
        tallEnough: rows.every((row) => row.getBoundingClientRect().height >= 44),
      };
    })()`,
    { present: true, singleButton: true, tallEnough: true },
    'lesson rows have no nested buttons and stay at least 44px tall',
  );
  await check('Challenges', '/challenges', { width: 1280 });
  await check('Leaderboard (narrow)', '/leaderboard', {
    width: 375,
    action: click('leaderboard-help'),
  });
  await assertDom(
    'Leaderboard (narrow)',
    `(() => {
      const rows = [...document.querySelectorAll('[data-testid]')].filter((row) =>
        /^leaderboard-row-\\d+$/.test(row.getAttribute('data-testid') || ''),
      );
      const heights = rows.map((row) => Math.round(row.getBoundingClientRect().height));
      const title = [...document.querySelectorAll('*')].find(
        (el) => el.children.length === 0 && el.textContent === 'Leaderboard',
      );
      const trigger = document.querySelector('[data-testid="leaderboard-help"]');
      return {
        hasRows: rows.length > 0,
        tallEnough: heights.every((height) => height >= 56 && height <= 64),
        evenRhythm: new Set(heights).size === 1,
        guideOpen: Boolean(document.querySelector('[data-testid="help-guide-close"]')) &&
          document.body.textContent.includes('last seven days'),
        noHorizontalOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        headerFits:
          Boolean(title && trigger) &&
          trigger.getBoundingClientRect().left >= title.getBoundingClientRect().right - 1,
      };
    })()`,
    {
      hasRows: true,
      tallEnough: true,
      evenRhythm: true,
      guideOpen: true,
      noHorizontalOverflow: true,
      headerFits: true,
    },
    'leaderboard rows are even, 56-64px tall, fit 375px, and the ranking guide opens',
  );
  const leaderboardShots = [
    { label: 'Leaderboard light 390', theme: 'light', width: 390, file: 'leaderboard-light-390.png' },
    { label: 'Leaderboard dark 390', theme: 'dark', width: 390, file: 'leaderboard-dark-390.png' },
    {
      label: 'Leaderboard light 1280',
      theme: 'light',
      width: 1280,
      file: 'leaderboard-light-1280.png',
    },
    {
      label: 'Leaderboard dark 1280',
      theme: 'dark',
      width: 1280,
      file: 'leaderboard-dark-1280.png',
    },
  ];
  for (const shot of leaderboardShots) {
    await setThemePreference(shot.theme);
    await check(shot.label, '/leaderboard', {
      width: shot.width,
      height: shot.width === 390 ? 844 : 900,
    });
    await capturePng(shot.file);
    await assertLeaderboardLayout(shot.label);
  }

  await check('Profile', '/profile', { width: 1280 });
  await check('Settings', '/settings', { width: 1280 });
  await check('Top bar menus', '/home', {
    width: 1280,
    action: `(() => {
      const profile = document.querySelector('[data-testid="top-nav-profile"]');
      const overflow = document.querySelector('[data-testid="top-nav-overflow"]');
      if (!profile || !overflow) return 'MISSING';
      profile.click();
      overflow.click();
      return 'clicked profile and overflow';
    })()`,
  });
  await setThemePreference('light');
  await check('Drawer light', '/home', {
    width: 390,
    action: click('nav-hamburger'),
  });
  await assertDrawerGeometry('Drawer light');
  const lightBackground = await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="nav-drawer"]')).backgroundColor`,
  );
  await captureDrawer('drawer-open-light-390.png');

  await setThemePreference('dark');
  await check('Drawer dark', '/home', {
    width: 390,
    action: click('nav-hamburger'),
  });
  await assertDrawerGeometry('Drawer dark');
  await assertDom(
    'Drawer dark',
    `getComputedStyle(document.querySelector('[data-testid="nav-drawer"]')).backgroundColor !== ${JSON.stringify(lightBackground)}`,
    true,
    'dark drawer uses the dark surface instead of the light surface',
  );
  await captureDrawer('drawer-open-dark-390.png');

  const assertAdminChrome = (label, width, title) =>
    assertDom(
      label,
      `(() => {
        const number = (value) => parseFloat(value) || 0;
        const titleEl = document.querySelector('[data-testid="admin-page-title"]');
        const frame = document.querySelector('[data-testid="admin-content-frame"]');
        const sidebar = document.querySelector('[data-testid="admin-sidebar"]');
        const menu = document.querySelector('[data-testid="admin-menu-button"]');
        const rows = [...document.querySelectorAll('[data-testid]')].filter((el) =>
          /^admin-(nav|drawer-nav)-(overview|content|learners|leaderboard|activity|settings)$/.test(
            el.getAttribute('data-testid') || '',
          ),
        );
        const scales = [1.3, 2].map((scale) => {
          const clipped = [];
          rows.forEach((row) => {
            const label = row.querySelector('[data-testid$="-label"]');
            if (!label) return;
            const baseStyle = getComputedStyle(label);
            const baseFont = parseFloat(baseStyle.fontSize);
            const baseLine = parseFloat(baseStyle.lineHeight);
            label.style.fontSize = (baseFont * scale) + 'px';
            // Dynamic type scales line height with the glyph box on device.
            label.style.lineHeight =
              ((Number.isFinite(baseLine) ? baseLine : baseFont * 1.4) * scale) + 'px';
            const style = getComputedStyle(label);
            if (
              label.scrollHeight > label.clientHeight + 1 ||
              (label.scrollWidth > label.clientWidth + 1 &&
                style.textOverflow !== 'ellipsis' &&
                style.webkitLineClamp !== '1')
            ) {
              clipped.push(row.getAttribute('data-testid'));
            }
            label.style.removeProperty('font-size');
            label.style.removeProperty('line-height');
          });
          return clipped;
        });
        return {
          title: titleEl ? titleEl.textContent.trim() : null,
          chrome: ${width} >= 768 ? Boolean(sidebar) && !menu : Boolean(menu) && !sidebar,
          frameMax: frame ? number(getComputedStyle(frame).maxWidth) : 0,
          menuLargeEnough: ${width} >= 768 || (menu
            ? menu.getBoundingClientRect().width >= 44 && menu.getBoundingClientRect().height >= 44
            : false),
          navCount: rows.length,
          selected: rows.filter((row) =>
            row.getAttribute('aria-selected') === 'true' ||
            row.getAttribute('aria-current') === 'page' ||
            row.getAttribute('data-selected') === 'true',
          ).length,
          scales,
          noOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      })()`,
      {
        title,
        chrome: true,
        frameMax: 1100,
        menuLargeEnough: true,
        navCount: width >= 768 ? 6 : 0,
        selected: width >= 768 ? 1 : 0,
        scales: [[], []],
        noOverflow: true,
      },
      'console chrome, 1100px content, labelled rows and 130%/200% font scaling',
    );

  const assertAdminDrawer = (label) =>
    assertDom(
      label,
      `(() => {
        const panel = document.querySelector('[data-testid="admin-drawer"]');
        const menu = document.querySelector('[data-testid="admin-menu-button"]');
        const rows = [...document.querySelectorAll('[data-testid^="admin-drawer-nav-"]')].filter(
          (el) => !/-icon$|-label$|-label-box$/.test(el.getAttribute('data-testid') || ''),
        );
        const labels = rows.map((row) => {
          const label = row.querySelector('[data-testid$="-label"]');
          return label ? label.textContent.trim() : '';
        });
        const geometry = rows.every((row) => {
          const rect = row.getBoundingClientRect();
          const icon = row.querySelector('[data-testid$="-icon"]');
          const labelBox = row.querySelector('[data-testid$="-label-box"]');
          if (!icon || !labelBox) return false;
          const iconRect = icon.getBoundingClientRect();
          const labelRect = labelBox.getBoundingClientRect();
          const rowStyle = getComputedStyle(row);
          return rowStyle.display === 'flex' && rowStyle.alignItems === 'center' &&
            Math.round(rect.height) === 48 &&
            Math.round(iconRect.width) === 24 && Math.round(iconRect.height) === 24 &&
            Math.round(labelRect.height) === 24 &&
            Math.abs((iconRect.top + iconRect.height / 2) - (labelRect.top + labelRect.height / 2)) <= 1 &&
            labelRect.left >= iconRect.right;
        });
        const learnerLabels = ['Home', 'Learn', 'Challenges', 'Streak', 'Profile', 'Sign out'];
        return {
          panel: Boolean(panel),
          labels,
          menuWidth: menu ? menu.getBoundingClientRect().width >= 44 : false,
          geometry,
          leaked: learnerLabels.filter((value) => labels.includes(value)),
          noOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      })()`,
      {
        panel: true,
        labels: ['Overview', 'Content', 'Learners', 'Leaderboard', 'Activity', 'Settings'],
        menuWidth: true,
        geometry: true,
        leaked: [],
        noOverflow: true,
      },
      'admin drawer has six labelled rows, a 44px trigger and no learner destinations',
    );

  const assertAdminLeaderboard = (label) =>
    assertDom(
      label,
      `(() => {
        const podium = [...document.querySelectorAll('[data-testid^="admin-leaderboard-podium-"]')]
          .filter((el) => !/-xp-/.test(el.getAttribute('data-testid') || ''));
        const ranks = podium
          .map((el) => (el.getAttribute('data-testid') || '').split('-').pop())
          .sort();
        const xpLabels = podium.map((el) => {
          const value = el.querySelector('[data-testid^="admin-leaderboard-podium-xp-"]');
          return value ? value.textContent.trim() : '';
        });
        const ladder = document.querySelectorAll('[data-testid^="admin-leaderboard-row-"]').length;
        const bars = podium.every((card) =>
          [...card.querySelectorAll('div')].some((node) => {
            const style = getComputedStyle(node);
            return parseFloat(style.height) === 6 && parseFloat(style.width) > 0;
          }),
        );
        return {
          ranks,
          labeledXp: xpLabels.length === 3 && xpLabels.every((value) => /\\d/.test(value)),
          ladder,
          bars,
          gradients: podium.every((card) =>
            getComputedStyle(card).backgroundImage.includes('linear-gradient'),
          ),
          noOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      })()`,
      {
        ranks: ['1', '2', '3'],
        labeledXp: true,
        ladder: 6,
        bars: true,
        gradients: true,
        noOverflow: true,
      },
      'admin leaderboard has a muted gradient podium, six ladder rows and labelled bars',
    );

  const adminRoutes = [
    { id: 'overview', title: 'Overview', path: '/admin' },
    { id: 'content', title: 'Content', path: '/admin/content' },
    { id: 'learners', title: 'Learners', path: '/admin/learners' },
    { id: 'leaderboard', title: 'Leaderboard', path: '/admin/leaderboard' },
    { id: 'activity', title: 'Activity', path: '/admin/activity' },
    { id: 'settings', title: 'Settings', path: '/admin/settings' },
  ];

  // Switch to the seeded admin session. A reload is required because the demo
  // backend caches state in memory until the page is recreated.
  await evaluate(`(() => {
    const key = 'codebro.demo.state.v1';
    const state = JSON.parse(localStorage.getItem(key));
    state.sessionEmail = ${JSON.stringify(sessionEmails.admin)};
    localStorage.setItem(key, JSON.stringify(state));
    return state.sessionEmail;
  })()`);

  for (const theme of ['light', 'dark']) {
    await setThemePreference(theme);
    for (const width of [390, 1280]) {
      for (const route of adminRoutes) {
        const label = `Admin ${route.title} ${theme} ${width}`;
        await check(label, route.path, {
          width,
          height: width === 390 ? 844 : 900,
          wait: 1800,
        });
        await assertAdminChrome(label, width, route.title);
        if (route.id === 'leaderboard') await assertAdminLeaderboard(label);
        await capturePng(`admin-${route.id}-${theme}-${width}.png`);
      }

      if (width === 390) {
        const drawerLabel = `Admin drawer ${theme} ${width}`;
        await check(drawerLabel, '/admin', {
          width,
          height: 844,
          wait: 1800,
          action: click('admin-menu-button'),
        });
        await assertAdminDrawer(drawerLabel);
        await capturePng(`admin-drawer-open-${theme}-390.png`);
      }
    }
  }

  if (failures.length) {
    console.error(
      `FAILED: ${failures.length} check(s) had console errors/warnings or DOM failures:\n` +
        failures
          .flatMap((failure) => [
            `  - ${failure.label}`,
            ...failure.errors.map((error) => `      [${error.type}] ${error.text}`),
          ])
          .join('\n'),
    );
    process.exitCode = 1;
  } else {
    console.log('PASS: clean console and DOM assertions on the exported web build');
  }
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  cleanup();
}
