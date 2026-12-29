// 最终六榜直接生成一次；旧版渲染链仍供原模块引用，不再逐层覆盖首页。
const rpRenderedCardRules=new WeakMap();
// 分区共用铭牌结构；装饰不进入标题文本或无障碍名称。
function rpGroupHeading(title,id='',caption=''){
 const subtitle=caption?` <small class="rp-group-caption period-range">${esc(caption)}</small>`:'';
 return `<div class="rp-group-heading"><span class="rp-group-wing" aria-hidden="true"></span><h3 class="rp-group-title"${id?' id="'+id+'"':''}><span class="rp-group-title-text">${esc(title)}</span>${subtitle}</h3><span class="rp-group-wing rp-group-wing-right" aria-hidden="true"></span></div>`;
}
function rpMountLossHeading(){
 const head=$('#riskrail>.rp-loss-wide .rhead'),title=head.querySelector('h3'),template=document.createElement('template');
 template.innerHTML=rpGroupHeading(rpTitles[2]);
 const heading=template.content.firstElementChild,label=document.createElement('span');label.className='rp-group-title-text';
 label.append(...title.childNodes);title.append(label);title.classList.add('rp-group-title');
 heading.querySelector('h3').replaceWith(title);head.prepend(heading);
 rpMountLossTable(head.closest('.rp-loss-wide'));
}
const rpHomeQualityKinds=[0,6,8,1];
function rpHomeGroup(key,title,content,{toolbar='',caption=''}={}){
 return `<section class="rp-board-group rp-board-group-${key}" aria-labelledby="rp-group-${key}">${rpGroupHeading(title,'rp-group-'+key,caption)}${toolbar}<div class="rp-group-grid">${content}</div></section>`;
}
function rpHomeCards(kinds){
 const rules=new Map(),cards=new Map();
 const classes={0:'qr-card rp-platform-board',1:'br-shop-card rp-shop-card rp-shop-board rf-card',2:'pr-shared-card rp-loss-card rf-card rp-loss-wide',3:'rp-stock-card rf-card',4:'rp-stock-card rf-card',6:'rp-return-card rp-platform-board rf-card',8:'rp-return-card rp-platform-board rf-card'};
 for(const k of kinds)rpWithBoardPeriod(k,()=>{
  const rows=rpCardRows(k);
  rules.set(k,rpCardRuleSummary(k));
  cards.set(k,`<article data-rp-board="${k}" class="riskcard ${classes[k]||'rf-card'}">${rpCard(k,rows)}</article>`);
 });
 return {cards,rules};
}
function rpFinishHomeCards(rail,kinds,rules){
 for(const card of rail.querySelectorAll('.riskcard[data-rp-board]')){
  const key=card.dataset.rpBoard,k=rules.has(key)?key:Number(key);
  if(rules.has(k))rpRenderedCardRules.set(card,rules.get(k));
 }
 rpClearSharedDateControls();decorateModule('risk');alignRiskCardFilters();
 if(kinds.includes(2))rpMountLossHeading();
 rpMountBoardDateControls(rail);pfMultiMount(rail);
}
renderRisks=function(changedKinds=null){
 return rpWithCardRows(()=>withPeriod('risk',()=>{
  rpObserveWarningBoards();
  const rail=$('#riskrail'),partial=Array.isArray(changedKinds)&&rail.querySelector('.rp-board-group');
  const kinds=partial?[...new Set(changedKinds)]:[...rpHomeQualityKinds,4,3,2],{cards,rules}=rpHomeCards(kinds);
  const group=(key,title,ids)=>rpHomeGroup(key,title,ids.map(k=>cards.get(k)).join(''));
  if(partial){
   // 季品只更新本榜；品质平台只更新联动三榜，其他榜保留数据、节点和滚动位置。
   for(const k of kinds){const current=rail.querySelector('[data-rp-board="'+k+'"]');if(current)current.outerHTML=cards.get(k)}
  }else rail.innerHTML=group('quality','品质风险榜',rpHomeQualityKinds)+group('inventory','库存风险榜',[4,3])+cards.get(2);
  const sub=$('#risk .sectionhead .sub');if(sub)sub.textContent='7 大风险榜单 · TOP 6';
  rpMountGroupNavigation();rpFinishHomeCards(rail,kinds,rules);
 }));
};

