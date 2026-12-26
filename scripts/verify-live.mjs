import { chromium } from '@playwright/test';

const base = (process.env.LIVE_URL || 'https://typing-trainer-blush.vercel.app').replace(/\/$/u, '');
const failures = [];
let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) failures.push(message);
}

async function get(path) {
  const response = await fetch(`${base}${path}`, { headers: { 'cache-control': 'no-cache' } });
  return { response, text: await response.text() };
}

const root = await get('/');
check(root.response.status === 200, `GET / returned ${root.response.status}`);
const headers = root.response.headers;
const csp = headers.get('content-security-policy') || '';
for (const directive of ["default-src 'self'", "script-src 'self'", "font-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'"]) {
  check(csp.includes(directive), `CSP is missing ${directive}`);
}
check(headers.get('x-content-type-options') === 'nosniff', 'Missing X-Content-Type-Options: nosniff');
check(headers.get('x-frame-options') === 'DENY', 'Missing X-Frame-Options: DENY');
check((headers.get('referrer-policy') || '').length > 0, 'Missing Referrer-Policy');
check((headers.get('permissions-policy') || '').includes('microphone=()'), 'Permissions-Policy does not disable microphone');
check((headers.get('strict-transport-security') || '').includes('max-age='), 'Missing Strict-Transport-Security');
check((headers.get('cross-origin-opener-policy') || '') === 'same-origin', 'Missing Cross-Origin-Opener-Policy: same-origin');
check(/<html[^>]+lang="en"/iu.test(root.text), 'Document is missing lang="en"');
check(root.text.includes('rel="manifest"'), 'Document does not link the web app manifest');

const manifest = await get('/manifest.webmanifest');
check(manifest.response.status === 200, `GET /manifest.webmanifest returned ${manifest.response.status}`);
try {
  const data = JSON.parse(manifest.text);
  check(typeof data.name === 'string' && data.name.length > 0, 'Manifest is missing a name');
  check(data.display === 'standalone', 'Manifest display is not standalone');
  check(typeof data.start_url === 'string', 'Manifest is missing start_url');
  const icons = Array.isArray(data.icons) ? data.icons : [];
  check(icons.some((icon) => icon.sizes === '192x192'), 'Manifest is missing a 192x192 icon');
  check(icons.some((icon) => icon.sizes === '512x512'), 'Manifest is missing a 512x512 icon');
  check(icons.some((icon) => String(icon.purpose || '').includes('maskable')), 'Manifest is missing a maskable icon');
  for (const icon of icons) {
    const iconResponse = await fetch(new URL(icon.src, `${base}/`));
    check(iconResponse.status === 200, `Manifest icon ${icon.src} returned ${iconResponse.status}`);
  }
} catch (error) {
  check(false, `Manifest is not valid JSON: ${error.message}`);
}

const sw = await get('/sw.js');
check(sw.response.status === 200, `GET /sw.js returned ${sw.response.status}`);
check(sw.text.includes('type-ap-shell-v2'), 'Service worker cache name was not found');
check(sw.text.includes("url.pathname.startsWith('/api/')"), 'Service worker must not cache API responses');

const robots = await get('/robots.txt');
check(robots.response.status === 200, `GET /robots.txt returned ${robots.response.status}`);

const api = await get('/api/generate');
check(api.response.status === 200, `GET /api/generate returned ${api.response.status}`);
let apiBody = null;
try {
  apiBody = JSON.parse(api.text);
  check(typeof apiBody.configured === 'boolean', 'GET /api/generate did not return a configured boolean');
} catch {
  check(false, 'GET /api/generate did not return JSON');
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const externalRequests = [];
  const failedRequests = [];
  const consoleErrors = [];
  const pageErrors = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(`${base}/`) && url !== base && !url.startsWith('data:') && !url.startsWith('blob:')) externalRequests.push(url);
  });
  page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`));
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().includes('/api/generate')) failedRequests.push(`${response.status()} ${response.url()}`);
  });
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.clock.install();
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Training dashboard' }).waitFor({ timeout: 15000 });
  check((await page.locator('.sidebar nav .nav-item').count()) === 14, 'Sidebar does not list all 14 navigation destinations');
  check((await page.title()).length > 0, 'Document title is empty');
  await page.evaluate(() => document.fonts.ready);
  const loadedFonts = await page.evaluate(() => [...document.fonts].filter((font) => font.status === 'loaded').length);
  check(loadedFonts > 0, 'No self-hosted fonts finished loading');
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(desktopOverflow <= 1, `Desktop layout overflows horizontally by ${desktopOverflow}px`);

  await page.getByRole('button', { name: /Passage Library/ }).click();
  await page.getByRole('button', { name: /Clear Communication/ }).click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('button', { name: /Start session/ }).click();
  const input = page.getByRole('textbox', { name: 'Type the passage here' });
  await input.waitFor();
  await page.clock.fastForward(60_000);
  const passageText = "A clear message respects the reader's time. State the purpose first, arrange each point in a useful order, and remove words that add no meaning. Before sending, check names, dates, figures, and attachments.";
  await input.fill(passageText);
  await page.getByRole('heading', { name: 'Good work. Keep going.' }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Practice History' }).click();
  await page.getByText('Clear Communication').waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Training dashboard' }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Practice History' }).click();
  await page.getByText('Clear Communication').waitFor();

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Training dashboard' }).waitFor({ timeout: 15000 });
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(mobileOverflow <= 1, `Mobile layout overflows horizontally by ${mobileOverflow}px`);
  await page.getByRole('button', { name: 'Menu' }).click();
  check(await page.locator('.sidebar.mobile-open nav .nav-item').first().isVisible(), 'Mobile navigation menu did not open');

  check(externalRequests.length === 0, `Cross-origin requests detected: ${externalRequests.join(', ')}`);
  check(failedRequests.length === 0, `Failed requests detected: ${failedRequests.join('; ')}`);
  check(consoleErrors.length === 0, `Console errors detected: ${consoleErrors.join('; ')}`);
  check(pageErrors.length === 0, `Uncaught page errors detected: ${pageErrors.join('; ')}`);
  await context.close();
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(`Live verification failed (${failures.length} of ${checks} checks):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Live verification passed: ${checks} checks against ${base}`);
console.log(`AI generation endpoint configured: ${apiBody?.configured === true}`);
