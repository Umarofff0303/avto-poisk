import { loadEnvConfig } from '@next/env';
import { PrismaClient, Role } from '@prisma/client';
import { encode } from 'next-auth/jwt';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { spawn, type ChildProcess } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

loadEnvConfig(process.cwd());

const baseUrl = (process.env.E2E_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const e2eBaseUrl = new URL(baseUrl);
if (!['localhost', '127.0.0.1'].includes(e2eBaseUrl.hostname)) {
  throw new Error('E2E_BASE_URL must point to localhost or 127.0.0.1.');
}
const e2ePort = e2eBaseUrl.port || '3000';
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) throw new Error('DATABASE_URL is required for E2E');
const dbHost = new URL(dbUrl).hostname;
if (!['localhost', '127.0.0.1'].includes(dbHost)) {
  throw new Error('E2E refuses to create test users unless DATABASE_URL points to localhost.');
}
const secretValue = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
if (!secretValue) throw new Error('AUTH_SECRET is required to mint isolated E2E sessions.');
const secret: string = secretValue;

const prisma = new PrismaClient();
const runId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
const testUsers: { id: string; name: string; role: Role; email: string }[] = [];
const routeReport: string[] = [];
let browser: Browser | undefined;
let server: ChildProcess | undefined;
let startedServer = false;
let testIpSequence = 10;

async function waitForServer(): Promise<void> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) {
      throw new Error('Next dev server exited before it became ready.');
    }
    try {
      const response = await fetch(baseUrl + '/api/cars/catalog');
      if (response.ok) return;
    } catch {
      // The app is still starting.
    }
    await delay(1000);
  }
  throw new Error('Next dev server did not become ready in 120 seconds.');
}

async function ensureServer(): Promise<void> {
  try {
    const response = await fetch(baseUrl + '/api/health');
    if (response.ok) return;
  } catch {
    // Start a dedicated local server below.
  }
  server = spawn(process.execPath, [
    join(process.cwd(), 'node_modules/next/dist/bin/next'),
    'dev', '--hostname', '127.0.0.1', '--port', e2ePort,
  ], { cwd: process.cwd(), env: process.env, stdio: 'inherit' });
  startedServer = true;
  await waitForServer();
}

async function createRoleUser(role: Role) {
  const email = 'e2e-' + runId + '-' + role.toLowerCase() + '@example.invalid';
  const user = await prisma.user.create({ data: { email, name: 'E2E ' + role, role } });
  testUsers.push({ id: user.id, name: 'E2E ' + role, role, email });
  const value = await encode({
    token: {
      sub: user.id,
      id: user.id,
      role,
      name: 'E2E ' + role,
      email,
      ...(role === Role.ADMIN ? { authMethod: 'admin-password', adminCredentialVersion: 'db-admin' } : {}),
    },
    secret,
    salt: 'authjs.session-token',
    maxAge: 60 * 60,
  });
  return { user, value };
}

async function openRoleContext(value: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser!.newContext({
    viewport: { width: 1440, height: 1000 },
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36',
    extraHTTPHeaders: { 'x-forwarded-for': `192.0.2.${testIpSequence++}` },
  });
  await context.addCookies([{
    name: 'authjs.session-token',
    value,
    url: baseUrl,
    httpOnly: true,
    secure: false,
    sameSite: 'Lax',
  }]);
  const page = await context.newPage();
  return { context, page };
}

async function visit(page: Page, role: Role, path: string): Promise<void> {
  const response = await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  assert(response, role + ' ' + path + ' returned no document response');
  assert(response.status() < 500, role + ' ' + path + ' returned HTTP ' + response.status());
  routeReport.push(role + ' ' + path + ' -> ' + response.status() + ' (' + new URL(page.url()).pathname + ')');
}

