import { expect, test, type Page } from 'playwright/test';
import { PDFDocument } from 'pdf-lib';

async function createMinimalPdfBuffer(label: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 400]);
  page.drawText(label, { x: 30, y: 340 });
  const bytes = await doc.save();
  return Buffer.from(bytes);
}

function attachErrorGuards(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore intentional offline simulation network errors when offline
      if (!text.includes('ERR_INTERNET_DISCONNECTED') && !text.includes('Failed to load resource')) {
        consoleErrors.push(text);
      }
    }
  });

  return { pageErrors, consoleErrors };
}

test.describe('Tech With Ibrahim Tools — End-to-End Platform Verification', () => {
  test('Home page renders all 71 tools in English with live network & execution badges and theme switcher', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = attachErrorGuards(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Tech With Ibrahim Tools' })).toBeVisible();

    const toolCards = page.locator('article[data-tool-id]');
    await expect(toolCards).toHaveCount(71);

    // Live network indicator and mode filter counts
    const netPill = page.getByTestId('network-status-pill');
    await expect(netPill).toBeVisible();
    await expect(netPill).toContainText('Online');

    await expect(page.getByRole('button', { name: 'All (71)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Offline Ready (64)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Online Required (7)' })).toBeVisible();

    // Ensure Home UI labels are 100% English (no Bangla characters in visible text)
    const bodyText = await page.locator('main').innerText();
    expect(/[\u0980-\u09FF]/.test(bodyText)).toBe(false);

    // Dark / Light / System theme cycle toggles html.dark class
    const themeBtn = page.locator('button[aria-label^="Switch theme"]');
    const initialDark = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    await themeBtn.click();
    await themeBtn.click();
    const afterTwoClicks = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    // Cycling System -> Light -> Dark -> System must hit both dark=false and dark=true
    await themeBtn.click();
    const afterThreeClicks = await page.evaluate(() =>
      document.documentElement.classList.contains('dark'),
    );
    expect(new Set([initialDark, afterTwoClicks, afterThreeClicks]).size).toBe(2);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Global Search (Ctrl+K and / with input-focus guard) & AI Assistant drawer', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = attachErrorGuards(page);

    await page.goto('/');

    // Focus input on Home page and press `/` -> must NOT open Global Search overlay
    const pageFilterInput = page.getByPlaceholder('Filter tools on this page...');
    await pageFilterInput.click();
    await page.keyboard.press('/');
    await expect(page.getByRole('dialog', { name: 'Global Tool Search' })).toHaveCount(0);

    // Blur input and press `/` -> MUST open Global Search
    await page.locator('h1').click();
    await page.keyboard.press('/');
    const searchDialog = page.getByRole('dialog', { name: 'Global Tool Search' });
    await expect(searchDialog).toBeVisible();

    // Search and navigate via Enter
    const searchInput = searchDialog.getByLabel('Search tools');
    await searchInput.fill('banglish');
    await expect(searchDialog.getByText('Banglish to Bangla (Avro Phonetic)')).toBeVisible();
    await searchInput.press('Enter');
    await expect(page).toHaveURL(/\/tools\/banglish-to-bangla/);

    // Test Ctrl+K toggles Global Search
    await page.keyboard.press('Control+k');
    await expect(searchDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(searchDialog).toHaveCount(0);

    // Test AI Assistant drawer
    await page.getByRole('button', { name: 'Open Smart Tool Assistant' }).click();
    const assistantDialog = page.getByRole('dialog', { name: 'Smart Tool Assistant' });
    await expect(assistantDialog).toBeVisible();

    await assistantDialog
      .getByPlaceholder('Ask what you need to build, convert, or print...')
      .fill('put nid front and back on one a4 pdf');
    await assistantDialog.getByRole('button', { name: 'Send query' }).click();
    await expect(
      assistantDialog.getByRole('link', { name: /NID Front & Back to A4 PDF/i }).first(),
    ).toBeVisible();

    // Click recommendation navigates to tool and closes drawer
    await assistantDialog.getByRole('link', { name: /NID Front & Back to A4 PDF/i }).first().click();
    await expect(page).toHaveURL(/\/tools\/nid-to-pdf/);
    await expect(assistantDialog).toHaveCount(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Shop Mode (/shop), F1-F8 hotkeys (F5 does not reload), Branding, Offline Pack & Alt+W Privacy Wipe', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = attachErrorGuards(page);

    await page.goto('/shop');
    await expect(page.getByRole('heading', { name: 'Shop Mode Counter Workstation' })).toBeVisible();

    // Offline Studio Pack card present
    await expect(page.getByText('Offline Studio Pack Manager')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Verify Pack' })).toBeVisible();

    // Save Shop Branding
    const shopNameInput = page
      .locator('label', { hasText: 'Shop / Studio Name' })
      .locator('..')
      .locator('input');
    await shopNameInput.fill('Ibrahim Digital Press');
    await page.getByRole('button', { name: 'Save Branding Profile' }).click();
    await expect(page.getByText('Shop profile saved to IndexedDB')).toBeVisible();

    // Create a persistent ledger entry in Shop Cash Memo (also tests F5 hotkey!)
    await page.evaluate(() => {
      (window as unknown as { __noReloadMarker?: boolean }).__noReloadMarker = true;
      window.localStorage.setItem('twi:customer:temp', 'secret-customer-file');
      window.localStorage.setItem('twi:session:draft', 'secret-session');
      window.sessionStorage.setItem('temp-nid', '1234567890');
    });

    // Press F5 -> MUST NOT reload page, MUST navigate to F5 pinned tool (shop-cash-memo)
    await page.keyboard.press('F5');
    await expect(page).toHaveURL(/\/tools\/shop-cash-memo/);
    const markerPreserved = await page.evaluate(
      () => (window as unknown as { __noReloadMarker?: boolean }).__noReloadMarker === true,
    );
    expect(markerPreserved).toBe(true);

    // Save a cash memo to the persistent IndexedDB ledger
    await page.getByRole('button', { name: 'Save to Daily Ledger' }).click();
    const savedAlert = page.getByText(/Saved memo .* to IndexedDB Cash Ledger/i);
    await expect(savedAlert).toBeVisible();
    const savedAlertText = (await savedAlert.textContent()) ?? '';
    const memoMatch = /Saved memo (CM-[\w-]+) /.exec(savedAlertText);
    const savedMemoNo = memoMatch?.[1] ?? 'CM-';

    // Verify PrintPortal paper size switching (80mm, 58mm, A4)
    await page.getByRole('button', { name: '58mm', exact: true }).click();
    await expect(page.locator('#print-root .print-portal-sheet')).toHaveAttribute('data-paper-size', '58mm');
    await expect
      .poll(() => page.locator('#twi-dynamic-page-style').textContent())
      .toContain('58mm auto');

    await page.getByRole('button', { name: 'A4', exact: true }).click();
    await expect(page.locator('#print-root .print-portal-sheet')).toHaveAttribute('data-paper-size', 'A4');
    await expect
      .poll(() => page.locator('#twi-dynamic-page-style').textContent())
      .toContain('210mm 297mm');

    await page.getByRole('button', { name: '80mm', exact: true }).click();
    await expect(page.locator('#print-root .print-portal-sheet')).toHaveAttribute('data-paper-size', '80mm');
    await expect
      .poll(() => page.locator('#twi-dynamic-page-style').textContent())
      .toContain('80mm auto');

    // Trigger Alt+W Customer Privacy Wipe
    await page.keyboard.press('Alt+w');
    await expect(page.getByText(/Customer session wiped/i)).toBeVisible();

    // Customer keys MUST be wiped, while Shop Branding & Cash Memo Ledger remain intact
    const storageCheck = await page.evaluate(() => ({
      custLocal: window.localStorage.getItem('twi:customer:temp'),
      sessLocal: window.localStorage.getItem('twi:session:draft'),
      sessStore: window.sessionStorage.getItem('temp-nid'),
    }));
    expect(storageCheck.custLocal).toBeNull();
    expect(storageCheck.sessLocal).toBeNull();
    expect(storageCheck.sessStore).toBeNull();

    // Verify Shop Branding & Cash Ledger entry preserved in UI
    await expect(page.locator('text=Ibrahim Digital Press').first()).toBeVisible();
    await expect(page.getByText(savedMemoNo).first()).toBeVisible();

    // Check 4R paper size on photo-print-sheet
    await page.goto('/tools/photo-print-sheet');
    await page.getByRole('button', { name: '4R Sheet', exact: true }).click();
    await expect(page.locator('#print-root .print-portal-sheet')).toHaveAttribute('data-paper-size', '4R');
    await expect
      .poll(() => page.locator('#twi-dynamic-page-style').textContent())
      .toContain('101.6mm 152.4mm');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Interactive tools (Banglish, GPA/CGPA, QR Maker, PDF Merger uploader, BD Train) & Offline Mode', async ({
    page,
    context,
  }) => {
    const { pageErrors, consoleErrors } = attachErrorGuards(page);

    // 1. Banglish to Bangla
    await page.goto('/tools/banglish-to-bangla');
    const banglishInput = page.locator('textarea').first();
    await banglishInput.fill('ami bangla');
    await expect(page.locator('textarea').nth(1)).toHaveValue('আমি বাংলা');

    // 2. GPA & CGPA Calculator
    await page.goto('/tools/gpa-cgpa-calculator');
    await expect(page.getByText('BD GPA Result (5.00 Scale)')).toBeVisible();
    await expect(page.locator('p.text-4xl')).toContainText('5.00');
    await page.getByRole('button', { name: 'University CGPA (4.00 Scale)' }).click();
    await expect(page.getByText('Cumulative CGPA (4.00 Scale)')).toBeVisible();

    // 3. QR Maker
    await page.goto('/tools/qr-maker');
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByRole('button', { name: /PNG/i }).first()).toBeVisible();

    // 4. PDF Merger via UniversalUploader
    await page.goto('/tools/pdf-merger');
    const pdf1 = await createMinimalPdfBuffer('Document One');
    const pdf2 = await createMinimalPdfBuffer('Document Two');
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles([
      { name: 'doc1.pdf', mimeType: 'application/pdf', buffer: pdf1 },
      { name: 'doc2.pdf', mimeType: 'application/pdf', buffer: pdf2 },
    ]);
    await expect(page.getByText('doc1.pdf')).toBeVisible();
    await expect(page.getByText('doc2.pdf')).toBeVisible();
    await expect(page.getByText('2 files loaded')).toBeVisible();

    // 5. BD Train Info
    await page.goto('/tools/bd-train-info');
    await page.getByPlaceholder(/Search train name/i).fill('Suborno');
    await expect(page.getByText('Suborno Express')).toBeVisible();

    // 6. Offline mode verification (preload banglish-to-bangla & whois chunks in same SPA session, then go offline)
    await page.goto('/tools/banglish-to-bangla');
    await expect(page.locator('textarea').first()).toBeVisible();
    await page.keyboard.press('Control+k');
    const searchDialog = page.getByRole('dialog', { name: 'Global Tool Search' });
    await expect(searchDialog).toBeVisible();
    await searchDialog.getByLabel('Search tools').fill('whois');
    await searchDialog.getByLabel('Search tools').press('Enter');
    await expect(page).toHaveURL(/\/tools\/whois/);

    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.getByTestId('network-status-pill')).toContainText('Offline');
    await expect(page.getByText('Internet Connection Required')).toBeVisible();

    // Navigate via Global Search (SPA navigation, no network reload) to previously loaded offline tool
    await page.keyboard.press('Control+k');
    await expect(searchDialog).toBeVisible();
    await searchDialog.getByLabel('Search tools').fill('banglish');
    await searchDialog.getByLabel('Search tools').press('Enter');
    await expect(page).toHaveURL(/\/tools\/banglish-to-bangla/);
    await page.locator('textarea').first().fill('bangladesh');
    await expect(page.locator('textarea').nth(1)).toHaveValue('বাংলাদেশ');

    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Live Cloudflare Worker API endpoints & SSRF protections', async ({ request }) => {
    // 1. /api/health
    const healthRes = await request.get('/api/health');
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.ok).toBe(true);
    expect(healthJson.service).toBe('tech-with-ibrahim-tools');

    // 2. /api/shorten + /s/:code redirect
    const shortenRes = await request.post('/api/shorten', {
      data: { url: 'https://example.com/e2e-test' },
    });
    expect(shortenRes.status()).toBe(200);
    const shortenJson = await shortenRes.json();
    expect(shortenJson.ok).toBe(true);
    expect(shortenJson.code).toMatch(/^[A-Za-z0-9]{7}$/);

    const redirectRes = await request.get(`/s/${shortenJson.code}`, {
      maxRedirects: 0,
    });
    expect(redirectRes.status()).toBe(302);
    expect(redirectRes.headers()['location']).toBe('https://example.com/e2e-test');

    // 3. /api/courier-check
    const courierRes = await request.post('/api/courier-check', {
      data: { phone: '01712345678' },
    });
    expect(courierRes.status()).toBe(200);
    const courierJson = await courierRes.json();
    expect(courierJson.ok).toBe(true);
    expect(courierJson.operator).toBe('Grameenphone');
    expect(courierJson.couriers).toHaveLength(3);

    // 4. /api/expand SSRF rejection
    const expandSsrf = await request.post('/api/expand', {
      data: { url: 'http://127.0.0.1:4173/api/health' },
    });
    expect(expandSsrf.status()).toBe(400);

    // 5. /api/screenshot SSRF rejection + SVG CSP header check
    const screenshotSsrf = await request.post('/api/screenshot', {
      data: { url: 'http://[::ffff:7f00:1]/' },
    });
    expect(screenshotSsrf.status()).toBe(400);

    const svgRes = await request.get(
      '/api/screenshot?url=https://example.com&format=svg',
    );
    // 200 when internet is available, 502 only in airgapped CI
    expect([200, 502]).toContain(svgRes.status());
    if (svgRes.status() === 200) {
      expect(svgRes.headers()['content-type']).toContain('image/svg+xml');
      expect(svgRes.headers()['content-security-policy']).toContain("default-src 'none'");
      expect(svgRes.headers()['content-security-policy']).toContain('sandbox');
    }

    // 6. /api/yt-thumb host allowlist
    const ytBlocked = await request.get('/api/yt-thumb?url=https://evil.example.com/x.jpg');
    expect(ytBlocked.status()).toBe(403);

    // 7. /api/ai/assistant
    const aiRes = await request.post('/api/ai/assistant', {
      data: { query: 'resize passport photo' },
    });
    expect(aiRes.status()).toBe(200);
    const aiJson = await aiRes.json();
    expect(aiJson.ok).toBe(true);
    expect(aiJson.recommendations.length).toBeGreaterThan(0);
  });

  test('BD Websites Portal, Print & Scan Center, and Bijoy/Avro Word-to-PDF load with zero errors', async ({
    page,
  }) => {
    const { pageErrors, consoleErrors } = attachErrorGuards(page);

    await page.goto('/bd-portal');
    await expect(page.getByRole('heading', { name: /BD Services Portal Directory/i })).toBeVisible();
    await page.getByRole('button', { name: 'All Links List' }).click();
    await expect(page.locator('table')).toBeVisible();

    await page.goto('/bd-portal/epassport-bangladesh');
    await expect(page.getByRole('heading', { name: /Bangladesh e-Passport Online Application/i })).toBeVisible();

    await page.goto('/print-center');
    await expect(page.getByRole('heading', { name: /Print Queue, Tokens & Scanner Hub/i })).toBeVisible();

    await page.goto('/tools/word-to-pdf');
    await expect(page.getByText(/Bijoy \(SutonnyMJ\), Avro\/Unicode & English/i)).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