// 两种退货偏差共用公式，表格条件直接读取全局业务规则。
function rpCardReturnRuleData(kind='return'){
 const band=brcBands.find(row=>row.id==='return.'+kind);
 return {formula:'偏差＝实际－目标（%）',rows:brcBandRows(band.id).map((row,index)=>({...row,text:brcDescribe(band.keys[index],'').replace('数值','偏差')}))};
}
function rpCardReturnColorRule(){
 const total=rpCardReturnRuleData(),received=rpCardReturnRuleData('received'),names={red:'红灯',yellow:'黄灯',green:'绿灯'};
 return [total.formula,...['red','yellow','green'].map(tone=>names[tone]+'：总退 '+total.rows.find(row=>row.tone===tone).text+'；已收退 '+received.rows.find(row=>row.tone===tone).text)].join('\n');
}
function rpRenderReturnColorRules(host){
 const total=rpCardReturnRuleData(),received=rpCardReturnRuleData('received'),names={red:'红灯',yellow:'黄灯',green:'绿灯'};
 const append=(parent,tag,text,className='')=>{const node=document.createElement(tag);node.textContent=text;if(className)node.className=className;parent.append(node);return node};
 append(host,'div',total.formula,'rp-return-rule-formula');
 const table=append(host,'table','','rp-return-rule-table'),head=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
 table.setAttribute('aria-label','总退与已收退红黄绿判定条件');
 for(const text of ['灯色','总退偏差','已收退偏差'])append(head,'th',text).scope='col';
 for(const tone of ['red','yellow','green']){
  const row=append(body,'tr',''),label=append(row,'th',names[tone]);label.scope='row';label.dataset.tone=tone;
  for(const rule of [total,received])append(row,'td',rule.rows.find(condition=>condition.tone===tone)?.text||'—');
 }
}
// 标题规则使用逐条文本；浮层按标题、说明与列表渲染。
function rpCardRuleSummary(kind){
 if(kind===3)return rpShortageRule();
 if(kind===4)return rpStagnantRule();
 if(kind===1&&qcOnSystemBoard())return '入榜条件\n• 所选期间内发生品质违规的店铺\n\n排序规则\n1. 按品质违规次数从高到低排序';
 const rules={
  0:{
   note:'按单一SPU全平台汇总统计，同一SPU仅排名一次。卡片仅展示所选平台中本期命中违规的平台。',
   pool:['发生品质/质量相关处罚，含资金冻结、平台罚款、链接下架、链接掉权'],
   sort:['按所选期间内该SPU全平台上述四类违规总次数从高到低排序','违规总次数相同，按该SPU所选期间全平台GSV从高到低排序']
  },
  1:{
   note:'按店铺统计，以下条件满足任意一项即可入榜',
   pool:['店铺评分红灯，且品质违规处罚'+brcDescribe('shops.penalties')+'\n  • '+filterCatalog.platforms.filter(rpShopScoreMonitored).join('、')+'：按本平台店铺分红灯规则判定\n  • 拼多多：任一核心链接的六项监控指标中，异常项数'+brcDescribe('shops.pddCount')+'，等同于店铺评分红灯\n    六项监控指标：三级分类、主营链群下的品质退款率、品质求助平台率、品质文本情感分；单项异常条件：指标原值'+brcDescribe('shops.pddValue'),'视频号：近30天品质退货率、近30天差评率、近30天纠纷发起率中，任一项实际值高于对应行业平均水平即可入榜。','品质违规罚款金额'+brcDescribe('shops.fine')+'',rpShopReturnRule(),'存在资金冻结'],
   sort:['风险优先级：资金冻结 → 平台罚款 → 产品退货率超标 → 评分或治理指标红灯 → 评分黄灯，命中多项取最高优先级','同优先级，风险命中数量从多到少','评分或治理指标风险店铺中，核心店铺优先，再按旗舰店／POP旗舰店 → 专卖店／POP专卖店 → 自营 → 无分类排序','再按对应风险数值排序：冻结及罚款金额从高到低、评分从低到高；视频号同平台内按最大超行业平均百分点从高到低']
  },
  2:{
   note:'按所选期间、平台统计，选择全平台时按公司整体口径计算',
   pool:['净利润率＜0'],
   detail:'利润率取数智罗盘产品业绩，净利润率＝利润率－'+brcNumber('finance.deduction')+'%',
   sort:['亏损金额从低到高，亏损越大越靠前，例如－10万排在－5万前','亏损金额相同，净利润率从低到高排序']
  },
  6:{
   note:primaryChannelRule+'每个 SPU 只入榜一次，按本期主销渠道与该渠道上期比较。',
   pool:[brcResultText('quality-worsening')],
   detail:'① 周对比：以基准日为T，本期为T−22～T−16，上期为T−29～T−23。\n② 月对比：当月21日起，本期为1日至T−16，上期为上月完整自然月；历史月份按完整自然月对比。',
   sort:['按总退、已收退环比增长率的最大值从高到低排序','涨幅相同，按该SPU本期全平台GSV从高到低排序']
  },
  8:{
   note:primaryChannelRule+'每个 SPU 只入榜一次。偏差＝该渠道实际退货率－目标退货率。',
   pool:[`原始销量＞${rpDeviationMinSales}件，且满足以下任一条件
  • 总退偏差${brcDescribe('lights.return.red','个百分点')}
  • 已收退偏差${brcDescribe('lights.received.red','个百分点')}`],
   detail:'① 按周：以基准日为T，本期为T−22～T−16。\n② 按月：当月21日起，本期为1日至T−16；历史月份取完整自然月。',
   sort:['按总退、已收退偏差的最大值从高到低排序','偏差相同，按该SPU本期全平台GSV从高到低排序']
  }
 };
 const {note,pool,detail,sort,sortDetail}=rules[kind];
 return '入榜条件\n'+note+'\n'+pool.map(s=>'• '+s).join('\n')+(detail?'\n'+detail:'')+(kind===1?'\n\n店铺分红黄绿规则\n'+filterCatalog.platforms.map(platform=>'• '+rpShopScoreHint(platform)).join('\n'):'')+'\n\n排序规则\n'+sort.map((s,i)=>(i+1)+'. '+s).join('\n')+(sortDetail?'\n'+sortDetail:'');
}