async function main() {
  await ensureServer();
  const catalogResponse = await fetch(baseUrl + '/api/cars/catalog', {
    headers: { 'x-forwarded-for': '192.0.2.2' },
  });
  assert.equal(catalogResponse.status, 200, '/api/cars/catalog must return 200');
  const catalog = await catalogResponse.json() as Array<{ name: string; models: Array<{ name: string }> }>;
  assert(catalog.some(brand => brand.name === 'Chevrolet' && brand.models.some(model => model.name === 'Cobalt')),
    'The real database car catalog must include Chevrolet Cobalt');

  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.E2E_CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  });

  const pageErrors: string[] = [];
  const roles = [Role.BUYER, Role.SELLER, Role.ADMIN];
  const sessions = new Map<Role, { user: { id: string; role: Role }; value: string }>();
  for (const role of roles) sessions.set(role, await createRoleUser(role));

  const listingId = 'demo-andijan-cobalt-headlight-v1';
  const routePaths = ['/', '/listings/' + listingId, '/requests', '/garage',
    '/seller/listings', '/seller/import', '/seller/wallet', '/admin'];

  for (const role of roles) {
    const session = sessions.get(role)!;
    const { context, page } = await openRoleContext(session.value);
    page.on('pageerror', error => pageErrors.push(role + ': ' + error.message));

    const sessionResponse = await context.request.get(baseUrl + '/api/auth/session');
    assert.equal(sessionResponse.status(), 200);
    const sessionBody = await sessionResponse.json() as { user?: { role?: string } };
    assert.equal(sessionBody.user?.role, role, role + ' signed browser session must resolve from the database');

    for (const path of routePaths) {
      await visit(page, role, path);
      if (role === Role.BUYER && path.startsWith('/seller/')) {
        assert.equal(new URL(page.url()).pathname, '/seller/register', 'Buyer must be redirected out of seller-only pages');
      }
      if (role === Role.BUYER && path === '/listings/' + listingId) {
        const accuracyBadge = page.getByText('Taxminiy avtobozor markazi (GPS aniqlanmagan)', { exact: true });
        await accuracyBadge.first().waitFor({ state: 'visible', timeout: 15000 });
        assert.equal(await accuracyBadge.first().isVisible(), true,
          'Listing detail must identify the location as estimated when the seller has no GPS pin');
      }
      if (role === Role.BUYER && path === '/garage') {
        assert(await page.getByRole('heading', { name: 'Avtomobil bo‘yicha qidirish' }).isVisible(), 'Garage must show the vehicle search');
        await page.screenshot({ path: '/tmp/avtopoisk-garage-e2e.png', fullPage: false });
        await page.getByRole('link', { name: 'Dvigatel va Motor' }).click();
        await page.waitForURL(url => url.pathname === '/catalog' && url.searchParams.get('zone') === 'engine', { timeout: 15000 });
        routeReport.push('BUYER garage engine category -> /catalog?zone=engine');
      }
    }

    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByRole('heading', { name: 'Qaysi detal kerak?' }).waitFor();
    await page.waitForFunction(() => {
      const button = Array.from(document.querySelectorAll('button')).find(item => item.getAttribute('aria-label') === 'Profil');
      return Boolean(button && Object.keys(button).some(key => key.startsWith('__reactProps$')));
    }, undefined, { timeout: 15000 });
    const profileButton = page.getByRole('button', { name: 'Profil' });
    const profileMenuId = await profileButton.getAttribute('aria-controls');
    assert(profileMenuId, role + ' profile button must identify its menu');
    const currencyControl = page.locator('header').getByRole('group', { name: 'Narx valyutasini tanlash' }).first();
    assert.equal(await currencyControl.isVisible(), true, role + ' must see visible currency control in header');
    await profileButton.click();
    const profileMenu = page.locator(`[id="${profileMenuId}"]`);
    await profileMenu.waitFor({ state: 'visible', timeout: 5000 });
    const sellerCabinetLink = profileMenu.getByRole('link', { name: 'Sotuvchi kabineti', exact: true });
    const sellerSignupLink = profileMenu.getByRole('link', { name: 'Sotuvchi bo‘lish', exact: true });
    if (role === Role.ADMIN) {
      assert.equal(await profileMenu.getByRole('link', { name: 'Admin paneli', exact: true }).isVisible(), true);
      assert.equal(await sellerCabinetLink.count(), 0, 'Admin must not see the seller cabinet link in the buyer menu');
      assert.equal(await sellerSignupLink.count(), 0, 'Admin must not see the seller signup link in the buyer menu');
      assert.equal(await profileMenu.getByRole('link', { name: 'So‘rovlarim', exact: true }).count(), 0);
      assert.equal(await profileMenu.getByRole('button', { name: 'AI yordamchi', exact: true }).count(), 0);
    } else if (role === Role.SELLER) {
      assert.equal(await sellerCabinetLink.isVisible(), true, 'Seller must see the seller cabinet link');
      assert.equal(await sellerSignupLink.count(), 0, 'Seller must not see the seller signup link');
    } else {
      assert.equal(await sellerSignupLink.isVisible(), true, 'Buyer must see the seller signup link');
      assert.equal(await sellerCabinetLink.count(), 0, 'Buyer must not see the seller cabinet link');
    }
    await page.screenshot({ path: `docs/evidence/avtopoisk-2050/after-${role.toLowerCase()}-profile-menu-desktop.png`, fullPage: false });
    routeReport.push(role + ' buyer menu -> role-specific links and one explained currency selector');

    await page.goto(baseUrl + '/profile', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByRole('heading', { name: 'Telegram bilan kirish' }).waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Telegramni ulash' }).click();
    const telegramLink = page.getByRole('link', { name: 'Telegram botni ochish' });
    await telegramLink.waitFor({ state: 'visible' });
    const telegramDeepLink = new URL(await telegramLink.getAttribute('href') || '');
    assert.equal(telegramDeepLink.hostname, 't.me', role + ' must receive a Telegram bot link');
    assert.match(telegramDeepLink.searchParams.get('start') || '', /^link_[a-f0-9]{48}$/,
      role + ' must receive a one-time account linking token');
    routeReport.push(role + ' profile -> one-time Telegram account link generated');

    await page.goto(baseUrl + '/admin', { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (role === Role.SELLER || role === Role.BUYER) {
      assert.equal(new URL(page.url()).pathname, '/', role + ' must be redirected away from /admin');
    } else {
      assert.equal(new URL(page.url()).pathname, '/admin', 'Admin must reach /admin');
    }

    if (role === Role.SELLER) {
      const denied = await context.request.get(baseUrl + '/api/admin/sellers');
      assert.equal(denied.status(), 403, 'Seller must receive 403 from /api/admin/sellers');
    }
    await context.close();
  }

  const providersResponse = await fetch(baseUrl + '/api/auth/providers', {
    headers: { 'x-forwarded-for': '192.0.2.3' },
  });
  assert.equal(providersResponse.status, 200, 'Auth.js provider discovery must be available');
  const providers = await providersResponse.json() as Record<string, { id: string }>;
  assert(providers.google, 'Google OAuth provider must be configured');
  assert(providers['email-otp'], 'Email OTP provider must be configured');

  const buyer = sessions.get(Role.BUYER)!;
  const { context, page } = await openRoleContext(buyer.value);
  await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.getByRole('heading', { name: 'Qaysi detal kerak?' }).waitFor();
  const vehicleButton = page.getByRole('button', { name: 'Avtomobil tanlash' });
  await page.waitForFunction(() => {
    const button = Array.from(document.querySelectorAll('button')).find(item => item.textContent?.trim() === 'Avtomobil tanlash');
    return Boolean(button && Object.keys(button).some(key => key.startsWith('__reactProps$')));
  }, undefined, { timeout: 15000 });
  await vehicleButton.click();
  const vehicleDialog = page.getByRole('dialog', { name: 'Avtomobil tanlash' });
  await vehicleDialog.waitFor({ state: 'visible' });
  const modelSearch = vehicleDialog.getByRole('combobox', { name: 'Brend yoki avtomobil modelini qidirish' });
  await modelSearch.waitFor({ state: 'visible', timeout: 20000 });
  const modelSearchResponse = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/cars/search' && url.searchParams.get('q')?.toLowerCase() === 'cobalt';
  }, { timeout: 30000 });
  await modelSearch.fill('Cobalt');
  assert.equal((await modelSearchResponse).status(), 200, 'Car model search must return the database-backed catalog result');
  const cobaltOption = page.getByRole('option').filter({ hasText: 'Chevrolet' }).filter({ hasText: 'Cobalt' }).first();
  await cobaltOption.waitFor({ state: 'visible', timeout: 20000 });
  await cobaltOption.click();
  const year = vehicleDialog.getByRole('combobox', { name: 'Avtomobil yili' }).first();
  assert.equal(await year.isEnabled(), true, 'Year input must enable after choosing a catalog model');
  await year.selectOption('2024');
  await vehicleDialog.getByRole('button', { name: 'Tanlash', exact: true }).click();
  const search = page.getByRole('combobox', { name: 'OEM yoki detal nomi' });
  await search.fill('Cobalt');
  const filteredRequest = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/search' && url.searchParams.get('autocomplete') !== 'true'
      && Boolean(url.searchParams.get('modelId')) && url.searchParams.get('year') === '2024';
  }, { timeout: 30000 });
  await search.press('Enter');
  const filteredResponse = await filteredRequest;
  assert.equal(filteredResponse.status(), 200, 'Vehicle-filtered catalog search must succeed');
  const filteredData = await filteredResponse.json() as { hits: Array<{ id: string; title: string; coordinateSource?: string }> };
  const seededListing = filteredData.hits.find(hit => hit.id === listingId);
  assert(seededListing, 'Cobalt/year filter must show the seeded Cobalt listing');
  assert.equal(seededListing.coordinateSource, 'market_estimate',
    'Search API must preserve the seller location accuracy source for map pins');

  const mapApi = await context.request.get(baseUrl + '/api/map?region=Andijon&q=Cobalt+fara&lat=40.75&lng=72.36');
  assert.equal(mapApi.status(), 200, '/api/map must return 200 for an Andijon Cobalt query');
  const mapData = await mapApi.json() as { stores: Array<{ storeName: string; coordinateSource: string; distanceKm: number | null; listings: Array<{ title: string; images: string[]; priceUzs: number }> }> };
  assert(mapData.stores.length > 0, 'Andijon Cobalt query must find a real store');
  assert.equal(mapData.stores[0].coordinateSource, 'market_estimate', 'Seed store without GPS must be marked estimated');
  assert(Number.isFinite(mapData.stores[0].distanceKm), 'Buyer-to-market distance must be calculated');
  assert(mapData.stores[0].listings.some(item => item.title.includes('Cobalt fara') && item.images.length === 0 && item.priceUzs > 0),
    'Seed listing without a seller photo must retain its price and an empty image list');
  const detailApi = await context.request.get(baseUrl + '/api/listings/' + listingId);
  assert.equal(detailApi.status(), 200);
  const detailData = await detailApi.json() as { seller: { coordinateSource: string }; images: string[] };
  assert.equal(detailData.seller.coordinateSource, 'market_estimate');
  assert.equal(detailData.images.length, 0, 'Demo listing must not treat a generated illustration as a seller photo');

  const tileNetwork: Array<{ status: number; host: string }> = [];
  const tileFailures: string[] = [];
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.hostname.includes('cartocdn.com') || url.hostname === 'tile.openstreetmap.org') {
      tileNetwork.push({ status: response.status(), host: url.hostname });
    }
  });
  page.on('requestfailed', request => {
    const url = new URL(request.url());
    if (url.hostname.includes('cartocdn.com') || url.hostname === 'tile.openstreetmap.org') {
      tileFailures.push(url.hostname + ' ' + (request.failure()?.errorText || 'failed'));
    }
  });
  await page.getByRole('button', { name: 'Xarita', exact: true }).click();
  await page.locator('.leaflet-container').waitFor({ state: 'visible', timeout: 30000 });
  await page.waitForFunction(() => {
    const container = document.querySelector('.leaflet-container');
    const provider = container?.getAttribute('data-tile-provider');
    const tiles = Array.from(document.querySelectorAll('.leaflet-tile')).filter(node =>
      node instanceof HTMLImageElement) as HTMLImageElement[];
    const loadedTiles = tiles.filter(tile => tile.complete && tile.naturalWidth > 0);
    return Boolean(provider && tiles.length >= 12 && loadedTiles.length === tiles.length && loadedTiles.length >= 12);
  }, undefined, { timeout: 60000 });
  const storeSelection = page.getByRole('button', { name: 'Xaritada ko‘rish: ' + mapData.stores[0].storeName });
  await storeSelection.click();
  assert.equal(await storeSelection.getAttribute('aria-pressed'), 'true', 'Selecting a store from the map list must update its pressed state');
  const mapText = await page.locator('body').innerText();
  assert(!mapText.includes('API KEY REQUIRED'), 'Rendered map must not show API KEY REQUIRED');
  assert(mapText.includes('Taxminiy avtobozor markazi (GPS aniqlanmagan)'), 'Map store must show the approximate GPS accuracy badge');
  const tileProvider = await page.locator('.leaflet-container').getAttribute('data-tile-provider');
  if (tileProvider === 'openstreetmap') {
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.leaflet-tile'))
      .some(node => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0
        && (node.currentSrc || node.src).includes('tile.openstreetmap.org')), undefined, { timeout: 30000 });
  }
  await page.waitForFunction(() => {
    const tiles = Array.from(document.querySelectorAll('.leaflet-tile')).filter(node =>
      node instanceof HTMLImageElement) as HTMLImageElement[];
    return tiles.length >= 12 && tiles.every(tile => tile.complete && tile.naturalWidth > 0 &&
      Number(getComputedStyle(tile).opacity) >= 0.99);
  }, undefined, { timeout: 15000 });
  await page.waitForTimeout(500);
  const tileOpacity = await page.locator('.leaflet-tile').evaluateAll(nodes => nodes
    .filter((node): node is HTMLImageElement => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0)
    .map(node => Number(getComputedStyle(node).opacity)));
  const tileImageUrls = await page.locator('.leaflet-tile').evaluateAll(nodes => nodes
    .filter((node): node is HTMLImageElement => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0)
    .map(node => node.currentSrc || node.src));
  assert(tileImageUrls.length >= 12, 'Map viewport must paint multiple real tiles; loaded=' + tileImageUrls.length + ', network=' + JSON.stringify(tileNetwork) + ', failures=' + JSON.stringify(tileFailures));
  assert(tileImageUrls.some(url => url.includes('tile.openstreetmap.org') || url.includes('basemaps.cartocdn.com')),
    'Map must render actual provider tiles');
  if (tileProvider === 'openstreetmap') {
    assert(tileNetwork.some(tile => tile.status === 200 && tile.host === 'tile.openstreetmap.org'),
      'OSM fallback must actually load tiles; network=' + JSON.stringify(tileNetwork) + ', failed=' + JSON.stringify(tileFailures));
  }
  await page.screenshot({ path: '/tmp/avtopoisk-map-e2e.png', fullPage: false });

  await page.getByRole('button', { name: /^Ehtiyot qismlar \(/ }).click();
  const listingSelection = page.getByRole('button', { name: 'Xaritada ko‘rish: ' + seededListing.title });
  await listingSelection.click();
  assert.equal(await listingSelection.getAttribute('aria-pressed'), 'true', 'Selecting a listing from the map list must update its pressed state');
  await page.waitForFunction(() => document.querySelectorAll('.macos-capsule-marker').length > 0, undefined, { timeout: 15000 });
  const listingPinTexts = await page.locator('.macos-capsule-marker').evaluateAll(nodes =>
    nodes.map(node => node.textContent || ''));
  const estimatedPins = listingPinTexts.filter(text => text.includes('Taxminiy avtobozor markazi (GPS aniqlanmagan)'));
  assert(estimatedPins.length > 0,
    'Listing map pins must show estimated coordinates when the seller has no exact pin');
  assert(estimatedPins.every(text => !text.includes('Aniq do‘kon manzili')),
    'An estimated location marker must not be labeled as an exact store address');

  // Telegram Mini App surface is the same responsive catalog, with Telegram WebApp present.
  const miniContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36',
    extraHTTPHeaders: { 'x-forwarded-for': `192.0.2.${testIpSequence++}` },
  });
  await miniContext.route('https://telegram.org/**', route => route.abort());
  await miniContext.addInitScript(() => {
    Object.defineProperty(window, 'Telegram', { configurable: true, value: {
      WebApp: {
        initData: '', platform: 'android',
        ready: () => undefined, expand: () => undefined, close: () => undefined,
      },
    } });
  });
  const miniPage = await miniContext.newPage();
  await visit(miniPage, Role.BUYER, '/');
  await miniPage.getByRole('heading', { name: 'Qaysi detal kerak?' }).waitFor();
  assert.equal(await miniPage.getByRole('navigation', { name: 'Asosiy navigatsiya' }).isVisible(), true);
  await miniContext.close();
  await context.close();

  assert.equal(pageErrors.length, 0, 'Browser runtime errors: ' + pageErrors.join(' | '));
  console.log(JSON.stringify({
    result: 'PASS',
    database: 'local PostgreSQL only',
    roles: roles,
    routesChecked: routeReport,
    carFilter: 'Chevrolet Cobalt 2024 returned the seeded listing',
    map: 'Andijon listing, price, estimated coordinates, distance, store and listing pin badges, no-photo state and no API KEY REQUIRED verified (' + tileProvider + ', ' + tileImageUrls.length + ' loaded tiles)',
    mapListSelection: 'Store and listing selection buttons update aria-pressed and selected map pin',
    tileNetwork,
    tileFailures,
    tileOpacity,
    sellerAdminApi: '403 Forbidden',
    buyerSellerPages: 'redirected to /seller/register',
    authProviders: ['google', 'email-otp'],
    miniApp: '390x844 responsive catalog with Telegram WebApp shim loaded',
    pageErrors,
    screenshots: ['/tmp/avtopoisk-map-e2e.png', '/tmp/avtopoisk-garage-e2e.png'],
  }, null, 2));
}

main().catch(error => {
  console.error('E2E browser check failed:', error);
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close().catch(() => undefined);
  await prisma.user.deleteMany({ where: { id: { in: testUsers.map(user => user.id) } } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
  if (startedServer && server && !server.killed) server.kill('SIGTERM');
});
