/* 角色管理 */
(() => {
    const ae = ce, Ur = Rn, Br = [
        {
            "id": "research",
            "name": "研发中心"
        },
        {
            "id": "purchase",
            "name": "采购部"
        },
        {
            "id": "warehouse",
            "name": "仓储部"
        },
        {
            "id": "risk",
            "name": "风控中心"
        },
        {
            "id": "shipping",
            "name": "发货部"
        },
        {
            "id": "planning",
            "name": "计划部"
        },
        {
            "id": "quality",
            "name": "品质中心"
        },
        {
            "id": "user",
            "name": "用户中心"
        },
        {
            "id": "product",
            "name": "产品中心"
        }
    ], x = b, ie = le, L = E, Ze = tt, Ga = vr, hi = ul, J = K, Z0 = _b, $l = zm;
    const productCenterAccounts = [
        {
            "id": "product-center:梁勋进",
            "name": "梁勋进"
        },
        {
            "id": "product-center:刘萱",
            "name": "刘萱"
        },
        {
            "id": "product-center:姚栋",
            "name": "姚栋"
        },
        {
            "id": "product-center:孟森祥",
            "name": "孟森祥"
        },
        {
            "id": "product-center:侯佳莉",
            "name": "侯佳莉"
        },
        {
            "id": "product-center:潘东跃",
            "name": "潘东跃"
        },
        {
            "id": "product-center:张晓阳",
            "name": "张晓阳"
        },
        {
            "id": "product-center:张泽昆",
            "name": "张泽昆"
        },
        {
            "id": "product-center:李亦姮",
            "name": "李亦姮"
        }
    ];
    function vE(e, t, a) { const r = Array.from(t.children).filter(s => !s.disabled), n = r.map(s => e.querySelector("#" + s.getAttribute("aria-controls"))), i = l(s => { for (const [o, d] of r.entries()) {
        const p = d === s;
        d.setAttribute("aria-selected", String(p)), d.tabIndex = p ? 0 : -1, n[o].hidden = !p;
    } a?.(s); }, "activate"); for (const [s, o] of r.entries())
        o.addEventListener("click", () => i(o)), o.addEventListener("keydown", d => { const p = { ArrowLeft: (s + r.length - 1) % r.length, ArrowRight: (s + 1) % r.length, Home: 0, End: r.length - 1 }[d.key]; if (!Number.isInteger(p))
            return; d.preventDefault(); const c = r[p]; i(c), c.focus(); }); }
    l(vE, "smBindTabs");
    const Lc = [...ae.primaryDepartments, "发货部", "计划部"], jE = Lc.map(e => e + "周报"), CE = ["产品链总周报", ...jE], lre = [["full", "全部"], ["chain", "按用户关联链群"]], jt = l((e, t, a = "chain", r = {}) => ({ id: e, name: t, type: a, ...r }), "rmModule"), Tb = l((e, t, a) => ({ id: e, name: t, children: a }), "rmGroup"), AE = [jt("violation", "产品违规榜"), jt("returns-worse", "退货恶化榜"), jt("returns-gap", "退货偏差榜"), jt("store-risk", "店铺风险榜", "shared")], dre = [jt("launch-delay", "上品延期榜"), jt("pickup-unsold", "已提货未销售"), jt("launch-materials", "上市资料预警"), jt("project-planning", "立项规划预警")], pre = [jt("stale-warning", "呆滞预警榜（实时）"), jt("shortage-warning", "缺货预警榜（实时）")], ME = Tb("ai", "AI 总诊断", [jt("key-work", "重点工作清单", "department"), jt("deviation", "工作偏差预警", "department"), jt("weekly-report", "部门诊断", "report"), jt("tasks", "任务清单", "department")]), cre = Tb("personnel", "人员管理", [jt("rating", "人员评分", "shared"), jt("people-metrics", "关键指标大盘")]), qE = [jt("sales", "销售达成"), jt("new", "新品专项"), jt("projects", "项目进度", "chain", { note: "项目进度按链群授权，部门风险根因分析单独授权", children: [jt("project-risk", "部门风险根因分析", "department-picker", { departmentOptions: l(() => Ur.map(e => [e, e]), "departmentOptions") })] }), jt("lifecycle", "产品全生命周期", "chain", { children: [jt("brand", "品牌下钻", "brand")] }), jt("key-products", "关键产品"), jt("inventory", "库存管控"), Tb("suppliers", "供应链采购", [jt("strategic-suppliers", "核心战略合作供应商", "shared"), jt("sourcing", "产品寻源预警"), jt("category-reserve", "类目准入储备"), jt("core-materials", "核心物料供应商")]), jt("cost", "降本增效", "department-picker", { departmentOptions: l(() => Br.map(({ id: e, name: t }) => [e, t]), "departmentOptions") })], ap = [{ id: "total", name: "总看板", modules: [Tb("risk", "风险预警", [...AE, ...pre, jt("loss", "亏损产品榜")]), ME, ...qE] }, { id: "product", name: "产品中心", department: "产品中心", modules: [Tb("risk", "风险预警", [...dre, ...AE, jt("loss", "亏损产品榜")]), ME, cre, ...qE] }, { id: "procurement", name: "采购部", department: "采购部", modules: [Tb("proc-risk", "风险预警", [Tb("proc-supplier-warning", "供应商预警", [jt("proc-supplier-introduction-delay", "引入延期预警"), jt("proc-supplier-information-missing", "供应商信息缺失预警"), jt("proc-supplier-qualification-validity", "资质有效性预警"), jt("proc-supplier-quality", "劣质供应商预警"), jt("proc-supplier-legal-risk", "行政法律风险预警")]), Tb("proc-cost-warning", "成本管控预警", [jt("proc-cost-over-target", "超目标成本预警"), jt("proc-cost-over-requirement", "超费率标准预警"), jt("proc-mold-amortization-complete", "模具分摊完毕预警"), jt("proc-refurbishment-cost", "翻新费率预警"), jt("proc-material-large-fluctuation", "物料大额波动预警", "shared")]), jt("proc-project-delay", "项目延期预警"), jt("proc-order-delivery", "订单交付预警"), jt("proc-returns-worse", "退货恶化榜"), jt("proc-returns-gap", "退货偏差榜"), jt("proc-sales-scale-miss", "亏损产品预警"), jt("proc-contract-expiry", "合同到期预警")]), Tb("proc-ai", "AI 总诊断", [jt("proc-key-work", "重点工作清单", "department"), jt("proc-deviation", "工作偏差预警", "department"), jt("proc-department-diagnosis", "部门诊断", "report"), jt("proc-tasks", "任务清单", "department")]), Tb("proc-department", "部门管理", [jt("proc-staff-rating", "人员评分", "shared"), Tb("proc-department-metrics", "关键指标大盘", [Tb("proc-supply-chain", "供应链采购", [jt("proc-strategic-suppliers", "核心战略合作供应商", "shared"), jt("proc-sourcing", "产品寻源预警"), jt("proc-category-reserve", "类目准入储备"), jt("proc-core-materials", "核心物料供应商")]), Tb("proc-selection", "自选品管理", [jt("proc-selection-overview", "全景总览"), jt("proc-selection-delay", "产品延期榜单"), jt("proc-selection-new-product", "新立项量产及上市监控"), jt("proc-selection-elimination", "自选品接需量统计")]), jt("proc-quote", "报价任务管理"), jt("proc-contract", "合同管理"), jt("proc-project-management", "项目管理"), jt("proc-task-closure", "任务闭环管理")])]), Tb("proc-cost-control", "成本管控", [jt("proc-cost-efficiency", "降本增效", "department-picker", { departmentOptions: l(() => Br.map(({ id: e, name: t }) => [e, t]), "departmentOptions") }), jt("proc-mold-fee", "模具费"), jt("proc-refurbishment-fee", refurbishmentPricingLabel)]), jt("proc-project-progress", "项目进度", "chain", { note: "项目进度按链群授权，部门风险根因分析单独授权", children: [jt("project-risk", "部门风险根因分析", "department-picker", { departmentOptions: l(() => Ur.map(e => [e, e]), "departmentOptions") })] }), jt("proc-lifecycle", "产品生命周期"), jt("proc-new-product", "新品专项"), jt("proc-key-product", "关键产品")] }, { id: "supply-chain-center", name: "供应链中心", modules: [Tb("scc-planning", "计划管理部", [jt("scc-inventory-turnover", "库存周转率", "shared"), jt("scc-risk-warning", "爆款风险预警", "shared"), jt("scc-stale-products", "呆滞产品", "shared"), jt("scc-refurbished-statistics", "翻新机统计", "shared"), Tb("scc-planning-management", "部门管理", [jt("scc-planning-rating", "人员评分", "shared"), jt("scc-personnel-indicators", "关键指标", "shared")])]), Tb("scc-order-fulfillment", "订单管理部", [jt("scc-purchase-order-statistics", "采购单统计", "shared"), jt("scc-order-refurbished-statistics", "翻新机统计", "shared"), jt("scc-delivery-timeliness", "交付及时率", "shared"), Tb("scc-fulfillment-management", "部门管理", [jt("scc-fulfillment-rating", "人员评分", "shared")])]), Tb("scc-shipping", "发货部", [Tb("scc-shipping-management", "部门管理", [jt("scc-shipping-rating", "人员评分", "shared"), jt("scc-department-indicators", "关键指标", "shared")])])] }];
    function zb(e) { const t = []; function a(r) { for (const n of r)
        n.type && t.push(n), n.children && a(n.children); } return a(e.modules), t; }
    l(zb, "rmDashboardItems");
    function v4(e, t) { const a = Object.values(t.departments[e.id] || {}); return [t.scopes[e.id], ...a].some(r => r === "full" || r === "chain"); }
    l(v4, "rmHasModuleScope");
    function RE(e) { return e.department ? { [e.department]: "chain" } : {}; }
    l(RE, "rmDefaultDepartmentScopes");
    function TE(e) { return e.department ? [e.department + "周报"] : []; }
    l(TE, "rmDefaultReportScope");
    function zE(e) { const t = e.department ? Object.fromEntries(zb(e).filter(a => a.type === "department").map(a => [a.id, RE(e)])) : {}; return { modules: [], scopes: {}, departments: t, reportScope: TE(e) }; }
    l(zE, "rmNewDashboardAccess");
    function ure(e, t) { const a = zE(e), r = t === "director"; if (!r && e.id === "total")
        return a; const n = e.department ? [e.department] : Lc; for (const i of zb(e)) {
        if (i.type === "chain" && (a.scopes[i.id] = r ? "full" : "chain"), i.type === "department" && (a.departments[i.id] = Object.fromEntries(n.map(o => [o, r ? "full" : "chain"]))), r && i.type === "department-picker") {
            const o = i.id === "project-risk" && e.department ? [e.department] : i.departmentOptions().map(([d]) => d);
            a.departments[i.id] = k4(o);
        }
        r && i.type === "shared" && (a.scopes[i.id] = "full"), (i.type === "brand" ? e.id === "product" : i.type === "report" ? r : v4(i, a)) && a.modules.push(i.id);
    } return r && !e.department && (a.reportScope = [...CE]), a; }
    l(ure, "rmExampleDashboardAccess");
    function k4(e) { return Object.fromEntries(e.map(t => [t, "full"])); }
    l(k4, "rmDepartmentGrants");
    const mre = [["research", "产品研发", [["运营提需", ["全部提需", "我的提需", "新建/编辑/删除提需", "查看提需", "重新发起"]], ["项目管理", [["项目总览old", ["项目列表编辑"]], ["我的项目", ["项目详情"]], "上新计划", ["项目总览", ["全部项目", "我的项目", "项目列表", "统计看板", ["项目详情", ["基础信息", "任务管理", "风险管理", "项目文件", "变更记录"]], "新建项目"]], ["我的待办", ["项目任务", "风险待办"]], "上新日历", ["模板管理", ["模版详情", "新建模板"]]]], ["产品档案", [["档案列表", ["创建档案", "创建SPU", "创建SKU", "编辑详情", ["SPU详情", ["变更记录"]], "产品明细-新增/编辑按钮"]]]], "价格管理", ["产品管理", [["产品中心", ["详情", "自选开发", "清仓", "自研开发", "新品", "产品在售", "产品质改", "产品迭代", "产品清仓", "预下市", "产品滞销"]], ["指导价管理", ["指导价变更申请", "价格管理详情"]], ["指标管理", ["ROI管理-变更记录详情页面", "成本-变更成本", "调整ROI", "变更记录", "调整销售状态", "ROI管理-变更记录按钮", "按钮-变更记录", "Tab-成本价格管理", "Tab-ROI管理", "供应商最低起订量管理权限", "供应商最低起订量变更详情"]]]]]], ["supply-chain", "供应链", ["工作台", "供应商", "寻源"]], ["procurement", "采购管理", [["运营提需", ["新建提需单", "删除提需单", "更新提需单"]], ["采购列表", ["新建采购单", "导出采购单"]], "生产/排产管理", ["库存管理", ["库存大屏", ["产品库存", ["库存列表产品详情"]], "京东自营仓", ["供应商库存", ["库存调差按钮"]], "出入库管理", ["库存预警配置", ["新建预警规则", "新建备货预警规则"]], ["品牌已付/未付导入", ["删除按钮"]]]], ["运营交付", ["交付详情"]], ["采购管理", [["翻新请购", ["创建请购单", "详情", "翻新请购撤单"]], ["翻新采购", ["创建采购单", "详情", "翻新采购撤单"]], ["翻新进度看板", ["变更记录"]], ["采购量管理", ["详情", "供应商最低起订量管理权限"]], ["备货建议", ["详情"]], ["新机请购", ["新建请购单", "创建请购单OA编辑权限", "交付详情", "请购单详情", "请购撤单申请"]], "采购-视频号操作权限", ["新机采购", ["新建采购单", "采购关单", "采购单详情", "请购单详情", "采购撤单申请"]], "及时交付率", ["排产计划", ["新建生产计划", "编辑产能", "产能详情"]], "采购操作-抖音平台", "采购操作一类电商", "采购操作快手操作权限", "采购-经销渠道虚拟仓", "请购汇总表", "采购汇总表", "排产汇总表", "工厂备货"]], ["质检管理", ["工厂产成品", "报检审核", ["产品质检", ["新建质检单", "质检单详情"]]]], ["采购交付", ["交付详情"]], ["销售规划", ["销售规划", "销售规划达成看板", "销售规划-抖音权限", "销售规划-快手权限", "销售规划-视频号权限", "销售规划-一类电商权限", "销售规划-经销渠道虚拟仓权限"]]]], ["suppliers", "供应商管理", [["供应商资源池", [["全部", ["新增供应商", "供应商详情"]], ["已储备", ["新增供应商", "供应商详情"]], ["已准入", ["新增供应商", "供应商详情"]], ["合作中", ["新增供应商", "供应商详情"]], ["已淘汰", ["新增供应商", "供应商详情"]], "新建供应商按钮", "编辑供应商信息按钮", "供应商审核按钮", "Tab-基础信息", "Tab-产品信息", "Tab-评分", "Tab-联系人信息", "供应商详情-产品信息-加入选品库按钮", "供应商详情-产品信息-新增产品"]], ["商家管理", ["供应商资料管理", "分配负责人", "导出供应商详情"]], ["拜访来访", ["新增计划", "修改", "删除"]], ["引入全流程管理", ["引入全流程管理详情", "供应商详情", "PK记录", "PK结果"]], ["商家对比", ["驳回", "通过"]], "商家引入", ["产品报价", ["填写报价", "修改报价", "驳回", "导出报价表"]], ["报价模板", ["发送供应商", "发送报价"]], "引入评估", ["合同列表", ["合同详情", "修改", "删除"]], "绩效评估", ["选品中心", [["选品列表", ["新增产品", "是否公开", "列表", "提交", "删除", "修改"]], "选品详情", "意向统计", "新增产品", ["选品审核", ["审核", "新增产品"]], ["选品池", ["新增产品"]], "领样管理", "意向与确品", "样品管理"]]]], ["service", "客服管理", [["售后导入", ["售后导入详情"]], "问题分析", "问题分类", "进线率统计", ["质量跟踪", ["质量跟进详情"]]]], ["operations", "运营管理", [["实时库存", ["我的关注", "消息中心", "货品详情"]], "发货数据", ["协同跟进", [["跟进列表", ["协同详情", "主协同任务查询", "协同任务新增", "协同任务修改", "删除主协同任务", "主协同任务导出"]], ["协同报告", ["协同任务报表查询", "协同任务报表导出"]]]]]], ["supplier-portal", "供应商端", [["供应商信息", ["新增供应商", "供应商详情", "编辑供应商信息按钮", "Tab-基础信息", "Tab-联系人信息"]], ["报价管理", ["报价列表"]], ["产品管理", ["新增产品", ["产品列表", ["同意", "驳回", "列表", "提交", "删除", "修改", "填写报价", "新增产品", "加入选品库按钮"]], "产品详情"]], ["生产管理", [["翻新采购", ["详情", "请购详情"]], ["新机采购", ["采购详情"]], ["排产计划", ["新建排产计划", "生产排产计划详情", "编辑生产排产计划"]], "库存管理", ["库内产品", ["新建/编辑报检单", "报检单/特采品详情"]], "备货登记"]], ["报检管理", [["报检单管理", ["新建报检单", "报检单详情"]]]]]], ["system", "系统管理", [["用户管理", ["用户查询", "分配角色", "用户新增", "用户修改", "用户删除", "用户导出", "用户导入", "重置密码"]], ["角色管理", ["角色查询", "分配用户", "角色新增", "角色修改", "角色删除", "角色导出"]], "白名单", ["字典管理", ["字典查询", "字典新增", "字典修改", "字典删除", "字典导出", "字典详情"]], ["菜单管理", ["菜单查询", "菜单新增", "菜单修改", "菜单删除"]], ["用户操作日志", ["登录日志列表查询"]], "登录日志", ["定时任务", ["新增", "编辑", "删除", "执行一次", "任务详细/调度日志", "定时任务日志"]], "人员配置", "产品分类"]]];
    function $4(e, t) { return e.map(([a, r]) => `<option value="${h(a)}"${t === a ? " selected" : ""}>${h(r)}</option>`).join(""); }
    l($4, "rmOptions");
    function Ic(e, t = "", a = !1) { return `<label><input type="checkbox" ${t}${a ? " checked" : ""}> ${h(e)}</label>`; }
    l(Ic, "rmCheckbox");
    function PE(e, t) { return `<button type="button" class="metric-help" aria-label="查看${h(e)}说明" data-rm-help-base="${h(t)}" data-metric-rule="${h(t)}"></button>`; }
    l(PE, "rmPermissionHelp");
    function EE(e, t, a, r) { const n = Ic(t, `data-rm-menu="${h(e)}"`, r.has(e)); if (!a.length)
        return `<div class="rm-tree-leaf">${n}</div>`; const i = a.map(s => { const [o, d] = Array.isArray(s) ? s : [s, []]; return EE(e + "/" + o, o, d, r); }).join(""); return `<details data-rm-tree-node data-rm-menu-group><summary>${n}</summary><div class="rm-tree-children">${i}</div></details>`; }
    l(EE, "rmOriginalMenuMarkup");
    function gre(e) {
        const t = new Set(e.menus || []), a = mre.map(([n, i, s]) => EE(n, i, s, t)).join(""), r = ap.find(n => e.dashboards[n.id].modules.length) || ap[0];
        return `<section class="rm-permission-field" aria-labelledby="rm-permission-title" data-rm-permission-tree>
  <h4 id="rm-permission-title" class="rm-permission-title">权限配置</h4>
  <header class="rm-permission-header">
   <div class="rm-permission-tabs" role="tablist" aria-label="权限配置" data-rm-tabs>
    <button type="button" role="tab" id="rm-menu-tab" aria-controls="rm-menu-panel" aria-selected="true" tabindex="0">菜单权限</button>
    <button type="button" role="tab" id="rm-dashboard-tab" aria-controls="rm-dashboard-panel" aria-selected="false" tabindex="-1">产品链看板</button>
   </div>
   <div class="rm-tree-toolbar">
    <span class="rm-menu-tree-controls">
     ${Ic("父子联动", "data-rm-link", e.menuLink !== !1)}
     ${Ic("展开/折叠全部", "data-rm-expand-all")}
    </span>
    <span class="rm-board-tree-controls">${Ic("展开/折叠全部", "data-rm-expand-board", !0)}</span>
    ${Ic("全选/清除全选", "data-rm-all")}
   </div>
  </header>
  <div class="rm-permission-panel" id="rm-menu-panel" role="tabpanel" aria-labelledby="rm-menu-tab">
   <div class="rm-menu-tree">${a}</div>
  </div>
  <div class="rm-permission-panel" id="rm-dashboard-panel" role="tabpanel" aria-labelledby="rm-dashboard-tab" hidden>
   <div class="rm-board-tabs" role="tablist" aria-label="产品链看板" data-rm-tabs>
    ${ap.map(({ id: n, name: i }) => `<button type="button" role="tab" id="rm-board-tab-${n}" aria-controls="rm-board-${n}" aria-label="${i}" aria-describedby="rm-board-state-${n}" aria-selected="${n === r.id}" tabindex="${n === r.id ? 0 : -1}">
     ${i}<span id="rm-board-state-${n}" class="rm-board-state"></span>
    </button>`).join("")}
   </div>
   ${ap.map(n => fre(n, e.dashboards[n.id], n === r)).join("")}
  </div>
 </section>`;
    }
    l(gre, "rmRoleTreeMarkup");
    function fre(e, t, a) {
        const r = OAIRmRows(e, e.modules, t);
        return `<div class="rm-board-panel" id="rm-board-${e.id}" role="tabpanel" aria-labelledby="rm-board-tab-${e.id}" data-rm-board="${e.id}"${a ? "" : " hidden"}>
  <table class="rm-board-table" aria-label="${e.name}权限树">
   <thead><tr><th scope="col">权限项</th><th scope="col">数据范围
    ${PE("数据范围", "数据范围决定用户在可见模块中能查看哪些数据。按部门配置时，只能查看已选部门的数据。选择「按用户关联链群」时，只能查看该用户在「链群配置」中关联的链群数据。")}
   </th></tr></thead><tbody>${r.join("")}</tbody>
  </table>
 </div>`;
    }
    l(fre, "rmBoardTreeMarkup");
    function OAIRmRows(e, t, a, r = []) { return t.flatMap(n => [DE(e, n, a, r), ...(n.children ? OAIRmRows(e, n.children, a, [...r, n.id]) : [])]); }
    function OAIRmDescendantIds(e, t) { return (t.children || []).flatMap(a => [`rm-${e.id}-row-${a.id}`, ...OAIRmDescendantIds(e, a)]); }
    function DE(e, t, a, r = []) {
        const n = e.id !== "supply-chain-center" && t.note ? PE(t.name, t.note + "。") : "", i = t.children ? `<button type="button" class="rm-board-fold" data-rm-board-fold="${t.id}" aria-label="${h(t.name)}" aria-expanded="true" aria-controls="${OAIRmDescendantIds(e, t).join(" ")}"></button>` : "", s = t.type === "brand" ? "显示下钻" : t.type ? t.name + "可见" : "全选" + t.name + "模块", o = t.type ? `data-rm-module-toggle="${t.id}"` : "data-rm-group-toggle", d = r.length ? ` data-rm-parent="${r[r.length - 1]}" data-rm-ancestors="${r.join(" ")}"` : "";
        return `<tr id="rm-${e.id}-row-${t.id}" data-rm-module="${t.id}" data-rm-level="${r.length}"${d}>
  <th scope="row"><div class="rm-permission-name">${i}<label><input type="checkbox" ${o} aria-label="${h(s)}"><span>${h(t.name)}</span></label>${n}</div></th>
  <td>${hre(e, t, a)}</td>
 </tr>`;
    }
    l(DE, "rmPermissionRow");
    function hre(e, t, a) { const r = e.name + " · " + t.name; if (t.type === "report") {
        const i = (e.department ? jE : CE).map(s => [s, s === "产品链总周报" ? s : s.replace(/周报$/, "")]);
        return S4(e.id + "-reports", r, i, a.reportScope, "data-rm-report-scope");
    } if (t.type === "department")
        return bre(e, t, a, r); if (t.type === "department-picker") {
        const n = t.departmentOptions(), i = a.departments[t.id], s = a.scopes[t.id] === "full" ? n.map(([d]) => d) : [], o = i ? Object.keys(i) : s;
        return S4(e.id + "-" + t.id, r, n, o, "data-rm-department-grants");
    } return !t.type || t.type === "shared" || t.type === "brand" ? "" : IE(r, `data-rm-scope="${h(t.id)}"`, a.scopes[t.id] || "chain"); }
    l(hre, "rmPermissionSetting");
    function S4(e, t, a, r, n = "") {
        const i = "rm-departments-" + e;
        return `<div class="pf-multi rm-department-picker" data-rm-picker ${n}>
  <button type="button" class="rm-department-trigger" popovertarget="${i}" aria-label="${h(t)}部门" aria-describedby="${i}-value" data-rm-picker-trigger>
   <span class="rm-scope-label">部门</span><span class="pf-multi-value" id="${i}-value" data-rm-picker-value></span><i class="ui-dropdown-icon" aria-hidden="true"></i>
  </button>
  <div class="pf-multi-menu rm-department-options" id="${i}" popover="auto" role="group" aria-label="${h(t)}部门选项">
   <label class="pf-multi-option">${LE("全部", "data-rm-picker-all")}</label>
   ${a.map(([s, o]) => `<label class="pf-multi-option">${LE(o, `value="${h(s)}" data-rm-picker-option`, r.includes(s))}</label>`).join("")}
  </div>
 </div>`;
    }
    l(S4, "rmDepartmentPicker");
    function LE(e, t, a = !1) { return `<input type="checkbox" ${t}${a ? " checked" : ""}><span>${h(e)}</span>`; }
    l(LE, "rmPickerCheckbox");
    function bre(e, t, a, r) {
        const n = a.departments[t.id] || {}, i = S4(e.id + "-" + t.id, r, Lc.map(o => [o, o]), Object.keys(n));
        return `<div class="rm-dept-fields" data-rm-dept-editor="${t.id}">${i}
  ${IE(r, "data-rm-dept-chain", "chain", '<option value="" hidden data-rm-scope-placeholder>请先选择部门</option>')}
 </div>`;
    }
    l(bre, "rmDepartmentSetting");
    function IE(e, t, a, r = "") { return `<label class="rm-scope-select"><span class="rm-scope-label">链群</span><select ${t} aria-label="${h(e)}链群">${r}${$4(lre, a)}</select></label>`; }
    l(IE, "rmChainSelect");
    function Pb(e) { return [...e.querySelectorAll("[data-rm-picker-option]:checked")].map(t => t.value); }
    l(Pb, "rmSelectedDepartments");
    function xre(e) { const t = [...e.querySelectorAll("[data-rm-picker-option]")], a = t.filter(i => i.checked), r = e.querySelector("[data-rm-picker-all]"); r.checked = a.length === t.length, r.indeterminate = !r.checked && a.length > 0; const n = e.querySelector("[data-rm-picker-value]"); n.textContent = r.checked ? "全部" : a.map(i => i.nextElementSibling.textContent).join("、") || "请选择部门", n.title = n.textContent; }
    l(xre, "rmSyncDepartmentPicker");
    function yre(e) { const t = e.querySelector(".rm-dialog-body"), a = l(() => e.querySelector(".rm-department-options:popover-open"), "openPopup"), r = l(() => { const i = a(); if (!i)
        return; const s = i.previousElementSibling.getBoundingClientRect(), o = t.getBoundingClientRect(); if (s.bottom < o.top || s.top > o.bottom) {
        i.hidePopover();
        return;
    } const d = Math.min(Math.max(154, s.width), innerWidth - 20); i.style.width = d + "px"; const p = o.bottom - s.bottom - 8, c = s.top - o.top - 8, m = p >= i.scrollHeight + 2 || p >= c; i.style.maxHeight = Math.min(330, Math.max(10, m ? p : c)) + "px", i.style.left = Math.max(10, Math.min(s.left, innerWidth - d - 10)) + "px", i.style.top = (m ? s.bottom + 4 : s.top - i.offsetHeight - 4) + "px"; }, "position"); for (const i of e.querySelectorAll("[data-rm-picker-trigger]"))
        i.addEventListener("click", s => { s.preventDefault(); const o = i.nextElementSibling; if (o.matches(":popover-open")) {
            o.hidePopover();
            return;
        } o.showPopover({ source: i }), r(); }); t.addEventListener("scroll", r); const n = new ResizeObserver(r); n.observe(t), e.closest("dialog").addEventListener("close", () => n.disconnect(), { once: !0 }), e.addEventListener("keydown", i => { if (i.key !== "Escape")
        return; const s = a(); s && (i.preventDefault(), i.stopPropagation(), s.hidePopover(), s.previousElementSibling.focus({ preventScroll: !0 })); }, !0); }
    l(yre, "rmBindDepartmentPopups");
    function j4(e, t) { const a = new Set(t.modules), r = a.has("lifecycle"); for (const s of e.querySelectorAll("[data-rm-module-toggle]")) {
        const o = s.dataset.rmModuleToggle;
        s.checked = a.has(o), s.disabled = o === "brand" && !r;
        const d = s.closest("th").nextElementSibling;
        for (const p of d.querySelectorAll("select,input,[data-rm-picker-trigger]"))
            p.disabled = !s.checked;
        s.checked || d.querySelector(":popover-open")?.hidePopover();
    } for (const s of e.querySelectorAll("[data-rm-group-toggle]"))
        NE(s, OE(e, s)); const n = e.parentElement.querySelector(`#rm-board-state-${e.dataset.rmBoard}`), i = t.modules.some(s => s !== "brand" || r); n.textContent = i ? "已授权" : "未授权", n.classList.toggle("is-granted", i); for (const s of e.querySelectorAll("[data-rm-picker]"))
        xre(s); for (const s of e.querySelectorAll("[data-rm-dept-editor]")) {
        const o = t.departments[s.dataset.rmDeptEditor] || {}, d = Pb(s), p = s.querySelector("[data-rm-dept-chain]"), c = new Set(d.map(u => o[u] || "chain")), m = p.querySelector("[data-rm-scope-placeholder]");
        m && (m.textContent = d.length ? "范围不一致" : "请先选择部门"), p.disabled = !a.has(s.dataset.rmDeptEditor) || !d.length, p.value = c.size === 1 ? [...c][0] : "";
    } }
    l(j4, "rmSyncBoardTree");
    function OE(e, t) { const a = t.closest("tr").dataset.rmModule; return e.querySelectorAll(`[data-rm-ancestors~="${a}"] [data-rm-module-toggle]`); }
    l(OE, "rmGroupModuleChecks");
    function C4(e, t, a, r) { var o; const n = ap.find(d => d.id === e.dataset.rmBoard), i = zb(n), s = new Set(t.modules); for (const d of a) {
        const p = d.dataset.rmModuleToggle;
        if (!r) {
            s.delete(p);
            continue;
        }
        s.add(p);
        const c = i.find(m => m.id === p);
        c.type === "chain" && ((o = t.scopes)[p] ?? (o[p] = "chain")), c.type === "shared" && (t.scopes[p] = "full");
    } t.modules = [...s]; }
    l(C4, "rmSetModuleChecks");
    function NE(e, t) { const a = Array.from(t).filter(r => r.checked).length; e.checked = a === t.length, e.indeterminate = a > 0 && !e.checked; }
    l(NE, "rmSyncCheckboxGroup");
    function wre(e, t, a) { var n, i; a.matches("[data-rm-module-toggle]") && C4(e, t, [a], a.checked), a.matches("[data-rm-group-toggle]") && C4(e, t, OE(e, a), a.checked), a.matches("[data-rm-scope]") && (t.scopes[a.dataset.rmScope] = a.value); const r = a.closest("[data-rm-picker]"); if (r) {
        if (a.matches("[data-rm-picker-all]"))
            for (const o of r.querySelectorAll("[data-rm-picker-option]"))
                o.checked = a.checked;
        const s = r.closest("[data-rm-module]").dataset.rmModule;
        if (r.hasAttribute("data-rm-report-scope")) t.reportScope = Pb(r);
        if (r.closest("[data-rm-dept-editor]")) {
            const o = t.departments[s] || {};
            t.departments[s] = Object.fromEntries(Pb(r).map(d => [d, o[d] || "chain"]));
        }
        r.hasAttribute("data-rm-department-grants") && (t.departments[s] = k4(Pb(r)), delete t.scopes[s]);
    } if (a.matches("[data-rm-dept-chain]")) {
        const s = a.closest("[data-rm-dept-editor]"), o = (n = t.departments)[i = s.dataset.rmDeptEditor] ?? (n[i] = {});
        for (const d of Pb(s))
            o[d] = a.value;
    } j4(e, t); }
    l(wre, "rmChangeBoardPermission");
    function FE(e, t) { for (const a of Array.from(e.querySelectorAll("[data-rm-menu-group]")).reverse()) {
        const [r, ...n] = a.querySelectorAll("[data-rm-menu]"), i = n.filter(s => s.checked).length;
        t && (r.checked = i === n.length), r.indeterminate = t && i > 0 && i < n.length;
    } }
    l(FE, "rmSyncMenuChecks");
    function UE(e, t) { e.setAttribute("aria-expanded", String(t)); const a = e.closest("[data-rm-board]"); for (const r of a.querySelectorAll("tr[data-rm-ancestors]")) {
        const n = r.dataset.rmAncestors.split(" ");
        if (!n.includes(e.dataset.rmBoardFold))
            continue;
        const i = n.some(s => a.querySelector(`[data-rm-board-fold="${s}"]`)?.getAttribute("aria-expanded") === "false");
        i && r.querySelector(":popover-open")?.hidePopover(), r.hidden = i;
    } }
    l(UE, "rmSetBoardGroupExpanded");
    function vre(e, t) { const a = e.querySelector("[data-rm-permission-tree]"), r = a.querySelector("[data-rm-link]"), n = Array.from(a.querySelectorAll("[data-rm-board]")), i = a.querySelector("[data-rm-expand-board]"), s = a.querySelector("[data-rm-all]"), o = l(() => n.find(f => !f.hidden), "activeBoard"), d = l(() => !a.querySelector("#rm-menu-panel").hidden, "menuActive"), p = l(() => d() ? a.querySelectorAll("[data-rm-menu]") : o().querySelectorAll("[data-rm-module-toggle]"), "activeChecks"), c = l(() => NE(s, p()), "syncBulk"), m = l(() => [...o().querySelectorAll("[data-rm-board-fold]")], "activeGroups"), u = l(() => { const f = m(), b = f.filter(y => y.getAttribute("aria-expanded") === "true").length; i.checked = b === f.length, i.indeterminate = b > 0 && !i.checked; }, "syncBoardExpand"); yre(e); for (const f of a.querySelectorAll("[data-rm-tabs]"))
        vE(a, f, () => { u(), c(); }); const g = l(() => n.forEach(f => j4(f, t.dashboards[f.dataset.rmBoard])), "syncBoards"); a.addEventListener("click", f => { const b = f.target.closest("[data-rm-board-fold]"); b && (UE(b, b.getAttribute("aria-expanded") === "false"), u()); }), a.addEventListener("change", ({ target: f }) => { if (f.matches("[data-rm-expand-all]")) {
        for (const y of a.querySelectorAll("[data-rm-tree-node]"))
            y.open = f.checked;
        return;
    } if (f === i) {
        for (const y of m())
            UE(y, f.checked);
        u();
        return;
    } if (f === s)
        if (d())
            for (const y of p())
                y.checked = f.checked;
        else {
            const y = o(), w = t.dashboards[y.dataset.rmBoard];
            C4(y, w, p(), f.checked), j4(y, w);
        } if (r.checked && f.matches("[data-rm-menu-group] > summary input")) {
        const [, ...y] = f.closest("[data-rm-menu-group]").querySelectorAll("[data-rm-menu]");
        for (const w of y)
            w.checked = f.checked;
    } const b = f.closest("[data-rm-board]"); b && wre(b, t.dashboards[b.dataset.rmBoard], f), t.menuLink = r.checked, FE(a, r.checked), t.menus = Array.from(a.querySelectorAll("[data-rm-menu]:checked"), y => y.dataset.rmMenu), c(); }), g(), FE(a, r.checked), c(); }
    l(vre, "rmBindRoleTree");
    const A4 = "pc-system-roles-v1", HE = [["enabled", "正常"], ["disabled", "停用"]], kre = [["all", "全部数据权限"], ["custom", "自定数据权限"], ["department", "本部门数据权限"], ["department-tree", "本部门及以下数据权限"], ["self", "仅本人数据权限"]];
    function Eb() { return productCenterAccounts; }
    l(Eb, "rmSystemAccounts");
    function BE(e, t) { return (e.users || []).some(a => a === t.id || a === t.name); }
    l(BE, "rmRoleHasAccount");
    function VE() { return { name: "", code: "", order: 0, status: "enabled", remark: "", menus: [], menuLink: !0, dataScope: "all", dataDepartments: [], users: [], dashboards: Object.fromEntries(ap.map(e => [e.id, zE(e)])) }; }
    l(VE, "rmNewRole");
    function $re() { return [["director", "总监"], ["chain-owner", "链主"]].map(([e, t], a) => ({ ...VE(), id: a + 1, code: e, name: t, order: a + 1, created: R + " 09:00:00", dashboards: Object.fromEntries(ap.map(r => [r.id, ure(r, e)])) })); }
    l($re, "rmExampleRoles");
    function Hw() { let e = null, t; try {
        e = localStorage.getItem(A4), t = JSON.parse(e);
    }
    catch { } const a = Array.isArray(t) ? t : $re(); for (const r of a) {
        const n = r.dashboards?.product?.scopes;
        n?.rating === "personnel" && (n.rating = "full");
        r.dashboards || (r.dashboards = {});
        for (const i of ap) {
            r.dashboards[i.id] || (r.dashboards[i.id] = (i.id === "procurement" && ["director", "chain-owner"].includes(r.code) || i.id === "supply-chain-center" && r.code === "director") ? ure(i, r.code) : zE(i));
            const s = r.dashboards[i.id];
            if (i.id === "procurement" && s) {
                s.departments || (s.departments = {});
                const removedSelectionView = "proc-selection-analysis";
                if (Array.isArray(s.modules)) s.modules = s.modules.filter(id => id !== removedSelectionView);
                if (s.scopes) delete s.scopes[removedSelectionView];
                delete s.departments[removedSelectionView];
                const legacyReturnPermission = "proc-new-product-high-return";
                const returnPermissions = ["proc-returns-worse", "proc-returns-gap"];
                if (Array.isArray(s.modules) && s.modules.includes(legacyReturnPermission)) {
                    s.modules = [...new Set(s.modules.flatMap(id => id === legacyReturnPermission ? returnPermissions : [id]))];
                }
                if (Object.hasOwn(s.scopes || {}, legacyReturnPermission)) {
                    for (const id of returnPermissions) s.scopes[id] ??= s.scopes[legacyReturnPermission];
                    delete s.scopes[legacyReturnPermission];
                }
                if (s.departments[legacyReturnPermission]) {
                    for (const id of returnPermissions) s.departments[id] ??= { ...s.departments[legacyReturnPermission] };
                    delete s.departments[legacyReturnPermission];
                }
                for (const o of ["proc-key-work", "proc-deviation", "proc-tasks"]) {
                    const d = s.scopes?.[o];
                    if (s.modules?.includes(o) || d === "full" || d === "chain")
                        s.departments[o] || (s.departments[o] = { "采购部": d === "full" ? "full" : "chain" });
                    s.scopes && delete s.scopes[o];
                }
                const diagnosis = "proc-department-diagnosis";
                if (s.modules?.includes(diagnosis) && (!Array.isArray(s.reportScope) || Object.hasOwn(s.scopes || {}, diagnosis))) {
                    s.reportScope = [...new Set([...(Array.isArray(s.reportScope) ? s.reportScope : []), "采购部周报"])];
                }
                s.scopes && delete s.scopes[diagnosis];
                if (r.code === "director" && !Object.hasOwn(s.departments, "project-risk")) {
                    s.departments["project-risk"] = { "采购部": "full" };
                    Array.isArray(s.modules) || (s.modules = []);
                    s.modules.includes("project-risk") || s.modules.push("project-risk");
                }
                const c = s.modules?.includes("proc-product-cost-reduction") || s.scopes?.["proc-product-cost-reduction"] === "full";
                if (c) {
                    Array.isArray(s.modules) || (s.modules = []);
                    s.modules = s.modules.filter(m => m !== "proc-product-cost-reduction");
                    s.scopes && delete s.scopes["proc-product-cost-reduction"];
                    s.departments || (s.departments = {});
                    s.departments["proc-cost-efficiency"] || (s.departments["proc-cost-efficiency"] = { "采购部": "full" });
                    s.modules.includes("proc-cost-efficiency") || s.modules.push("proc-cost-efficiency");
                }
            }
            if (i.id === "supply-chain-center" && s) {
                Array.isArray(s.modules) || (s.modules = []);
                s.scopes || (s.scopes = {});
                const g = { "scc-planning": ["scc-inventory-turnover", "scc-risk-warning", "scc-stale-products", "scc-refurbished-statistics", "scc-personnel-indicators", "scc-planning-rating"], "scc-order-fulfillment": ["scc-purchase-order-statistics", "scc-order-refurbished-statistics", "scc-delivery-timeliness", "scc-fulfillment-rating"], "scc-shipping": ["scc-department-indicators", "scc-shipping-rating"] };
                for (const [o, d] of Object.entries(g)) {
                    const h = s.modules.includes(o) || s.scopes[o] === "full";
                    s.modules = s.modules.filter(c => c !== o);
                    delete s.scopes[o];
                    if (h)
                        for (const c of d)
                            s.modules.includes(c) || s.modules.push(c), s.scopes[c] = "full";
                }
            }
            s && (Cre(i, s), Array.isArray(s.modules) || jre(i, s), Array.isArray(s.reportScope) || (s.reportScope = s.reports?.length ? s.reports : TE(i), delete s.reports), Sre(i, s));
        }
    } return { raw: e, roles: a }; }
    l(Hw, "rmReadRoles");
    function Sre(e, t) { const a = new Set(t.modules); for (const r of zb(e)) {
        if ((r.type === "chain" || r.type === "shared") && !v4(r, t) && (delete t.scopes[r.id], a.delete(r.id)), r.type !== "department")
            continue;
        const n = t.departments[r.id];
        if (!n && e.department) {
            t.departments[r.id] = RE(e), a.delete(r.id);
            continue;
        }
        if (e.department && n?.[e.department] === "none" && a.delete(r.id), n)
            for (const [i, s] of Object.entries(n))
                s !== "full" && s !== "chain" && delete n[i];
    } t.modules = [...a]; }
    l(Sre, "rmNormalizeChainScopes");
    function jre(e, t) { t.modules = t.enabled ? zb(e).filter(a => a.type === "brand" ? t.brand : a.type === "report" ? e.department ? t.reports?.includes(e.department + "周报") : t.reports?.length : v4(a, t)).map(a => a.id) : [], delete t.enabled, delete t.brand; }
    l(jre, "rmMigrateModuleAccess");
    function Cre(e, t) { var i, s, o; const a = t?.departments?.projects; if (!a)
        return; const n = (e.department ? [e.department] : Lc).map(d => a[d]); n.every(d => d === "full") ? (i = t.scopes).projects ?? (i.projects = "full") : n.every(d => d === "full" || d === "chain") && ((s = t.scopes).projects ?? (s.projects = "chain")), (o = t.departments)["project-risk"] ?? (o["project-risk"] = k4(Ur.filter(d => a[d] === "full"))), delete t.departments.projects; }
    l(Cre, "rmMigrateProjectAccess");
    function M4(e, t) { if (localStorage.getItem(A4) !== e.raw)
        throw Error("角色已在其他页面更新，请关闭弹窗后重试"); localStorage.setItem(A4, JSON.stringify(t)); }
    l(M4, "rmWriteRoles");
    function Bw(e, t) { if (e.roles.some(a => a.id !== t.id && a.code.toLowerCase() === t.code.toLowerCase()))
        throw Error("权限字符已存在"); if (t.id == null) {
        const a = Math.max(0, ...e.roles.map(n => n.id)) + 1, r = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" });
        M4(e, [...e.roles, { ...t, id: a, created: r }]);
        return;
    } M4(e, e.roles.map(a => a.id === t.id ? t : a)); }
    l(Bw, "rmSaveRole");
    const Are = "#system-roles", GE = "system-roles", KE = ["角色编号", "角色名称", "权限字符", "显示顺序", "状态", "创建时间"];
    let rp = 1, so = {};
    const WE = $l({ route: Are, id: "system-role-page", title: "角色管理", onShow: Db, markup: `<header class="lt-page-head"><h2 class="sm-page-title">角色管理</h2></header>
  <section class="lt-panel">
   <div class="rm-search-view"><form id="rm-filter">
    <label class="rm-search-item"><span>角色名称</span><input name="name" type="text" placeholder="请输入"></label>
    <label class="rm-search-item"><span>权限字符</span><input name="code" type="text" placeholder="请输入"></label>
    <label class="rm-search-item"><span>状态</span><select name="status">${$4([["", "请选择"], ...HE], "")}</select></label>
    <div class="rm-search-item rm-search-dates">
     <span>创建时间</span><input name="start" type="date" aria-label="创建开始日期"><span aria-hidden="true">~</span><input name="end" type="date" aria-label="创建结束日期">
    </div>
    <button type="reset" class="rm-button rm-button-reset">重置</button>
   </form></div>
   <div class="rm-table-content"><div class="rm-list-actions"><button type="button" class="rm-button" data-rm-new><span aria-hidden="true">＋</span> 新增</button>
    ${hi("export", "导出", "data-rm-export")}</div>
    <div class="tablewrap" id="rm-list"></div><div id="rm-pager"></div>
   </div>
  </section>` });
    function JE(e) { const t = l((a, r) => !r || a.toLowerCase().includes(r.toLowerCase()), "contains"); return e.filter(a => t(a.name, so.name) && t(a.code, so.code) && (!so.status || a.status === so.status) && (!so.start || a.created.slice(0, 10) >= so.start) && (!so.end || a.created.slice(0, 10) <= so.end)).sort((a, r) => a.order - r.order || a.id - r.id); }
    l(JE, "rmVisibleRoles");
    function QE(e) { return [e.id, e.name, e.code, e.order, e.status === "enabled" ? "正常" : "停用", e.created]; }
    l(QE, "rmListValues");
    function Mre(e) {
        return `<div class="rm-row-actions"><button type="button" class="link" data-rm-edit="${e.id}">修改</button>
  <button type="button" class="link" data-rm-delete="${e.id}">删除</button>
  <button type="button" class="link" popovertarget="rm-more-${e.id}">更多<span aria-hidden="true">»</span></button>
  <div class="rm-more-menu" id="rm-more-${e.id}" popover>
   <button type="button" class="link" data-rm-data="${e.id}">数据权限</button>
   <button type="button" class="link" data-rm-users="${e.id}">分配用户</button>
  </div></div>`;
    }
    l(Mre, "rmRowActions");
    function qre(e) { const t = QE(e).map(h); return t[4] = `<button type="button" class="rm-status-switch" role="switch" aria-label="${h(e.name)}状态" aria-checked="${e.status === "enabled"}" data-rm-status="${e.id}"></button>`, t[5] = `<time data-date-raw>${t[5]}</time>`, [...t, Mre(e)]; }
    l(qre, "rmRoleCells");
    function Db() { const e = JE(Hw().roles), t = L(GE, 10); rp = Math.max(1, Math.min(rp, Math.ceil(e.length / t))); const a = e.slice((rp - 1) * t, rp * t); x("#rm-list").innerHTML = ie([...KE, "操作"], a.map(qre), "rm-role-table"); const r = x("#rm-pager"); r.innerHTML = Ze(e.length, rp, t), Ga(r, n => { rp = n, Db(); }, GE); }
    l(Db, "rmRenderRoles");
    function kg(e, t, a, { submitLabel: r = "提交", editor: n = !1, onSaved: i = Db, successMessage: s = r === "删除" ? "已删除本地角色" : "已保存本地角色" } = {}) {
        const o = document.createElement("dialog");
        o.className = n ? "rm-role-dialog rm-role-editor" : "rm-role-dialog", o.setAttribute("aria-labelledby", "rm-dialog-title"), o.innerHTML = `<header><h3 id="rm-dialog-title">${h(e)}</h3><button type="button" class="iconbtn" data-rm-cancel aria-label="关闭此对话框">×</button></header>
  <form><div class="rm-dialog-body">${t}</div>
  <footer><p class="rm-dialog-error" role="alert"></p><div class="rm-dialog-actions"><button type="button" class="rm-button rm-button-reset" data-rm-cancel>取消</button><button type="submit" class="rm-button rm-button-primary">${h(r)}</button></div></footer></form>`;
        const d = o.querySelector("form"), p = d.querySelector('[role="alert"]');
        for (const c of o.querySelectorAll("[data-rm-cancel]"))
            c.onclick = () => o.close();
        return d.addEventListener("input", () => { p.textContent = ""; }), d.onsubmit = c => { c.preventDefault(); try {
            a(new FormData(d)), o.close(), i(), J(s);
        }
        catch (m) {
            p.textContent = m.message || "保存失败，请检查浏览器存储";
        } }, o.addEventListener("close", () => {
            if (o.contains(se)) Sn();
            o.remove();
        }, { once: true }), document.body.append(o), o.showModal(), d;
    }
    l(kg, "rmShowDialog");
    function _E(e, t) {
        const a = structuredClone(t || VE()), r = kg(t ? "修改角色" : "新增角色", `<div class="rm-editor-fields">
   <label class="rm-dialog-field"><span>角色名称<span class="rm-required" aria-hidden="true">*</span></span><input name="name" aria-label="角色名称" required value="${h(a.name)}"></label>
   <label class="rm-dialog-field"><span>权限字符<span class="rm-required" aria-hidden="true">*</span></span><input name="code" aria-label="权限字符" required value="${h(a.code)}"></label>
   <label class="rm-dialog-field"><span>角色顺序<span class="rm-required" aria-hidden="true">*</span></span><input name="order" aria-label="角色顺序" type="number" min="0" required value="${a.order}"></label>
   <div class="rm-dialog-field" role="group" aria-labelledby="rm-status-label"><span id="rm-status-label">状态</span><div class="rm-role-radios">${HE.map(([o, d]) => `<label><input type="radio" name="status" value="${o}"${a.status === o ? " checked" : ""}> ${d}</label>`).join("")}</div></div>
  </div>${gre(a)}
  <label class="rm-dialog-field rm-remark-field"><span>备注</span><span class="rm-remark-control"><textarea name="remark" aria-label="备注" maxlength="500">${h(a.remark)}</textarea><output data-rm-remark-count></output></span></label>`, o => { const d = o.get("name").trim(), p = o.get("code").trim(); if (!d)
            throw Error("请输入角色名称"); if (!p)
            throw Error("请输入权限字符"); Bw(e, { ...a, name: d, code: p, order: Number(o.get("order")), status: o.get("status"), remark: o.get("remark").trim() }); }, { submitLabel: "保存", editor: !0 });
        vre(r, a);
        const n = r.elements.remark, i = r.querySelector("[data-rm-remark-count]"), s = l(() => { i.textContent = n.value.length + " / 500"; }, "countRemark");
        n.addEventListener("input", s), s();
    }
    l(_E, "rmEditRole");
    function Rre(e, t) {
        const a = kg("分配数据权限", `<div class="rm-editor-fields">
   <label class="rm-dialog-field"><span>角色名称</span><input value="${h(t.name)}" disabled></label>
   <label class="rm-dialog-field"><span>权限字符</span><input value="${h(t.code)}" disabled></label>
   <label class="rm-dialog-field"><span>权限范围</span><select name="dataScope">${$4(kre, t.dataScope)}</select></label>
  </div><fieldset data-rm-custom><legend>授权部门</legend><div class="inline">${Lc.map(s => Ic(s, `name="departments" value="${h(s)}"`, t.dataDepartments.includes(s))).join("")}</div></fieldset>`, s => { const o = s.get("dataScope"); Bw(e, { ...t, dataScope: o, dataDepartments: o === "custom" ? s.getAll("departments") : t.dataDepartments }); }), r = a.elements.dataScope, n = a.querySelector("[data-rm-custom]"), i = l(() => { n.hidden = r.value !== "custom", n.disabled = n.hidden; }, "sync");
        r.onchange = i, i();
    }
    l(Rre, "rmAssignData");
    function Tre(e, t) {
        kg("分配用户", `<p class="note">${h(t.name)}</p><fieldset><legend>产品中心人员</legend><div class="inline">
  ${Eb().map(a => Ic(a.name, `name="users" value="${h(a.id)}"`, BE(t, a))).join("")}
 </div></fieldset>`, a => Bw(e, { ...t, users: a.getAll("users") }));
    }
    l(Tre, "rmAssignUsers");
    function zre(e, t) { kg("删除角色", `<p>是否删除本地角色「${h(t.name)}」？</p>`, () => M4(e, e.roles.filter(a => a.id !== t.id)), { submitLabel: "删除" }); }
    l(zre, "rmDeleteRole");
    function Pre(e, t) { const a = t.status === "enabled"; kg("提示", `<p>确认要${a ? "停用" : "启用"}「${h(t.name)}」角色吗？</p>`, () => Bw(e, { ...t, status: a ? "disabled" : "enabled" }), { submitLabel: "确定" }); }
    l(Pre, "rmChangeStatus");
    const Vw = WE.querySelector("#rm-filter");
    Vw.onsubmit = e => e.preventDefault(), Vw.oninput = () => { so = Object.fromEntries(Array.from(new FormData(Vw), ([e, t]) => [e, t.trim()])), rp = 1, Db(); }, Vw.onreset = () => { so = {}, rp = 1, Db(); };
    const YE = { rmEdit: _E, rmDelete: zre, rmData: Rre, rmUsers: Tre, rmStatus: Pre };
    WE.addEventListener("click", e => { const t = e.target.closest("button"); if (!t)
        return; if (t.hasAttribute("data-rm-new"))
        return _E(Hw()); if (t.hasAttribute("data-rm-export"))
        return Z0(KE, JE(Hw().roles).map(QE), "角色管理"); const a = Object.keys(YE).find(i => t.dataset[i]); if (!a)
        return; const r = Hw(), n = r.roles.find(i => i.id === Number(t.dataset[a])); n && (t.closest("[popover]")?.hidePopover(), YE[a](r, n)); });
})();
