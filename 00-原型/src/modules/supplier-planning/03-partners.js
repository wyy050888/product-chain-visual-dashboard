const scpPartnerIcons = {
  core: '<path d="M6 4h12l4 6-10 11L2 10l4-6ZM2 10h20m-15 0 5 11 5-11-5-6-5 6Z"/>',
  strategic: '<circle cx="12" cy="9" r="6.7"/><path d="m7.6 14.2-1.5 7.5 5.9-3 5.9 3-1.5-7.5M9 9l2 2 3.8-4"/>',
  ecosystem: '<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M5 15v-3h14v3m-7-7v4"/>'
};
function supplierPartnerRoster(group, period) {
  const { start, cutoff, future } = scpRange(period);
  if (future) return { total:[], added:[] };
  const suppliers = new Map(), additions = new Map();
  const bySource = new Map(sampleSpus.map(product=>[product.sourceRow,product]));
  const byCode = new Map(sampleSpus.map(product=>[product.spuCode,product]));
  function add(row, date, code, productName) {
    if (!row.supplierId || !ssiValidDate(date) || date > cutoff) return;
    let supplier = suppliers.get(row.supplierId);
    if (!supplier) {
      supplier = { id:row.supplierId, name:row.name, first:date, links:new Map() };
      suppliers.set(row.supplierId,supplier);
    }
    if (date >= start && (!additions.has(row.supplierId) || additions.get(row.supplierId) > date)) additions.set(row.supplierId,date);
    if (date < supplier.first) supplier.first = date;
    if (code) {
      const name = String(productName || "").trim();
      supplier.links.set(code, name && name !== code ? name : byCode.get(code)?.name || "—");
    }
  }
  // 名单决定合作日期，原产品档案只补充 SPU 关联。
  const original = new Set(ssiSeedRows[group.tier]);
  for (const row of ssiAllRows(group.tier)) {
    const sources = group.sampleLinks && original.has(row) ? group.sampleLinks[row.supplierId] : null;
    add(row, row.cooperation, sources ? null : row.productCode, row.productName);
    for (const source of sources || []) {
      const product = bySource.get(source);
      if (product) add(row,row.cooperation,product.spuCode,product.name);
    }
    for (const code of row.relatedSpuCodes || []) add(row,row.cooperation,code);
  }
  const byDate = (a,b) => b.first.localeCompare(a.first) || a.name.localeCompare(b.name,"zh-CN");
  const total = [...suppliers.values()].sort(byDate);
  const added = Array.from(additions, ([id, first]) =>
    ({...suppliers.get(id), first})).sort(byDate);
  return {total, added};
}
function supplierPartnerStats(group, period) {
  const {total, added} = supplierPartnerRoster(group, period);
  const {start, cutoff} = scpRange(period);
  const byCode = new Map(sampleSpus.map(product=>[product.spuCode, product]));
  // 供应商按合作日期累计，SPU 在同类供应商内去重，等级按所选周期计算。
  const graded = new Map();
  for (const supplier of total) {
    for (const code of supplier.links.keys()) {
      const product = byCode.get(code);
      if (!product) continue;
      if (!graded.has(product.spuId)) {
        if (!kpmListedBy(upProduct(product),cutoff,"all")) continue;
        const { level, gsvCents } = kpmGradeAssessment(product,cutoff,"all",period.mode,start);
        if (!supplierProductGrades.includes(level)) continue;
        graded.set(product.spuId,{ product, level, gsvCents, suppliers:[] });
      }
      graded.get(product.spuId).suppliers.push(supplier);
    }
  }
  const products = [...graded.values()].sort((a,b)=>b.gsvCents-a.gsvCents);
  return { total, added, products };
}

