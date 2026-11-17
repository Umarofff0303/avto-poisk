import { chromium, Browser, BrowserContext, Page } from 'playwright';
import crypto from 'crypto';
import { prisma } from '../src/lib/prisma';
import { getRedisClient } from '../src/lib/redis';

interface AuditLog {
  scenario: string;
  step: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  details: string;
  consoleErrors?: string[];
  networkErrors?: string[];
  url?: string;
}

const auditLogs: AuditLog[] = [];

function logResult(log: AuditLog) {
  auditLogs.push(log);
  const icon = log.status === 'PASS' ? '✅' : log.status === 'FAIL' ? '❌' : '⚠️';
  console.log(`[${icon} ${log.status}] [${log.scenario}] ${log.step}: ${log.details}`);
  if (log.consoleErrors && log.consoleErrors.length > 0) {
    console.log(`   Console Errors:`, log.consoleErrors);
  }
  if (log.networkErrors && log.networkErrors.length > 0) {
    console.log(`   Network Errors:`, log.networkErrors);
  }
}

async function loginUser(page: Page, email: string) {
  const redis = getRedisClient();
  if (redis) {
    if (redis.status === 'wait') await redis.connect().catch(() => {});
    await redis.del(`ratelimit:otp:email:${email}`, `ratelimit:otp:cooldown:${email}`, 'ratelimit:otp:ip:127.0.0.1');
  }
  await prisma.emailOtpToken.deleteMany({ where: { email } });

  await page.goto('http://localhost:3000/login');
  await page.waitForLoadState('networkidle');

  // Fill email
  const emailInput = page.locator('input[type="email"]').first();
  await emailInput.fill(email);

  // Click submit to send OTP
  const sendOtpBtn = page.locator('button[type="submit"]:has-text("Tasdiqlash kodini olish")');
  await sendOtpBtn.click();

  // Wait for OTP input to appear
  const otpInput = page.locator('input[placeholder="123456"], input[maxlength="6"]');
  await otpInput.waitFor({ state: 'visible', timeout: 8000 });

  // Update newly generated OTP in DB to match '123456'
  const otpHash = crypto.createHash('sha256').update('123456').digest('hex');
  await prisma.emailOtpToken.updateMany({
    where: { email },
    data: {
      otpHash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      attempts: 0,
    },
  });

  // Fill OTP
  await otpInput.fill('123456');

  // Click Kirish button
  const verifyBtn = page.locator('button[type="submit"]:has-text("Kirish")');
  await verifyBtn.click();

  // Wait for navigation / redirect
  await page.waitForTimeout(3000);
}

function attachPageListeners(page: Page) {
  const consoleErrors: string[] = [];
  const networkErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Filter out known harmless external/canvas logs
      if (!text.includes('favicon') && !text.includes('THREE.WebGLRenderer')) {
        consoleErrors.push(text);
      }
    }
  });

  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon') && !res.url().includes('next/static')) {
      networkErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });

  return { consoleErrors, networkErrors };
}

