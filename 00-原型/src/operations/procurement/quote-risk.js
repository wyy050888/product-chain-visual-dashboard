let procurementFeeTargets = {};
try {
  procurementFeeTargets = loadProcurementFeeTargets();
} catch {}

function updateProcurementFeeTargets(targets) {
  if (procurementFeeTargetKeys.every(key => targets[key] === procurementFeeTargets[key])) return;
  procurementFeeTargets = targets;
  costWarningRevision++;
  document.dispatchEvent(new Event("pb:fee-targets-updated"));
  b("#overlay:not([hidden]) #cw-table")?.dispatchEvent(new Event("pb:fee-targets-updated"));
}

const quoteRateMetrics = [
  ["装配人工费率", "装配费率", "assemblyRate"],
  ["管理费率", "管理费率", null],
  ["利润费率", "利润率", "profitRate"],
  ["税费率", "税费率", "taxRate"]
].map(([label, legacyLabel, settingKey], index) => ({
  label, legacyLabel, settingKey, targetKey: "targetRate" + index, actualKey: "actualRate" + index
}));
const quoteRateTargetFields = new Set(quoteRateMetrics.map(({ targetKey }) => targetKey));
const rateWarningFields = Object.fromEntries(quoteRateMetrics.flatMap(({ label, targetKey, actualKey }) =>
  [[targetKey, "目标" + label], [actualKey, label]]));
const quoteRateFormatter = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 1, maximumFractionDigits: 4 });
const quoteRateText = value => quoteRateFormatter.format(value) + "%";
const quoteRateExcessFormatter = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const quoteRateSetupMessage = "请在系统管理的「费率目标」配置目标费率。";

function quoteRateDeviation(actual, target) {
  return Number.isFinite(actual) && Number.isFinite(target) && target > 0
    ? (actual - target) / target * 100 : null;
}

function quoteRateExcessText(actual, target, prefix = "超目标") {
  if (target === 0) return prefix + "（目标为0%）";
  const excess = quoteRateDeviation(actual, target);
  if (!Number.isFinite(excess)) return prefix + "（超出显示范围）";
  return prefix + (excess < 0.01 ? "不足0.01%" : quoteRateExcessFormatter.format(excess) + "%");
}
const Hi=["超目标成本预警","超费率标准预警","模具分摊完毕预警","翻新费率预警","物料大额波动预警"],Re=l((e,t,a="text",r=!0)=>({key:e,label:t,type:a,required:r}),"cwField"),wx=[Re("id","记录编号"),Re("date","数据日期","date"),Re("chainName","所属品链"),Re("owner","采购人员"),Re("category","产品链群"),Re("productType","产品类型"),Re("productCode","SPU码"),Re("name","产品名称","text",!1),Re("model","产品型号","text",!1),Re("image","产品图片","image",!1)],costQuoteFields=[...wx,Re("supplier","供应商名称"),Re("stage","报价阶段"),
  ...costQuoteComparisons.flatMap(({ targetKey, actualKey, targetLabel, actualLabel }) =>
    [Re(targetKey, targetLabel, "number", false), Re(actualKey, actualLabel, "number", false)]),
  ...quoteRateMetrics.flatMap(({ legacyLabel, targetKey, actualKey }) =>
    [Re(targetKey, "目标" + legacyLabel, "percent"), Re(actualKey, "实际" + legacyLabel, "percent")])];
const refurbishmentFactoryReturnLabel = "联检确认工厂退货率";
const rd = [
  costQuoteFields.map(field => field.type === "percent" ? { ...field, required: false } : field),
  costQuoteFields.map(field => {
    if (field.key === "target" || field.key === "actual") return { ...field, required: true };
    if (!Object.hasOwn(rateWarningFields, field.key)) return field;
    const configuredTarget = quoteRateTargetFields.has(field.key);
    return { ...field, label: rateWarningFields[field.key], configuredTarget, required: field.required && !configuredTarget };
  }),
  [...wx,Re("supplier","工厂供应商","text",!1),Re("moldTotal","模具费摊销总额","number"),Re("moldUnit","单台摊销模具费","number"),Re("agreed","约定摊销台数","integer"),Re("picked","实际提货台数","integer"),Re("amortized","实际摊销台数","integer"),Re("amortizedAmount","实际摊销金额","number")],[...wx,Re("estimated","预估单台翻新费","number"),Re("price","工厂报价","number"),Re("confirmed","联检确认单台翻新费","number"),Re("factoryReturn",refurbishmentFactoryReturnLabel,"percent"),Re("allocated","实际单台分摊翻新费","number"),Re("refurbCostReductionRate","单品翻新降本率","signed",!1),Re("productRefurbRate","产品翻新费率","percent",!1),Re("refurbApprovalStatus","翻新费降价审批状态","text",!1),Re("refurbApprovalDate","翻新费降价审批通过日期","date",!1)],[]];[[],[],[["remainingUnits","剩余摊销台数","integer"],["remainingAmount","剩余摊销金额","number"]],[["actualRefurbRate","实际翻新费率","percent"]],[]].forEach((e,t)=>e.forEach(([a,r,n])=>rd[t].push({...Re(a,r,n,!1),computed:!0})));const yH=[costQuoteSource,"实际费率取报价阶段审批，目标费率取系统管理的费率目标配置。管理费率按四季品、两季品匹配。","模具费分摊管理台账。","报价翻新导入表。按三级类目计算有效报价的平均实际翻新费率。","来源为长江有色金属网的公开现货行情。取报价的均价，按品名、材质、市场、单位和含税口径分别比较。"],Z7=[costQuoteRule,"任一实际费率大于系统配置的对应目标费率时触发预警。超目标比例＝（实际费率－目标费率）÷目标费率×100%。","实际提货台数≥约定摊销台数即预警。剩余台数与剩余金额最低显示0；已超摊的部分在详情单独提示。","翻新费报价阶段，实际翻新费率高于同三级类目平均实际费率，或联检确认单台翻新费高于预估单台翻新费，任一满足即预警。同类平均费率取有效实际费率的算术平均值。","以上一交易日价格分别对比前一有效交易日价格和近30、60、90个自然日均价。任一项绝对涨跌幅超过5%即预警。历史均价只纳入有效交易日报价，国家节假日、周六和周日均剔除。"];
// 报价成本与费率使用同一份原始报价记录，按当前预警类型判定。
const refurbishmentQuoteCategoryField = Re("categoryLevel3", "三级类目", "text", false);
const refurbishmentReviewField = Re("reviewedAt", "审核时间", "review-time", false);
rd[3].push(refurbishmentReviewField);
const costQuoteRefurbishmentFields = [
  refurbishmentQuoteCategoryField, refurbishmentReviewField,
  Re("quotedRefurbRate", "实际翻新费率", "percent", false),
  Re("allocated", "实际单台分摊翻新费", "number", false),
  Re("estimated", "预估单台翻新费", "number", false),
  Re("confirmed", "联检确认单台翻新费", "number", false),
  Re("factoryReturn", refurbishmentFactoryReturnLabel, "percent", false)
];
const costQuoteRefurbishmentKeys = new Set(costQuoteRefurbishmentFields.map(({ key }) => key));
rd[0].push(...costQuoteRefurbishmentFields);
const quoteHeaderAliases = new Map([...rd[0], ...rd[1]].map(({ key, label }) => [label, key]));
for (const alias of ["三级产品类目", "产品三级类目", "产品类目（到三级）", "产品类目（三级）", "产品类目(三级)"]) {
  quoteHeaderAliases.set(alias, "categoryLevel3");
}
quoteHeaderAliases.set("产品实际翻新费率", "quotedRefurbRate");
for (const alias of ["工厂退货率", "工厂退货率（%）", refurbishmentFactoryReturnLabel + "（%）"]) {
  quoteHeaderAliases.set(alias, "factoryReturn");
}
for (const { name, targetKey, actualKey } of costQuoteComparisons) {
  quoteHeaderAliases.set("目标" + name, targetKey);
  quoteHeaderAliases.set("实际" + name, actualKey);
}
quoteHeaderAliases.set("目标成本", "target");
quoteHeaderAliases.set("实际成本", "actual");
quoteHeaderAliases.set("单台出厂价", "actual");
rd[2].push(Re("moldCostSavings", "模具费降本额", "signed", false));
const refurbishmentWarningStages = Object.freeze(["翻新费报价"]);
const costQuoteStages = Object.freeze([
  "ID阶段预报价", "开模评审预报价", "自选确品预报价", "封样报价", "量产调价", "翻新费报价"
]);
const refurbishmentQuoteRateFields = quoteRateMetrics.map(({ label, actualKey }) => Re(actualKey, label, "percent", false));
const refurbishmentQuoteRateKeys = new Set(refurbishmentQuoteRateFields.map(({ key }) => key));
rd[3].splice(wx.length, 0, Re("quoteStage", "报价阶段", "text", false), refurbishmentQuoteCategoryField, ...refurbishmentQuoteRateFields);
const optionalFeeStatisticKeys = new Set([
  "moldCostSavings", "quoteStage", "refurbCostReductionRate", "productRefurbRate", "refurbApprovalStatus", "refurbApprovalDate", "reviewedAt",
  ...refurbishmentQuoteRateKeys
]);
const refurbishmentApprovedStatuses = new Set(["审批通过", "审核通过", "已通过", "通过"]);

const demoMoldCostSavings = [
  3200, 0, 7480.50, 5600, 4200, 9850, 2600, 6750,
  11200, 3600, 8320, 1980, 12600, 4825.75, 0, 0
];

function demoRefurbishmentStatistics(index) {
  const status = ["审批通过", "审核中", "审批通过", "审核驳回"][index % 4];
  // 示例值依次对应装配人工、管理、利润和税费，按百分数存储。
  const quoteRates = [
    [5.2, 3.0, 8.0, 13],
    [4.8, 3.2, 7.5, 13],
    [5.5, 3.0, 8.4, 13],
    [5.0, 2.8, 8.2, 13]
  ][index % 4];
  return {
    ...Object.fromEntries(refurbishmentQuoteRateFields.map(({ key }, rateIndex) => [key, quoteRates[rateIndex]])),
    quoteStage: costQuoteStages[index % costQuoteStages.length],
    refurbCostReductionRate: [12.5, 6.3, 18, -4.6, 9.5, 0, 15.2, -2.4][index % 8],
    productRefurbRate: [2.6, 3.4, 3.2, 2.8][index % 4],
    refurbApprovalStatus: status,
    refurbApprovalDate: status === "审批通过" ? q(R, -(index + 2) * 3) : ""
  };
}

const costWarningSourceTypes = [0, 2, 3, 4];
const costWarningSourceType = (type) => type === 1 ? 0 : type;
const usesCostAuditPeriod = type => costWarningSourceType(type) === 0 || type === 3;
const materialQuoteSource = "长江有色金属网";
const materialQuoteSourcePage = "https://www.ccmn.cn/priceinfo/";
const materialQuoteWindows = [30, 60, 90];
// 休市判定使用国务院办公厅公布的放假安排。星期六和星期日单独排除。
const materialHolidayRanges = {
  // https://app.www.gov.cn/govdata/gov/202310/25/508678/article.html
  2024: [
    ["01-01", "01-01"], ["02-10", "02-17"], ["04-04", "04-06"], ["05-01", "05-05"],
    ["06-10", "06-10"], ["09-15", "09-17"], ["10-01", "10-07"]
  ],
  // https://www.forestry.gov.cn/c/www/szxx/594663.jhtml
  2025: [
    ["01-01", "01-01"], ["01-28", "02-04"], ["04-04", "04-06"], ["05-01", "05-05"],
    ["05-31", "06-02"], ["10-01", "10-08"]
  ],
  // https://www.beijing.gov.cn/cs/gncs/zcwj/202603/t20260327_4568275.html
  2026: [
    ["01-01", "01-03"], ["02-15", "02-23"], ["04-04", "04-06"], ["05-01", "05-05"],
    ["06-19", "06-21"], ["09-25", "09-27"], ["10-01", "10-07"]
  ],
  // https://www.shyp.gov.cn/shypq/xwzx-gwyxx/20261123/517288.html
  2027: [
    ["01-01", "01-03"], ["02-05", "02-13"], ["04-03", "04-05"], ["05-01", "05-05"],
    ["06-09", "06-09"], ["09-15", "09-15"], ["10-01", "10-07"]
  ]
};
const materialQuoteHeaderAliases = new Map(Object.entries({
  "数据日期": "报价日期", "物料名称": "型号/品名", "品名": "型号/品名", "牌号或合约": "材质",
  "报价市场": "地区/市场", "当日价": "现货价格（均价）", "现货价格": "现货价格（均价）",
  "均价": "现货价格（均价）", "发布日期": "报价日期", "单位": "价格单位", "涨跌": "涨跌金额"
}));
const materialQuoteLegacyFields = new Set([
  "去年同期当日价", "近30天均价", "去年同期30天均价", "涨跌幅度", "30天均价波动",
  "所属品链", "采购人员", "厂家", "报价类型"
]);
rd[4] = [
  Re("name", "型号/品名"), Re("quoteSpec", "材质", "text", false), Re("quoteMarket", "地区/市场"),
  Re("unit", "价格单位"), Re("quoteTax", "含税口径", "text", false), Re("date", "报价日期", "date"),
  Re("today", "现货价格（均价）", "number"), Re("lowest", "最低价", "number", false), Re("highest", "最高价", "number", false),
  Re("quoteChange", "涨跌金额", "signed", false), Re("quoteField", "取价字段", "text", false),
  Re("quoteUrl", "原始报价链接", "quote-url"), Re("collectedAt", "采集时间", "quote-time"),
  Re("source", "数据来源", "text", false), Re("id", "记录编号", "text", false)
];

const ccmnMaterialArchive = JSON.parse(document.getElementById("ccmn-material-quotes").textContent);
const ccmnMaterialRecords = ccmnMaterialArchive.records.map(quote => ({
  type: 4, tier: 0, source: materialQuoteSource, name: quote.name, quoteSpec: quote.material,
  quoteMarket: quote.market, quoteTax: quote.tax, unit: quote.unit, date: quote.date,
  today: quote.price ?? quote.average, lowest: quote.low, highest: quote.high, quoteChange: quote.change,
  quoteField: Object.hasOwn(quote, "price") ? "价格" : "均价",
  quoteUrl: quote.url, collectedAt: quote.at, quoteNote: quote.note, quoteRemark: quote.remark,
  quoteSpecification: quote.specification, quoteCity: quote.city, quoteMill: quote.mill
}));