function partnerGlyph(path) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}
function supplierPartnerRows(period) {
  const targets = scpTierGoals("machine",period);
  return supplierProductGroups.map(group => {
    const {total, added, products} = supplierPartnerStats(group, period);
    return {
      key:group.key, name:group.name, total:total.length, products:products.length,
      actual:added.length,
      goal:targets[group.key],
      levels:supplierProductGrades.map(grade=>products.filter(row=>row.level===grade).length)
    };
  });
}
function supplierPartnerContent() {
  const rows = supplierPartnerRows(scpTierPeriods.machine);
  const prefix = scpTierPrefix(scpTierPeriods.machine);
  const name = row => `<span class="sp-name">${partnerGlyph(scpPartnerIcons[row.key])}${row.name}</span>`;
  const dash = '<span class="sp-null">—</span>';
  function drill(row, field, n, content, description = "") {
    if (n == null) return dash;
    const grade = field === "all" || supplierProductGrades.includes(field);
    const label = field === "all" ? "合作产品" : grade ? field + "级产品" : field === "total" ? "总合作" : prefix+"新合作";
    return `<button type="button" class="sp-drill" data-partner-${grade?"grade":"scope"}="${field}" aria-haspopup="dialog"
      aria-label="${row.name}，${label} ${fmt(n)} ${grade?"个":"家"}${description}" ${n ? "" : "disabled"}>${content}</button>`;
  }
  function actual(row) {
    const {actual, goal} = row;
    const amount = `<strong class="scp-total-actual"${actual == null || goal == null ? "" : ` data-met="${actual >= goal}"`}>${fmt(actual ?? 0)}</strong>`;
    return row.key === "core" ? `<span data-core-actual>${drill(row,"added",actual,amount)}</span>` : drill(row,"added",actual,amount);
  }
  const goal = row => row.goal == null && row.key !== "core" ? dash :
    `<span class="sp-goal" title="${row.goal == null ? "未配置目标" : "目标 "+fmt(row.goal)+" 家"}">${fmt(row.goal ?? 0)}</span>`;
  const pair = row => `<span class="sp-pair">${actual(row)}<i>/</i>${goal(row)}<small>家</small></span>`;
  const total = row => `<span class="sp-coop-totals">
    ${drill(row,"total",row.total,`总合作 <b>${fmt(row.total)}</b> 家`)}
    ${drill(row,"all",row.products,`合作产品 <b>${fmt(row.products)}</b> 个`)}
  </span>`;
  const grades = row => `<div class="sp-grades">${supplierProductGrades.map((grade,i)=>{
    const count = row.levels[i];
    const pct = row.products ? count * 100 / row.products : 0;
    const share = row.products ? pct.toFixed(1).replace(/\.0$/,"") + "%" : "—";
    return drill(row,grade,count,`<span class="sp-grade-line">
      <span class="sp-grade">${grade}级</span><span><b>${fmt(count)}</b><small>个</small></span></span>
      <span class="sp-grade-share"><span class="sp-grade-track" aria-hidden="true"><i style="width:${pct}%"></i></span>${share}</span>`,
      row.products ? `，占该类合作产品的 ${share}` : "，暂无合作产品");
  }).join("")}</div>`;
  const group = row => `class="scp-partner-group" data-partner-group="${row.key}"`;
  const scale = Math.max(1,...rows.flatMap(r=>[r.actual ?? 0,r.goal ?? 0]));
  const width = n => 100 * (n ?? 0) / scale + "%";
  return `<div class="sp-charts">
    <section class="sp-product-grades"><div class="sp-chart-title"><b>${partnerGlyph('<path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>')}合作产品分级</b><span>SPU 数量及占比</span></div>
      ${rows.map(row=>`<div ${group(row)}>
        <div class="sp-cooperation">${name(row)}${total(row)}</div><div class="sp-breakdown">
        ${grades(row)}
      </div></div>`).join("")}
    </section>
    <section class="sp-new-suppliers"><div class="sp-chart-title"><b>${partnerGlyph('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 16v-4m4.5 4V7m4.5 9v-6"/>')}${prefix}新增供应商</b><span><i class="sp-actual-key"></i>实际<i class="sp-target-key"></i>目标</span></div>
      ${rows.map(row=>`<div ${group(row)}>${name(row)}
        <div class="sp-track" aria-hidden="true"><span style="width:${width(row.actual)}"></span>${row.goal == null ? "" : `<i style="left:${width(row.goal)}"></i>`}</div>
        ${pair(row)}</div>`).join("")}
    </section>
  </div>`;
}
function supplierPartnerProducts() {
  return `<article class="scp-partner-products" aria-label="供应商分级数据，${scpTierPrefix(scpTierPeriods.machine)}">
    <div class="scp-resource-heading">
      <h4 class="scp-panel-title">供应商分级数据<button type="button" class="metric-help" aria-label="查看供应商分级数据口径" data-metric-rule="三类名单分别按供应商编号去重。总合作累计至统计日，新增按期内合作日期统计。合作产品按已上市且有等级的 SPU 去重，占比按同类合作产品数计算。目标取一级供应商同期部门目标。" data-scp-partner-help></button></h4>
      <button type="button" class="btn" data-scp-import-strategic="primary" title="前往供应商导入，维护合作供应商名单">导入数据</button>
    </div>
    <div id="scp-partner-content">${supplierPartnerContent()}</div>
  </article>`;
}

