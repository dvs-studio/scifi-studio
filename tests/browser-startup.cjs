'use strict';
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    for (const viewport of [{ width: 1365, height: 768 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      page.on('pageerror', error => failures.push(viewport.width + 'px page error: ' + error.stack));
      page.on('console', message => {
        if (message.type() === 'error') failures.push(viewport.width + 'px console error: ' + message.text());
      });
      const response = await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
      if (!response || !response.ok()) throw new Error('HTTP shell failed at ' + viewport.width + 'px');
      await page.waitForSelector('#board-canvas', { timeout: 15000 });
      await page.waitForTimeout(1200);
      const canvas = await page.locator('#board-canvas').evaluate(el => {
        const rect = el.getBoundingClientRect();
        const context = el.getContext('2d');
        const x = Math.max(0, Math.min(el.width - 1, Math.floor(el.width / 2)));
        const y = Math.max(0, Math.min(el.height - 1, Math.floor(el.height / 2)));
        const pixel = context && el.width && el.height ? Array.from(context.getImageData(x, y, 1, 1).data) : [];
        return { width: el.width, height: el.height, cssWidth: rect.width, cssHeight: rect.height, pixel };
      });
      if (canvas.width < 100 || canvas.height < 100 || canvas.cssWidth < 100 || canvas.cssHeight < 100) {
        failures.push(viewport.width + 'px canvas has invalid dimensions: ' + JSON.stringify(canvas));
      }
      if (canvas.pixel.length !== 4 || canvas.pixel[3] < 200) {
        failures.push(viewport.width + 'px canvas did not paint its initial board: ' + JSON.stringify(canvas));
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(failures.join('\\n'));
    process.exit(1);
  }
  console.log('PCB editor startup smoke test passed at desktop and mobile viewports.');
})().catch(error => { console.error(error); process.exit(1); });
