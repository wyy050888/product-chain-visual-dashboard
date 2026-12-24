const scpPartnerIcons={
 ecosystem:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M12 8v4M5 16v-4h14v4"/>',
 strategic:'<circle cx="12" cy="9" r="7"/><path d="m8 15-2 7 6-3 6 3-2-7M9 9l2 2 4-4"/>'
};
const scpEcoKey='scp-ecosystem-partners-v1';
function scpEcoImports(){
 try{return JSON.parse(localStorage.getItem(scpEcoKey)||'{}')}catch{return {}}
}
function supplierPartnerRoster(group, period) {
  const { start, cutoff, future } = scpRange(period);
  if (future) return { total:[], added:[] };
  const suppliers = new Map();
  const eco = group.tier==='ecosystem' ? scpEcoImports() : null;
  const imports = eco ? Object.values(eco).flat() : ssiStore.rows.filter(row=>row.tier==='primary');
  const bySource = new Map(sampleSpus.map(product=>[product.sourceRow,product]));
  const byCode = new Map(sampleSpus.map(product=>[product.spuCode,product]));
  function add(row, date, code, productName) {
    if (!row.supplierId || !ssiValidDate(date) || date > cutoff) return;
    let supplier = suppliers.get(row.supplierId);
    if (!supplier) {
      supplier = { id:row.supplierId, name:row.name, first:date, links:new Map() };
      suppliers.set(row.supplierId,supplier);
    }
    if (date < supplier.first) supplier.first = date;
    if (code) {
      const name = String(productName || "").trim();
      supplier.links.set(code, name && name !== code ? name : byCode.get(code)?.name || "—");
    }
  }
  const firstDates = new Map(ssiBaseCompanies.map(row=>[row.id,row.cooperation]));
  for (const row of ssiSeedRows.primary) {
    const date = firstDates.get(row.supplierId) || row.cooperation;
    const year=ssiDateYear(date);
    if (eco ? Object.hasOwn(eco,year) : ssiYearCovered('primary',year) || ssiRemoved(row)) continue;
    for (const source of group.sampleLinks[row.supplierId] || []) {
      const product = bySource.get(source);
      if (product) add(row,date,product.spuCode,product.name);
    }
  }
  for (const row of imports) {
    if (eco || !ssiRemoved(row)) add(row,row.cooperation,row.productCode,row.productName);
  }
  // 先按完整历史找出首次合作，再筛本期新增，以免老供应商新增产品时重复入榜。
  const total = [...suppliers.values()].sort((a,b)=>b.first.localeCompare(a.first) || a.name.localeCompare(b.name,"zh-CN"));
  const added = total.filter(supplier=>supplier.first >= start);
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

function supplierPartnerProducts() {
  const addedLabel = scpTierPrefix(scpTierPeriods.machine) + "新合作";
  const goals = scpTierGoals("machine",scpTierPeriods.machine);
  const groups = supplierProductGroups.map(group=>{
    const { total, added, products } = supplierPartnerStats(group,scpTierPeriods.machine);
    const goal = goals[group.key];
    const actual = added.length;
    const addition = `<button type="button" data-partner-scope="added" aria-haspopup="dialog"
        aria-label="${group.name}，${addedLabel}实际 ${actual} 家，${goal == null ? "未配置目标" : "目标 " + fmt(goal) + " 家"}" ${actual ? "" : "disabled"}>
        <span>${addedLabel}<span class="scp-partner-legend">实际 / 目标</span></span>
        <span class="scp-partner-pair"><strong class="scp-total-actual"${goal == null ? "" : ` data-met="${actual >= goal}"`}>${fmt(actual)}</strong>
          <span class="scp-partner-goal"><i aria-hidden="true">/</i>${goal == null ? "—" : fmt(goal)}<small>家</small></span>
        </span>
      </button>`;
    const metric = (grade,quantity,label) => `<button type="button" data-partner-grade="${grade}" aria-haspopup="dialog"
        aria-label="${group.name}，总合作范围内的${grade}级产品 ${quantity} 个" ${quantity ? "" : "disabled"}>
        ${label}<strong>${quantity}<small>个</small></strong></button>`;
    const icon = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${scpPartnerIcons[group.key]}</svg>`;
    return `<div class="scp-partner-group" role="group" aria-label="${group.name}" data-partner-group="${group.key}">
      <div class="scp-partner-summary">
        <span class="scp-partner-name">${icon}${group.name}</span>
        <button type="button" data-partner-scope="total" aria-haspopup="dialog"
            aria-label="${group.name}，总合作 ${total.length} 家" ${total.length ? "" : "disabled"}>
          <span>总合作</span><strong>${total.length}<small>家</small></strong>
        </button>
        ${addition}
      </div>
      <div class="scp-partner-levels">
        ${supplierProductGrades.map(grade=>metric(grade,products.filter(row=>row.level===grade).length,
          `<span class="scp-partner-badge">${grade}级</span>`)).join("")}
      </div>
    </div>`;
  }).join("");
  return `<article class="scp-partner-products" aria-label="合作产品供应商，${scpTierPrefix(scpTierPeriods.machine)}">
    <div class="scp-resource-heading">
      <h4 class="scp-panel-title">合作产品供应商<button type="button" class="metric-help" aria-label="查看合作产品统计口径" data-metric-rule="总合作按截止日累计，新合作按首次合作日期统计。合作产品在同类型内按 SPU 去重，等级按所选周期计算。"></button></h4>
      <button type="button" class="btn" data-scp-partner-import>导入数据</button>
    </div>
    <div class="scp-partner-groups">${groups}</div>
  </article>`;
}