function materialQuoteUrl(value) {
  try {
    const url = new URL(value);
    const official = url.hostname === "ccmn.cn" || url.hostname.endsWith(".ccmn.cn");
    return official && ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function materialQuoteUsesAverage(field) {
  return /^(?:长江)?(?:现货)?(?:今日|当日)?均价$/.test(String(field ?? "").trim());
}

function materialQuoteIdentityPart(value) {
  const text = String(value ?? "").normalize("NFKC").replace(/\s/g, "").toLowerCase();
  return /^[-—–]*$/.test(text) ? "" : text;
}

function materialQuoteCollectionTime(value) {
  const parts = String(value ?? "").trim().replaceAll("/", "-").match(
    /^(\d{4}-\d{2}-\d{2})[ T]((?:[01]\d|2[0-3]):[0-5]\d)(?::([0-5]\d)(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/
  );
  if (!parts) return "";
  const [, day, hours, seconds = "00", timezone = "+08:00"] = parts;
  const dateOnly = new Date(day + "T00:00:00Z");
  if (!Number.isFinite(dateOnly.getTime()) || dateOnly.toISOString().slice(0, 10) !== day) return "";
  const epoch = Date.parse(day + "T" + hours + ":" + seconds + timezone);
  return Number.isFinite(epoch) ? new Date(epoch).toISOString() : "";
}

function materialQuoteIsValid(price) {
  return Number.isFinite(price) && price > 0;
}

function materialWarningIsOver(rate) {
  return Number.isFinite(rate) && Math.abs(rate) - 5 > Number.EPSILON * 32;
}

function materialQuoteRate(value, baseline) {
  return materialQuoteIsValid(value) && materialQuoteIsValid(baseline) ? (value - baseline) / baseline * 100 : null;
}

function materialQuoteIsTradingDay(date) {
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  if (!(weekday >= 1 && weekday <= 5)) return false;
  const monthDay = date.slice(5);
  return !materialHolidayRanges[date.slice(0, 4)]?.some(([first, last]) => monthDay >= first && monthDay <= last);
}

function materialQuoteWindow(records, days, date) {
  const start = q(date, -days);
  const end = q(date, -1);
  const hasHolidayCalendar = [start, end].every(day => Object.hasOwn(materialHolidayRanges, day.slice(0, 4)));
  if (!hasHolidayCalendar) {
    return { days, start, end, quotes: [], total: 0, sampleAverage: null, average: null, hasHolidayCalendar };
  }
  let firstTradingDay = start;
  while (firstTradingDay <= end && !materialQuoteIsTradingDay(firstTradingDay)) firstTradingDay = q(firstTradingDay, 1);
  const quotes = records.filter(record => record.date >= firstTradingDay && record.date <= end);
  const total = quotes.reduce((sum, record) => sum + record.today, 0);
  const sampleAverage = quotes.length ? total / quotes.length : null;
  const covered = sampleAverage !== null && records[0].date <= firstTradingDay;
  return { days, start, end, quotes, total, sampleAverage, average: covered ? sampleAverage : null, hasHolidayCalendar };
}

function materialPreviousQuote(current, previous) {
  const publishedPrice = Number.isFinite(current.quoteChange) ? current.today - current.quoteChange : null;
  if (!materialQuoteIsValid(publishedPrice)) {
    return { previous, previousPrice: previous?.today, fromChange: false };
  }
  if (previous && Math.abs(previous.today - publishedPrice) < 1e-6) {
    return { previous, previousPrice: previous.today, fromChange: false };
  }
  return { previous: undefined, previousPrice: publishedPrice, fromChange: true };
}

function materialWarningRows(records, cutoff) {
  const series = new Map();
  for (const record of records) {
    if (record.type !== 4 || !record.date || record.date >= cutoff || !materialQuoteIsTradingDay(record.date) || !record.quoteMarket ||
      !materialQuoteIsValid(record.today) || !materialQuoteUrl(record.quoteUrl) || !$t(record)) continue;
    if (record.quoteField !== "价格" && (!record.unit || !materialQuoteUsesAverage(record.quoteField))) continue;
    const key = Dp(4, record);
    if (!series.has(key)) series.set(key, new Map());
    series.get(key).set(record.date, record);
  }
  const rows = [...series.values()].map(byDate => {
    const quotes = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
    const current = quotes.at(-1);
    const materialEvidence = {
      ...materialPreviousQuote(current, quotes.at(-2)),
      windows: materialQuoteWindows.map(days => materialQuoteWindow(quotes, days, current.date))
    };
    const quoteField = current.quoteField === "价格" ? "价格" : "均价";
    const row = { ...current, source: materialQuoteSource, quoteField, materialEvidence };
    return { ...row, result: Sf(4, row) };
  });
  // 每个市场取统计日之前最近有有效报价的交易日，旧报价用作同口径基准。
  const latestByMarket = new Map();
  for (const row of rows) {
    const market = materialQuoteIdentityPart(row.quoteMarket);
    if (row.date > (latestByMarket.get(market) || "")) latestByMarket.set(market, row.date);
  }
  const priority = record => record.result.alerts.length
    ? Math.max(...record.result.alerts.map(alert => Math.abs(alert.rate))) : 0;
  return rows.filter(row => row.date === latestByMarket.get(materialQuoteIdentityPart(row.quoteMarket)))
    .sort((a, b) => priority(b) - priority(a) || b.date.localeCompare(a.date) ||
      a.quoteMarket.localeCompare(b.quoteMarket, "zh-CN") || a.name.localeCompare(b.name, "zh-CN"));
}

let materialQuoteViewCache;
function currentMaterialWarningRows() {
  const cutoff = Mt();
  const scope = JSON.stringify([cutoff, O.chain, O.owner, O.tier]);
  const imported = Uu.records;
  if (materialQuoteViewCache?.scope !== scope || materialQuoteViewCache.imported !== imported) {
    const quotes = [...imported.filter(record => record.type === 4), ...ccmnMaterialRecords];
    materialQuoteViewCache = { scope, imported, rows: materialWarningRows(quotes, cutoff) };
  }
  return materialQuoteViewCache.rows;
}

const moldFeeYellowPickupPercent = 90;
const refurbishmentFeeYellowTargetPercent = 105;

function moldFeeLight({ agreed, picked }) {
  if (!Number.isFinite(agreed) || agreed <= 0 || !Number.isFinite(picked) || picked < 0) return "";
  if (picked >= agreed) return "红灯";
  return picked * 100 <= agreed * moldFeeYellowPickupPercent ? "黄灯" : "绿灯";
}

function refurbishmentRateLight({ actualRefurbRate: actual, refurbCategoryAverage: average }) {
  if (![actual, average].every(Number.isFinite)) return "";
  const tolerance = Number.EPSILON * Math.max(Math.abs(actual), Math.abs(average)) * 4;
  if (actual - average <= tolerance) return "绿灯";
  const upperLimit = average * (refurbishmentFeeYellowTargetPercent / 100);
  return actual - upperLimit <= tolerance ? "黄灯" : "红灯";
}

let refurbishmentCategoryNames;
function refurbishmentQuoteCategory({ categoryLevel3, category }) {
  const parts = value => String(value ?? "").normalize("NFKC").split(/[/›>→》]/)
    .map(part => part.trim()).filter(part => part && !/^[-–—]+$/.test(part));
  const explicit = parts(categoryLevel3);
  const categories = explicit.length ? explicit : parts(category);
  if (!categories.length) return "";
  refurbishmentCategoryNames ??= new Map(Sa.flatMap(item =>
    [[parts(item.name).join("/"), item.name], [parts(item.path).join("/"), item.name]]));
  const joined = categories.join("/");
  const registered = refurbishmentCategoryNames.get(joined);
  if (registered) return registered;
  if (categories.length >= 3) return categories.slice(2).join("/");
  return explicit.length && !["全部", "未分类", "未维护", "未知", "无"].includes(joined) ? joined : "";
}

function refurbishmentQuoteActualRate({ quotedRefurbRate, allocated, price }) {
  if (Number.isFinite(quotedRefurbRate) && quotedRefurbRate >= 0) return quotedRefurbRate;
  if (!Number.isFinite(allocated) || allocated < 0 || !Number.isFinite(price) || price <= 0) return null;
  const rate = allocated / price * 100;
  return Number.isFinite(rate) ? rate : null;
}

function refurbishmentQuoteCategoryAverages(records) {
  const groups = new Map();
  for (const record of records) {
    const category = refurbishmentQuoteCategory(record);
    const rate = refurbishmentQuoteActualRate(record);
    if (!category || rate === null) continue;
    const group = groups.get(category) ?? { sum: 0, count: 0 };
    group.sum += rate;
    group.count++;
    groups.set(category, group);
  }
  return new Map([...groups].map(([category, { sum, count }]) => [category, sum / count]));
}

function Sf(type, record, refurbishmentAverages) {
  const moldLight = type === 2 ? moldFeeLight(record) : "";
  const hits = [];
  const pending = [];
  const d = {};
  const alerts = [];
  const amount = (value) => Y(value);
  const percent = (value) => $(value, 1) + "%";
  const add = (label, value, basis, short, extra = "", field) => alerts.push({ label, value, basis, short, extra, field });

  if (type === 0) {
    let compared = false;
    for (const { name, targetKey, actualKey, deltaKey, targetLabel, actualLabel } of costQuoteComparisons) {
      const target = record[targetKey];
      const actual = record[actualKey];
      if (!Number.isFinite(actual) || !Number.isFinite(target)) continue;
      compared = true;
      const delta = actual - target;
      d[deltaKey] = delta;
      if (actual <= target) continue;
      hits.push(name + "超目标");
      add(name + "超目标", amount(delta), `${actualLabel} ${amount(actual)} / ${targetLabel} ${amount(target)}`,
        name + "超" + amount(delta), target > 0 ? "较目标高 " + percent(delta / target * 100) : "");
    }
    if (!compared) pending.push("缺少可比较的渠道报价或工厂报价");
  }

  const rateTargets = type === 1 ? {} : null;
  if (rateTargets) {
    const managementScope = quoteManagementFeeScope(record);
    for (const { label, targetKey, actualKey, settingKey } of quoteRateMetrics) {
      const key = settingKey ?? managementFeeTargetKeys[managementScope];
      const target = procurementFeeTargets[key];
      rateTargets[targetKey] = target;
      const actual = record[actualKey];
      if (!Number.isFinite(target)) {
        const scope = settingKey ? "" : managementScope;
        pending.push(key ? "未配置" + scope + label + "目标" : "无法按季品匹配管理费率目标");
        continue;
      }
      if (!Number.isFinite(actual)) {
        pending.push("缺少" + label + "实际值");
        continue;
      }
      if (actual > target) {
        const excess = quoteRateExcessText(actual, target);
        hits.push(label + "超目标");
        add(label, excess, "实际 " + quoteRateText(actual) + " / 目标 " + quoteRateText(target), label + excess);
      }
    }
  }

  if (type === 2) {
    const { agreed, picked, amortized, moldTotal, amortizedAmount } = record;
    d.progress = record.reportedMoldProgress ?? (
      Number.isFinite(moldTotal) && moldTotal > 0 && Number.isFinite(amortizedAmount)
        ? amortizedAmount / moldTotal * 100 : null
    );
    d.remainingUnits = record.reportedMoldRemainingUnits ?? Math.max(0, agreed - amortized);
    d.remainingAmount = record.reportedMoldRemainingAmount ?? Math.max(0, moldTotal - amortizedAmount);
    d.excess = Math.max(0, amortizedAmount - moldTotal);
    if (agreed === 0) pending.push("约定摊销台数须大于0");
    if (moldLight === "红灯") {
      const beyond = picked - agreed;
      hits.push("模具费分摊完毕");
      add(beyond ? "提货超约定" : "提货已达约定", $(beyond || agreed, 0) + "台",
        "实际提货 " + $(picked, 0) + "台 / 约定 " + $(agreed, 0) + "台",
        beyond ? "提货超" + $(beyond, 0) + "台" : "已达约定" + $(agreed, 0) + "台", "需停止后续模具费分摊");
      if (d.excess > 1e-9) {
        add("模具费已超摊", amount(d.excess), "实际摊销 " + amount(amortizedAmount) + " / 总额 " + amount(moldTotal),
          "超摊" + amount(d.excess));
      }
    }
  }

  if (type === 3) {
    const actual = d.actualRefurbRate = refurbishmentQuoteActualRate(record);
    const category = refurbishmentQuoteCategory(record);
    const average = d.refurbCategoryAverage = refurbishmentAverages?.get(category) ?? null;
    if (actual === null) pending.push("缺少有效的实际翻新费率");
    if (refurbishmentWarningStages.includes(String(record.quoteStage ?? "").trim())) {
      if (!category) pending.push("缺少三级类目");
      else if (average === null) pending.push("缺少同三级类目的有效实际费率");
      const light = refurbishmentRateLight(d);
      if (light === "黄灯" || light === "红灯") {
        const delta = actual - average;
        const excess = delta < .01 ? "不足0.01%" : quoteRateExcessFormatter.format(delta) + "%";
        const label = "实际翻新费率高于同类均值";
        hits.push(label);
        add(label, excess, category + " · 实际 " + quoteRateText(actual) + " / 同三级类目均值 " + quoteRateText(average),
          "高于均值 " + excess, "", "actualRefurbRate");
      }
      const { confirmed, estimated } = record;
      if (Number.isFinite(confirmed) && Number.isFinite(estimated) && estimated >= 0 && confirmed > estimated) {
        const delta = confirmed - estimated;
        const excess = delta < 0.005 ? "不足 0.01 元" : $(delta, 2) + " 元";
        const label = "联检确认单台翻新费超预估";
        hits.push(label);
        add(label, excess, `联检确认 ${$(confirmed, 2)} 元 / 预估 ${$(estimated, 2)} 元`,
          "超预估 " + excess, "", "confirmed");
      }
    }
  }

  if (type === 4) {
    const { previousPrice, windows = [] } = record.materialEvidence || {};
    d.changeRate = materialQuoteRate(record.today, previousPrice);
    d.windows = windows.map(window => ({ ...window, rate: materialQuoteRate(record.today, window.average) }));
    const comparisons = [
      ["日波动", d.changeRate, previousPrice],
      ...d.windows.map(window => ["较近" + window.days + "天均价", window.rate, window.average])
    ];
    for (const [label, rate, baseline] of comparisons) {
      if (rate === null) {
        pending.push(label);
        continue;
      }
      if (!materialWarningIsOver(rate)) continue;
      const direction = rate > 0 ? "上涨" : "下跌";
      const value = $(Math.abs(rate), 2) + "%";
      hits.push(label + "绝对涨跌幅＞5%");
      alerts.push({ label: label + " " + direction, value, rate, short: label + direction + value,
        basis: materialPriceText(record.today, record.unit) + " ÷ " + materialPriceText(baseline, record.unit) });
    }
  }
  return { hits, pending, d, alerts, status: hits.length ? "预警" : pending.length ? "待补数据" : "正常",
    ...(type === 2 ? { moldLight } : {}), ...(rateTargets ? { rateTargets } : {}) };
}
l(Sf,"cwEvaluate");
function Dp(type, record) {
  if (type === 4) {
    const identity = [record.name, record.quoteSpec, record.quoteMarket, record.unit, record.quoteTax];
    if (record.quoteField === "价格") {
      identity.push(record.quoteField, record.quoteSpecification, record.quoteCity, record.quoteMill);
    }
    return JSON.stringify([type, ...identity.map(materialQuoteIdentityPart)]);
  }
  return JSON.stringify([type, record.id, costWarningSourceType(type) === 0 ? record.stage : ""]);
}
l(Dp,"cwIdentity");
function refurbishmentReviewInstant(record) {
  return record.reviewedAt || (record.refurbApprovalDate ? materialQuoteCollectionTime(record.refurbApprovalDate + " 00:00:00") : "");
}

function refurbishmentReviewDay(record) {
  if (!record.reviewedAt) return record.refurbApprovalDate || "";
  const date = new Date(record.reviewedAt);
  return Number.isFinite(date.getTime()) ? dL.format(date) : "";
}

// 同批次可导入一条报价的多次审核，预警仍按原报价标识取快照。
function costImportHistoryKey(type, record) {
  const key = Dp(type, record) + "|" + record.date;
  return record.reviewedAt ? key + "|" + record.reviewedAt : key;
}

function i2(type, cutoff, period = Ge("risk"), reviewRange = null) {
  const sourceType = costWarningSourceType(type);
  const snapshots = new Map();
  for (const record of nC(period)) {
    if (record.type !== sourceType || record.date > cutoff) continue;
    if (reviewRange) {
      if (reviewRange.requireQuoteReview && !record.reviewedAt) continue;
      const day = refurbishmentReviewDay(record);
      if (!day || day < reviewRange.start || day > reviewRange.cutoff) continue;
    }
    const key = Dp(sourceType, record);
    const previous = snapshots.get(key);
    if (previous && (reviewRange || previous.date === record.date)) {
      const currentReview = reviewRange ? refurbishmentReviewInstant(record) : record.reviewedAt;
      const previousReview = reviewRange ? refurbishmentReviewInstant(previous) : previous.reviewedAt;
      if (currentReview && previousReview && currentReview !== previousReview) {
        if (currentReview > previousReview) snapshots.set(key, record);
        continue;
      }
    }
    if (!previous || record.date >= previous.date) snapshots.set(key, record);
  }
  return [...snapshots.values()];
}
l(i2,"cwSnapshots");

function importedRefurbishmentQuotes(cutoff, period, reviewRange = null) {
  return i2(0, cutoff, period, reviewRange).map(record => ({
    ...record, quoteStage: record.stage, price: record.actual, source: costQuoteSource
  })).filter(record => refurbishmentWarningStages.includes(record.quoteStage) ||
    [record.quotedRefurbRate, record.allocated, record.confirmed, record.estimated, record.factoryReturn].some(Number.isFinite));
}

function refurbishmentQuoteData(cutoff, period) {
  const legacy = i2(3, cutoff, period);
  const importedQuotes = hasImportedCostQuotes() ? importedRefurbishmentQuotes(cutoff, period) : [];
  const quoteRows = importedQuotes.length ? importedQuotes : legacy;
  const averages = refurbishmentQuoteCategoryAverages(quoteRows);
  return { quoteRows, legacy, averages, usesQuoteImport: importedQuotes.length > 0 };
}

function eC(e=Ge("risk")){const t=T(e),a=nC(e).filter(r=>r.date>=t.start&&r.date<=t.end).reduce((r,n)=>n.date>r?n.date:r,t.cutoff);return{...t,cutoff:a}}l(eC,"cwRange");function tC(type, period = Ge("risk"), auditRange = null) {
  if (type === 4) return currentMaterialWarningRows();
  const { cutoff } = eC(period);
  if (type === 3) {
    // 沿用报价台账的同类均值。筛选审核时间时，先筛历史记录，再按报价标识取快照。
    const { quoteRows, averages, usesQuoteImport } = refurbishmentQuoteData(auditRange ? R : cutoff, period);
    const rows = !auditRange ? quoteRows : usesQuoteImport
      ? importedRefurbishmentQuotes(R, period, auditRange)
      : i2(3, R, period, auditRange);
    return rows.filter($t).map(row => ({ ...row, type, result: Sf(type, row, averages) }));
  }
  // 审核区间独立于数据录入日，历史月份也要包含事后补录的已审核报价。
  const useFeeLedger = type === 1 && auditRange && Io === "imported" && !hasImportedCostQuotes();
  const records = i2(useFeeLedger ? 3 : type, auditRange ? R : cutoff, period, auditRange);
  return records.filter($t).map(record => {
    const row = useFeeLedger ? { ...record, stage: record.quoteStage, actual: record.price } : record;
    return { ...row, type, result: Sf(type, row) };
  });
}
l(tC,"cwRows");function s2(e){return{...e,key:"CW-"+Dp(e.type,e)+"-"+e.date,kind:"imported-cost",costType:e.type,metric:e.result.alerts[0]?.short||"待补数据",issue:e.result.alerts.map(t=>t.label+" "+t.value+(t.extra?"；"+t.extra:"")).join("；"),level:"高危",dimension:Hi[e.type],source:e.source||(e.type===0?costQuoteSource:"成本导入台账"),due:q(e.date,7),result:e.result}}l(s2,"cwRiskRecord");function aC(){return Hi.flatMap((e,t)=>tC(t).filter(a=>a.result.status==="预警").map(s2))}l(aC,"cwRisks");function wH(e,t=!1){try{return localStorage.setItem(X7,JSON.stringify(e)),Uu=e,!0}catch{return t||K("保存失败，请检查浏览器存储后重试"),!1}}l(wH,"cwSave");
function o2(type, records, file, quiet = false) {
  const sourceType = costWarningSourceType(type);
  const stored = [...Uu.records];
  const importedAt = new Date().toISOString();
  const rowsByIdentity = new Map(stored.map((record, index) => [costImportHistoryKey(record.type, record), index]));
  let added = 0;
  let updated = 0;
  for (const record of records) {
    const key = costImportHistoryKey(sourceType, record);
    const existing = rowsByIdentity.get(key);
    const previous = stored[existing];
    const next = { ...(sourceType === 0 || sourceType === 3 ? previous : undefined), ...record, type: sourceType, importedAt };
    if (sourceType === 2 && next.moldCostSavings === undefined && Number.isFinite(previous?.moldCostSavings)) {
      next.moldCostSavings = previous.moldCostSavings;
    }
    if (existing === undefined) {
      rowsByIdentity.set(key, stored.length);
      stored.push(next);
      added++;
    } else {
      stored[existing] = next;
      updated++;
    }
  }
  const batch = { at: importedAt, type, file, added, updated };
  return wH({ records: stored, batches: [batch, ...Uu.batches].slice(0, 100) }, quiet) ? batch : null;
}
l(o2,"cwCommit");
const vH=Ta;Ta=l(function(e=!1){const t=vH(e);return t[1]=aC().filter(a=>e||!mt(a)),t[1].forEach(gt),t},"pbRiskLists");let Io="demo",costWarningRevision=0;try{Io=localStorage.getItem("cost-warning-data-mode")==="imported"?"imported":"demo"}catch{}function rC(e){Io=e==="imported"?"imported":"demo";try{localStorage.setItem("cost-warning-data-mode",Io)}catch{}costWarningRevision++;document.dispatchEvent(new Event("pb:cost-ledger-updated"))}l(rC,"cwSetDataMode");function l2(e=Ge("risk")){const t=T(e).cutoff,n=Array.from({length:4},(o,d)=>U.map((p,c)=>cv(c,d).name)),s=l(o=>Math.round(o*100)/100,"round");return costWarningSourceTypes.filter(type => type !== 4).flatMap(d=>Array.from({length:16},(p,c)=>{const m=c%4,u=n[Math.floor(c/4)][m],g=[380,165,130,98][m]+Math.floor(c/4)*18,f={id:"DEMO-CW-"+(d+1)+"-"+String(c+1).padStart(2,"0"),type:d,demo:!0,date:t,chain:m,chainName:U[m],tier:Math.floor(c/8),owner:Ve[c%Ve.length],category:U[m]+"/"+u,productType:["自研新品","选品新品","产品改进","在售产品"][Math.floor(c/4)],name:u,productCode:Pl(u)?.spuCode||"",model:Pl(u)?.model||"—",image:"",supplier:["华新智造","科泰电器","恒拓精密","瑞能科技"][m]+"（供应商）",source:"看板内置成本台账"};if(d===0||d===3)f.reviewedAt=q(R,-c*7)+"T04:00:00.000Z";if(d===0){
    const actual = c < 10 && c % 3 !== 1 ? s(g * (1.035 + c * .008)) : c === 10 ? g : s(g * .97);
    const channelTarget = s(g * 1.25);
    const channelFactor = actual > g ? [1.04, 1.025, .99, 1.015][m] : .98;
    Object.assign(f, {
      stage: costQuoteStages[c % costQuoteStages.length],
      target: g, actual, channelTarget, channelActual: s(channelTarget * channelFactor)
    });
    quoteRateMetrics.forEach(({ targetKey, actualKey }, index) => {
      f[targetKey] = [5, 3, 8, 13][index];
      f[actualKey] = f[targetKey] + (c < 10 && c%3 !== 0 && index === c%4 ? s(.4 + c*.1) : 0);
    })}if(d===2){const x=6e3+c*1e3,y=4+c%4*1.5,w=c<10?x+c%3*400:x-1800,k=c<10?c===8?w:x:w;Object.assign(f,{moldTotal:s(x*y),moldUnit:y,agreed:x,picked:w,amortized:k,amortizedAmount:s(k*y),moldCostSavings:demoMoldCostSavings[c]}),c>=14&&Object.assign(f,{moldTotal:0,agreed:0,picked:0,amortized:0,amortizedAmount:0})}if(d===3){const x=s(g*.04);Object.assign(f,demoRefurbishmentStatistics(c),{categoryLevel3:Eu[m][0],estimated:x,price:g,confirmed:c<10&&c%3!==1?s(x*1.22):x,factoryReturn:18+c,allocated:s(g*(c<10&&c%3!==0?.038:.02))}),c===12&&Object.assign(f,{price:100,estimated:4,confirmed:4,allocated:3}),c>=14&&Object.assign(f,{price:0,confirmed:x})}return f}))}
l(l2,"cwDemoRecords");
const hasImportedCostQuotes = () => Uu.records.some(record => record.type === 0);
function nC(period = Ge("risk")) {
  const imported = Uu.records.filter(record => record.type !== 4 && costWarningSourceTypes.includes(record.type));
  if (Io !== "demo") return imported;
  const quotes = imported.filter(record => record.type === 0);
  const examples = l2(period);
  return quotes.length ? [...quotes, ...examples.filter(record => record.type !== 0)] : examples;
}
l(nC,"cwRecordSource");

function costLedgerSpuCode(record) {
  const code = record.spuCode || record.productCode;
  // 兼容旧台账编码，显示看板统一的 SPU 码。
  return code === "KDD-CF-FSJ-undef" ? "KDD-CF-FSJ-02" : code;
}

function costLedgerProduct(record) {
  const code = costLedgerSpuCode(record);
  return (code && yt.find(item => item.spuCode === code))
    || (record.spuId && yt.find(item => item.spuId === record.spuId))
    || Pl(record.name);
}

const costLedgerSeasons = [...ce.seasons, "两季品"];

function costLedgerSeason(record) {
  const product = costLedgerProduct(record);
  return [record.attribute, record.season, product?.attribute].find(value =>
    costLedgerSeasons.includes(value)) || (product ? Wl(product.name) : "");
}

function quoteManagementFeeScope(record) {
  const season = costLedgerSeason(record);
  if (season === "四季品") return "四季品";
  return ["夏季品", "冬季品", "两季品"].includes(season) ? "两季品" : "";
}

function costLedgerProductFields(record) {
  const product = costLedgerProduct(record);
  return {
    image: record.image || product?.image || "",
    displayProductCode: costLedgerSpuCode(record) || product?.spuCode || "",
    projectType: record.projectType?.trim() || product?.developmentType || ""
  };
}

const quoteProductTypes = new Map([
  ["自研", "自研"], ["自研新品", "自研"], ["自研开发", "自研"],
  ["自选", "自选"], ["自选新品", "自选"], ["选品新品", "自选"], ["自选开发", "自选"], ["选品", "自选"]
]);

function quoteWarningProductType(record, productFields) {
  const quotedType = quoteProductTypes.get(String(record.productType ?? "").trim());
  return quotedType || quoteProductTypes.get((productFields ?? costLedgerProductFields(record)).projectType) || "";
}

function costWarningExportValue(type, field, record) {
  if (field.computed) return "";
  const value = record?.[field.key];
  if (field.type === "date") return value?.replaceAll("-", "/") || "";
  if (costWarningSourceType(type) === 0 && field.key === "productType") return quoteWarningProductType(record);
  return value ?? "";
}

const refurbishmentPricingLabel = "翻新报价管理";
window.__PROCUREMENT_COST_FEE_LEDGER__ = {
  refurbishmentPricingLabel,
  refurbishmentFactoryReturnLabel,
  refurbishmentQuoteStages: costQuoteStages,
  refurbishmentQuoteRateFields,
  refurbishmentQuoteRateKeys,
  quoteRateText,
  renderMoldLight: qy,
  refurbishmentRateLight,
  get moldWarningColumns() {
    return costWarningTableColumns[2];
  },

  mountReviewPeriod(host, initial, onChange) {
    const years = new Set();
    for (const record of Uu.records) {
      if (record.type !== 0 && record.type !== 3) continue;
      const day = refurbishmentReviewDay(record);
      if (day) years.add(Number(day.slice(0, 4)));
    }
    return mountRiskPeriod(host, onChange, initial, {
      section: "审核时间", prefix: "ce-refurb-review", allowAll: true, years: [...years]
    });
  },

  list(type, reviewPeriod = null) {
    const period = z("inventory");
    const { cutoff } = T(period);
    const range = type === 3 && reviewPeriod && reviewPeriod.mode !== "all" ? T(reviewPeriod) : null;
    const refurbishment = type === 3 ? refurbishmentQuoteData(cutoff, period) : null;
    // 先确定台账来源，再按审核时间筛选，避免所选期间没有记录时回退到其他数据源。
    const useQuotes = refurbishment?.usesQuoteImport && !refurbishment.legacy.some(record => !record.demo);
    let records = useQuotes
      ? (range ? importedRefurbishmentQuotes(cutoff, period, range) : refurbishment.quoteRows)
      : (range ? i2(type, cutoff, period, range) : refurbishment?.legacy ?? i2(type, cutoff, period));
    if (refurbishment?.usesQuoteImport && !useQuotes) {
      const categoriesByProduct = new Map();
      for (const quote of refurbishment.quoteRows) {
        const code = costLedgerSpuCode(quote);
        const category = refurbishmentQuoteCategory(quote);
        if (!code || !category) continue;
        const previous = categoriesByProduct.get(code);
        categoriesByProduct.set(code, previous === undefined || previous === category ? category : "");
      }
      records = records.filter(record => !record.demo).map(record => ({
        ...record,
        categoryLevel3: refurbishmentQuoteCategory(record) || categoriesByProduct.get(costLedgerSpuCode(record)) || ""
      }));
    }
    const rows = records
      .map(record => {
        const { d, moldLight } = Sf(type, record, refurbishment?.averages);
        return {
          ...record, ...d,
          ...(range ? { reviewInstant: refurbishmentReviewInstant(record) } : {}),
          ...(type === 3 ? { auditDate: refurbishmentReviewDay(record) } : {}),
          ...(type === 2 ? { moldLight } : {}),
          ...(type === 2 || type === 3 ? costLedgerProductFields(record) : {})
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
    return { rows, isDemo: Io === "demo" && !refurbishment?.usesQuoteImport };
  },

  openFeeImport({ type, label }) {
    c2(type, false, label);
  },
  downloadReport(label, headers, rows, layout) {
    const sheetName = label + "报表";
    np(headers, [], sheetName + "_" + Mt(), { sheets: [{ name: sheetName, rows, layout }] });
  },
  sortRows: (rows, sort) => _r(rows, sort, (row, field) => row[field]),
  pageSize: (key) => E(key, 10),
  mountPager(container, total, page, onPage, key) {
    container.innerHTML = tt(total, page, E(key, 10));
    vr(container, onPage, key);
  }
};
const $H=o2;
o2=l(function(type, ...args) {
  const result = $H(type, ...args);
  if (result) {
    if (type === 0 || type === 4) {
      costWarningRevision++;
      document.dispatchEvent(new Event("pb:cost-ledger-updated"));
    } else {
      rC("imported");
    }
  }
  return result;
}, "cwCommit");function iC(e){e=e.replace(/^\uFEFF/,"");const t=[];let a=[],r="",n=!1,i=!1;for(let s=0;s<e.length;s++){const o=e[s];if(n)o==='"'?e[s+1]==='"'?(r+='"',s++):(n=!1,i=!0):r+=o;else if(o==='"'){if(r||i)throw Error("CSV引号格式错误");n=!0}else if(o===",")a.push(r),r="",i=!1;else if(o==="\r"||o===`
`)o==="\r"&&e[s+1]===`
`&&s++,a.push(r),t.push(a),a=[],r="",i=!1;else{if(i&&!/\s/.test(o))throw Error("CSV引号后存在多余字符");r+=o}}if(n)throw Error("CSV存在未闭合引号");return(r||a.length)&&(a.push(r),t.push(a)),t.filter(s=>s.some(o=>String(o).trim()))}l(iC,"cwParseCSV");async function vx(e,{allSheets:t=!1,formulaValues:a=!1,preserveQuoteTime=false}={}){const r=new Uint8Array(e),n=new DataView(e),i=new Map;let s=-1;for(let j=r.length-22;j>=Math.max(0,r.length-65557);j--)if(n.getUint32(j,!0)===101010256){s=j;break}if(s<0)throw Error("Excel文件损坏或不是xlsx格式");const o=n.getUint16(s+10,!0);if(o>500)throw Error("工作簿内容过多，请仅保留导入数据表");let d=n.getUint32(s+16,!0),p=0;for(let j=0;j<o;j++){if(d+46>r.length||n.getUint32(d,!0)!==33639248)throw Error("Excel目录损坏");const C=n.getUint32(d+24,!0),A=n.getUint32(d+20,!0),M=n.getUint16(d+28,!0),L=n.getUint16(d+30,!0),P=n.getUint16(d+32,!0),I=new TextDecoder().decode(r.slice(d+46,d+46+M));if(p+=C,p>30*1024*1024)throw Error("Excel解压后超过30MB，请拆分文件");i.set(I,{size:C,compressed:A,method:n.getUint16(d+10,!0),offset:n.getUint32(d+42,!0),flags:n.getUint16(d+8,!0)}),d+=46+M+L+P}const c=l(async j=>{const C=i.get(j);if(!C)return null;if(C.flags&1)throw Error("不支持加密工作簿");const A=C.offset+30+n.getUint16(C.offset+26,!0)+n.getUint16(C.offset+28,!0),M=r.slice(A,A+C.compressed);let L;if(C.method===0)L=M;else if(C.method===8){const I=new Blob([M]).stream().pipeThrough(new DecompressionStream("deflate-raw")),J=I.getReader(),F=[];let W=0;for(;;){const{value:ie,done:ae}=await J.read();if(ae)break;if(W+=ie.length,W>C.size||W>30*1024*1024)throw await J.cancel(),Error("Excel解压大小异常");F.push(ie)}L=new Uint8Array(W);let Z=0;for(const ie of F)L.set(ie,Z),Z+=ie.length}else throw Error("不支持此Excel压缩格式");if(L.length!==C.size)throw Error("Excel文件长度校验失败");const P=new DOMParser().parseFromString(new TextDecoder().decode(L),"application/xml");if(P.querySelector("parsererror"))throw Error("Excel数据格式损坏");return P},"xml"),m=await c("xl/workbook.xml"),u=await c("xl/_rels/workbook.xml.rels");if(!m||!u)throw Error("未找到Excel工作表");const g=[...m.getElementsByTagNameNS("*","sheet")];if(!g.length)throw Error("未找到Excel工作表");if(!t&&g.length!==1)throw Error("请保留一张数据工作表后导入，避免遗漏其他工作表");const f=await c("xl/sharedStrings.xml"),x=f?[...f.getElementsByTagNameNS("*","si")].map(j=>[...j.getElementsByTagNameNS("*","t")].map(C=>C.textContent).join("")):[],y=await c("xl/styles.xml"),w=new Map(y?[...y.getElementsByTagNameNS("*","numFmt")].map(j=>[+j.getAttribute("numFmtId"),j.getAttribute("formatCode")]):[]),k=y?[...y.getElementsByTagNameNS("*","cellXfs")[0]?.children||[]]:[],v=m.getElementsByTagNameNS("*","workbookPr")[0]?.getAttribute("date1904")==="1",S=[];for(const j of g){const C=j.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id"),M=[...u.getElementsByTagNameNS("*","Relationship")].find(J=>J.getAttribute("Id")===C)?.getAttribute("Target");if(!M)throw Error("工作表路径无效");const L=M.startsWith("/")?M.slice(1):"xl/"+M.replace(/^\.\//,""),P=await c(L);if(!P)throw Error("未找到数据工作表");const I=[...P.getElementsByTagNameNS("*","row")].map(J=>{const F=[];for(const Z of J.getElementsByTagNameNS("*","c")){const ie=(Z.getAttribute("r")||"").match(/^[A-Z]+/)?.[0]||"A";let ae=0;for(const pn of ie)ae=ae*26+pn.charCodeAt(0)-64;if(ae>200)throw Error("表格列数过多");const Je=Z.getAttribute("t"),Pe=Z.getElementsByTagNameNS("*","v")[0]?.textContent,fe=Z.getElementsByTagNameNS("*","f")[0];if(fe&&!a){F[ae-1]="[公式：请粘贴为值后导入]";continue}const dn=Z.getElementsByTagNameNS("*","is")[0];let Lr=Je==="s"&&Pe?x[+Pe]:Je==="inlineStr"&&dn?[...dn.getElementsByTagNameNS("*","t")].map(pn=>pn.textContent).join(""):Pe;if(Pe&&(Je===null||Je==="n")&&Number.isFinite(Number(Pe))){const pn=k[+Z.getAttribute("s")],os=+(pn?.getAttribute("numFmtId")||0),Jd=w.get(os)||"",zc=Jd.replace(/"[^"]*"/g,"");if(os===9||os===10||Jd.includes("%"))Lr=String(Number((+Pe*100).toFixed(10)))+"%";else if(os>=14&&os<=22||/[yd]/i.test(zc)){const hasTime=preserveQuoteTime&&(os===22||/[hs]/i.test(zc));
const elapsed=hasTime?Math.round(Number(Pe)*86400)*1000:Number(Pe)*864e5;
const Lw=new Date(Date.UTC(v?1904:1899,v?0:11,v?1:30)+elapsed);
const iso=Number.isFinite(Lw.getTime())?Lw.toISOString():"";
Lr=iso?iso.slice(0,10).replaceAll("-","/")+(hasTime?" "+iso.slice(11,19):""):Pe;
if(a&&/y/i.test(zc)&&/m/i.test(zc)&&!/d/i.test(zc)) Lr=Lr.slice(0,7);}else fe&&(Lr=String(Number(Pe)))}F[ae-1]=fe?{formula:fe.textContent,cached:Lr,type:Je||"n"}:Lr??""}const W=Array.from({length:F.length},(Z,ie)=>F[ie]||"");return Object.defineProperty(W,"sourceRow",{value:Number(J.getAttribute("r"))||void 0}),W}).filter(J=>J.some(F=>String(F).trim()));S.push({name:j.getAttribute("name"),rows:I})}return t?S:S[0].rows}l(vx,"cwReadXlsx");async function d2(e,options){if(e.size>5*1024*1024)throw Error("单次文件不能超过5MB");if(/\.xlsx$/i.test(e.name))return Zb(await vx(await e.arrayBuffer(),options));if(!/\.csv$/i.test(e.name))throw Error("请选择xlsx或CSV文件；旧版xls请另存为xlsx");const t=await e.arrayBuffer();let a;try{a=new TextDecoder("utf-8",{fatal:!0}).decode(t)}catch{a=new TextDecoder("gb18030").decode(t)}return Zb(iC(a))}l(d2,"cwReadFile");function SH(e,t,a={}){
  const templateFields = t.feeTemplateFields;
  const r = templateFields ?? (e === 1 ? [...rd[e], ...costQuoteRefurbishmentFields] : rd[e]);
  const n = [], i = [], s = new Set();
  const importDate = templateFields ? Mt() : "";
  if(t.length<2)return{valid:i,errors:[{row:1,field:"数据",message:"文件没有数据行"}]};if(t.length>3001)return{valid:i,errors:[{row:1,field:"数据",message:"单次最多3000条，请拆分文件"}]};const quoteHeaders = costWarningSourceType(e) === 0;
const o = t[0].map(value => {
  const label = String(value).trim();
  if ((quoteHeaders || e === 3) && G5(label) === "审核日期") return refurbishmentReviewField.label;
  if (e === 3) {
    if (label === "单台出厂价") return "工厂报价";
    const rateLabel = costFeeTemplateHeader(label).replace(/%$/, "");
    if (refurbishmentQuoteRateFields.some(field => field.label === rateLabel)) return rateLabel;
  }
  const quoteKey = quoteHeaderAliases.get(label);
  if (e === 3 && quoteKey === "factoryReturn") return r.find(field => field.key === quoteKey)?.label ?? label;
  if (templateFields) {
    const heading = costFeeTemplateHeader(label);
    return r.find(field => costFeeTemplateHeader(field.label) === heading)?.label ?? label;
  }
  if (e === 4) return materialQuoteHeaderAliases.get(label) || label;
  if (e === 3 && quoteKey === "categoryLevel3") return refurbishmentQuoteCategoryField.label;
  return quoteHeaders && quoteKey ? r.find(field => field.key === quoteKey)?.label ?? label : label;
});
const d = new Set(r.map(field => field.label));
const legacyMaterial = e === 4;
const usesRefurbishmentQuoteRates = e === 3 && templateFields &&
  refurbishmentQuoteRateFields.some(field => o.includes(field.label));
const isRequired = field => field.required || (usesRefurbishmentQuoteRates && refurbishmentQuoteRateKeys.has(field.key));
if(o.forEach((p,c)=>{(d.has(p)||(legacyMaterial&&materialQuoteLegacyFields.has(p))||(e===3&&p==="目标翻新费率"))||n.push({row:1,field:p||"第"+(c+1)+"列",message:"模板外字段，请使用当前类型模板"}),o.indexOf(p)!==c&&n.push({row:1,field:p,message:"表头重复"})}),r.filter(p=>isRequired(p)&&!o.includes(p.label)).forEach(p=>n.push({row:1,field:p.label,message:"缺少必填列"})),n.length)return{valid:i,errors:n};for(let p=1;p<t.length;p++){const c=t[p],m=c.sourceRow||p+1,u={},g=n.length;c.length>o.length&&n.push({row:m,field:"数据列",message:"数据列数多于表头，请检查CSV分隔符或使用xlsx"});for(const x of r){
if (x.configuredTarget) continue;
const column=o.indexOf(x.label);let y=String(c[column]??"").trim();const w=l(k=>n.push({row:m,field:x.label,message:k}),"error");
if (!y) {
  const retainIfOmitted = optionalFeeStatisticKeys.has(x.key) || x.key === "categoryLevel3" ||
    (quoteHeaders && (costQuotePriceKeys.has(x.key) || costQuoteRefurbishmentKeys.has(x.key) || x.type === "percent"));
  if (isRequired(x)) w("必填项为空");
  else if (column >= 0 || !retainIfOmitted) u[x.key] = "";
  continue;
}
if (templateFields && x.key === "quoteStage" && y === "翻新报价") y = "翻新费报价";
const isQuoteStage = x.key === "quoteStage" || (quoteHeaders && x.key === "stage");
if (isQuoteStage && !costQuoteStages.includes(y)) {
  w("请填写：" + costQuoteStages.join("、"));
  continue;
}
if(["number","integer","percent","signed"].includes(x.type)){const k=y.replace(/,/g,"").replace(/%$/,"");(x.type==="signed"?/^[+-]?\d+(?:\.\d+)?$/:/^\d+(?:\.\d+)?$/).test(k)?(u[x.key]=+k,(!Number.isFinite(u[x.key])||Math.abs(u[x.key])>Number.MAX_SAFE_INTEGER)&&w("数值超出可精确处理范围"),x.type==="integer"&&!Number.isSafeInteger(u[x.key])&&w("台数必须为整数"),x.type==="percent"&&u[x.key]>100&&w("百分比须在0到100之间")):w(x.type==="signed"?"请填写数值":"请填写非负数值"+(x.type==="percent"?"；5%填5或5%":""))}else if(x.type==="quote-url"){
  u[x.key] = materialQuoteUrl(y);
  if (!u[x.key]) w("请填写长江有色金属网的原始报价链接");
}else if(x.type==="review-time"){
  const value = y.replace(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?=$|[ T])/, (_, year, month, day) =>
    year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0"));
  u.reviewedAt = materialQuoteCollectionTime(value.length === 10 ? value + " 00:00:00" : value);
  if (!u.reviewedAt) w("请填写有效审核时间，如 2026/11/18 或 2026/11/18 14:30:00");
  else if (refurbishmentReviewDay(u) > Mt()) w("审核时间不能晚于今天");
}else if(x.type==="quote-time"){
  u[x.key] = materialQuoteCollectionTime(y);
  if (!u[x.key]) w("请填写采集日期和时间，如 2026/11/28 17:30:00");
}else if(x.type==="date"){if(e===4)y=y.replaceAll("-","/");if(!/^\d{4}\/\d{2}\/\d{2}$/.test(y)){w("日期格式为YYYY/MM/DD");continue}y=y.replaceAll("/","-");const k=new Date(y+"T00:00:00Z");!/^\d{4}-\d{2}-\d{2}$/.test(y)||!Number.isFinite(k.getTime())||k.toISOString().slice(0,10)!==y?w("日期格式为YYYY/MM/DD"):y>(e===4?Mt():new Date().toLocaleDateString("sv-SE"))?w("数据日期不能晚于今天"):u[x.key]=y}else if(x.type==="image"){const k=a[y]||y;!/^https:\/\//i.test(k)&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(k)?w("图片请填写https地址，或留空"):u.image=k}else y.length>250&&w("内容不能超过250字"),u[x.key]=y}
 if (e !== 4) {
   try {
     const product = Q5(u.productCode);
     u.spuId = product.spuId;
     u.name = product.name;
     u.model = product.model;
     u.image ||= product.image || "";
     if (templateFields) {
       const identity = [u.productCode, u.supplier];
       if (e === 3) identity.push(u.quoteStage);
       u.id = JSON.stringify(identity);
       u.date = importDate;
       u.chainName = U[product.chain] || "";
       u.category = u.categoryLevel3;
       u.productType = product.developmentType || "";
     }
   } catch (error) {
     n.push({ row: m, field: "SPU码", message: error.message });
   }
 }
 if (u.chainName) {
   u.chain = U.indexOf(u.chainName);
   if (u.chain < 0) n.push({ row: m, field: "所属品链", message: "请填写：" + U.join("、") });
 }
 u.tier = 0;
 if (e === 3 && refurbishmentApprovedStatuses.has(u.refurbApprovalStatus) && !u.refurbApprovalDate) {
   n.push({ row: m, field: "翻新费降价审批通过日期", message: "审批通过的记录须填写通过日期" });
 }
 if (e === 2 && u.amortized > u.picked) {
   n.push({ row: m, field: "实际摊销台数", message: "不能大于实际提货台数" });
 }
 if (e === 4) {
  if (!materialQuoteIsValid(u.today)) n.push({ row: m, field: "现货价格（均价）", message: "报价须大于0" });
  if (Number.isFinite(u.lowest) && (!materialQuoteIsValid(u.lowest) || u.lowest > u.today)) {
    n.push({ row: m, field: "最低价", message: "最低价须大于0且不高于均价" });
  }
  if (Number.isFinite(u.highest) && (!materialQuoteIsValid(u.highest) || u.highest < u.today)) {
    n.push({ row: m, field: "最高价", message: "最高价须大于0且不低于均价" });
  }
  if (u.quoteField && !materialQuoteUsesAverage(u.quoteField)) {
    n.push({ row: m, field: "取价字段", message: "请填写长江有色的现货均价" });
  }
  u.source = materialQuoteSource;
  u.quoteField = "均价";
} else if (e === 0) {
  u.source = costQuoteSource;
}
const f=costImportHistoryKey(e,u);if(s.has(f)&&n.push({row:m,field:"记录编号",message:e===4?"同一报价序列和报价日在文件内重复":"同编号、报价阶段、日期在文件内重复"}),s.add(f),e!==4&&n.length===g){const x=Sf(e,u);for(const y of r.filter(w=>w.computed&&u[w.key]!==""&&u[w.key]!==void 0)){const w=x.d[y.key];(w===null||Math.abs(u[y.key]-w)>.011)&&n.push({row:m,field:y.label,message:"与基础指标计算结果不符，预期 "+(w===null?"无法计算":w.toFixed(2))+"；可留空自动计算"})}}n.length===g&&i.push({...u,type:e,sourceRow:m})}return{valid:i,errors:n}}l(SH,"cwValidate");

const costFeeTemplateProductFields = (requiredCategory) => [
  Re("categoryLevel3", "产品类目（三级）", "text", requiredCategory),
  Re("owner", "采购人员"),
  Re("supplier", "T+工厂供应商名称"),
  Re("productCode", "SPU码"),
  Re("name", "产品名称（SPU）")
];

const costFeeImportTemplates = {
  2: {
    name: "模具费导入模板",
    data: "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",
    fields: [
      ...costFeeTemplateProductFields(false),
      Re("moldTotal", "模具费摊销总额", "number"),
      Re("moldUnit", "单台摊销模具费", "number"),
      Re("agreed", "约定摊销台数", "integer"),
      Re("amortizedAmount", "实际摊销金额", "number"),
      Re("reportedMoldProgress", "实际摊销进度(%)", "number"),
      Re("reportedMoldRemainingUnits", "剩余摊销台数", "integer"),
      Re("reportedMoldRemainingAmount", "剩余摊销金额", "number"),
      Re("moldCostSavings", "模具费降本额", "signed")
    ]
  },
  3: {
    name: "翻新报价导入模板",
    data: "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",
    fields: [
      ...costFeeTemplateProductFields(true),
      Re("quoteStage", "报价阶段"),
      Re("price", "工厂报价", "number"),
      Re("channelActual", "渠道报价", "number"),
      ...refurbishmentQuoteRateFields,
      Re("estimated", "预估单台翻新费（含税）", "number"),
      Re("confirmed", "联检确认单台翻新费（含税）", "number"),
      Re("factoryReturn", refurbishmentFactoryReturnLabel + "（%）", "percent"),
      Re("allocated", "实际单台分摊翻新费", "number"),
      Re("refurbCostReductionAmount", "单品翻新降本额", "signed"),
      Re("quotedRefurbRate", "实际翻新费率", "percent"),
      Re("productRefurbRate", "产品翻新费率", "percent"),
      Re("refurbPriceChange", "翻新费降价/涨价"),
      refurbishmentReviewField
    ]
  }
};

function downloadCostFeeTemplate({ name, data }) {
  const link = document.createElement("a");
  link.download = name + ".xlsx";
  link.href = "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," + data;
  link.click();
}

function costFeeTemplateHeader(value) {
  return G5(value).normalize("NFKC").replace(/\s/g, "").replace(/[()]/g, "");
}

async function readCostFeeImport(file, template) {
  if (!/\.xlsx$/i.test(file.name)) return d2(file);
  if (file.size > 5 * 1024 * 1024) throw Error("单次文件不能超过5MB");
  const sheets = await vx(await file.arrayBuffer(), { allSheets: true, preserveQuoteTime: template === costFeeImportTemplates[3] });
  const hasHeader = row => {
    const headings = row.map(costFeeTemplateHeader);
    return headings.includes("SPU码") && headings.includes("T+工厂供应商名称");
  };
  const sheet = sheets.find(item => item.name === template.name)
    ?? sheets.find(item => item.rows.some(hasHeader));
  if (!sheet) {
    if (sheets.length === 1) return Zb(sheets[0].rows);
    throw Error("未找到当前模块的导入工作表");
  }
  const headerIndex = sheet.rows.findIndex(hasHeader);
  if (headerIndex < 0) throw Error("未找到模板表头，请保留 SPU码 和 T+工厂供应商名称");
  const rows = sheet.rows.slice(headerIndex).filter((row, index) =>
    index === 0 || !String(row[0] ?? "").trim().startsWith("【示例】"));
  for (const row of rows) {
    while (row.length && !String(row.at(-1) ?? "").trim()) row.pop();
  }
  return Object.defineProperty(rows, "feeTemplateFields", { value: template.fields });
}

function sC(type) {
  const record = type === 4 ? ccmnMaterialRecords.at(-1) : l2().find(row => row.type === costWarningSourceType(type));
  const fields = rd[type].filter(field => !field.configuredTarget);
  if (type === 1) fields.push(refurbishmentReviewField);
  np(fields.map(field => field.label), [], (type === 0 ? costQuoteSource : Hi[type]) + "-导入模板", {
    required: fields.filter(field => field.required).map(field => field.label),
    example: fields.map(field => costWarningExportValue(type, field, record))
  });
}
l(sC,"cwTemplate");function oC(e){return e.image?`<img src="${h(e.image)}" alt="${h(e.name)}" loading="lazy" referrerpolicy="no-referrer">`:ge(e.name)}l(oC,"cwProductImage");let Ip=0;const Lo=l((e,t="")=>Number.isFinite(e)?t.trim()==="元"?Y(e):$(e,t==="%"?1:2)+t:"—","cwNumber");function Cf(e){return`<div class="cw-product">${oC(e)}<span>${h(e.name)}<small>${h(e.model||"")}</small></span></div>`}l(Cf,"cwProduct");function yn(e){return`<div class="cw-metrics">${e.map(([t,a,r=""])=>`<div><small>${t}</small><span class="${r}">${a}</span></div>`).join("")}</div>`}l(yn,"cwMetrics");

const costWarningQuoteHeaders = ["SPU名称", "报价阶段", "责任采购", "供应商", "产品类型"];
// 每列先预留可读宽度，再按权重分配容器的剩余空间。
const costWarningQuoteWidths = [[152, 1.6], [92, .85], [68, .55], [104, 1.25], [68, .55]];
const costWarningTableColumns = {
  0: {
    textHeaders: costWarningQuoteHeaders,
    widths: [...costWarningQuoteWidths, ...costQuoteComparisons.flatMap(() => [[90, 1.25], [90, 1.25]])],
    numericColumns: costQuoteComparisons.flatMap(({ targetKey, actualKey, targetLabel, actualLabel }) => [
      [targetLabel, targetKey, 2, " 元"], [actualLabel, actualKey, 2, " 元", targetKey]
    ])
  },
  1: {
    textHeaders: costWarningQuoteHeaders,
    widths: [...costWarningQuoteWidths, [92, 1.15], [78, 1], [78, 1], [76, 1]],
    numericColumns: quoteRateMetrics.map(({ label, targetKey, actualKey }) =>
      [label, actualKey, 1, "%", targetKey])
  },
  2: {
    textHeaders: ["SPU名称", "成本红黄灯", "责任采购", "工厂供应商"],
    fieldHelp: { picked: "数据取自该 SPU 涉及的所有采购单的累计交付数量。" },
    widths: [
      [152, 1.8], [88, .55], [66, .65], [96, 1.55],
      [82, 1.2], [78, 1], [75, 1], [120, 1], [75, 1], [84, 1.15], [78, 1.1], [75, 1], [84, 1.15]
    ],
    numericColumns: [
      ["模具费摊销总额", "moldTotal", 2, " 元"],
      ["单台摊销模具费", "moldUnit", 2, " 元"],
      ["约定摊销台数", "agreed", 0, ""],
      ["实际提货台数", "picked", 0, ""],
      ["实际摊销台数", "amortized", 0, ""],
      ["实际摊销金额", "amortizedAmount", 2, " 元"],
      ["实际摊销进度(%)", "progress", 1, "%"],
      ["剩余摊销台数", "remainingUnits", 0, ""],
      ["剩余摊销金额", "remainingAmount", 2, " 元"]
    ]
  },
  3: {
    textHeaders: ["SPU名称", "报价阶段", "责任采购", "产品类型"],
    fieldHelp: { refurbCategoryAverage: "该产品三级类目的平均实际翻新费率值" },
    widths: [
      [158, 1.8], [94, 1], [69, .65], [68, .65],
      [88, 1.1], [78, 1], [96, 1.3], [76, 1], [96, 1.3], [98, 1.1], [130, 1.3]
    ],
    numericColumns: [
      ["预估单台翻新费", "estimated", 2, " 元"],
      ["工厂报价", "price", 2, " 元"],
      ["联检确认单台翻新费", "confirmed", 2, " 元"],
      [refurbishmentFactoryReturnLabel, "factoryReturn", 1, "%"],
      ["实际单台分摊翻新费", "allocated", 2, " 元"],
      ["实际翻新费率", "actualRefurbRate", 1, "%"],
      ["平均实际翻新费率", "refurbCategoryAverage", 1, "%"]
    ]
  },
  4: {
    textHeaders: ["型号/品名", "地区/市场"],
    widths: [[160, 1.4], [104, 1], [126, 1], [100, .8],
      [98, .8], [98, .8], [98, .8], [80, .5]],
    numericColumns: [
      ["上一交易日价格", "today"], ["日波动", "changeRate"],
      ...materialQuoteWindows.map(days => ["近" + days + "天均价", "average" + days])
    ],
    renderCells: costWarningMaterialCells
  }
};

const profitRateMetric = quoteRateMetrics.find(metric => metric.settingKey === "profitRate");
const costWarningDeviationSorts = {
  0: { key: "actual", value: row => row.result.d.costDelta },
  1: {
    key: profitRateMetric.actualKey,
    value: row => quoteRateDeviation(row[profitRateMetric.actualKey], row.result.rateTargets[profitRateMetric.targetKey])
  },
  3: {
    key: "actualRefurbRate",
    value: row => {
      const { actualRefurbRate, refurbCategoryAverage } = row.result.d;
      return Number.isFinite(actualRefurbRate) && Number.isFinite(refurbCategoryAverage)
        ? actualRefurbRate - refurbCategoryAverage : null;
    }
  }
};

const costWarningPreviewSorts = {
  0: { key: costWarningDeviationSorts[0].key, direction: "desc" },
  1: { key: costWarningDeviationSorts[1].key, direction: "desc" },
  2: { key: "picked", direction: "desc" },
  3: { key: costWarningDeviationSorts[3].key, direction: "desc" },
  4: {}
};

function costWarningSortValue(record, field) {
  const deviation = costWarningDeviationSorts[record.type];
  return deviation?.key === field ? deviation.value(record) : costWarningTableValue(record, field);
}

function costWarningTableValue(record, field) {
  const computed = record.result.d;
  if (record.type === 4 && field.startsWith("average")) {
    const days = Number(field.slice("average".length));
    const window = computed.windows.find(item => item.days === days);
    return window?.hasHolidayCalendar === false ? null : window?.average ?? window?.sampleAverage;
  }
  return Object.hasOwn(computed, field) ? computed[field] : record[field];
}

function nextCostWarningSort(sort, key) {
  return { key, direction: sort.key === key && sort.direction === "desc" ? "asc" : "desc" };
}

function costWarningDeviation(value, { description = "", highlight = true } = {}) {
  const title = description ? ` title="${h(description)}"` : "";
  const text = h(value);
  const amount = highlight ? `<span class="cw-cost-warning-over">${text}</span>` : text;
  return `<small class="cw-cost-warning-excess"${title}>偏差 ${amount}</small>`;
}

function costWarningTableCells(row) {
  const missing = '<span class="cw-cost-warning-missing">–</span>';
  const isQuote = costWarningSourceType(row.type) === 0;
  const productFields = isQuote ? costLedgerProductFields(row) : null;
  const spuCode = productFields?.displayProductCode || costLedgerSpuCode(row);
  const media = productFields ? oC({ ...row, image: productFields.image }) : oC(row);
  const text = value => value?.trim() ? h(value.trim()) : missing;
  const product = `<div class="pb-table-product">
    <span class="pb-table-product-media">${media}</span>
    <span class="cw-cost-warning-copy">
      <span class="cw-cost-warning-name">${h(row.name)}</span>
      <small class="cw-cost-warning-code">SPU码：${h(spuCode || "–")}</small>
    </span>
  </div>`;
  const { numericColumns } = costWarningTableColumns[row.type];
  const numbers = numericColumns.map(([, field, digits, unit, limit]) => {
    const value = costWarningTableValue(row, field);
    if (!Number.isFinite(value)) return missing;
    if (row.type === 1) {
      const target = row.result.rateTargets[limit];
      const rate = quoteRateText(value);
      if (!Number.isFinite(target) || value <= target) return rate;
      const description = quoteRateExcessText(value, target);
      const indicator = quoteRateExcessText(value, target, "+");
      return rate + costWarningDeviation(indicator, { description });
    }
    if (row.type === 3) {
      const display = field === "actualRefurbRate" || field === "refurbCategoryAverage"
        ? quoteRateText(value) : $(value, digits) + unit;
      const alert = row.result.alerts.find((item) => item.field === field);
      if (!alert) return display;
      return display + costWarningDeviation("+" + alert.value, { description: alert.short });
    }
    const display = $(value, digits) + unit;
    const tolerance = row.type === 0 ? 0 : 1e-9;
    const exceeded = typeof limit === "string" ? Number.isFinite(row[limit]) && value - row[limit] > tolerance : value > limit;
    if (!exceeded) return display;
    if (row.type === 0) {
      const amount = $(value - row[limit], digits) + " 元";
      return display + costWarningDeviation("+" + amount, { description: "超目标 " + amount });
    }
    return `<span class="cw-cost-warning-over">${display}</span>`;
  });
  if (row.type === 2) return [product, qy(row.result.moldLight), text(row.owner), text(row.supplier), ...numbers];
  const stage = (row.type === 3 ? row.quoteStage : row.stage)?.trim();
  let stageBadge = missing;
  if (stage && (!isQuote || costQuoteStages.includes(stage))) {
    stageBadge = `<span class="ce-quote-stage" data-ce-quote-stage="${h(stage)}">${h(stage)}</span>`;
  } else if (stage) {
    stageBadge = `<span class="cw-cost-warning-missing" title="${h("原报价阶段：" + stage)}">–</span>`;
  }
  if (row.type === 3) return [product, stageBadge, text(row.owner), row.productType ? projectTypeBadge(row.productType) : missing, ...numbers];
  const chain = row.chainName ? `<small class="cw-cost-warning-code">${h(row.chainName)}</small>` : "";
  const productType = quoteWarningProductType(row, productFields);
  return [product, stageBadge, text(row.owner) + chain, text(row.supplier), productType ? projectTypeBadge(productType) : missing, ...numbers];
}

function renderCostWarningTable(host, rows, { type, emptyMessage, sort }) {
  const previous = host.querySelector(".cw-cost-warning-scroll");
  const left = previous?.scrollLeft || 0;
  const activeElement = document.activeElement;
  const focusedField = previous?.contains(activeElement) ? activeElement.dataset.cwWarningSort : undefined;
  const isQuote = costWarningSourceType(type) === 0;
  const {
    textHeaders, numericColumns = [], widths: dataWidths, renderCells = costWarningTableCells, fieldHelp = {}
  } = costWarningTableColumns[type];
  const showSpuAction = type !== 4;
  const showMaterialRemark = type === 4;
  const widths = [...dataWidths];
  if (showSpuAction) widths.push([68, 0]);
  if (showMaterialRemark) widths.splice(-1, 0, [112, .9]);
  const minimumWidth = widths.reduce((sum, [minimum]) => sum + minimum, 0);
  const totalWeight = widths.reduce((sum, [, weight]) => sum + weight, 0);
  const columnWidths = widths.map(([minimum, weight]) =>
    `calc(${minimum}px + var(--cw-available-width) * ${weight / totalWeight})`);
  const columnGroup = columnWidths.map(width => `<col style="width:${width}">`).join("");
  const numberHeaders = numericColumns.map(([label, field]) => {
    const help = fieldHelp[field]
      ? `<button type="button" class="metric-help" data-manual-metric-help data-preserve-terms
          aria-label="查看${h(label)}取数说明" data-metric-rule="${h(fieldHelp[field])}"></button>`
      : "";
    if (!sort) return `<th scope="col">${label}${help}</th>`;
    const direction = sort.key === field ? sort.direction : "";
    const ariaSort = direction ? ` aria-sort="${direction === "asc" ? "ascending" : "descending"}"` : "";
    const byDeviation = costWarningDeviationSorts[type]?.key === field;
    const rule = byDeviation ? ` title="按${h(label)}偏差值排序"`
      : field === "progress" ? ' title="实际摊销金额 ÷ 模具费摊销总额 × 100%"' : "";
    return `<th scope="col"${ariaSort}${rule}>
      <button type="button" class="rp-sort-header" data-cw-warning-sort="${field}" data-direction="${direction}"
        aria-label="${label}${byDeviation ? "偏差" : ""}，点击${direction === "desc" ? "升序" : "降序"}"><span>${label}</span><span class="rp-sort-arrows" aria-hidden="true"></span></button>${help}
    </th>`;
  }).join("");
  const headers = textHeaders.map(label => `<th scope="col">${label}</th>`).join("") + numberHeaders
    + (showMaterialRemark ? '<th scope="col">备注</th>' : '')
    + (showSpuAction ? '<th scope="col" class="pb-spu-operation">操作</th>' : '<th scope="col">操作</th>');
  const columnCount = widths.length;
  const body = rows.length
    ? rows.map(row => {
        const values = renderCells(row);
        if (showMaterialRemark) values.splice(-1, 0, materialQuoteRemarkCell(row));
        const cells = values.map(cell => `<td>${cell}</td>`).join("");
        const action = showSpuAction ? `<td class="pb-spu-operation">${procurementSpuAction({
          spuId: row.spuId, spuCode: costLedgerSpuCode(row), name: row.name
        }, { module: "risk" })}</td>` : "";
        return `<tr>${cells}${action}</tr>`;
      }).join("")
    : `<tr><td class="cw-cost-warning-empty" colspan="${columnCount}"><span class="cw-cost-warning-empty-copy">${h(emptyMessage)}</span></td></tr>`;
  host.innerHTML = `<div class="cw-cost-warning-scroll" role="region" aria-label="${h(Hi[type])}列表，可横向滚动" tabindex="0">
    <div class="cw-cost-warning-content">
      <table class="cw-cost-warning-table${isQuote ? " cw-cost-quote-table" : ""}" data-cw-warning-type="${type}"${showMaterialRemark ? " data-cw-quote-remark" : ""} data-metric-help-disabled
        style="--cw-table-min-width:${minimumWidth}px;--cw-first-column-width:${columnWidths[0]}">
        <colgroup>${columnGroup}</colgroup>
        <thead><tr>${headers}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </div>`;
  const scroll = host.querySelector(".cw-cost-warning-scroll");
  scroll.scrollLeft = left;
  if (focusedField) scroll.querySelector(`[data-cw-warning-sort="${CSS.escape(focusedField)}"]`)?.focus({ preventScroll: true });
}

function renderCostWarningTablePreview(host, type, items, chain, query = "", materialMarket = "") {
  const warningRows = items.map(item => item.tableRecord);
  const emptyMessage = type === 1 && !Object.keys(procurementFeeTargets).length
    ? quoteRateSetupMessage
    : type === 4 ? (query ? "暂无符合搜索条件的物料预警。" : "当前暂无已确认的大额波动。")
    : (chain === "all" ? "暂无" : "当前链群暂无") + Hi[type];
  let rows = [];
  const paint = () => {
    const sort = costWarningPreviewSorts[type];
    const ordered = sort ? _r(warningRows, sort, costWarningSortValue) : warningRows;
    if (type === 2) {
      const products = new Map();
      for (const record of ordered) {
        const product = record.spuId || record.productCode || record.id;
        if (!products.has(product)) products.set(product, record);
        if (products.size === 10) break;
      }
      rows = [...products.values()];
    } else {
      rows = ordered.slice(0, type === 3 ? 8 : 10);
    }
    renderCostWarningTable(host, rows, { type, emptyMessage, sort });
    if (type === 4) {
      const source = materialQuoteSourceText(materialMarket, warningRows.some(record => record.example));
      host.insertAdjacentHTML("afterbegin", '<div class="cw-material-source">' + source + '</div>');
    }
  };
  host.addEventListener("click", event => {
    const sort = event.target.closest("[data-cw-warning-sort]");
    if (sort) {
      costWarningPreviewSorts[type] = nextCostWarningSort(costWarningPreviewSorts[type], sort.dataset.cwWarningSort);
      paint();
      return;
    }
    const button = event.target.closest("[data-cw-detail]");
    if (!button) return;
    const row = rows.find(record => Dp(record.type, record) === button.dataset.cwDetail);
    if (row) pC(row);
  });
  paint();
}

function dC(e,t=!1){return`<div class="cw-result">${e.alerts?.length?e.alerts.map(a=>`<div class="cw-alert"><span>${h(a.label)}</span><b>${h(a.value)}</b>${a.extra?`<small>${h(a.extra)}</small>`:""}${t?`<small class="cw-basis">${h(a.basis)}</small>`:""}</div>`).join(""):`<span class="tag ${e.status==="正常"?"green":"orange"}">${e.status}</span>`}${e.pending.map(a=>`<small class="orange">${h(a)}</small>`).join("")}</div>`}l(dC,"cwResultHTML");
function materialPriceText(value, unit = "") {
  return Number.isFinite(value) ? $(value, 2) + (unit ? " " + unit : "") : "—";
}

function materialRateText(rate) {
  return Number.isFinite(rate) ? (rate > 0 ? "+" : "") + $(rate, 2) + "%" : "数据待补";
}

function costWarningMaterialCells(record) {
  const { d } = record.result;
  const { previousPrice } = record.materialEvidence;
  const subtext = value => `<small class="cw-material-meta">${h(value)}</small>`;
  const locationDetail = record.quoteField === "价格"
    ? [record.quoteSpecification, record.quoteMill].filter(value => value && value !== "无").join(" · ")
    : record.quoteTax;
  const rate = value => `<span class="${materialWarningIsOver(value) ? "red" : Number.isFinite(value) ? "" : "muted"}">${h(materialRateText(value))}</span>`;
  return [
    `<b>${h(materialQuoteDisplayName(record))}</b>`,
    h(record.quoteMarket) + (locationDetail ? subtext(locationDetail) : ""),
    h(materialPriceText(record.today, record.unit)) + subtext(record.date),
    rate(d.changeRate) + (materialQuoteIsValid(previousPrice) ? subtext("上期 " + materialPriceText(previousPrice)) : ""),
    ...d.windows.map(window => {
      if (window.hasHolidayCalendar === false) return subtext("节假日安排待补");
      if (materialQuoteIsValid(window.average)) {
        return h(materialPriceText(window.average)) + costWarningDeviation(materialRateText(window.rate), {
          highlight: materialWarningIsOver(window.rate)
        });
      }
      return materialQuoteIsValid(window.sampleAverage)
        ? h(materialPriceText(window.sampleAverage)) + subtext("样本均价 · " + window.quotes.length + " 个报价日")
        : subtext("历史报价待补");
    }),
    `<button type="button" class="link" data-cw-detail="${h(Dp(record.type, record))}">核验依据</button>`
  ];
}

const materialQuoteTimeFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai", dateStyle: "short", timeStyle: "medium"
});

function materialCollectedAt(record) {
  const time = Date.parse(record.collectedAt || "");
  return Number.isFinite(time) ? materialQuoteTimeFormatter.format(time) : "";
}

const materialQuoteMarkets = [
  { key: "spot", label: "全国现货市场" },
  { key: "scrap", label: "全国废旧市场" },
  { key: "stainless", label: "不锈钢数据" }
];

function materialQuoteMarket(record) {
  const market = materialQuoteIdentityPart(record.quoteMarket);
  if (/期货|上期所|伦敦金属交易所/.test(market)) return "futures";
  if (/废旧|废料|废金属/.test(market)) return "scrap";
  const material = market + " " + materialQuoteIdentityPart(record.name) + " " + materialQuoteIdentityPart(record.quoteSpec);
  if (/铁合金/.test(material)) return "ferroalloy";
  if (/不锈钢/.test(material)) return "stainless";
  if (/炉料/.test(material)) return "charge";
  return "spot";
}

function materialMarketUsesSinglePrice(market) {
  return market === "ferroalloy" || market === "stainless" || market === "charge";
}

function materialQuoteUsesNameWithMaterial(record) {
  return record.quoteField === "价格" || materialMarketUsesSinglePrice(materialQuoteMarket(record)) ||
    /钛合金|不锈钢|炉料/.test([record.quoteMarket, record.name, record.quoteSpec].join(" "));
}

function materialQuoteDisplayName(record) {
  const name = String(record.name ?? "").trim();
  if (!materialQuoteUsesNameWithMaterial(record)) return name;

  const material = String(record.quoteSpec ?? "").trim();
  const materialKey = materialQuoteIdentityPart(material);
  if (!materialKey || ["无", "暂无", "未填写", "n/a"].includes(materialKey)) return name;

  const nameKey = materialQuoteIdentityPart(name);
  if (nameKey === materialKey || nameKey.endsWith("-" + materialKey)) return name;
  return [name, material].filter(Boolean).join("-");
}

function mountMaterialQuoteMarketTabs(group, selected, onChange) {
  group.innerHTML = materialQuoteMarkets.map(({ key, label }) =>
    "<button type='button' data-cw-material-market='" + key + "' aria-pressed='" + (selected === key) + "'>" + label + "</button>"
  ).join("");
  group.addEventListener("click", event => {
    const button = event.target.closest("[data-cw-material-market]");
    if (!button || button.getAttribute("aria-pressed") === "true") return;
    group.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    onChange(button.dataset.cwMaterialMarket);
  });
}

function materialQuoteRemarkCell(record) {
  const pricing = [record.quoteTax, record.unit].map(value => String(value ?? "").trim()).filter(Boolean).join(",");
  const remark = record.quoteRemark ?? (record.quoteField === "价格" ? ""
    : [pricing, String(record.quoteNote ?? "").trim()].filter(Boolean).join(" · "));
  return remark ? h(remark) : '<span class="muted">—</span>';
}

function materialQuoteEvidenceTable(quotes, label) {
  const columns = [
    ["报价日期", record => h(record.date)],
    [quotes[0]?.quoteField === "价格" ? "价格" : "均价", record => h(materialPriceText(record.today, record.unit))],
    ["采集时间（北京时间）", record => h(record.example ? "—" : materialCollectedAt(record) || "待补")],
    ["备注", materialQuoteRemarkCell]
  ];
  const headers = columns.map(([name]) => name);
  const rows = quotes.map(record => columns.map(([, cell]) => cell(record)));
  return rows.length
    ? `<div class="dp-table cw-material-quote-table" tabindex="0" role="region" aria-label="${h(label)}">${le(headers, rows)}</div>`
    : '<p class="note">此区间暂无有效逐日报价。</p>';
}

function materialQuoteSourceText(market = "", showDemo = false) {
  const group = materialMarketUsesSinglePrice(market) ? market : "";
  const feeds = ccmnMaterialArchive.feeds.filter(feed => (feed.marketGroup || "") === group);
  const collectedAt = feeds.map(feed => feed.collectedAt).filter(Boolean).sort().at(-1) ||
    (group ? "" : ccmnMaterialArchive.collectedAt);
  const collected = materialCollectedAt({ collectedAt });
  const outages = feeds.filter(feed => feed.count === 0).map(feed => feed.label);
  const info = collected ? "同步于 " + collected + " （北京时间）" : "待同步公开行情";
  const status = outages.length ? " · 本次同步失败：" + outages.join("、") : "";
  const link = group
    ? materialQuoteUrl(feeds.find(feed => feed.count > 0)?.url) || "https://www.ccmn.cn/historyprice/"
    : materialQuoteSourcePage;
  const mark = showDemo ? '<span class="tag">演示</span>' : "";
  return `<span>数据来源：<a class="link" href="${h(link)}" target="_blank" rel="noopener noreferrer">${materialQuoteSource}</a></span><span>${h(info + status)}</span>${mark}`;
}

function downloadMaterialWarningQuotes(record) {
  const singlePrice = record.quoteField === "价格";
  const headers = singlePrice ? [
    "型号/品名", "材质", "规格", "地区/市场", "城市", "钢厂", "报价日期",
    "价格", "涨跌金额", "备注", "采集时间（北京时间）", "原始报价链接"
  ] : [
    "型号/品名", "材质", "地区/市场", "含税口径", "价格单位", "报价日期", "取价字段",
    "现货价格（均价）", "最低价", "涨跌金额", "采集时间（北京时间）", "原始报价链接"
  ];
  const sheets = record.materialEvidence.windows.map(({ days, quotes }) => ({
    name: "近" + days + "天",
    rows: quotes.map(quote => singlePrice ? [
      quote.name, quote.quoteSpec || "", quote.quoteSpecification || "", quote.quoteMarket, quote.quoteCity || "",
      quote.quoteMill || "", quote.date, quote.today, quote.quoteChange ?? "", quote.quoteRemark || "",
      materialCollectedAt(quote), materialQuoteUrl(quote.quoteUrl)
    ] : [
      quote.name, quote.quoteSpec || "", quote.quoteMarket, quote.quoteTax || "", quote.unit, quote.date,
      quote.quoteField, quote.today, quote.lowest ?? "", quote.quoteChange ?? "",
      materialCollectedAt(quote), materialQuoteUrl(quote.quoteUrl)
    ])
  }));
  const name = [singlePrice ? materialQuoteDisplayName(record) : record.name, record.quoteMarket, record.date, "核验逐日报价"]
    .filter(Boolean).join("-").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-");
  const layout = singlePrice
    ? { numericColumns: [7, 8], widths: [20, 18, 14, 18, 14, 18, 14, 16, 16, 24, 26, 72] }
    : { numericColumns: [7, 8, 9], widths: [20, 14, 18, 14, 12, 14, 12, 18, 16, 16, 26, 72] };
  np(headers, [], record.example ? "演示-" + name : name, { sheets, layout });
  K("已导出近30、60、90天的逐日报价");
}

function openMaterialWarningEvidence(record, backToList = () => p2(4)) {
  const { previous, previousPrice, fromChange } = record.materialEvidence;
  const { changeRate, windows } = record.result.d;
  const priceLabel = record.quoteField === "价格" ? "价格" : "均价";
  const name = materialQuoteUsesNameWithMaterial(record)
    ? materialQuoteDisplayName(record)
    : [record.name, record.quoteSpec].filter(Boolean).join(" · ");
  const formula = (baseline, rate) =>
    `（${materialPriceText(record.today)} ÷ ${materialPriceText(baseline)} − 1）× 100% = <b class="${materialWarningIsOver(rate) ? "red" : ""}">${materialRateText(rate)}</b>`;
  const rangeText = window => window.start + " 至 " + window.end;
  const hasQuotes = windows.some(window => window.quotes.length > 0);
  V("核验依据 · " + name, `
    <div class="cw-material-evidence" data-date-raw data-drawer-no-tabs>
      <section>
        <h3>上一交易日及对比日${record.example ? ' <span class="tag">演示</span>' : ""}</h3>
        ${materialQuoteEvidenceTable([record, previous].filter(Boolean), "上一交易日及对比日")}
        ${fromChange ? `<p class="note">对比日${priceLabel}按原站公布的涨跌金额反算：${materialPriceText(record.today)} − （${materialPriceText(record.quoteChange)}）= ${materialPriceText(previousPrice, record.unit)}。</p>` : ""}
      </section>
      <section>
        <h3>计算过程</h3>
        <div class="cw-rulebox">
          <dl class="cw-material-math">
            <dt>日波动</dt>
            <dd>${Number.isFinite(changeRate) ? formula(previousPrice, changeRate) : "对比日均价待补"}</dd>
            ${windows.map(window => `<dt>近${window.days}天均价</dt><dd>
              <small>${rangeText(window)} · ${window.quotes.length} 个有效报价日</small>
              ${Number.isFinite(window.average)
                ? `${materialPriceText(window.total)} ÷ ${window.quotes.length} = ${materialPriceText(window.average, record.unit)}<br>${formula(window.average, window.rate)}`
                : materialQuoteIsValid(window.sampleAverage)
                  ? `${materialPriceText(window.total)} ÷ ${window.quotes.length} = ${materialPriceText(window.sampleAverage, record.unit)}<br>样本均价，历史报价覆盖不足`
                  : window.hasHolidayCalendar === false ? "节假日安排待补" : "历史报价覆盖不足，待补"}
            </dd>`).join("")}
          </dl>
          <p>上一交易日价格与各项基准分别比较，任一绝对涨跌幅超过 5% 就触发预警。近 30、60、90 天均价按该报价日前的自然日划定窗口，国家节假日、周六和周日的报价不参与计算。预警按未四舍五入的数值判定。</p>
        </div>
      </section>
      <section>
        <div class="cw-material-evidence-heading">
          <h3>逐日报价</h3>
          <button type="button" class="btn" id="cw-material-export" ${hasQuotes ? "" : "disabled"}>导出近30/60/90天逐日报价</button>
        </div>
        ${windows.map(window => `<details class="cw-material-window">
          <summary>近${window.days}天 <span>${rangeText(window)} · ${window.quotes.length} 条</span></summary>
          ${materialQuoteEvidenceTable(window.quotes, "近" + window.days + "天逐日报价")}
        </details>`).join("")}
        <p class="note">原站行情页会更新。历次采集的报价日期、价格和采集时间以本明细存档为准。</p>
      </section>
    </div>`, true);
  b("#dialogsub").replaceChildren();
  b("#dialog").className = "dialog drawer business-drawer cw-dialog";
  b("#close").focus({ preventScroll: true });
  b("#dialogactions").insertAdjacentHTML("afterbegin", '<button type="button" class="btn" id="cw-back">返回列表</button>');
  b("#cw-back").onclick = backToList;
  if (hasQuotes) b("#cw-material-export").onclick = () => downloadMaterialWarningQuotes(record);
}
function activeCostWarningRows(type, period) {
  const auditRange = period && usesCostAuditPeriod(type) ? { ...T(period), requireQuoteReview: true } : null;
  return tC(type, period, auditRange).filter(record => record.result.status === "预警")
    .map(s2).filter(record => !mt(record));
}

function filterMaterialWarningRows(rows, query = "", { market = "", includeDetails = false } = {}) {
  const normalize = value => value.normalize("NFKC").toLowerCase();
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length && !market) return rows;
  return rows.filter(record => {
    if (market && materialQuoteMarket(record) !== market) return false;
    if (!terms.length) return true;
    const fields = [materialQuoteDisplayName(record), record.model, record.quoteMarket];
    if (includeDetails) fields.push(record.quoteSpec, record.owner, record.supplier, record.category, record.categoryLevel3, record.source);
    const searchable = normalize(fields.join(" "));
    return terms.every(term => searchable.includes(term));
  });
}

const materialWarningExampleQuotes = {
  stainless: [
    { name: "430/2B卷板", quoteSpec: "430/2B", quoteMarket: "无锡不锈钢", quoteSpecification: "1.5*1219",
      quoteMill: "太钢", quoteRemark: "含税切边", today: 8020, previousPrice: 7500, referencePrice: 7650 },
    { name: "316L/2B卷板", quoteSpec: "316L/2B", quoteMarket: "佛山不锈钢", quoteSpecification: "2.0*1219",
      quoteMill: "联众", quoteRemark: "含税", today: 27100, previousPrice: 28900 }
  ]
};

function materialWarningExamples(market) {
  if (!Object.hasOwn(materialWarningExampleQuotes, market)) return [];
  const date = "2026-12-08";
  const historyLength = Math.max(...materialQuoteWindows);
  const dates = Array.from({ length: historyLength }, (_, index) => q(date, index - historyLength))
    .filter(materialQuoteIsTradingDay);
  return materialWarningExampleQuotes[market].map(({ previousPrice, referencePrice = previousPrice, ...quote }) => {
    const base = { ...quote, type: 4, quoteField: "价格", unit: "", example: true };
    const history = dates.map((day, index) => {
      const isPrevious = index === dates.length - 1;
      return { ...base, date: day, today: isPrevious ? previousPrice : referencePrice,
        quoteChange: isPrevious ? previousPrice - referencePrice : 0 };
    });
    const materialEvidence = {
      previous: history.at(-1), previousPrice, fromChange: false,
      windows: materialQuoteWindows.map(days => materialQuoteWindow(history, days, date))
    };
    const row = { ...base, date, quoteChange: quote.today - previousPrice, materialEvidence };
    return { ...row, result: Sf(4, row) };
  }).filter(row => row.result.status === "预警");
}

function materialWarningDisplayRows(records, query, market, includeDetails = false) {
  const liveRows = filterMaterialWarningRows(records, "", { market });
  const rows = liveRows.length ? liveRows : materialWarningExamples(market);
  return filterMaterialWarningRows(rows, query, { includeDetails });
}

function p2(initialType = Ip, {
  query = initialType === 4 ? (window.__PROCUREMENT_COST_WARNING__?.materialPreviewQuery ?? "") : "",
  materialPreview = initialType === 4 && Boolean(query.trim()) && query === window.__PROCUREMENT_COST_WARNING__?.materialPreviewQuery,
  market: initialMarket = window.__PROCUREMENT_COST_WARNING__.materialPreviewMarket,
  page: initialPage = 1, productFilters = {}, sorts = costWarningPreviewSorts
} = {}) {
  const period = { ...Ge("risk") };
  const drawerPeriods = new Map(warningDatePeriods);
  const selectedPeriod = () => usesCostAuditPeriod(type) ? drawerPeriods.get("cost-" + type) : period;
  const facets = window.__PROCUREMENT_RISK_FACETS__;
  const initialCategory = productFilters.category ?? facets.chainName(costWarningChain) ?? "";
  const initialBuyer = productFilters.buyer ?? "";
  const tableSorts = { ...sorts };
  let type = initialType;
  let page = initialPage;
  let materialMarket = materialQuoteMarkets.some(({ key }) => key === initialMarket)
    ? initialMarket : materialQuoteMarkets[0].key;
  let pageRows = [];

  const dropdown = (name, label, options, selected) => `<label class="unified-input-group">
    <span class="unified-field-name">${label}</span>
    <select id="cw-${name}" aria-label="${label}">
      <option value="">全部</option>
      ${options.map(value => `<option value="${h(value)}"${value === selected ? " selected" : ""}>${h(value)}</option>`).join("")}
    </select>
  </label>`;

  V("成本管控预警 · 全部", `<div class="pm-metric-detail" id="cw-list">
    <div class="cw-toolbar ui-business-filters" data-keep-filter-order>
      <div class="cw-material-market-tabs" role="group" aria-label="行情分类"${type === 4 ? "" : " hidden"}></div>
      <input id="cw-query" type="search" value="${h(query)}" placeholder="采购人员 / 产品 / 供应商" aria-label="采购人员 / 产品 / 供应商">
      <div class="cw-product-filters" role="group" aria-label="产品预警筛选"${type === 4 ? " hidden" : ""}>
        ${dropdown("category", "类目", ce.chains, initialCategory)}
        ${dropdown("season", "季品", costLedgerSeasons, productFilters.season)}
        ${dropdown("buyer", "责任采购", initialBuyer ? [initialBuyer] : [], initialBuyer)}
      </div>
      <div class="pb-warning-date-period" role="group" hidden></div>
    </div>
    <div id="cw-table"></div>
    <div id="cw-pages"></div>
  </div>`, true);
  b("#dialog").classList.add("cw-dialog");
  const drawer = b("#cw-list");
  const search = drawer.querySelector("#cw-query");
  const marketTabs = drawer.querySelector(".cw-material-market-tabs");
  mountMaterialQuoteMarketTabs(marketTabs, materialMarket, next => {
    materialMarket = next;
    page = 1;
    paint();
  });
  const filterGroup = drawer.querySelector(".cw-product-filters");
  const categorySelect = filterGroup.querySelector("#cw-category");
  const seasonSelect = filterGroup.querySelector("#cw-season");
  const buyerSelect = filterGroup.querySelector("#cw-buyer");
  const table = drawer.querySelector("#cw-table");
  const pager = drawer.querySelector("#cw-pages");
  const buyerName = record => String(record.owner ?? "").trim();
  const filterValues = () => ({ category: categorySelect.value, season: seasonSelect.value, buyer: buyerSelect.value });

  function updateBuyers(records, selected) {
    const buyers = [...new Set([selected, ...records.map(buyerName)].filter(Boolean))]
      .sort((first, second) => first.localeCompare(second, "zh-CN"));
    if (buyerSelect.length === buyers.length + 1 &&
      buyers.every((buyer, index) => buyerSelect.options[index + 1].value === buyer)) return;
    buyerSelect.replaceChildren(new Option("全部", ""), ...buyers.map(buyer => new Option(buyer, buyer)));
    buyerSelect.value = selected;
  }

  function paint() {
    const keyword = search.value.trim();
    const { category, season, buyer } = filterValues();
    const records = activeCostWarningRows(type, selectedPeriod());
    if (type !== 4) updateBuyers(records, buyer);
    const rows = type === 4 ? materialWarningDisplayRows(records, keyword, materialMarket, !materialPreview) : records.filter(record => {
      if (category && !facets.matches(record.chainName || record.chain, category)) return false;
      if (buyer && buyerName(record) !== buyer) return false;
      if (season) {
        const value = season === "两季品" ? quoteManagementFeeScope(record) : costLedgerSeason(record);
        if (value !== season) return false;
      }
      const matchText = [record.owner, record.name, record.model, record.supplier, record.category,
        record.categoryLevel3, record.quoteSpec, record.quoteMarket, record.source].join(" ");
      return !keyword || matchText.includes(keyword);
    });
    const sort = tableSorts[type];
    const ordered = sort ? _r(rows, sort, costWarningSortValue) : rows;
    const pageSize = E("cw-pages", type === 4 || costWarningSourceType(type) === 0 ? 10 : 20);
    page = Math.min(Math.max(1, page), Math.max(1, Math.ceil(ordered.length / pageSize)));
    pageRows = ordered.slice((page - 1) * pageSize, page * pageSize);
    const emptyMessage = type === 1 && !Object.keys(procurementFeeTargets).length ? quoteRateSetupMessage
      : type === 4 ? (keyword ? "暂无符合搜索条件的物料预警。" : "当前范围暂无已确认的大额波动")
      : keyword || category || season || buyer ? "暂无符合筛选条件的预警" : "当前范围暂无此类预警";
    renderCostWarningTable(table, pageRows, { type, emptyMessage, sort });
    if (type === 4) {
      const source = materialQuoteSourceText(materialMarket, rows.some(record => record.example));
      b("#dialogsub").innerHTML = '<span class="cw-material-source">' + source + '</span>';
    }
    pager.innerHTML = tt(ordered.length, page, pageSize, { sizeKey: "cw-pages" });
    vr(pager, next => { page = next; paint(); }, "cw-pages");
  }

  function renderType() {
    drawer.dataset.metricDetailTab = String(type);
    const byAudit = usesCostAuditPeriod(type);
    mountWarningDatePeriod(drawer.querySelector(".pb-warning-date-period"), byAudit ? "cost-" + type : "", drawerPeriods,
      () => { page = 1; renderType(); });
    filterGroup.hidden = type === 4;
    marketTabs.hidden = type !== 4;
    const label = type === 4 ? (materialPreview ? "搜索品名 / 地区或市场" : "搜索品名 / 材质 / 地区或市场")
      : "采购人员 / 产品 / 供应商";
    search.placeholder = label;
    search.setAttribute("aria-label", label);
    if (type !== 4) {
      b("#dialogsub").textContent = [
        byAudit ? "审核日期 " + Ne(selectedPeriod()) : Ne(period),
        "截至 " + (byAudit ? T(selectedPeriod()).cutoff : eC(period).cutoff), categorySelect.value,
        (type === 0 || type === 3) && hasImportedCostQuotes() ? costQuoteSource : Io === "demo" ? "模拟数据，仅供演示" : "手工导入台账"
      ].filter(Boolean).join(" · ");
    }
    paint();
    table.querySelector(".cw-cost-warning-scroll").scrollLeft = 0;
    b("#dialogbody").scrollTop = 0;
    hd();
  }

  drawer.metricTabs = Hi.map((label, index) => ({ key: String(index), label }));
  drawer.selectMetricTab = (key, focus) => {
    const next = Number(key);
    if (!Hi[next]) return;
    if (type !== next) {
      type = next;
      page = 1;
      Ip = type;
      renderType();
      window.__PROCUREMENT_COST_WARNING__.syncPreviewType?.(type);
    }
    const tab = it.querySelector(`[data-drawer-tab="${key}"]`);
    tab?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    if (focus) tab?.focus({ preventScroll: true });
  };
  search.addEventListener("input", () => { page = 1; paint(); });
  filterGroup.addEventListener("change", () => { page = 1; renderType(); });
  table.addEventListener("pb:fee-targets-updated", () => { if (type === 1) paint(); });
  table.addEventListener("click", event => {
    const heading = event.target.closest("[data-cw-warning-sort]");
    if (heading && tableSorts[type]) {
      tableSorts[type] = nextCostWarningSort(tableSorts[type], heading.dataset.cwWarningSort);
      page = 1;
      paint();
      return;
    }
    const id = event.target.closest("[data-cw-detail]")?.dataset.cwDetail;
    if (!id) return;
    const row = pageRows.find(record => Dp(type, record) === id);
    if (row?.type === 4) {
      openMaterialWarningEvidence(row, () => p2(4, { query: search.value.trim(), materialPreview, market: materialMarket, page, sorts: tableSorts }));
    } else if (row) {
      pC(row);
    }
  });

  renderType();
  queueMicrotask(() => {
    if (drawer.isConnected && !b("#overlay").hidden) {
      window.__PROCUREMENT_COST_WARNING__.attachTabRules?.(it);
      drawer.selectMetricTab(String(type), false);
    }
  });
}
l(p2,"cwOpen");
function pC(e){if(e.type===4)return openMaterialWarningEvidence(e);const t=e.type===1?Sf(e.type,e):e.result,a=rd[e.type].filter(n=>!["image","name","model"].includes(n.key)&&!n.computed
  && (e.type!==0||!n.key.includes("Rate")&&!costQuoteRefurbishmentKeys.has(n.key)) && (e.type!==1||!costQuotePriceKeys.has(n.key))
  && (n.key === "quoteStage" || !optionalFeeStatisticKeys.has(n.key))),r=[["核对报价翻新导入表中当前报价阶段的渠道报价与工厂报价。","复核命中项的报价差额和调整方案。","更新报价记录后重新核对目标达成情况。"],["核对当前报价的实际费率与对应的目标费率。","复核超目标费率的计算依据及报价明细。","更新报价审批记录后复核费率。"],["核对约定台数、提货及已摊销金额。","通知供应商停止继续分摊，确认后续采购单价。","核对结算；对超摊部分办理冲回。"],["核对命中的预警条件及对应报价记录。","费率高于均值时，复核产品的三级类目和同类报价。","联检确认费用超预估时，核对两项单台费用及差额。"],["核对物料规格、价格单位与取价日期。","采购评估备货节奏、替代料及锁价方案。","更新同口径价格记录并复查波动。"]][e.type];V(e.name+" · 成本预警详情",`<div class="cw-detail-top">${Cf(e)}${dC(t,!0)}</div><div class="cw-rulebox"><b>判定依据</b>${(e.type===0||e.type===3)?`<p>数据来源：${h(e.source||costQuoteSource)}</p>`:""}<p>${h(Z7[e.type])}</p>${e.type===2&&t.d.excess?`<p class="red">已超摊 ${Lo(t.d.excess,"元")}，需核对结算。</p>`:""}</div><div class="cw-detail-fields">${a.map(n => {
    if (n.configuredTarget) {
      const target = t.rateTargets[n.key];
      return `<div><small>${n.label}</small><b>${Number.isFinite(target) ? quoteRateText(target) : "未配置"}</b></div>`;
    }
    let value = e[n.key] ?? "—";
    if (e.type === 0 && costQuotePriceKeys.has(n.key)) value = Lo(value, "元");
    if (n.key === "quoteStage") value = e.quoteStage?.trim() || "–";
    if (n.key === "categoryLevel3") value = refurbishmentQuoteCategory(e) || "–";
    if (n.key === "categoryLevel3") value = refurbishmentQuoteCategory(e) || "–";
    if (costWarningSourceType(e.type) === 0 && n.key === "productType") value = quoteWarningProductType(e) || "–";
    const unit = n.type === "percent" ? "%" : "";
    const content = n.key === "productType" && quoteProductTypes.has(value) ? projectTypeBadge(value) : h(String(value));
    return `<div><small>${n.label}</small><b>${content}${unit}</b></div>`;
  }).join("")}${Object.entries(t.d).map(([n,i])=>`<div><small>${{channelCostDelta:"实际渠道报价－目标渠道报价（元）",costDelta:factoryPriceFields.actual+"－"+factoryPriceFields.target+"（元）",remainingUnits:"剩余摊销台数",remainingAmount:"剩余摊销金额（元）",excess:"超摊金额（元）",actualRefurbRate:"实际翻新费率（%）",refurbCategoryAverage:"平均实际翻新费率（%）",change:"涨跌金额",changeRate:"当日涨跌幅度（%）",windows:"历史均价较当日偏差"}[n]}</small><b>${Lo(i)}</b></div>`).join("")}</div><div class="cw-plan"><b>处理建议</b>${r.map((n,i)=>`<p>${i+1}. ${n}</p>`).join("")}</div>`,!1,e.date+" · "+Hi[e.type]+(e.demo?" · 模拟数据，仅供演示":"")),b("#dialog").classList.add("cw-dialog"),b("#dialogactions").insertAdjacentHTML("afterbegin",'<button class="btn" id="cw-back">返回列表</button>'),b("#cw-back").onclick=()=>p2(e.type)}l(pC,"cwDetail");
let costWarningChain = "all";
window.__PROCUREMENT_COST_WARNING__ = {
  usesCostAuditPeriod,
  costQuoteComparisons,
  costQuoteSource,
  refurbishmentWarningStages,
  quoteRateLabels: quoteRateMetrics.map(({ label }) => label),
  labels: Hi,
  sourceName() {
    const otherSources = Io === "demo" ? "看板内置台账" : "本地导入台账";
    return hasImportedCostQuotes() ? costQuoteSource + "、" + otherSources : otherSources;
  },
  rateTargetsConfigured: () => Object.keys(procurementFeeTargets).length > 0,
  selectChain(chain) {
    costWarningChain = chain;
  },
  selectType(type) {
    if (Hi[type]) Ip = type;
  },
  renderTablePreview: renderCostWarningTablePreview,
  warningIdentity: Dp,
  materialPreviewQuery: "",
  materialPreviewMarket: materialQuoteMarkets[0].key,
  mountMaterialQuoteMarketTabs,
  getPreview(type, period, query = "", materialMarket = "", showExamples = false) {
    const keyword = type === 4 ? query.trim() : "";
    const records = activeCostWarningRows(type, period);
    const rows = type !== 4 ? records : showExamples
      ? materialWarningDisplayRows(records, keyword, materialMarket)
      : filterMaterialWarningRows(records, keyword, { market: materialMarket });
    const items = rows.map(record => ({ chain: record.chainName || record.chain, tableRecord: record }));
    return { total: rows.length, items, table: true, version: costWarningRevision, query: keyword,
      materialMarket: type === 4 ? materialMarket : "", examples: rows.some(record => record.example) };
  }
};
function c2(e,returnToWarnings=!0,title=(e===0||e===3&&returnToWarnings)?costQuoteSource:Hi[e]){
  const inputType = e === 3 && returnToWarnings ? 0 : e;
  const feeTemplate = returnToWarnings ? undefined : costFeeImportTemplates[inputType];
  const read = feeTemplate ? file => readCostFeeImport(file, feeTemplate)
    : inputType === 4 ? file => d2(file, { preserveQuoteTime: true }) : d2;
  const instruction = feeTemplate
    ? inputType === 3
      ? '<p class="note">请在模板的示例行下方填写数据。审核时间可填日期或日期时间，未填写的记录仅在「全部」中显示。</p>'
      : '<p class="note">请在模板的示例行下方填写数据，系统按导入日期记录。</p>'
    : inputType===4
  ? '<p class="note">导入有权使用的长江有色历史报价。每行填写一条同品名、材质、地区/市场、单位和含税口径的日均价。<br>采集时间填完整日期及时间，未注明时区时按北京时间处理。</p>'
  : e === 1 ? '<p class="note">填写各项实际费率。目标费率取系统管理的费率目标配置。</p>'
  : inputType === 0 ? '<p class="note">报价成本按报价阶段比较。翻新费率预警请填写三级类目及实际翻新费率。填写三级类目名称或完整路径。</p>'
  : inputType === 3 ? '<p class="note">请填写三级类目及翻新费基础数据。平均实际翻新费率由系统按同类有效报价自动计算。</p>' : "";
V(title+" · 导入数据",'<div class="cw-import-help"><button class="btn" id="cw-import-template">下载当前模板</button>'+instruction+'</div><label>选择数据文件<input id="cw-file" type="file" accept=".xlsx,.csv"></label>'),b("#dialog").classList.add("cw-dialog"),b("#dialogactions").insertAdjacentHTML("afterbegin",'<button class="btn primary" id="cw-confirm" disabled>确认导入</button>'),b("#cw-import-template").onclick=()=>feeTemplate ? downloadCostFeeTemplate(feeTemplate) : sC(inputType),og({dialog:b("#dialog"),input:b("#cw-file"),button:b("#cw-confirm"),read,parse:l(t=>SH(inputType,t),"parse"),commit:l((t,a)=>{if(!o2(inputType,t.valid,a.name,!0))throw Error("保存失败，请重试")},"commit"),done:l(()=>{Ke(),_e();if(returnToWarnings)p2(e)},"done")})}l(c2,"cwImport");const jH=Mr;Mr=l(function(e){return e===1?p2():jH(e)},"pbOpenRiskList");const AH=Ga;Ga=l(function(e){return e?.kind==="imported-cost"?pC({...e,type:e.costType,result:e.result??Sf(e.costType,e)}):AH(e)},"pbDetails");const MH=ca;ca=l(function(){const e=document.createElement("div");e.innerHTML=MH();const t=e.querySelectorAll(".riskcard")[1];if(t){const a=aC().filter(r=>r.costType===Ip&&!mt(r));t.innerHTML=`<div class="rhead"><h3><i class="riskbadge"></i>成本管控预警${Io==="demo"?"":" <small>导入</small>"}</h3>${ve("全部 "+a.length+" ›","risk-list",1)}</div><div class="sw-rank-filter"><select data-cw-rank aria-label="成本预警类型">${Hi.map((r,n)=>`<option value="${n}" ${n===Ip?"selected":""}>${r}</option>`).join("")}</select></div>${a.slice(0,6).map((r,n)=>`<button class="sw-rank-row" data-pb-action="detail" data-key="${h(gt(r))}"><span class="rank top">${n+1}</span><span class="pb-rank-product">${r.costType===4?"":oC(r)}<span class="sw-rank-name">${h(r.name)}${r.result.alerts.length>1?`<small class="cw-more-alerts">另 ${r.result.alerts.length-1} 项异常</small>`:""}</span></span><span class="sw-rank-value cw-rank-value" title="${h(r.issue)}">${h(r.metric)}</span></button>`).join("")||'<div class="cw-empty">暂无导入预警<br><button class="link" data-cw-import>导入成本数据</button></div>'}`}return e.innerHTML},"pbRenderRisk"),gr.risk=ca,document.addEventListener("change",e=>{e.target.hasAttribute("data-cw-rank")&&(Ip=+e.target.value,Ke())}),document.addEventListener("click",e=>{e.target.closest("[data-cw-import]")&&c2(Ip)});const qH=V;V=l(function(...e){return b("#dialog").classList.remove("cw-dialog"),qH(...e)},"openModal");let jf="四季品";for(const[e,t]of rr)Ci["pb-"+e]=t;function u2(){const e=new Map(Co().map(t=>[t.id,t]));return ex().filter(t=>e.has(t.id)).map(t=>({...e.get(t.id),...t,kind:"project",riskLevel:t.level,level:"高危",owner:e.get(t.id).owner,issue:t.cause,metric:t.value}))}l(u2,"pdrRows");function cC(){return Xt("risk",()=>({procurement:!0,period:{...Ge("risk")},season:jf,ids:u2().filter(e=>!mt(e)).map(e=>e.id)}))}l(cC,"pdrContext");function m2(){return Kl().map(e=>{const t=js(e.chain,e.id);return{...e,key:"LOSS-"+Ce()+"-"+e.id,kind:"loss-warning",riskLevel:e.level,level:"高危",tier:t.tier,owner:t.owner,metric:e.value,issue:e.desc,source:"总看板亏损产品统一台账",date:Lt()}}).filter($t)}l(m2,"plRows");function uC(){return Xt("risk",()=>({period:{...Ge("risk")},ids:m2().filter(e=>!mt(e)).map(e=>e.id)}))}l(uC,"plContext");function mC(e,t,a=!1){const r=e===5,n=a?r?"项目延期预警":"亏损产品预警":Gc[e],i=a?jf:ir[5];return`<div class="rhead"><h3><i class="riskbadge"></i>${n}</h3><button class="link" ${a?`data-pr-open="${e}"`:`data-risk="${e}"`}>全部 ${t.length} ›</button></div>${r?`<div class="qr-card-filter"><label class="sr-filter-label">产品属性 <select ${a?"data-pdr-season":'data-risk-season="5"'} aria-label="延期项目产品属性">${Sp(5,i,!a)}</select></label></div>`:""}<div class="riskfoot" style="margin:0 0 3px"><span>风险对象</span><span>${r?"延迟天数":"月度亏损金额"}</span></div>${t.slice(0,6).map((s,o)=>`<button class="riskline" ${a?`data-pr-detail="${e},${s.id}"`:`data-riskitem="${e},${s.id}"`}><span class="rank ${o<3?"top":""}">${String(o+1).padStart(2,"0")}</span>${ge(s.name)}<span class="rname" title="${h(s.name)}">${h(s.name)}</span><span class="rvalue">${s.value}</span></button>`).join("")||'<div class="empty">当前范围暂无风险项目</div>'}`}l(mC,"prSharedCard");const RH=we;we=l(function(){RH(),D("risk",()=>{for(const e of[2,5]){const t=He("#riskrail .riskcard")[e];t.classList.add("pr-shared-card"),t.innerHTML=mC(e,et(e))}})},"renderRisks"),H0.push("亏损产品预警");const TH=Ta;Ta=l(function(e=!1){const t=TH(e);return t[2]=u2().filter(a=>e||!mt(a)),t[7]=m2().filter(a=>e||!mt(a)),[...t[2],...t[7]].forEach(gt),t},"pbRiskLists");const zH=ca;ca=l(function(){const e=document.createElement("div");e.innerHTML=zH();const t=e.querySelectorAll(".riskcard");for(const[a,r]of[[2,5],[7,2]]){const n=t[a];if(!n)continue;const i=(r===5?u2().filter(s=>s.attribute===jf):m2()).filter(s=>!mt(s));n.classList.add("pr-shared-card"),n.innerHTML=mC(r,i,!0)}return e.innerHTML},"pbRenderRisk"),gr.risk=ca;function g2(e){if(ht="risk",e===5)return gk(cC());const t=uC();return ea.lossPage=1,lf(t,()=>X0(2,t))}l(g2,"prOpen");function PH(e,t){ht="risk";const a=e===5?cC():uC();return a.ids.includes(+t)?e===5?tx(+t,a):lf(a,()=>pt(2,+t)):K("当前范围没有该风险记录")}l(PH,"prDetail");const EH=Mr;Mr=l(function(e){return e===2?g2(5):e===7?g2(2):EH(e)},"pbOpenRiskList");const DH=Ga;Ga=l(function(e){return e?.kind==="project"?tx(e.id,{period:{...Ge(ht)},ids:[e.id]}):e?.kind==="loss-warning"?lf({period:{...Ge(ht)}},()=>pt(2,e.id)):DH(e)},"pbDetails"),document.addEventListener("change",e=>{e.target.hasAttribute("data-pdr-season")&&(jf=e.target.value,Ke())}),document.addEventListener("click",e=>{const t=e.target.closest("[data-pr-open],[data-pr-detail]");if(t)if(t.hasAttribute("data-pr-open"))g2(+t.dataset.prOpen);else{const[a,r]=t.dataset.prDetail.split(",").map(Number);PH(a,r)}});const f2=["交付不达标预警","翻新延期预警"];let Hu=0;function IH(e,t){const a=t>0?e/t*100:null;return{rate:a,hit:a!==null&&a<97,gap:a===null?null:Math.max(0,97-a)}}l(IH,"odDeliveryDecision");function LH(e,t,a){const r=e==="首次"?60:45,n=Math.max(0,Math.round((Date.parse(a)-Date.parse(t))/864e5));return{limit:r,elapsed:n,delay:Math.max(0,n-r),hit:n>r}}l(LH,"odRefurbDecision");function kx(e=!1){const t=ku(),a=new Map,r=Lt(),n=[];for(const i of t.filter(s=>s.type==="新机")){const s=[i.supplierKey,i.model,i.owner].join("|");a.has(s)||a.set(s,{...i,key:"DELIVERY-"+Ce()+"-"+s,kind:"delivery-warning",warningType:0,orders:[],total:0,onTime:0,planOwner:["沈舟","王洋","李晴","赵宁"][i.chain]});const o=a.get(s),d=+i.key.split("-").at(-1)+ +i.due.slice(5,7),p=i.actual!=="—"&&i.actual<=i.due?i.qty:Math.floor(i.qty*[.94,.965,.91,.975,.88,.95][d%6]);o.orders.push({...i,onTimeQty:p}),o.total+=i.qty,o.onTime+=p}for(const i of a.values()){const s=IH(i.onTime,i.total);Object.assign(i,s,{metric:$(s.rate,1)+"%",issue:`交付及时率 ${$(s.rate,1)}%，低于97%目标 ${$(s.gap,1)}%；按时交付 ${$(i.onTime)} / 应交付 ${$(i.total)} 件。`,level:"高危",date:r,due:q(r,7),source:"采购订单及分批到货记录 · 按应交付件数加权（测试数据）"}),(e||s.hit)&&n.push(i)}for(const i of t.filter(s=>s.type==="翻新机")){const s=+i.key.split("-").at(-1),o=Math.floor(s/12)%2?"后续":"首次",d=o==="首次"?60:45,p=q(i.due,-d),c=i.actual==="—"?r:i.actual,m=LH(o,p,c);!e&&!m.hit||n.push({...i,...m,key:"REFURB-"+i.key,orderKey:i.key,kind:"refurb-warning",warningType:1,refurbType:o,start:p,end:c,planOwner:["沈舟","王洋","李晴","赵宁"][i.chain],delayedQty:m.hit?i.qty:0,metric:"超期 "+m.delay+" 天",issue:`${o}翻新用时 ${m.elapsed} 天，标准 ${d} 天，超期 ${m.delay} 天；延期翻新 ${$(m.hit?i.qty:0)} 件。`,level:"高危",date:r,orders:[i],source:"采购翻新订单台账 · 翻新起始日期为测试数据"})}return n.sort((i,s)=>i.warningType-s.warningType||(i.warningType===0?i.rate-s.rate:s.delay-i.delay))}l(kx,"odRows");function gC(){return f2.map((e,t)=>`<option value="${t}" ${t===Hu?"selected":""}>${e}</option>`).join("")}l(gC,"odOptions");function OH(e){return e===0?["序号","供应商名称","产品名称","采购责任人","计划责任人","交付及时率","预警原因","操作"]:["序号","供应商名称","产品名称","采购责任人","计划责任人","翻新类型","延期翻新数量","延期天数","操作"]}l(OH,"odTableHeads");function NH(e,t,a=!1){const r=[t+1,h(e.supplier),a?e.name+" / "+e.model:Qn(e),h(e.owner),h(e.planOwner)];return e.warningType===0?[...r,a?$(e.rate,1)+"%":`<strong class="red">${$(e.rate,1)}%</strong>`,a?"低于目标 "+$(e.gap,1)+"%":`<span class="red">低于目标 ${$(e.gap,1)}%</span><small>目标 97%</small>`,a?"":ve("查看详情","detail",e.key)]:[...r,e.refurbType,$(e.delayedQty)+" 件",a?e.delay+" 天":`<strong class="red">${e.delay} 天</strong><small>用时 ${e.elapsed} / 标准 ${e.limit} 天</small>`,a?"":ve("查看详情","detail",e.key)]}l(NH,"odCells");function fC(){ht="risk";const e={...Ge("risk")},t=Xt("risk",()=>kx().filter(i=>!mt(i)));t.forEach(i=>Xt("risk",()=>gt(i)));const a=Xo();let r=1;Vr("订单交付预警 · 全部",`<div class="br-list-tools"><label>预警类型 <select id="od-type">${gC()}</select></label><span class="note">测试数据 · ${Ne(e)} · 截至 ${T(e).cutoff}</span></div><div id="od-table"></div><div id="od-pages"></div><details class="od-rules"><summary>指标口径</summary><p>交付及时率＝按时交付件数 ÷ 本期应交付件数，低于97%预警；按分批到货记录累计按时交付件数，已到期未交付计入分母。翻新用时＝完成日期（未完成取统计截止日期）− 翻新起始日期；首次超过60天、后续超过45天预警。延期天数为超过对应标准的天数；达到边界不预警。</p></details>`),b("#dialog").classList.add("od-dialog");function n(){const i=t.filter(o=>o.warningType===Hu&&oi(o,a)),s=Math.max(1,Math.ceil(i.length/E("od-pages",20)));r=Math.max(1,Math.min(r,s)),b("#od-table").innerHTML=i.length?le(OH(Hu),i.slice((r-1)*E("od-pages",20),r*E("od-pages",20)).map((o,d)=>NH(o,(r-1)*E("od-pages",20)+d))):'<div class="empty">当前周期及范围暂无此类预警</div>',b("#od-table").querySelectorAll("table").forEach(Kr),wt(b("#od-pages"),i.length,r,o=>{r=o,n()}),b("#od-table").onclick=o=>{const d=o.target.closest('[data-pb-action="detail"]');d&&(o.stopPropagation(),hC(i.find(p=>p.key===d.dataset.key),e))}}l(n,"fill"),Jp(b("#od-type").closest(".br-list-tools"),a,()=>{r=1,n()}),b("#od-type").onchange=i=>{Hu=+i.target.value,r=1,n(),Ke()},n()}l(fC,"odOpen");function hC(e,t={...Ge(ht)}){if(!e)return;ht="risk";const a=e.warningType===1,r=a?[["翻新类型",e.refurbType],["延期翻新数量",$(e.delayedQty)+" 件"],["延期天数",e.delay+" 天"],["实际 / 标准用时",e.elapsed+" / "+e.limit+" 天"]]:[["交付及时率",$(e.rate,1)+"%"],["目标及时率","97%"],["低于目标",$(e.gap,1)+"%"],["按时 / 应交付",$(e.onTime)+" / "+$(e.total)+" 件"]];V(e.name+" · "+f2[e.warningType]+"详情",`<div class="od-hero">${ge(e.name)}<div><h3>${h(e.name)}</h3><small>${h(e.model)} · ${h(e.supplier)}</small></div><span class="tag red">${f2[e.warningType]}</span></div><div class="od-metrics">${r.map(([n,i])=>`<div><small>${n}</small><strong>${i}</strong></div>`).join("")}</div><div class="od-owners"><span>采购责任人：<b>${h(e.owner)}</b></span><span>计划责任人：<b>${h(e.planOwner)}</b></span>${a?`<span>翻新起始日期：${e.start}</span><span>${e.actual==="—"?"统计截止":"完成日期"}：${e.end}</span>`:""}</div><div class="od-summary"><b>预警原因</b><p>${h(e.issue)}</p><b>处理重点</b><p>${a?"采购确认返工物料及产能，计划负责人锁定剩余翻新数量和完成日期。":"采购核对未交付批次，计划负责人协调排产与到货日期，优先补齐逾期缺口。"}</p></div><h3>关联订单</h3>${le(["订单编号","产品名称","应交付数量",...a?[]:["按时交付数量"],"计划交付日期","最终交付日期"],e.orders.map(n=>[n.key,Qn(n),$(n.qty)+" 件",...a?[]:[$(n.onTimeQty)+" 件"],n.due,n.actual==="—"?"未完成":n.actual]))}`,!1,Ne(t)+" · 截至 "+T(t).cutoff+" · 测试数据"),b("#dialog").classList.add("od-dialog"),b("#dialogbody").querySelectorAll("table").forEach(Kr),b("#dialogactions").insertAdjacentHTML("afterbegin",'<button class="btn small" id="od-back">返回榜单</button>'+ve(Xe(e)?"跟进任务":"下发任务","dispatch",e.key,"btn primary")),b("#od-back").onclick=fC,Xt("risk",()=>gt(e))}l(hC,"odDetail");const FH=Ta;Ta=l(function(e=!1){const t=FH(e);return t[3]=kx().filter(a=>e||!mt(a)),t[3].forEach(gt),t},"pbRiskLists");const UH=Mr;Mr=l(function(e){return e===3?fC():UH(e)},"pbOpenRiskList");const HH=Ga;Ga=l(function(e){return e&&["delivery-warning","refurb-warning"].includes(e.kind)?hC(e):HH(e)},"pbDetails");const VH=ca;ca=l(function(){const e=document.createElement("div");e.innerHTML=VH();const t=e.querySelectorAll(".riskcard")[3],a=kx().filter(r=>r.warningType===Hu&&!mt(r));return t&&(t.innerHTML=`<div class="rhead"><h3><i class="riskbadge"></i>订单交付预警</h3>${ve("全部 "+a.length+" ›","risk-list",3)}</div><div class="sw-rank-filter"><select data-od-rank aria-label="订单交付预警类型">${gC()}</select></div>${a.slice(0,6).map((r,n)=>`<button class="sw-rank-row" data-pb-action="detail" data-key="${h(gt(r))}"><span class="rank ${n<3?"top":""}">${String(n+1).padStart(2,"0")}</span><span class="pb-rank-product">${ge(r.name)}<span class="sw-rank-name">${h(r.name)}<small>${r.warningType===0?"低于97%目标 "+$(r.gap,1)+"%":r.refurbType+" · 延期 "+$(r.delayedQty)+" 件"}</small></span></span><span class="sw-rank-value">${r.metric}</span></button>`).join("")||'<div class="empty">当前范围暂无预警</div>'}`),e.innerHTML},"pbRenderRisk"),gr.risk=ca,document.addEventListener("change",e=>{e.target.hasAttribute("data-od-rank")&&(Hu=+e.target.value,Ke())});const BH=V;V=l(function(...e){return b("#dialog").classList.remove("od-dialog"),BH(...e)},"openModal");function nd(e,t){const a=B["pb-risk"];B["pb-risk"]={...e.period};try{return D("pb-risk",t)}finally{a?B["pb-risk"]=a:delete B["pb-risk"]}}l(nd,"procurementWithRiskPeriod");const XH=["项目延期预警（自选品）","选品数预警"],x2=[0,2,3,4,5];let Lp=0;function y2(e=!1){const t=T(),a=[];for(const n of Co().filter(i=>/选品/.test(i.type))){if(!n.plan||n.plan<t.start||n.plan>t.cutoff)continue;const i=n.actual&&n.actual!=="—"&&n.actual<=t.cutoff?n.actual:null,s=n.cancelDate&&n.cancelDate<=t.cutoff?n.cancelDate:null,o=s||i||t.cutoff,d=Math.max(0,Math.round((Date.parse(o)-Date.parse(n.plan))/864e5));!e&&d<=0||a.push({...n,key:"SELF-PROJECT-"+Ce()+"-"+n.id,kind:"self-project-warning",warningType:0,confirmed:n.confirmedDate||q(n.plan,-45),initiated:n.initiatedDate||q(n.plan,-35),cancel:s,delay:d,metric:d+" 天",level:d>10?"高危":"中风险",date:t.cutoff,due:q(t.cutoff,7),issue:n.cause||n.stage||"上线节点延期",source:"选品项目台账 · 测试数据（确品、立项时间为演示节点）"})}const r=O0();for(let n=0;n<4;n++){if(O.chain!=="all"&&n!==+O.chain)continue;const i=Ve.filter((o,d)=>d%4===n),s=x2.map(o=>xe(selectionAllocatedChainTarget(o,n),[1,1,1]));i.forEach((o,d)=>{const p=r.filter(g=>g.owner===o),c={chain:n,owner:o,tier:p[0]?.tier??0};if(!$t(c))return;const m=x2.map((g,f)=>{const x=s[f][d],y=Li(g,p).length;return{stage:g,target:x,actual:y,deviation:y-x}}),u=m.filter(g=>g.deviation<0);!e&&!u.length||a.push({...c,key:"SELF-COUNT-"+Ce()+"-"+o,kind:"self-count-warning",warningType:1,name:o+" · 选品数量",counts:m,metric:u.length+" 项未达标",level:u.some(g=>g.actual<g.target*.6)?"高危":"中风险",date:t.cutoff,due:t.end,issue:u.map(g=>Ra[g.stage]+"缺 "+-g.deviation+" 项").join("；")||"各环节已达标",source:"选品台账 / 周期目标 · 测试数据"})})}return a.sort((n,i)=>n.warningType-i.warningType||(n.warningType===0?i.delay-n.delay:i.counts.filter(s=>s.deviation<0).length-n.counts.filter(s=>s.deviation<0).length))}l(y2,"pswRows");function $C(){return XH.map((e,t)=>`<option value="${t}" ${t===Lp?"selected":""}>${e}</option>`).join("")}l($C,"pswOptions");function ZH(e){return e===0?["采购人员","产品链群","产品名称 / 型号","确品时间","立项时间","计划上线日期","延期时长","取消时间","卡点","操作"]:["采购人员",...x2.map(t=>Ra[t]+"数量"),"操作"]}l(ZH,"pswHeads");function SC(e){return(e.deviation>0?"+":"")+e.deviation}l(SC,"pswDeviation");function eV(e){return e.warningType===0?[h(e.owner),h(U[e.chain]),Qn(e),e.confirmed,e.initiated,e.plan,`<strong class="red">${e.delay} 天</strong>`,e.cancel||"未取消",h(e.stage||e.issue),ve("查看详情","detail",e.key)]:[h(e.owner),...e.counts.map(t=>`<div class="psw-count"><span>目标 <b>${t.target}</b></span><span>实际 <b>${t.actual}</b></span><span class="${t.deviation<0?"red":"green"}">偏差 <b>${SC(t)}</b></span></div>`),ve("查看详情","detail",e.key)]}l(eV,"pswCells");function CC(e={period:{...Ge("risk")}}){ht="risk";const t=nd(e,()=>y2().filter(i=>!mt(i))),a=Xo();let r=1;V("自选品预警 · 全部",`<div class="br-list-tools"><label>预警类型 <select id="psw-type">${$C()}</select></label><span class="note">${Ne(e.period)} · 截至 ${T(e.period).cutoff} · 测试数据</span></div><div id="psw-table"></div><div id="psw-pages"></div><details class="psw-rules"><summary>指标口径</summary><p>项目延期：计划上线日期在所选周期内，实际完成（未完成取统计截止日，已取消取取消日）晚于计划上线日期。确品、立项日期采用演示节点。</p><p>选品数：按各节点完成日期统计所选周期实际数量；周期目标按品类、采购人员分配。偏差＝实际−目标，负数表示未达标。五个节点分别统计，同一产品可进入多个节点。</p></details>`,!1,"采购部高危预警"),b("#dialog").classList.add("psw-dialog");function n(){const i=t.filter(o=>o.warningType===Lp&&(Array.isArray(o.counts)||oi(o,a))),s=Math.max(1,Math.ceil(i.length/E("psw-pages",20)));r=Math.min(r,s),nd(e,()=>i.forEach(gt)),b("#psw-table").innerHTML=i.length?le(ZH(Lp),i.slice((r-1)*E("psw-pages",20),r*E("psw-pages",20)).map(eV)):'<div class="empty">当前周期及范围暂无此类预警</div>',b("#psw-table").className=Lp===0?"psw-project-table":"psw-count-table",b("#psw-table").querySelectorAll("table").forEach(Kr),wt(b("#psw-pages"),i.length,r,o=>{r=o,n()}),b("#psw-table").onclick=o=>{const d=o.target.closest('[data-pb-action="detail"]');d&&(o.stopPropagation(),jC(i.find(p=>p.key===d.dataset.key),e))}}l(n,"fill"),Jp(b("#psw-type").closest(".br-list-tools"),a,()=>{r=1,n()}),b("#psw-type").onchange=i=>{Lp=+i.target.value,r=1,n(),Ke()},n()}l(CC,"pswOpen");function jC(e,t={period:{...Ge("risk")}}){if(!e)return;ht="risk";const a=e.warningType===0,r=a?`<div class="dp-detail-head psw-hero">${ge(e.name)}<div><h3>${h(e.name)}</h3><small>${h(e.model)} · ${h(U[e.chain])} · 采购人员 ${h(e.owner)}</small></div><strong class="red">延期 ${e.delay} 天</strong></div>${le(["确品时间","立项时间","计划上线日期","实际上线日期","取消时间"],[[e.confirmed,e.initiated,e.plan,e.actual&&e.actual!=="—"?e.actual:"未上线",e.cancel||"未取消"]])}<div class="psw-rules"><b>卡点：${h(e.stage||"上线节点")}</b><p>${h(e.issue)}</p></div>`:`<div class="psw-hero"><h3>${h(e.owner)} · 选品数量</h3><span>${h(U[e.chain])} · ${h(e.metric)}</span></div>${le(["选品环节","目标数量","实际数量","偏差数量"],e.counts.map(n=>[Ra[n.stage],n.target,n.actual,`<strong class="${n.deviation<0?"red":"green"}">${SC(n)}</strong>`]))}<p class="note">偏差＝实际−目标；负数表示未达标。</p>`;V(a?e.name+" · 自选品延期详情":e.owner+" · 选品数预警详情",r,!1,Ne(t.period)+" · 截至 "+T(t.period).cutoff+" · 测试数据"),b("#dialog").classList.add("psw-dialog"),b("#dialogbody").querySelectorAll("table").forEach(Kr),b("#dialogactions").insertAdjacentHTML("afterbegin",'<button class="btn small" id="psw-back">返回榜单</button><button class="btn primary" id="psw-dispatch">'+(Xe(e)?"跟进任务":"下发任务")+"</button>"),b("#psw-back").onclick=()=>CC(t),b("#psw-dispatch").onclick=()=>nd(t,()=>{gt(e),Gl(e)})}l(jC,"pswDetail");const tV=Ta;Ta=l(function(e=!1){const t=tV(e);return t[5]=y2().filter(a=>e||!mt(a)),t[5].forEach(gt),t},"pbRiskLists");const aV=Mr;Mr=l(function(e){return e===5?CC():aV(e)},"pbOpenRiskList");const rV=Ga;Ga=l(function(e){return e&&["self-project-warning","self-count-warning"].includes(e.kind)?jC(e):rV(e)},"pbDetails");const nV=ca;ca=l(function(){const e=document.createElement("div");e.innerHTML=nV();const t=e.querySelectorAll(".riskcard")[5],a=y2().filter(r=>r.warningType===Lp&&!mt(r));return t&&(t.innerHTML=`<div class="rhead"><h3><i class="riskbadge"></i>自选品预警</h3>${ve("全部 "+a.length+" ›","risk-list",5)}</div><div class="sw-rank-filter"><select data-psw-rank aria-label="自选品预警类型">${$C()}</select></div>${a.slice(0,6).map((r,n)=>`<button class="sw-rank-row" data-pb-action="detail" data-key="${h(gt(r))}"><span class="rank ${n<3?"top":""}">${String(n+1).padStart(2,"0")}</span><span class="pb-rank-product">${r.warningType===0?ge(r.name):""}<span class="sw-rank-name">${h(r.warningType===0?r.name:r.owner)}<small>${h(r.warningType===0?r.model:U[r.chain])}</small></span></span><span class="sw-rank-value">${r.metric}</span></button>`).join("")||'<div class="empty">当前范围暂无预警</div>'}`),e.innerHTML},"pbRenderRisk"),gr.risk=ca,document.addEventListener("change",e=>{e.target.hasAttribute("data-psw-rank")&&(Lp=+e.target.value,Ke())});const iV=V;V=l(function(...e){return b("#dialog").classList.remove("psw-dialog"),iV(...e)},"openModal");function AC(e,t){const a=t>0?e/t*100:null;return{actual:e,expected:t,value:a,tone:a===null?"muted":e>=t?"green":a>=95?"orange":"red"}}l(AC,"pwwRate");function MC(e){return e>=3?"red":e>=1?"orange":"green"}l(MC,"pwwDelay");function wn(e,t="23:59:59"){return e+"T"+t+"+08:00"}l(wn,"pwwStamp");function jx(e,t){return Math.round((Date.parse(t)-Date.parse(e))/864e5)}l(jx,"pwwDayDiff");function w2(e,t){const a=e.filter(i=>!i.exempt),r=a.filter(i=>Date.parse(i.deadline)<=Date.parse(t)),n=r.filter(i=>i.submitted&&Date.parse(i.submitted)<=Date.parse(i.deadline));return{...AC(n.length,r.length),scheduled:a.length,pending:a.length-r.length,late:r.filter(i=>i.submitted&&Date.parse(i.submitted)>Date.parse(i.deadline)).length,missing:r.filter(i=>!i.submitted).length,exempt:e.length-a.length}}l(w2,"pwwReportStats");function sV(e,t){const a=wn(t),r=l(u=>!!u&&Date.parse(u)<=Date.parse(a),"seen"),n=r(e.completedAt),i=r(e.evidenceAt),s=r(e.acceptedAt),o=n&&i&&s,d=o?[e.completedAt,e.evidenceAt,e.acceptedAt].sort((u,g)=>Date.parse(u)-Date.parse(g)).at(-1):null,p=Math.max(0,jx(e.due,(d||a).slice(0,10))),c=[];if(n&&!i&&c.push("已完成但未上传成果物"),r(e.closedAt)&&!s&&c.push("已闭环但验收未通过"),r(e.closedAt)&&r(e.reopenedAt)){const u=jx(e.closedAt.slice(0,10),e.reopenedAt.slice(0,10));u>=0&&u<=7&&c.push("闭环后7天内复发")}const m=Math.abs(e.reportProgress-e.actualProgress);return m>20&&c.push("报告与台账进度偏差 "+$(m,1)+"%"),{...e,marked:n,evidence:i,accepted:s,valid:o,delay:p,delayTone:MC(p),falseReasons:c,missing:!i,progressGap:m}}l(sV,"pwwTaskCheck");

