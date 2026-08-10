import { chromium } from '@playwright/test';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 400 } });
await page.goto('http://localhost:3000/orders?t=' + Date.now(), { waitUntil: 'networkidle', });
await page.waitForSelector('h1:has-text("Books Borrowed")');

const sel = page.locator('select[id^="reader-"]').first();
const info = await sel.evaluate((el) => {
  const cs = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return {
    appearance: cs.appearance,
    webkitAppearance: cs.webkitAppearance,
    backgroundImage: cs.backgroundImage.slice(0, 80),
    backgroundPosition: cs.backgroundPosition,
    backgroundSize: cs.backgroundSize,
    backgroundRepeat: cs.backgroundRepeat,
    paddingRight: cs.paddingRight,
    className: el.className,
    width: rect.width,
  };
});
console.log(JSON.stringify(info, null, 2));

// Also confirm the class rule actually made it into the served CSS
const html = await page.content();
console.log('has select-chevron class on el:', info.className.includes('select-chevron'));
