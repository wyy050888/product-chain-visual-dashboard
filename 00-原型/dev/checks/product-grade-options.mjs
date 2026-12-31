import assert from 'node:assert/strict';

async function verifyOrigins(page, initial) {
  const group = page.locator('#nsp-origin-tabs');
  const choices = ['A类', 'B类'];
  assert.equal(await group.locator('.nsp-tab-label').innerText(), '自选类型');
  const tab = value => group.locator('[data-nsp-origin="' + value + '"]');
  assert(await group.isVisible());
  assert.deepEqual(await group.locator('button').evaluateAll(nodes => nodes.map(n => n.firstChild.textContent)), ['全部', ...choices]);
  const pool = initial.filtered.filter(row => row.inNewPool && row.developmentType === '自选');
  assert(pool.every(row => choices.includes(row.origin)));
  assert.equal(Number(await tab('all').locator('span').innerText()), initial.visible.filter(row => row.developmentType === '自选').length);
  for (const origin of choices) {
    await tab(origin).click();
    const selected = pool.filter(row => row.origin === origin);
    assert(selected.length > 0);
    assert.equal(await tab(origin).getAttribute('aria-pressed'), 'true');
    const data = await page.evaluate(() => dashboardNewProductsSnapshot());
    assert.equal(Number(await tab(origin).locator('span').innerText()), data.visible.length);
    assert.equal(await page.locator('#nsp-details-count').textContent(), '（' + data.visible.length + '个）');
    assert.deepEqual(data.visible.map(row => row.spuId), initial.visible.filter(row => row.origin === origin).map(row => row.spuId));
    assert(data.successScope.every(row => row.origin === origin));
    assert.equal(Number(await page.locator('[data-nsp-operating="sales"]').getAttribute('data-value')),
      selected.reduce((total, row) => total + row.current.gsvCents, 0));
  }
  await tab('all').click();
  assert.equal(await page.evaluate(() => dashboardNewProductsSnapshot().filtered.filter(row => row.inNewPool).length), pool.length);
  await tab('all').press('ArrowRight');
  assert.equal(await tab(choices[0]).getAttribute('aria-pressed'), 'true');
}

export async function productGradeOptions(page) {
  await page.waitForFunction(() => document.documentElement.dataset.dashboardBoot === 'ready');
  await page.locator('a[href="#new"]').click();
  const tabs = page.locator('#nsp-project-tabs [data-nsp-project]');
  assert.deepEqual(await tabs.evaluateAll(nodes => nodes.map(node => node.dataset.nspProject)), ['all', '自研', '自选', '产品迭代', '-']);
  const initial = await page.evaluate(() => dashboardNewProductsSnapshot());
  const help = page.locator('#nsp-season-tabs > .metric-help');
  const tip = page.locator('#metric-tooltip');
  assert(await help.evaluate(node => {
    const icon = node.getBoundingClientRect(), label = node.nextElementSibling.getBoundingClientRect();
    return icon.left >= 0 && icon.right < label.left && Math.abs(icon.top + icon.height/2 - label.top - label.height/2) < 1;
  }), '筛选说明位于季品左侧并垂直居中');
  await help.hover();
  await tip.waitFor({state:'visible'});
  assert.match(await tip.innerText(), /选项旁的数字.*截至所选日期.*尚未取得季度成功.*同一产品简称只计一次/);
  await page.mouse.move(0,0);
  await tip.waitFor({state:'hidden'});
  assert.equal(await page.locator('[data-nsp-season="all"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#newtop .nsp-distribution').count(),0);
  const pool = initial.filtered.filter(row => row.inNewPool);
  for (const tab of await tabs.all()) {
    const type = await tab.getAttribute('data-nsp-project');
    assert.equal(Number(await tab.locator('span').textContent()), initial.visible.filter(row => type === 'all' || row.developmentType === type).length);
  }
  await page.locator('[data-nsp-season="夏季品"]').click();
  const summer = initial.visible.filter(row => row.season === '夏季品').length;
  for (const attr of ['season="夏季品"', 'category="all"', 'project="all"']) {
    assert.equal(await page.locator('[data-nsp-' + attr + '] span').textContent(), String(summer));
  }
  assert.equal(await page.locator('#nsp-details-count').textContent(), '（' + summer + '个）');
  console.log('夏季品、链群、项目类型与未成功明细一致，共 ' + summer + ' 个');
  await page.locator('[data-nsp-season="all"]').click();
  const title = page.locator('#new .titlegroup h2');
  const origins = page.locator('#nsp-origin-tabs');
  assert(await origins.isHidden());
  assert.equal(await title.innerText(), '新品专项管控');
  await page.locator('#nsp-project-tabs [data-nsp-project="自研"]').click();
  assert.equal(await title.innerText(), '自研新品专项管控');
  assert(await origins.isHidden());
  await page.keyboard.press('ArrowRight');
  assert.equal(await title.innerText(), '自选新品专项管控');
  await page.locator('#time-new [data-time-mode="month"]').click();
  assert.equal(await title.innerText(), '自选新品专项管控');
  assert.equal(await title.locator('[data-nsp-assessment-help]').count(), 1);
  // 和下方基准快照使用同一期间，避免拿季度合计校验日区间。
  await page.locator('#time-new [data-time-mode="' + initial.period.mode + '"]').click();
  await verifyOrigins(page, initial);
  const projectType = '-';
  assert(pool.some(row => row.developmentType === projectType));
  await page.locator('#nsp-project-tabs [data-nsp-project="' + projectType + '"]').click();
  assert(await origins.isHidden());
  assert.equal(await title.innerText(), '新品专项管控');
  const filtered = await page.evaluate(() => dashboardNewProductsSnapshot());
  assert.deepEqual(filtered.visible.map(row => row.spuId), initial.visible.filter(row => row.developmentType === projectType).map(row => row.spuId));
  await page.locator('#nsp-project-tabs [data-nsp-project="自选"]').click();
  assert.equal(await origins.locator('[data-nsp-origin=all]').getAttribute('aria-pressed'), 'true');
  await page.locator('#nsp-project-tabs [data-nsp-project=all]').click();
  assert(await origins.isHidden());
  assert.equal(await title.innerText(), '新品专项管控');
  assert.equal((await page.evaluate(() => dashboardNewProductsSnapshot())).visible.length, initial.visible.length);
  assert.doesNotMatch(await page.locator('#new').innerText(), /未分级/);

  await page.locator('a[href="#matrix"]').click();
  const chart = page.locator('#matrixchart'), matrixLegend = page.locator('#matrix .kpm-chart-legend');
  assert.deepEqual(await matrixLegend.locator(':scope > span').allTextContents(), ['S级', 'A级', 'B级', 'C级']);
  assert.doesNotMatch(await chart.locator('svg').getAttribute('aria-label'), /未分级/);
  const points = await chart.locator('[data-kpm-point]').count();
  await page.locator('#matrix [data-kpm-expand]').click();
  assert(await page.locator('#matrix .kpm-chart-zoom').isVisible());
  assert.doesNotMatch(await page.locator('.kpm-chart-zoom .kpm-chart-legend').innerText(), /未分级/);
  assert.equal(await chart.locator('[data-kpm-point]').count(), points, '清理图例不删除产品点');
  await page.keyboard.press('Escape');
}
