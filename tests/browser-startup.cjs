'use strict';
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  try {
    for (const viewport of [{ width: 1365, height: 768 }, { width: 390, height: 844 }]) {
      const deviceScaleFactor = viewport.width === 1365 ? 4 : 1;
      const page = await browser.newPage({ viewport, deviceScaleFactor, hasTouch: viewport.width === 390, isMobile: viewport.width === 390 });
      page.on('pageerror', error => failures.push(viewport.width + 'px page error: ' + error.stack));
      page.on('console', message => {
        if (message.type() === 'error') failures.push(viewport.width + 'px console error: ' + message.text());
      });
      const response = await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
      if (!response || !response.ok()) throw new Error('HTTP shell failed at ' + viewport.width + 'px');
      await page.waitForSelector('#board-canvas', { timeout: 15000 });
      await page.waitForFunction(() => { const el = document.querySelector('#board-canvas'); return el && (el.dataset.renderState === 'ready' || el.dataset.renderState === 'error'); }, null, { timeout: 10000 });
      await page.waitForTimeout(300);
      const canvas = await page.locator('#board-canvas').evaluate(el => {
        const rect = el.getBoundingClientRect();
        const context = el.getContext('2d');
        const x = Math.max(0, Math.min(el.width - 1, Math.floor(el.width / 2)));
        const y = Math.max(0, Math.min(el.height - 1, Math.floor(el.height / 2)));
        const pixel = context && el.width && el.height ? Array.from(context.getImageData(x, y, 1, 1).data) : [];
        return { width: el.width, height: el.height, cssWidth: rect.width, cssHeight: rect.height, pixel, renderState: el.dataset.renderState, renderError: el.dataset.renderError || '', renderDpr: Number(el.dataset.renderDpr || 0) };
      });
      if (canvas.renderState !== 'ready') failures.push(viewport.width + 'px canvas renderer did not reach ready state: ' + JSON.stringify(canvas));
      if (canvas.width * canvas.height > 6 * 1024 * 1024) failures.push(viewport.width + 'px canvas exceeded the backing-pixel budget: ' + JSON.stringify(canvas));
      if (canvas.width < 100 || canvas.height < 100 || canvas.cssWidth < 100 || canvas.cssHeight < 100) {
        failures.push(viewport.width + 'px canvas has invalid dimensions: ' + JSON.stringify(canvas));
      }
      if (canvas.pixel.length !== 4 || canvas.pixel[3] < 200) {
        failures.push(viewport.width + 'px canvas did not paint its initial board: ' + JSON.stringify(canvas));
      }
      if (deviceScaleFactor > 1 && canvas.renderDpr >= deviceScaleFactor) {
        failures.push(viewport.width + 'px high-DPI canvas did not exercise a capped backing scale: ' + JSON.stringify(canvas));
      }
      if (viewport.width === 390) {
        const mobileCanvas = page.locator('#board-canvas');
        const mobileBounds = await mobileCanvas.boundingBox();
        const mobileStart = { x: mobileBounds.x + mobileBounds.width * 0.30, y: mobileBounds.y + mobileBounds.height * 0.30 };
        const mobileEnd = { x: mobileBounds.x + mobileBounds.width * 0.48, y: mobileBounds.y + mobileBounds.height * 0.52 };
        await page.locator('[data-tool="board-rect"]').click();
        await page.mouse.move(mobileStart.x, mobileStart.y);
        await page.mouse.down();
        await page.mouse.move(mobileEnd.x, mobileEnd.y);
        await page.mouse.up();
        await page.locator('[data-tool="edit"]').click();
        await page.touchscreen.tap(mobileStart.x, mobileStart.y);
        const touchSelection = await page.locator('#selection-info').innerText();
        if (!touchSelection.includes('vertex selected')) failures.push('Android-style touch input did not select a Board node: ' + touchSelection);
      }
      if (viewport.width === 1365) {
        await page.locator('[data-tool="procedural"]').click();
        await page.locator('#tool-engine').waitFor({ state: 'visible', timeout: 5000 });
        await page.locator('#tool-engine').selectOption('nexus-hybrid');
        if (await page.locator('#trace-density').isDisabled()) failures.push('Nexus Hybrid density control should remain enabled');
        await page.locator('#trace-density').fill('85');
        await page.locator('#tool-edge-weighting').selectOption('on');
        await page.locator('#tool-proc-edge-strength').fill('0.4');
        await page.locator('#tool-proc-stroke-weight').selectOption('heavy');
        await page.locator('#tool-proc-stroke-variation').check();
        await page.locator('#tool-proc-start-pad').selectOption('outline-circle');
        await page.locator('#tool-proc-end-pad').selectOption('square');
        await page.locator('#tool-proc-pad-randomize').check();
        await page.locator('#tool-proc-pad-probability').fill('0.75');
        await page.locator('[data-tool-action="generate"]').click();
        await page.waitForTimeout(300);
        const generatedState = await page.locator('#board-canvas').evaluate(el => ({ state: el.dataset.renderState, error: el.dataset.renderError || '' }));
        if (generatedState.state !== 'ready') failures.push('Nexus Hybrid with weighted routes and terminal styling failed to render: ' + JSON.stringify(generatedState));
        const editorCanvas = page.locator('#board-canvas');
        const bounds = await editorCanvas.boundingBox();
        const start = { x: bounds.x + bounds.width * 0.28, y: bounds.y + bounds.height * 0.30 };
        const end = { x: bounds.x + bounds.width * 0.47, y: bounds.y + bounds.height * 0.52 };
        await page.locator('[data-tool="board-rect"]').click();
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(end.x, end.y);
        await page.mouse.up();
        await page.locator('[data-tool="edit"]').click();
        await page.mouse.click(start.x, start.y);
        if (!(await page.locator('#selection-info').innerText()).includes('vertex selected')) {
          failures.push('4x-DPR mouse input did not select the vertex at its rendered canvas position');
        }
      }
      await page.close();
    }
    const filePage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    filePage.on('pageerror', error => failures.push('file mode page error: ' + error.stack));
    filePage.on('console', message => { if (message.type() === 'error') failures.push('file mode console error: ' + message.text()); });
    await filePage.goto('file://' + path.resolve('index.html'), { waitUntil: 'domcontentloaded' });
    await filePage.waitForSelector('#app-mount iframe', { timeout: 15000 });
    const fileCanvas = filePage.frameLocator('#app-mount iframe').locator('#board-canvas');
    await fileCanvas.waitFor({ state: 'visible', timeout: 15000 });
    await filePage.waitForTimeout(500);
    const filePaint = await fileCanvas.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const pixel = Array.from(el.getContext('2d').getImageData(Math.floor(el.width / 2), Math.floor(el.height / 2), 1, 1).data);
      return { width: el.width, height: el.height, cssWidth: rect.width, cssHeight: rect.height, pixel, renderState: el.dataset.renderState, renderError: el.dataset.renderError || '' };
    });
    if (filePaint.renderState !== 'ready' || filePaint.width * filePaint.height > 6 * 1024 * 1024 || filePaint.width < 100 || filePaint.height < 100 || filePaint.cssWidth < 100 || filePaint.cssHeight < 100 || filePaint.pixel[3] < 200) {
      failures.push('file mode canvas did not paint: ' + JSON.stringify(filePaint));
    }
    await filePage.close();
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(failures.join('\\n'));
    process.exit(1);
  }
  console.log('PCB editor startup smoke test passed at desktop, mobile and local-file mode.');
})().catch(error => { console.error(error); process.exit(1); });
