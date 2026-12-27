import puppeteer from 'puppeteer-core';
const url = process.argv[2];
const out = process.argv[3] || 'shots';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
});
async function grab(name, vp, scrollTo) {
  const page = await browser.newPage();
  await page.setViewport(vp);
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(async () => { await document.fonts.ready; });
  if (scrollTo) {
    const y = await page.evaluate(sel => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : 0;
    }, scrollTo);
    await page.evaluate(y => window.scrollTo(0, y), y);
  }
  await new Promise(r => setTimeout(r, 1400));
  await page.screenshot({ path: `${out}/${name}.png` });
  const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  console.log(name, JSON.stringify(d));
  await page.close();
}
await grab('live-desktop', { width: 1440, height: 900, deviceScaleFactor: 1 }, null);
await grab('live-desktop-roast', { width: 1440, height: 900, deviceScaleFactor: 1 }, '.roast');
await grab('live-mobile', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, null);
await grab('live-mobile-origin', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, '#origin');
await browser.close();
