const ipOverviewRules={
 turn:{
  title:'库存周转率',heading:'库存周转率计算规则',
  bands:[['月度','turn.month'],['季度','turn.quarter'],['年度','turn.year']],
  summary:'库存周转率 = 期间销售成本 ÷ 期间平均库存金额',emphasis:'库存周转率',
  items:[
   ['期间销售成本','去退后销量 × 渠道供价'],
   ['期间平均库存金额','【（期初我司可售库存 + 期末我司可售库存）÷ 2】× 含税含品牌']
  ]
 },
 delivery:{
  title:'新机交付及时率',heading:'新机交付及时率计算规则',
  bands:[['全部周期','delivery']],
  summary:'新机交付及时率 =（期间已交付量 + 最新良品库存数）÷ 期间计划产量 × 100%',emphasis:'新机交付及时率',
  items:[
   ['期间已交付量','考核期内各 SPU 实际交付的新机件数之和。'],
   ['最新良品库存数','每个 SPU 取最近一次人工导入的良品库存数，汇总时只计一次。'],
   ['期间计划产量','排产表中各 SPU 在考核期内的计划产量之和。计划产量为零或缺少良品库存数时显示「—」。']
  ]
 },
 refurb:{
  title:'翻新闭环率',heading:'翻新闭环率统计口径',
  summary:'按考核交付日期归期，同一 SKU 的不同采购单分别计数。',emphasis:'考核交付日期',
  items:[
   ['应交付SKU采购单数','采购日期加 33 个自然日落在考核期内的有效采购单，按采购单号 + SKU 码计数。'],
   ['已交付SKU采购单数','上述采购 SKU 单中，在考核交付日当天或之前累计交齐的单数。'],
   ['计算公式','翻新闭环率 = 已交付SKU采购单数 ÷ 应交付SKU采购单数 × 100%'],
   ['统计过滤说明','翻新闭环率和翻新天数分布均剔除 SPU 名称含「刷单」、SPU 类型为「配件」或聚水潭分类为「其他杂类」的商品。\n草稿中、审核驳回、已取消、已撤回、审核中状态的请购单或采购单不计入统计。']
  ]
 },
 stockout:{
  title:'爆款断货天数',heading:'计算规则',highlightFormulas:true,
  summary:'爆款断货天数 = 所选期间各 SPU 断货天数之和',
  items:[
   ['判断日期','今日（T）判断昨日（T−1）是否断货，结果计入 T−1。'],
   ['SPU 分级','取截至 T−1（含）的近 30 天数据，判定 S/A/B/C 等级。'],
   ['SPU 筛选','排除 C 级品、清仓品和下市品。'],
   ['SPU 断货判定','汇总同一 SPU 下各规格的日终我司可售库存，同时满足以下两项计为断货。\n• 截至 T−1（含）的近 15 天 SPU 日均净销 > 0\n• 日终我司可售库存 ÷ SPU 日均净销 < 1 天',{highlightTitle:true}],
   ['天数累计','同一 SPU 同一天只计 1 天，连续断货逐日累计。不同 SPU 同一天断货，各计 1 天。']
  ]
 }
};
function ipOverviewHelp(key){
 const rule=ipOverviewRules[key];
 return `<span class="metric-help" tabindex="0" role="button" aria-label="查看${rule.title}口径" data-ip-overview-help="${key}"${rule.items?' data-preserve-terms':''} data-metric-rule="${esc(rule.summary)}"></span>`;
}
function ipRenderOverviewRule(host,rule){
 const body=metricRenderStepsCard(host,rule);
 if(rule.bands)ipRenderOverviewBands(body,rule.bands);
}

function ipRenderOverviewBands(body,bands){
 const section=metricRuleNode(body,'section','','metric-rule-section');
 metricRuleNode(section,'h5','红黄绿灯规则');
 const rows=bands.map(([period,id])=>[period,...brcBandRows(id).map(band=>band.text)]);
 const table=metricRuleTable(section,['周期','绿灯','黄灯','红灯'],rows,'metric-rule-band-table');
 for(const row of table.rows){
  ['green','yellow','red'].forEach((tone,index)=>row.cells[index+1].classList.add(tone));
 }
 const current=bands.findIndex(([,id])=>id==='turn.'+ipMetricPeriod.mode);
 if(current>=0)table.tBodies[0].rows[current].classList.add('is-current');
}
