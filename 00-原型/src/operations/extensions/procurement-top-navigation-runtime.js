
(() => {
  const view = document.getElementById("purchasing-view");
  if (!view) return;

  if (!document.getElementById("procurement-management-tab-repair-style")) {
    const style = document.createElement("style");
    style.id = "procurement-management-tab-repair-style";
    style.textContent = `
      #pb-management .pb-tab-loading {
        min-height: 320px;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 10px;
        color: #71809d;
        font-size: 13px;
      }
      #pb-management .pb-tab-loading-dot {
        width: 22px;
        height: 22px;
        border: 2px solid #dce6f7;
        border-top-color: #1677ff;
        border-radius: 50%;
        animation: pb-management-tab-spin .7s linear infinite;
      }
      @keyframes pb-management-tab-spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) {
        #pb-management .pb-tab-loading-dot { animation: none; }
      }
    `;
    document.head.append(style);
  }

  let procurementSupplierWorkspace = document.getElementById("suppliergrid");
  let procurementSupplierTargetButton = document.getElementById("st-open-targets");

  let scheduled = false;
  let riskScrollScheduled = false;
  let riskTabScrollFrame = 0;
  let lastRiskActiveIndex = 0;
  let pendingRiskPeriodRestore = false;
  let moduleScrollScheduled = false;
  let savedScrollPosition = null;
  const procurementModuleLabels = new Map([
    ["#pb-management", "部门管理"],
    ["#pb-projects", "项目进度"],
    ["#pb-lifecycle", "产品规划"],
    ["#pb-suppliers", "供应商管理"]
  ]);
  const procurementRiskCategories = [
    "供应商预警",
    "成本管控预警",
    "项目延期预警",
    "订单交付预警",
    "退货恶化榜",
    "自选品预警",
    "工作流程预警",
    "亏损产品预警",
    "合同到期预警",
    "退货偏差榜"
  ];
  const procurementReturnRankings = new Map([[4, 6], [9, 8]]);
  const procurementVisibleRiskIndices = [0, 1, 2, 3, 4, 9, 7, 8];
  const riskChainOptions = ["all", ...window.FilterCatalog.chains];
  const riskPlatformOptions = window.FilterCatalog.platforms;
  const riskPlatformLogos = { 抖音: "douyin", 快手: "kuaishou", 视频号: "channels", 天猫: "tmall", 京东: "jd", 拼多多: "pinduoduo" };
  const riskChainSelections = { 0: "all", 1: "all", 3: "all" };

  function riskChainName(value) {
    const key = String(value ?? "").trim();
    return /^[0-3]$/.test(key) ? window.FilterCatalog.chainByIndex[Number(key)] : window.FilterCatalog.normalizeChain(key);
  }

  function riskChainMatches(value, selected) {
    return !selected || selected === "all" || riskChainName(value) === selected;
  }

  function riskChainCounts(rows, getChain = (row) => row.chain) {
    const counts = Object.fromEntries(riskChainOptions.map((value) => [value, 0]));
    counts.all = rows.length;
    for (const row of rows) {
      const chain = riskChainName(getChain(row));
      if (chain) counts[chain]++;
    }
    return counts;
  }

  function riskChainMarkup(counts = {}, selected = "all") {
    return `<div class="pb-risk-facet-group pb-risk-chain-group pb-risk-filter-divider" role="group" aria-label="链群筛选" data-pb-risk-chain-group>
      ${riskChainOptions.map((value) => `<button type="button" data-pb-risk-chain="${value}" aria-pressed="${selected === value}"><span>${value === "all" ? "全部" : value}</span><b>${counts[value] || 0}</b></button>`).join("")}
    </div>`;
  }

  function syncRiskChainGroup(group, counts, selected) {
    group.querySelectorAll("[data-pb-risk-chain]").forEach((button) => {
      const value = button.dataset.pbRiskChain;
      const count = String(counts[value] || 0);
      const badge = button.querySelector("b");
      if (badge.textContent !== count) badge.textContent = count;
      if (button.getAttribute("aria-pressed") !== String(value === selected)) button.setAttribute("aria-pressed", String(value === selected));
    });
  }

  function mountRiskChainGroup(parent, counts, selected, onChange, before = null) {
    let group = parent.querySelector(":scope > [data-pb-risk-chain-group]");
    if (!group) {
      const template = document.createElement("template");
      template.innerHTML = riskChainMarkup();
      group = template.content.firstElementChild;
      parent.insertBefore(group, before);
      group.addEventListener("click", (event) => {
        const button = event.target.closest("[data-pb-risk-chain]");
        if (button && button.getAttribute("aria-pressed") !== "true") onChange(button.dataset.pbRiskChain);
      });
    }
    syncRiskChainGroup(group, counts, selected);
    return group;
  }

  function riskPlatformImage(platform) {
    return `assets/platform-logos/${riskPlatformLogos[platform]}.png`;
  }

  function riskPlatformMarkup(attribute, selected, counts, allAsSingle = false) {
    const buttons = ["all", ...riskPlatformOptions].map((value) => {
      const label = value === "all" ? "全平台" : value;
      const allSelected = selected.size === riskPlatformOptions.length;
      const active = value === "all" ? allSelected : selected.has(value) && !(allAsSingle && allSelected);
      const logo = value === "all" ? "" : `<img src="${riskPlatformImage(value)}" width="16" height="16" alt="" aria-hidden="true">`;
      return `<button type="button" ${attribute}="${value}" aria-pressed="${active}">${logo}<span>${label}</span><b>${counts[value] || 0}</b></button>`;
    }).join("");
    return `<div class="pb-risk-facet-group pb-risk-platforms" role="group" aria-label="平台多选">${buttons}</div>`;
  }

  function toggleRiskPlatform(selected, value) {
    if (value === "all") return new Set(riskPlatformOptions);
    const next = new Set(selected);
    if (next.has(value) && next.size > 1) next.delete(value);
    else next.add(value);
    return next;
  }

  window.__PROCUREMENT_RISK_FACETS__ = {
    chainName: riskChainName, matches: riskChainMatches, counts: riskChainCounts,
    chainMarkup: riskChainMarkup, mountChainGroup: mountRiskChainGroup, platformMarkup: riskPlatformMarkup,
    platformImage: riskPlatformImage, togglePlatform: toggleRiskPlatform
  };
  let procurementRiskRuleTooltipTrigger = null;
  let procurementRiskRuleTooltipCloseTimer = 0;
  const riskItem = (title, subtitle, metrics, media = "", mediaKind = "product", extra = {}) => ({
    title,
    subtitle,
    metrics,
    media,
    mediaKind,
    ...extra
  });
  const deliveryWarningTabs = new Map([
    ["0", "新机交付未达标榜"],
    ["1", "翻新机闭环延期榜"]
  ]);
  const newMachineDeliveryFormula = "新机交付率＝考核期内总良品库存数 ÷ 考核期内总计划产量 × 100%。";
  const newMachineDeliveryMinimum = 97;
  const newMachineDeliveryLabels = ["工厂供应商", "计划产量", "良品产量", "及时交付率"];
  const refurbishedDeliveryLabels = ["采购量", "已交付", "状态", "应交付时间"];
  const deliveryRiskSeasons = ["all", ...window.FilterCatalog.seasons];
  let deliveryRiskPeriod;
  let deliveryRiskSeason = "all";
  const refurbishedDeliveryRule = `应交付时间＝采购日期＋${window.__PB_MANAGEMENT_RUNTIME__.refurbishmentDeliveryDays} 个自然日。按应交付日期归期，每张有效采购单的 SKU 分别统计。`;
  const refurbishedProductSpuCodes = {
    "SPU-CW-A964": "CW-HJ-LDFS-A964",
    "SPU-CW-A830": "CW-HJ-QNQ-A830",
    "SPU-KJ-KXCQ57": "KJ-QJ-JYSCX-KXCQ57",
    "SPU-KJ-KDYD108": "KJ-GH-KDYD108",
    "SPU-MD-CS5025": "MD-CF-DCHG-CS5025",
    "SPU-KJ-0801S": "KJ-CF-0801S",
    "SPU-HR-HYY": "HR-GH-HYY",
    "SPU-KDD-FSJ02": "KDD-CF-FSJ-02"
  };
  const deliverySampleDate = new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Shanghai"}).format(new Date());
  const deliverySampleMonthStart = `${deliverySampleDate.slice(0, 7)}-01`;

  const deliveryProductThumbnails = {
    "KJ-QJ-JYSCX-KXCQ57": { src: "assets/spu-images/spu-01.png" },
    "CW-HJ-LDFS-A964": { src: "产品样品图片/sample-fan.png", isReference: true },
    "MD-CF-DCHG-CS5025": { src: "assets/reference-images/image124.png" },
    "CW-LJ-FYJXQNQ-A8821": { src: "assets/spu-images/spu-02.png" },
    "KDD-CF-FSJ-02": { src: "assets/spu-images/spu-37.png" },
    "KJ-GH-KDYD108": { src: "assets/spu-images/spu-05.png" },
    "HR-GH-HYY": { src: "assets/spu-images/spu-06.png" },
    "KJ-CF-0801S": { src: "assets/spu-images/spu-43.png" },
    "CW-HJ-QNQ-A830": { src: "assets/spu-images/spu-25.png", isReference: true },
    "KJ-QJ-WXSCX-1911JC": { src: "assets/spu-images/spu-09.png" },
    "HR-HJ-KQJHQ-HJ600": { src: "assets/reference-images/image96.png", isReference: true },
    "MD-CF-DRSH-MKSH15": { src: "assets/reference-images/image68.png", isReference: true },
    "CW-HJ-NFJ-A818": { src: "assets/spu-images/spu-50.png" },
    "KJ-GH-GTJ-GT18": { src: "assets/spu-images/spu-49.png", isReference: true },
    "KDD-CF-LLJ-06": { src: "assets/spu-images/spu-37.png", isReference: true },
    "HR-JK-AMQ-AM23": { src: "assets/spu-images/spu-11.png", isReference: true },
    "MD-CF-JKJ-JK30": { src: "assets/reference-images/image89.png", isReference: true, useOriginal: true },
    "KJ-QJ-CMY-CM12": { src: "assets/spu-images/spu-15.png", isReference: true },
  };

  const deliveryRiskItem = (title, spuCode, supplier, buyer, plannedQuantity, goodQuantity, goodStockQuantity, media, season = "四季品") => {
    const thumbnail = deliveryProductThumbnails[spuCode];
    const productImage = thumbnail && {
      ...thumbnail,
      src: thumbnail.useOriginal ? thumbnail.src : window.__PB_MANAGEMENT_RUNTIME__.getProductThumbnail(thumbnail.src)
    };
    // 每条样本记录对应一个批次，良品库存数与良品产量分别记录。
    const firstBatchPlan = Math.floor(plannedQuantity * 0.55);
    const firstBatchGood = Math.floor(goodQuantity * 0.55);
    const firstBatchStock = Math.floor(goodStockQuantity * 0.4);
    const newMachineBatches = [
      {
        date: deliverySampleMonthStart,
        plannedQuantity: firstBatchPlan,
        goodQuantity: firstBatchGood,
        goodStockQuantity: firstBatchStock
      },
      {
        date: deliverySampleDate,
        plannedQuantity: plannedQuantity - firstBatchPlan,
        goodQuantity: goodQuantity - firstBatchGood,
        goodStockQuantity: goodStockQuantity - firstBatchStock
      }
    ];
    return riskItem(
      title,
      `SPU码：${spuCode}`,
      [["工厂供应商", supplier]],
      productImage || media,
      productImage ? "product-image" : "product-sample",
      {
        spuCode, buyer, newMachineBatches, season,
        chain: { QJ: "清洁", CF: "厨电", HJ: "环境", LJ: "环境", GH: "个护&健康", JK: "个护&健康" }[spuCode.split("-")[1]]
      }
    );
  };
  const procurementRiskTop8Data = [
    {
      total: 146,
      items: [
        riskItem("美的 · 电池", "准入储备不足", [["准入缺口", "5 家", "danger"], ["合格供应商", "2 家"], ["责任采购", "李晴"]], "美", "badge"),
        riskItem("美的 · 电源线", "准入储备不足", [["准入缺口", "5 家", "danger"], ["合格供应商", "1 家"], ["责任采购", "李晴"]], "美", "badge"),
        riskItem("美的 · 塑料件", "准入储备不足", [["准入缺口", "5 家", "danger"], ["合格供应商", "2 家"], ["责任采购", "赵宁"]], "美", "badge"),
        riskItem("美的 · 包装", "准入储备不足", [["准入缺口", "5 家", "danger"], ["合格供应商", "1 家"], ["责任采购", "赵宁"]], "美", "badge"),
        riskItem("海尔 · 电机", "准入储备不足", [["准入缺口", "5 家", "danger"], ["合格供应商", "2 家"], ["责任采购", "刘畅"]], "海", "badge"),
        riskItem("海尔 · 电源线", "准入储备不足", [["准入缺口", "5 家", "danger"], ["合格供应商", "1 家"], ["责任采购", "刘畅"]], "海", "badge"),
        riskItem("创维 · 温控器", "供应商引入延期", [["延期", "12 天", "danger"], ["当前阶段", "资料核验"], ["责任采购", "张岚"]], "创", "badge"),
        riskItem("康佳 · 五金件", "供应商资质待补充", [["缺失资料", "3 项", "warning"], ["要求完成", "11/12"], ["责任采购", "孙浩"]], "康", "badge")
      ]
    },
    null,
    {
      total: 12,
      items: [
        riskItem("创维取暖器 A830 迭代项目", "开模节点延期", [["延期", "18 天", "danger"], ["项目完成率", "72%"], ["责任采购", "张岚"]], "", "product", { brand: "创维", chain: "环境" }),
        riskItem("康佳吸尘器 KXCQ57 降本项目", "样品确认延期", [["延期", "15 天", "danger"], ["项目完成率", "68%"], ["责任采购", "李晴"]], "", "product", { brand: "康佳", chain: "清洁" }),
        riskItem("海尔雾化仪 HYY 上新项目", "供应商定点延期", [["延期", "13 天", "danger"], ["项目完成率", "61%"], ["责任采购", "刘畅"]], "", "product", { brand: "海尔", chain: "个护&健康" }),
        riskItem("康佳挂烫机 KDYD108 改款", "试产节点延期", [["延期", "11 天", "warning"], ["项目完成率", "79%"], ["责任采购", "赵宁"]], "", "product", { brand: "康佳", chain: "个护&健康" }),
        riskItem("康豆豆辅食机升级项目", "成本核价延期", [["延期", "9 天", "warning"], ["项目完成率", "83%"], ["责任采购", "孙浩"]], "", "product", { brand: "康豆豆", chain: "厨电" }),
        riskItem("创维暖风机 A818 新品项目", "物料齐套延期", [["延期", "8 天", "warning"], ["项目完成率", "76%"], ["责任采购", "张岚"]], "", "product", { brand: "创维", chain: "环境" }),
        riskItem("康佳破壁机 0801S 迭代", "模具验收延期", [["延期", "7 天", "warning"], ["项目完成率", "86%"], ["责任采购", "李晴"]], "", "product", { brand: "康佳", chain: "厨电" }),
        riskItem("海尔环境电器联名项目", "合同签署延期", [["延期", "6 天", "warning"], ["项目完成率", "88%"], ["责任采购", "刘畅"]], "", "product", { brand: "海尔", chain: "环境" })
      ]
    },
    {
      total: 18,
      items: [
        deliveryRiskItem("康佳家用吸尘器 KXCQ57", "KJ-QJ-JYSCX-KXCQ57", "广州启越供应链有限公司", "刘畅", 8000, 7520, 7120, "vacuum"),
        deliveryRiskItem("创维直流落地扇 A964", "CW-HJ-LDFS-A964", "科泰精密科技有限公司", "陈晨", 6000, 5700, 5490, "fan", "夏季品"),
        deliveryRiskItem("美的电炒锅 MY-CS5025", "MD-CF-DCHG-CS5025", "华新智造有限公司", "周铭", 5000, 4700, 4480, "kitchen"),
        deliveryRiskItem("创维俯仰取暖器 A882-1", "CW-LJ-FYJXQNQ-A8821", "瑞能科技有限公司", "林悦", 4500, 4320, 4100, "heater", "冬季品"),
        deliveryRiskItem("康豆豆辅食机", "KDD-CF-FSJ-02", "合创科技有限公司", "赵宁", 3800, 3610, 3540, "kitchen"),
        deliveryRiskItem("康佳手持挂烫机 KDYD108", "KJ-GH-KDYD108", "森源智造有限公司", "李晴", 4200, 4032, 3900, "garment"),
        deliveryRiskItem("海尔润眼雾化仪 HYY", "HR-GH-HYY", "恒拓精密科技有限公司", "唐琪", 3200, 3072, 3040, "personal"),
        deliveryRiskItem("康佳破壁豆浆机 0801S", "KJ-CF-0801S", "盛川电器有限公司", "张岚", 5500, 5225, 4910, "kitchen"),
        deliveryRiskItem("创维取暖器高塔语音款 A830", "CW-HJ-QNQ-A830", "科家智能制造有限公司", "许宁", 4600, 4370, 4330, "heater", "冬季品"),
        deliveryRiskItem("康佳无线吸尘器 1911JC", "KJ-QJ-WXSCX-1911JC", "广源清洁科技有限公司", "刘畅", 7200, 6840, 6570, "vacuum"),
        deliveryRiskItem("海尔空气净化器 HJ600", "HR-HJ-KQJHQ-HJ600", "恒拓环境科技有限公司", "唐琪", 3600, 3420, 3270, "personal"),
        deliveryRiskItem("美的电热水壶 MK-SH15", "MD-CF-DRSH-MKSH15", "华新生活电器有限公司", "周铭", 9000, 8550, 8740, "kitchen"),
        deliveryRiskItem("创维暖风机语音款 A818", "CW-HJ-NFJ-A818", "瑞能科技有限公司", "林悦", 4800, 4512, 4310, "heater", "冬季品"),
        deliveryRiskItem("康佳蒸汽挂烫机 GT18", "KJ-GH-GTJ-GT18", "森源智造有限公司", "李晴", 4100, 3895, 3850, "garment"),
        deliveryRiskItem("康豆豆多功能料理机 KDD-06", "KDD-CF-LLJ-06", "合创科技有限公司", "赵宁", 3500, 3290, 3190, "kitchen"),
        deliveryRiskItem("海尔颈椎按摩器 AM23", "HR-JK-AMQ-AM23", "恒拓精密科技有限公司", "唐琪", 2800, 2660, 2540, "personal"),
        deliveryRiskItem("美的智能煎烤机 JK30", "MD-CF-JKJ-JK30", "华新智造有限公司", "周铭", 6300, 5922, 6111, "kitchen"),
        deliveryRiskItem("康佳除螨仪 CM12", "KJ-QJ-CMY-CM12", "广州启越供应链有限公司", "刘畅", 5200, 4940, 4820, "vacuum")
      ]
    },
    {
      total: 11,
      items: [
        riskItem("创维取暖器高塔语音款 A830", "A830 · 京东", [["退货率", "27.0%", "danger"], ["目标值", "8.0%"], ["超目标", "19.0%"]]),
        riskItem("创维取暖器语音款 A890", "A890 · 京东", [["退货率", "24.7%", "danger"], ["目标值", "8.0%"], ["超目标", "16.7%"]]),
        riskItem("玖通圣康按摩器 YM329", "YM329 · 京东", [["退货率", "18.8%", "danger"], ["目标值", "6.0%"], ["超目标", "12.8%"]]),
        riskItem("海尔润眼雾化仪迭代 HYY", "HYY · 拼多多", [["退货率", "9.4%", "warning"], ["目标值", "6.0%"], ["超目标", "3.4%"]]),
        riskItem("康佳无线吸尘器 1911JC", "1911JC · 抖音", [["退货率", "8.9%", "warning"], ["目标值", "5.0%"], ["超目标", "3.9%"]]),
        riskItem("康豆豆辅食机升级款", "KDD-02 · 天猫", [["退货率", "8.3%", "warning"], ["目标值", "5.0%"], ["超目标", "3.3%"]]),
        riskItem("康佳挂烫机 KDYD108", "KDYD108 · 京东", [["退货率", "7.8%", "warning"], ["目标值", "5.0%"], ["超目标", "2.8%"]]),
        riskItem("创维暖风机语音款 A818", "A818 · 抖音", [["退货率", "7.2%", "warning"], ["目标值", "5.0%"], ["超目标", "2.2%"]])
      ]
    },
    {
      total: 9,
      items: [
        riskItem("环境电器 · 11 月选品", "选品数量未达计划", [["选品缺口", "6 款", "danger"], ["当前完成", "4 款"], ["责任采购", "许宁"]]),
        riskItem("厨电 · 11 月选品", "选品数量未达计划", [["选品缺口", "5 款", "danger"], ["当前完成", "3 款"], ["责任采购", "张岚"]]),
        riskItem("个护健康 · 11 月选品", "选品数量未达计划", [["选品缺口", "4 款", "danger"], ["当前完成", "2 款"], ["责任采购", "李晴"]]),
        riskItem("取暖器自选品项目", "样品评审延期", [["延期", "12 天", "warning"], ["当前节点", "样品评审"], ["责任采购", "孙浩"]]),
        riskItem("吸尘器自选品项目", "竞品分析延期", [["延期", "10 天", "warning"], ["当前节点", "竞品分析"], ["责任采购", "刘畅"]]),
        riskItem("厨房小电自选品项目", "供应商送样延期", [["延期", "8 天", "warning"], ["当前节点", "供应商送样"], ["责任采购", "赵宁"]]),
        riskItem("按摩器自选品项目", "成本测算延期", [["延期", "7 天", "warning"], ["当前节点", "成本测算"], ["责任采购", "李晴"]]),
        riskItem("雾化仪自选品项目", "合规审核延期", [["延期", "6 天", "warning"], ["当前节点", "合规审核"], ["责任采购", "张岚"]])
      ]
    },
    {
      total: 16,
      items: [
        riskItem("许宁", "环境电器 · 2 项流程异常", [["超时节点", "2 项", "danger"], ["最长超时", "5 天"], ["待办总数", "8 项"]], "许", "person"),
        riskItem("张岚", "厨电 · 1 项流程异常", [["超时节点", "1 项", "danger"], ["最长超时", "4 天"], ["待办总数", "6 项"]], "张", "person"),
        riskItem("刘畅", "环境电器 · 1 项流程异常", [["超时节点", "1 项", "danger"], ["最长超时", "4 天"], ["待办总数", "5 项"]], "刘", "person"),
        riskItem("孙浩", "厨电 · 1 项流程异常", [["超时节点", "1 项", "warning"], ["最长超时", "3 天"], ["待办总数", "7 项"]], "孙", "person"),
        riskItem("赵宁", "环境电器 · 1 项流程异常", [["超时节点", "1 项", "warning"], ["最长超时", "3 天"], ["待办总数", "4 项"]], "赵", "person"),
        riskItem("李晴", "个护健康 · 1 项流程异常", [["超时节点", "1 项", "warning"], ["最长超时", "2 天"], ["待办总数", "5 项"]], "李", "person"),
        riskItem("王晨", "厨电 · 1 项流程异常", [["超时节点", "1 项", "warning"], ["最长超时", "2 天"], ["待办总数", "3 项"]], "王", "person"),
        riskItem("周敏", "环境电器 · 1 项流程异常", [["超时节点", "1 项", "warning"], ["最长超时", "1 天"], ["待办总数", "4 项"]], "周", "person")
      ]
    },
    {
      total: 8,
      items: [
        riskItem("创维俯仰取暖器 A882-1", "本月持续亏损", [["月度亏损", "-118.25 万", "danger"], ["毛利率", "-8.6%"], ["责任采购", "张岚"]]),
        riskItem("康佳家用吸尘器 KXCQ57", "本月持续亏损", [["月度亏损", "-113.16 万", "danger"], ["毛利率", "-7.9%"], ["责任采购", "李晴"]]),
        riskItem("康豆豆辅食机", "本月持续亏损", [["月度亏损", "-47.01 万", "danger"], ["毛利率", "-6.8%"], ["责任采购", "赵宁"]]),
        riskItem("康佳手持挂烫机 KDYD108", "本月持续亏损", [["月度亏损", "-89.78 万", "danger"], ["毛利率", "-6.2%"], ["责任采购", "孙浩"]]),
        riskItem("康佳破壁豆浆机 0801S", "本月持续亏损", [["月度亏损", "-132.63 万", "danger"], ["毛利率", "-9.1%"], ["责任采购", "李晴"]]),
        riskItem("海尔润眼雾化仪 HYY", "本月持续亏损", [["月度亏损", "-152.13 万", "danger"], ["毛利率", "-10.4%"], ["责任采购", "刘畅"]]),
        riskItem("创维取暖器语音款 A890", "本月新增亏损", [["月度亏损", "-38.46 万", "warning"], ["毛利率", "-4.7%"], ["责任采购", "张岚"]]),
        riskItem("康佳无线吸尘器 1911JC", "本月新增亏损", [["月度亏损", "-26.82 万", "warning"], ["毛利率", "-3.9%"], ["责任采购", "赵宁"]])
      ]
    }
  ];
  const procurementSupplierQualificationTypes = {
    businessLicense: "营业执照",
    isoQuality: "ISO质量管理体系认证证书",
    productionLicense: "生产许可证"
  };
  const procurementSupplierRiskVariants = [
    null,
    {
      total: 81,
      items: [
        riskItem("美的电炒锅 MY-CS5025", "华新智造 01 · 引入任务延期", [["整体延期", "13 天", "danger"], ["当前阶段", "合作意向表 ≥15家", "", "差9家未完成"], ["责任采购", "周铭"]], { src: "assets/reference-images/image124.png", fallback: "kitchen" }, "product-image", {
          introductionTaskDelays: [
            { name: "供应商储备完成", delayDays: 9 },
            { name: "验厂", delayDays: 6 },
            { name: "产品供应商确认落地", delayDays: 3 }
          ]
        }),
        riskItem("创维直流落地扇 A964/A966/A967", "科泰精密 06 · 产品供应商确认落地任务延期", [["整体延期", "18 天", "danger"], ["当前阶段", "竞品拆解报价表 ≥5家", "", "差4家未完成"], ["延期阶段", "产品供应商确认落地"], ["阶段延期", "12 天", "danger"], ["责任采购", "陈晨"]], { src: "assets/spu-images/spu-40.png", fallback: "fan" }, "product-image"),
        riskItem("康佳家用吸尘器 KXCQ57", "盛川电器 11 · 产品供应商确认落地任务延期", [["整体延期", "16 天", "danger"], ["当前阶段", "委托加工协议 ≥5家", "", "差3家未完成"], ["延期阶段", "产品供应商确认落地"], ["阶段延期", "10 天", "danger"], ["责任采购", "刘畅"]], { src: "assets/spu-images/spu-01.png", fallback: "vacuum" }, "product-image"),
        riskItem("创维俯仰取暖器 A882-1", "瑞能科技 12 · 验厂任务延期", [["整体延期", "5 天", "danger"], ["当前阶段", "验厂完成 ≥3家", "", "差2家未完成"], ["延期阶段", "验厂"], ["阶段延期", "3 天", "danger"], ["责任采购", "林悦"]], { src: "assets/spu-images/spu-02.png", fallback: "heater" }, "product-image"),
        riskItem("康豆豆辅食机", "合创科技 16 · 供应商储备完成任务延期", [["整体延期", "14 天", "danger"], ["当前阶段", "需求拜访 ≥15家", "", "差8家未完成"], ["延期阶段", "供应商储备完成"], ["阶段延期", "8 天", "danger"], ["责任采购", "赵宁"]], { src: "assets/spu-images/spu-37.png", fallback: "kitchen" }, "product-image"),
        riskItem("康佳手持挂烫机 KDYD108", "森源智造 21 · 产品供应商确认落地任务延期", [["整体延期", "19 天", "danger"], ["当前阶段", "储备完成 ≥5家", "", "差3家未完成"], ["延期阶段", "产品供应商确认落地"], ["阶段延期", "14 天", "danger"], ["责任采购", "李晴"]], { src: "assets/spu-images/spu-05.png", fallback: "garment" }, "product-image"),
        riskItem("海尔润眼雾化仪迭代 HYY", "恒拓精密 10 · 验厂任务延期", [["整体延期", "12 天", "danger"], ["当前阶段", "竞品拆解报价表 ≥5家", "", "差2家未完成"], ["延期阶段", "验厂"], ["阶段延期", "7 天", "danger"], ["责任采购", "张岚"]], { src: "assets/spu-images/spu-06.png", fallback: "personal" }, "product-image"),
        riskItem("康佳破壁豆浆机 0801S", "锦程电器 15 · 产品供应商确认落地任务延期", [["整体延期", "11 天", "danger"], ["当前阶段", "确认供应商 ≥1家", "", "差1家未完成"], ["延期阶段", "产品供应商确认落地"], ["阶段延期", "6 天", "danger"], ["责任采购", "许宁"]], { src: "assets/spu-images/spu-43.png", fallback: "kitchen" }, "product-image")
      ]
    },
    {
      total: 58,
      items: [
        riskItem("科泰精密 06", "资料待补充", [["缺失资料", "1 项", "danger"], ["状态", "合作中"], ["类型", "物料"], ["责任采购", "陈晨"]], "科", "badge", { visitedFactory: true, hasProcessingAgreement: true, hasIntentionForm: false, missingDocuments: ["合作意向单"], missingRequiredFields: ["未引入评估"], relatedProjects: ["创维直流落地扇 A964/A966/A967", "创维俯仰取暖器 A882-1"] }),
        riskItem("合创科技 08", "资料待补充", [["缺失资料", "1 项", "danger"], ["状态", "合作中"], ["类型", "整机"], ["责任采购", "林悦"]], "合", "badge", { visitedFactory: true, hasProcessingAgreement: true, hasIntentionForm: true, missingDocuments: [], missingRequiredFields: ["工厂地址", "联系人手机号"] }),
        riskItem("盛川电器 11", "资料待补充", [["缺失资料", "2 项", "danger"], ["状态", "合作中"], ["类型", "整机"], ["责任采购", "刘畅"]], "盛", "badge", { visitedFactory: true, hasProcessingAgreement: false, hasIntentionForm: true, missingDocuments: ["委托加工协议", "产品落地保障协议"] }),
        riskItem("锦程电器 15", "资料待补充", [["缺失资料", "3 项", "danger"], ["状态", "已准入"], ["类型", "物料"], ["责任采购", "许宁"]], "锦", "badge", { visitedFactory: true, hasProcessingAgreement: false, hasIntentionForm: false, missingDocuments: ["合作意向单", "委托加工协议", "模具协议合同"], relatedProjects: ["康佳破壁豆浆机 0801S", "康豆豆辅食机"] }),
        riskItem("合创科技 16", "资料待补充", [["缺失资料", "2 项", "danger"], ["状态", "已储备"], ["类型", "物料"], ["责任采购", "赵宁"]], "合", "badge", { visitedFactory: true, hasProcessingAgreement: true, hasIntentionForm: true, missingDocuments: ["模具协议合同"], missingRequiredFields: ["统一社会信用代码"] }),
        riskItem("森源智造 21", "资料待补充", [["缺失资料", "2 项", "danger"], ["状态", "合作中"], ["类型", "整机"], ["责任采购", "李晴"]], "森", "badge", { visitedFactory: true, hasProcessingAgreement: true, hasIntentionForm: true, missingDocuments: ["产品落地保障协议"], missingRequiredFields: ["供应商简称"] }),
        riskItem("华新智造 01", "资料待补充", [["缺失资料", "1 项", "danger"], ["状态", "已储备"], ["类型", "整机"], ["责任采购", "周铭"]], "华", "badge", { visitedFactory: true, hasProcessingAgreement: true, hasIntentionForm: true, missingDocuments: [], missingRequiredFields: ["主营类目"] }),
        riskItem("恒拓精密 10", "资料待补充", [["缺失资料", "1 项", "danger"], ["状态", "合作中"], ["类型", "物料"], ["责任采购", "张岚"]], "恒", "badge", { visitedFactory: true, hasProcessingAgreement: false, hasIntentionForm: true, missingDocuments: ["委托加工协议"] })
      ]
    },
    {
      total: 25,
      items: [
        riskItem("华新智造 01", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "已储备"], ["引入类型", "整机"], ["责任采购", "周铭"]], "华", "badge"),
        riskItem("瑞能科技 04", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "已准入"], ["引入类型", "整机"], ["责任采购", "林悦"]], "瑞", "badge"),
        riskItem("锦程电器 07", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "合作中"], ["引入类型", "物料"], ["责任采购", "许宁"]], "锦", "badge"),
        riskItem("恒拓精密 10", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "合作中"], ["引入类型", "物料"], ["责任采购", "张岚"]], "恒", "badge"),
        riskItem("森源智造 13", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "已准入"], ["引入类型", "整机"], ["责任采购", "李晴"]], "森", "badge"),
        riskItem("合创科技 16", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "已储备"], ["引入类型", "物料"], ["责任采购", "赵宁"]], "合", "badge"),
        riskItem("盛川电器 11", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "合作中"], ["引入类型", "整机"], ["责任采购", "刘畅"]], "盛", "badge"),
        riskItem("科泰精密 06", "动态评级低于 2 星", [["当前星级", "1 星", "danger"], ["状态", "合作中"], ["引入类型", "物料"], ["责任采购", "陈晨"]], "科", "badge")
      ]
    },
    {
      total: 8,
      items: [
        riskItem("华新智造 01", "行政处罚信息待核验", [["行政处罚", "1 项"], ["法律诉讼", "0 项"], ["状态", "已储备"], ["引入类型", "整机"], ["责任采购", "周铭"]], "华", "badge", { penaltyTypes: [{ type: "行政处罚", reason: "未按规定缴纳社会保险费", date: "2026-06-23", documentNo: "华市监罚〔2026〕12号", content: "责令补缴并处罚款", fine: "100.99", status: "已执行" }], litigationTypes: [] }),
        riskItem("科泰精密 06", "重大诉讼风险", [["行政处罚", "0 项"], ["法律诉讼", "1 项"], ["状态", "合作中"], ["引入类型", "物料"], ["责任采购", "陈晨"]], "科", "badge", { penaltyTypes: [], litigationTypes: [{ type: "民事纠纷", reason: "合同履约争议", date: "2026-06-23", party: "合作方", status: "审理中" }] }),
        riskItem("盛川电器 11", "行政处罚信息待核验", [["行政处罚", "1 项"], ["法律诉讼", "0 项"], ["状态", "合作中"], ["引入类型", "整机"], ["责任采购", "刘畅"]], "盛", "badge", { penaltyTypes: [{ type: "行政处罚", reason: "未按要求公示产品信息", date: "2026-07-08", documentNo: "盛市监罚〔2026〕16号", content: "责令改正并处罚款", fine: "500.00", status: "已执行" }], litigationTypes: [] }),
        riskItem("瑞能科技 12", "诉讼事项待核验", [["行政处罚", "0 项"], ["法律诉讼", "1 项"], ["状态", "已准入"], ["引入类型", "整机"], ["责任采购", "林悦"]], "瑞", "badge", { penaltyTypes: [], litigationTypes: [{ type: "民事纠纷", reason: "买卖合同争议", date: "2026-07-16", party: "合作方", status: "审理中" }] }),
        riskItem("合创科技 16", "行政处罚信息待核验", [["行政处罚", "1 项"], ["法律诉讼", "0 项"], ["状态", "已储备"], ["引入类型", "物料"], ["责任采购", "赵宁"]], "合", "badge", { penaltyTypes: [{ type: "行政处罚", reason: "产品标识不规范", date: "2026-08-12", documentNo: "合市监罚〔2026〕08号", content: "责令改正并处罚款", fine: "2,000.00", status: "执行中" }], litigationTypes: [] }),
        riskItem("森源智造 21", "重大诉讼风险", [["行政处罚", "0 项"], ["法律诉讼", "1 项"], ["状态", "合作中"], ["引入类型", "整机"], ["责任采购", "李晴"]], "森", "badge", { penaltyTypes: [], litigationTypes: [{ type: "民事纠纷", reason: "采购合同履约争议", date: "2026-09-19", party: "合作方", status: "审理中" }] }),
        riskItem("恒拓精密 10", "处罚及诉讼事项待核验", [["行政处罚", "1 项"], ["法律诉讼", "1 项"], ["状态", "合作中"], ["引入类型", "物料"], ["责任采购", "张岚"]], "恒", "badge", { penaltyTypes: [{ type: "行政处罚", reason: "未按规定履行告知义务", date: "2026-09-05", documentNo: "恒市监罚〔2026〕21号", content: "责令改正并处罚款", fine: "1,200.00", status: "已执行" }], litigationTypes: [{ type: "合同纠纷", reason: "加工合同履约争议", date: "2026-09-18", party: "合作方", status: "审理中" }] }),
        riskItem("锦程电器 15", "诉讼事项待核验", [["行政处罚", "0 项"], ["法律诉讼", "1 项"], ["状态", "已准入"], ["引入类型", "物料"], ["责任采购", "许宁"]], "锦", "badge", { penaltyTypes: [], litigationTypes: [{ type: "民事纠纷", reason: "货款结算争议", date: "2026-10-03", party: "合作方", status: "已结案" }] })
      ]
    },
    {
      items: [
        riskItem("合创科技 08", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.businessLicense, "danger"], ["到期日期", "2026-10-18", "danger"], ["责任采购", "林悦"]], "合", "badge"),
        riskItem("恒拓精密 10", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.isoQuality, "danger"], ["到期日期", "2026-10-24", "danger"], ["责任采购", "张岚"]], "恒", "badge", { certificateNumber: "DEMO-ISO-001", certificateNumberIsSample: true }),
        riskItem("供应商 A", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.productionLicense, "danger"], ["到期日期", "2026-10-26", "danger"], ["责任采购", "—"], ["状态", "合作中"], ["类型", "整机"]], "例", "badge"),
        riskItem("盛川电器 11", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.businessLicense, "danger"], ["到期日期", "2026-10-29", "danger"], ["责任采购", "刘畅"]], "盛", "badge"),
        riskItem("华新智造 01", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.isoQuality, "danger"], ["到期日期", "2026-11-01", "danger"], ["责任采购", "周铭"]], "华", "badge", { certificateNumber: "DEMO-ISO-002", certificateNumberIsSample: true }),
        riskItem("森源智造 21", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.businessLicense, "danger"], ["到期日期", "2026-11-02", "danger"], ["责任采购", "李晴"]], "森", "badge"),
        riskItem("科泰精密 06", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.isoQuality, "danger"], ["到期日期", "2026-11-03", "danger"], ["责任采购", "陈晨"]], "科", "badge", { certificateNumber: "DEMO-ISO-003", certificateNumberIsSample: true }),
        riskItem("供应商 B", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.productionLicense, "danger"], ["到期日期", "2026-11-04", "danger"], ["责任采购", "—"], ["状态", "合作中"], ["类型", "整机"]], "例", "badge"),
        riskItem("锦程电器 15", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.businessLicense, "danger"], ["到期日期", "2026-11-05", "danger"], ["责任采购", "许宁"]], "锦", "badge"),
        riskItem("合创科技 16", "供应商资质已到期", [["到期资质", procurementSupplierQualificationTypes.isoQuality, "danger"], ["到期日期", "2026-11-06", "danger"], ["责任采购", "赵宁"]], "合", "badge", { certificateNumber: "DEMO-ISO-004", certificateNumberIsSample: true })
      ]
    }
  ];
  const legalRiskDefinition = procurementSupplierRiskVariants[4];
  legalRiskDefinition.items = legalRiskDefinition.items.filter((item) =>
    (item.penaltyTypes?.length || 0) >= 1 || (item.litigationTypes?.length || 0) >= 1
  );
  legalRiskDefinition.total = legalRiskDefinition.items.length;

  const procurementSupplierRiskTabs = [
    { value: 1, label: "引入延期预警" },
    { value: 2, label: "供应商信息缺失预警" },
    { value: 5, label: "资质有效性预警" },
    { value: 3, label: "劣质供应商预警" },
    { value: 4, label: "行政法律风险预警" }
  ];
  const procurementSupplierProductMeta = [
    { name: "美的电炒锅 MY-CS5025", code: "SPU-MD-CS5025", category: "厨电类 / 烹饪器具 / 电火/蒸/炒锅", categoryGroup: "厨电类", brand: "美的", projectType: "自研" },
    { name: "创维直流落地扇 A964/A966/A967", code: "SPU-CW-A964", category: "环境类 / 两季电器 / 电风扇", categoryGroup: "环境类", brand: "创维", projectType: "自研" },
    { name: "康佳家用吸尘器 KXCQ57", code: "SPU-KJ-KXCQ57", category: "清洁类 / 清洁电器 / 吸尘器", categoryGroup: "清洁类", brand: "康佳", projectType: "自选" },
    { name: "创维俯仰取暖器 A882-1", code: "SPU-CW-A882", category: "环境类 / 两季电器 / 取暖器", categoryGroup: "环境类", brand: "创维", projectType: "自研" },
    { name: "康豆豆辅食机", code: "SPU-KDD-FSJ02", category: "厨电类 / 食品加工 / 辅食机", categoryGroup: "厨电类", brand: "康豆豆", projectType: "自选" },
    { name: "康佳手持挂烫机 KDYD108", code: "SPU-KJ-KDYD108", category: "个护类 / 衣物护理 / 挂烫机", categoryGroup: "个护类", brand: "康佳", projectType: "自选" },
    { name: "海尔润眼雾化仪 HYY", code: "SPU-HE-HYY01", category: "健康类 / 按摩器材 / 眼部按摩器/润眼仪", categoryGroup: "健康类", brand: "海尔", projectType: "自研" },
    { name: "康佳破壁豆浆机 0801S", code: "SPU-KJ-0801S", category: "厨电类 / 食品加工 / 破壁/豆浆机", categoryGroup: "厨电类", brand: "康佳", projectType: "自选" }
  ];

  function procurementRiskMetric(item, label) {
    return item?.metrics?.find(([metricLabel]) => metricLabel === label)?.[1] || "";
  }

  const procurementSupplierStatusLabels = new Map([
    ["已储备", "意向储备"],
    ["已准入", "准入储备"],
    ["合作中", "合作中"]
  ]);

  function procurementSupplierStatusLabel(status) {
    return procurementSupplierStatusLabels.get(status) ?? status;
  }

  function procurementSupplierMissingDocuments(item) {
    const requiredFieldWarning = "必填字段未填写";
    const requiresFieldWarning = procurementSupplierStatusLabel(procurementRiskMetric(item, "状态")) === "意向储备";
    const requiredFields = [...new Set((item?.missingRequiredFields || []).filter(Boolean))];
    let documents = (item?.missingDocuments || []).filter((documentName) => {
      if (!documentName || documentName === requiredFieldWarning) return false;
      if (/^必填字段未填写[（(]/.test(documentName)) return requiresFieldWarning && !requiredFields.length;
      return true;
    });
    if (requiresFieldWarning && requiredFields.length) documents.unshift(`${requiredFieldWarning}（${requiredFields.join("、")}）`);

    if (item?.visitedFactory) {
      const hasProcessingAgreement = item.hasProcessingAgreement === true;
      const hasIntentionForm = item.hasIntentionForm === true;
      if (hasProcessingAgreement && !hasIntentionForm) {
        // 已拜访工厂已有委托加工协议时，缺少合作意向单不触发预警。
        documents = documents.filter((documentName) => documentName !== "合作意向单");
      } else if (!hasProcessingAgreement && hasIntentionForm) {
        if (!documents.includes("委托加工协议")) documents.push("委托加工协议");
      } else if (!hasProcessingAgreement && !hasIntentionForm) {
        if (!documents.includes("合作意向单")) documents.push("合作意向单");
        if (!documents.includes("委托加工协议")) documents.push("委托加工协议");
      }
    }
    return [...new Set(documents)];
  }

  function normalizeProcurementSupplierMissingItem(item) {
    const missingDocuments = procurementSupplierMissingDocuments(item);
    const metrics = (item.metrics || []).map((metric) => metric[0] === "缺失资料"
      ? [metric[0], `${missingDocuments.length} 项`, metric[2], metric[3]]
      : metric);
    return { ...item, metrics, missingDocuments };
  }

  const procurementSupplierDelayWarningTasks = new Set([
    "供应商储备完成",
    "验厂",
    "产品供应商确认落地"
  ]);

  function procurementSupplierStarCount(supplierName) {
    const poorSupplier = procurementSupplierRiskVariants[3].items.find((item) => item.title === supplierName);
    const poorRating = Number.parseInt(procurementRiskMetric(poorSupplier, "当前星级"), 10);
    return Number.isFinite(poorRating) ? Math.max(1, Math.min(3, poorRating)) : 3;
  }

  function createProcurementSupplierStarRating(count) {
    const stars = Math.max(1, Math.min(3, Number(count) || 3));
    const rating = document.createElement("span");
    rating.className = "pb-supplier-star-rating";
    rating.setAttribute("role", "img");
    rating.setAttribute("aria-label", `供应商星级：${stars}星`);
    rating.title = `供应商星级：${stars}星`;
    rating.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"/></svg>'.repeat(stars);
    return rating;
  }

  function createProcurementSupplierNameCell(row) {
    const wrap = document.createElement("span");
    wrap.className = "pb-supplier-name-cell";
    const name = document.createElement("strong");
    name.textContent = row.supplierName;
    wrap.append(name, createProcurementSupplierStarRating(row.starCount));
    return wrap;
  }

  function procurementDateOffset(value, days) {
    const date = new Date(`${value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + Number(days || 0));
    return date.toISOString().slice(0, 10);
  }

  function procurementQualificationExpiry(value) {
    const match = String(value || "").trim().match(/^(\d{2}|\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (!match) return null;
    const year = Number(match[1]) + (match[1].length === 2 ? 2000 : 0);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const expiry = new Date(Date.UTC(year, month, day));
    if (expiry.getUTCFullYear() !== year || expiry.getUTCMonth() !== month || expiry.getUTCDate() !== day) return null;
    return expiry;
  }

  function procurementQualificationDaysSinceExpiry(value) {
    const expiry = procurementQualificationExpiry(value);
    if (!expiry) return null;
    const today = new Date();
    const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return (todayDay - expiry.getTime()) / 86400000;
  }

  function procurementQualificationOverdueDays(value) {
    return Math.max(0, procurementQualificationDaysSinceExpiry(value) ?? 0);
  }

  function getProcurementSupplierQualificationWarnings() {
    const names = Object.values(procurementSupplierQualificationTypes);
    return procurementSupplierRiskVariants[5].items.filter((item) => {
      if (!names.includes(procurementRiskMetric(item, "到期资质"))) return false;
      const days = procurementQualificationDaysSinceExpiry(procurementRiskMetric(item, "到期日期"));
      return days !== null && days >= 0;
    });
  }

  function procurementSupplierQualificationCertificate(row) {
    if (row?.qualificationName !== procurementSupplierQualificationTypes.isoQuality) return null;
    return {
      label: "证书编号",
      number: row.qualificationCertificateNumber || "—"
    };
  }

  function appendProcurementSupplierQualificationCertificate(container, row) {
    const certificate = procurementSupplierQualificationCertificate(row);
    if (!certificate) return;
    const note = document.createElement("span");
    note.className = "pb-qualification-certificate-number";
    const number = document.createElement("span");
    number.dataset.dateRaw = "";
    number.textContent = certificate.number;
    number.title = certificate.number;
    note.append(certificate.label + "：", number);
    container.append(note);
  }

  function appendProcurementQualificationOverdue(container, dateValue) {
    const days = procurementQualificationOverdueDays(dateValue);
    if (!days) return;
    const overdue = document.createElement("span");
    overdue.className = "pb-qualification-overdue";
    overdue.textContent = `（超期${days}天）`;
    container.append(overdue);
  }

  function procurementProductImage(index) {
    return procurementSupplierRiskVariants[1]?.items[index % 8]?.media || null;
  }

  function createProcurementProductMedia(media, label) {
    const holder = document.createElement("span");
    holder.className = "pb-table-product-media";
    const source = typeof media === "string" ? media : media?.src;
    if (!source) {
      holder.textContent = String(label || "产").trim().slice(0, 1) || "产";
      return holder;
    }
    const displayedImage = [...view.querySelectorAll('#pb-risk .riskcard[data-pb-risk-category="1"] .pb-risk-data-media img')]
      .find((candidate) => candidate.getAttribute("src") === source && candidate.complete && candidate.naturalWidth > 0);
    const image = displayedImage ? displayedImage.cloneNode(true) : document.createElement("img");
    if (!displayedImage) image.src = source;
    image.alt = `${label || "产品"}图片`;
    image.loading = "eager";
    image.addEventListener("error", () => {
      const fallback = typeof media === "object" ? window.__PRODUCT_SAMPLE_IMAGES__?.[media.fallback] : "";
      if (fallback && image.dataset.fallbackApplied !== "true") {
        image.dataset.fallbackApplied = "true";
        image.src = fallback;
        return;
      }
      image.remove();
      holder.textContent = String(label || "产").trim().slice(0, 1) || "产";
    });
    holder.append(image);
    return holder;
  }

  function createProcurementProductCell(row, secondaryText = "") {
    const wrap = document.createElement("div");
    wrap.className = "pb-table-product";
    const copy = document.createElement("span");
    copy.className = "pb-table-product-copy";
    const name = document.createElement("strong");
    name.textContent = row.productName || row.name || "—";
    const secondary = document.createElement("small");
    secondary.textContent = secondaryText || row.code || "—";
    copy.append(name, secondary);
    wrap.append(createProcurementProductMedia(row.image, row.productName || row.name), copy);
    return wrap;
  }

  function procurementSupplierIntroductionTaskDelays(item, cycle, workflowCompleted) {
    const tasks = item.introductionTaskDelays ?? [{
      name: procurementRiskMetric(item, "延期阶段"),
      delayDays: Number.parseInt(procurementRiskMetric(item, "阶段延期"), 10)
    }];
    return tasks
      .filter(({ name, delayDays, completed = workflowCompleted }) =>
        !completed && procurementSupplierDelayWarningTasks.has(name) && Number.isFinite(delayDays) && delayDays > 0)
      .map(({ name, delayDays }) => ({ name, delayDays: delayDays + cycle }));
  }

  function formatProcurementSupplierTaskDelays(tasks) {
    return tasks.map(({ name, delayDays }) => `${name} ${delayDays} 天`).join("、") || "—";
  }

  function createProcurementSupplierDelayedTasks(tasks) {
    const list = document.createElement("span");
    list.className = "pb-supplier-delayed-tasks";
    if (!tasks.length) {
      list.classList.add("is-empty");
      list.textContent = "—";
      return list;
    }
    list.setAttribute("role", "list");
    for (const { name, delayDays } of tasks) {
      const item = document.createElement("span");
      item.className = "pb-supplier-delayed-task";
      item.setAttribute("role", "listitem");
      const taskName = document.createElement("span");
      taskName.className = "pb-supplier-delayed-task-name";
      taskName.textContent = name;
      const days = document.createElement("span");
      days.className = "pb-supplier-delayed-task-days";
      days.textContent = `${delayDays} 天`;
      item.append(taskName, days);
      list.append(item);
    }
    return list;
  }

  const supplierRiskDateKeys = { 1: "introduction", 5: "qualification" };

  function buildProcurementSupplierRiskRows(tabValue, period) {
    const range = supplierRiskDateKeys[tabValue] && period
      ? window.__PB_MANAGEMENT_RUNTIME__.getMetricPeriodRange(period) : null;
    const definition = procurementSupplierRiskVariants[tabValue] || procurementSupplierRiskVariants[1];
    const items = tabValue === 2
      ? (definition.items || []).map(normalizeProcurementSupplierMissingItem)
      : tabValue === 5 ? getProcurementSupplierQualificationWarnings() : definition.items || [];
    const startDates = ["2026-09-09", "2026-08-14", "2026-09-18", "2026-09-26", "2026-10-02", "2026-10-08", "2026-10-15", "2026-10-20"];
    const endDates = ["2026-10-11", "2026-09-16", "2026-10-20", "2026-10-24", "2026-10-29", "2026-11-03", "2026-11-10", "2026-11-18"];
    if (!items.length) return [];
    return Array.from({ length: tabValue === 5 ? items.length : definition.total }, (_, rowIndex) => {
      const baseIndex = rowIndex % items.length;
      const cycle = Math.floor(rowIndex / items.length);
      const item = items[baseIndex];
      const supplierName = tabValue === 1
        ? String(item.subtitle || "").split("·")[0].trim()
        : item.title;
      const linkedSupplierInformationIndex = tabValue === 5
        ? procurementSupplierRiskVariants[2].items.findIndex((candidate) => candidate.title === supplierName)
        : -1;
      const supplierInformation = linkedSupplierInformationIndex >= 0
        ? procurementSupplierRiskVariants[2].items[linkedSupplierInformationIndex]
        : item;
      const metaIndex = linkedSupplierInformationIndex >= 0 ? linkedSupplierInformationIndex : baseIndex;
      const meta = procurementSupplierProductMeta[metaIndex % procurementSupplierProductMeta.length];
      const planStart = tabValue === 5 ? "" : procurementDateOffset(startDates[baseIndex], cycle * 3);
      const planEnd = tabValue === 5 ? "" : procurementDateOffset(endDates[baseIndex], cycle * 3);
      const metricDelay = Number.parseInt(procurementRiskMetric(item, "整体延期") || procurementRiskMetric(item, "延期"), 10);
      const delayDays = tabValue === 1 ? (Number.isFinite(metricDelay) ? metricDelay + cycle : 5 + baseIndex + cycle) : null;
      const linkedIntroduction = [2, 5].includes(tabValue)
        ? procurementSupplierRiskVariants[1].items.find((candidate) =>
          String(candidate.subtitle || "").split("·")[0].trim() === supplierName)
        : null;
      const relatedProjects = [2, 5].includes(tabValue)
        ? [...new Set((supplierInformation.relatedProjects?.length ? supplierInformation.relatedProjects : [linkedIntroduction?.title || meta.name]).filter(Boolean))]
        : [];
      const stageMap = {
        1: procurementRiskMetric(item, "当前阶段") || "供应商引入",
        2: "资料补充",
        3: "动态评级复核",
        4: "法律风险核验",
        5: "资质有效性核验"
      };
      const scheduledCompletion = tabValue === 1 && rowIndex % 4 === 1
        ? procurementDateOffset(planEnd, delayDays)
        : "—";
      const actualCompleted = scheduledCompletion !== "—" && scheduledCompletion <= "2026-11-07"
        ? scheduledCompletion : "—";
      const workflowCompleted = actualCompleted !== "—";
      const delayedTasks = tabValue === 1
        ? procurementSupplierIntroductionTaskDelays(item, cycle, workflowCompleted) : [];
      return {
        id: `SR-${tabValue}-${String(rowIndex + 1).padStart(4, "0")}`,
        tabValue,
        riskLabel: procurementSupplierRiskTabs.find((tab) => tab.value === tabValue)?.label || "供应商预警",
        productName: tabValue === 1 ? item.title : meta.name,
        code: `${meta.code} · ${supplierName}`,
        image: tabValue === 1 && item.mediaKind === "product-image" ? item.media : procurementProductImage(baseIndex),
        category: meta.category,
        categoryGroup: meta.categoryGroup,
        chain: riskChainName(meta.categoryGroup),
        previewItem: item,
        buyer: procurementRiskMetric(item, "责任采购") || ["周铭", "陈晨", "刘畅", "林悦", "赵宁", "李晴", "张岚", "许宁"][baseIndex],
        currentStage: stageMap[tabValue],
        stageShortfall: tabValue === 1 ? item.metrics?.find(([label]) => label === "当前阶段")?.[3] || "" : "",
        delayedTasks,
        delayDays,
        planStart,
        planEnd,
        actualCompleted,
        status: tabValue === 2 ? procurementRiskMetric(item, "状态")
          : tabValue === 3 ? procurementRiskMetric(item, "状态")
          : tabValue === 4 ? procurementRiskMetric(item, "状态")
          : tabValue === 5 ? "已到期"
          : workflowCompleted ? "已完成" : "未完成",
        supplierStatus: [2, 5].includes(tabValue) ? procurementRiskMetric(supplierInformation, "状态")
          : [3, 4].includes(tabValue) ? procurementRiskMetric(item, "状态") : "",
        projectType: meta.projectType,
        brand: meta.brand,
        supplierName,
        starCount: procurementSupplierStarCount(supplierName),
        relatedProjects,
        supplierType: [2, 5].includes(tabValue) ? procurementRiskMetric(supplierInformation, "类型")
          : [3, 4].includes(tabValue) ? procurementRiskMetric(item, "引入类型") : "合作供应商",
        currentStar: tabValue === 3 ? procurementRiskMetric(item, "当前星级") : "",
        penaltyTypes: tabValue === 4 ? [...(item.penaltyTypes || [])] : [],
        litigationTypes: tabValue === 4 ? [...(item.litigationTypes || [])] : [],
        missingDocuments: tabValue === 2 ? [...(item.missingDocuments || [])] : [],
        qualificationName: tabValue === 5 ? procurementRiskMetric(item, "到期资质") : "",
        qualificationExpiry: tabValue === 5 ? procurementRiskMetric(item, "到期日期") : "",
        qualificationCertificateNumber: tabValue === 5 ? String(item.certificateNumber ?? "").trim() : "",
        qualificationCertificateNumberIsSample: tabValue === 5 && item.certificateNumberIsSample === true,
        riskReason: item.subtitle,
        riskValue: item.metrics?.[0]?.[1] || "—"
      };
    }).filter((row) => {
      if (tabValue === 1) {
        if (range && (!row.planEnd || row.planEnd < range.start || row.planEnd > range.end)) return false;
        // 已完成的流程和任务分别退出预警，保留仍有延期未完成事项的引入项目。
        const workflowOverdue = row.status === "未完成" && row.delayDays > 0;
        return workflowOverdue || row.delayedTasks.length > 0;
      }
      if (range) {
        const day = procurementQualificationExpiry(row.qualificationExpiry)?.toISOString().slice(0, 10);
        return day >= range.start && day <= range.cutoff;
      }
      if (tabValue === 2) return row.missingDocuments.length > 0;
      return true;
    });
  }

  const procurementProjectRiskRows = procurementRiskTop8Data[2].items.map((item, index) => {
    const buyer = procurementRiskMetric(item, "责任采购") || "";
    const recordedDelayDays = Number.parseInt(procurementRiskMetric(item, "延期"), 10) || 0;
    const originalPlan = procurementDateOffset("2026-10-08", index * 4);
    const actualCompleted = procurementDateOffset(originalPlan, recordedDelayDays);
    const plannedTime = Date.parse(`${originalPlan}T00:00:00Z`);
    const actualTime = Date.parse(`${actualCompleted}T00:00:00Z`);
    const delayDays = Number.isFinite(plannedTime) && Number.isFinite(actualTime)
      ? Math.max(0, Math.round((actualTime - plannedTime) / 86400000))
      : 0;
    return {
      name: item.title,
      chain: item.chain,
      code: `PRJ-2026-${String(310 + index).padStart(4, "0")}`,
      image: procurementProductImage(index),
      projectType: ["自研开发", "自选开发", "品质整改", "产品迭代", "创新研发"][index % 5],
      status: index < 3 ? "红灯" : "黄灯",
      currentStage: item.subtitle,
      rootCause: ["关键物料交付滞后", "验证资料提交不完整", "供应商定点晚于计划", "试产资源排期冲突"][index % 4],
      originalPlan,
      adjustedPlan: actualCompleted,
      actualCompleted,
      adjustment: `顺延 ${delayDays} 天`,
      delayDays,
      responsibility: `采购部 / ${buyer || "—"}`,
      chainOwner: buyer || "—",
      buyer,
      brand: item.brand,
      department: ["采购一部", "采购二部", "新品采购组"][index % 3],
      launchMonth: originalPlan.slice(0, 7),
      inceptionMonth: procurementDateOffset(originalPlan, -45).slice(0, 7),
      inceptionDate: procurementDateOffset(originalPlan, -45),
      targetCost: `${128 + index * 7}.00元`,
      targetPrice: `${299 + index * 20}.00元`,
      finalQuote: `工厂供价：${136 + index * 7}.00元`
    };
  });

  function getProcurementRiskFilterSelect(card) {
    return card?.querySelector([
      'select[data-sw-rank-type="procurement"]',
      "select[data-cw-rank]",
      "select[data-pdr-season]",
      "select[data-od-rank]",
      "select[data-psw-rank]"
    ].join(", ")) || null;
  }

  function getProcurementRiskRuleContent(categoryIndex, value = "0", selectedLabel = "") {
    const commonIntro = {
      introBefore: "当前类型命中以下 ",
      introEmphasis: "核心条件",
      introAfter: " 时，即触发预警。"
    };

    if (categoryIndex === 0) {
      const variants = {
        "1": [
          {
            scope: "供应商储备完成",
            detail: "任务超过计划完成日期且仍未完成。",
            metric: "任务延期",
            threshold: "＞ 0 天"
          },
          {
            scope: "验厂",
            detail: "任务超过计划完成日期且仍未完成。",
            metric: "任务延期",
            threshold: "＞ 0 天"
          },
          {
            scope: "产品供应商确认落地",
            detail: "任务超过计划完成日期且仍未完成。",
            metric: "任务延期",
            threshold: "＞ 0 天"
          },
          {
            scope: "供应商引入总体计划",
            detail: "供应商引入流程仍未完成，且整体延期天数大于 0。",
            metric: "整体延期",
            threshold: "＞ 0 天"
          }
        ],
        "2": [
          {
            scope: "必填字段",
            detail: "意向储备供应商任一必填字段未填写即预警，并在“必填字段未填写”后用括号展示具体缺失字段名称。",
            metric: "必填字段未填写",
            threshold: "触发预警"
          },
          {
            detail: "合作意向单与委托加工协议均未上传。",
            metric: "协议缺失",
            threshold: "触发预警"
          },
          {
            detail: "已有合作意向单，但未上传委托加工协议。",
            metric: "委托加工协议缺失",
            threshold: "触发预警"
          },
          {
            detail: "已有委托加工协议但没有合作意向单，按当前规则豁免。",
            metric: "合作意向单缺失",
            threshold: "不预警"
          }
        ],
        "5": [{
          scope: "供应商已上传资质",
          detail: Object.values(procurementSupplierQualificationTypes).join("、") + "。按资质到期日期统计。",
          metric: "资质到期",
          threshold: "触发预警"
        }],
        "3": [{
          scope: "意向储备、准入储备及合作供应商",
          metric: "动态评级",
          threshold: "＜ 2 星"
        }],
        "4": [
          { scope: "行政处罚", metric: "处罚记录数量", threshold: "≥ 1 项" },
          { scope: "法律诉讼", metric: "诉讼记录数量", threshold: "≥ 1 项" }
        ]
      };
      const intro = value === "1"
        ? { introBefore: "按供应商引入计划结束时间归入所选月份、季度或年度。仅展示", introEmphasis: "引入流程或任一任务延期未完成", introAfter: "的项目。引入流程及以下三项任务全部完成后，项目退出预警列表。" }
        : value === "2"
        ? { introBefore: "按以下 ", introEmphasis: "必填字段与已拜访工厂协议规则", introAfter: " 判定是否触发预警。" }
        : value === "4"
        ? { introBefore: "以下 ", introEmphasis: "任一条件", introAfter: " 命中，即触发行政法律风险预警。" }
        : commonIntro;
      const sortRules = {
        "1": [
          "默认按供应商引入的整体延期天数从大到小排列。天数相同时，未完成的项目排在已完成的项目前面。",
          "「查看全部」支持按整体延期、最长任务延期天数或计划起止日期排序。"
        ],
        "2": [
          "默认按缺失项数从大到小排列。",
          "在「查看全部」中点击「缺失资料」，可按缺失项数升序或降序排列。"
        ],
        "5": [
          "默认按资质超期天数从大到小排列。",
          "在「查看全部」中点击「到期日期」，可按超期天数切换升降序。"
        ],
        "3": [
          "默认按当前星级从小到大排列。星级相同时，按供应商名称从 A 到 Z 排列，中文按拼音排序。",
          "在「查看全部」中点击「当前星级」，可按星级升序或降序排列。"
        ],
        "4": [
          "默认按行政处罚记录数从大到小排列。",
          "在「查看全部」中可分别按行政处罚或法律诉讼的记录数排序。"
        ]
      };
      return { title: selectedLabel || "供应商预警", ...intro, rules: variants[value] || variants["1"],
        sortRules: sortRules[value] || sortRules["1"] };
    }

    if (categoryIndex === 1) {
      const { costQuoteComparisons, costQuoteSource, quoteRateLabels, refurbishmentWarningStages } = window.__PROCUREMENT_COST_WARNING__;
      const variants = {
        "0": costQuoteComparisons.map(({ name }) => ({
          scope: name,
          metric: "实际" + name,
          threshold: "＞ 目标" + name
        })),
        "1": [{
          scope: "报价费率",
          detail: `${quoteRateLabels.join("、")}分别对照系统管理的目标费率。管理费率区分四季品与两季品。按报价审核日期统计。`,
          metric: "实际费率",
          threshold: "＞ 对应目标费率"
        }],
        "2": [{
          scope: "模具费分摊",
          metric: "实际提货台数",
          threshold: "≥ 约定摊销台数"
        }],
        "3": [
          {
            scope: "实际翻新费率",
            detail: "同三级类目有效实际翻新费率取算术平均值。",
            metric: "产品实际翻新费率",
            threshold: "＞ 同三级类目平均实际费率"
          },
          {
            scope: "联检确认费用",
            detail: "比较同一报价记录中的联检确认费用与预估费用。",
            metric: "联检确认单台翻新费",
            threshold: "＞ 预估单台翻新费"
          }
        ],
        "4": [
          { scope: "日波动", detail: "按北京时间取当天之前最近有有效报价的交易日均价，下方显示实际报价日期。日波动与同口径前一有效交易日均价比较。", metric: "绝对涨跌幅", threshold: "＞ 5%" },
          ...[30, 60, 90].map(days => ({ scope: "近" + days + "天均价", detail: "与该报价日前" + days + "个自然日内的有效报价均值比较。国家节假日、周六和周日均不计入均价。",
            metric: "绝对涨跌幅", threshold: "＞ 5%" }))
        ]
      };
      const intro = value === "0" ? {
        introBefore: "取" + costQuoteSource + "数据，按报价审核日期统计，命中以下 ",
        introEmphasis: "任一条件",
        introAfter: " 即触发预警。"
      } : value === "3" ? {
        introBefore: `按报价审核日期统计，报价阶段为「${refurbishmentWarningStages.join("」或「")}」时，满足以下 `,
        introEmphasis: "任一条件",
        introAfter: " 即触发预警。"
      } : commonIntro;
      const sortRules = {
        "0": [
          "默认按工厂报价偏差值（实际工厂报价－目标工厂供价）从大到小排列。",
          "点击「实际工厂报价」可按偏差金额切换升降序，其他报价列按列值排序。"
        ],
        "1": [
          "默认按利润费率相对目标费率的偏差比例从大到小排列。",
          "点击「利润费率」可按偏差比例切换升降序，其他费率列按实际费率排序。"
        ],
        "2": [
          "默认按实际提货台数从多到少排列，台数相同则按模具费台账顺序展示。",
          "首页每个 SPU 只展示排序最靠前的一条记录，「查看全部」保留全部明细。"
        ],
        "3": [
          "默认按实际翻新费率与同三级类目平均实际翻新费率的差额从大到小排列。",
          "点击「实际翻新费率」可按偏差值切换升降序，其他数值列按列值排序。"
        ],
        "4": [
          "取日波动及近 30、60、90 天均价偏差中最大的绝对值，从高到低排列。",
          "幅度相同时，优先显示最新报价。",
          "报价日期也相同时，依次按地区/市场、品名升序排列。"
        ]
      };
      return { title: selectedLabel || "成本管控预警", ...intro, rules: variants[value] || variants["0"],
        sortRules: sortRules[value] || sortRules["0"] };
    }

    if (categoryIndex === 2) {
      return {
        title: "项目延期预警",
        sortRules: [
          "默认按计划完成时间从早到晚排列。",
          "计划完成时间相同时，按项目清单的原有顺序展示。"
        ],
        ...commonIntro,
        introBefore: "统计范围为运营罗盘项目管理中「延期责任部门＝采购部」的全部项目。按计划完成时间归入所选自然月、季度或年度，含起止日。命中以下 ",
        rules: [
          {
            scope: "项目关键节点",
            detail: "未完成项目按原计划量产日期与统计截止日判断。",
            metric: "未完成且超过计划日期",
            threshold: "触发延期预警"
          },
          {
            scope: "延期天数",
            metric: "统计截止日 − 原计划日期",
            threshold: "＞ 0 天"
          }
        ]
      };
    }

    if (categoryIndex === 3) {
      const variants = {
        "0": {
          scope: "新机交付",
          detail: newMachineDeliveryFormula,
          metric: "新机交付率",
          threshold: `＜ ${newMachineDeliveryMinimum}%`
        },
        "1": {
          scope: "翻新采购单",
          detail: `${refurbishedDeliveryRule} 实际交齐日晚于考核日期计为延期。超过考核日期且未交齐的显示为交付中。`,
          metric: "实际交齐日或查询日 − 应交付日期",
          threshold: "＞ 0 天"
        }
      };
      const sortRules = value === "1" ? [
        "按超期天数从多到少排列。",
        "超期天数相同时，剩余待交付数量较多的在前。",
        "数量也相同时，依次按采购单号、SKU 码升序排列。"
      ] : [
        "默认按及时交付率从大到小排列。",
        "在「查看全部」中可按计划产量、良品产量或及时交付率排序。"
      ];
      return { title: selectedLabel || "订单交付预警", ...commonIntro, rules: [variants[value] || variants["0"]], sortRules };
    }

    if (procurementReturnRankings.has(categoryIndex)) {
      return returnRanking.rule(procurementReturnRankings.get(categoryIndex));
    }

    if (categoryIndex === 5) {
      const variants = {
        "0": {
          scope: "自选品项目进度",
          detail: "按项目计划日期与实际完成状态判断。",
          metric: "未完成且超过计划日期",
          threshold: "触发延期预警"
        },
        "1": {
          scope: "选品任务",
          detail: "对比当前周期选品目标与实际完成数量。",
          metric: "实际完成选品数",
          threshold: "＜ 目标数量"
        }
      };
      return { title: selectedLabel || "自选品预警", ...commonIntro, rules: [variants[value] || variants["0"]] };
    }

    if (categoryIndex === 6) {
      return {
        title: "工作流程预警",
        ...commonIntro,
        rules: [{
          scope: "流程节点异常",
          detail: "按责任人汇总超时、资料不完整或尚未闭环的流程节点。",
          metric: "异常节点数量",
          threshold: "＞ 0 项"
        }]
      };
    }

    if (categoryIndex === 8) {
      return {
        title: procurementRiskCategories[8],
        sortRules: [
          "按合同到期日期从早到晚排列，已到期合同排在未到期合同之前。",
          "到期日期相同时，按合同台账的原有顺序展示。"
        ],
        introBefore: "按北京时间判断，",
        introEmphasis: "任一规则触发",
        introAfter: "即纳入列表。",
        rules: [
          {
            scope: "合同到期自动提醒",
            detail: `从合同截至日往前推 ${contractExpiryReminderMonths} 个自然月，遇到目标月份天数不足时取当月最后一天。`,
            metric: "提醒日",
            threshold: "到达即提醒"
          },
          {
            scope: "盖章回传黄灯",
            detail: `流程审批通过后 ${contractReturnDueDays} 个自然日内回传。`,
            metric: "尚未回传",
            threshold: `剩余 ${contractReturnWarningDays} 天以内`
          },
          {
            scope: "盖章回传红灯",
            metric: "尚未回传",
            threshold: `超过 ${contractReturnDueDays} 天`
          }
        ]
      };
    }

    return window.__PROCUREMENT_LOSS_RANKING__.rule();
  }

  const supplierRiskPreviews = new Map();

  function isProcurementNewMachineDelivery(card) {
    return getProcurementRiskFilterSelect(card)?.value !== "1";
  }

  function getProcurementNewMachineDeliveryDefinition({ start, cutoff }) {
    const items = [];
    for (const item of procurementRiskTop8Data[3].items) {
      let plannedQuantity = 0;
      let goodQuantity = 0;
      let goodStockQuantity = 0;
      const batches = item.newMachineBatches.filter(({ date }) => date >= start && date <= cutoff);
      for (const batch of batches) {
        plannedQuantity += batch.plannedQuantity;
        goodQuantity += batch.goodQuantity;
        goodStockQuantity += batch.goodStockQuantity;
      }
      if (plannedQuantity <= 0) continue;
      const deliveryRate = goodStockQuantity / plannedQuantity * 100;
      if (deliveryRate >= newMachineDeliveryMinimum) continue;
      const [, planLabel, goodLabel, rateLabel] = newMachineDeliveryLabels;
      items.push({
        ...item,
        newMachineBatches: batches,
        plannedQuantity,
        goodQuantity,
        goodStockQuantity,
        deliveryRate,
        metrics: [
          ...item.metrics,
          [planLabel, `${plannedQuantity.toLocaleString("zh-CN")} 件`],
          [goodLabel, `${goodQuantity.toLocaleString("zh-CN")} 件`],
          [rateLabel, `${deliveryRate.toFixed(1)}%`, "danger"]
        ]
      });
    }
    items.sort((left, right) => right.deliveryRate - left.deliveryRate);
    return { total: items.length, items, version: `${start}:${cutoff}` };
  }

  function getRefurbishedDeliveryRiskItems(bounds) {
    const { purchaseSkuAssessments } = window.__PB_MANAGEMENT_RUNTIME__.getRefurbishmentCycle(bounds);
    const [purchaseLabel, deliveredLabel, statusLabel, deadlineLabel] = refurbishedDeliveryLabels;
    const items = [];
    for (const order of purchaseSkuAssessments) {
      const { sku, number, product, purchasedUnits, deliveredUnits, completedAt, deadlineDate, overdueDays } = order;
      if (!sku || !number || overdueDays <= 0 || purchasedUnits <= 0) continue;

      const undeliveredUnits = purchasedUnits - deliveredUnits;
      const deliveryInProgress = !completedAt;
      const spuCode = refurbishedProductSpuCodes[product.code];
      const productItem = procurementRiskTop8Data[3].items.find((item) => item.spuCode === spuCode);
      const image = productItem?.media || (product.image ? { src: product.image } : "");
      items.push(riskItem(
        product.label,
        `SKU码：${sku}`,
        [
          [purchaseLabel, `${purchasedUnits.toLocaleString("zh-CN")} 件`],
          [deliveredLabel, `${deliveredUnits.toLocaleString("zh-CN")} 件`],
          [statusLabel, deliveryInProgress ? "交付中" : "交付完成", deliveryInProgress ? "warning" : "success"],
          [deadlineLabel, deadlineDate, "", `超期 ${overdueDays} 天`]
        ],
        image,
        "product-image",
        {
          sku, spuCode, ledgerSpuCode: product.code, purchaseNumber: number, overdueDays, purchasedUnits, deliveredUnits, undeliveredUnits,
          chain: productItem?.chain ?? product.chain, season: product.season
        }
      ));
    }
    return items.sort((a, b) => b.overdueDays - a.overdueDays || b.undeliveredUnits - a.undeliveredUnits
      || a.purchaseNumber.localeCompare(b.purchaseNumber) || a.sku.localeCompare(b.sku));
  }

  let refurbishedDeliveryPreview;
  function getProcurementRefurbishedDeliveryDefinition(bounds) {
    const version = `${bounds.start}:${bounds.end}:${bounds.cutoff}:${Math.floor(Date.now() / 60_000)}`;
    if (refurbishedDeliveryPreview?.version === version) return refurbishedDeliveryPreview;

    let items = getRefurbishedDeliveryRiskItems(bounds);
    const currentMonth = bounds.start === deliverySampleMonthStart && bounds.end.slice(0, 7) === bounds.start.slice(0, 7);
    if (currentMonth && !items.length) {
      // 月初的当期考核可能尚无延期记录，使用上月的演示台账展示案例。
      const previousMonth = new Date(`${bounds.start}T00:00:00Z`);
      previousMonth.setUTCMonth(previousMonth.getUTCMonth() - 1);
      const period = window.__PB_MANAGEMENT_RUNTIME__.getMetricPeriodRange({
        mode: "month",
        year: previousMonth.getUTCFullYear(),
        value: previousMonth.getUTCMonth() + 1
      });
      items = getRefurbishedDeliveryRiskItems(period);
    }

    refurbishedDeliveryPreview = { total: items.length, items, version };
    return refurbishedDeliveryPreview;
  }

  function ensureDeliveryRiskPeriod(card) {
    const head = card.querySelector(":scope > .rhead");
    if (head.querySelector(":scope > .pb-delivery-risk-period")) return;
    const controls = document.createElement("div");
    controls.className = "pb-delivery-risk-period";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "交付预警统计周期");
    head.insertBefore(controls, head.querySelector(":scope > .link"));
    deliveryRiskPeriod = window.__PB_MANAGEMENT_RUNTIME__.mountDeliveryRiskPeriod(controls, (period) => {
      deliveryRiskPeriod = period;
      renderProcurementRiskTop8(card, 3);
    }, deliveryRiskPeriod);
  }

  function filterDeliveryRiskSeason(items, season) {
    return season === "all" ? items : items.filter((item) => item.season === season);
  }

  function syncDeliveryRiskSeason(card, items) {
    const head = card.querySelector(":scope > .rhead");
    let group = head.querySelector(":scope > .pb-delivery-risk-seasons");
    if (!group) {
      group = document.createElement("div");
      group.className = "pb-risk-facet-group pb-risk-filter-divider pb-delivery-risk-seasons";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", "季品筛选");
      group.innerHTML = deliveryRiskSeasons.map((season) => `
        <button type="button" data-pb-delivery-risk-season="${season}">
          <span>${season === "all" ? "全部" : season}</span><b></b>
        </button>`).join("");
      head.insertBefore(group, head.querySelector(":scope > :is(.pb-risk-chain-group, .pb-delivery-risk-period)"));
      group.addEventListener("click", (event) => {
        const button = event.target.closest("[data-pb-delivery-risk-season]");
        if (!button || button.dataset.pbDeliveryRiskSeason === deliveryRiskSeason) return;
        deliveryRiskSeason = button.dataset.pbDeliveryRiskSeason;
        renderProcurementRiskTop8(card, 3);
      });
    }
    for (const button of group.querySelectorAll("[data-pb-delivery-risk-season]")) {
      const season = button.dataset.pbDeliveryRiskSeason;
      const count = String(filterDeliveryRiskSeason(items, season).length);
      const badge = button.querySelector("b");
      const pressed = String(season === deliveryRiskSeason);
      if (badge.textContent !== count) badge.textContent = count;
      if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed);
    }
    return filterDeliveryRiskSeason(items, deliveryRiskSeason);
  }

  function syncProcurementWarningPeriod(card, categoryIndex) {
    if (categoryIndex !== 0 && categoryIndex !== 1) return;
    const type = Number(getProcurementRiskFilterSelect(card)?.value);
    const key = categoryIndex === 0 ? supplierRiskDateKeys[type]
      : categoryIndex === 1 && window.__PROCUREMENT_COST_WARNING__?.usesCostAuditPeriod(type) ? "cost-" + type : "";
    const head = card.querySelector(":scope > .rhead");
    let host = head?.querySelector(":scope > .pb-warning-date-period");
    if (!key || !head) {
      host?.remove();
      return;
    }
    if (!host) {
      host = document.createElement("div");
      host.className = "pb-warning-date-period";
      host.setAttribute("role", "group");
      head.insertBefore(host, head.querySelector(":scope > .link"));
    }
    const { warningDatePeriods, mountWarningDatePeriod } = window.__PB_MANAGEMENT_RUNTIME__;
    return mountWarningDatePeriod(host, key, warningDatePeriods, () => renderProcurementRiskTop8(card, categoryIndex));
  }

  function getProcurementRiskDefinition(card, categoryIndex, warningPeriod) {
    if (categoryIndex === 3) {
      const bounds = window.__PB_MANAGEMENT_RUNTIME__.getMetricPeriodRange(deliveryRiskPeriod);
      return isProcurementNewMachineDelivery(card)
        ? getProcurementNewMachineDeliveryDefinition(bounds)
        : getProcurementRefurbishedDeliveryDefinition(bounds);
    }
    if (categoryIndex === 1) {
      const type = Number(getProcurementRiskFilterSelect(card)?.value || 0);
      const warnings = window.__PROCUREMENT_COST_WARNING__;
      return warnings?.getPreview(type, warningPeriod, warnings.materialPreviewQuery, warnings.materialPreviewMarket, true);
    }
    if (categoryIndex === 5) {
      const items = procurementRiskTop8Data[5].items;
      const selectionCount = getProcurementRiskFilterSelect(card)?.value === "1";
      const visibleItems = items.filter((item) => selectionCount
        ? item.subtitle === "选品数量未达计划"
        : item.subtitle !== "选品数量未达计划");
      return { total: visibleItems.length, items: visibleItems };
    }
    if (categoryIndex !== 0) return procurementRiskTop8Data[categoryIndex];
    const type = Number(getProcurementRiskFilterSelect(card)?.value) || 1;
    return getProcurementSupplierRiskPreview(type, warningPeriod);
  }

  function sortSupplierIntroductionRows(rows, direction = "desc") {
    return rows.sort((left, right) => {
      const days = direction === "asc" ? left.delayDays - right.delayDays : right.delayDays - left.delayDays;
      return days || Number(left.status === "已完成") - Number(right.status === "已完成");
    });
  }

  const supplierRiskDefaultSorts = {
    1: { sortKey: "delayDays", sortDirection: "desc" },
    2: { sortKey: "missingCount", sortDirection: "desc" },
    3: { sortKey: "currentStar", sortDirection: "asc" },
    4: { sortKey: "penaltyCount", sortDirection: "desc" },
    5: { sortKey: "qualificationExpiry", sortDirection: "desc" }
  };
  const supplierNameCollator = new Intl.Collator("zh-CN-u-co-pinyin", { sensitivity: "base", numeric: true });

  function sortProcurementSupplierRiskRows(rows, state) {
    if (!state.sortKey) return rows;
    if (state.sortKey === "delayDays") return sortSupplierIntroductionRows(rows, state.sortDirection);
    const value = {
      taskDelayDays: (row) => row.delayedTasks.length ? Math.max(...row.delayedTasks.map(({ delayDays }) => delayDays)) : null,
      planStart: (row) => row.planStart,
      planEnd: (row) => row.planEnd,
      missingCount: (row) => row.missingDocuments.length,
      currentStar: (row) => Number.parseFloat(row.currentStar),
      qualificationExpiry: (row) => procurementQualificationOverdueDays(row.qualificationExpiry),
      penaltyCount: (row) => row.penaltyTypes.length,
      litigationCount: (row) => row.litigationTypes.length
    }[state.sortKey];
    if (!value) return rows;
    const empty = (candidate) => candidate === null || candidate === undefined || candidate === "—" || Number.isNaN(candidate);
    const direction = state.sortDirection === "asc" ? 1 : -1;
    return rows.sort((left, right) => {
      const leftValue = value(left);
      const rightValue = value(right);
      if (empty(leftValue) !== empty(rightValue)) return empty(leftValue) ? 1 : -1;
      if (state.sortKey === "currentStar" && (leftValue === rightValue || empty(leftValue))) {
        return supplierNameCollator.compare(left.supplierName, right.supplierName);
      }
      if (empty(leftValue)) return 0;
      const result = typeof leftValue === "number" && typeof rightValue === "number"
        ? leftValue - rightValue
        : String(leftValue).localeCompare(String(rightValue), "zh-CN");
      return result * direction;
    });
  }

  function getProcurementSupplierRiskPreview(type, period) {
    const cached = supplierRiskDateKeys[type] ? null : supplierRiskPreviews.get(type);
    if (cached) return cached;
    const rows = sortProcurementSupplierRiskRows(buildProcurementSupplierRiskRows(type, period), supplierRiskDefaultSorts[type]);
    const items = rows.map((row) => ({
      ...row.previewItem,
      chain: row.chain,
      supplierRow: row
    }));
    const preview = { total: rows.length, items };
    if (!supplierRiskDateKeys[type]) supplierRiskPreviews.set(type, preview);
    return preview;
  }

  function syncProcurementMaterialRiskFilters(card, head, visible) {
    const existing = head?.querySelector(":scope > .pb-material-risk-filters");
    if (!visible) {
      existing?.remove();
      return;
    }
    if (!head || existing) return;
    const warnings = window.__PROCUREMENT_COST_WARNING__;
    const field = document.createElement("div");
    field.className = "pb-material-risk-filters";
    field.innerHTML = `<div class="cw-material-market-tabs" role="group" aria-label="行情分类"></div>
    <div class="pb-material-risk-search ui-search-field unified-input-group ui-business-search">
      <input type="search" class="ui-search-input" autocomplete="off" data-pb-material-risk-query
        placeholder="搜索品名 / 地区或市场" aria-label="搜索品名或地区市场">
      <button type="button" class="ui-search-clear" aria-label="清空物料搜索">×</button>
    </div>`;
    const search = field.querySelector("input");
    const clear = field.querySelector(".ui-search-clear");
    search.value = warnings.materialPreviewQuery;
    clear.hidden = !search.value;
    let timer;
    const render = () => {
      if (field.isConnected && getProcurementRiskFilterSelect(card)?.value === "4") renderProcurementRiskTop8(card, 1);
    };
    warnings.mountMaterialQuoteMarketTabs(field.querySelector(".cw-material-market-tabs"), warnings.materialPreviewMarket, next => {
      warnings.materialPreviewMarket = next;
      clearTimeout(timer);
      render();
    });
    const apply = (immediate = false) => {
      warnings.materialPreviewQuery = search.value;
      clear.hidden = !search.value;
      clearTimeout(timer);
      if (immediate) render();
      else timer = setTimeout(render, 220);
    };
    search.addEventListener("compositionstart", () => clearTimeout(timer));
    search.addEventListener("compositionend", () => apply());
    search.addEventListener("input", (event) => { if (!event.isComposing) apply(); });
    search.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        apply(true);
      }
    });
    clear.addEventListener("click", () => {
      search.value = "";
      apply(true);
      search.focus({ preventScroll: true });
    });
    head.insertBefore(field, head.querySelector(":scope > .link"));
  }

  function syncProcurementRiskHeaderChain(card, categoryIndex, items) {
    if (!(categoryIndex in riskChainSelections)) return "all";
    const head = card.querySelector(":scope > .rhead");
    const material = categoryIndex === 1 && getProcurementRiskFilterSelect(card)?.value === "4";
    if (categoryIndex === 1) syncProcurementMaterialRiskFilters(card, head, material);
    if (material) {
      head?.querySelector(":scope > [data-pb-risk-chain-group]")?.remove();
      return "all";
    }
    const selected = riskChainSelections[categoryIndex];
    mountRiskChainGroup(head, riskChainCounts(items), selected, (value) => {
      riskChainSelections[categoryIndex] = value;
      if (categoryIndex === 1) window.__PROCUREMENT_COST_WARNING__?.selectChain(value);
      renderProcurementRiskTop8(card, categoryIndex);
    }, head.querySelector(categoryIndex === 3 ? ":scope > .pb-delivery-risk-period" : ":scope > .pb-warning-date-period, :scope > .link"));
    return selected;
  }

  function getProcurementRiskSourceRows(card) {
    return [...card.children].filter((child) => child.matches?.(".pb-risk-row, .sw-rank-row, .riskline"));
  }

  function getProcurementRiskImagePool() {
    const images = [...view.querySelectorAll("#pb-risk img.risk-thumb, #pb-risk .sw-rank-row img, #pb-risk img.rp-preview-image")];
    return [...new Set(images.map((image) => image.currentSrc || image.src).filter(Boolean))];
  }

  function resolveProcurementProductSampleKey(item) {
    const explicitKey = typeof item?.media === "string" && item.mediaKind === "product-sample"
      ? item.media
      : item?.media && typeof item.media === "object"
      ? item.media.fallback
      : "";
    if (explicitKey && window.__PRODUCT_SAMPLE_IMAGES__?.[explicitKey]) return explicitKey;
    const text = `${item?.title || ""} ${item?.subtitle || ""}`;
    if (/挂烫|熨烫|蒸汽|衣物护理/.test(text)) return "garment";
    if (/牙刷|美容|修剪|剃须|鼻毛|润眼|雾化|按摩|个护/.test(text)) return "personal";
    if (/取暖|暖风|水暖|电暖|暖器/.test(text)) return "heater";
    if (/吸尘|除螨|洗地|扫地|清洁/.test(text)) return "vacuum";
    if (/风扇|循环扇|塔扇|落地扇/.test(text)) return "fan";
    return "kitchen";
  }

  function createProcurementRiskMedia(item, sourceRow, categoryIndex, itemIndex, imagePool) {
    const media = document.createElement("span");
    media.className = `pb-risk-data-media${item.mediaKind === "person" ? " is-person" : ""}`;
    const sourceImage = sourceRow?.querySelector("img");
    const pooledImage = imagePool.length
      ? imagePool[(categoryIndex * 8 + itemIndex) % imagePool.length]
      : "";
    const exactProductImage = item.mediaKind === "product-image" && item.media && typeof item.media === "object"
      ? item.media
      : null;
    const isProductMedia = ["product", "product-pool", "product-sample", "product-image"].includes(item.mediaKind);
    const sampleKey = isProductMedia ? resolveProcurementProductSampleKey(item) : "";
    const sampleSource = sampleKey ? window.__PRODUCT_SAMPLE_IMAGES__?.[sampleKey] || "" : "";
    const preferredImage = categoryIndex === 1 || categoryIndex === 3 ? exactProductImage?.src : "";
    const imageSource = preferredImage || sampleSource
      || (exactProductImage
      ? exactProductImage.src
      : item.mediaKind === "product-sample"
      ? window.__PRODUCT_SAMPLE_IMAGES__?.[item.media] || ""
      : item.mediaKind === "product-pool"
      ? pooledImage || sourceImage?.currentSrc || sourceImage?.src || ""
      : sourceImage?.currentSrc || sourceImage?.src
      || (item.mediaKind === "product" && imagePool.length
        ? pooledImage
        : ""));
    if (imageSource) {
      const image = document.createElement("img");
      image.src = imageSource;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      if (sampleKey && !preferredImage) image.dataset.productSampleKey = sampleKey;
      if (exactProductImage) {
        image.dataset.productExactImage = String(Boolean(preferredImage || !sampleSource) && !exactProductImage.isReference);
      }
      if (categoryIndex === 3) {
        image.dataset.pbDeliveryThumbnail = "";
        if (exactProductImage?.isReference) image.title = "同类产品参考图";
      } else {
        image.addEventListener("error", () => {
          const fallbackKey = sampleKey || exactProductImage?.fallback;
          const fallbackSource = fallbackKey ? window.__PRODUCT_SAMPLE_IMAGES__?.[fallbackKey] : "";
          if (fallbackSource && image.dataset.productFallbackApplied !== "true") {
            image.dataset.productFallbackApplied = "true";
            image.dataset.productExactImage = "false";
            image.dataset.productSampleKey = fallbackKey;
            image.src = fallbackSource;
            return;
          }
          image.remove();
          media.textContent = item.title.trim().slice(0, 1) || "产";
        });
      }
      media.append(image);
    } else {
      media.textContent = item.media || item.title.trim().slice(0, 1) || "险";
    }
    return media;
  }

  let procurementMissingDocumentsActiveTrigger = null;
  let procurementMissingDocumentsCloseTimer = 0;

  function getProcurementMissingDocumentsTooltip() {
    let tooltip = document.getElementById("pb-supplier-missing-documents-tooltip");
    if (tooltip) return tooltip;
    tooltip = document.createElement("div");
    tooltip.id = "pb-supplier-missing-documents-tooltip";
    tooltip.className = "pb-supplier-missing-documents-tooltip";
    tooltip.setAttribute("role", "tooltip");
    tooltip.hidden = true;
    tooltip.addEventListener("mouseenter", () => clearTimeout(procurementMissingDocumentsCloseTimer));
    tooltip.addEventListener("mouseleave", () => {
      procurementMissingDocumentsCloseTimer = window.setTimeout(hideProcurementMissingDocumentsTooltip, 120);
    });
    document.body.append(tooltip);
    document.addEventListener("pointerdown", (event) => {
      if (!tooltip.hidden && !tooltip.contains(event.target) && !procurementMissingDocumentsActiveTrigger?.contains(event.target)) {
        hideProcurementMissingDocumentsTooltip();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") hideProcurementMissingDocumentsTooltip();
    });
    document.addEventListener("scroll", (event) => {
      if (!tooltip.hidden && !tooltip.contains(event.target)) hideProcurementMissingDocumentsTooltip();
    }, true);
    return tooltip;
  }

  function hideProcurementMissingDocumentsTooltip() {
    clearTimeout(procurementMissingDocumentsCloseTimer);
    const tooltip = document.getElementById("pb-supplier-missing-documents-tooltip");
    if (tooltip) tooltip.hidden = true;
    procurementMissingDocumentsActiveTrigger?.removeAttribute("aria-describedby");
    if (procurementMissingDocumentsActiveTrigger?.hasAttribute("aria-expanded")) procurementMissingDocumentsActiveTrigger.setAttribute("aria-expanded", "false");
    procurementMissingDocumentsActiveTrigger = null;
  }

  function positionProcurementMissingDocumentsTooltip(trigger, tooltip) {
    const anchor = trigger.getBoundingClientRect();
    const panel = tooltip.getBoundingClientRect();
    tooltip.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - panel.width - 8))}px`;
    tooltip.style.top = `${anchor.bottom + panel.height + 8 <= innerHeight ? anchor.bottom + 8 : Math.max(8, anchor.top - panel.height - 8)}px`;
  }

  function showProcurementMissingDocumentsTooltip(trigger, supplierName, documents, contentHeading = "缺失内容") {
    clearTimeout(procurementMissingDocumentsCloseTimer);
    const tooltip = getProcurementMissingDocumentsTooltip();
    procurementMissingDocumentsActiveTrigger?.removeAttribute("aria-describedby");
    if (procurementMissingDocumentsActiveTrigger?.hasAttribute("aria-expanded")) procurementMissingDocumentsActiveTrigger.setAttribute("aria-expanded", "false");
    procurementMissingDocumentsActiveTrigger = trigger;
    tooltip.classList.remove("is-legal-records", "is-litigation-records");
    tooltip.setAttribute("role", "tooltip");
    tooltip.removeAttribute("aria-label");
    tooltip.replaceChildren();
    const table = document.createElement("table");
    const thead = table.createTHead();
    const header = thead.insertRow();
    ["序号", contentHeading].forEach((label) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      header.append(cell);
    });
    const tbody = table.createTBody();
    documents.forEach((documentName, index) => {
      const row = tbody.insertRow();
      row.insertCell().textContent = String(index + 1).padStart(2, "0");
      row.insertCell().textContent = documentName;
    });
    tooltip.append(table);
    tooltip.hidden = false;
    trigger.setAttribute("aria-describedby", tooltip.id);
    positionProcurementMissingDocumentsTooltip(trigger, tooltip);
  }

  function showProcurementLegalRiskTablePopover(trigger, supplierName, label, records) {
    clearTimeout(procurementMissingDocumentsCloseTimer);
    const tooltip = getProcurementMissingDocumentsTooltip();
    procurementMissingDocumentsActiveTrigger?.removeAttribute("aria-describedby");
    if (procurementMissingDocumentsActiveTrigger?.hasAttribute("aria-expanded")) procurementMissingDocumentsActiveTrigger.setAttribute("aria-expanded", "false");
    procurementMissingDocumentsActiveTrigger = trigger;
    const isPenalty = label === "行政处罚";
    tooltip.classList.add("is-legal-records");
    tooltip.classList.toggle("is-litigation-records", !isPenalty);
    tooltip.setAttribute("role", "dialog");
    const title = isPenalty ? "处罚记录" : "法律诉讼记录";
    tooltip.setAttribute("aria-label", `${supplierName}${title}`);
    const heading = document.createElement("h4");
    heading.className = "pb-legal-records-title";
    heading.textContent = title;
    const table = document.createElement("table");
    table.className = `pb-legal-records-table ${isPenalty ? "is-penalty" : "is-litigation"}`;
    const columns = isPenalty
      ? [["行政处罚", "type"], ["违法原因（事由）", "reason"], ["处罚时间", "date"], ["决定书文号", "documentNo"], ["处罚内容", "content"], ["罚款金额（元）", "fine"], ["执行状态", "status"]]
      : [["法律诉讼", "type"], ["纠纷事由", "reason"], ["立案/判决时间", "date"], ["涉事方", "party"], ["案件状态", "status"]];
    const header = table.createTHead().insertRow();
    columns.forEach(([headingText]) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = headingText;
      header.append(cell);
    });
    const body = table.createTBody();
    records.forEach((record) => {
      const row = body.insertRow();
      columns.forEach(([, key]) => { row.insertCell().textContent = record[key] || "—"; });
    });
    tooltip.replaceChildren(heading, table);
    tooltip.hidden = false;
    trigger.setAttribute("aria-describedby", tooltip.id);
    trigger.setAttribute("aria-expanded", "true");
    positionProcurementMissingDocumentsTooltip(trigger, tooltip);
  }

  function createProcurementMissingDocumentsTrigger(supplierName, documents, previewLimit = 0) {
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "pb-supplier-missing-documents-trigger";
    trigger.setAttribute("aria-label", `查看${supplierName}缺失的${documents.length}项资料`);
    const count = document.createElement("strong");
    count.textContent = previewLimit ? `共缺失 ${documents.length} 项` : `${documents.length} 项`;
    const viewLabel = document.createElement("span");
    viewLabel.textContent = "查看";
    if (previewLimit) {
      trigger.classList.add("is-list-preview");
      const preview = document.createElement("span");
      preview.className = "pb-supplier-missing-preview";
      preview.textContent = documents.slice(0, previewLimit).join("、") + (documents.length > previewLimit ? "…" : "");
      const summary = document.createElement("span");
      summary.className = "pb-supplier-missing-summary";
      summary.append(count, viewLabel);
      trigger.append(preview, summary);
    } else {
      trigger.append(count, viewLabel);
    }
    trigger.addEventListener("mouseenter", () => showProcurementMissingDocumentsTooltip(trigger, supplierName, documents));
    trigger.addEventListener("mouseleave", () => {
      procurementMissingDocumentsCloseTimer = window.setTimeout(hideProcurementMissingDocumentsTooltip, 120);
    });
    trigger.addEventListener("focus", () => showProcurementMissingDocumentsTooltip(trigger, supplierName, documents));
    trigger.addEventListener("blur", () => {
      procurementMissingDocumentsCloseTimer = window.setTimeout(hideProcurementMissingDocumentsTooltip, 120);
    });
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      showProcurementMissingDocumentsTooltip(trigger, supplierName, documents);
    });
    return trigger;
  }

  function createProcurementLegalRiskCountTrigger(supplierName, label, contents) {
    if (!contents.length) {
      const zero = document.createElement("span");
      zero.className = "pb-legal-risk-zero";
      zero.textContent = "0 项";
      return zero;
    }
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "pb-supplier-missing-documents-trigger pb-legal-risk-trigger";
    trigger.setAttribute("aria-label", `查看${supplierName}${contents.length}项${label}`);
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    const count = document.createElement("strong");
    count.textContent = `${contents.length} 项`;
    const view = document.createElement("span");
    view.textContent = "查看";
    trigger.append(count, view);
    const show = () => showProcurementLegalRiskTablePopover(trigger, supplierName, label, contents);
    trigger.addEventListener("mouseenter", show);
    trigger.addEventListener("focus", show);
    trigger.addEventListener("mouseleave", () => {
      procurementMissingDocumentsCloseTimer = window.setTimeout(hideProcurementMissingDocumentsTooltip, 120);
    });
    trigger.addEventListener("blur", () => {
      procurementMissingDocumentsCloseTimer = window.setTimeout(hideProcurementMissingDocumentsTooltip, 120);
    });
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      show();
    });
    return trigger;
  }

  let procurementRelatedProjectTrigger = null;
  let procurementRelatedProjectCloseTimer = 0;

  function hideProcurementRelatedProjectsTooltip() {
    clearTimeout(procurementRelatedProjectCloseTimer);
    const tooltip = document.getElementById("pb-related-project-tooltip");
    if (tooltip) tooltip.hidden = true;
    procurementRelatedProjectTrigger?.removeAttribute("aria-describedby");
    procurementRelatedProjectTrigger = null;
  }

  function getProcurementRelatedProjectsTooltip() {
    let tooltip = document.getElementById("pb-related-project-tooltip");
    if (tooltip) return tooltip;
    tooltip = document.createElement("div");
    tooltip.id = "pb-related-project-tooltip";
    tooltip.className = "pb-related-project-tooltip";
    tooltip.setAttribute("role", "tooltip");
    tooltip.hidden = true;
    tooltip.addEventListener("mouseenter", () => clearTimeout(procurementRelatedProjectCloseTimer));
    tooltip.addEventListener("mouseleave", () => {
      procurementRelatedProjectCloseTimer = window.setTimeout(hideProcurementRelatedProjectsTooltip, 120);
    });
    document.body.append(tooltip);
    document.addEventListener("pointerdown", (event) => {
      if (!tooltip.hidden && !tooltip.contains(event.target) && !procurementRelatedProjectTrigger?.contains(event.target)) {
        hideProcurementRelatedProjectsTooltip();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") hideProcurementRelatedProjectsTooltip();
    });
    document.addEventListener("scroll", (event) => {
      if (!tooltip.hidden && !tooltip.contains(event.target)) hideProcurementRelatedProjectsTooltip();
    }, true);
    return tooltip;
  }

  function showProcurementRelatedProjectsTooltip(trigger, projects) {
    if (!projects.length) return;
    clearTimeout(procurementRelatedProjectCloseTimer);
    const tooltip = getProcurementRelatedProjectsTooltip();
    procurementRelatedProjectTrigger?.removeAttribute("aria-describedby");
    procurementRelatedProjectTrigger = trigger;
    const title = document.createElement("strong");
    title.textContent = `关联项目（${projects.length}）`;
    const list = document.createElement("ul");
    projects.forEach((project) => {
      const item = document.createElement("li");
      item.textContent = project;
      list.append(item);
    });
    tooltip.replaceChildren(title, list);
    tooltip.hidden = false;
    trigger.setAttribute("aria-describedby", tooltip.id);
    const anchor = trigger.getBoundingClientRect();
    const panel = tooltip.getBoundingClientRect();
    tooltip.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - panel.width - 8))}px`;
    tooltip.style.top = `${anchor.bottom + panel.height + 8 <= innerHeight ? anchor.bottom + 8 : Math.max(8, anchor.top - panel.height - 8)}px`;
  }

  function createProcurementRelatedProjectsTrigger(row) {
    const projects = row.relatedProjects || [];
    if (!projects.length) return document.createTextNode("—");
    const content = projects.join("、");
    const characters = Array.from(content);
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "pb-related-project-trigger";
    trigger.textContent = characters.length > 15 ? `${characters.slice(0, 15).join("")}...` : content;
    trigger.setAttribute("aria-label", `查看${row.supplierName}关联的${projects.length}个项目`);
    trigger.addEventListener("mouseenter", () => showProcurementRelatedProjectsTooltip(trigger, projects));
    trigger.addEventListener("mouseleave", () => {
      procurementRelatedProjectCloseTimer = window.setTimeout(hideProcurementRelatedProjectsTooltip, 120);
    });
    trigger.addEventListener("focus", () => showProcurementRelatedProjectsTooltip(trigger, projects));
    trigger.addEventListener("blur", () => {
      procurementRelatedProjectCloseTimer = window.setTimeout(hideProcurementRelatedProjectsTooltip, 120);
    });
    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      showProcurementRelatedProjectsTooltip(trigger, projects);
    });
    return trigger;
  }

  function appendProcurementDeliveryOverdue(container, text) {
    const note = document.createElement("span");
    note.className = "pb-delivery-overdue-note";
    note.textContent = text;
    container.classList.add("pb-delivery-deadline");
    container.append(" ", note);
  }

  function appendDeliveryPurchaseNumber(container, item) {
    if (!item.purchaseNumber) return;
    const code = document.createElement("small");
    code.textContent = `采购单编码：${item.purchaseNumber}`;
    container.append(code);
  }

  function createProcurementRiskDataCard(card, item, categoryIndex, itemIndex, sourceRows, imagePool) {
    const supplierTabValue = categoryIndex === 0 ? Number(getProcurementRiskFilterSelect(card)?.value) : 0;
    const supplierIntroduction = supplierTabValue === 1;
    const supplierMissing = supplierTabValue === 2;
    const supplierPoor = supplierTabValue === 3;
    const supplierLegal = supplierTabValue === 4;
    const supplierQualification = supplierTabValue === 5;
    const supplierRow = item.supplierRow;
    const introductionRow = supplierIntroduction ? supplierRow : null;
    const isDelivery = categoryIndex === 3;
    const hasNestedActions = supplierMissing || supplierLegal;
    const entry = document.createElement(isDelivery ? "article" : hasNestedActions ? "div" : "button");
    if (hasNestedActions) {
      entry.setAttribute("role", "button");
      entry.tabIndex = 0;
    } else if (!isDelivery) {
      entry.type = "button";
    }
    entry.className = `pb-risk-data-card${["product-pool", "product-sample", "product-image"].includes(item.mediaKind) ? " is-product-risk" : ""}${isDelivery ? " is-delivery-risk" : ""}${item.sku ? " is-refurbished-delivery" : ""}${supplierIntroduction ? " is-supplier-introduction" : ""}${supplierMissing ? " is-supplier-missing" : ""}${supplierPoor ? " is-supplier-poor" : ""}${supplierLegal ? " is-supplier-legal" : ""}${supplierQualification ? " is-supplier-qualification" : ""}`;
    entry.dataset.pbRiskTop8Item = String(itemIndex);
    if (!isDelivery) entry.setAttribute("aria-label", `查看${item.title}预警详情`);

    const head = document.createElement("span");
    head.className = "pb-risk-data-card-head";
    const rank = document.createElement("span");
    rank.className = "pb-risk-data-rank";
    rank.textContent = String(itemIndex + 1).padStart(2, "0");
    const copy = document.createElement("span");
    copy.className = "pb-risk-data-copy";
    const title = document.createElement("strong");
    title.textContent = item.title;
    const subtitle = document.createElement("small");
    if (introductionRow) subtitle.dataset.dateRaw = "";
    subtitle.textContent = introductionRow
      ? `计划开始-计划结束：${introductionRow.planStart}——${introductionRow.planEnd}`
      : item.subtitle;
    if (introductionRow) subtitle.title = subtitle.textContent;
    copy.append(title);
    if ([2, 3, 4, 5].includes(supplierTabValue)) {
      copy.append(createProcurementSupplierStarRating(supplierRow?.starCount));
    }
    if (![2, 3, 4, 5].includes(supplierTabValue)) copy.append(subtitle);
    if (isDelivery) appendDeliveryPurchaseNumber(copy, item);
    head.append(
      rank,
      createProcurementRiskMedia(item, [0, 1, 3].includes(categoryIndex) ? null : sourceRows[itemIndex], categoryIndex, itemIndex, imagePool),
      copy
    );
    if (!isDelivery) {
      const detail = document.createElement("span");
      detail.className = "pb-risk-data-detail";
      detail.textContent = "详情 ›";
      head.append(detail);
    } else if (item.newMachineBatches) {
      head.classList.add("has-delivery-action");
      head.append(createNewMachineDeliveryAction(item, true));
    }

    const metrics = document.createElement("span");
    metrics.className = "pb-risk-data-metrics";
    const cardMetrics = introductionRow
      ? [
          ["整体延期", `${introductionRow.delayDays} 天`],
          ["引入流程进度", introductionRow.status],
          ["责任采购", introductionRow.buyer]
        ]
      : supplierQualification
      ? [item.metrics[0], item.metrics[1], ["状态", supplierRow?.supplierStatus || "—"], ["引入类型", supplierRow?.supplierType || "—"], item.metrics[2]]
      : supplierPoor
      ? item.metrics.slice(0, 4)
      : supplierLegal
      ? item.metrics.slice(0, 5)
      : categoryIndex === 3
      ? item.metrics.slice(0, 5)
      : item.metrics.slice(0, supplierMissing ? 4 : 3);
    cardMetrics.forEach(([label, value, tone, progressHint]) => {
      const metric = document.createElement("span");
      const numericValue = Number.parseFloat(String(value).replace(/[^\d.-]/g, ""));
      const normalizedTone = supplierQualification && ["到期资质", "到期日期"].includes(label)
        ? ""
        : supplierIntroduction && label === "引入流程进度"
        ? (value === "已完成" ? "success" : "danger")
        : label.includes("延期") && Number.isFinite(numericValue) && numericValue > 0
        ? "danger"
        : tone;
      const inlineDeliveryHint = item.purchaseNumber && label === refurbishedDeliveryLabels.at(-1) && progressHint;
      const belowValueHint = progressHint && !inlineDeliveryHint;
      metric.className = `pb-risk-data-metric${normalizedTone ? ` is-${normalizedTone}` : ""}${belowValueHint ? " has-progress-hint" : ""}`;
      const metricLabel = document.createElement("small");
      metricLabel.textContent = supplierMissing && label === "类型" ? "引入类型" : label;
      if (supplierMissing && label === "缺失资料") {
        metric.append(metricLabel, createProcurementMissingDocumentsTrigger(item.title, item.missingDocuments || []));
        metrics.append(metric);
        return;
      }
      if (supplierLegal && ["行政处罚", "法律诉讼"].includes(label)) {
        const contents = label === "行政处罚" ? item.penaltyTypes || [] : item.litigationTypes || [];
        metric.append(metricLabel, createProcurementLegalRiskCountTrigger(item.title, label, contents));
        metrics.append(metric);
        return;
      }
      if ((supplierMissing || supplierPoor || supplierQualification || supplierLegal) && label === "状态") {
        const chip = document.createElement("span");
        chip.className = `pb-supplier-status-chip ${value === "已储备" ? "is-reserved" : value === "已准入" ? "is-admitted" : "is-cooperating"}`;
        chip.textContent = procurementSupplierStatusLabel(value);
        metric.append(metricLabel, chip);
        metrics.append(metric);
        return;
      }
      const metricValue = document.createElement("strong");
      metricValue.textContent = value;
      if (supplierQualification && label === "到期日期") {
        appendProcurementQualificationOverdue(metricValue, supplierRow?.qualificationExpiry || value);
      }
      if (inlineDeliveryHint) appendProcurementDeliveryOverdue(metricValue, progressHint);
      metricValue.title = metricValue.textContent;
      metric.append(metricLabel, metricValue);
      if (supplierQualification && label === "到期资质") appendProcurementSupplierQualificationCertificate(metric, supplierRow);
      if (belowValueHint) {
        const hint = document.createElement("em");
        hint.textContent = progressHint;
        hint.title = progressHint;
        metric.append(hint);
      }
      metrics.append(metric);
    });
    entry.append(head, metrics);
    if (introductionRow) {
      const taskSection = document.createElement("span");
      taskSection.className = "pb-supplier-delay-primary";
      const taskLabel = document.createElement("small");
      taskLabel.textContent = "延期任务";
      taskSection.append(taskLabel, createProcurementSupplierDelayedTasks(introductionRow.delayedTasks));
      entry.append(taskSection);
    }
    if (isDelivery) return entry;

    entry.addEventListener("click", () => {
      if (supplierRow) {
        hideProcurementMissingDocumentsTooltip();
        openProcurementSupplierDetail(supplierRow, false);
        return;
      }
      if (item.openDetail) {
        item.openDetail();
        return;
      }
      const source = getProcurementRiskSourceRows(card)[itemIndex];
      if (source) source.click();
      else card.querySelector(":scope > .rhead > .link")?.click();
    });
    if (hasNestedActions) entry.addEventListener("keydown", (event) => {
      if (event.target !== entry || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      entry.click();
    });
    return entry;
  }

  function syncProcurementRiskFilterSwitch(group, select) {
    if (!group || !select) return;
    group.querySelectorAll("[data-pb-risk-filter-value]").forEach((button) => {
      const selected = button.dataset.pbRiskFilterValue === select.value;
      if (button.getAttribute("aria-pressed") !== String(selected)) button.setAttribute("aria-pressed", String(selected));
      if (button.tabIndex !== (selected ? 0 : -1)) button.tabIndex = selected ? 0 : -1;
    });
  }

  function placeProcurementRiskRuleTooltip(trigger, tooltip) {
    const triggerBox = trigger.getBoundingClientRect();
    const above = triggerBox.top - 17;
    const below = window.innerHeight - triggerBox.bottom - 17;
    tooltip.style.maxHeight = Math.max(above, below, 100) + "px";
    const tooltipBox = tooltip.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - tooltipBox.width - 8, triggerBox.left - 8));
    const top = tooltipBox.height <= below || below >= above
      ? triggerBox.bottom + 9
      : Math.max(8, triggerBox.top - tooltipBox.height - 9);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function getProcurementRiskRuleTooltip() {
    let tooltip = document.getElementById("pb-risk-rule-tooltip");
    if (tooltip) return tooltip;
    tooltip = document.createElement("div");
    tooltip.id = "pb-risk-rule-tooltip";
    tooltip.className = "metric-tooltip metric-tooltip-card pb-risk-rule-tooltip";
    tooltip.setAttribute("role", "tooltip");
    tooltip.setAttribute("data-preserve-terms", "");
    tooltip.hidden = true;
    document.body.append(tooltip);
    return tooltip;
  }

  function appendProcurementRiskSortRules(tooltip, rules) {
    if (!rules?.length) return;
    const group = document.createElement("section");
    group.className = "metric-rule-section pb-risk-sort";
    const title = document.createElement("h4");
    title.textContent = "排序规则";
    const list = document.createElement("ol");
    for (const rule of rules) {
      const item = document.createElement("li");
      item.textContent = rule;
      list.append(item);
    }
    group.append(title, list);
    tooltip.append(group);
  }

  function renderProcurementRiskRuleTooltip(trigger, tooltip) {
    const { pbRiskRuleCategory, pbRiskRuleValue, pbRiskRuleLabel } = trigger.dataset;
    const categoryIndex = Number(pbRiskRuleCategory);
    const contentDefinition = getProcurementRiskRuleContent(categoryIndex, pbRiskRuleValue, pbRiskRuleLabel);
    tooltip.replaceChildren();

    const section = document.createElement("section");
    section.className = "metric-rule-section pb-risk-rule-section";
    const title = document.createElement("h4");
    title.textContent = contentDefinition.title;
    const intro = document.createElement("p");
    intro.className = "pb-risk-rule-intro";
    if (contentDefinition.note) {
      intro.textContent = contentDefinition.note;
    } else {
      intro.append(contentDefinition.introBefore);
      const emphasis = document.createElement("strong");
      emphasis.textContent = contentDefinition.introEmphasis;
      intro.append(emphasis, contentDefinition.introAfter);
    }
    section.append(title, intro);
    if (contentDefinition.condition) {
      const conditions = document.createElement("ul");
      const item = document.createElement("li");
      item.textContent = contentDefinition.condition;
      if (contentDefinition.subcondition) {
        const sublist = document.createElement("ul");
        sublist.className = "metric-rule-sublist";
        const threshold = document.createElement("li");
        threshold.textContent = contentDefinition.subcondition;
        sublist.append(threshold);
        item.append(sublist);
      }
      conditions.append(item);
      section.append(conditions);
      const notes = contentDefinition.detail ? [contentDefinition.detail] : contentDefinition.periods || [];
      for (const text of notes) {
        const note = document.createElement("p");
        note.textContent = text;
        section.append(note);
      }
    }

    const list = document.createElement("ol");
    list.className = "pb-risk-rule-list";
    contentDefinition.rules?.forEach((rule, index) => {
      const item = document.createElement("li");
      item.className = "pb-risk-rule-item";
      const number = document.createElement("span");
      number.className = "pb-risk-rule-index";
      number.textContent = String(index + 1).padStart(2, "0");

      const content = document.createElement("div");
      if (rule.scope) {
        const scope = document.createElement("strong");
        scope.className = "pb-risk-rule-scope";
        scope.textContent = rule.scope;
        content.append(scope);
      }
      if (rule.detail) {
        const detail = document.createElement("small");
        detail.className = "pb-risk-rule-detail";
        detail.textContent = rule.detail;
        content.append(detail);
      }
      const condition = document.createElement("div");
      condition.className = "pb-risk-rule-condition";
      const metric = document.createElement("span");
      metric.className = "pb-risk-rule-metric";
      metric.textContent = rule.metric;
      const threshold = document.createElement("b");
      threshold.className = "pb-risk-rule-threshold";
      threshold.textContent = rule.threshold;
      condition.append(metric, threshold);
      content.append(condition);
      item.append(number, content);
      list.append(item);
    });
    if (list.childElementCount) section.append(list);
    tooltip.append(section);
    appendProcurementRiskSortRules(tooltip, contentDefinition.sortRules);
    tooltip.scrollTop = 0;
  }

  function clearProcurementRiskRuleTooltipCloseTimer() {
    window.clearTimeout(procurementRiskRuleTooltipCloseTimer);
    procurementRiskRuleTooltipCloseTimer = 0;
  }

  function showProcurementRiskRuleTooltip(trigger) {
    if (!trigger?.isConnected) return;
    clearProcurementRiskRuleTooltipCloseTimer();
    const legacyTooltip = document.getElementById("metric-tooltip");
    if (legacyTooltip && trigger.getAttribute("aria-describedby") === legacyTooltip.id) {
      legacyTooltip.hidden = true;
      trigger.removeAttribute("aria-describedby");
    }
    if (procurementRiskRuleTooltipTrigger && procurementRiskRuleTooltipTrigger !== trigger) {
      procurementRiskRuleTooltipTrigger.removeAttribute("aria-describedby");
    }
    procurementRiskRuleTooltipTrigger = trigger;

    const tooltip = getProcurementRiskRuleTooltip();
    renderProcurementRiskRuleTooltip(trigger, tooltip);
    trigger.setAttribute("aria-describedby", tooltip.id);
    tooltip.hidden = false;
    placeProcurementRiskRuleTooltip(trigger, tooltip);
  }

  function hideProcurementRiskRuleTooltip() {
    clearProcurementRiskRuleTooltipCloseTimer();
    const trigger = procurementRiskRuleTooltipTrigger;
    const tooltip = document.getElementById("pb-risk-rule-tooltip");
    trigger?.removeAttribute("aria-describedby");
    if (tooltip) tooltip.hidden = true;
    procurementRiskRuleTooltipTrigger = null;

  }

  function scheduleProcurementRiskRuleTooltipHide() {
    clearProcurementRiskRuleTooltipCloseTimer();
    procurementRiskRuleTooltipCloseTimer = window.setTimeout(() => {
      const trigger = procurementRiskRuleTooltipTrigger;
      const tooltip = document.getElementById("pb-risk-rule-tooltip");
      if (trigger?.matches(":hover") || document.activeElement === trigger) return;
      if (tooltip?.matches(":hover") || tooltip?.contains(document.activeElement)) return;
      hideProcurementRiskRuleTooltip();
    }, 180);
  }

  function handleProcurementRiskRuleTooltip(event) {
    const target = event.target;
    const trigger = target.closest?.("[data-pb-risk-rule-help]");
    const insideTooltip = target.closest?.("#pb-risk-rule-tooltip");

    if (event.type === "pointerover") {
      if (trigger) showProcurementRiskRuleTooltip(trigger);
      else if (insideTooltip) clearProcurementRiskRuleTooltipCloseTimer();
      return;
    }
    if (event.type === "pointerout") {
      if (trigger || insideTooltip) scheduleProcurementRiskRuleTooltipHide();
      return;
    }
    if (event.type === "focusin") {
      if (trigger) showProcurementRiskRuleTooltip(trigger);
      else if (insideTooltip) clearProcurementRiskRuleTooltipCloseTimer();
      return;
    }
    if (event.type === "focusout") {
      if (trigger || insideTooltip) scheduleProcurementRiskRuleTooltipHide();
      return;
    }
    if (event.type === "click") {
      if (trigger) {
        event.preventDefault();
        showProcurementRiskRuleTooltip(trigger);
      } else if (insideTooltip) {
        clearProcurementRiskRuleTooltipCloseTimer();
      } else if (procurementRiskRuleTooltipTrigger) {
        hideProcurementRiskRuleTooltip();
      }
      return;
    }
    if (event.type === "keydown") {
      if (trigger && ["Enter", " "].includes(event.key)) {
        event.preventDefault();
        showProcurementRiskRuleTooltip(trigger);
      } else if (event.key === "Escape" && procurementRiskRuleTooltipTrigger) {
        event.preventDefault();
        event.stopPropagation();
        hideProcurementRiskRuleTooltip();
      }
    }
  }

  function createProcurementRiskRuleHelp(categoryIndex, label, value) {
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "metric-help card-metric-help pb-risk-rule-trigger";
    trigger.dataset.pbRiskRuleHelp = "true";
    trigger.dataset.pbRiskRuleCategory = String(categoryIndex);
    trigger.setAttribute("data-preserve-terms", "");
    trigger.setAttribute("aria-label", `查看${label}规则说明`);
    if (value != null) {
      trigger.dataset.pbRiskRuleValue = value;
      trigger.dataset.pbRiskRuleLabel = label;
    }
    return trigger;
  }

  function attachProcurementRiskTabRules(tabs, categoryIndex, key) {
    if (tabs.length < 2) return;
    for (const tab of tabs) {
      if (tab.parentElement.classList.contains("pb-risk-tab-pair")) continue;
      const pair = document.createElement("span");
      pair.className = "pb-risk-tab-pair";
      pair.setAttribute("role", "presentation");
      const help = createProcurementRiskRuleHelp(categoryIndex, tab.textContent.trim(), tab.dataset[key]);
      tab.replaceWith(pair);
      pair.append(tab, help);
    }
  }

  window.__PROCUREMENT_COST_WARNING__.attachTabRules = (host) => {
    attachProcurementRiskTabRules(host.querySelectorAll("[data-drawer-tab]"), 1, "drawerTab");
  };

  function ensureProcurementRiskRuleHelp(card, categoryIndex) {
    const heading = card.querySelector(":scope > .rhead > h3");
    if (!heading) return;
    const existing = heading.querySelector(":scope > .pb-risk-rule-trigger");
    // 项目类型、链群等筛选项共用模块规则，只有预警类型使用分项说明。
    const multiType = categoryIndex !== 2 && getProcurementRiskFilterSelect(card)?.options.length > 1;
    if (multiType) existing?.remove();
    else if (!existing) heading.append(createProcurementRiskRuleHelp(categoryIndex, procurementRiskCategories[categoryIndex]));

    if (!view.dataset.pbRiskRuleHelpReady) {
      view.dataset.pbRiskRuleHelpReady = "true";
      window.addEventListener("keydown", handleProcurementRiskRuleTooltip, true);
      for (const eventName of ["pointerover", "pointerout", "focusin", "focusout", "click"]) {
        document.addEventListener(eventName, handleProcurementRiskRuleTooltip, true);
      }
      document.addEventListener("scroll", (event) => {
        const tooltip = document.getElementById("pb-risk-rule-tooltip");
        if (tooltip?.contains(event.target)) return;
        if (procurementRiskRuleTooltipTrigger) hideProcurementRiskRuleTooltip();
      }, true);
      window.addEventListener("resize", () => {
        if (procurementRiskRuleTooltipTrigger) hideProcurementRiskRuleTooltip();
      });
    }
  }

  function ensureProcurementRiskFilterSwitch(card, categoryIndex) {
    const select = getProcurementRiskFilterSelect(card);
    const head = card.querySelector(":scope > .rhead");
    if (!select || !head) return;

    if (categoryIndex === 2) {
      if (select.getAttribute("aria-hidden") !== "true") select.setAttribute("aria-hidden", "true");
      if (select.tabIndex !== -1) select.tabIndex = -1;
      if (select.parentElement && !select.parentElement.classList.contains("pb-risk-source-control")) {
        select.parentElement.classList.add("pb-risk-source-control");
      }
      head.querySelector(":scope > .pb-risk-filter-shell")?.remove();
      return;
    }

    if (categoryIndex === 0) {
      select.querySelector('option[value="0"]')?.remove();
      const supplierOptionLabels = new Map([
        ["1", "引入延期预警"],
        ["2", "供应商信息缺失预警"],
        ["5", "资质有效性预警"],
        ["3", "劣质供应商预警"],
        ["4", "行政法律风险预警"]
      ]);
      let optionIndex = 0;
      for (const [value, label] of supplierOptionLabels) {
        let option = [...select.options].find((item) => item.value === value);
        if (!option) {
          option = document.createElement("option");
          option.value = value;
        }
        if (option.textContent !== label) option.textContent = label;
        if (select.options[optionIndex] !== option) select.insertBefore(option, select.options[optionIndex] || null);
        optionIndex += 1;
      }
      const firstAvailableValue = select.options[0]?.value || "1";
      if (!view.dataset.pbSupplyChainRiskValue
        || ![...select.options].some((option) => option.value === view.dataset.pbSupplyChainRiskValue)) {
        view.dataset.pbSupplyChainRiskValue = firstAvailableValue;
      }
      if (select.value !== view.dataset.pbSupplyChainRiskValue) select.value = view.dataset.pbSupplyChainRiskValue;
      if (select.getAttribute("aria-label") !== "供应商预警类型") select.setAttribute("aria-label", "供应商预警类型");
    }

    if (categoryIndex === 3) {
      for (const [value, label] of deliveryWarningTabs) {
        const option = [...select.options].find((item) => item.value === value);
        if (option && option.textContent !== label) option.textContent = label;
      }
      const selected = view.dataset.pbDeliveryRiskValue;
      if (deliveryWarningTabs.has(selected) && select.value !== selected) select.value = selected;
    }

    if (!select.classList.contains("pb-risk-source-select")) select.classList.add("pb-risk-source-select");
    if (select.getAttribute("aria-hidden") !== "true") select.setAttribute("aria-hidden", "true");
    if (select.tabIndex !== -1) select.tabIndex = -1;
    if (select.parentElement && !select.parentElement.classList.contains("pb-risk-source-control")) {
      select.parentElement.classList.add("pb-risk-source-control");
    }

    let shell = head.querySelector(":scope > .pb-risk-filter-shell");
    if (!shell) {
      shell = document.createElement("div");
      shell.className = "pb-risk-filter-shell";
      head.insertBefore(shell, head.querySelector(":scope > .link"));
    }
    let group = shell.querySelector(":scope > .pb-risk-filter-switch");
    if (!group) {
      group = document.createElement("div");
      group.className = "pb-risk-filter-switch";
      group.setAttribute("role", "group");
      shell.append(group);
    }
    const filterLabel = `${procurementRiskCategories[categoryIndex]}筛选`;
    if (group.getAttribute("aria-label") !== filterLabel) group.setAttribute("aria-label", filterLabel);

    const signature = [...select.options]
      .map((option) => `${option.value}:${option.textContent.trim()}`)
      .join("|");
    if (group.dataset.pbRiskFilterSignature !== signature) {
      group.replaceChildren();
      [...select.options].forEach((option) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.pbRiskFilterValue = option.value;
        const label = document.createElement("span");
        label.textContent = option.textContent.trim();
        button.append(label);
        group.append(button);
      });
      attachProcurementRiskTabRules(group.querySelectorAll("[data-pb-risk-filter-value]"), categoryIndex, "pbRiskFilterValue");
      group.dataset.pbRiskFilterSignature = signature;
    }

    syncProcurementRiskFilterSwitch(group, select);
    if (group.dataset.pbRiskFilterReady) return;
    group.dataset.pbRiskFilterReady = "true";
    group.addEventListener("click", (event) => {
      const button = event.target.closest("[data-pb-risk-filter-value]");
      if (!button || button.dataset.pbRiskFilterValue === select.value) return;
      const requestedValue = button.dataset.pbRiskFilterValue;
      select.value = requestedValue;
      if (categoryIndex === 0) view.dataset.pbSupplyChainRiskValue = requestedValue;
      if (categoryIndex === 3) view.dataset.pbDeliveryRiskValue = requestedValue;
      if (categoryIndex === 1) window.__PROCUREMENT_COST_WARNING__?.selectType(Number(requestedValue));
      syncProcurementRiskFilterSwitch(group, select);
      // 这些预警由当前卡片局部更新，避免触发旧下拉框的整板刷新。
      if (categoryIndex !== 0 && categoryIndex !== 1 && categoryIndex !== 3) {
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
      requestAnimationFrame(() => {
        const currentCard = view.querySelector(`#pb-risk .pb-risk-grid > .riskcard[data-pb-risk-category="${categoryIndex + 1}"]`);
        if (!currentCard) return;
        ensureProcurementRiskRuleHelp(currentCard, categoryIndex);
        ensureProcurementRiskFilterSwitch(currentCard, categoryIndex);
        renderProcurementRiskTop8(currentCard, categoryIndex);
        currentCard.querySelector(`[data-pb-risk-filter-value="${CSS.escape(requestedValue)}"]`)?.focus({ preventScroll: true });
      });
    });
    group.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const buttons = [...group.querySelectorAll("[data-pb-risk-filter-value]")];
      let index = buttons.indexOf(event.target.closest("[data-pb-risk-filter-value]"));
      if (index < 0) return;
      if (event.key === "Home") index = 0;
      else if (event.key === "End") index = buttons.length - 1;
      else if (event.key === "ArrowLeft") index = (index - 1 + buttons.length) % buttons.length;
      else index = (index + 1) % buttons.length;
      event.preventDefault();
      buttons[index].click();
    });
  }

  window.__PROCUREMENT_COST_WARNING__.syncPreviewType = (type) => {
    const card = view.querySelector('#pb-risk .pb-risk-grid > .riskcard[data-pb-risk-category="2"]');
    const select = getProcurementRiskFilterSelect(card);
    const value = String(type);
    if (!select || select.value === value) return;
    select.value = value;
    ensureProcurementRiskRuleHelp(card, 1);
    ensureProcurementRiskFilterSwitch(card, 1);
    renderProcurementRiskTop8(card, 1);
  };

  function installProcurementProjectReferenceStyles() {
    if (document.getElementById("pb-project-reference-style")) return;
    const rules = new Set();
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (!rule.cssText.includes("#projects.pp-main")) continue;
          rules.add(rule.cssText
            .replaceAll("#projects.pp-main", ".pb-project-reference")
            .replaceAll("#pp-table-scroll", ".pb-project-reference-table")
            .replaceAll("#pp-filters", ".pb-project-reference-filters")
            .replaceAll("#pp-pages", ".pb-project-reference-pages"));
        }
      } catch {}
    }
    const style = document.createElement("style");
    style.id = "pb-project-reference-style";
    style.textContent = [...rules].join("\n") + `
      .pb-project-reference .pp-main-table { min-width: 0; padding-top: 0; border-top: 0; }
      .pb-project-reference .pb-project-risk-scope-tabs { margin-bottom:12px; }
      .pb-project-reference .pb-project-risk-scope-tabs .pp-scope-group { display:flex;flex-wrap:wrap;width:100%;gap:8px; }
      .pb-project-risk-scope-tabs .pp-scope-group > button {
        display:inline-flex;
        align-items:center;
        gap:4px;
        white-space:nowrap;
        min-height:32px;
        padding:4px 10px;
        border:1px solid #dbe3ef;
        border-radius:6px;
        background:#fff;
        color:#526881;
        font-size:13px;
        font-weight:400;
        box-shadow:0 1px 2px rgba(36,51,75,.03);
        transition:border-color .15s ease,background-color .15s ease,color .15s ease,box-shadow .15s ease;
      }
      .pb-project-risk-scope-tabs .pp-scope-group > button:hover {
        border-color:#a8bfdf;
        background:#f8fbff;
        color:#1677ff;
      }
      .pb-project-risk-scope-tabs .pp-scope-group > button:focus-visible {
        outline:0;
        border-color:#1677ff;
        box-shadow:0 0 0 3px rgba(22,119,255,.07);
      }
      .pb-project-risk-scope-tabs .pp-scope-group > button.active {
        border-color:#9fc2f5;
        background:#edf5ff;
        color:#1677ff;
        font-weight:600;
        box-shadow:none;
      }
      .pb-project-risk-scope-tabs .pp-scope-group > button > span {
        background:#f0f3f7;
        color:#718098;
      }
      .pb-project-risk-scope-tabs .pp-scope-group > button.active > span {
        background:#dce9fb;
        color:#1677ff;
      }
      #pb-risk.pb-risk-board-enhanced .riskcard[data-pb-risk-category="3"] > .rhead > .pb-project-risk-title-tabs {
        flex:1 1 auto;
        min-width:0;
        margin:0;
      }
      #pb-risk.pb-risk-board-enhanced .riskcard[data-pb-risk-category="3"] > .rhead > .pb-project-risk-title-tabs .pp-scope-group {
        display:flex;
        align-items:center;
        gap:6px;
        flex-wrap:wrap;
        width:100%;
        min-width:0;
      }
      #pb-risk.pb-risk-board-enhanced .riskcard[data-pb-risk-category="3"] > .rhead > .pb-project-risk-title-tabs button { flex:0 0 auto; }
      @media (max-width:700px) {
        #pb-risk.pb-risk-board-enhanced .riskcard[data-pb-risk-category="3"] > .rhead > .pb-project-risk-title-tabs {
          order:2;
          flex-basis:100%;
        }
      }
      .pb-project-reference .pb-project-reference-filters { position:relative;z-index:20;overflow:visible!important;overflow-x:visible!important;overflow-y:visible!important; }
      .pb-project-reference .pf-multi { position:relative; }
      .pb-project-risk-context .pp-main-table { container:project-risk-filters / inline-size; }
      .pb-project-risk-context .pb-project-reference-filters {
        display:grid!important; width:100%; min-width:0!important; max-width:100%;
        grid-template-columns:minmax(0,1fr) auto; align-items:end; gap:10px;
      }
      .pb-project-risk-context .pb-project-reference-filters .pp-filter-row {
        display:grid!important; width:100%; min-width:0!important; max-width:100%; align-items:center; gap:10px;
        grid-template-columns:minmax(228px,1.35fr) minmax(184px,1fr) minmax(114px,.65fr) minmax(166px,.8fr);
      }
      .pb-project-risk-context .pb-project-plan-filter,
      .pb-project-risk-context .pb-project-plan-filter .dp-period {
        display:flex; align-items:center; flex-wrap:wrap; min-width:0; gap:8px;
      }
      .pb-project-risk-context .pb-project-plan-label {
        display:inline-flex; align-items:center; gap:4px; white-space:nowrap;
        color:var(--color-text,#24334b); font-size:var(--type-data,13px);
      }
      .pb-project-risk-context [data-pb-project-plan-controls] { min-width:0; }
      .pb-project-risk-context .pb-project-plan-filter [hidden] { display:none!important; }
      .pb-project-risk-context .pb-project-plan-filter .period-segment { flex-shrink:0; }
      @container project-risk-filters (max-width:1360px) {
        .pb-project-risk-context .pb-project-reference-filters .pp-filter-row { gap:8px; }
        .pb-project-risk-context .pb-project-plan-filter .period-segment button {
          min-width:32px; padding-inline:8px;
        }
      }
      .pb-project-risk-context .pp-filter-row > :is(.ui-business-search,.pp-plan,.pf-multi) {
        width:100%!important; min-width:0!important; max-width:none!important;
      }
      .pb-project-risk-context .pp-reset { width:auto; justify-self:end; align-self:end; }
      .pb-project-reference [data-pb-risk-project-query]::-webkit-search-cancel-button { -webkit-appearance:none; }
      .pb-project-reference .pp-plan-trigger { gap:6px; padding-inline:10px; }
      .pb-project-reference .pp-plan-trigger > .ui-dropdown-icon { flex:0 0 12px; margin-inline-end:0; }
      .pb-project-reference .pp-plan:has(> [data-pb-project-period-clear]:not([hidden])) .pp-plan-trigger { padding-inline-end:24px; }
      .pb-project-reference .pf-multi [data-pf-multi-trigger] > .unified-field-name { padding-inline:10px 4px; }
      .pb-project-reference .pp-filter-row .pf-multi-value { padding:0 22px 0 6px; }
      .pb-project-reference .pf-multi-menu[popover] {
        position:fixed; inset:auto; margin:0; width:220px; min-width:0;
        max-width:calc(100vw - 16px); max-height:min(320px,calc(100dvh - 16px)); overflow:auto;
      }
      .pb-project-reference .pf-multi-menu[popover]:not(:popover-open) { display:none!important; }
      .pb-project-reference .pf-multi [data-pf-multi-trigger][aria-expanded="true"] { border-color:var(--color-primary,#1677ff); }
      .pb-project-reference .nsp-launch-options button[aria-pressed="true"] { background:var(--color-primary,#1677ff); color:#fff; }
      .pb-project-risk-context .pb-project-reference-filters .pp-filter-row:has(> .pb-project-plan-filter) {
        grid-template-columns:repeat(12,minmax(0,1fr));
      }
      @container project-risk-filters (width > 830px) {
        .pb-project-risk-context .pp-filter-row:has(> .pb-project-plan-filter) > .ui-business-search { grid-column:span 5; }
        .pb-project-risk-context .pp-filter-row > .pb-project-plan-filter { grid-column:span 7; }
        .pb-project-risk-context .pp-filter-row:has(> .pb-project-plan-filter) > :is(.pp-plan,.pf-multi) { grid-column:span 4; }
      }
      @container project-risk-filters (max-width:830px) {
        .pb-project-risk-context .pb-project-reference-filters { grid-template-columns:minmax(0,1fr); }
        .pb-project-risk-context .pb-project-reference-filters .pp-filter-row { grid-template-columns:repeat(12,minmax(0,1fr)); }
        .pb-project-risk-context .pp-filter-row > :is(.ui-business-search,.pb-project-plan-filter) { grid-column:1/-1; }
        .pb-project-risk-context .pp-filter-row > :is(.pp-plan,.pf-multi) { grid-column:span 4; }
      }
      @container project-risk-filters (max-width:610px) {
        .pb-project-risk-context .pp-filter-row > .pp-plan { grid-column:1/-1; }
        .pb-project-risk-context .pp-filter-row > .pf-multi { grid-column:span 6; }
      }
      @container project-risk-filters (max-width:305px) {
        .pb-project-risk-context .pp-filter-row > .pf-multi { grid-column:1/-1; }
      }
      .pb-project-reference .pp-reset { align-self:center; }
      .pb-project-reference .pb-project-reference-result { display:flex;justify-content:flex-end;padding-top:8px;color:#718098;font-size:12px; }
      .pb-project-reference .pp-root-cause { text-align:left; }
      #dialog.drawer.pb-supplier-risk-all-dialog,
      #dialog.drawer.pb-project-all-dialog,
      #dialog.drawer.pb-supplier-detail-dialog,
      #dialog.drawer.pb-project-detail-dialog { inset:0 0 0 auto;width:min(1180px,76vw);height:100dvh;max-width:100vw;max-height:100dvh;border:0;border-radius:0; }
      #dialog.drawer.pb-project-all-dialog .dialogbody { padding:18px 20px;overflow:hidden; }
      #dialog.drawer.pb-project-all-dialog .pb-risk-project-list { display:flex;flex:1;min-height:0;padding:0; }
      #dialog.drawer.pb-project-all-dialog .pp-main-table { display:flex;flex:1;min-height:0;flex-direction:column; }
      #dialog.drawer.pb-project-all-dialog .pb-project-reference-table { flex:1;min-height:0;max-height:none;overflow:auto; }
      #dialog.drawer.pb-supplier-risk-all-dialog .dialogbody { padding:0 20px 18px; }
      @media (max-width: 768px) {
        #dialog.drawer.pb-supplier-risk-all-dialog,
        #dialog.drawer.pb-project-all-dialog,
        #dialog.drawer.pb-supplier-detail-dialog,
        #dialog.drawer.pb-project-detail-dialog { width:100vw; }
      }
    `;
    document.head.append(style);
  }

  let procurementProjectLedgerPopover = null;
  let procurementProjectLedgerAnchor = null;

  function closeProcurementProjectLedgerPopover() {
    if (!procurementProjectLedgerPopover) return;
    if (procurementProjectLedgerPopover.matches(":popover-open")) procurementProjectLedgerPopover.hidePopover();
    procurementProjectLedgerAnchor?.setAttribute("aria-expanded", "false");
    procurementProjectLedgerAnchor = null;
  }

  function procurementProjectLedgerRows(project) {
    if (Array.isArray(project.ledger)) return project.ledger;
    if (!project.rootCause) return [];
    return [{
      taskName: project.currentStage || project.name,
      light: project.status,
      category: "项目延期",
      description: `${project.currentStage}，延期 ${project.delayDays} 天`,
      rootCause: project.rootCause,
      owner: project.chainOwner,
      deadline: project.adjustedPlan
    }];
  }

  function procurementDelayProjects(projects) {
    const split = value => (Array.isArray(value) ? value : String(value ?? "").split(/[、,，;；\n]+/))
      .map(part => String(part).trim()).filter(part => part && part !== "—" && part !== "-");
    return projects.flatMap(project => {
      const departments = new Map();
      const add = (value, owners) => {
        const department = window.FilterCatalog.normalizeDepartment(value);
        if (!department) return;
        if (!departments.has(department)) departments.set(department, new Set());
        for (const name of split(owners)) departments.get(department).add(name);
      };
      for (const assignment of split(project.responsibility || project.department)) {
        const [department, ...owners] = assignment.split(/\s*[-·/／：:]\s*/);
        add(department, owners.join("、"));
      }
      for (const department of split(project.departments)) add(department);
      for (const risk of Array.isArray(project.ledger) ? project.ledger : []) {
        for (const department of split(risk.department)) add(department, risk.owner);
      }
  
      const procurement = departments.get("采购部");
      if (!procurement) return [];
      const responsibilityText = [...departments].map(([department, owners]) =>
        owners.size ? `${department}-${[...owners].join("/")}` : department
      ).join("、");
      const buyer = split(project.buyer).join("、") || [...procurement].join("、");
      return [{ ...project, buyer, responsibilityText }];
    });
  }

  function openProcurementProjectLedgerPopover(anchor, project) {
    if (!anchor || !project) return;
    if (procurementProjectLedgerAnchor === anchor && procurementProjectLedgerPopover?.matches(":popover-open")) {
      closeProcurementProjectLedgerPopover();
      return;
    }
    closeProcurementProjectLedgerPopover();
    if (!procurementProjectLedgerPopover) {
      procurementProjectLedgerPopover = document.createElement("div");
      procurementProjectLedgerPopover.id = "pb-project-ledger-popover";
      procurementProjectLedgerPopover.setAttribute("popover", "manual");
      procurementProjectLedgerPopover.setAttribute("role", "dialog");
      procurementProjectLedgerPopover.setAttribute("aria-label", "项目风险台账明细");
      procurementProjectLedgerPopover.tabIndex = -1;
      document.body.append(procurementProjectLedgerPopover);
      document.addEventListener("click", (event) => {
        if (!procurementProjectLedgerAnchor?.contains(event.target)
          && !procurementProjectLedgerPopover?.contains(event.target)) closeProcurementProjectLedgerPopover();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeProcurementProjectLedgerPopover();
      });
      document.addEventListener("scroll", (event) => {
        if (!procurementProjectLedgerPopover?.contains(event.target)) closeProcurementProjectLedgerPopover();
      }, true);
      window.addEventListener("resize", closeProcurementProjectLedgerPopover);
    }
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
    const ledger = procurementProjectLedgerRows(project);
    const columns = ["序号", "任务名称", "风险单红绿灯", "问题类别", "问题描述", "根因分析", "纠正措施", "责任链主", "整改期限"];
    const rows = ledger.map((risk, index) => {
      const light = risk.light || project.status;
      const lightTone = { 红灯: "is-red", 黄灯: "is-yellow", 绿灯: "is-green" }[light] || "";
      const values = [
        index + 1, risk.taskName || risk.taskNames?.join("、") || project.currentStage || project.name,
        `<span class="pb-project-ledger-light ${lightTone}">${escapeHtml(light)}</span>`,
        risk.category, risk.description, risk.rootCause, risk.action, risk.owner, risk.deadline
      ];
      return `<tr>${values.map((value, column) => `<td>${column === 2 ? value : escapeHtml(value || "未填写")}</td>`).join("")}</tr>`;
    });
    procurementProjectLedgerPopover.innerHTML = `
      <div class="pb-project-ledger-scroll">
        <div class="pb-project-ledger-head"><h4>${escapeHtml(project.name)} · 风险台账</h4><span>共 ${ledger.length} 条</span></div>
        <table><thead><tr>${columns.map((column) => `<th>${column}</th>`).join("")}</tr></thead>
          <tbody>${rows.join("")}</tbody></table>
      </div>`;
    procurementProjectLedgerAnchor = anchor;
    anchor.setAttribute("aria-expanded", "true");
    procurementProjectLedgerPopover.showPopover();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const width = Math.min(1200, viewportWidth - 24);
    procurementProjectLedgerPopover.style.width = `${width}px`;
    procurementProjectLedgerPopover.style.maxHeight = `${viewportHeight - 24}px`;
    procurementProjectLedgerPopover.style.setProperty("--pb-ledger-max-height", `${viewportHeight - 24}px`);
    const target = anchor.getBoundingClientRect();
    const height = procurementProjectLedgerPopover.getBoundingClientRect().height;
    const left = Math.max(12, Math.min(target.left + target.width / 2 - width / 2, viewportWidth - width - 12));
    const below = target.bottom + 10 + height <= viewportHeight - 12;
    const top = Math.max(12, Math.min(below ? target.bottom + 10 : target.top - height - 10, viewportHeight - height - 12));
    procurementProjectLedgerPopover.style.left = `${left}px`;
    procurementProjectLedgerPopover.style.top = `${top}px`;
    procurementProjectLedgerPopover.dataset.side = below ? "below" : "above";
    procurementProjectLedgerPopover.style.setProperty("--pb-ledger-arrow-left", `${Math.max(20, Math.min(width - 20, target.left + target.width / 2 - left))}px`);
  }

  let procurementProjectRiskListId = 0;
  function defaultProcurementProjectRiskFilters() {
    return { query: "", chain: "all", projectType: [], launchMonth: null, inceptionMonth: null,
      brand: [], department: [], status: [], sortKey: "originalPlan", sortDirection: "asc" };
  }
  const procurementProjectRiskFilters = defaultProcurementProjectRiskFilters();

  function renderProcurementProjectRiskList(card, definitionKey, options = {}) {
    installProcurementProjectReferenceStyles();
    const panelPrefix = `pb-project-risk-${++procurementProjectRiskListId}`;
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
    const allRows = Array.isArray(options.rows) ? options.rows : procurementProjectRiskRows;
    const procurementOnly = options.procurementOnly === true;
    const sourceRows = procurementOnly ? procurementDelayProjects(allRows) : allRows;
    const columnWidths = [320,112,132,132,96,180,procurementOnly ? 306 : 140,120,
      ...(procurementOnly ? [114] : []),procurementOnly ? 296 : 240,130,210,190,210,88];
    const showProjectType = options.showProjectType !== false;
    const boardRiskList = card.matches?.('.riskcard[data-pb-risk-category="3"]');
    const showChain = boardRiskList || options.showChain === true;
    const numericSort = window.__PB_MANAGEMENT_RUNTIME__.drawerNumericSort;
    const quoteColumns = [["targetCost", "目标成本"], ["targetPrice", "目标售价"], ["finalQuote", "最终产品报价"]];
    const showQuoteSort = Boolean(card.closest("#dialogbody"));
    const showDepartmentFilter = options.showDepartmentFilter === true;
    const queryPlaceholder = options.queryPlaceholder || "搜索项目 / 根因 / 责任链主";
    const queryAriaLabel = options.queryAriaLabel || "搜索项目名称/根因分析/责任链主";
    const filterAriaLabel = options.filterAriaLabel || "项目延期预警筛选";
    const listAriaLabel = options.listAriaLabel || "项目延期预警明细，可横向滚动";
    const wrapperAriaLabel = options.wrapperAriaLabel || "项目延期预警项目明细";
    const statusLabel = options.statusLabel || "风险单红绿灯";
    const statusOptions = options.statusOptions || ["红灯", "黄灯"];
    const shortDate = (value) => value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.slice(2).replaceAll("-", "/") : (value || "—");
    const uniqueValues = (key) => [...new Set(sourceRows.map((row) => row[key]).filter(Boolean))];
    const projectTypeOptions = ["自研开发", "自选开发", "品质整改", "产品迭代", "创新研发"];
    const projectTypeButtons = [["all", "全部类型"], ...projectTypeOptions.map((value) => [value, value])]
      .map(([value, label]) => `<button type="button" class="${value === "all" ? "active" : ""}" data-pb-risk-project-type="${escapeHtml(value)}" aria-pressed="${value === "all"}">${escapeHtml(label)}<span data-pb-risk-project-type-count>${value === "all" ? sourceRows.length : sourceRows.filter((row) => row.projectType === value).length}</span></button>`)
      .join("");
    const riskHeader = showProjectType && card.matches?.(".riskcard") ? card.querySelector(":scope > .rhead") : null;
    let projectTypeTitleTabs = null;
    if (riskHeader) {
      riskHeader.querySelector(":scope > .pb-project-risk-title-tabs")?.remove();
      projectTypeTitleTabs = document.createElement("div");
      projectTypeTitleTabs.className = "pp-scope-tabs pb-project-risk-scope-tabs pb-project-risk-title-tabs";
      projectTypeTitleTabs.innerHTML = `<div class="pp-scope-group" role="group" aria-label="项目类型筛选" data-pb-risk-project-type-tabs>${projectTypeButtons}</div>`;
      const heading = riskHeader.querySelector(":scope > h3");
      if (heading) heading.after(projectTypeTitleTabs);
      else riskHeader.prepend(projectTypeTitleTabs);
    }
    const inlineProjectTypeTabs = !showProjectType || riskHeader ? "" : `
      <div class="pb-risk-project-title-filters">
        <div class="pp-scope-tabs pb-project-risk-scope-tabs">
          <div class="pp-scope-group" role="group" aria-label="项目类型筛选" data-pb-risk-project-type-tabs>${projectTypeButtons}</div>
        </div>
      </div>`;
    const multiFilter = (key, label, values) => `
      <div class="pf-multi" data-metric-help-disabled data-pb-project-multi="${key}" data-pf-multi-label="${label}">
        <button type="button" class="unified-input-group" data-pf-multi-trigger aria-label="${label}多选" aria-expanded="false" aria-controls="${panelPrefix}-${key}-options">
          <span class="unified-field-name">${label}</span><span class="pf-multi-value" title="全部">全部</span><i class="ui-dropdown-icon" aria-hidden="true"></i>
        </button>
        <div id="${panelPrefix}-${key}-options" class="pf-multi-menu" popover="auto" role="group" aria-label="${label}选项">
          <label class="pf-multi-option"><input type="checkbox" value="all" checked><span>全部</span></label>
          ${values.map((value) => `<label class="pf-multi-option"><input type="checkbox" value="${escapeHtml(value)}"><span>${escapeHtml(value)}</span></label>`).join("")}
        </div>
      </div>`;
    const periodFilter = (key, label, help = "") => `
      <div class="pp-plan" data-pb-project-period="${key}">
        <button type="button" class="pp-plan-trigger" aria-label="${label}筛选" aria-haspopup="dialog" aria-expanded="false" aria-controls="${panelPrefix}-${key}-panel">
          <span>${label}${help ? `<span class="metric-help" role="img" aria-label="${label}说明" data-metric-rule="${escapeHtml(help)}"></span>` : ""}</span>
          <span data-pb-project-period-value>全部</span><i class="ui-dropdown-icon" aria-hidden="true"></i>
        </button>
        <button type="button" data-pp-plan-clear data-pb-project-period-clear aria-label="清空${label}" hidden>×</button>
        <div id="${panelPrefix}-${key}-panel" class="nsp-launch-panel nsp-period-panel" popover="auto" role="dialog" aria-label="选择项目${label}期间"></div>
      </div>`;

    let planFilter = "";
    if (!showChain) {
      planFilter = periodFilter("launchMonth", "计划完成时间", "项目当前计划完成日期");
    } else if (!riskHeader) {
      planFilter = `<div class="pb-project-plan-filter" role="group" aria-label="计划完成时间筛选">
        <span class="pb-project-plan-label">计划完成时间<span class="metric-help" role="img" aria-label="计划完成时间说明"
          data-metric-rule="按计划完成日期统计，含所选自然月、季度或年度的首日和末日。"></span></span>
        <div data-pb-project-plan-controls></div>
      </div>`;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "pb-risk-project-list pb-project-reference";
    wrapper.classList.toggle("pb-project-risk-context", showChain);
    wrapper.dataset.pbRiskDefinition = definitionKey;
    wrapper.setAttribute("aria-label", wrapperAriaLabel);
    wrapper.innerHTML = `
      <div class="pp-main-table">
        ${inlineProjectTypeTabs}
        <div class="pp-filters pb-project-reference-filters ui-business-filters" aria-label="${escapeHtml(filterAriaLabel)}">
          <div class="pp-filter-row">
            <label class="ui-search-field unified-input-group ui-business-search">
              <input type="search" class="ui-search-input" placeholder="${escapeHtml(queryPlaceholder)}" aria-label="${escapeHtml(queryAriaLabel)}" data-pb-risk-project-query>
              <button type="button" class="ui-search-clear" aria-label="清空搜索" data-pb-risk-project-clear hidden>×</button>
            </label>
            ${planFilter}
            ${periodFilter("inceptionMonth", "立项日期")}
            ${multiFilter("brand", "品牌", uniqueValues("brand"))}
            ${showDepartmentFilter ? multiFilter("department", "责任部门", uniqueValues("department")) : ""}
            ${multiFilter("status", statusLabel, statusOptions)}
          </div>
          <button type="button" class="link pp-reset" data-pb-risk-project-reset>重置</button>
        </div>
        <div class="pp-table-scroll pb-project-reference-table" tabindex="0" aria-label="${escapeHtml(listAriaLabel)}">
          <table class="pp-table"${procurementOnly ? ` style="min-width:${columnWidths.reduce((sum, width) => sum + width, 0)}px"` : ""}>
            <colgroup>${columnWidths.map((width) => `<col style="width:${width}px">`).join("")}</colgroup>
            <thead><tr>
              <th>产品名称</th><th>项目红绿灯</th>
              <th aria-sort="ascending"><button type="button" class="rp-sort-header" data-pb-project-sort="originalPlan" aria-label="计划完成时间：点击降序">计划完成时间<span class="rp-sort-arrows" aria-hidden="true"></span></button></th>
              <th>实际完成时间</th>
              <th aria-sort="none"><button type="button" class="rp-sort-header" data-pb-project-sort="delayDays" aria-label="延期天数：点击升序">延期天数<span class="rp-sort-arrows" aria-hidden="true"></span></button></th>
              <th>卡点阶段</th><th>责任部门</th><th>责任链主</th>${procurementOnly ? '<th>采购</th>' : ""}<th>根因分析</th>
              <th aria-sort="none"><button type="button" class="rp-sort-header" data-pb-project-sort="inceptionDate" aria-label="立项日期：点击升序">立项日期<span class="rp-sort-arrows" aria-hidden="true"></span></button></th>
              ${quoteColumns.map(([key, label]) => showQuoteSort
                ? `<th aria-sort="none"><button type="button" class="rp-sort-header" data-pb-project-sort="${key}">${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button></th>`
                : `<th>${label}</th>`).join("")}<th>操作</th>
            </tr></thead>
            <tbody data-pb-risk-project-body></tbody>
          </table>
        </div>
        ${boardRiskList ? "" : '<div class="pp-pages pb-project-reference-pages"><span class="pb-project-reference-result" data-pb-risk-project-result aria-live="polite"></span></div>'}
      </div>`;

    const state = showChain ? { ...procurementProjectRiskFilters } : defaultProcurementProjectRiskFilters();
    const planControls = riskHeader ? document.createElement("div") : wrapper.querySelector("[data-pb-project-plan-controls]");
    if (riskHeader) {
      riskHeader.querySelector(":scope > .pb-project-plan-period")?.remove();
      planControls.className = "pb-project-plan-period";
      planControls.dataset.pbProjectPlanControls = "";
      planControls.setAttribute("role", "group");
      planControls.setAttribute("aria-label", "计划完成时间筛选");
      riskHeader.insertBefore(planControls, riskHeader.querySelector(":scope > .link"));
    }
    const mountPlanPeriod = () => {
      if (!planControls) return;
      const years = [...new Set(sourceRows.map(row => Number(String(row.originalPlan || "").slice(0, 4)))
        .filter(year => year >= 1000 && year <= 9999))];
      const runtime = window.__PB_MANAGEMENT_RUNTIME__;
      state.launchMonth ??= { mode: "year", year: runtime.getProjectPlanYear(), value: 1 };
      state.launchMonth = runtime.mountProjectRiskPeriod(planControls, period => {
        state.launchMonth = period;
        apply();
      }, state.launchMonth, years);
    };
    const queryInput = wrapper.querySelector("[data-pb-risk-project-query]");
    queryInput.value = state.query;
    const chainHost = showChain ? riskHeader || wrapper.querySelector(".pb-risk-project-title-filters") : null;
    const body = wrapper.querySelector("[data-pb-risk-project-body]");
    const result = wrapper.querySelector("[data-pb-risk-project-result]");
    const projectTypeHost = (projectTypeTitleTabs || wrapper).querySelector("[data-pb-risk-project-type-tabs]");
    const periodLabel = (period) => !period ? "全部" : `${period.year}年${period.mode === "year" ? "" : period.mode === "quarter" ? ` Q${period.value}` : ` ${period.value}月`}`;
    const matchesPeriod = (month, period) => {
      if (!period) return true;
      const [year, value] = String(month || "").split("-").map(Number);
      return year === period.year && (period.mode === "year" || (period.mode === "quarter" ? Math.ceil(value / 3) : value) === period.value);
    };
    const syncPeriod = (key) => {
      const field = wrapper.querySelector(`[data-pb-project-period="${key}"]`);
      if (!field) return;
      const value = state[key];
      const label = field.querySelector("[data-pb-project-period-value]");
      label.textContent = label.title = periodLabel(value);
      field.querySelector("[data-pb-project-period-clear]").hidden = !value;
    };
    const bindFilterPopover = (trigger, panel, prepare) => {
      const position = () => {
        const anchor = trigger.getBoundingClientRect();
        const { width, height } = panel.getBoundingClientRect();
        const viewportWidth = document.documentElement.clientWidth;
        const below = anchor.bottom + 8;
        const top = below + height <= innerHeight - 8 ? below : anchor.top - height - 8;
        panel.style.left = `${Math.max(8, Math.min(anchor.left, viewportWidth - width - 8))}px`;
        panel.style.top = `${Math.max(8, Math.min(top, innerHeight - height - 8))}px`;
      };
      trigger.addEventListener("click", () => {
        if (panel.matches(":popover-open")) {
          panel.hidePopover();
          return;
        }
        prepare?.();
        panel.showPopover();
        position();
      });
      let activeListeners;
      panel.addEventListener("toggle", () => {
        activeListeners?.abort();
        const open = panel.matches(":popover-open");
        trigger.setAttribute("aria-expanded", String(open));
        if (!open) return;
        activeListeners = new AbortController();
        const options = { signal: activeListeners.signal };
        window.addEventListener("resize", position, options);
        document.addEventListener("scroll", (event) => {
          if (!panel.contains(event.target)) panel.hidePopover();
        }, { ...options, capture: true });
      });
      return position;
    };
    const bindPeriod = (key) => {
      const field = wrapper.querySelector(`[data-pb-project-period="${key}"]`);
      const trigger = field.querySelector(".pp-plan-trigger");
      const panel = field.querySelector(".nsp-period-panel");
      let mode;
      let year;
      const paint = () => {
        const firstYear = year - 4;
        const count = mode === "year" ? 9 : mode === "quarter" ? 4 : 12;
        const values = Array.from({ length: count }, (_, index) => mode === "year" ? firstYear + index : index + 1);
        panel.dataset.periodMode = mode;
        const selected = state[key];
        const dateOptions = values.map((value) => {
          const active = selected?.mode === mode && (mode === "year" ? selected.year === value : selected.year === year && selected.value === value);
          const label = mode === "year" ? `${value}年` : mode === "quarter" ? `第${value}季度` : `${value}月`;
          return `<button type="button" data-pb-project-period-value="${value}" aria-pressed="${active}">${label}</button>`;
        }).join("");
        panel.innerHTML = `<nav class="nsp-launch-modes">${[["year", "自然年"], ["quarter", "自然季度"], ["month", "自然月"]].map(([value, label]) => `<button type="button" data-pb-project-period-mode="${value}" aria-pressed="${mode === value}">${label}<span>›</span></button>`).join("")}</nav><div class="nsp-launch-calendar"><div class="nsp-launch-year"><button type="button" data-pb-project-period-step="-1" aria-label="上一年">«</button><span>${mode === "year" ? `${firstYear}年 — ${firstYear + 8}年` : `${year}年`}</span><button type="button" data-pb-project-period-step="1" aria-label="下一年">»</button></div><div class="nsp-launch-options">${dateOptions}</div></div>`;
      };
      const position = bindFilterPopover(trigger, panel, () => {
        mode = state[key]?.mode || "year";
        year = state[key]?.year || new Date().getFullYear();
        paint();
      });
      panel.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        if (button.dataset.pbProjectPeriodValue) {
          const value = Number(button.dataset.pbProjectPeriodValue);
          state[key] = { mode, year: mode === "year" ? value : year, value: mode === "year" ? 1 : value };
          panel.hidePopover();
          syncPeriod(key);
          apply();
          trigger.focus({ preventScroll: true });
          return;
        }
        if (button.dataset.pbProjectPeriodMode) mode = button.dataset.pbProjectPeriodMode;
        else if (button.dataset.pbProjectPeriodStep) year = Math.max(5, Math.min(9995, year + Number(button.dataset.pbProjectPeriodStep) * (mode === "year" ? 9 : 1)));
        else return;
        paint();
        position();
      });
    };
    const syncMulti = (key) => {
      const field = wrapper.querySelector(`[data-pb-project-multi="${key}"]`);
      if (!field) return;
      const values = state[key];
      const all = field.querySelector('input[value="all"]');
      if (all) all.checked = !values.length;
      field.querySelectorAll('input:not([value="all"])').forEach((input) => { input.checked = values.includes(input.value); });
      const label = field.querySelector(".pf-multi-value");
      const text = values.length ? (values.length === 1 ? values[0] : `已选${values.length}项`) : "全部";
      if (label) { label.textContent = text; label.title = values.join("、") || "全部"; }
    };
    const syncProjectType = (availableRows = sourceRows) => {
      projectTypeHost?.querySelectorAll("[data-pb-risk-project-type]").forEach((button) => {
        const value = button.dataset.pbRiskProjectType;
        const active = value === "all" ? !state.projectType.length : state.projectType.includes(value);
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
        const count = button.querySelector("[data-pb-risk-project-type-count]");
        if (count) count.textContent = value === "all"
          ? availableRows.length
          : availableRows.filter((row) => row.projectType === value).length;
      });
    };
    projectTypeHost?.addEventListener("click", (event) => {
      const projectType = event.target.closest("[data-pb-risk-project-type]");
      if (!projectType) return;
      const value = projectType.dataset.pbRiskProjectType;
      if (value === "all") state.projectType = [];
      else {
        const values = new Set(state.projectType);
        values.has(value) ? values.delete(value) : values.add(value);
        state.projectType = [...values];
      }
      apply();
      projectTypeHost.querySelector(`[data-pb-risk-project-type="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
    });
    projectTypeHost?.addEventListener("keydown", (event) => {
      const current = event.target.closest("[data-pb-risk-project-type]");
      if (!current || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const buttons = [...projectTypeHost.querySelectorAll("[data-pb-risk-project-type]")];
      let index = buttons.indexOf(current);
      if (event.key === "Home") index = 0;
      else if (event.key === "End") index = buttons.length - 1;
      else index = (index + (event.key === "ArrowLeft" ? -1 : 1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[index]?.focus({ preventScroll: true });
    });
    const apply = () => {
      closeProcurementProjectLedgerPopover();
      const query = state.query.trim().toLocaleLowerCase();
      const planRange = planControls && state.launchMonth
        ? window.__PB_MANAGEMENT_RUNTIME__.getMetricPeriodRange(state.launchMonth) : null;
      const availableRows = sourceRows.filter((row) => {
        if (planRange) {
          const planned = String(row.originalPlan || "").slice(0, 10);
          if (!planned || planned < planRange.start || planned > planRange.end) return false;
        } else if (!planControls && !matchesPeriod(row.originalPlan || row.launchMonth, state.launchMonth)) {
          return false;
        }
        const searchFields = procurementOnly ? [row.name, row.chainOwner, row.buyer]
          : [row.name, row.currentStage, row.rootCause, row.department, row.chainOwner];
        const searchable = searchFields.join(" ").toLocaleLowerCase();
        return (!query || searchable.includes(query))
          && matchesPeriod(row.inceptionDate || row.inceptionMonth, state.inceptionMonth)
          && (!state.brand.length || state.brand.includes(row.brand))
          && (!state.department.length || state.department.includes(row.department))
          && (!state.status.length || state.status.includes(row.status));
      });
      if (boardRiskList) Object.assign(procurementProjectRiskFilters, state);
      const filteredByType = availableRows.filter((row) => !state.projectType.length || state.projectType.includes(row.projectType));
      if (chainHost) {
        mountRiskChainGroup(chainHost, riskChainCounts(filteredByType), state.chain, (value) => {
          state.chain = value;
          apply();
        }, riskHeader ? planControls : null);
      }
      syncProjectType(availableRows.filter((row) => riskChainMatches(row.chain, state.chain)));
      const filtered = filteredByType.filter((row) => riskChainMatches(row.chain, state.chain));
      const rows = quoteColumns.some(([key]) => key === state.sortKey)
        ? numericSort.rows(filtered, { key: state.sortKey, direction: state.sortDirection },
            (row, key) => numericSort.readNumber(String(row[key] ?? "").replace(/^工厂供价[:：]/, "")))
        : filtered.sort((left, right) => {
            const a = left[state.sortKey];
            const b = right[state.sortKey];
            const value = typeof a === "number" ? a - b : String(a || "").localeCompare(String(b || ""));
            return state.sortDirection === "asc" ? value : -value;
          });
      body.innerHTML = rows.length ? rows.map((project) => {
        const tone = project.status === "红灯" ? "red" : project.status === "黄灯" ? "yellow" : "green";
        const media = project.image;
        const imageSource = (typeof media === "object" ? window.__PRODUCT_SAMPLE_IMAGES__?.[media.fallback] : "")
          || (typeof media === "string" ? media : media?.src)
          || "";
        const imageMarkup = imageSource
          ? `<img src="${escapeHtml(imageSource)}" alt="">`
          : '<span class="pp-placeholder" role="img" aria-label="暂无产品图片"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/></svg></span>';
        const responsibility = (procurementOnly ? project.responsibilityText : project.department) || "—";
        const ledger = procurementProjectLedgerRows(project);
        const causes = [...new Set(ledger.map(risk => risk.rootCause || risk.description).filter(Boolean))];
        const preview = causes.slice(0, 2).join("；") || "暂无根因";
        return `<tr data-pb-project-risk-row="${escapeHtml(project.code)}">
          <td data-label="产品名称"><button type="button" class="pp-product" data-pb-project-risk-view="${escapeHtml(project.code)}">${imageMarkup}<span><b title="${escapeHtml(project.name)}">${escapeHtml(project.name)}</b><small>${escapeHtml(project.projectType)}</small></span></button></td>
          <td data-label="项目红绿灯"><span class="pp-traffic pp-traffic-${tone}" role="img" aria-label="${escapeHtml(project.status)}"><i class="pp-traffic-pill" aria-hidden="true"></i></span></td>
          <td data-label="计划完成时间"><span class="pp-cell-lines">${shortDate(project.originalPlan)}</span></td>
          <td data-label="实际完成时间"><span class="pp-cell-lines">${shortDate(project.actualCompleted)}</span></td>
          <td data-label="延期天数"><span class="pp-delay-days pp-traffic-red">${project.delayDays}天</span></td>
          <td data-label="卡点阶段"><span class="pp-wrap" title="${escapeHtml(project.currentStage)}">${escapeHtml(project.currentStage)}</span></td>
          <td data-label="责任部门"><span class="${procurementOnly ? "pp-delay-responsibility" : "pp-cell-lines"}" title="${escapeHtml(responsibility)}">${escapeHtml(responsibility)}</span></td>
          <td data-label="责任链主"><span class="pp-cell-lines" title="${escapeHtml(project.chainOwner)}">${escapeHtml(project.chainOwner || "—")}</span></td>
          ${procurementOnly ? `<td data-label="采购"><span class="pp-cell-lines" title="${escapeHtml(project.buyer)}">${escapeHtml(project.buyer || "—")}</span></td>` : ""}
          <td data-label="根因分析">${ledger.length ? `<button type="button" class="pp-root-cause" data-pb-project-risk-ledger="${escapeHtml(project.code)}" aria-expanded="false" aria-controls="pb-project-ledger-popover" aria-haspopup="dialog"><span class="pp-wrap" title="${escapeHtml(causes.join("；"))}">${escapeHtml(preview)}</span><small>共 ${ledger.length} 条 · 查看更多</small></button>` : "—"}</td>
          <td data-label="立项日期"><span class="pp-cell-lines">${shortDate(project.inceptionDate)}</span></td>
          <td data-label="目标成本"><span class="pp-wrap">${escapeHtml(project.targetCost)}</span></td>
          <td data-label="目标售价"><span class="pp-wrap">${escapeHtml(project.targetPrice)}</span></td>
          <td data-label="最终产品报价"><span class="pp-wrap">${escapeHtml(project.finalQuote)}</span></td>
          <td data-label="操作"><div class="pb-project-product-actions">
            ${window.__PB_MANAGEMENT_RUNTIME__.spuDetailAction({ spuId: project.spuId, spuCode: project.spuCode, name: project.name },
              { module: "risk", hideUnavailable: true })}
            <button type="button" class="link" data-pb-project-risk-operation data-pb-project-risk-view="${escapeHtml(project.code)}">查看</button>
          </div></td>
        </tr>`;
      }).join("") : `<tr><td colspan="${columnWidths.length}"><div class="empty">暂无匹配项目，请调整筛选条件。</div></td></tr>`;
      if (result) {
        const planLabel = planRange ? `计划完成时间 ${shortDate(planRange.start)} — ${shortDate(planRange.end)} · ` : "";
        result.textContent = `${planLabel}共 ${rows.length} 条项目明细`;
      }
      const clear = wrapper.querySelector("[data-pb-risk-project-clear]");
      if (clear) clear.hidden = !state.query;
      wrapper.querySelectorAll("[data-pb-project-sort]").forEach((button) => {
        const active = button.dataset.pbProjectSort === state.sortKey;
        const th = button.closest("th");
        th?.setAttribute("aria-sort", active ? (state.sortDirection === "asc" ? "ascending" : "descending") : "none");
        button.dataset.direction = active ? state.sortDirection : "";
      });
    };

    wrapper.addEventListener("input", (event) => {
      if (!event.target.matches("[data-pb-risk-project-query]")) return;
      state.query = event.target.value;
      apply();
    });
    wrapper.addEventListener("change", (event) => {
      const checkbox = event.target.closest("[data-pb-project-multi] input[type=checkbox]");
      if (!checkbox) return;
      const field = checkbox.closest("[data-pb-project-multi]");
      const key = field.dataset.pbProjectMulti;
      if (checkbox.value === "all") state[key] = [];
      else {
        const values = new Set(state[key]);
        checkbox.checked ? values.add(checkbox.value) : values.delete(checkbox.value);
        state[key] = [...values];
      }
      syncMulti(key);
      apply();
    });
    wrapper.addEventListener("click", (event) => {
      const clear = event.target.closest("[data-pb-risk-project-clear]");
      if (clear) {
        queryInput.value = "";
        state.query = "";
        apply();
        queryInput.focus();
        return;
      }
      const periodClear = event.target.closest("[data-pb-project-period-clear]");
      if (periodClear) {
        const field = periodClear.closest("[data-pb-project-period]");
        state[field.dataset.pbProjectPeriod] = null;
        syncPeriod(field.dataset.pbProjectPeriod);
        apply();
        return;
      }
      const sort = event.target.closest("[data-pb-project-sort]");
      if (sort) {
        const key = sort.dataset.pbProjectSort;
        state.sortDirection = state.sortKey === key && state.sortDirection === "asc" ? "desc" : "asc";
        state.sortKey = key;
        apply();
        return;
      }
      if (event.target.closest("[data-pb-risk-project-reset]")) {
        Object.assign(state, defaultProcurementProjectRiskFilters());
        queryInput.value = "";
        wrapper.querySelectorAll("[popover]:popover-open").forEach(panel => panel.hidePopover());
        mountPlanPeriod();
        periodFields.forEach(syncPeriod);
        ["brand", ...(showDepartmentFilter ? ["department"] : []), "status"].forEach(syncMulti);
        apply();
        return;
      }
      const ledger = event.target.closest("[data-pb-project-risk-ledger]");
      if (ledger) {
        const project = sourceRows.find((row) => row.code === ledger.dataset.pbProjectRiskLedger);
        if (project) openProcurementProjectLedgerPopover(ledger, project);
        return;
      }
      const action = event.target.closest("[data-pb-project-risk-view]");
      if (!action) return;
      const project = sourceRows.find((row) => row.code === action.dataset.pbProjectRiskView);
      if (!project) return;
      if (action.hasAttribute("data-pb-project-risk-operation")) {
        window.__PB_MANAGEMENT_RUNTIME__.showToast("项目详情入口 · " + project.name);
        return;
      }
      openProcurementProjectDetail(project);
    });
    mountPlanPeriod();
    const periodFields = planControls ? ["inceptionMonth"] : ["launchMonth", "inceptionMonth"];
    periodFields.forEach((key) => { syncPeriod(key); bindPeriod(key); });
    for (const field of wrapper.querySelectorAll("[data-pb-project-multi]")) {
      const trigger = field.querySelector("[data-pf-multi-trigger]");
      const panel = field.querySelector("[popover]");
      bindFilterPopover(trigger, panel);
      syncMulti(field.dataset.pbProjectMulti);
    }
    apply();
    card.append(wrapper);
    return wrapper;
  }

  window.__renderProcurementProjectRiskList__ = renderProcurementProjectRiskList;
  window.__procurementProjectRiskRows__ = procurementProjectRiskRows;

  const contractExpiryReminderMonths = 3;
  const contractReturnDueDays = 5;
  const contractReturnWarningDays = 3;
  const contractLocalDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit"
  });
  const procurementContractExpiryRows = [
    {
      name: "委托加工协议", code: "HT-DEMO-001", chain: "环境",
      start: "2025-11-05", end: "2026-11-05", approved: "2026-10-31", returned: "",
      partyA: "深圳创维智能科技有限公司", partyB: "瑞能科技有限公司",
      buyer: "林悦", productName: "创维俯仰取暖器 A882-1"
    },
    {
      name: "模具协议及模具清单", code: "HT-DEMO-002", chain: "厨电",
      start: "2025-11-20", end: "2026-11-20", approved: "2026-11-18", returned: "",
      partyA: "广东美的生活电器制造有限公司", partyB: "华新智造有限公司",
      buyer: "周铭", productName: "美的电炒锅 MY-CS5025"
    },
    {
      name: "产品采购协议", code: "HT-DEMO-003", chain: "清洁",
      start: "2025-11-27", end: "2026-11-27", approved: "2026-11-21", returned: "",
      partyA: "深圳市康佳智能电器科技有限公司", partyB: "广州启越供应链有限公司",
      buyer: "刘畅", productName: "康佳家用吸尘器 KXCQ57"
    },
    {
      name: "产品落地保障协议", code: "HT-DEMO-004", chain: "个护&健康",
      start: "2026-11-22", end: "2027-02-23", approved: "2026-11-22", returned: "",
      partyA: "深圳市康佳智能电器科技有限公司", partyB: "森源智造有限公司",
      buyer: "李晴", productName: "康佳手持挂烫机 KDYD108"
    },
    {
      name: "保密协议", code: "HT-DEMO-005", chain: "环境",
      start: "2025-11-22", end: "2026-11-22", approved: "2026-11-17", returned: "2026-11-19",
      partyA: "深圳创维智能科技有限公司", partyB: "科泰精密科技有限公司",
      buyer: "陈晨", productName: "创维直流落地扇 A964"
    },
    {
      name: "品牌协议", code: "HT-DEMO-006", chain: "厨电",
      start: "2026-11-19", end: "2027-11-18", approved: "2026-11-19", returned: "",
      partyA: "深圳市康佳智能电器科技有限公司", partyB: "盛川电器有限公司",
      buyer: "张岚", productName: "康佳破壁豆浆机 0801S"
    }
  ];
  const procurementContractInfoColumns = [
    ["partyA", "甲方"], ["partyB", "乙方"], ["buyer", "采购负责人"], ["productName", "产品名称"]
  ];
  const procurementContractFilterOptions = [
    { key: "expiryStatus", label: "到期状态", options: [["all", "全部"], ["unexpired", "未到期"], ["expired", "已到期"]] },
    { key: "tone", label: "回收红绿灯", options: [["all", "全部"], ["red", "红灯"], ["yellow", "黄灯"]] }
  ];
  const procurementContractPreviewLimit = 10;
  const procurementContractExpiryFilters = { expiryStatus: "all", tone: "all", chain: "all" };
  let renderOpenProcurementContractDetail = null;
  let procurementContractDateRefresh = 0;

  function procurementContractReminderDate(end) {
    const [year, month, day] = end.split("-").map(Number);
    const targetMonth = month - 1 - contractExpiryReminderMonths;
    const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
  }

  function procurementContractReturnLight(approved, returned, today) {
    if (returned && returned <= today) {
      return { tone: "green", label: `绿灯，已回传（${returned}）` };
    }
    if (!approved || approved > today) {
      return { tone: "neutral", label: "盖章回传流程待审批" };
    }
    const deadline = procurementDateOffset(approved, contractReturnDueDays);
    const remaining = (Date.parse(deadline) - Date.parse(today)) / 86400000;
    if (remaining < 0) return { tone: "red", label: `红灯，已逾期 ${-remaining} 天未回传，应回传日期 ${deadline}` };
    if (remaining === 0) return { tone: "yellow", label: `黄灯，今日到期未回传，应回传日期 ${deadline}` };
    if (remaining <= contractReturnWarningDays) {
      return { tone: "yellow", label: `黄灯，剩余 ${remaining} 天未回传，应回传日期 ${deadline}` };
    }
    return { tone: "green", label: `绿灯，回传期限内，应回传日期 ${deadline}` };
  }

  window.__PB_MANAGEMENT_RUNTIME__.getContractRecoveryLight = (approved, returned) =>
    procurementContractReturnLight(approved, returned, contractLocalDate.format(new Date()));

  function refreshProcurementContractExpiryRisk() {
    const card = view.querySelector('#pb-risk .riskcard[data-pb-risk-category="9"]');
    if (card) renderProcurementContractExpiryRisk(card);
    renderOpenProcurementContractDetail?.();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshProcurementContractExpiryRisk();
  });

  function procurementContractFiltersMarkup() {
    const controls = procurementContractFilterOptions.map(({ key, label, options }) =>
      `<div class="pb-contract-filter-group${key === "tone" ? " pb-risk-filter-divider" : ""}" role="group" aria-label="${label}" title="${label}">
          <div class="pb-risk-filter-switch">
            ${options.map(([value, text]) =>
              `<button type="button" data-pb-contract-filter="${key}" value="${value}" aria-pressed="false">${text}</button>`
            ).join("")}
          </div>
        </div>`).join("");
    return `<div class="pb-risk-project-filters pb-contract-expiry-filters ui-business-filters" role="group" aria-label="合同到期预警筛选">
      ${controls}
    </div>`;
  }

  function procurementContractExpiryTableMarkup() {
    return `<div class="pb-risk-project-table-wrap pb-contract-expiry-list" role="region"
      aria-label="合同到期预警列表，可横向滚动" tabindex="0" data-date-raw>
      <table class="pb-risk-project-table">
        <thead><tr>
          <th scope="col">合同名称</th>
          <th scope="col">编号</th>
          <th scope="col" class="center">合同状态</th>
          <th scope="col" aria-sort="ascending">合同开始截至日期</th>
          ${procurementContractInfoColumns.map(([, label]) => `<th scope="col">${label}</th>`).join("")}
          <th scope="col" class="center">回收红绿灯</th>
        </tr></thead>
        <tbody></tbody>
      </table>
    </div>`;
  }

  function bindProcurementContractExpiryFilters(toolbar, filters, render) {
    const buttons = toolbar.querySelectorAll("button[data-pb-contract-filter]");
    const apply = () => { if (toolbar.isConnected) render(); };
    mountRiskChainGroup(toolbar, {}, filters.chain, (value) => {
      filters.chain = value;
      apply();
    });
    const syncButtons = () => buttons.forEach((button) => {
      button.setAttribute("aria-pressed", String(filters[button.dataset.pbContractFilter] === button.value));
    });
    syncButtons();
    for (const button of buttons) {
      button.addEventListener("click", () => {
        filters[button.dataset.pbContractFilter] = button.value;
        syncButtons();
        apply();
      });
    }
  }

  function mountProcurementContractExpiryRisk(card) {
    card.innerHTML = `
      <div class="rhead">
        <h3><i class="riskbadge" aria-hidden="true"></i>${procurementRiskCategories[8]}</h3>
        ${procurementContractFiltersMarkup()}
        <button type="button" class="link" aria-haspopup="dialog">查看全部</button>
      </div>
      ${procurementContractExpiryTableMarkup()}`;
    ensureProcurementRiskRuleHelp(card, 8);
    const toolbar = card.querySelector(":scope > .rhead > .pb-contract-expiry-filters");
    bindProcurementContractExpiryFilters(toolbar, procurementContractExpiryFilters, () =>
      renderProcurementContractExpiryRows(card, card.dataset.pbContractAsOf, procurementContractExpiryFilters, procurementContractPreviewLimit));
  }

  function openProcurementContractExpiryDialog(trigger) {
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const body = document.getElementById("dialogbody");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    const close = document.getElementById("close");
    const filters = { ...procurementContractExpiryFilters };
    const contents = document.createElement("div");
    contents.className = "pb-contract-expiry-detail";
    contents.setAttribute("data-drawer-no-tabs", "");
    contents.innerHTML = procurementContractFiltersMarkup() + procurementContractExpiryTableMarkup();

    dialog.querySelector(":scope > #drawer-tabs")?.remove();
    dialog.className = "dialog drawer business-drawer";
    title.textContent = "合同到期预警 · 全部明细";
    subtitle.textContent = note.textContent = "";
    subtitle.hidden = note.hidden = true;
    const closeAction = document.createElement("button");
    closeAction.type = "button";
    closeAction.className = "btn";
    closeAction.textContent = "关闭";
    closeAction.addEventListener("click", () => close.click());
    actions.replaceChildren(closeAction);
    body.replaceChildren(contents);
    body.scrollTop = 0;

    const render = () => {
      if (contents.isConnected && !overlay.hidden) {
        renderProcurementContractExpiryRows(contents, contractLocalDate.format(Date.now()), filters);
      }
    };
    bindProcurementContractExpiryFilters(contents.querySelector(".pb-contract-expiry-filters"), filters, render);
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    renderOpenProcurementContractDetail = render;
    render();
    close.focus({ preventScroll: true });

    const observeClose = new MutationObserver(() => {
      if (contents.isConnected && !overlay.hidden) return;
      observeClose.disconnect();
      if (renderOpenProcurementContractDetail === render) renderOpenProcurementContractDetail = null;
      if (overlay.hidden && trigger.isConnected) trigger.focus({ preventScroll: true });
    });
    observeClose.observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
    observeClose.observe(body, { childList: true });
  }

  function procurementContractWarnings(today) {
    const todayTime = Date.parse(today);
    return procurementContractExpiryRows.flatMap(contract => {
      const { end, approved, returned } = contract;
      const reminder = procurementContractReminderDate(end);
      const { tone, label } = procurementContractReturnLight(approved, returned, today);
      if (today < reminder && tone !== "yellow" && tone !== "red") return [];
      return [{ ...contract, reminder, tone, label, daysToExpiry: (Date.parse(end) - todayTime) / 86400000 }];
    });
  }

  function renderProcurementContractExpiryRows(container, today, filters, limit = Infinity) {
    const toolbar = container.querySelector(".pb-contract-expiry-filters");
    const { chain, expiryStatus, tone: selectedTone } = filters;
    const table = container.querySelector(".pb-contract-expiry-list table");
    const body = table.tBodies[0];
    body.replaceChildren();

    const warnings = procurementContractWarnings(today);
    const matching = warnings.filter(({ daysToExpiry, tone }) =>
      (expiryStatus === "all" || expiryStatus === (daysToExpiry < 0 ? "expired" : "unexpired"))
      && (selectedTone === "all" || selectedTone === tone)
    );
    if (toolbar) syncRiskChainGroup(toolbar.querySelector("[data-pb-risk-chain-group]"), riskChainCounts(matching), chain);
    const rows = matching.filter((row) => riskChainMatches(row.chain, chain)).sort((a, b) => a.daysToExpiry - b.daysToExpiry);
    for (const contract of rows.slice(0, limit)) {
      const { name, code, start, end, reminder, daysToExpiry, tone, label } = contract;
      const row = body.insertRow();
      row.insertCell().textContent = name;
      row.insertCell().textContent = code;
      const statusCell = row.insertCell();
      statusCell.className = "center";
      const statusTag = document.createElement("span");
      statusTag.className = "tag green";
      statusTag.textContent = "正常";
      statusTag.title = `自动提醒日 ${reminder}`;
      statusCell.append(statusTag);

      const range = row.insertCell();
      range.className = "pb-contract-expiry-dates";
      const begin = document.createElement("time");
      begin.dateTime = begin.textContent = start;
      const expiry = document.createElement("time");
      expiry.dateTime = expiry.textContent = end;
      const countdown = document.createElement("small");
      if (daysToExpiry < 0) {
        countdown.className = "is-expired";
        countdown.textContent = `已到期 ${-daysToExpiry} 天`;
      } else {
        const remaining = document.createElement("span");
        remaining.className = "pb-contract-expiry-remaining";
        remaining.textContent = daysToExpiry;
        countdown.append("距到期还剩 ", remaining, " 天");
      }
      range.append(begin, " — ", expiry, countdown);

      for (const [field] of procurementContractInfoColumns) {
        row.insertCell().textContent = contract[field] || "—";
      }

      const recoveryCell = row.insertCell();
      recoveryCell.className = "center";
      const light = document.createElement("span");
      light.className = `pp-traffic pp-traffic-${tone}`;
      const pill = document.createElement("i");
      pill.className = "pp-traffic-pill";
      pill.setAttribute("aria-hidden", "true");
      light.setAttribute("role", "img");
      light.setAttribute("aria-label", label);
      light.title = label;
      light.append(pill);
      recoveryCell.append(light);
    }
    if (!body.rows.length) {
      const empty = body.insertRow().insertCell();
      empty.colSpan = table.tHead.rows[0].cells.length;
      empty.className = "center";
      empty.textContent = warnings.length ? "暂无符合筛选条件的合同" : "暂无到期或回传预警";
    }
  }

  function renderProcurementContractExpiryRisk(card) {
    const now = Date.now();
    const today = contractLocalDate.format(now);
    const list = card.querySelector(":scope > .pb-contract-expiry-list");
    if (list && card.dataset.pbContractAsOf === today) return;
    if (!list) mountProcurementContractExpiryRisk(card);
    card.dataset.pbContractAsOf = today;
    renderProcurementContractExpiryRows(card, today, procurementContractExpiryFilters, procurementContractPreviewLimit);

    window.clearTimeout(procurementContractDateRefresh);
    const nextDay = procurementDateOffset(today, 1);
    const nextMidnight = Date.parse(`${nextDay}T00:00:00+08:00`);
    procurementContractDateRefresh = window.setTimeout(refreshProcurementContractExpiryRisk, nextMidnight - now + 50);
  }

  const procurementLossReferenceState = {
    period: null, platforms: new Set(riskPlatformOptions), seasons: new Set(), chain: "all"
  };

  function procurementLossFilters() {
    const { period, platforms, seasons, chain } = procurementLossReferenceState;
    const selected = riskPlatformOptions.filter((platform) => platforms.has(platform));
    const platform = selected.length === riskPlatformOptions.length ? "all" : selected.length === 1 ? selected[0] : selected;
    return { period, platform, season: seasons.size ? [...seasons] : "all", chain };
  }

  window.__PROCUREMENT_LOSS_RANKING__.procurementFilters = procurementLossFilters;

  function renderProcurementLossFacets(card) {
    const facets = card.querySelector(".rp-loss-filter-groups");
    const board = card.querySelector(".rp-items");
    const allLink = card.querySelector('[data-risk="2"]');
    const ranking = window.__PROCUREMENT_LOSS_RANKING__;
    if (!facets || !board || !allLink || !ranking) return;
    const { platforms, seasons, chain } = procurementLossReferenceState;
    const preview = ranking.preview(procurementLossFilters());
    facets.innerHTML = `
      ${riskPlatformMarkup("data-pb-loss-platform-choice", platforms, preview.platformCounts)}
      <div class="pb-risk-facet-group pb-risk-filter-divider" role="group" aria-label="季品多选">
        ${["all", ...window.FilterCatalog.seasons].map((value) => `<button type="button" data-pb-loss-season-choice="${value}" aria-pressed="${value === "all" ? !seasons.size : seasons.has(value)}">${value === "all" ? "全部" : value}<b>${preview.seasonCounts[value]}</b></button>`).join("")}
      </div>
      ${riskChainMarkup(preview.chainCounts, chain)}`;
    allLink.textContent = `查看全部 ${preview.total} ›`;

    const template = document.createElement("template");
    template.innerHTML = preview.entries || '<div class="empty">当前筛选下暂无亏损产品</div>';
    for (const row of template.content.querySelectorAll(".rp-loss-entry")) {
      row.setAttribute("role", "row");
      row.querySelector(".rp-entry-main")?.setAttribute("role", "presentation");
      row.querySelector("header")?.setAttribute("role", "cell");
      row.querySelector(".rp-loss-values")?.setAttribute("role", "presentation");
      row.querySelectorAll(".rp-quality-metric").forEach((cell) => cell.setAttribute("role", "cell"));
    }
    for (const image of template.content.querySelectorAll("img.risk-thumb")) {
      const key = image.dataset.productSampleKey || resolveProcurementProductSampleKey({ title: image.alt, mediaKind: "product" });
      const sample = window.__PRODUCT_SAMPLE_IMAGES__?.[key];
      if (sample) { image.src = sample; image.dataset.productSampleKey = key; }
      image.loading = "lazy";
      image.decoding = "async";
    }
    const header = board.querySelector(".rp-loss-columns");
    board.replaceChildren(...(header ? [header] : []), template.content);
  }
  let procurementLossReferenceObserver = null;
  let procurementLossReferenceSyncPending = false;
  let procurementLossReferenceHeading = null;

  function mountProcurementLossReferenceStyles() {
    if (document.getElementById("pb-loss-reference-styles")) return;
    const rules = [];
    const visit = (list) => {
      for (const rule of list) {
        if (rule.type === CSSRule.STYLE_RULE && rule.selectorText?.includes("#riskrail")) {
          rules.push(rule.cssText.replaceAll("#riskrail", "#pb-loss-riskrail"));
        } else if (rule.cssRules?.length) {
          const start = rules.length;
          visit(rule.cssRules);
          if (rules.length > start && rule.conditionText) {
            const nested = rules.splice(start).join("\n");
            rules.push(`@${rule.type === CSSRule.MEDIA_RULE ? "media" : "supports"} ${rule.conditionText}{${nested}}`);
          }
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try { visit(sheet.cssRules); } catch { /* 外部样式不影响单文件规则 */ }
    }
    const style = document.createElement("style");
    style.id = "pb-loss-reference-styles";
    style.textContent = rules.join("\n");
    document.head.append(style);
  }

  function syncProcurementLossReference() {
    procurementLossReferenceSyncPending = false;
    const source = document.querySelector("#riskrail > .rp-loss-wide");
    const host = view.querySelector("#pb-loss-riskrail");
    if (!source || !host) return;
    const clone = source.cloneNode(true);
    if (procurementLossReferenceHeading && !clone.querySelector(".rp-board-period")) {
      clone.querySelector(":scope > .rhead")?.replaceWith(procurementLossReferenceHeading.cloneNode(true));
    }
    const boardHead = clone.querySelector(":scope > .rhead");
    if (boardHead) {
      const periodControl = boardHead.querySelector(".rp-board-period");
      const allLink = clone.querySelector('[data-risk="2"]');
      const heading = document.createElement("h3");
      heading.innerHTML = '<i class="riskbadge" aria-hidden="true"></i>亏损产品预警';
      heading.append(createProcurementRiskRuleHelp(7, procurementRiskCategories[7]));
      boardHead.replaceChildren(heading);
      if (periodControl) boardHead.append(periodControl);
      if (allLink) {
        allLink.classList.add("link");
        boardHead.append(allLink);
      }
    }
    clone.querySelector('.rp-items[aria-label="亏损产品榜"]')?.setAttribute("aria-label", procurementRiskCategories[7]);
    clone.removeAttribute("data-rp-board");
    clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    host.replaceChildren(clone);
    renderProcurementLossFacets(clone);
    const period = clone.querySelector(".rp-board-period");
    if (period) {
      window.__PROCUREMENT_LOSS_RANKING__?.mountPeriod(period, procurementLossReferenceState.period, (value) => {
        procurementLossReferenceState.period = value;
        renderProcurementLossFacets(clone);
      });
    }
  }

  function scheduleProcurementLossReferenceSync() {
    if (procurementLossReferenceSyncPending) return;
    procurementLossReferenceSyncPending = true;
    requestAnimationFrame(syncProcurementLossReference);
  }

  function renderProcurementLossReference(card) {
    const source = document.querySelector("#riskrail > .rp-loss-wide");
    if (!source) return false;
    if (!procurementLossReferenceHeading && source.querySelector(".rp-board-period")) {
      procurementLossReferenceHeading = source.querySelector(":scope > .rhead")?.cloneNode(true);
    }
    mountProcurementLossReferenceStyles();
    if (!card.classList.contains("pb-loss-reference-card")) card.classList.add("pb-loss-reference-card");
    let host = card.querySelector(":scope > .pb-loss-reference-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "pb-loss-reference-host";
      host.id = "pb-loss-riskrail";
      card.append(host);
      host.addEventListener("click", (event) => {
        const button = event.target.closest("button,[role='button']");
        if (!button) return;
        const state = procurementLossReferenceState;
        const filter = ["data-pb-loss-platform-choice", "data-pb-loss-season-choice", "data-pb-risk-chain"].find((attribute) => button.hasAttribute(attribute));
        if (filter) {
          const value = button.getAttribute(filter);
          if (filter === "data-pb-loss-platform-choice") state.platforms = toggleRiskPlatform(state.platforms, value);
          else if (filter === "data-pb-risk-chain") state.chain = value;
          else if (value === "all") state.seasons.clear();
          else if (state.seasons.has(value)) state.seasons.delete(value);
          else state.seasons.add(value);
          renderProcurementLossFacets(host.firstElementChild);
          host.querySelector(`[${filter}="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
          return;
        }
        if (button.matches("[data-risk='2']")) {
          event.preventDefault();
          event.stopPropagation();
          window.__PROCUREMENT_LOSS_RANKING__?.openList(procurementLossFilters());
          return;
        }
        if (button.hasAttribute("data-riskitem")) {
          event.preventDefault();
          event.stopPropagation();
          const [, id] = button.dataset.riskitem.split(",").map(Number);
          window.__PROCUREMENT_LOSS_RANKING__?.openProduct(id, procurementLossFilters());
        }
      }, true);
    }
    if (!procurementLossReferenceObserver) {
      procurementLossReferenceObserver = new MutationObserver((mutations) => {
        const touchesLossBoard = mutations.some((mutation) => {
          const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
          if (target?.matches?.("#riskrail > .rp-loss-wide") || target?.closest?.("#riskrail > .rp-loss-wide")) return true;
          return [...mutation.addedNodes, ...mutation.removedNodes].some((node) =>
            node instanceof Element
            && (node.matches(".rp-loss-wide") || node.querySelector?.(".rp-loss-wide"))
          );
        });
        if (touchesLossBoard) scheduleProcurementLossReferenceSync();
      });
      procurementLossReferenceObserver.observe(document.getElementById("riskrail"), { childList: true, subtree: true });
    }
    if (!host.firstElementChild) syncProcurementLossReference();
    return true;
  }



  const registerProcurementWarning = window.__PB_MANAGEMENT_RUNTIME__.diagnosis.registerWarning;
  const costWarningSource = window.__PROCUREMENT_COST_WARNING__;
  const supplierReviews = {
    1: "核对延期任务及应交付物，确认责任人和完成时间。",
    2: "核对缺失的必填资料及适用协议，落实补交。",
    3: "复核供应商评级及对应质量记录，确认整改进展。",
    4: "核对行政处罚与诉讼记录，确认对合作的影响。",
    5: "核对资质有效期与续证进度。"
  };
  for (const { value, label } of procurementSupplierRiskTabs) {
    registerProcurementWarning("supplier:" + value, label, () => buildProcurementSupplierRiskRows(value).map(row => ({
      id: row.supplierName, objectType: "supplier", name: row.supplierName, reference: row.id,
      category: row.chain, owner: row.buyer,
      facts: value === 1 ? [
        ["引入产品", row.productName], ["延期任务", formatProcurementSupplierTaskDelays(row.delayedTasks)],
        ["整体延期", row.delayDays + " 天"], ["当前状态", row.status]
      ] : row.previewItem.metrics.map(([label, value]) => [label, value]),
      review: supplierReviews[value]
    })));
  }

  costWarningSource.labels.forEach((label, type) => {
    registerProcurementWarning("cost:" + type, label, ({ period }) => {
      if (type === 1 && !costWarningSource.rateTargetsConfigured()) return null;
      return costWarningSource.getPreview(type, period).items.map(item => {
        const row = item.tableRecord;
        const category = riskChainName(item.chain);
        return {
          id: row.productCode || costWarningSource.warningIdentity(type, row),
          objectType: "product", name: row.name || row.productCode, reference: row.productCode || row.id,
          category, categories: type === 4 ? window.FilterCatalog.chains : [category].filter(Boolean), owner: row.owner,
          facts: [["数据日期", row.date], ...row.result.alerts.map(({ label, value, basis, extra }) =>
            [label, type === 3 ? value + " · " + basis : extra ? value + " · " + extra : value])],
          review: type === 4
            ? "核对同口径物料报价及波动幅度，评估对受影响产品采购成本的影响。"
            : type === 3 ? "核对命中的翻新费率或单台费用及其比较基准，确认超出幅度。"
            : "核对当前报价、目标与触发指标，确认差额及处理措施。"
        };
      });
    });
  });

  registerProcurementWarning("project-delay", "项目延期预警", () => procurementProjectRiskRows.map(row => ({
    id: row.code, objectType: "product", name: row.name, reference: row.code, category: row.chain, owner: row.buyer,
    facts: [["项目红绿灯", row.status], ["卡点阶段", row.currentStage], ["延期", row.delayDays + " 天"],
      ["计划完成时间", row.originalPlan], ["实际完成时间", row.actualCompleted]],
    review: "核对项目延期阶段与采购责任，确认节点调整及处理进展。"
  })));

  registerProcurementWarning("delivery-new", deliveryWarningTabs.get("0"), ({ bounds }) =>
    getProcurementNewMachineDeliveryDefinition(bounds).items.map(item => ({
      id: item.spuCode, objectType: "product", name: item.title, reference: item.spuCode, category: item.chain,
      owner: item.buyer,
      facts: [["考核期", bounds.start + " 至 " + bounds.cutoff], ...item.metrics.map(([label, value]) =>
        [label === newMachineDeliveryLabels.at(-1) ? "榜单交付及时率" : label, value])],
      evidenceNotes: [
        "榜单交付及时率按考核期内良品库存合计除以计划产量。",
        "新机交付及时率的策略口径为（期内已交付量＋期内最新良品库存）÷期内计划产量。同一 SPU 的已交付量和最新库存快照待核。"
      ],
      review: "核对计划产量、良品库存和交付记录，确认差额与补齐安排。"
    }))
  );
  registerProcurementWarning("delivery-refurbished", deliveryWarningTabs.get("1"), ({ bounds }) => {
    // Keep outstanding late orders in scope after the month in which their deadlines fell.
    const windowStart = bounds.start.slice(0, 4) + "-01-01";
    return getRefurbishedDeliveryRiskItems({ ...bounds, start: windowStart })
      .filter(item => item.undeliveredUnits > 0 || procurementRiskMetric(item, "应交付时间") >= bounds.start)
      .map(item => ({
        id: item.purchaseNumber + "|" + item.sku, objectType: "product",
        name: item.title, reference: item.sku, category: item.chain,
        facts: [["采购单编码", item.purchaseNumber], ["SKU码", item.sku], ["超期", item.overdueDays + " 天"],
          ...item.metrics.map(([label, value]) => [label, value])],
        evidenceNotes: [
          "延期榜按应交付日期归期。采购日期加 33 个自然日为应交付日期。",
          "库存管控的翻新闭环率按实际完成交付日归期，以采购单＋SKU计数。达标数为下单后 33 天内完成交付的单数。"
        ],
        review: "按采购单和 SKU 核对 33 天考核交付时间、未交付数量及交付计划。"
      }));
  });

  registerProcurementWarning("loss", "亏损产品预警", ({ today }) => window.__PROCUREMENT_LOSS_RANKING__.warningRows(today));
  registerProcurementWarning("contract-expiry", "合同到期预警", ({ today }) => procurementContractWarnings(today).map(row => ({
    id: row.code, objectType: "contract", name: row.name, reference: row.code, category: row.chain, owner: row.buyer,
    facts: [["合同编号", row.code], ["签约方", row.partyB], ["到期提醒日", row.reminder],
      ["合同到期日", row.end], ["回收状态", row.label]],
    review: "核对续签安排、盖章流程和回传记录，确认当前处理状态。"
  })));

  window.__PB_MANAGEMENT_RUNTIME__.diagnosis.registerClues("risk", ({ today, checkCurrent }) => {
    if (!checkCurrent) return [];
    const omissions = new Map();
    for (const row of buildProcurementSupplierRiskRows(2)) {
      if (!row.missingDocuments.length) continue;
      const key = [row.supplierName, row.chain, ...row.missingDocuments].join("|");
      if (omissions.has(key)) continue;
      omissions.set(key, {
        tab: "omission", objectType: "supplier", id: "supplier-material-review|" + row.id, date: today, category: row.chain,
        name: row.supplierName, reference: row.id, owner: row.buyer, source: "供应商信息缺失预警",
        facts: [["缺失资料", row.missingDocuments.join("、")], ["供应商状态", row.supplierStatus]],
        review: "核对必填资料的提交要求、责任和补交记录。"
      });
    }
    const delays = new Map();
    for (const row of buildProcurementSupplierRiskRows(1)) {
      if (row.status !== "未完成" || !row.delayedTasks.length) continue;
      const key = [row.productName, row.supplierName, ...row.delayedTasks.map(({ name }) => name)].join("|");
      if (delays.has(key)) continue;
      delays.set(key, {
        tab: "blocker", objectType: "product", id: "supplier-handoff-review|" + row.id, date: today, category: row.chain,
        name: row.productName, reference: row.supplierName, owner: row.buyer, source: "供应商引入延期预警",
        facts: [["延期任务", formatProcurementSupplierTaskDelays(row.delayedTasks)],
          ["计划完成", row.planEnd], ["来源记录", row.id]],
        review: "核对延期任务的交付物、交接记录和实际阻塞环节。"
      });
    }
    const costWarnings = window.__PROCUREMENT_COST_WARNING__;
    const { costQuoteComparisons } = costWarnings;
    const costRows = costWarnings.getPreview(0).items.map(item => {
      const row = item.tableRecord;
      return {
        tab: "solution", objectType: "product", id: "cost-review|" + row.id, date: today, category: riskChainName(item.chain),
        name: row.name || row.productCode, reference: row.productCode, owner: row.owner, source: "超目标成本预警",
        facts: [...costQuoteComparisons.flatMap(({ targetLabel, targetKey, actualLabel, actualKey }) => [
          [targetLabel, Number.isFinite(row[targetKey]) ? row[targetKey] + " 元" : ""],
          [actualLabel, Number.isFinite(row[actualKey]) ? row[actualKey] + " 元" : ""]
        ]), ["命中条件", row.result.hits.join("、")], ["报价阶段", row.stage], ["报价记录日期", row.date],
          ["报价数据来源", row.source], ["来源记录", row.id]],
        review: "核对已登记的成本处理措施、验证条件及责任安排。"
      };
    });
    const resources = procurementDelayProjects(procurementProjectRiskRows)
      .filter(row => row.rootCause === "试产资源排期冲突")
      .map(row => ({
        tab: "focus-shift", objectType: "project", id: "resource-review|" + row.code, date: today, category: riskChainName(row.chain),
        name: row.name, reference: row.code, owner: row.buyer, source: "项目延期预警",
        facts: [["台账根因", row.rootCause], ["计划完成", row.originalPlan], ["实际完成", row.actualCompleted],
          ["延期天数", row.delayDays + " 天"]],
        review: "核对试产资源排期、实际安排和获批的优先顺序。"
      }));
    return [...omissions.values(), ...delays.values(), ...costRows, ...resources];
  });

  window.__PB_MANAGEMENT_RUNTIME__.diagnosis.register("risk", ({ chain, metric, today }) => {
    const runtime = window.__PB_MANAGEMENT_RUNTIME__;
    const matches = row => riskChainMatches(row.chainName ?? row.chain, chain);
    const current = { start: today, end: today };
    const supplierLabels = ["引入延期", "供应商信息缺失", "资质有效性", "劣质供应商", "行政法律风险"];
    const supplierValues = supplierLabels.map((label, index) =>
      metric(label, buildProcurementSupplierRiskRows(index + 1).filter(matches).length, " 条"));
    const cost = window.__PROCUREMENT_COST_WARNING__;
    const costValues = cost.labels.map((label, type) => {
      const part = cost.getPreview(type);
      if (type === 1 && !cost.rateTargetsConfigured()) return metric(label, "费率目标未配置");
      return metric(label, part.items.filter(row => type === 4 || matches(row)).length, " 条");
    });
    const delayRows = procurementProjectRiskRows.filter(matches);
    const delivery = runtime.getMetricPeriodRange(deliveryRiskPeriod || {
      mode: "month", year: Number(today.slice(0, 4)), value: Number(today.slice(5, 7))
    });
    const newOrders = getProcurementNewMachineDeliveryDefinition(delivery).items.filter(matches);
    const refurbished = getRefurbishedDeliveryRiskItems(delivery).filter(matches);
    const successCount = refurbished.filter(row => row.metrics.some(([label, value]) => label === "状态" && value === "交付完成")).length;
    const lossFilters = procurementLossFilters();
    const loss = window.__PROCUREMENT_LOSS_RANKING__.preview({ ...lossFilters, chain });
    const contracts = procurementContractWarnings(today).filter(matches);
    return [
      { name: "供应商预警", period: current, source: "看板内置台账", values: supplierValues,
        basis: "按五个子榜原判定统计，保留阶段延期、缺失资料及适用协议条件。各榜单位独立。" },
      { name: "成本管控预警", period: "各警种现有台账", source: cost.sourceName(),
        values: costValues, basis: `超目标成本取${cost.costQuoteSource}，渠道报价或工厂报价任一超目标即入榜。费率取系统管理目标。物料波动取长江有色金属网公开现货报价。` },
      { name: "项目延期预警", period: "榜单当前快照", source: "看板内置台账",
        values: [metric("在榜记录", delayRows.length, " 条"), metric("红灯", delayRows.filter(row => row.status === "红灯").length, " 条")],
        basis: "沿用项目延期预警列表。该榜与项目卡点使用不同入选条件，分别统计。" },
      { group: "部门管理", name: "产品延期榜单", period: "榜单当前快照", source: "看板内置台账",
        values: [metric("采购部责任相关项目", procurementDelayProjects(delayRows).length, " 项")],
        basis: "取自自选品管理的产品延期榜单。责任部门须包含采购部。" },
      { name: "订单交付预警", period: delivery, source: "看板内置台账",
        values: [metric("新机交付未达标", newOrders.length, " 个 SPU"), metric("翻新延期", refurbished.length, " 个采购单 × SKU"),
          metric("翻新交付中", refurbished.length - successCount, " 条"), metric("翻新延期交付完成", successCount, " 条")],
        basis: "新机按考核期良品库存数合计除以计划产量合计，沿用 97% 入榜阈值。翻新按采购日期加 33 个自然日归期。" },
      { name: "亏损产品预警", period: loss.period || "榜单所选期间",
        values: [metric("在榜产品", loss.total, " 个"), metric("平台", Array.isArray(lossFilters.platform) ? lossFilters.platform.join("、") : lossFilters.platform === "all" ? "全平台" : lossFilters.platform)],
        basis: "按当前平台及季品口径读取净利润率小于 0 的榜单。亏损测算与财务实际利润分别使用。" },
      { name: "合同到期预警", period: current, source: "看板内置台账",
        values: [metric("在榜合同", contracts.length, " 份"), metric("已到期", contracts.filter(row => row.end < today).length, " 份"),
          metric("回收红灯", contracts.filter(row => row.tone === "red").length, " 份"), metric("回收黄灯", contracts.filter(row => row.tone === "yellow").length, " 份")],
        basis: "按到期提醒日和审批后的回传期限核对，回收灯色沿用源榜计算。" }
    ];
  });


  const returnRanking = window.__PROCUREMENT_RETURN_RANKINGS__;
  const returnRankingsState = new Map();
  const returnProductTypes = [["all", "全部"], ["new", "新品"], ["old", "老品"]];
  const returnSeasons = [["all", "全部"], ...window.FilterCatalog.seasons.map(season => [season, season])];
  const returnChains = riskChainOptions.map(chain => [chain, chain === "all" ? "全部" : chain]);

  function returnRankingState(kind) {
    if (!returnRankingsState.has(kind)) {
      returnRankingsState.set(kind, {
        period: returnRanking.period(), platforms: new Set(["抖音", "天猫"]),
        productType: "all", attribute: "all", chain: "all"
      });
    }
    return returnRankingsState.get(kind);
  }

  function returnRankingFilters(state) {
    const { period, platforms, productType, attribute, chain } = state;
    const selected = riskPlatformOptions.filter(platform => platforms.has(platform));
    return {
      period, productType, attribute, chain,
      platform: selected.length === riskPlatformOptions.length ? "all" : selected
    };
  }

  function returnRankingTags(label, key, options, selected, counts) {
    return `<div class="pb-risk-facet-group pb-risk-filter-divider" role="group" aria-label="${label}">
      ${options.map(([value, text]) => `<button type="button" data-pb-return-${key}="${value}"
        aria-pressed="${selected === value}">${text}<b>${counts[value] || 0}</b></button>`).join("")}
    </div>`;
  }

  function renderProcurementReturnRanking(card, categoryIndex) {
    const kind = procurementReturnRankings.get(categoryIndex);
    const state = returnRankingState(kind);
    const filters = returnRankingFilters(state);
    const signature = JSON.stringify([filters, returnRanking.revision()]);
    const mounted = card.dataset.pbReturnKind === String(kind) && card.querySelector(".pb-return-ranking-cards");
    if (mounted && card.dataset.pbReturnSignature === signature) return;
    const title = returnRanking.title(kind);
    if (!mounted) {
      card.classList.add("pb-return-ranking");
      card.innerHTML = `<div class="rhead">
        <h3>${title}</h3>
        <div class="pb-return-ranking-actions">
          <div class="pb-return-ranking-period"></div>
          <button type="button" class="link pb-return-ranking-all">查看全部</button>
        </div>
      </div>
      <div class="pb-return-ranking-facets" role="group" aria-label="${title}筛选"></div>
      <div class="pb-return-ranking-range"></div>
      <div class="rp-items pb-return-ranking-cards" aria-label="${title}产品"></div>`;
      card.querySelector(".rhead h3").append(createProcurementRiskRuleHelp(categoryIndex, title));
      returnRanking.mountPeriod(card.querySelector(".pb-return-ranking-period"), kind, state.period, period => {
        state.period = period;
        renderProcurementReturnRanking(card, categoryIndex);
      });
      card.querySelector(".pb-return-ranking-all").onclick = () => returnRanking.openList(kind, returnRankingFilters(state));
      card.querySelector(".pb-return-ranking-facets").onclick = event => {
        const button = event.target.closest("button");
        if (!button) return;
        const { pbReturnPlatform, pbReturnProductType, pbReturnAttribute, pbReturnChain } = button.dataset;
        if (pbReturnPlatform) state.platforms = returnRanking.togglePlatform(state.platforms, pbReturnPlatform);
        else if (pbReturnProductType) state.productType = pbReturnProductType;
        else if (pbReturnAttribute) state.attribute = pbReturnAttribute;
        else if (pbReturnChain) state.chain = pbReturnChain;
        else return;
        const focusAttribute = [...button.attributes].find(attribute => attribute.name.startsWith("data-"));
        renderProcurementReturnRanking(card, categoryIndex);
        card.querySelector(`[${focusAttribute.name}="${CSS.escape(focusAttribute.value)}"]`)?.focus({ preventScroll: true });
      };
      card.querySelector(".pb-return-ranking-cards").onclick = event => {
        const trigger = event.target.closest("[data-rp-platform-detail], [data-riskitem]");
        if (!trigger) return;
        event.preventDefault();
        event.stopPropagation();
        let target = trigger.dataset.rpPlatformDetail ? JSON.parse(trigger.dataset.rpPlatformDetail) : null;
        if (!target) {
          const spuId = trigger.closest("[data-rp-spu]")?.dataset.rpSpu;
          const row = returnRanking.rows(kind, returnRankingFilters(state)).find(item => item.spuId === spuId);
          if (row) target = { spuId, platform: row.channel };
        }
        if (target) returnRanking.openProduct(kind, target, state.period);
      };
    }
    const result = returnRanking.preview(kind, filters);
    card.querySelector(".pb-return-ranking-all").textContent = `查看全部 ${result.rows.length} ›`;
    card.querySelector(".pb-return-ranking-facets").innerHTML = `
      ${riskPlatformMarkup("data-pb-return-platform", state.platforms, result.platformCounts, true)}
      ${returnRankingTags("新老品筛选", "product-type", returnProductTypes, state.productType, result.typeCounts)}
      ${returnRankingTags("季品筛选", "attribute", returnSeasons, state.attribute, result.seasonCounts)}
      ${returnRankingTags("链群筛选", "chain", returnChains, state.chain, result.chainCounts)}`;
    card.querySelector(".pb-return-ranking-range").innerHTML = `<span>${result.currentRange}</span>${
      result.previousRange ? ` <span class="pb-return-ranking-versus">vs</span> <span>${result.previousRange}</span>` : ""}`;
    card.querySelector(".pb-return-ranking-cards").innerHTML = result.cards ||
      '<div class="pb-return-ranking-empty">当前筛选下暂无入榜产品</div>';
    card.dataset.pbReturnKind = String(kind);
    card.dataset.pbReturnSignature = signature;
  }

  for (const kind of procurementReturnRankings.values()) {
    const title = returnRanking.title(kind);
    const sourceKey = kind === 6 ? "returns-worse" : "returns-gap";
    window.__PB_MANAGEMENT_RUNTIME__.diagnosis.registerWarning(sourceKey, title, ({ today }) =>
      returnRanking.evidence(kind, today));
  }
  window.__PB_MANAGEMENT_RUNTIME__.diagnosis.register("returns", ({ chain, metric }) =>
    [...procurementReturnRankings.values()].map(kind => {
      const filters = { ...returnRankingFilters(returnRankingState(kind)), chain };
      const rows = returnRanking.rows(kind, filters);
      return {
        name: returnRanking.title(kind), period: { start: filters.period.start, end: filters.period.end },
        source: "产品链看板经营台账",
        values: [metric("在榜产品", new Set(rows.map(row => row.spuId)).size, " 个 SPU"),
          metric("在榜产品与平台", rows.length, " 条")],
        basis: kind === 6 ? "按成熟区间对比总退与已收退的环比变化。" : "按总退和已收退的目标偏差及销量判定。"
      };
    })
  );

  function renderProcurementRiskTop8(card, categoryIndex) {
    if (procurementReturnRankings.has(categoryIndex)) {
      renderProcurementReturnRanking(card, categoryIndex);
      return;
    }
    if (categoryIndex === 8) {
      renderProcurementContractExpiryRisk(card);
      return;
    }
    if (categoryIndex === 7) {
      renderProcurementLossReference(card);
      return;
    }
    if (categoryIndex === 3) ensureDeliveryRiskPeriod(card);
    const warningPeriod = syncProcurementWarningPeriod(card, categoryIndex);
    const definition = getProcurementRiskDefinition(card, categoryIndex, warningPeriod);
    if (!definition) return;

    const sourceRows = getProcurementRiskSourceRows(card);
    sourceRows.forEach((row) => {
      if (!row.classList.contains("pb-risk-source-hidden")) row.classList.add("pb-risk-source-hidden");
      if (row.getAttribute("aria-hidden") !== "true") row.setAttribute("aria-hidden", "true");
      if (row.tabIndex !== -1) row.tabIndex = -1;
    });
    card.querySelectorAll(":scope > .riskfoot, :scope > .empty, :scope > .dp-empty").forEach((node) => {
      if (!node.classList.contains("pb-risk-source-hidden")) node.classList.add("pb-risk-source-hidden");
      if (node.getAttribute("aria-hidden") !== "true") node.setAttribute("aria-hidden", "true");
    });

    const seasonalItems = categoryIndex === 3 ? syncDeliveryRiskSeason(card, definition.items) : definition.items;
    const chain = syncProcurementRiskHeaderChain(card, categoryIndex, seasonalItems);
    const items = seasonalItems.filter((item) => riskChainMatches(item.chain, chain));
    const allLink = card.querySelector(":scope > .rhead > .link");
    if (allLink) {
      const material = categoryIndex === 1 && getProcurementRiskFilterSelect(card)?.value === "4";
      const total = categoryIndex in riskChainSelections && !material ? items.length : definition.total;
      const label = categoryIndex === 0 || categoryIndex === 2 ? "查看全部 ›" : `查看全部 ${total} ›`;
      if (allLink.textContent.trim() !== label) allLink.textContent = label;
    }

    const typeKey = getProcurementRiskFilterSelect(card)?.value || "default";
    const warningPeriodKey = warningPeriod ? ":" + [warningPeriod.mode, warningPeriod.year, warningPeriod.value].join("-") : "";
    const seasonKey = categoryIndex === 3 ? ":" + deliveryRiskSeason : "";
    const materialKey = definition.materialMarket ? ":" + JSON.stringify([definition.materialMarket, definition.query]) : "";
    const definitionKey = `${categoryIndex}:${typeKey}${definition.version == null ? "" : "@" + definition.version}:${chain}${seasonKey}${warningPeriodKey}${materialKey}${definition.examples ? ":demo" : ""}`;
    const currentGrid = card.querySelector(":scope > .pb-risk-top8-grid, :scope > .pb-risk-project-list, :scope > .cw-cost-warning-list");
    if (currentGrid?.dataset.pbRiskDefinition === definitionKey) return;
    currentGrid?.remove();
    if (categoryIndex === 2) {
      renderProcurementProjectRiskList(card, definitionKey);
      return;
    }
    if (categoryIndex === 1 && definition.table) {
      const list = document.createElement("div");
      list.className = "cw-cost-warning-list";
      list.dataset.pbRiskDefinition = definitionKey;
      window.__PROCUREMENT_COST_WARNING__.renderTablePreview(list, Number(typeKey), items, chain, definition.query, definition.materialMarket);
      card.append(list);
      return;
    }
    const grid = document.createElement("div");
    grid.className = "pb-risk-top8-grid";
    grid.dataset.pbRiskDefinition = definitionKey;
    grid.setAttribute("aria-label", `${procurementRiskCategories[categoryIndex]}预警数据`);
    const imagePool = getProcurementRiskImagePool();
    const cardLimit = categoryIndex === 3 ? 9 : 8;
    if (categoryIndex in riskChainSelections && !items.length) {
      const empty = document.createElement("div");
      empty.className = "pb-risk-chain-empty";
      empty.textContent = categoryIndex === 3 ? "当前筛选范围暂无交付预警"
        : chain === "all" ? "当前范围暂无此类预警" : "当前链群暂无此类预警";
      grid.append(empty);
    }
    items.slice(0, cardLimit).forEach((item, itemIndex) => {
      grid.append(createProcurementRiskDataCard(card, item, categoryIndex, itemIndex, sourceRows, imagePool));
    });
    card.append(grid);
  }

  function createNewMachineDeliveryAction(item, cardButton = false) {
    const action = document.createElement("span");
    if (cardButton) action.className = "pb-delivery-card-action";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "link";
    button.textContent = cardButton ? "详情 ›" : "查看";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", `查看${item.title}的产品详情`);
    button.addEventListener("click", event => {
      event.stopPropagation();
      returnRanking.openDeliveryProduct(item, returnRankingFilters(returnRankingState(8)));
    });
    action.append(button);
    return action;
  }

  function renderProcurementDeliveryRiskTable(host, items, newMachine, imagePool, offset) {
    const metricLabels = newMachine ? newMachineDeliveryLabels : refurbishedDeliveryLabels;
    const isNumeric = (index) => newMachine ? index >= 2 && index <= 4 : index === 1 || index === 2;
    const table = document.createElement("table");
    table.className = newMachine ? "pb-delivery-risk-table" : "pb-delivery-risk-table is-refurbished-delivery";
    const headRow = table.createTHead().insertRow();
    const headers = [newMachine ? "SPU名称" : "SKU名称", ...metricLabels];
    if (newMachine) headers.push("操作");
    headers.forEach((label, index) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      if (label === "操作") cell.className = "pb-spu-operation";
      else if (isNumeric(index)) cell.className = "num";
      headRow.append(cell);
    });

    const tbody = table.createTBody();
    items.forEach((item, index) => {
      const row = tbody.insertRow();
      const product = document.createElement("div");
      product.className = "pb-delivery-table-product";
      const media = createProcurementRiskMedia(item, null, 3, offset + index, imagePool);
      media.classList.add("pb-delivery-table-media");
      const copy = document.createElement("span");
      const productName = document.createElement("strong");
      const productCode = document.createElement("small");
      productName.textContent = item.title;
      productCode.textContent = item.subtitle;
      copy.append(productName, productCode);
      appendDeliveryPurchaseNumber(copy, item);
      product.append(media, copy);
      row.insertCell().append(product);

      metricLabels.forEach((label, metricIndex) => {
        const [, value, tone, hint] = item.metrics.find(([metricLabel]) => metricLabel === label) || [];
        const cell = row.insertCell();
        cell.textContent = value || "—";
        if (isNumeric(metricIndex + 1)) cell.classList.add("num");
        if (tone) cell.classList.add(`is-${tone}`);
        if (hint) appendProcurementDeliveryOverdue(cell, hint);
      });
      if (newMachine) {
        const cell = row.insertCell();
        cell.className = "pb-spu-operation";
        cell.append(createNewMachineDeliveryAction(item));
      }
    });

    if (!items.length) {
      const empty = tbody.insertRow().insertCell();
      empty.colSpan = headers.length;
      empty.className = "center";
      empty.textContent = "当前筛选范围暂无交付预警";
    }
    host.replaceChildren(table);
    host.scrollTop = 0;
  }

  const normalizeDeliveryRiskQuery = (value) => String(value ?? "").normalize("NFKC").toLowerCase().replace(/[\s-]+/g, "");

  function openProcurementDeliveryRiskDialog(card) {
    const runtime = window.__PB_MANAGEMENT_RUNTIME__;
    const selectedChain = riskChainSelections[3];
    const selectedSeason = deliveryRiskSeason;
    let period;
    let active = isProcurementNewMachineDelivery(card) ? "0" : "1";
    let rows = [];
    const imagePool = getProcurementRiskImagePool();
    const pageKey = "pb-delivery-risk-pages";
    const sorts = { "0": { key: "deliveryRate", direction: "desc" }, "1": {} };

    runtime.openDrawer("订单交付预警明细", `
      <div class="pb-delivery-risk-list" data-drawer-no-tabs data-preserve-terms>
        <div class="pb-delivery-risk-toolbar">
          <div class="drawer-tabs" role="tablist" aria-label="订单交付预警榜单">
            ${[...deliveryWarningTabs].map(([id, label]) => `<button type="button" role="tab" id="pb-delivery-risk-tab-${id}"
              data-pb-delivery-risk-tab="${id}" aria-controls="pb-delivery-risk-pane">${label}</button>`).join("")}
          </div>
          <div class="pb-delivery-risk-period" role="group" aria-label="交付预警统计周期"></div>
        </div>
        <div class="pb-delivery-risk-pane" id="pb-delivery-risk-pane" role="tabpanel">
          <div class="ui-business-filters pb-delivery-risk-filters" role="group" aria-label="交付预警筛选">
            <div class="ui-search-field unified-input-group ui-business-search">
              <input type="search" class="ui-search-input" placeholder="搜索产品名称 / 产品编码"
                aria-label="搜索产品名称或产品编码" autocomplete="off" data-pb-delivery-risk-query>
              <button type="button" class="ui-search-clear" aria-label="清空产品搜索" data-pb-delivery-risk-query-clear hidden>×</button>
            </div>
          </div>
          <div class="pb-delivery-risk-table-wrap" role="region" tabindex="0" aria-label="订单交付预警明细列表"></div>
          <div class="pb-delivery-risk-pagination"></div>
        </div>
      </div>`);
    const dialog = document.getElementById("dialog");
    dialog.className = "dialog drawer business-drawer pb-delivery-risk-all-dialog";
    dialog.querySelector(":scope > #drawer-tabs")?.remove();
    const subtitle = dialog.querySelector("#dialogsub");
    subtitle.textContent = "";
    subtitle.hidden = true;
    const note = dialog.querySelector("#dialognote");
    note.hidden = true;
    note.textContent = "";
    const root = dialog.querySelector(".pb-delivery-risk-list");
    const pane = root.querySelector(".pb-delivery-risk-pane");
    const tableHost = pane.querySelector(".pb-delivery-risk-table-wrap");
    const pagination = pane.querySelector(".pb-delivery-risk-pagination");
    const tabList = root.querySelector("[role=tablist]");
    const tabs = [...root.querySelectorAll("[data-pb-delivery-risk-tab]")];
    attachProcurementRiskTabRules(tabs, 3, "pbDeliveryRiskTab");
    const search = pane.querySelector("[data-pb-delivery-risk-query]");
    const searchClear = pane.querySelector("[data-pb-delivery-risk-query-clear]");
    const periodControls = root.querySelector(".pb-delivery-risk-period");

    function renderPage(requestedPage = 1) {
      const query = normalizeDeliveryRiskQuery(search.value);
      searchClear.hidden = !search.value;
      const matching = query ? rows.filter(({ title, sku, spuCode, ledgerSpuCode, purchaseNumber }) =>
        [title, sku, spuCode, ledgerSpuCode, purchaseNumber].some((value) => normalizeDeliveryRiskQuery(value).includes(query))
      ) : rows;
      const sort = sorts[active];
      const ordered = runtime.drawerNumericSort.rows(matching, sort, (row, key) => row[key]);
      const newMachine = active === "0";
      const columns = newMachine
        ? [[2, "plannedQuantity"], [3, "goodQuantity"], [4, "deliveryRate"]]
        : [[1, "purchasedUnits"], [2, "deliveredUnits"]];
      const size = runtime.listPagination.pageSize(pageKey, 10);
      const page = Math.max(1, Math.min(requestedPage, Math.ceil(ordered.length / size)));
      const start = (page - 1) * size;
      renderProcurementDeliveryRiskTable(tableHost, ordered.slice(start, start + size), newMachine, imagePool, start);
      const table = tableHost.querySelector("table");
      runtime.drawerNumericSort.headers(table, columns, sort, renderPage);
      pagination.innerHTML = runtime.listPagination.markup(ordered.length, page, size);
      runtime.listPagination.bind(pagination, renderPage, pageKey);
      return table;
    }

    function refreshRows() {
      const newMachine = active === "0";
      for (const tab of tabs) {
        const selected = tab.dataset.pbDeliveryRiskTab === active;
        tab.classList.toggle("selected", selected);
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        if (selected) pane.setAttribute("aria-labelledby", tab.id);
      }
      const bounds = runtime.getMetricPeriodRange(period);
      const definition = newMachine
        ? getProcurementNewMachineDeliveryDefinition(bounds)
        : getProcurementRefurbishedDeliveryDefinition(bounds);
      rows = filterDeliveryRiskSeason(definition.items, selectedSeason)
        .filter((row) => riskChainMatches(row.chain, selectedChain));
      renderPage();
    }

    function selectTab(tab) {
      const next = tab.dataset.pbDeliveryRiskTab;
      if (next === active) return;
      active = next;
      refreshRows();
    }

    tabList.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-pb-delivery-risk-tab]");
      if (tab) selectTab(tab);
    });
    tabList.addEventListener("keydown", (event) => {
      const index = tabs.indexOf(event.target);
      if (index === -1 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1)
        : tabs[(index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length];
      selectTab(next);
      next.focus({ preventScroll: true });
    });
    search.addEventListener("input", (event) => { if (!event.isComposing) renderPage(); });
    search.addEventListener("compositionend", () => renderPage());
    searchClear.addEventListener("click", () => {
      search.value = "";
      renderPage();
      search.focus({ preventScroll: true });
    });
    period = runtime.mountDeliveryRiskPeriod(periodControls, (selection) => {
      period = selection;
      refreshRows();
    }, deliveryRiskPeriod);
    refreshRows();
  }

  const procurementSupplierRiskCategoryTree = {
    个护类: { 男士理容: ["剃须刀", "鼻毛修剪器"], 口腔护理: ["牙刷", "冲牙器", "洁牙仪"], 个人清洁: ["电动修甲刀", "电动修脚器", "可视挖耳勺"], 美发电器: ["卷/直/烫/吹发器", "理发器"], 衣物护理: ["挂烫机", "毛球修剪器"], 洗发护发: ["洗发水", "护发素"], 身体清洁: ["沐浴露/油"], 其他: ["其他"], 保暖用品: ["暖手宝"] },
    环境类: { 两季电器: ["电风扇", "取暖器", "水暖毯", "电子灭蚊器"], 生活电器: ["空气净化器", "空调伴侣", "烘干机"] },
    清洁类: { 清洁电器: ["吸尘器", "洗地机", "除螨仪", "电动拖把", "蒸汽清洁机", "布艺清洗机", "电动清洁刷", "扫地机/擦窗机", "洗车枪"] },
    厨电类: { 食品加工: ["破壁/豆浆机", "绞肉/和面机", "煎烤机", "面条机", "炸烤箱/炸烤锅", "榨汁杯", "辅食机"], 烹饪器具: ["电火/蒸/炒锅", "电热水壶", "电饭煲"], 保鲜设备: ["保鲜真空机"], 净水设备: ["净水龙头"], 厨房用具: ["刀具类或其他", "果蔬机", "暖菜板", "玻璃杯", "饭盒/保温盒/保鲜盒", "水杯", "砧板"], 母婴用具: ["消毒柜"] },
    健康类: { 按摩器材: ["眼部按摩器/润眼仪", "颈椎按摩器/枕", "电动刮痧仪", "腹部按摩器", "按摩枪", "矫姿带", "其它按摩器材", "腰部按摩仪"], 健身器材: ["抖抖机"], 眼镜: ["老花镜", "多功能眼镜"], 保健器材: ["睡眠仪", "雾化器", "洗鼻器", "足浴桶"] }
  };
  const procurementSupplierRiskBrandOptions = ["苏泊尔", "海尔", "创维", "美的", "康佳", "和草集", "爱视健", "科家"];
  const procurementSupplierRiskDialogState = {
    tabValue: 1,
    query: "",
    projectType: "all",
    supplierStatus: "all",
    introductionType: "all",
    categoryPaths: [],
    brand: "all",
    planEnd: null,
    page: 1,
    pageSize: 20,
    ...supplierRiskDefaultSorts[1]
  };
  let procurementSupplierRiskLastRow = null;
  let procurementSupplierRiskDatePicker = null;
  let procurementSupplierRiskCategoryRoot = "个护类";
  let procurementSupplierRiskCategoryGroup = "男士理容";

  function resetProcurementSupplierRiskDialogFilters(tabValue = procurementSupplierRiskDialogState.tabValue) {
    Object.assign(procurementSupplierRiskDialogState, {
      tabValue,
      query: "",
      projectType: "all",
      supplierStatus: "all",
      introductionType: "all",
      categoryPaths: [],
      brand: "all",
      planEnd: null,
      page: 1,
      ...supplierRiskDefaultSorts[tabValue]
    });
    procurementSupplierRiskCategoryRoot = "个护类";
    procurementSupplierRiskCategoryGroup = "男士理容";
  }

  function getProcurementSupplierRiskFilteredRows() {
    const state = procurementSupplierRiskDialogState;
    const query = state.query.trim().toLocaleLowerCase();
    const period = state.datePeriods?.get(supplierRiskDateKeys[state.tabValue]);
    const rows = buildProcurementSupplierRiskRows(state.tabValue, period).filter((row) => {
      if (!riskChainMatches(row.chain, riskChainSelections[0])) return false;
      const supplierInformationView = [2, 3, 4, 5].includes(state.tabValue);
      const searchable = ([2, 3, 4, 5].includes(state.tabValue) ? row.supplierName : [row.productName, row.code, row.supplierName].join(" ")).toLocaleLowerCase();
      if (query && !searchable.includes(query)) return false;
      if (supplierInformationView) {
        if (state.supplierStatus !== "all" && row.supplierStatus !== state.supplierStatus) return false;
        if (state.introductionType !== "all" && row.supplierType !== state.introductionType) return false;
        if (state.categoryPaths.length && !state.categoryPaths.includes(row.category)) return false;
        return true;
      }
      if (state.projectType !== "all" && row.projectType !== state.projectType) return false;
      if (state.categoryPaths.length && !state.categoryPaths.includes(row.category)) return false;
      if (state.brand !== "all" && row.brand !== state.brand) return false;
      if (state.planEnd && (row.planEnd < state.planEnd.start || row.planEnd > state.planEnd.end)) return false;
      return true;
    });
    return sortProcurementSupplierRiskRows(rows, state);
  }

  function syncProcurementSupplierRiskFilterOptions(dialog) {
    const state = procurementSupplierRiskDialogState;
    const projectType = dialog.querySelector('[data-pb-supplier-risk-filter="projectType"]');
    if (projectType) projectType.value = state.projectType;
    const supplierStatus = dialog.querySelector('[data-pb-supplier-risk-filter="supplierStatus"]');
    if (supplierStatus) supplierStatus.value = state.supplierStatus;
    const introductionType = dialog.querySelector('[data-pb-supplier-risk-filter="introductionType"]');
    if (introductionType) introductionType.value = state.introductionType;
    const categoryLabel = dialog.querySelector('[data-pb-supplier-category-label]');
    if (categoryLabel) categoryLabel.textContent = [2, 3, 4, 5].includes(state.tabValue) ? "主营类目" : "产品类目";
    const categoryTrigger = dialog.querySelector('[data-pb-supplier-category-trigger]');
    if (categoryTrigger) categoryTrigger.setAttribute("aria-label", [2, 3, 5].includes(state.tabValue) ? "选择主营类目（三级产品类目）" : "选择三级产品类目");
    const categoryValue = dialog.querySelector('[data-pb-supplier-category-value]');
    if (categoryValue) {
      const emptyLabel = [2, 3, 4, 5].includes(state.tabValue) ? "全部主营类目" : "全部产品类目";
      categoryValue.textContent = state.categoryPaths.length === 0 ? emptyLabel : state.categoryPaths.length === 1 ? state.categoryPaths[0].split(" / ").at(-1) : `已选 ${state.categoryPaths.length} 项`;
      categoryValue.title = state.categoryPaths.join("、") || emptyLabel;
    }
    const brandValue = dialog.querySelector('[data-pb-supplier-brand-value]');
    if (brandValue) brandValue.textContent = state.brand === "all" ? "全部品牌" : state.brand;
    const brandClear = dialog.querySelector('[data-pb-supplier-brand-clear]');
    if (brandClear) brandClear.hidden = state.brand === "all";
    const dateValue = dialog.querySelector('[data-pb-supplier-plan-end-value]');
    if (dateValue) {
      const shortDate = (value) => value.slice(2).replaceAll("-", "/");
      dateValue.textContent = state.planEnd ? `${shortDate(state.planEnd.start)} — ${shortDate(state.planEnd.end)}` : "全部日期";
      dateValue.title = state.planEnd ? `${state.planEnd.start} — ${state.planEnd.end}` : "全部日期";
    }
  }

  function closeProcurementSupplierRiskFilterPanels(dialog) {
    procurementSupplierRiskDatePicker?.close(false);
    procurementSupplierRiskDatePicker = null;
    dialog?.querySelectorAll('[data-pb-supplier-category-panel],[data-pb-supplier-brand-panel]').forEach((panel) => {
      if (panel.matches(":popover-open")) panel.hidePopover();
    });
  }

  function positionProcurementSupplierFilterPanel(trigger, panel) {
    const anchor = trigger.getBoundingClientRect();
    const popup = panel.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - popup.width - 8))}px`;
    panel.style.top = `${Math.max(8, anchor.bottom + 6 + popup.height > innerHeight ? anchor.top - popup.height - 6 : anchor.bottom + 6)}px`;
  }

  function procurementSupplierCategoryPaths(root, group, leaf) {
    const roots = root ? [[root, procurementSupplierRiskCategoryTree[root] || {}]] : Object.entries(procurementSupplierRiskCategoryTree);
    return roots.flatMap(([rootName, groups]) => {
      const entries = group ? [[group, groups[group] || []]] : Object.entries(groups);
      return entries.flatMap(([groupName, leaves]) => (leaf ? leaves.filter((name) => name === leaf) : leaves)
        .map((name) => `${rootName} / ${groupName} / ${name}`));
    });
  }

  function renderProcurementSupplierCategoryPanel(panel, preserveScroll = false) {
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
    const scrollTop = preserveScroll ? [...panel.querySelectorAll(".pb-supplier-category-column")].map((column) => column.scrollTop) : [];
    const selected = new Set(procurementSupplierRiskDialogState.categoryPaths);
    const root = procurementSupplierRiskCategoryRoot;
    const group = procurementSupplierRiskCategoryGroup;
    const option = (level, rootName, groupName, leafName, label, current) => {
      const paths = procurementSupplierCategoryPaths(rootName, groupName, leafName);
      const selectedCount = paths.filter((path) => selected.has(path)).length;
      return `<div class="pb-supplier-category-option ${current ? "is-current" : ""}" data-pb-category-level="${level}" data-pb-category-root="${escapeHtml(rootName)}" data-pb-category-group="${escapeHtml(groupName || "")}" data-pb-category-leaf="${escapeHtml(leafName || "")}">
        <input type="checkbox" aria-label="选择${escapeHtml(label)}" ${selectedCount === paths.length && paths.length ? "checked" : ""}>
        <button type="button" aria-label="${level === 3 ? "选择" : "展开"}${escapeHtml(label)}"><span>${escapeHtml(label)}</span>${level < 3 ? '<span class="pb-supplier-category-arrow" aria-hidden="true">›</span>' : ""}</button>
      </div>`;
    };
    const roots = Object.keys(procurementSupplierRiskCategoryTree);
    const groups = Object.keys(procurementSupplierRiskCategoryTree[root] || {});
    const leaves = procurementSupplierRiskCategoryTree[root]?.[group] || [];
    panel.innerHTML = `<div class="pb-supplier-category-columns">
      <div class="pb-supplier-category-column" role="group" aria-label="一级产品类目">${roots.map((name) => option(1, name, "", "", name, name === root)).join("")}</div>
      <div class="pb-supplier-category-column" role="group" aria-label="二级产品类目">${groups.map((name) => option(2, root, name, "", name, name === group)).join("")}</div>
      <div class="pb-supplier-category-column" role="group" aria-label="三级产品类目">${leaves.map((name) => option(3, root, group, name, name, false)).join("")}</div>
    </div>`;
    panel.querySelectorAll(".pb-supplier-category-option").forEach((row) => {
      const input = row.querySelector("input");
      const paths = procurementSupplierCategoryPaths(row.dataset.pbCategoryRoot, row.dataset.pbCategoryGroup || "", row.dataset.pbCategoryLeaf || "");
      const selectedCount = paths.filter((path) => selected.has(path)).length;
      input.indeterminate = selectedCount > 0 && selectedCount < paths.length;
      input.setAttribute("aria-checked", input.indeterminate ? "mixed" : String(input.checked));
    });
    panel.querySelectorAll(".pb-supplier-category-column").forEach((column, index) => { column.scrollTop = scrollTop[index] || 0; });
    if (panel.matches(":popover-open")) positionProcurementSupplierFilterPanel(panel._trigger, panel);
  }

  function bindProcurementSupplierCategoryFilter(dialog) {
    const trigger = dialog.querySelector("[data-pb-supplier-category-trigger]");
    const panel = dialog.querySelector("[data-pb-supplier-category-panel]");
    if (!trigger || !panel) return;
    panel._trigger = trigger;
    trigger.addEventListener("click", () => {
      if (panel.matches(":popover-open")) { panel.hidePopover(); return; }
      procurementSupplierRiskDatePicker?.close(false);
      renderProcurementSupplierCategoryPanel(panel);
      panel.showPopover();
      positionProcurementSupplierFilterPanel(trigger, panel);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown") return;
      event.preventDefault();
      if (!panel.matches(":popover-open")) trigger.click();
      panel.querySelector(".pb-supplier-category-option button")?.focus();
    });
    panel.addEventListener("toggle", () => trigger.setAttribute("aria-expanded", String(panel.matches(":popover-open"))));
    panel.addEventListener("click", (event) => {
      const button = event.target.closest(".pb-supplier-category-option button");
      if (!button) return;
      const row = button.closest(".pb-supplier-category-option");
      const level = Number(row.dataset.pbCategoryLevel);
      if (level === 1) {
        procurementSupplierRiskCategoryRoot = row.dataset.pbCategoryRoot;
        procurementSupplierRiskCategoryGroup = Object.keys(procurementSupplierRiskCategoryTree[procurementSupplierRiskCategoryRoot])[0];
        renderProcurementSupplierCategoryPanel(panel);
      } else if (level === 2) {
        procurementSupplierRiskCategoryGroup = row.dataset.pbCategoryGroup;
        renderProcurementSupplierCategoryPanel(panel);
      } else {
        const input = row.querySelector("input");
        input.checked = !input.checked;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    panel.addEventListener("change", (event) => {
      const input = event.target.closest(".pb-supplier-category-option input");
      if (!input) return;
      const row = input.closest(".pb-supplier-category-option");
      const root = row.dataset.pbCategoryRoot;
      const group = row.dataset.pbCategoryGroup || "";
      if (Number(row.dataset.pbCategoryLevel) === 1) {
        procurementSupplierRiskCategoryRoot = root;
        procurementSupplierRiskCategoryGroup = Object.keys(procurementSupplierRiskCategoryTree[root])[0];
      } else if (Number(row.dataset.pbCategoryLevel) === 2) procurementSupplierRiskCategoryGroup = group;
      const paths = procurementSupplierCategoryPaths(root, group, row.dataset.pbCategoryLeaf || "");
      const selected = new Set(procurementSupplierRiskDialogState.categoryPaths);
      paths.forEach((path) => input.checked ? selected.add(path) : selected.delete(path));
      procurementSupplierRiskDialogState.categoryPaths = [...selected];
      procurementSupplierRiskDialogState.page = 1;
      renderProcurementSupplierRiskDialog();
      renderProcurementSupplierCategoryPanel(panel, true);
    });
  }

  function bindProcurementSupplierBrandFilter(dialog) {
    const trigger = dialog.querySelector("[data-pb-supplier-brand-trigger]");
    const panel = dialog.querySelector("[data-pb-supplier-brand-panel]");
    if (!trigger || !panel) return;
    trigger.addEventListener("click", () => {
      if (panel.matches(":popover-open")) { panel.hidePopover(); return; }
      procurementSupplierRiskDatePicker?.close(false);
      panel.querySelectorAll("[data-pb-supplier-brand-option]").forEach((button) => button.setAttribute("aria-selected", String(button.dataset.pbSupplierBrandOption === procurementSupplierRiskDialogState.brand)));
      panel.showPopover();
      positionProcurementSupplierFilterPanel(trigger, panel);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown") return;
      event.preventDefault();
      if (!panel.matches(":popover-open")) trigger.click();
      panel.querySelector("[data-pb-supplier-brand-option]")?.focus();
    });
    panel.addEventListener("toggle", () => trigger.setAttribute("aria-expanded", String(panel.matches(":popover-open"))));
    panel.addEventListener("click", (event) => {
      const option = event.target.closest("[data-pb-supplier-brand-option]");
      if (!option) return;
      procurementSupplierRiskDialogState.brand = option.dataset.pbSupplierBrandOption;
      procurementSupplierRiskDialogState.page = 1;
      panel.hidePopover();
      renderProcurementSupplierRiskDialog();
      trigger.focus({ preventScroll: true });
    });
    dialog.querySelector("[data-pb-supplier-brand-clear]")?.addEventListener("click", () => {
      procurementSupplierRiskDialogState.brand = "all";
      procurementSupplierRiskDialogState.page = 1;
      renderProcurementSupplierRiskDialog();
      trigger.focus({ preventScroll: true });
    });
  }

  function bindProcurementSupplierPlanEndFilter(dialog) {
    const trigger = dialog.querySelector("[data-pb-supplier-plan-end-trigger]");
    if (!trigger) return;
    trigger.addEventListener("click", () => {
      if (procurementSupplierRiskDatePicker?.trigger === trigger) { procurementSupplierRiskDatePicker.close(); return; }
      dialog.querySelectorAll('[data-pb-supplier-category-panel],[data-pb-supplier-brand-panel]').forEach((panel) => {
        if (panel.matches(":popover-open")) panel.hidePopover();
      });
      const openPicker = window.__PB_MANAGEMENT_RUNTIME__.openDateRangePicker;
      if (typeof openPicker !== "function") return;
      const period = procurementSupplierRiskDialogState.datePeriods.get("introduction");
      const range = window.__PB_MANAGEMENT_RUNTIME__.getMetricPeriodRange(period);
      const picker = openPicker(trigger, procurementSupplierRiskDialogState.planEnd || { start: "", end: "" }, (start, end) => {
        procurementSupplierRiskDialogState.planEnd = start && end ? { start, end } : null;
        procurementSupplierRiskDialogState.page = 1;
        renderProcurementSupplierRiskDialog();
      }, {
        id: "pb-supplier-plan-end-calendar",
        label: "选择计划结束日期范围",
        min: range.start,
        max: range.end,
        clearable: true,
        onClose: () => { procurementSupplierRiskDatePicker = null; }
      });
      procurementSupplierRiskDatePicker = { ...picker, trigger };
    });
  }

  function renderProcurementSupplierRiskPagination(host, total, current, pageSize) {
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.max(1, Math.min(current, pages));
    procurementSupplierRiskDialogState.page = page;
    const numbers = new Set([1, pages]);
    for (let index = page - 2; index <= page + 2; index += 1) {
      if (index >= 1 && index <= pages) numbers.add(index);
    }
    const ordered = [...numbers].sort((left, right) => left - right);
    const pageMarkup = [];
    ordered.forEach((number, index) => {
      if (index && number - ordered[index - 1] > 1) pageMarkup.push('<span class="list-page-ellipsis">…</span>');
      pageMarkup.push(`<button type="button" class="list-page-button ${number === page ? "selected" : ""}" data-pb-supplier-risk-page="${number}" ${number === page ? 'aria-current="page"' : ""}>${number}</button>`);
    });
    host.className = "list-pagination pb-supplier-risk-dialog-pagination";
    host.dataset.pbSupplierRiskPages = String(pages);
    host.innerHTML = `
      <span class="list-page-total">共 ${total} 条</span>
      <select class="list-page-size" aria-label="每页条数" data-pb-supplier-risk-page-size>
        ${[20, 50, 100].map((size) => `<option value="${size}" ${size === pageSize ? "selected" : ""}>${size}条/页</option>`).join("")}
      </select>
      <div class="list-page-numbers">
        <button type="button" class="list-page-button list-page-arrow" data-pb-supplier-risk-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="上一页">‹</button>
        ${pageMarkup.join("")}
        <button type="button" class="list-page-button list-page-arrow" data-pb-supplier-risk-page="${page + 1}" ${page === pages ? "disabled" : ""} aria-label="下一页">›</button>
      </div>
      <label class="list-page-jump">前往<input type="number" min="1" max="${pages}" step="1" value="${page}" aria-label="跳转页码" data-pb-supplier-risk-page-jump>页</label>`;
  }

  function renderProcurementSupplierRiskDialog() {
    const dialog = document.getElementById("dialog");
    const overlay = document.getElementById("overlay");
    if (!dialog?.classList.contains("pb-supplier-risk-all-dialog") || overlay?.hidden) return;
    hideProcurementMissingDocumentsTooltip();
    hideProcurementRelatedProjectsTooltip();
    const state = procurementSupplierRiskDialogState;
    dialog.querySelectorAll("[data-pb-supplier-risk-tab]").forEach((button) => {
      const selected = Number(button.dataset.pbSupplierRiskTab) === state.tabValue;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    const missingTab = state.tabValue === 2;
    const poorTab = state.tabValue === 3;
    const legalTab = state.tabValue === 4;
    const qualificationTab = state.tabValue === 5;
    window.__PB_MANAGEMENT_RUNTIME__.mountWarningDatePeriod(dialog.querySelector(".pb-warning-date-period"),
      supplierRiskDateKeys[state.tabValue], state.datePeriods, () => {
        closeProcurementSupplierRiskFilterPanels(dialog);
        state.planEnd = null;
        state.page = 1;
        renderProcurementSupplierRiskDialog();
      });
    const introductionTab = state.tabValue === 1;
    const supplierInformationView = missingTab || poorTab || qualificationTab || legalTab;
    const filters = dialog.querySelector(".pb-supplier-risk-dialog-filters");
    filters?.classList.toggle("is-supplier-information", supplierInformationView);
    filters?.querySelectorAll("[data-pb-supplier-risk-default-only]").forEach((field) => { field.hidden = supplierInformationView; });
    filters?.querySelectorAll("[data-pb-supplier-risk-missing-only]").forEach((field) => { field.hidden = !supplierInformationView; });
    const table = dialog.querySelector("[data-pb-supplier-risk-table]");
    table?.classList.toggle("is-supplier-information", missingTab);
    table?.classList.toggle("is-supplier-poor", poorTab);
    table?.classList.toggle("is-supplier-qualification", qualificationTab);
    table?.classList.toggle("is-supplier-legal", legalTab);
    table?.classList.toggle("is-supplier-introduction", introductionTab);
    const header = table?.querySelector("thead tr");
    const headerCell = (label, key = "", disableHelp = false, sortLabel = label) => {
      if (!key) return `<th>${label}</th>`;
      const active = state.sortKey === key;
      const ariaSort = active ? (state.sortDirection === "asc" ? "ascending" : "descending") : "none";
      const nextDirection = active && state.sortDirection === "desc" ? "升序" : "降序";
      return `<th aria-sort="${ariaSort}"${disableHelp ? " data-metric-help-disabled" : ""}><button type="button" class="rp-sort-header pb-supplier-table-sort${active ? " is-active" : ""}" data-pb-supplier-risk-sort="${key}" data-direction="${active ? state.sortDirection : ""}" ${!disableHelp && sortLabel !== label ? `title="按${sortLabel}排序" ` : ""}aria-label="按${sortLabel}${nextDirection}">${label}<span class="rp-sort-arrows" aria-hidden="true"></span></button></th>`;
    };
    if (header) header.innerHTML = missingTab
      ? [headerCell("供应商名称"), headerCell("缺失资料", "missingCount", false, "缺失项数"), headerCell("状态"), headerCell("引入类型"), headerCell("责任采购"), headerCell("关联项目"), headerCell("操作")].join("")
      : poorTab
      ? [headerCell("供应商名称"), headerCell("当前星级", "currentStar"), headerCell("状态"), headerCell("引入类型"), headerCell("责任采购"), headerCell("操作")].join("")
      : qualificationTab
      ? [headerCell("供应商名称"), headerCell("到期资质"), headerCell("到期日期", "qualificationExpiry", false, "超期天数"), headerCell("状态"), headerCell("引入类型"), headerCell("责任采购"), headerCell("操作")].join("")
      : legalTab
      ? [headerCell("供应商名称"), headerCell("行政处罚", "penaltyCount", false, "行政处罚记录数"), headerCell("法律诉讼", "litigationCount"), headerCell("状态"), headerCell("引入类型"), headerCell("责任采购"), headerCell("操作")].join("")
      : [headerCell("产品明细"), headerCell("责任采购"), headerCell("延期任务", "taskDelayDays", true, "最长任务延期天数"), headerCell("整体延期", "delayDays", true), headerCell(state.tabValue === 1 ? "引入流程进度" : "状态"), headerCell("计划开始", "planStart"), headerCell("计划结束", "planEnd"), headerCell("操作")].join("");
    syncProcurementSupplierRiskFilterOptions(dialog);
    const search = dialog.querySelector("[data-pb-supplier-risk-search]");
    if (search) {
      search.placeholder = supplierInformationView || legalTab ? "搜索供应商名称" : "产品名称";
      search.setAttribute("aria-label", supplierInformationView || legalTab ? "模糊搜索供应商名称" : "产品名称");
    }
    if (search && document.activeElement !== search) search.value = state.query;
    const searchClear = dialog.querySelector("[data-pb-supplier-risk-search-clear]");
    if (searchClear) searchClear.setAttribute("aria-label", supplierInformationView || legalTab ? "清空供应商名称" : "清空产品名称");
    if (searchClear) searchClear.hidden = !state.query;
    const rows = getProcurementSupplierRiskFilteredRows();
    const pages = Math.max(1, Math.ceil(rows.length / state.pageSize));
    state.page = Math.max(1, Math.min(state.page, pages));
    const visibleRows = rows.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
    const tableBody = table?.querySelector("[data-pb-supplier-risk-table-body]");
    tableBody?.replaceChildren();
    visibleRows.forEach((row) => {
      const tableRow = document.createElement("tr");
      tableRow.dataset.pbSupplierRiskRow = row.id;
      const addCell = (value, className = "") => {
        const cell = document.createElement("td");
        if (className) cell.className = className;
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value === null || value === undefined || value === "" ? "—" : value;
        tableRow.append(cell);
        return cell;
      };
      if (missingTab) {
        addCell(createProcurementSupplierNameCell(row), "pb-supplier-name");
        addCell(createProcurementMissingDocumentsTrigger(row.supplierName, row.missingDocuments, 2));
        addCell(procurementSupplierStatusLabel(row.status));
        addCell(row.supplierType);
        addCell(row.buyer);
        addCell(createProcurementRelatedProjectsTrigger(row), "pb-related-project");
      } else if (poorTab) {
        addCell(createProcurementSupplierNameCell(row), "pb-supplier-name");
        addCell(row.currentStar, "pb-overdue");
        addCell(procurementSupplierStatusLabel(row.supplierStatus));
        addCell(row.supplierType);
        addCell(row.buyer);
      } else if (qualificationTab) {
        addCell(createProcurementSupplierNameCell(row), "pb-supplier-name");
        const qualificationCell = addCell(row.qualificationName);
        appendProcurementSupplierQualificationCertificate(qualificationCell, row);
        const expiryDate = document.createElement("span");
        expiryDate.textContent = row.qualificationExpiry;
        appendProcurementQualificationOverdue(expiryDate, row.qualificationExpiry);
        addCell(expiryDate, "pb-qualification-expired");
        addCell(procurementSupplierStatusLabel(row.supplierStatus));
        addCell(row.supplierType);
        addCell(row.buyer);
      } else if (legalTab) {
        addCell(createProcurementSupplierNameCell(row), "pb-supplier-name");
        addCell(createProcurementLegalRiskCountTrigger(row.supplierName, "行政处罚", row.penaltyTypes));
        addCell(createProcurementLegalRiskCountTrigger(row.supplierName, "法律诉讼", row.litigationTypes));
        addCell(procurementSupplierStatusLabel(row.supplierStatus));
        addCell(row.supplierType);
        addCell(row.buyer);
      } else {
        const productCell = createProcurementProductCell(row, row.code);
        productCell.querySelector("small")?.remove();
        addCell(productCell);
        addCell(row.buyer);
        addCell(createProcurementSupplierDelayedTasks(row.delayedTasks));
        addCell(row.delayDays === null ? "—" : `${row.delayDays} 天`, row.delayDays === null ? "" : "pb-overdue");
        const status = document.createElement("span");
        status.className = `pb-supplier-risk-status ${row.status === "已完成" ? "is-complete" : "is-incomplete"}`;
        status.textContent = row.status;
        addCell(status);
        addCell(row.planStart);
        addCell(row.planEnd);
      }
      const action = document.createElement("button");
      action.type = "button";
      action.className = "link";
      action.dataset.pbSupplierRiskView = row.id;
      action.textContent = "查看详情";
      addCell(action, "pb-operation");
      tableBody?.append(tableRow);
    });
    if (!visibleRows.length && tableBody) {
      const emptyRow = document.createElement("tr");
      const empty = document.createElement("td");
      empty.colSpan = header?.cells.length || 1;
      empty.className = "pb-supplier-risk-dialog-empty";
      empty.textContent = "当前筛选条件下暂无预警明细，可重置筛选后查看。";
      emptyRow.append(empty);
      tableBody.append(emptyRow);
    }

    const pagination = dialog.querySelector("[data-pb-supplier-risk-pagination]");
    if (pagination) renderProcurementSupplierRiskPagination(pagination, rows.length, state.page, state.pageSize);
  }

  const procurementSupplierWorkflowStages = [
    { short: "寻源", name: "需求寻源", target: 30 },
    { short: "拜访", name: "需求拜访", target: 15 },
    { short: "合作意向表", name: "合作意向表", target: 15 },
    { short: "竞品拆解报价表", name: "竞品拆解报价表", target: 5 },
    { short: "委托加工协议", name: "委托加工协议", target: 5 },
    { short: "储备完成", name: "储备完成", target: 5 },
    { short: "验厂完成", name: "验厂完成", target: 3 },
    { short: "确认供应商", name: "确认供应商", target: 1 }
  ];

  function openProcurementSupplierWorkflowPage(row, fromList) {
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const body = document.getElementById("dialogbody");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    if (!overlay || !dialog || !title || !body || !actions) return;
    if (!overlay.dataset.pbSupplierWorkflowCleanupBound) {
      overlay.dataset.pbSupplierWorkflowCleanupBound = "true";
      new MutationObserver(() => {
        if (overlay.hidden) overlay.classList.remove("pb-supplier-workflow-overlay");
      }).observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
    }
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
    const currentIndex = Math.max(0, procurementSupplierWorkflowStages.findIndex((stage) =>
      row.currentStage?.includes(stage.name)
    ));
    const plannedEnd = Date.parse(`${row.planEnd}T00:00:00Z`);
    const remainingDays = Number.isFinite(plannedEnd)
      ? Math.ceil((plannedEnd - Date.parse("2026-11-07T00:00:00Z")) / 86400000)
      : null;
    const returnToOrigin = () => {
      overlay.classList.remove("pb-supplier-workflow-overlay");
      if (fromList) openProcurementSupplierRiskDialog(false);
      else {
        document.getElementById("close")?.click();
        overlay.hidden = true;
      }
    };

    overlay.classList.add("pb-supplier-workflow-overlay");
    dialog.className = "dialog pb-supplier-workflow-page";
    title.replaceChildren();
    const back = document.createElement("button");
    back.type = "button";
    back.className = "pb-supplier-workflow-back";
    back.setAttribute("aria-label", fromList ? "返回供应商预警明细" : "返回供应商预警卡片");
    back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" style="display:inline-block;width:16px;height:16px;vertical-align:-3px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><path d="m15 18-6-6 6-6"/></svg>返回';
    back.addEventListener("click", returnToOrigin);
    const divider = document.createElement("span");
    divider.className = "pb-supplier-workflow-divider";
    divider.textContent = "|";
    const label = document.createElement("span");
    label.textContent = "供应商详情";
    title.append(back, divider, label);
    if (subtitle) { subtitle.textContent = ""; subtitle.hidden = true; }
    if (note) { note.textContent = ""; note.hidden = true; }
    actions.replaceChildren();

    const progress = procurementSupplierWorkflowStages.map((stage, index) => `
      <div class="pb-supplier-progress-node${index < currentIndex ? " is-complete" : ""}${index === currentIndex ? " is-current" : ""}">
        <strong>${stage.name} ≥${stage.target}</strong>
        <small>${index < currentIndex ? "已完成" : index === currentIndex ? escapeHtml(row.stageShortfall || "待完成") : "待开始"}</small>
      </div>`).join("");
    const stages = procurementSupplierWorkflowStages.map((stage, index) => `
      <button type="button" data-pb-supplier-workflow-stage="${index}" aria-pressed="${index === currentIndex}">
        ${stage.short}<span class="pb-supplier-stage-count">${index <= currentIndex ? 1 : 0}</span>
      </button>`).join("");
    body.innerHTML = `
      <section class="pb-supplier-workflow-hero" aria-label="引入产品与流程">
        <div class="pb-supplier-workflow-product">
          <div data-pb-supplier-workflow-image></div>
          <div class="pb-supplier-workflow-product-copy">
            <div class="pb-supplier-workflow-product-title"><span class="pb-supplier-workflow-type">${row.projectType?.includes("自研") ? "自研" : "自选"}</span><strong>${escapeHtml(row.productName)}</strong></div>
            <p><span>立项日期:</span>${escapeHtml(row.planStart)}　<span>计划结束日期:</span>${escapeHtml(row.planEnd)}</p>
            <p class="pb-supplier-workflow-delay-summary" data-pb-supplier-workflow-delayed-tasks><span>延期任务：</span></p>
            <p><span>整体延期:</span><strong class="pb-supplier-workflow-overdue">${row.delayDays === null ? "—" : `${row.delayDays} 天`}</strong></p>
            <p><span>类目:</span>${escapeHtml(row.category)}</p>
            <p><span>品牌:</span>${escapeHtml(row.brand)}</p>
            <p><span>寻源负责人:</span>${escapeHtml(row.buyer)}</p>
            <p><span>剩余天数:</span><strong class="${remainingDays !== null && remainingDays < 0 ? "pb-supplier-workflow-overdue" : ""}">${remainingDays === null ? "—" : `${remainingDays} 天`}</strong></p>
          </div>
        </div>
        <div class="pb-supplier-workflow-progress"><h3>引入流程进度</h3><div class="pb-supplier-progress-track">${progress}</div></div>
      </section>
      <section class="pb-supplier-workflow-sheet" aria-label="供应商引入阶段明细">
        <nav class="pb-supplier-stage-tabs" aria-label="引入阶段">${stages}</nav>
        <div class="pb-supplier-stage-caption"><strong data-pb-supplier-workflow-caption>${procurementSupplierWorkflowStages[currentIndex].name}阶段</strong><span class="pb-supplier-workflow-overdue" data-pb-supplier-workflow-hint>${escapeHtml(row.stageShortfall || "待完成")}</span></div>
        <div class="pb-supplier-stage-table"><table>
          <thead><tr><th>供应商名称</th><th>引入类型</th><th>主营类目</th><th>状态</th><th>总星级</th><th>履约力</th><th>成本力</th><th>品质力</th><th>服务力</th><th>研发力</th><th>操作</th></tr></thead>
          <tbody><tr><td><div class="pb-table-product"><span class="pb-supplier-stage-avatar" aria-hidden="true">${escapeHtml(row.supplierName?.slice(0,1) || "供")}</span><span class="pb-table-product-copy"><strong>${escapeHtml(row.supplierName)}</strong><small>关联产品：${escapeHtml(row.productName)}</small></span></div></td><td>${escapeHtml(row.projectType)}</td><td>${escapeHtml(row.category)}</td><td><span class="pb-supplier-stage-status">引入中</span></td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td><button type="button" class="link" data-pb-supplier-workflow-profile>查看资料</button></td></tr></tbody>
        </table></div>
        <div class="pb-supplier-stage-pagination"><span>共 1 条</span><button type="button" class="selected" aria-current="page">1</button><span>页</span></div>
        <details class="pb-supplier-workflow-profile" data-pb-supplier-workflow-profile-panel><summary>供应商资料</summary><p>供应商：${escapeHtml(row.supplierName)}　责任采购：${escapeHtml(row.buyer)}。</p></details>
      </section>`;
    body.querySelector("[data-pb-supplier-workflow-image]")?.append(createProcurementProductMedia(row.image, row.productName));
    body.querySelector("[data-pb-supplier-workflow-delayed-tasks]")?.append(createProcurementSupplierDelayedTasks(row.delayedTasks));
    body.querySelectorAll("[data-pb-supplier-workflow-stage]").forEach((button) => {
      button.addEventListener("click", () => {
        const selectedIndex = Number(button.dataset.pbSupplierWorkflowStage);
        body.querySelectorAll("[data-pb-supplier-workflow-stage]").forEach((item) =>
          item.setAttribute("aria-pressed", String(item === button))
        );
        body.querySelector("[data-pb-supplier-workflow-caption]").textContent = `${procurementSupplierWorkflowStages[selectedIndex].name}阶段`;
        body.querySelector("[data-pb-supplier-workflow-hint]").textContent = selectedIndex === currentIndex
          ? row.stageShortfall || "待完成"
          : selectedIndex < currentIndex ? "已完成" : "待开始";
      });
    });
    body.querySelector("[data-pb-supplier-workflow-profile]")?.addEventListener("click", () => {
      const profile = body.querySelector("[data-pb-supplier-workflow-profile-panel]");
      profile.open = true;
      profile.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    overlay.hidden = false;
    body.scrollTop = 0;
    back.focus();
  }

  function openProcurementSupplierProfilePage(row, fromList) {
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const body = document.getElementById("dialogbody");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    if (!overlay || !dialog || !title || !body || !actions) return;
    hideProcurementMissingDocumentsTooltip();
    hideProcurementRelatedProjectsTooltip();
    if (!overlay.dataset.pbSupplierProfileCleanupBound) {
      overlay.dataset.pbSupplierProfileCleanupBound = "true";
      new MutationObserver(() => {
        if (overlay.hidden) overlay.classList.remove("pb-supplier-profile-overlay");
      }).observe(overlay, { attributes: true, attributeFilter: ["hidden"] });
    }
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
    const supplierName = row.supplierName || "供应商";
    const projects = [...new Set((row.relatedProjects || []).filter(Boolean))];
    const supplierStatus = row.supplierStatus || row.status;
    const supplierStatusLabel = procurementSupplierStatusLabel(supplierStatus);
    const statusClass = supplierStatus === "已储备" ? "is-reserved" : supplierStatus === "已准入" ? "is-admitted" : "is-cooperating";
    const facts = [
      ["供应商名称", supplierName], ["供应商状态", supplierStatusLabel], ["引入类型", row.supplierType],
      ["主营类目", row.category], ["责任采购", row.buyer], ["关联项目", `${projects.length} 个`],
      ["成立时间", "—"], ["注册资本", "—"], ["法定代表人", "—"]
    ];
    const mediaLabels = ["工厂门头照", "厂区整体视频", "生产车间视频", "仓库视频", "注塑车间视频", "压铸车间视频", "其他车间视频", "实验室视频", "爆款视频", "其他视频"];
    const mediaMarkup = mediaLabels.map((label) => `<div class="pb-supplier-profile-media-item"><strong>${label}：</strong><div class="pb-supplier-profile-media-empty">暂无资料</div></div>`).join("");
    const factMarkup = facts.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value || "—")}</dd></div>`).join("");
    const projectMarkup = projects.length
      ? `<ol class="pb-supplier-profile-project-list">${projects.map((project) => `<li>${escapeHtml(project)}</li>`).join("")}</ol>`
      : '<p class="pb-supplier-profile-empty">暂无关联项目</p>';
    const missingMarkup = row.missingDocuments?.length
      ? `<table class="pb-supplier-detail-missing-table"><thead><tr><th>序号</th><th>缺失内容</th></tr></thead><tbody>${row.missingDocuments.map((documentName, index) => `<tr><td>${String(index + 1).padStart(2, "0")}</td><td>${escapeHtml(documentName)}</td></tr>`).join("")}</tbody></table>`
      : '<p class="pb-supplier-profile-empty">暂无缺失资料</p>';
    const qualificationOverdue = procurementQualificationOverdueDays(row.qualificationExpiry);
    const qualificationCertificate = procurementSupplierQualificationCertificate(row);
    const qualificationMarkup = `<dl class="pb-supplier-profile-facts">
      <div><dt>到期资质</dt><dd>${escapeHtml(row.qualificationName || "—")}</dd></div>
      <div><dt>到期日期</dt><dd>${escapeHtml(row.qualificationExpiry || "—")}${qualificationOverdue ? `<span class="pb-qualification-overdue">（超期${qualificationOverdue}天）</span>` : ""}</dd></div>
      <div><dt>资质状态</dt><dd>${escapeHtml(row.status || "—")}</dd></div>
      ${qualificationCertificate ? `<div><dt>${qualificationCertificate.label}</dt><dd data-date-raw>${escapeHtml(qualificationCertificate.number)}</dd></div>` : ""}
    </dl>`;
    const poorSupplierMarkup = `<dl class="pb-supplier-profile-facts">
      <div><dt>当前星级</dt><dd>${escapeHtml(row.currentStar || "—")}</dd></div>
      <div><dt>预警条件</dt><dd>动态评级 ＜ 2 星</dd></div>
      <div><dt>供应商状态</dt><dd>${escapeHtml(supplierStatusLabel || "—")}</dd></div>
    </dl>`;
    const legalRiskMarkup = `<dl class="pb-supplier-profile-facts">
      <div><dt>行政处罚</dt><dd>${row.penaltyTypes.length} 项${row.penaltyTypes.length ? ` · ${escapeHtml(row.penaltyTypes.map((record) => record.type).join("、"))}` : ""}</dd></div>
      <div><dt>法律诉讼</dt><dd>${row.litigationTypes.length} 项${row.litigationTypes.length ? ` · ${escapeHtml(row.litigationTypes.map((record) => record.type).join("、"))}` : ""}</dd></div>
      <div><dt>供应商状态</dt><dd>${escapeHtml(supplierStatusLabel || "—")}</dd></div>
    </dl>`;
    const riskSectionTitle = row.tabValue === 5 ? "资质有效性预警"
      : row.tabValue === 3 ? "劣质供应商预警"
      : row.tabValue === 4 ? "行政法律风险预警" : "缺失资料";
    const riskSectionMarkup = row.tabValue === 5 ? qualificationMarkup
      : row.tabValue === 3 ? poorSupplierMarkup
      : row.tabValue === 4 ? legalRiskMarkup : missingMarkup;
    const returnToOrigin = () => {
      overlay.classList.remove("pb-supplier-profile-overlay");
      if (fromList) openProcurementSupplierRiskDialog(false);
      else {
        document.getElementById("close")?.click();
        overlay.hidden = true;
      }
    };

    overlay.classList.remove("pb-supplier-workflow-overlay");
    overlay.classList.add("pb-supplier-profile-overlay");
    dialog.className = "dialog pb-supplier-profile-page";
    title.replaceChildren();
    const back = document.createElement("button");
    back.type = "button";
    back.className = "pb-supplier-profile-back";
    back.setAttribute("aria-label", fromList ? "返回供应商预警明细" : "返回供应商预警卡片");
    back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" style="display:inline-block;width:16px;height:16px;vertical-align:-3px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><path d="m15 18-6-6 6-6"/></svg>返回';
    back.addEventListener("click", returnToOrigin);
    const divider = document.createElement("span");
    divider.className = "pb-supplier-profile-divider";
    divider.textContent = "|";
    const label = document.createElement("span");
    label.textContent = "供应商详情";
    title.append(back, divider, label);
    if (subtitle) { subtitle.textContent = ""; subtitle.hidden = true; }
    if (note) { note.textContent = ""; note.hidden = true; }
    actions.replaceChildren();
    body.innerHTML = `
      <section class="pb-supplier-profile-hero" aria-label="供应商概况">
        <div class="pb-supplier-profile-summary">
          <div class="pb-supplier-profile-avatar" aria-hidden="true">${escapeHtml(supplierName.slice(0, 1))}</div>
          <div class="pb-supplier-profile-summary-copy">
            <h2>${escapeHtml(supplierName)}</h2>
            <div class="pb-supplier-profile-rating" data-pb-supplier-profile-rating></div>
            <div class="pb-supplier-profile-meta">
              <span>成立时间：<b>—</b></span>
              <span class="pb-supplier-status-chip ${statusClass}">${escapeHtml(supplierStatusLabel)}</span>
              <span>主营类目：<b>${escapeHtml(row.category || "—")}</b></span>
            </div>
            <div class="pb-supplier-profile-meta">
              <span>注册资本：<b>—</b></span><span>法定代表人：<b>—</b></span>
            </div>
          </div>
        </div>
        <nav class="pb-supplier-profile-tabs" role="tablist" aria-label="供应商详情内容">
          <button type="button" role="tab" aria-selected="true" data-pb-supplier-profile-tab="basic">基础信息</button>
          <button type="button" role="tab" aria-selected="false" tabindex="-1" data-pb-supplier-profile-tab="products">产品信息</button>
          <button type="button" role="tab" aria-selected="false" tabindex="-1" data-pb-supplier-profile-tab="rating">评分</button>
          <button type="button" role="tab" aria-selected="false" tabindex="-1" data-pb-supplier-profile-tab="contacts">联系人信息</button>
        </nav>
      </section>
      <div class="pb-supplier-profile-panel" role="tabpanel" data-pb-supplier-profile-panel="basic">
        <section class="pb-supplier-profile-section"><h3>工厂环境展示</h3><div class="pb-supplier-profile-media-grid">${mediaMarkup}</div></section>
        <section class="pb-supplier-profile-section"><h3>工商基本信息</h3><dl class="pb-supplier-profile-facts">${factMarkup}</dl></section>
        <section class="pb-supplier-profile-section"><h3>${riskSectionTitle}</h3>${riskSectionMarkup}</section>
      </div>
      <div class="pb-supplier-profile-panel" role="tabpanel" data-pb-supplier-profile-panel="products" hidden>
        <section class="pb-supplier-profile-section"><h3>关联项目（${projects.length}）</h3>${projectMarkup}</section>
      </div>
      <div class="pb-supplier-profile-panel" role="tabpanel" data-pb-supplier-profile-panel="rating" hidden>
        <section class="pb-supplier-profile-section"><h3>供应商评分</h3><p class="pb-supplier-profile-empty">暂无评分数据</p></section>
      </div>
      <div class="pb-supplier-profile-panel" role="tabpanel" data-pb-supplier-profile-panel="contacts" hidden>
        <section class="pb-supplier-profile-section"><h3>联系人信息</h3><p class="pb-supplier-profile-empty">暂无联系人信息</p></section>
      </div>`;
    body.querySelector("[data-pb-supplier-profile-rating]")?.append(createProcurementSupplierStarRating(row.starCount));
    const selectTab = (selected) => {
      body.querySelectorAll("[data-pb-supplier-profile-tab]").forEach((tab) => {
        const active = tab === selected;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      body.querySelectorAll("[data-pb-supplier-profile-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.pbSupplierProfilePanel !== selected.dataset.pbSupplierProfileTab;
      });
      body.scrollTop = 0;
    };
    body.querySelectorAll("[data-pb-supplier-profile-tab]").forEach((tab) => {
      tab.addEventListener("click", () => selectTab(tab));
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const tabs = [...body.querySelectorAll("[data-pb-supplier-profile-tab]")];
        const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
          : (tabs.indexOf(tab) + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        selectTab(tabs[index]);
        tabs[index].focus();
      });
    });
    overlay.hidden = false;
    body.scrollTop = 0;
    back.focus();
  }

  function openProcurementSupplierDetail(row, fromList = true) {
    hideProcurementRelatedProjectsTooltip();
    if (row?.tabValue === 1) {
      openProcurementSupplierWorkflowPage(row, fromList);
      return;
    }
    if ([2, 3, 4, 5].includes(row?.tabValue)) {
      openProcurementSupplierProfilePage(row, fromList);
      return;
    }
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const body = document.getElementById("dialogbody");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    if (!overlay || !dialog || !title || !subtitle || !body || !actions || !row) return;
    procurementSupplierRiskLastRow = row;
    overlay.classList.remove("pb-supplier-workflow-overlay");
    dialog.className = "dialog drawer business-drawer pb-supplier-detail-dialog";
    title.textContent = "供应商详情";
    subtitle.textContent = "";
    subtitle.hidden = true;
    body.replaceChildren();

    const hero = document.createElement("section");
    hero.className = "pb-supplier-detail-hero";
    const heroCopy = document.createElement("div");
    const supplierName = document.createElement("h3");
    supplierName.textContent = row.supplierName;
    const productName = document.createElement("p");
    productName.textContent = row.tabValue === 2
      ? `${row.supplierType} · ${procurementSupplierStatusLabel(row.status)}`
      : row.tabValue === 5
      ? `${row.qualificationName} · ${row.status}`
      : row.tabValue === 4
      ? `${row.supplierType} · ${procurementSupplierStatusLabel(row.supplierStatus)}`
      : `${row.productName} · ${row.code.split(" · ")[0]}`;
    heroCopy.append(supplierName, productName);
    const risk = document.createElement("span");
    risk.className = "tag red";
    risk.textContent = row.riskLabel;
    hero.append(createProcurementProductMedia([2, 4, 5].includes(row.tabValue) ? null : row.image, row.supplierName), heroCopy, risk);

    const grid = document.createElement("div");
    grid.className = "pb-supplier-detail-grid";
    const detailFields = row.tabValue === 2 ? [
      ["供应商名称", row.supplierName],
      ["缺失资料", `${row.missingDocuments.length} 项`],
      ["状态", procurementSupplierStatusLabel(row.status)],
      ["类型", row.supplierType],
      ["责任采购", row.buyer]
    ] : row.tabValue === 5 ? [
      ["供应商名称", row.supplierName],
      ["到期资质", row.qualificationName],
      ["到期日期", row.qualificationExpiry],
      ["状态", row.status],
      ["责任采购", row.buyer]
    ] : row.tabValue === 4 ? [
      ["供应商名称", row.supplierName],
      ["行政处罚", `${row.penaltyTypes.length} 项`],
      ["法律诉讼", `${row.litigationTypes.length} 项`],
      ["状态", procurementSupplierStatusLabel(row.supplierStatus)],
      ["引入类型", row.supplierType],
      ["责任采购", row.buyer]
    ] : [
      ["产品明细", row.productName],
      ["产品类目", row.category],
      ["项目类型", row.projectType],
      ["品牌", row.brand],
      ["责任采购", row.buyer],
      ["延期任务", formatProcurementSupplierTaskDelays(row.delayedTasks)],
      ["整体延期", row.delayDays === null ? "—" : `${row.delayDays} 天`],
      ["计划开始", row.planStart],
      ["计划结束", row.planEnd],
      ["实际完成", row.actualCompleted]
    ];
    detailFields.forEach(([label, value]) => {
      const item = document.createElement("div");
      item.className = "pb-supplier-detail-item";
      const itemLabel = document.createElement("small");
      itemLabel.textContent = label;
      const itemValue = document.createElement("strong");
      itemValue.textContent = value || "—";
      item.append(itemLabel, itemValue);
      grid.append(item);
    });

    const stage = document.createElement("section");
    stage.className = "pb-supplier-detail-stage";
    const stageTitle = document.createElement("h3");
    stageTitle.textContent = row.tabValue === 2 ? "缺失资料明细" : row.tabValue === 4 ? "法律风险明细" : "预警说明";
    stage.append(stageTitle);
    if (row.tabValue === 2) {
      const table = document.createElement("table");
      table.className = "pb-supplier-detail-missing-table";
      table.innerHTML = "<thead><tr><th>序号</th><th>缺失内容</th></tr></thead><tbody></tbody>";
      row.missingDocuments.forEach((documentName, index) => {
        const line = table.tBodies[0].insertRow();
        line.insertCell().textContent = String(index + 1).padStart(2, "0");
        line.insertCell().textContent = documentName;
      });
      stage.append(table);
    } else if (row.tabValue === 4) {
      const table = document.createElement("table");
      table.className = "pb-supplier-detail-missing-table";
      table.innerHTML = "<thead><tr><th>序号</th><th>风险类别</th><th>风险内容</th></tr></thead><tbody></tbody>";
      const risks = [
        ...row.penaltyTypes.map((record) => ["行政处罚", record.type]),
        ...row.litigationTypes.map((record) => ["法律诉讼", record.type])
      ];
      if (!risks.length && row.riskReason) risks.push(["其他法律风险", row.riskReason]);
      risks.forEach(([category, content], index) => {
        const line = table.tBodies[0].insertRow();
        line.insertCell().textContent = String(index + 1).padStart(2, "0");
        line.insertCell().textContent = category;
        line.insertCell().textContent = content;
      });
      stage.append(table);
    } else {
      const stageText = document.createElement("p");
      stageText.textContent = row.tabValue === 5
        ? `${row.qualificationName}于${row.qualificationExpiry}到期，触发资质有效性预警。`
        : `${row.riskReason || row.riskLabel}；当前风险值：${row.riskValue}。`;
      stage.append(stageText);
    }
    body.append(hero, grid, stage);

    actions.replaceChildren();
    const back = document.createElement("button");
    back.type = "button";
    back.className = "btn";
    back.textContent = "返回预警明细";
    back.addEventListener("click", () => openProcurementSupplierRiskDialog(false));
    const closeAction = document.createElement("button");
    closeAction.type = "button";
    closeAction.className = "btn primary";
    closeAction.textContent = "关闭";
    closeAction.addEventListener("click", () => document.getElementById("close")?.click());
    actions.append(back, closeAction);
    if (note) { note.hidden = true; note.textContent = ""; }
    overlay.hidden = false;
  }

  function bindProcurementSupplierRiskDialog(dialog) {
    bindProcurementSupplierCategoryFilter(dialog);
    bindProcurementSupplierBrandFilter(dialog);
    bindProcurementSupplierPlanEndFilter(dialog);
    dialog.querySelector("[data-pb-supplier-risk-tabs]")?.addEventListener("click", (event) => {
      const tab = event.target.closest("[data-pb-supplier-risk-tab]");
      if (!tab) return;
      closeProcurementSupplierRiskFilterPanels(dialog);
      resetProcurementSupplierRiskDialogFilters(Number(tab.dataset.pbSupplierRiskTab));
      dialog.querySelector("[data-pb-supplier-risk-search]").value = "";
      renderProcurementSupplierRiskDialog();
    });
    dialog.querySelector("[data-pb-supplier-risk-tabs]")?.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const tabs = [...dialog.querySelectorAll("[data-pb-supplier-risk-tab]")];
      let index = tabs.indexOf(event.target.closest("[data-pb-supplier-risk-tab]"));
      if (index < 0) return;
      if (event.key === "Home") index = 0;
      else if (event.key === "End") index = tabs.length - 1;
      else index = (index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length;
      event.preventDefault();
      tabs[index].click();
      tabs[index].focus();
    });
    const search = dialog.querySelector("[data-pb-supplier-risk-search]");
    search?.addEventListener("input", () => {
      procurementSupplierRiskDialogState.query = search.value;
      procurementSupplierRiskDialogState.page = 1;
      renderProcurementSupplierRiskDialog();
    });
    dialog.querySelector("[data-pb-supplier-risk-search-clear]")?.addEventListener("click", () => {
      if (!search) return;
      search.value = "";
      procurementSupplierRiskDialogState.query = "";
      procurementSupplierRiskDialogState.page = 1;
      renderProcurementSupplierRiskDialog();
      search.focus();
    });
    dialog.querySelectorAll("[data-pb-supplier-risk-filter]").forEach((select) => {
      select.addEventListener("change", () => {
        procurementSupplierRiskDialogState[select.dataset.pbSupplierRiskFilter] = select.value;
        procurementSupplierRiskDialogState.page = 1;
        renderProcurementSupplierRiskDialog();
      });
    });
    dialog.querySelector("[data-pb-supplier-risk-reset]")?.addEventListener("click", () => {
      closeProcurementSupplierRiskFilterPanels(dialog);
      const key = supplierRiskDateKeys[procurementSupplierRiskDialogState.tabValue];
      if (key) procurementSupplierRiskDialogState.datePeriods.delete(key);
      resetProcurementSupplierRiskDialogFilters();
      if (search) search.value = "";
      renderProcurementSupplierRiskDialog();
      dialog.querySelector("[data-pb-supplier-risk-search]")?.focus();
    });
    dialog.querySelector("[data-pb-supplier-risk-table]")?.addEventListener("click", (event) => {
      const sort = event.target.closest("[data-pb-supplier-risk-sort]");
      if (sort) {
        const key = sort.dataset.pbSupplierRiskSort;
        procurementSupplierRiskDialogState.sortDirection = procurementSupplierRiskDialogState.sortKey === key && procurementSupplierRiskDialogState.sortDirection === "desc" ? "asc" : "desc";
        procurementSupplierRiskDialogState.sortKey = key;
        procurementSupplierRiskDialogState.page = 1;
        renderProcurementSupplierRiskDialog();
        return;
      }
      const action = event.target.closest("[data-pb-supplier-risk-view]");
      if (!action) return;
      const row = getProcurementSupplierRiskFilteredRows().find((item) => item.id === action.dataset.pbSupplierRiskView);
      if (row) openProcurementSupplierDetail(row, true);
    });
    dialog.querySelector("[data-pb-supplier-risk-pagination]")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-pb-supplier-risk-page]");
      if (!button || button.disabled) return;
      procurementSupplierRiskDialogState.page = Number(button.dataset.pbSupplierRiskPage);
      renderProcurementSupplierRiskDialog();
      dialog.querySelector("[data-pb-supplier-risk-table]")?.scrollTo({ top: 0, behavior: "smooth" });
    });
    dialog.querySelector("[data-pb-supplier-risk-pagination]")?.addEventListener("change", (event) => {
      if (event.target.matches("[data-pb-supplier-risk-page-size]")) {
        procurementSupplierRiskDialogState.pageSize = Number(event.target.value);
        procurementSupplierRiskDialogState.page = 1;
        renderProcurementSupplierRiskDialog();
        return;
      }
      if (event.target.matches("[data-pb-supplier-risk-page-jump]")) {
        const pages = Number(event.target.max) || 1;
        procurementSupplierRiskDialogState.page = Math.max(1, Math.min(Number(event.target.value) || 1, pages));
        renderProcurementSupplierRiskDialog();
      }
    });
    dialog.querySelector("[data-pb-supplier-risk-pagination]")?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !event.target.matches("[data-pb-supplier-risk-page-jump]")) return;
      event.preventDefault();
      event.target.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  function openProcurementSupplierRiskDialog(resetState = true) {
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const body = document.getElementById("dialogbody");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    if (!overlay || !dialog || !title || !subtitle || !body || !actions) return;
    hideProcurementMissingDocumentsTooltip();
    hideProcurementRelatedProjectsTooltip();
    closeProcurementSupplierRiskFilterPanels(dialog);
    overlay.classList.remove("pb-supplier-workflow-overlay");
    overlay.classList.remove("pb-supplier-profile-overlay");
    if (resetState) {
      const card = view.querySelector('#pb-risk .riskcard[data-pb-risk-category="1"]');
      const selected = Number(getProcurementRiskFilterSelect(card)?.value) || 1;
      procurementSupplierRiskDialogState.datePeriods = new Map(window.__PB_MANAGEMENT_RUNTIME__.warningDatePeriods);
      resetProcurementSupplierRiskDialogFilters(selected);
    }
    dialog.className = "dialog drawer business-drawer pb-supplier-risk-all-dialog";
    title.textContent = "供应商预警明细";
    subtitle.textContent = "";
    subtitle.hidden = true;
    body.innerHTML = `
      <div class="pb-supplier-risk-dialog-heading">
      <div class="pb-supplier-risk-dialog-tabs" role="tablist" aria-label="供应商预警类型" data-pb-supplier-risk-tabs>
        ${procurementSupplierRiskTabs.map((tab) => `<button type="button" role="tab" data-pb-supplier-risk-tab="${tab.value}" aria-selected="false">${tab.label}</button>`).join("")}
      </div>
        <div class="pb-warning-date-period" role="group" hidden></div>
      </div>
      <div class="pb-supplier-risk-dialog-filters ui-business-filters" aria-label="供应商预警明细筛选">
        <div class="ui-search-field unified-input-group ui-business-search">
          <input type="search" class="ui-search-input" placeholder="产品名称" aria-label="产品名称" data-pb-supplier-risk-search>
          <button type="button" class="ui-search-clear" aria-label="清空产品名称" data-pb-supplier-risk-search-clear hidden>×</button>
        </div>
        <label class="unified-filter-field unified-input-group" data-pb-supplier-risk-default-only><span class="unified-field-name">项目类型</span><select aria-label="项目类型" data-pb-supplier-risk-filter="projectType"><option value="all">全部项目类型</option><option value="自研">自研</option><option value="自选">自选</option></select></label>
        <label class="unified-filter-field unified-input-group" data-pb-supplier-risk-missing-only hidden>
          <span class="unified-field-name">状态</span>
          <select aria-label="供应商状态" data-pb-supplier-risk-filter="supplierStatus">
            <option value="all">全部状态</option>
            ${Array.from(procurementSupplierStatusLabels, ([value, label]) => `<option value="${value}">${label}</option>`).join("")}
          </select>
        </label>
        <label class="unified-filter-field unified-input-group" data-pb-supplier-risk-missing-only hidden><span class="unified-field-name">引入类型</span><select aria-label="引入类型" data-pb-supplier-risk-filter="introductionType"><option value="all">全部类型</option><option value="物料">物料</option><option value="整机">整机</option></select></label>
        <div class="pb-supplier-filter-field unified-filter-field unified-input-group"><span class="unified-field-name" data-pb-supplier-category-label>产品类目</span><button type="button" class="pb-supplier-filter-trigger" data-pb-supplier-category-trigger aria-label="选择三级产品类目" aria-haspopup="dialog" aria-expanded="false" aria-controls="pb-supplier-category-panel"><span data-pb-supplier-category-value>全部产品类目</span><i class="ui-dropdown-icon" aria-hidden="true"></i></button><div id="pb-supplier-category-panel" class="pb-supplier-category-popover" popover="auto" role="dialog" aria-label="选择三级产品类目" data-pb-supplier-category-panel></div></div>
        <div class="pb-supplier-filter-field unified-filter-field unified-input-group" data-pb-supplier-risk-default-only><span class="unified-field-name">品牌</span><button type="button" class="pb-supplier-filter-trigger" data-pb-supplier-brand-trigger aria-label="选择品牌" aria-haspopup="listbox" aria-expanded="false" aria-controls="pb-supplier-brand-panel"><span data-pb-supplier-brand-value>全部品牌</span><i class="ui-dropdown-icon" aria-hidden="true"></i></button><button type="button" class="pb-supplier-brand-clear" aria-label="清空品牌筛选" data-pb-supplier-brand-clear hidden>×</button><div id="pb-supplier-brand-panel" class="pb-supplier-brand-popover" popover="auto" role="listbox" aria-label="品牌" data-pb-supplier-brand-panel>${procurementSupplierRiskBrandOptions.map((brand) => `<button type="button" role="option" data-pb-supplier-brand-option="${brand}" aria-selected="false">${brand}</button>`).join("")}</div></div>
        <div class="pb-supplier-date-filter" data-pb-supplier-risk-default-only><span>计划结束</span><button type="button" class="risk-date-trigger" aria-label="选择计划结束日期范围" aria-haspopup="dialog" aria-expanded="false" aria-controls="pb-supplier-plan-end-calendar" data-pb-supplier-plan-end-trigger><span data-pb-supplier-plan-end-value>全部日期</span><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6 2v4m8-4v4M3 8h14"/></svg></button></div>
        <button type="button" class="link ui-filter-reset" data-pb-supplier-risk-reset>重置</button>
      </div>
      <div class="pb-supplier-risk-dialog-table" data-pb-supplier-risk-table>
        <table><thead><tr><th>产品明细</th><th>责任采购</th><th>延期任务</th><th>整体延期</th><th data-pb-supplier-risk-progress-head>状态</th><th>计划开始</th><th>计划结束</th><th>实际完成</th><th>操作</th></tr></thead><tbody data-pb-supplier-risk-table-body></tbody></table>
      </div>
      <div data-pb-supplier-risk-pagination></div>`;
    actions.replaceChildren();
    if (note) { note.hidden = true; note.textContent = ""; }
    attachProcurementRiskTabRules(dialog.querySelectorAll("[data-pb-supplier-risk-tab]"), 0, "pbSupplierRiskTab");
    overlay.hidden = false;
    bindProcurementSupplierRiskDialog(dialog);
    renderProcurementSupplierRiskDialog();
    window.setTimeout(() => dialog.querySelector("[data-pb-supplier-risk-search]")?.focus(), 100);
  }

  let procurementProjectDialogSyncTimer = 0;
  let procurementProjectDialogStatus = "全部项目";
  const procurementProjectStatusLabels = ["全部项目", "红灯项目", "黄灯项目", "绿灯项目"];

  function getProcurementProjectSection() {
    return view.querySelector("#pb-projects");
  }

  function getProcurementProjectStatusButton(label) {
    const section = getProcurementProjectSection();
    return [...(section?.querySelectorAll("button") || [])]
      .find((button) => button.textContent.trim() === label) || null;
  }

  function setProcurementProjectSourceChain(values) {
    const section = getProcurementProjectSection();
    const select = section?.querySelector("#pdp-projectchain");
    if (!select) return;
    const normalized = values.length ? values : ["全部"];
    const allSelected = normalized.includes("全部");
    [...select.options].forEach((option) => {
      option.selected = allSelected ? option.value === "全部" : normalized.includes(option.value);
    });
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function resetProcurementProjectSource() {
    const section = getProcurementProjectSection();
    if (!section) return;
    const reset = section.querySelector("#pdp-project-reset");
    if (reset && !reset.disabled) {
      reset.click();
    } else {
      const search = section.querySelector("#pdp-projectsearch");
      if (search) {
        search.value = "";
        search.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const type = section.querySelector("#pdp-projecttype");
      if (type) {
        type.value = "全部";
        type.dispatchEvent(new Event("change", { bubbles: true }));
      }
      setProcurementProjectSourceChain(["全部"]);
    }
    procurementProjectDialogStatus = "全部项目";
    getProcurementProjectStatusButton(procurementProjectDialogStatus)?.click();
    const pageSize = section.querySelector(".list-pagination .list-page-size");
    if (pageSize && pageSize.value !== "20") {
      pageSize.value = "20";
      pageSize.dispatchEvent(new Event("change", { bubbles: true }));
    }
    section.querySelector('.list-pagination [data-pdp-page="1"]')?.click();
  }

  function scheduleProcurementProjectDialogSync(delay = 80) {
    window.clearTimeout(procurementProjectDialogSyncTimer);
    procurementProjectDialogSyncTimer = window.setTimeout(renderProcurementProjectDialog, delay);
  }

  function syncProcurementProjectDialogFilters(dialog, section) {
    const sourceSearch = section.querySelector("#pdp-projectsearch");
    const search = dialog.querySelector("[data-pb-project-search]");
    if (search && document.activeElement !== search) search.value = sourceSearch?.value || "";
    const clear = dialog.querySelector("[data-pb-project-search-clear]");
    if (clear) clear.hidden = !(search?.value || "");

    const sourceType = section.querySelector("#pdp-projecttype");
    const type = dialog.querySelector("[data-pb-project-type]");
    if (type && sourceType) type.value = sourceType.value;

    const sourceChain = section.querySelector("#pdp-projectchain");
    const selectedChains = [...(sourceChain?.selectedOptions || [])].map((option) => option.value);
    const chainAll = !selectedChains.length || selectedChains.includes("全部");
    const checks = [...dialog.querySelectorAll("[data-pb-project-chain]")];
    checks.forEach((checkbox) => {
      checkbox.checked = chainAll ? checkbox.value === "全部" : selectedChains.includes(checkbox.value);
    });
    const chainValue = dialog.querySelector("[data-pb-project-chain-value]");
    if (chainValue) {
      const selectedLabels = checks
        .filter((checkbox) => checkbox.checked && checkbox.value !== "全部")
        .map((checkbox) => checkbox.nextElementSibling?.textContent.trim() || "")
        .filter(Boolean);
      chainValue.textContent = chainAll
        ? "全部业务链群"
        : selectedLabels.length === 1 ? selectedLabels[0] : `已选 ${selectedLabels.length} 项`;
      chainValue.title = selectedLabels.join("、") || "全部业务链群";
    }

    const activeSourceStatus = procurementProjectStatusLabels.find((label) => {
      const button = getProcurementProjectStatusButton(label);
      return button?.classList.contains("active")
        || button?.getAttribute("aria-pressed") === "true"
        || button?.getAttribute("aria-selected") === "true";
    });
    if (activeSourceStatus) procurementProjectDialogStatus = activeSourceStatus;
    dialog.querySelectorAll("[data-pb-project-status]").forEach((button) => {
      const selected = button.dataset.pbProjectStatus === procurementProjectDialogStatus;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });

    const reset = dialog.querySelector("[data-pb-project-reset]");
    if (reset) {
      reset.disabled = !(search?.value || "")
        && (type?.value || "全部") === "全部"
        && chainAll
        && procurementProjectDialogStatus === "全部项目";
    }
  }

  function renderProcurementProjectDialog() {
    const section = getProcurementProjectSection();
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    if (!section || !dialog?.classList.contains("pb-project-all-dialog") || overlay?.hidden) return;

    const sourceTable = section.querySelector(".tablewrap table");
    const tableHost = dialog.querySelector("[data-pb-project-table]");
    if (sourceTable && tableHost) {
      const table = sourceTable.cloneNode(true);
      table.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
      table.querySelectorAll("tbody tr").forEach((row, rowIndex) => {
        row.dataset.pbProjectSourceRow = String(rowIndex);
      });
      tableHost.replaceChildren(table);
    }

    const sourcePagination = section.querySelector(".list-pagination");
    const paginationHost = dialog.querySelector("[data-pb-project-pagination]");
    if (sourcePagination && paginationHost) {
      const pagination = sourcePagination.cloneNode(true);
      pagination.classList.add("pb-project-dialog-pagination");
      pagination.removeAttribute("data-list-size-key");
      paginationHost.replaceChildren(pagination);
    }

    const total = Number(sourcePagination?.dataset.listTotal || 0);
    const summary = dialog.querySelector("[data-pb-project-result]");
    if (summary) summary.textContent = `当前命中 ${total} 条项目明细`;
    const subtitle = dialog.querySelector("#dialogsub");
    if (subtitle) subtitle.textContent = `项目进度模块 · 全部项目明细 · 当前命中 ${total} 条`;
    syncProcurementProjectDialogFilters(dialog, section);
  }

  function openProcurementProjectDetail(source) {
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const body = document.getElementById("dialogbody");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    if (!overlay || !dialog || !title || !subtitle || !body || !actions || !source) return;
    const code = source.code || source.dataset?.pbProjectRiskRow || source.closest?.("[data-pb-project-risk-row]")?.dataset.pbProjectRiskRow;
    const project = source.code ? source : procurementProjectRiskRows.find((item) => item.code === code);
    if (!project) return;
    const statusTone = project.status === "红灯" ? "red" : project.status === "黄灯" ? "orange" : "green";

    dialog.className = "dialog drawer business-drawer pb-project-detail-dialog";
    title.textContent = "项目详情";
    subtitle.textContent = project.name;
    subtitle.hidden = false;
    body.replaceChildren();

    const summary = document.createElement("div");
    summary.className = "pb-project-detail-summary";
    const status = document.createElement("span");
    status.className = `tag ${statusTone}`;
    status.textContent = project.status;
    const name = document.createElement("strong");
    name.textContent = project.name;
    summary.append(status, name);

    const grid = document.createElement("div");
    grid.className = "pb-project-detail-grid";
    [
      ["项目编号", project.code],
      ["项目类型", project.projectType],
      ["品牌", project.brand],
      ["立项日期", project.inceptionDate],
      ["计划完成时间", project.originalPlan],
      ["实际完成时间", project.actualCompleted],
      ["延期天数", `${project.delayDays} 天`],
      ["责任部门", project.department],
      ["责任链主", project.chainOwner],
      ["目标成本", project.targetCost],
      ["目标售价", project.targetPrice],
      ["最终产品报价", project.finalQuote]
    ].forEach(([label, value]) => {
      const item = document.createElement("div");
      item.className = "pb-project-detail-item";
      const itemLabel = document.createElement("small");
      itemLabel.textContent = label;
      const itemValue = document.createElement("strong");
      itemValue.textContent = value || "—";
      item.append(itemLabel, itemValue);
      grid.append(item);
    });

    const stage = document.createElement("section");
    stage.className = "pb-project-detail-stage";
    const stageTitle = document.createElement("h3");
    stageTitle.textContent = "当前阶段";
    const stageText = document.createElement("p");
    stageText.textContent = `${project.currentStage}；${project.rootCause}`;
    stage.append(stageTitle, stageText);
    body.append(summary, grid, stage);

    actions.replaceChildren();
    const back = document.createElement("button");
    back.type = "button";
    back.className = "btn";
    back.textContent = "返回项目明细";
    back.addEventListener("click", () => openProcurementProjectListDialog(false));
    const closeAction = document.createElement("button");
    closeAction.type = "button";
    closeAction.className = "btn primary";
    closeAction.textContent = "关闭";
    closeAction.addEventListener("click", () => document.getElementById("close")?.click());
    actions.append(back, closeAction);
    if (note) {
      note.hidden = true;
      note.textContent = "";
    }
    overlay.hidden = false;
  }

  function bindProcurementProjectDialog(dialog) {
    const section = getProcurementProjectSection();
    if (!section) return;
    const search = dialog.querySelector("[data-pb-project-search]");
    search?.addEventListener("input", () => {
      const source = section.querySelector("#pdp-projectsearch");
      if (!source) return;
      source.value = search.value;
      source.dispatchEvent(new Event("input", { bubbles: true }));
      const clear = dialog.querySelector("[data-pb-project-search-clear]");
      if (clear) clear.hidden = !search.value;
      scheduleProcurementProjectDialogSync(360);
    });
    dialog.querySelector("[data-pb-project-search-clear]")?.addEventListener("click", () => {
      if (!search) return;
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      search.focus();
    });

    dialog.querySelector("[data-pb-project-type]")?.addEventListener("change", (event) => {
      const source = section.querySelector("#pdp-projecttype");
      if (!source) return;
      source.value = event.target.value;
      source.dispatchEvent(new Event("change", { bubbles: true }));
      scheduleProcurementProjectDialogSync();
    });

    dialog.querySelector("[data-pb-project-chain-menu]")?.addEventListener("change", (event) => {
      const changed = event.target.closest("[data-pb-project-chain]");
      if (!changed) return;
      const checks = [...dialog.querySelectorAll("[data-pb-project-chain]")];
      const all = checks.find((checkbox) => checkbox.value === "全部");
      if (changed.value === "全部" && changed.checked) {
        checks.forEach((checkbox) => { checkbox.checked = checkbox === all; });
      } else if (changed.value !== "全部" && changed.checked && all) {
        all.checked = false;
      }
      const selected = checks.filter((checkbox) => checkbox.checked && checkbox.value !== "全部");
      if (!selected.length && all) all.checked = true;
      setProcurementProjectSourceChain(all?.checked ? ["全部"] : selected.map((checkbox) => checkbox.value));
      scheduleProcurementProjectDialogSync();
    });

    dialog.querySelector("[data-pb-project-statusbar]")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-pb-project-status]");
      if (!button) return;
      procurementProjectDialogStatus = button.dataset.pbProjectStatus;
      getProcurementProjectStatusButton(procurementProjectDialogStatus)?.click();
      scheduleProcurementProjectDialogSync();
    });

    dialog.querySelector("[data-pb-project-reset]")?.addEventListener("click", () => {
      resetProcurementProjectSource();
      scheduleProcurementProjectDialogSync(120);
    });

    dialog.querySelector("[data-pb-project-table]")?.addEventListener("click", (event) => {
      const action = event.target.closest("button, .link");
      const row = action?.closest("tr[data-pb-project-source-row]");
      if (!action || !row) return;
      event.preventDefault();
      openProcurementProjectDetail(row);
    });

    const paginationHost = dialog.querySelector("[data-pb-project-pagination]");
    paginationHost?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-pdp-page]");
      if (!button || button.disabled) return;
      section.querySelector(`.list-pagination [data-pdp-page="${CSS.escape(button.dataset.pdpPage)}"]`)?.click();
      scheduleProcurementProjectDialogSync();
    });
    paginationHost?.addEventListener("change", (event) => {
      if (event.target.matches(".list-page-size")) {
        const sourceSize = section.querySelector(".list-pagination .list-page-size");
        if (sourceSize) {
          sourceSize.value = event.target.value;
          sourceSize.dispatchEvent(new Event("change", { bubbles: true }));
        }
        scheduleProcurementProjectDialogSync();
        return;
      }
      if (event.target.matches('.list-page-jump input')) {
        const sourceJump = section.querySelector('.list-pagination .list-page-jump input');
        if (sourceJump) {
          sourceJump.value = event.target.value;
          sourceJump.dispatchEvent(new Event("change", { bubbles: true }));
        }
        scheduleProcurementProjectDialogSync();
      }
    });
    paginationHost?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !event.target.matches('.list-page-jump input')) return;
      event.preventDefault();
      event.target.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  function openProcurementProjectListDialog() {
    closeProcurementProjectLedgerPopover();
    const overlay = document.getElementById("overlay");
    const dialog = document.getElementById("dialog");
    const title = document.getElementById("dialogtitle");
    const subtitle = document.getElementById("dialogsub");
    const body = document.getElementById("dialogbody");
    const actions = document.getElementById("dialogactions");
    const note = document.getElementById("dialognote");
    if (!overlay || !dialog || !title || !subtitle || !body || !actions) return;

    dialog.className = "dialog drawer business-drawer pb-project-all-dialog";
    title.textContent = "项目延期预警 · 全部项目明细";
    subtitle.textContent = "";
    subtitle.hidden = true;
    body.replaceChildren();
    renderProcurementProjectRiskList(body, `drawer:${Date.now()}`, { showChain: true });
    actions.replaceChildren();
    const closeAction = document.createElement("button");
    closeAction.type = "button";
    closeAction.className = "btn";
    closeAction.textContent = "关闭";
    closeAction.addEventListener("click", () => document.getElementById("close")?.click());
    actions.append(closeAction);
    if (note) {
      note.hidden = true;
      note.textContent = "";
    }
    overlay.hidden = false;
    window.setTimeout(() => dialog.querySelector("[data-pb-risk-project-query]")?.focus({ preventScroll: true }), 120);
  }

  function keepRiskTabVisible(tablist, tab) {
    if (!tablist || !tab) return;
    const listBox = tablist.getBoundingClientRect();
    const tabBox = tab.getBoundingClientRect();
    if (tabBox.left < listBox.left) tablist.scrollLeft += tabBox.left - listBox.left - 8;
    else if (tabBox.right > listBox.right) tablist.scrollLeft += tabBox.right - listBox.right + 8;
  }

  function placeProcurementRiskPeriod(section, activeCard) {
    const period = section.querySelector('[data-pb-period="risk"]');
    if (!period || !activeCard) return;
    const hidePeriod = ["1", "2", "3", "4", "9"].includes(activeCard.dataset.pbRiskCategory) || activeCard.classList.contains("pb-return-ranking");
    const allLink = activeCard.querySelector(":scope > .rhead > .link");
    if (!hidePeriod && !allLink) return;
    period.hidden = hidePeriod;
    period.setAttribute("aria-hidden", String(hidePeriod));
    if (!hidePeriod && period.nextElementSibling !== allLink) allLink.before(period);
  }

  function scrollProcurementRiskCardIntoView(section, card) {
    if (!card) return;
    const anchorOffset = Number.parseFloat(getComputedStyle(view).getPropertyValue("--pb-anchor-offset")) || 128;
    const stickyHead = section.querySelector(":scope > .sectionhead.pb-risk-tabbed-head");
    const stickyHeadHeight = stickyHead?.getBoundingClientRect().height || 0;
    const targetTop = Math.max(0, window.scrollY + card.getBoundingClientRect().top - anchorOffset - stickyHeadHeight - 8);
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ top: targetTop, behavior: "auto" });
    requestAnimationFrame(() => { root.style.scrollBehavior = previousBehavior; });
  }

  function activateProcurementRiskTab(section, requestedIndex, focusTab = false, scrollPanel = false) {
    const cards = [...section.querySelectorAll(".pb-risk-grid > .riskcard")];
    const tabs = [...section.querySelectorAll(".pb-risk-header-tabs [data-pb-risk-tab]")];
    if (!cards.length || !tabs.length) return;
    const index = Math.max(0, Math.min(Number(requestedIndex) || 0, cards.length - 1));
    if (section.dataset.pbRiskActive !== String(index)) section.dataset.pbRiskActive = String(index);
    lastRiskActiveIndex = index;
    tabs.forEach((tab) => {
      const selected = Number(tab.dataset.pbRiskTab) === index;
      if (tab.hasAttribute("aria-selected")) tab.removeAttribute("aria-selected");
      if (selected && tab.getAttribute("aria-current") !== "location") tab.setAttribute("aria-current", "location");
      else if (!selected && tab.hasAttribute("aria-current")) tab.removeAttribute("aria-current");
      if (tab.tabIndex !== (selected ? 0 : -1)) tab.tabIndex = selected ? 0 : -1;
    });
    cards.forEach((card) => {
      if (card.hidden) card.hidden = false;
      if (card.getAttribute("aria-hidden") !== "false") card.setAttribute("aria-hidden", "false");
    });
    placeProcurementRiskPeriod(section, cards[index]);
    const activeTab = tabs.find((tab) => Number(tab.dataset.pbRiskTab) === index) || null;
    if (scrollPanel) {
      if (riskTabScrollFrame) cancelAnimationFrame(riskTabScrollFrame);
      riskTabScrollFrame = requestAnimationFrame(() => {
        riskTabScrollFrame = 0;
        keepRiskTabVisible(activeTab?.parentElement, activeTab);
        scrollProcurementRiskCardIntoView(section, cards[index]);
      });
    } else keepRiskTabVisible(activeTab?.parentElement, activeTab);
    if (focusTab) activeTab?.focus();
  }

  function syncProcurementRiskNavigationOnScroll() {
    riskScrollScheduled = false;
    const section = view.querySelector("#pb-risk.pb-risk-board-enhanced");
    if (!section) return;
    if (riskTabScrollFrame) return;
    const sectionBox = section.getBoundingClientRect();
    const anchorOffset = Number.parseFloat(getComputedStyle(view).getPropertyValue("--pb-anchor-offset")) || 128;
    if (sectionBox.top > anchorOffset + 80 || sectionBox.bottom < anchorOffset) return;
    const cards = [...section.querySelectorAll(".pb-risk-grid > .riskcard")];
    const headHeight = section.querySelector(":scope > .pb-risk-tabbed-head")?.offsetHeight || 0;
    const activationLine = Math.max(anchorOffset + Math.max(80, headHeight + 24), Math.min(window.innerHeight * .4, 420));
    let activeIndex = 0;
    cards.forEach((card, index) => {
      if (card.hidden) return;
      if (card.getBoundingClientRect().top <= activationLine) activeIndex = index;
    });
    if (section.dataset.pbRiskActive !== String(activeIndex)) {
      activateProcurementRiskTab(section, activeIndex);
    }
  }

  function scheduleProcurementRiskScrollSync() {
    if (riskScrollScheduled) return;
    riskScrollScheduled = true;
    requestAnimationFrame(syncProcurementRiskNavigationOnScroll);
  }

  function procurementModuleSections() {
    return [...view.children].filter((section) =>
      section.matches?.(".dp-section[id]") && !section.hidden
    );
  }

  let currentProcurementModule = null;
  function setProcurementCurrentModule(current) {
    if (!current || current === currentProcurementModule) return;
    const previous = currentProcurementModule?.isConnected
      ? currentProcurementModule
      : view.querySelector(":scope > .dp-section.pb-module-current, :scope > .dp-section[data-pb-current-module]");
    if (previous && previous !== current) {
      previous.classList.remove("pb-module-current");
      previous.removeAttribute("data-pb-current-module");
    }
    current.classList.add("pb-module-current");
    current.setAttribute("data-pb-current-module", "true");
    currentProcurementModule = current;
  }

  function procurementModuleFromHash() {
    const hash = location.hash;
    if (!hash || !hash.startsWith("#pb-")) return null;
    const target = view.querySelector(hash);
    return target?.parentElement === view && target.matches(".dp-section[id]") ? target : null;
  }

  function syncProcurementCurrentModule() {
    moduleScrollScheduled = false;
    if (view.dataset.fastMainModule) return;
    const sections = procurementModuleSections();
    if (!sections.length) return;
    const anchorOffset = Number.parseFloat(getComputedStyle(view).getPropertyValue("--pb-anchor-offset")) || 128;
    const activationLine = Math.max(
      anchorOffset + 112,
      Math.min(window.innerHeight * .35, anchorOffset + 160)
    );
    const hit = document.elementFromPoint(Math.max(1, Math.floor(window.innerWidth / 2)), activationLine);
    const current = hit?.closest?.("#purchasing-view > .dp-section[id]")
      || (currentProcurementModule?.isConnected ? currentProcurementModule : sections[0]);
    setProcurementCurrentModule(current);
  }

  function scheduleProcurementModuleScrollSync() {
    if (moduleScrollScheduled) return;
    moduleScrollScheduled = true;
    requestAnimationFrame(syncProcurementCurrentModule);
  }

  function ensureProcurementRiskTabs(section, cards) {
    const sectionHead = section.querySelector(":scope > .sectionhead");
    if (!sectionHead) return null;
    if (!sectionHead.classList.contains("pb-risk-tabbed-head")) sectionHead.classList.add("pb-risk-tabbed-head");
    let controls = sectionHead.querySelector(":scope > .pb-risk-header-controls");
    if (!controls) {
      controls = document.createElement("div");
      controls.className = "pb-risk-header-controls";
      sectionHead.insertBefore(controls, sectionHead.querySelector(":scope > .dp-period"));
    }
    let tablist = controls.querySelector(":scope > .pb-risk-header-tabs");
    if (!tablist) {
      tablist = document.createElement("div");
      tablist.className = "pb-risk-header-tabs";
      tablist.setAttribute("aria-label", "采购部高危预警类型");
      controls.prepend(tablist);
    }
    const entries = cards.map((card, visibleIndex) => {
      const categoryIndex = Math.max(0, Number(card.dataset.pbRiskCategory || visibleIndex + 1) - 1);
      return { card, visibleIndex, categoryIndex, label: procurementRiskCategories[categoryIndex] || `风险类别 ${categoryIndex + 1}` };
    }).filter(({ categoryIndex }) => categoryIndex !== 6);
    const signature = entries.map(({ categoryIndex }) => categoryIndex).join(",");
    if (tablist.dataset.pbRiskSignature !== signature) {
      tablist.replaceChildren();
      entries.forEach(({ visibleIndex, categoryIndex, label }) => {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.id = `pb-risk-tab-${categoryIndex + 1}`;
        tab.dataset.pbRiskTab = String(visibleIndex);
        tab.dataset.pbRiskCategory = String(categoryIndex + 1);
        tab.setAttribute("aria-controls", `pb-risk-panel-${categoryIndex + 1}`);
        tab.textContent = label;
        tablist.append(tab);
      });
      tablist.dataset.pbRiskSignature = signature;
    }
    entries.forEach(({ visibleIndex, label }) => {
      const tab = tablist.querySelector(`[data-pb-risk-tab="${visibleIndex}"]`);
      if (tab && tab.textContent.trim() !== label) tab.textContent = label;
    });
    if (tablist.getAttribute("role") !== "navigation") tablist.setAttribute("role", "navigation");
    tablist.querySelectorAll("[data-pb-risk-tab]").forEach((tab) => tab.removeAttribute("role"));
    if (!tablist.dataset.pbRiskReady) {
      tablist.dataset.pbRiskReady = "true";
      tablist.addEventListener("click", (event) => {
        const tab = event.target.closest("[data-pb-risk-tab]");
        if (!tab) return;
        activateProcurementRiskTab(section, tab.dataset.pbRiskTab, false, true);
      });
      tablist.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const tabs = [...tablist.querySelectorAll("[data-pb-risk-tab]")];
        let index = tabs.findIndex((tab) => tab.getAttribute("aria-current") === "location");
        if (index < 0) index = 0;
        if (event.key === "Home") index = 0;
        else if (event.key === "End") index = tabs.length - 1;
        else if (event.key === "ArrowLeft") index = (index - 1 + tabs.length) % tabs.length;
        else index = (index + 1) % tabs.length;
        event.preventDefault();
        activateProcurementRiskTab(section, tabs[index].dataset.pbRiskTab, true, true);
      });
    }
    cards.forEach((card) => {
      const categoryIndex = Math.max(0, Number(card.dataset.pbRiskCategory || 1) - 1);
      if (categoryIndex === 6) card.removeAttribute("aria-labelledby");
    });
    entries.forEach(({ card, categoryIndex }) => {
      const panelId = `pb-risk-panel-${categoryIndex + 1}`;
      if (card.id !== panelId) card.id = panelId;
      if (card.getAttribute("role") !== "region") card.setAttribute("role", "region");
      if (card.getAttribute("aria-labelledby") !== `pb-risk-tab-${categoryIndex + 1}`) card.setAttribute("aria-labelledby", `pb-risk-tab-${categoryIndex + 1}`);
    });
    return tablist;
  }

  function applyProcurementModuleLabels(nav) {
    for (const [hash, label] of procurementModuleLabels) {
      const link = nav.querySelector(`.dp-nav-links a[href="${hash}"]`);
      if (link && link.textContent.trim() !== label) link.textContent = label;
      const heading = view.querySelector(`${hash} > .sectionhead .titlegroup h2`);
      if (heading && heading.textContent.trim() !== label) heading.textContent = label;
    }
  }

  function syncProcurementSupplierWorkspace() {
    const section = view.querySelector("#pb-suppliers");
    const head = section?.querySelector(":scope > .sectionhead");
    if (!section || !head) return;

    procurementSupplierWorkspace ||= document.getElementById("suppliergrid");
    procurementSupplierTargetButton ||= document.getElementById("st-open-targets");
    if (!procurementSupplierWorkspace) return;

    const title = head.querySelector(".titlegroup h2");
    if (title && title.textContent.trim() !== "供应商管理") {
      title.textContent = "供应商管理";
    }

    if (procurementSupplierTargetButton) {
      const managementContent = section.closest("#pb-management")?.querySelector(":scope > .pb-content");
      const processTab = managementContent?.querySelector('[data-pb-tab="process"]');
      const targetHost = processTab?.parentElement || head;
      if (procurementSupplierTargetButton.parentElement !== targetHost) {
        if (targetHost === head) {
          const titleGroup = head.querySelector(".titlegroup");
          if (titleGroup) titleGroup.after(procurementSupplierTargetButton);
          else head.append(procurementSupplierTargetButton);
        } else {
          targetHost.append(procurementSupplierTargetButton);
        }
      }
    }

    for (const child of [...section.children]) {
      if (child !== head && child !== procurementSupplierWorkspace) child.remove();
    }
    if (procurementSupplierWorkspace.parentElement !== section) {
      section.append(procurementSupplierWorkspace);
      procurementSupplierWorkspace.dispatchEvent(new Event("pb:supplier-mounted"));
    }
    section.dataset.pbSupplierSynced = "true";
  }

  function syncProcurementRiskCardTitle(card, label) {
    const heading = card.querySelector(":scope > .rhead > h3");
    if (!heading) return;
    const textNode = [...heading.childNodes].find((node) =>
      node.nodeType === Node.TEXT_NODE && node.textContent.trim()
    );
    if (textNode && textNode.textContent !== label) textNode.textContent = label;
  }

  function enhanceProcurementRiskBoard() {
    const section = view.querySelector("#pb-risk");
    const grid = section?.querySelector(".pb-risk-grid");
    if (!section || !grid) return;

    if (!section.classList.contains("pb-risk-board-enhanced")) section.classList.add("pb-risk-board-enhanced");
    if (grid.getAttribute("aria-label") !== "采购部风险预警") grid.setAttribute("aria-label", "采购部风险预警");
    const untypedCards = [...grid.querySelectorAll(":scope > .riskcard")];
    if (!untypedCards.some((card) => card.hasAttribute("data-pb-risk-category"))) {
      while (grid.querySelectorAll(":scope > .riskcard").length < procurementRiskCategories.length) {
        const card = document.createElement("article");
        card.className = "riskcard";
        grid.append(card);
      }
    }

    [...grid.querySelectorAll(":scope > .riskcard")].forEach((card, position) => {
      const savedIndex = Number(card.dataset.pbRiskCategory || 0) - 1;
      const categoryIndex = savedIndex >= 0 ? savedIndex : position;
      if (!procurementVisibleRiskIndices.includes(categoryIndex)) {
        card.remove();
        return;
      }
      const label = procurementRiskCategories[categoryIndex] || `风险类别 ${categoryIndex + 1}`;
      if (card.dataset.pbRiskCategory !== String(categoryIndex + 1)) card.dataset.pbRiskCategory = String(categoryIndex + 1);
      const accessibleTitle = label.endsWith("榜") ? label : `${label}榜单`;
      if (card.getAttribute("aria-label") !== accessibleTitle) card.setAttribute("aria-label", accessibleTitle);
      if (categoryIndex !== 7 && categoryIndex !== 8 && !procurementReturnRankings.has(categoryIndex)) {
        syncProcurementRiskCardTitle(card, label);
        ensureProcurementRiskRuleHelp(card, categoryIndex);
        ensureProcurementRiskFilterSwitch(card, categoryIndex);
      }
      renderProcurementRiskTop8(card, categoryIndex);
    });
    const worse = grid.querySelector('[data-pb-risk-category="5"]');
    const gap = grid.querySelector('[data-pb-risk-category="10"]');
    if (worse && gap && worse.nextElementSibling !== gap) worse.after(gap);
    const cards = [...grid.querySelectorAll(":scope > .riskcard")];

    const titleGroup = section.querySelector(":scope > .sectionhead .titlegroup");
    if (titleGroup) {
      titleGroup.querySelector(".pb-risk-board-note")?.remove();
    }
    ensureProcurementRiskTabs(section, cards);
    activateProcurementRiskTab(section, section.dataset.pbRiskActive ?? lastRiskActiveIndex);
  }

  function syncProxyButton(proxy, source) {
    if (!proxy || !source) return;
    if (proxy.innerHTML !== source.innerHTML) proxy.innerHTML = source.innerHTML;
    for (const name of ["aria-label", "aria-pressed", "title"]) {
      if (source.hasAttribute(name)) {
        if (proxy.getAttribute(name) !== source.getAttribute(name)) {
          proxy.setAttribute(name, source.getAttribute(name));
        }
      } else if (proxy.hasAttribute(name)) {
        proxy.removeAttribute(name);
      }
    }
  }

  function updateCurrentTab(nav) {
    const links = [...nav.querySelectorAll(".dp-nav-links a")];
    if (!links.length) return;
    const current = links.find((link) => link.hash === `#${view.dataset.fastMainModule}`)
      || links.find((link) => link.classList.contains("active"))
      || links.find((link) => link.hash === location.hash)
      || links[0];

    for (const link of links) {
      const selected = link === current;
      link.classList.toggle("is-current", selected);
      if (selected) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }

    const strip = nav.querySelector(".dp-nav-links");
    if (!strip || !current) return;
    const itemBox = current.getBoundingClientRect();
    const stripBox = strip.getBoundingClientRect();
    if (itemBox.left < stripBox.left) strip.scrollLeft += itemBox.left - stripBox.left - 8;
    else if (itemBox.right > stripBox.right) strip.scrollLeft += itemBox.right - stripBox.right + 8;
  }

  function enhanceProcurementTop() {
    scheduled = false;

    for (const child of [...view.children]) {
      if (child.classList?.contains("dp-top-filters")) child.remove();
    }

    const nav = view.querySelector(".pb-nav");
    if (!nav) return;
    if (!nav.classList.contains("pb-navigation-toolbar")) nav.classList.add("pb-navigation-toolbar");
    nav.querySelectorAll('[data-pb-action="rules"]').forEach((button) => button.remove());
    applyProcurementModuleLabels(nav);
    syncProcurementSupplierWorkspace();
    enhanceProcurementRiskBoard();

    const portalHeader = document.querySelector(".head.portal-header");
    const headerVisible = portalHeader && getComputedStyle(portalHeader).display !== "none";
    const headerHeight = headerVisible ? Math.round(portalHeader.getBoundingClientRect().height) : 0;
    view.style.setProperty("--pb-nav-sticky-top", `${headerHeight}px`);
    view.style.setProperty("--pb-anchor-offset", `${headerHeight + nav.offsetHeight + 16}px`);

    if (!nav.dataset.topNavigationReady) {
      nav.dataset.topNavigationReady = "true";
      nav.addEventListener("click", (event) => {
        const link = event.target.closest(".dp-nav-links a");
        if (!link || event.defaultPrevented || event.button !== 0
          || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const target = link.hash ? view.querySelector(link.hash) : null;
        if (target?.parentElement === view && target.matches(".dp-section[id]")) {
          setProcurementCurrentModule(target);
          scheduleProcurementModuleScrollSync();
        }
        nav.querySelectorAll(".dp-nav-links a").forEach((item) => {
          item.classList.toggle("is-current", item === link);
          if (item === link) item.setAttribute("aria-current", "location");
          else item.removeAttribute("aria-current");
        });
      });
    }

    const actions = nav.querySelector(".dp-nav-actions");
    const source = document.getElementById("dashboard-fullscreen");
    if (actions && source) {
      let proxy = actions.querySelector('[data-pb-proxy-action="dashboard-fullscreen"]');
      if (!proxy) {
        proxy = source.cloneNode(true);
        proxy.id = "pb-dashboard-fullscreen";
        proxy.dataset.pbProxyAction = "dashboard-fullscreen";
        proxy.onclick = () => {
          if (!document.fullscreenElement) {
            savedScrollPosition = { x: window.scrollX, y: window.scrollY };
          }
          source.click();
        };
        actions.prepend(proxy);
      }
      syncProxyButton(proxy, source);
    }

    updateCurrentTab(nav);
    syncProcurementCurrentModule();
    if (pendingRiskPeriodRestore) {
      pendingRiskPeriodRestore = false;
      requestAnimationFrame(() => {
        const section = view.querySelector("#pb-risk");
        const cards = section?.querySelectorAll(".pb-risk-grid > .riskcard");
        scrollProcurementRiskCardIntoView(section, cards?.[lastRiskActiveIndex]);
      });
    }
  }

  function scheduleEnhancement() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(enhanceProcurementTop);
  }

  const observer = new MutationObserver((mutations) => {
    const onlyLocalRiskCardChanges = mutations.every((mutation) => {
      if (mutation.type !== "childList") return false;
      const target = mutation.target;
      if (!(target instanceof Element)) return false;
      const card = target.closest('#pb-risk .riskcard[data-pb-risk-category]');
      if (!card) return false;
      if (target === card.querySelector(':scope > .rhead > .link')) return true;
      const generatedSelector = [
        '.pb-risk-top8-grid',
        '.pb-risk-project-list',
        '.pb-contract-expiry-filters',
        '.pb-contract-expiry-list',
        '.pb-loss-reference-host',
        '.pb-risk-filter-shell',
        '.pb-risk-filter-switch',
        '.pb-delivery-risk-period',
        '.pb-warning-date-period',
        '.pb-delivery-risk-seasons',
        '.riskcard[data-pb-risk-category="4"] .pb-risk-chain-group'
      ].join(',');
      if (target.matches(generatedSelector) || target.closest(generatedSelector)) return true;
      return target === card
        && [...mutation.addedNodes, ...mutation.removedNodes].every((node) =>
          node instanceof Element && node.matches(generatedSelector)
        );
    });
    if (onlyLocalRiskCardChanges) return;
    const enhancementSelector = ".pb-nav, #pb-risk, #pb-suppliers, #pb-selection";
    const touchesEnhancementTarget = mutations.some((mutation) => {
      const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
      if (target?.matches?.(".pb-nav") || target?.closest?.("#pb-risk")) return true;
      return [...mutation.addedNodes, ...mutation.removedNodes].some((node) =>
        node instanceof Element && (
          node.matches(enhancementSelector)
          || node.querySelector?.(enhancementSelector)
        )
      );
    });
    if (!touchesEnhancementTarget) return;
    const onlyPeriodMove = mutations.every((mutation) => {
      const changed = [...mutation.addedNodes, ...mutation.removedNodes];
      return changed.length > 0 && changed.every((node) =>
        node instanceof Element && node.matches('[data-pb-period="risk"]')
      );
    });
    if (!onlyPeriodMove) scheduleEnhancement();
  });
  observer.observe(view, {
    childList: true,
    subtree: true
  });

  document.addEventListener("pb:fee-targets-updated", () => {
    const card = view.querySelector('#pb-risk .riskcard[data-pb-risk-category="2"]');
    if (card && getProcurementRiskFilterSelect(card)?.value === "1") renderProcurementRiskTop8(card, 1);
  });

  view.addEventListener("click", (event) => {
    const mode = event.target.closest('#pb-risk [data-pb-period="risk"] [data-pb-mode]');
    if (mode && mode.getAttribute("aria-pressed") !== "true") pendingRiskPeriodRestore = true;
  }, true);
  view.addEventListener("change", (event) => {
    if (event.target.matches('#pb-risk [data-pb-period="risk"] [data-pb-year], #pb-risk [data-pb-period="risk"] [data-pb-value]')) {
      pendingRiskPeriodRestore = true;
    }
  }, true);
  document.addEventListener("change", (event) => {
    if (!event.target.matches('#dialog.psw-dialog #psw-type')) return;
    const card = view.querySelector('#pb-risk .pb-risk-grid > .riskcard[data-pb-risk-category="6"]');
    const select = getProcurementRiskFilterSelect(card);
    if (!card || !select || select.value === event.target.value) return;
    select.value = event.target.value;
    const group = card.querySelector('.pb-risk-filter-switch');
    if (group) syncProcurementRiskFilterSwitch(group, select);
    ensureProcurementRiskRuleHelp(card, 5);
    renderProcurementRiskTop8(card, 5);
  });

  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && savedScrollPosition) {
      const position = savedScrollPosition;
      savedScrollPosition = null;
      requestAnimationFrame(() => window.scrollTo(position.x, position.y));
    }
    scheduleEnhancement();
  });

  window.addEventListener("hashchange", () => {
    const target = procurementModuleFromHash();
    if (target) setProcurementCurrentModule(target);
    scheduleEnhancement();
    scheduleProcurementModuleScrollSync();
  });
  window.addEventListener("resize", () => {
    scheduleEnhancement();
    scheduleProcurementModuleScrollSync();
  });
  window.addEventListener("scroll", () => {
    scheduleProcurementRiskScrollSync();
    scheduleProcurementModuleScrollSync();
  }, { passive: true });
  view.addEventListener("click", (event) => {
    const allRisk = event.target.closest("#pb-risk .riskcard > .rhead > .link");
    if (!allRisk) return;
    const riskCard = allRisk.closest(".riskcard");
    const category = Number(riskCard?.dataset.pbRiskCategory || 0);
    const dialog = document.getElementById("dialog");
    dialog?.classList.remove(
      "pb-supplier-risk-all-dialog", "pb-supplier-detail-dialog",
      "pb-project-all-dialog", "pb-project-detail-dialog", "pb-delivery-risk-all-dialog"
    );
    const allSupplierRisks = category === 1;
    if (allSupplierRisks) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openProcurementSupplierRiskDialog();
      return;
    }
    if (category === 3) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openProcurementProjectListDialog();
      return;
    }
    if (category === 4) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openProcurementDeliveryRiskDialog(riskCard);
      return;
    }
    if (category === 9) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openProcurementContractExpiryDialog(allRisk);
      return;
    }
    const normalizeDrawer = () => {
      const overlay = document.getElementById("overlay");
      if (!dialog || overlay?.hidden) return;
      dialog.classList.remove(
        "pb-supplier-risk-all-dialog", "pb-supplier-detail-dialog",
        "pb-project-all-dialog", "pb-project-detail-dialog", "pb-delivery-risk-all-dialog"
      );
      dialog.classList.add("drawer", "business-drawer");
    };
    requestAnimationFrame(() => requestAnimationFrame(normalizeDrawer));
    window.setTimeout(normalizeDrawer, 80);
  }, true);
  enhanceProcurementTop();
})();
