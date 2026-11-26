import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, type Browser } from 'playwright';

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);

const BASE_URL = args.url || 'http://127.0.0.1:3000';
const OUT_DIR = args.out || '/tmp/avtopoisk-visual-qa';
const ROUTES = ['/', '/garage', '/parts-list', '/login', '/requests'];

let server: ChildProcess | undefined;

async function isServerUp(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/cars/catalog`, {
      headers: { 'x-visual-qa': '1' },
    });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function ensureServer(): Promise<boolean> {
  if (await isServerUp()) return false;

  server = spawn(
    process.execPath,
    [join(process.cwd(), 'node_modules/next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '--port', '3000'],
    { cwd: process.cwd(), env: process.env, stdio: 'pipe' }
  );

  for (let i = 0; i < 60; i += 1) {
    if (server.exitCode !== null) {
      throw new Error('Next.js dev server exited prematurely.');
    }
    if (await isServerUp()) return true;
    await delay(1000);
  }
  throw new Error('Timed out waiting for Next.js dev server on ' + BASE_URL);
}

async function waitForCatalogRender(page: import('playwright').Page) {
  // Wait for client-side /api/search fetch to finish loading either cards, empty state, or error.
  await page
    .waitForFunction(() => {
      const results = document.getElementById('catalog-results');
      if (!results) return true;
      const busy = results.getAttribute('aria-busy') === 'true';
      const hasCards = document.querySelectorAll('article').length > 0;
      const text = results.textContent || '';
      const settled = hasCards || text.includes('Qayta urinish') || text.includes('E’lonlar topilmadi');
      return !busy && settled;
    }, { timeout: 10000 })
    .catch(() => {});
  await delay(300);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const startedByUs = await ensureServer();

  const chromePath = process.env.E2E_CHROME_PATH || '/usr/bin/google-chrome';
  let browser: Browser | undefined;

  try {
    browser = await chromium.launch({
      headless: true,
      ...(existsSync(chromePath) ? { executablePath: chromePath } : {}),
      args: ['--no-sandbox'],
    });

    const failures: string[] = [];
    const viewports = [
      { name: 'desktop', width: 1440, height: 900, colorScheme: 'light' as const },
      { name: 'mobile', width: 390, height: 844, colorScheme: 'dark' as const },
    ];

    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: vp.colorScheme,
        // Opt into local loopback Visual QA exception in dev/test middleware without UA spoofing.
        extraHTTPHeaders: { 'x-visual-qa': '1' },
      });
      const page = await context.newPage();

      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      for (const route of ROUTES) {
        const res = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => null);
        if (!res || res.status() >= 500) {
          failures.push(`${vp.name} ${route}: HTTP ${res?.status() ?? 'no response'}`);
          continue;
        }

        if (route === '/') {
          await waitForCatalogRender(page);
        } else {
          await delay(400);
        }

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const bodyBg = window.getComputedStyle(document.body).backgroundColor;
          const brokenImages = Array.from(document.querySelectorAll('img'))
            .filter((img) => {
              const rect = img.getBoundingClientRect();
              const isRendered = rect.width > 0 && rect.height > 0;
              const shouldBeLoaded = img.loading !== 'lazy' || (rect.bottom > 0 && rect.top < window.innerHeight + 100);
              return isRendered && shouldBeLoaded && (!img.complete || img.naturalWidth === 0);
            })
            .map((img) => img.getAttribute('src') || 'unknown');
          const text = document.body.innerText || '';
          const catalogCards = document.querySelectorAll('#catalog-results article').length;

          return {
            overflow: doc.scrollWidth > window.innerWidth + 1,
            scrollWidth: doc.scrollWidth,
            innerWidth: window.innerWidth,
            bodyBg,
            brokenImages,
            scraperBlocked: text.includes('Avtomatlashtirilgan bot') || text.includes('SCRAPER_BLOCKED'),
            catalogCards,
          };
        });

        if (metrics.overflow) {
          failures.push(`${vp.name} ${route}: horizontal overflow (${metrics.scrollWidth}px > ${metrics.innerWidth}px)`);
        }

        if (metrics.bodyBg !== 'rgb(245, 245, 247)') {
          failures.push(`${vp.name} ${route}: unexpected body background ${metrics.bodyBg} (expected rgb(245, 245, 247))`);
        }

        if (metrics.brokenImages.length > 0) {
          failures.push(`${vp.name} ${route}: broken visible images: ${metrics.brokenImages.join(', ')}`);
        }

        if (route === '/') {
          if (metrics.scraperBlocked) {
            failures.push(`${vp.name} /: /api/search blocked by anti-scraper middleware in Visual QA mode`);
          } else if (metrics.catalogCards === 0) {
            failures.push(`${vp.name} /: expected catalog cards to render on home page`);
          } else {
            console.log(`📦 ${vp.name} /: rendered ${metrics.catalogCards} catalog card(s)`);
          }
        }

        const safeName = route === '/' ? 'home' : route.replace(/^\//, '').replace(/\//g, '-');
        await page.screenshot({ path: join(OUT_DIR, `${vp.name}-${safeName}.png`), fullPage: false });

        // Interactive TMA & mobile keyboard/focus checks on mobile home route
        if (vp.name === 'mobile' && route === '/') {
          const bottomNav = page.locator('nav.bottom-navigation');
          const aiTrigger = page.locator('button[aria-label="AvtoPoisk AI chatini ochish"]');

          const navBox = await bottomNav.boundingBox();
          const fabBox = await aiTrigger.boundingBox();
          if (!navBox || !fabBox) {
            failures.push('mobile /: bottom navigation or AvtoPoisk AI button missing before input focus');
          } else if (fabBox.y + fabBox.height > navBox.y + 1) {
            failures.push(`mobile /: AvtoPoisk AI trigger overlaps bottom-navigation (${fabBox.y + fabBox.height}px > ${navBox.y}px)`);
          }

          const mobileSearch = page.locator('#catalog-search input').first();
          await mobileSearch.focus();
          await delay(200);
          if (await bottomNav.isVisible()) {
            failures.push('mobile /: .bottom-navigation stayed visible when mobile search input was focused');
          }
          if (await aiTrigger.isVisible()) {
            failures.push('mobile /: AvtoPoisk AI floating trigger stayed visible when mobile search input was focused');
          }

          await mobileSearch.evaluate((el) => (el as HTMLElement).blur());
          await delay(250);
          if (!(await bottomNav.isVisible()) || !(await aiTrigger.isVisible())) {
            failures.push('mobile /: .bottom-navigation or AvtoPoisk AI trigger did not restore after input blur');
          }

          await aiTrigger.click();
          await delay(250);
          const chatDialog = page.locator('[role="dialog"][aria-label="AvtoPoisk AI maslahatchi"]');
          const chatBox = await chatDialog.boundingBox();
          if (!chatBox) {
            failures.push('mobile /: AvtoPoisk AI chat drawer failed to open');
          } else if (chatBox.y < 0 || chatBox.y + chatBox.height > vp.height + 1) {
            failures.push(`mobile /: AvtoPoisk AI drawer exceeds mobile viewport (${chatBox.y}..${chatBox.y + chatBox.height})`);
          }
          await page.locator('button[aria-label="Chatni yopish"]').click().catch(() => {});
          await delay(200);
        }
      }

      if (pageErrors.length > 0) {
        failures.push(`${vp.name} pageerrors: ${pageErrors.join(' | ')}`);
      }
      await context.close();
    }

    if (failures.length > 0) {
      console.error('\n❌ Visual QA failures:');
      for (const f of failures) console.error('  - ' + f);
      console.error(`\nScreenshots saved in: ${OUT_DIR}`);
      process.exitCode = 1;
    } else {
      console.log(`✅ Visual QA passed across ${ROUTES.length} routes (desktop + mobile/dark-OS + TMA focus/keyboard UX).`);
      console.log(`📸 Screenshots saved in: ${OUT_DIR}`);
    }
  } finally {
    await browser?.close();
    if (startedByUs && server) {
      server.kill('SIGTERM');
    }
  }
}

void main();