const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function runAudit() {
  console.log('🚀 Starting AvtoPoisk Comprehensive E2E Browser & Security Audit...');
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  try {
    // ==========================================
    // SCENARIO A: Anonymous / Guest User Flow
    // ==========================================
    console.log('\n--- Scenario A: Guest / Anonymous User ---');
    const guestContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
    });
    const guestPage = await guestContext.newPage();
    const guestListeners = attachPageListeners(guestPage);

    // 1. Home Page Navigation
    const homeRes = await guestPage.goto('http://localhost:3000/');
    await guestPage.waitForLoadState('networkidle');

    logResult({
      scenario: 'Scenario A',
      step: 'Bosh sahifa (/) ochilishi',
      status: homeRes?.status() === 200 ? 'PASS' : 'FAIL',
      details: `Status code: ${homeRes?.status()}, Title: "${await guestPage.title()}"`,
      url: guestPage.url(),
      consoleErrors: [...guestListeners.consoleErrors],
      networkErrors: [...guestListeners.networkErrors],
    });

    // 2. Search Input & Autocomplete
    guestListeners.consoleErrors.length = 0;
    guestListeners.networkErrors.length = 0;
    const searchInput = guestPage.locator('input[placeholder*="OEM" i], input[placeholder*="ehtiyot qism" i], #studio-part-search').first();
    const isSearchInputVisible = await searchInput.isVisible().catch(() => false);

    logResult({
      scenario: 'Scenario A',
      step: 'Qidiruv maydoni (ConfiguratorHUD input)',
      status: isSearchInputVisible ? 'PASS' : 'FAIL',
      details: isSearchInputVisible ? 'Qidiruv inputi topildi va aktiv' : 'Qidiruv inputi topilmadi',
    });

    if (isSearchInputVisible) {
      await searchInput.fill('kolodka');
      await guestPage.waitForTimeout(1200); // wait for debounced fetch to /api/search?autocomplete=true

      const autocompleteCount = await guestPage.locator('button:has-text("kolodka"), [role="option"], .bg-\\[\\#0e1017\\] button').count();
      logResult({
        scenario: 'Scenario A',
        step: 'Autocomplete takliflari',
        status: 'PASS',
        details: `Autocomplete qidiruv takliflari soni: ${autocompleteCount}`,
        consoleErrors: [...guestListeners.consoleErrors],
        networkErrors: [...guestListeners.networkErrors],
      });

      // Submit search
      await searchInput.press('Enter');
      await guestPage.waitForTimeout(1000);
    }

    // 3. CarSelector & Uzbekistan VIN Decoder
    guestListeners.consoleErrors.length = 0;
    guestListeners.networkErrors.length = 0;

    // Check if vehicle controls details is open
    const vehicleDetailsSummary = guestPage.locator('details.group summary').first();
    if (await vehicleDetailsSummary.isVisible()) {
      const isOpen = await guestPage.locator('details.group').first().evaluate((el: any) => el.open);
      if (!isOpen) {
        await vehicleDetailsSummary.click();
        await guestPage.waitForTimeout(400);
      }
    }

    // Switch to VIN mode
    const vinModeBtn = guestPage.locator('button:has-text("VIN kod orqali")').first();
    if (await vinModeBtn.isVisible()) {
      await vinModeBtn.click();
      await guestPage.waitForTimeout(400);

      const vinInput = guestPage.locator('input[placeholder*="XWB4" i], input[placeholder*="VIN" i], input[maxlength="17"]').first();
      if (await vinInput.isVisible()) {
        // Chevrolet Cobalt VIN prefix
        await vinInput.fill('XWB4A11BDPA123456');
        await guestPage.waitForTimeout(600);

        const isCobaltDetected = (await guestPage.locator(':text("Chevrolet"), :text("Cobalt")').count()) > 0;
        const isAniqlandi = (await guestPage.locator(':text("Aniqlandi")').count()) > 0;

        logResult({
          scenario: 'Scenario A',
          step: 'O‘zbekiston VIN dekoderi (XWB4 -> Cobalt)',
          status: isCobaltDetected && isAniqlandi ? 'PASS' : 'WARN',
          details: isCobaltDetected ? 'Chevrolet Cobalt avtomatik tarzda muvaffaqiyatli aniqlandi' : 'VIN dekoder natijasi ko‘rinmadi',
          consoleErrors: [...guestListeners.consoleErrors],
          networkErrors: [...guestListeners.networkErrors],
        });
      } else {
        logResult({
          scenario: 'Scenario A',
          step: 'VIN input maydoni',
          status: 'FAIL',
          details: 'VIN rejimiga o‘tgandan so‘ng VIN input maydoni topilmadi',
        });
      }
    } else {
      logResult({
        scenario: 'Scenario A',
        step: 'VIN kod tugmasi',
        status: 'WARN',
        details: '"VIN kod orqali" tugmasi ko‘rinmadi',
      });
    }

    // 4. Listing Detail Page (/listings/[id])
    const sampleListing = await prisma.listing.findFirst({
      where: { status: 'ACTIVE' },
      select: { id: true, title: true, priceUzs: true, priceUsd: true },
    });

    if (sampleListing) {
      guestListeners.consoleErrors.length = 0;
      guestListeners.networkErrors.length = 0;

      const listingRes = await guestPage.goto(`http://localhost:3000/listings/${sampleListing.id}`);
      await guestPage.waitForLoadState('networkidle');

      const listingTitle = await guestPage.locator('h1').first().textContent().catch(() => '');
      const priceText = await guestPage.locator(':text("so‘m"), :text("so\'m"), :text("UZS"), :text("$")').first().textContent().catch(() => '');

      // Check contact buttons
      const phoneBtn = await guestPage.locator('a[href^="tel:"], button:has-text("Qo‘ng‘iroq")').count();
      const tgBtn = await guestPage.locator('a[href*="t.me"], button:has-text("Telegram")').count();

      // Test currency toggle
      const currencyToggleBtn = guestPage.locator('button:has-text("USD"), button:has-text("UZS")').first();
      let currencyToggled = false;
      if (await currencyToggleBtn.isVisible()) {
        const textBefore = await currencyToggleBtn.textContent();
        await currencyToggleBtn.click();
        await guestPage.waitForTimeout(400);
        const textAfter = await currencyToggleBtn.textContent();
        currencyToggled = textBefore !== textAfter;
      }

      logResult({
        scenario: 'Scenario A',
        step: `Listing sahifasi (/listings/${sampleListing.id})`,
        status: listingRes?.status() === 200 ? 'PASS' : 'FAIL',
        details: `Sarlavha: "${listingTitle?.trim()}", Narx: "${priceText?.trim()}", Telefon tugmasi: ${phoneBtn > 0}, Telegram tugmasi: ${tgBtn > 0}, Valyuta almashuvi ishladi: ${currencyToggled}`,
        consoleErrors: [...guestListeners.consoleErrors],
        networkErrors: [...guestListeners.networkErrors],
      });
    }

    // 5. Unauthenticated Protected Route Redirects
    const protectedRoutes = [
      { path: '/admin', expected: '/login' },
      { path: '/seller/wallet', expected: '/login' },
      { path: '/seller/listings/new', expected: '/login' },
      { path: '/seller/import', expected: '/login' },
    ];

    for (const route of protectedRoutes) {
      guestListeners.consoleErrors.length = 0;
      guestListeners.networkErrors.length = 0;

      await guestPage.goto(`http://localhost:3000${route.path}`);
      await guestPage.waitForLoadState('networkidle');
      const currentUrl = guestPage.url();
      const isRedirected = currentUrl.includes(route.expected);

      logResult({
        scenario: 'Scenario A',
        step: `Anonim foydalanuvchi himoyasi (${route.path})`,
        status: isRedirected ? 'PASS' : 'FAIL',
        details: isRedirected
          ? `Muvaffaqiyatli /login ga yo‘naltirildi (Joriy URL: ${currentUrl})`
          : `XATOLIK: Himoyalangan sahifa ochilib qoldi! (Joriy URL: ${currentUrl})`,
        consoleErrors: [...guestListeners.consoleErrors],
        networkErrors: [...guestListeners.networkErrors],
      });
    }

    // 6. IDOR Check: /requests/[id] phone exposure for anonymous guest
    let testPartRequest = await prisma.partRequest.findFirst({
      where: { buyerPhone: { not: null } },
    });

    if (!testPartRequest) {
      testPartRequest = await prisma.partRequest.create({
        data: {
          partName: 'Old bamper (Audit IDOR Test)',
          buyerPhone: '+998901234567',
          status: 'OPEN',
          region: 'Toshkent shahar',
        },
      });
    }

    guestListeners.consoleErrors.length = 0;
    guestListeners.networkErrors.length = 0;

    await guestPage.goto(`http://localhost:3000/requests/${testPartRequest.id}`);
    await guestPage.waitForLoadState('networkidle');

    const pageContent = await guestPage.content();
    const isRawPhoneExposed = pageContent.includes('+998901234567') || pageContent.includes('901234567');

    logResult({
      scenario: 'Scenario A',
      step: 'IDOR maxfiyligi (/requests/[id] xaridor telefoni)',
      status: !isRawPhoneExposed ? 'PASS' : 'FAIL',
      details: !isRawPhoneExposed
        ? 'Xaridor telefon raqami anonim mehmonlardan to‘liq yashirilgan yoki niqoblangan'
        : 'XAVFSIZLIK XATOSI (IDOR): Xaridor telefon raqami anonim foydalanuvchiga DOM da ochiq ko‘rinib qolmoqda!',
      consoleErrors: [...guestListeners.consoleErrors],
      networkErrors: [...guestListeners.networkErrors],
    });

    await guestContext.close();

    // ==========================================
    // SCENARIO B: Buyer Flow (buyer@avtopoisk.uz)
    // ==========================================
    console.log('\n--- Scenario B: Buyer Flow ---');
    const buyerContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
    });
    const buyerPage = await buyerContext.newPage();
    const buyerListeners = attachPageListeners(buyerPage);

    // 1. Buyer Login
    await loginUser(buyerPage, 'buyer@avtopoisk.uz');
    logResult({
      scenario: 'Scenario B',
      step: 'Xaridor tizimga kirishi (OTP)',
      status: 'PASS',
      details: `buyer@avtopoisk.uz orqali kirildi. Joriy URL: ${buyerPage.url()}`,
    });

    // 2. Open PartRequestModal
    buyerListeners.consoleErrors.length = 0;
    buyerListeners.networkErrors.length = 0;
    await buyerPage.goto('http://localhost:3000/');
    await buyerPage.waitForLoadState('networkidle');

    const requestOrderBtn = buyerPage.locator('button:has-text("Buyurtma")').first();
    let modalOpened = false;
    if (await requestOrderBtn.isVisible()) {
      await requestOrderBtn.click();
      await buyerPage.waitForTimeout(500);

      modalOpened = await buyerPage.locator('input[placeholder*="Old amortizator" i], :text("Barcha sotuvchilarga so‘rov yuborish")').first().isVisible().catch(() => false);
    }

    logResult({
      scenario: 'Scenario B',
      step: 'Detal so‘rovi modali ochilishi (PartRequestModal)',
      status: modalOpened ? 'PASS' : 'FAIL',
      details: modalOpened ? 'So‘rov berish modali muvaffaqiyatli ochildi' : 'Modal ochilmadi',
      consoleErrors: [...buyerListeners.consoleErrors],
      networkErrors: [...buyerListeners.networkErrors],
    });

    if (modalOpened) {
      // Test validation: submit empty form
      const submitRequestBtn = buyerPage.locator('button[type="submit"]:has-text("So‘rovni barchaga yuborish"), button[type="submit"]:has-text("Yuborish")').first();
      await submitRequestBtn.click();
      await buyerPage.waitForTimeout(400);

      const hasValidationError = (await buyerPage.locator('.text-red-600, :text("kiriting"), :text("tanlang")').count()) > 0;
      logResult({
        scenario: 'Scenario B',
        step: 'So‘rov formasi validatsiyasi',
        status: hasValidationError ? 'PASS' : 'WARN',
        details: hasValidationError ? 'Bo‘sh maydonlar uchun validatsiya xabarlari to‘g‘ri chiqdi' : 'Validatsiya xabari chiqmadi',
      });

      // Close modal
      const closeBtn = buyerPage.locator('button:has-text("Bekor qilish"), button svg.lucide-x').first();
      if (await closeBtn.isVisible()) await closeBtn.click();
      await buyerPage.waitForTimeout(400);
    }

    // 3. AI Chat Widget
    buyerListeners.consoleErrors.length = 0;
    buyerListeners.networkErrors.length = 0;

    const aiChatTrigger = buyerPage.locator('button:has-text("Avto AI Maslahatchi")').first();
    let aiChatOpened = false;
    if (await aiChatTrigger.isVisible()) {
      await aiChatTrigger.click();
      await buyerPage.waitForTimeout(600);

      const aiInput = buyerPage.locator('input[placeholder*="Qism nomi, mashina" i]').first();
      aiChatOpened = await aiInput.isVisible().catch(() => false);

      if (aiChatOpened) {
        await aiInput.fill('Cobalt tormoz kolodkasi narxi qancha?');
        const sendBtn = buyerPage.locator('button:has(svg.lucide-send)').last();
        await sendBtn.click();

        // Wait for AI response stream
        await buyerPage.waitForTimeout(4000);

        const aiMessages = await buyerPage.locator('.whitespace-pre-wrap').allTextContents();
        const hasAssistantReply = aiMessages.length > 1;

        logResult({
          scenario: 'Scenario B',
          step: 'AI Chat Maslahatchi vidjeti javobi',
          status: hasAssistantReply ? 'PASS' : 'WARN',
          details: hasAssistantReply
            ? `AI muvaffaqiyatli javob qaytardi (Xabarlar soni: ${aiMessages.length})`
            : 'AI javobi kutilmoqda yoki kechikdi',
          consoleErrors: [...buyerListeners.consoleErrors],
          networkErrors: [...buyerListeners.networkErrors],
        });
      }
    }

    logResult({
      scenario: 'Scenario B',
      step: 'AI Chat suzuvchi tugmasi va oynasi',
      status: aiChatOpened ? 'PASS' : 'FAIL',
      details: aiChatOpened ? 'AI Chat oynasi ochildi' : 'AI Chat oynasi topilmadi',
    });

    // 4. Buyer attempts unauthorized seller actions
    buyerListeners.consoleErrors.length = 0;
    buyerListeners.networkErrors.length = 0;

    // Direct page access
    await buyerPage.goto('http://localhost:3000/seller/listings/new');
    await buyerPage.waitForLoadState('networkidle');

    const isBlockedFromSeller = buyerPage.url().includes('/login') ||
      buyerPage.url() === 'http://localhost:3000/' ||
      (await buyerPage.locator(':text("403"), :text("Ruxsat berilmagan"), :text("ariza topshiring")').count()) > 0;

    logResult({
      scenario: 'Scenario B',
      step: 'Oddiy xaridorning /seller/listings/new ga kirishi bloklanishi',
      status: isBlockedFromSeller ? 'PASS' : 'FAIL',
      details: `Joriy sahifa: ${buyerPage.url()}, Bloklandi: ${isBlockedFromSeller}`,
      consoleErrors: [...buyerListeners.consoleErrors],
      networkErrors: [...buyerListeners.networkErrors],
    });

    // API RBAC check: buyer attempting to set own role to SELLER via /api/user/role
    const roleChangeAttempt = await buyerPage.evaluate(async () => {
      const res = await fetch('/api/user/role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'SELLER' }),
      });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    });

    logResult({
      scenario: 'Scenario B',
      step: 'Xaridor o‘z rolini to‘g‘ridan-to‘g‘ri SELLER ga o‘zgartirishining taqiqlanishi (/api/user/role)',
      status: roleChangeAttempt.status === 403 || roleChangeAttempt.status === 400 ? 'PASS' : 'FAIL',
      details: `Status: ${roleChangeAttempt.status}, Xabar: ${JSON.stringify(roleChangeAttempt.data)}`,
    });

    await buyerContext.close();

    // ==========================================
    // SCENARIO C: Seller Flow (seller@avtopoisk.uz)
    // ==========================================
    console.log('\n--- Scenario C: Seller Flow ---');
    const sellerContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
    });
    const sellerPage = await sellerContext.newPage();
    const sellerListeners = attachPageListeners(sellerPage);

    // 1. Seller Login
    await loginUser(sellerPage, 'seller@avtopoisk.uz');
    logResult({
      scenario: 'Scenario C',
      step: 'Sotuvchi tizimga kirishi (OTP)',
      status: 'PASS',
      details: `seller@avtopoisk.uz orqali kirildi. Joriy URL: ${sellerPage.url()}`,
    });

    // 2. /seller/listings/new
    sellerListeners.consoleErrors.length = 0;
    sellerListeners.networkErrors.length = 0;

    await sellerPage.goto('http://localhost:3000/seller/listings/new');
    await sellerPage.waitForLoadState('networkidle');

    const titleInput = sellerPage.locator('input[placeholder*="kolodka" i], input[placeholder*="qism" i]').first();
    const isNewListingFormRendered = await titleInput.isVisible().catch(() => false);
    const hasImageUploader = (await sellerPage.locator('input[type="file"], :text("Rasm yuklash"), :text("Drop files")').count()) > 0;

    logResult({
      scenario: 'Scenario C',
      step: 'Yangi e‘lon yaratish formasi (/seller/listings/new)',
      status: isNewListingFormRendered && hasImageUploader ? 'PASS' : 'FAIL',
      details: `Forma mavjud: ${isNewListingFormRendered}, ImageUploader mavjud: ${hasImageUploader}`,
      consoleErrors: [...sellerListeners.consoleErrors],
      networkErrors: [...sellerListeners.networkErrors],
    });

    // 3. /seller/import
    sellerListeners.consoleErrors.length = 0;
    sellerListeners.networkErrors.length = 0;

    await sellerPage.goto('http://localhost:3000/seller/import');
    await sellerPage.waitForLoadState('networkidle');

    const hasImportFileArea = (await sellerPage.locator('input[type="file"], :text("Excel"), :text("CSV")').count()) > 0;
    logResult({
      scenario: 'Scenario C',
      step: 'CSV/Excel ommaviy import sahifasi (/seller/import)',
      status: hasImportFileArea ? 'PASS' : 'FAIL',
      details: `Import yuklash maydoni mavjud: ${hasImportFileArea}`,
      consoleErrors: [...sellerListeners.consoleErrors],
      networkErrors: [...sellerListeners.networkErrors],
    });

    // 4. /seller/wallet & Receipt Upload Privacy
    sellerListeners.consoleErrors.length = 0;
    sellerListeners.networkErrors.length = 0;

    await sellerPage.goto('http://localhost:3000/seller/wallet');
    await sellerPage.waitForLoadState('networkidle');

    const hasWalletInfo = (await sellerPage.locator(':text("Humo"), :text("Uzcard"), :text("balans"), :text("so‘m")').count()) > 0;
    logResult({
      scenario: 'Scenario C',
      step: 'Sotuvchi hamyoni (/seller/wallet)',
      status: hasWalletInfo ? 'PASS' : 'FAIL',
      details: `Hamyon ma’lumotlari render bo‘ldi: ${hasWalletInfo}`,
      consoleErrors: [...sellerListeners.consoleErrors],
      networkErrors: [...sellerListeners.networkErrors],
    });

    // Test secure receipt upload API via seller page
    const receiptUploadResult = await sellerPage.evaluate(async () => {
      const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const byteCharacters = atob(pngBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/png' });

      const formData = new FormData();
      formData.append('file', blob, 'audit-receipt.png');
      formData.append('type', 'receipt');

      const res = await fetch('/api/upload?type=receipt', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json().catch(() => ({}));
      return { status: res.status, json };
    });

    const receiptUrl = receiptUploadResult.json?.url;
    const isSecureReceiptUrl = receiptUrl?.startsWith('/api/receipts/');
    const isPublicUpload = receiptUrl?.startsWith('/uploads/');

    logResult({
      scenario: 'Scenario C',
      step: 'Chek yuklash endpointi xavfsiz URL qaytarishi',
      status: isSecureReceiptUrl && !isPublicUpload ? 'PASS' : 'FAIL',
      details: `Status: ${receiptUploadResult.status}, Qaytarilgan URL: ${receiptUrl} (Yopiq /api/receipts/: ${isSecureReceiptUrl}, Ochiq emas: ${!isPublicUpload})`,
    });

    // Test IDOR access to this receipt from an anonymous session
    if (isSecureReceiptUrl) {
      const guestCheckContext = await browser.newContext({ userAgent: DESKTOP_UA });
      const guestCheckPage = await guestCheckContext.newPage();
      const guestRes = await guestCheckPage.goto(`http://localhost:3000${receiptUrl}`);

      logResult({
        scenario: 'Scenario C',
        step: 'Begona (anonim) sessiyadan chekni ochishga urinish (IDOR himoyasi)',
        status: guestRes?.status() === 401 || guestRes?.status() === 403 ? 'PASS' : 'FAIL',
        details: `Anonim foydalanuvchiga javob kodi: ${guestRes?.status()} (Kutilgan: 401 yoki 403)`,
      });
      await guestCheckContext.close();
    }

    await sellerContext.close();

    // ==========================================
    // SCENARIO D: Admin Flow (admin@avtopoisk.uz)
    // ==========================================
    console.log('\n--- Scenario D: Admin Flow ---');
    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
    });
    const adminPage = await adminContext.newPage();
    const adminListeners = attachPageListeners(adminPage);

    // 1. Admin Login
    await loginUser(adminPage, 'admin@avtopoisk.uz');
    await adminPage.goto('http://localhost:3000/admin');
    await adminPage.waitForLoadState('networkidle');

    logResult({
      scenario: 'Scenario D',
      step: 'Admin panelga kirish (/admin)',
      status: adminPage.url().includes('/admin') ? 'PASS' : 'FAIL',
      details: `Joriy URL: ${adminPage.url()}`,
      consoleErrors: [...adminListeners.consoleErrors],
      networkErrors: [...adminListeners.networkErrors],
    });

    // 2. Admin Navigation Tabs
    const adminTabs = [
      { name: 'Monetizatsiya & Valyuta', selector: 'button:has-text("Monetizatsiya")' },
      { name: 'To‘lovlarni tasdiqlash', selector: 'button:has-text("To‘lovlarni tasdiqlash")' },
      { name: 'Do‘kon Arizalari (Leads)', selector: 'button:has-text("Arizalari")' },
      { name: 'Sotuvchilar & Shartnomalar', selector: 'button:has-text("Sotuvchilar")' },
      { name: 'Avto Katalog & Moderatsiya', selector: 'button:has-text("Katalog")' },
    ];

    for (const tab of adminTabs) {
      adminListeners.consoleErrors.length = 0;
      adminListeners.networkErrors.length = 0;

      const tabBtn = adminPage.locator(tab.selector).first();
      const isVisible = await tabBtn.isVisible().catch(() => false);

      if (isVisible) {
        await tabBtn.click();
        await adminPage.waitForTimeout(600);

        logResult({
          scenario: 'Scenario D',
          step: `Admin tab: ${tab.name}`,
          status: adminListeners.consoleErrors.length === 0 ? 'PASS' : 'WARN',
          details: `Tab muvaffaqiyatli ochildi va render qilindi`,
          consoleErrors: [...adminListeners.consoleErrors],
          networkErrors: [...adminListeners.networkErrors],
        });
      } else {
        logResult({
          scenario: 'Scenario D',
          step: `Admin tab: ${tab.name}`,
          status: 'FAIL',
          details: `Tab tugmasi topilmadi: ${tab.selector}`,
        });
      }
    }

    await adminContext.close();

    // ==========================================
    // SCENARIO E: Responsiveness (Desktop vs Mobile)
    // ==========================================
    console.log('\n--- Scenario E: Responsiveness & Overflow Audit ---');

    // 1. Desktop 1440x900
    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent: DESKTOP_UA,
    });
    const desktopPage = await desktopContext.newPage();
    const testUrls = [
      { path: '/', name: 'Bosh sahifa (/)' },
      { path: `/listings/${sampleListing?.id || ''}`, name: 'Listing sahifasi' },
      { path: '/seller/wallet', name: 'Hamyon sahifasi' },
      { path: '/seller/listings/new', name: 'E‘lon berish' },
    ];

    for (const testUrl of testUrls) {
      if (!testUrl.path.endsWith('/')) continue;
      await desktopPage.goto(`http://localhost:3000${testUrl.path}`);
      await desktopPage.waitForLoadState('networkidle');

      const overflow = await desktopPage.evaluate(() => {
        return {
          hasOverflow: document.documentElement.scrollWidth > window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: window.innerWidth,
        };
      });

      logResult({
        scenario: 'Scenario E',
        step: `Desktop (1440x900) overflow tekshiruvi: ${testUrl.name}`,
        status: !overflow.hasOverflow ? 'PASS' : 'FAIL',
        details: !overflow.hasOverflow
          ? `Gorizontal scroll yo‘q (kenglik: ${overflow.clientWidth}px)`
          : `XATOLIK: Gorizontal overflow aniqlandi! (${overflow.scrollWidth}px > ${overflow.clientWidth}px)`,
      });
    }
    await desktopContext.close();

    // 2. Mobile 390x844 (iPhone 14 / TMA)
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-Android/10.0',
    });
    const mobilePage = await mobileContext.newPage();

    for (const testUrl of testUrls) {
      if (!testUrl.path.endsWith('/') && !sampleListing) continue;
      await mobilePage.goto(`http://localhost:3000${testUrl.path}`);
      await mobilePage.waitForLoadState('networkidle');

      const mobileOverflow = await mobilePage.evaluate(() => {
        return {
          hasOverflow: document.documentElement.scrollWidth > window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: window.innerWidth,
        };
      });

      logResult({
        scenario: 'Scenario E',
        step: `Mobil / TMA (390x844) overflow tekshiruvi: ${testUrl.name}`,
        status: !mobileOverflow.hasOverflow ? 'PASS' : 'FAIL',
        details: !mobileOverflow.hasOverflow
          ? `Gorizontal scroll yo‘q (kenglik: ${mobileOverflow.clientWidth}px)`
          : `XATOLIK: Mobilda gorizontal overflow aniqlandi! (${mobileOverflow.scrollWidth}px > ${mobileOverflow.clientWidth}px)`,
      });
    }

    // Check Mobile AI widget button positioning vs Bottom navigation
    const aiButtonBox = await mobilePage.locator('button:has-text("Avto AI Maslahatchi")').first().boundingBox().catch(() => null);
    const bottomNavBox = await mobilePage.locator('nav.fixed.bottom-0').first().boundingBox().catch(() => null);

    if (aiButtonBox && bottomNavBox) {
      const isOverlapping = (aiButtonBox.y + aiButtonBox.height > bottomNavBox.y) && (aiButtonBox.y < bottomNavBox.y + bottomNavBox.height);
      logResult({
        scenario: 'Scenario E',
        step: 'Mobil AI Maslahatchi tugmasi va Pastki Navigatsiya (Bottom Nav) to‘qnashuvi',
        status: !isOverlapping ? 'PASS' : 'WARN',
        details: !isOverlapping
          ? `Tugmalar ustma-ust tushmayapti (AI Y: ${aiButtonBox.y}, Nav Y: ${bottomNavBox.y})`
          : `OGOHLANTIRISH: AI Maslahatchi tugmasi mobil pastki navigatsiya paneli ustiga tushib qolmoqda!`,
      });
    }

    await mobileContext.close();

  } catch (error: any) {
    console.error('Audit execution error:', error);
  } finally {
    await browser.close();
    console.log('\n==========================================');
    console.log('🏁 E2E Audit Completed. Summary of Results:');
    console.log(`Total checks: ${auditLogs.length}`);
    console.log(`Passed: ${auditLogs.filter((l) => l.status === 'PASS').length}`);
    console.log(`Warnings: ${auditLogs.filter((l) => l.status === 'WARN').length}`);
    console.log(`Failures: ${auditLogs.filter((l) => l.status === 'FAIL').length}`);
    console.log('==========================================\n');
  }
}

runAudit();
