const { expect, test } = require('@playwright/test');

test('renders portal 1.6.5 with canonical repository routes', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle("Eason's Tools");
  await expect(page.locator('.tool-grid')).toBeVisible();
  await expect(page.locator('.release-meta-header')).toContainText('v1.6.5');
  await expect(page.locator('.section-heading')).toContainText('4 个可用 · 1 个开发中 · 3 个测试中');

  await expect(page.locator('a[href="/server-cashflow/"]')).toContainText('零垫资测算');

  await expect(page.locator('a[href="/contract-verification/"]')).toContainText('合同编号核验');

  const conceptCard = page.getByRole('link', { name: '打开 GamePal Invites参考小样（概念）' });
  await expect(conceptCard).toHaveAttribute('href', 'https://gamepal-test.easonx.me/uiux/invites-trial/');
  await expect(conceptCard).toHaveAttribute('data-concept-version', 'INVITES-CONSUMER-CONCEPT-20261211-01');
  const history = page.getByRole('navigation', { name: 'GamePal 历史预览' });
  await expect(history.getByRole('link', { name: 'R3 · 第三轮消费者概念' })).toHaveAttribute('href', 'https://gamepal-test.easonx.me/uiux/r3/');
  await expect(history.getByRole('link', { name: '原 UI/UX 方案预览' })).toHaveAttribute('href', 'https://gamepal-test.easonx.me/uiux/');
  await expect(conceptCard).toContainText('需测试凭据');
  await expect(conceptCard).toContainText('不连接业务系统');
  await expect(conceptCard).toContainText('不产生真实订单或付款');
  await expect(conceptCard).toContainText('2026-12-14 04:45');
  await expect(conceptCard).toContainText('可能提前回收');

  const publicTestCard = page.getByRole('link', { name: '打开 GamePal 公网测试' });
  await expect(publicTestCard).toHaveAttribute('href', 'https://gamepal-test.easonx.me/');
  await expect(publicTestCard).toContainText('需测试凭据');
  await expect(publicTestCard).toContainText('业务应用尚未部署');
  await expect(publicTestCard).toContainText('2026-12-14 04:45');
  await expect(publicTestCard).toContainText('可能提前回收');

  const qrCard = page.locator('a[href="/single-device-dftfa/"]');
  await expect(qrCard.locator('.card-version')).toHaveAttribute(
    'title',
    'single-device-dftfa main · v1.5.1',
  );

  const foodCard = page.locator('a[href="/what-to-eat-today/"]');
  await expect(foodCard.locator('.card-version')).toHaveAttribute(
    'title',
    'what-to-eat-today main · v1.2.0',
  );

  const dataCard = page.locator('a[href="/data-spectrum/"]');
  await expect(dataCard).toContainText('DataSpectrum');
  await expect(dataCard.locator('.card-version')).toHaveAttribute(
    'title',
    'data-spectrum main · v0.4.1',
  );

  const lancelotCard = page.locator('a[href="/lancelot-gamepal-ui-playground/"]');
  await expect(lancelotCard).toContainText('朗世乐');
  await expect(lancelotCard).toContainText('移动 UI 与性能试验场');
  await expect(lancelotCard).toContainText('开发中');
  await expect(lancelotCard).toContainText('v0.1.0');
  await expect(lancelotCard).toContainText('进入试验场');
});


// Catch squeezed grid tracks, overlapping cards, and nowrap text escaping its column.
test('keeps portal cards and headings inside their layout at responsive boundaries', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 390, 768, 820, 1000, 1199, 1200, 1440, 1728]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const problems = await page.evaluate(() => {
      const failures = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) failures.push('page scrolls horizontally');
      const box = (node) => node.getBoundingClientRect();
      const cards = [...document.querySelectorAll('.tool-card')];
      const grid = box(document.querySelector('.tool-grid'));
      const shellNode = document.querySelector('.page-shell');
      const shell = box(shellNode);
      const contentRight = shell.right - parseFloat(getComputedStyle(shellNode).paddingRight);
      for (const [index, card] of cards.entries()) {
        const rect = box(card);
        if (rect.width < 240) failures.push(`card ${index} squeezed to ${rect.width}px`);
        if (rect.left < grid.left - 1 || rect.right > grid.right + 1) failures.push(`card ${index} outside grid`);
        if (rect.right > contentRight + 1 || rect.right > innerWidth + 1) failures.push(`card ${index} outside page`);
        for (const other of cards.slice(index + 1)) {
          const next = box(other);
          if (rect.left < next.right - 1 && rect.right > next.left + 1 && rect.top < next.bottom - 1 && rect.bottom > next.top + 1) failures.push(`card ${index} overlaps another card`);
        }
      }
      for (const node of document.querySelectorAll('.hero h1 span, .card-content h3, .release-meta-header, .preview-history a')) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const parent = box(node);
        if ([...range.getClientRects()].some(rect => rect.right > parent.right + 1)) failures.push(`clipped text: ${node.textContent}`);
      }
      const brand = box(document.querySelector('.brand'));
      const release = box(document.querySelector('.release-meta-header'));
      if (brand.right > release.left && brand.top < release.bottom && brand.bottom > release.top) failures.push('header brand overlaps version');
      return failures;
    });
    expect(problems, `layout at ${width}px`).toEqual([]);
  }
});
