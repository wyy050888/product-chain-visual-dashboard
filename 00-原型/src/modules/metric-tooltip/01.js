// 图标徽标复用统一浮层，避免浏览器原生title的延迟提示。
// 指标说明仅由问号触发；名称补全和图表数据点继续使用各自入口。
const brandShareArcSelector='.ip-brand-share-arc';
const metricHelpSelector='.metric-help,[data-metric-text-label],.rp-shop-core[data-rp-core-names],.kpm-stat-groups>li[data-metric-rule],.ip-stale-mark[data-metric-rule],:is('+brandShareArcSelector+')[data-metric-rule]';
const metricTooltip = document.createElement('div');
metricTooltip.id = 'metric-tooltip';
metricTooltip.className = 'metric-tooltip';
metricTooltip.setAttribute('role', 'tooltip');
metricTooltip.hidden = true;
document.body.append(metricTooltip);
let activeMetricHelp = null;
const metricHover=createTooltipHover(metricTooltip,()=>activeMetricHelp,hideMetricTooltip);
function hideMetricTooltip() {
  metricHover.keep();
  activeMetricHelp?.removeAttribute('aria-describedby');
  if(activeMetricHelp?.hasAttribute('data-nsp-assessment-help'))activeMetricHelp.setAttribute('aria-expanded','false');
  activeMetricHelp = null;
  metricTooltip.hidden = true;
  if(metricTooltip.hasAttribute('popover')){
    if(metricTooltip.matches(':popover-open'))metricTooltip.hidePopover();
    metricTooltip.removeAttribute('popover');
    document.body.append(metricTooltip);
  }
}
function renderBrandShareTooltip(host,name,color,values){
 const append=(parent,tag,text='',className='')=>{
  const node=document.createElement(tag);
  node.textContent=text;
  if(className)node.className=className;
  parent.append(node);
  return node;
 };
 const head=append(host,'div','','ip-share-tip-head');
 const brand=append(head,'div','','ip-share-tip-brand');
 const dot=append(brand,'i');
 dot.style.background=color;
 dot.setAttribute('aria-hidden','true');
 append(brand,'strong',name);
 const metrics=append(host,'dl','','ip-share-tip-metrics');
 for(const [label,value,unit] of values){
  const line=append(metrics,'div');
  append(line,'dt',label);
  const data=append(line,'dd');
  append(data,'b',value);
  if(unit)append(data,'small',unit);
 }
}
// 新品考核卡片：公式、统计口径、判定条件分别排版。
function renderNewKpiTooltip(help){
 const append=(parent,tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.append(n);return n};
 const header=append(metricTooltip,'div','','nsp-tip-heading');append(header,'h4',help.dataset.nspKpi.replace('上线及时率','上市及时率'));
 if(help.dataset.nspKpi===nspCostTitle){
  append(metricTooltip,'div',help.dataset.metricRule,'nsp-tip-formula');
  const list=append(metricTooltip,'dl','','nsp-tip-definitions');
  for(const [key,value] of [
   ['统计周期','按实际上市日期，从季初或年初累计至所选截止日。'],
   ['项目范围','仅自研、自选项目，排除已取消、已暂停项目。']
  ]){append(list,'dt',key);append(list,'dd',value)}
  const criteria=append(metricTooltip,'section','','nsp-tip-criteria');
  append(criteria,'h5','达成条件');
  append(criteria,'strong','每个版本的最终工厂供价 ≤ 对应目标工厂供价');
  append(criteria,'p','任一版本超目标或缺价，整个项目计为未达成。');
  return;
 }
 append(metricTooltip,'div','实际上市项目数 ÷ 应上市项目数 × 100%','nsp-tip-formula');
 const list=append(metricTooltip,'dl','','nsp-tip-definitions');
 const period=help.dataset.nspAnnual==='true'?'本年度':'本季度';
 for(const [k,v] of [['分子','截至截止日已完成大货交付，且实际完成不晚于允许期限的项目'],['分母','大货交付计划日期落在'+period+'的应上市项目']]){append(list,'dt',k);append(list,'dd',v)}
 const criteria=append(metricTooltip,'section','','nsp-tip-criteria');append(criteria,'h5','按期完成条件');append(criteria,'strong','实际完成时间 ≤ 计划完成时间＋'+brcNumber('new.deliveryDays')+'天');
 append(metricTooltip,'p','未完成或超期不计入分子。','nsp-tip-note');
}
function renderMetricEmphasis(target,text,emphasis,href){
 const position=emphasis?text.indexOf(emphasis):-1;
 if(position<0){target.textContent=text;return}
 target.append(text.slice(0,position));
 if(href){
  const link=metricRuleNode(target,'a',emphasis);
  link.href=href;
  link.target='_blank';
  link.rel='noopener noreferrer';
 }else metricRuleNode(target,'strong',emphasis);
 target.append(text.slice(position+emphasis.length));
}
// 六榜规则按语义分组；规则文本以文本节点渲染。
function renderMetricTooltipContent(help){
 const text=help.dataset.metricRule;
 metricTooltip.replaceChildren();
 metricTooltip.classList.remove('metric-rule-card','metric-tooltip-lines');
 if(help.dataset.metricTextLabel){
  const body=metricRuleCard(metricTooltip,help.dataset.metricTextLabel);
  metricRuleNode(body,'div',help.textContent,'metric-tooltip-text-body');
  return;
 }
 if(help.hasAttribute('data-qc-rule')){
  const items=help.dataset.qcRule;
  metricRenderStepsCard(metricTooltip,{
   heading:help.dataset.metricRuleTitle||'计算规则',summary:text,emphasis:help.dataset.metricEmphasis,href:help.dataset.ruleHref,
   items:items?JSON.parse(items):[],highlightFormulas:true,plainItems:Boolean(help.closest('.qc-metric-block,.qc-metrics-table,.pc-metric-group'))
  });
  return;
 }
 if(help.dataset.pcArchiveRule){
  metricRenderStepsCard(metricTooltip,{...pcArchiveMetricRules[help.dataset.pcArchiveRule],heading:'计算规则'});
  return;
 }
 if(help.hasAttribute('data-personnel-score-rule-help')){
  pcRenderMonthlyScoreRules(metricTooltip);
  return;
 }
 if(help.hasAttribute('data-rd-legal-help')){rdRenderPatentStatusHelp(metricTooltip,text);return}
 if(help.dataset.metricRuleTitle){
  const body=metricRuleCard(metricTooltip,help.dataset.metricRuleTitle);
  const lines=text.split('\n'),orderMarker=/^\d+\. /;
  if(lines.every(line=>orderMarker.test(line))){
   const list=metricRuleNode(body,'ol','','metric-rule-list');
   for(const line of lines)metricRuleNode(list,'li',line.replace(orderMarker,''));
  }else{
   for(const line of lines)metricRuleNode(body,'p',line);
  }
  return;
 }
 if(help.matches('.ip-brand-share-arc')){ipRenderBrandShareTooltip(metricTooltip,help);return}
 if(help.dataset.ipTrendPoint){ipRenderStaleTrendTooltip(metricTooltip,help);return}
 if(help.dataset.kpmStatBrand||help.dataset.kpmStatCategory){kpmRenderStatisticsTooltip(metricTooltip,help);return}
 if(help.dataset.gdCoreHelp){gdRenderCoreTooltip(metricTooltip);return}
 if(kpmIsGradeHelp(help)){kpmRenderGradeHelp(metricTooltip);return}
 if(help.dataset.rpCoreHelp){rpRenderShopCoreHelp(metricTooltip);return}
 if(help.dataset.qualityRates){renderQualityRatesTooltip(metricTooltip);return}
 if(help.dataset.ipOverviewHelp){
  const rule=ipOverviewRules[help.dataset.ipOverviewHelp];
  if(rule?.items){ipRenderOverviewRule(metricTooltip,rule);return}
 }
 if(help.dataset.scpResourceHelp){scpRenderResourceHelp(metricTooltip,Number(help.dataset.scpRuleYear)||+DATA_CUTOFF.slice(0,4));return}
 if(help.dataset.scpMaterialHelp){scpRenderMaterialHelp(metricTooltip,Number(help.dataset.scpRuleYear)||+DATA_CUTOFF.slice(0,4));return}
 if(help.dataset.scpSourcingHelp||help.dataset.scpCategoryHelp){scpRenderSourcingHelp(metricTooltip,Boolean(help.dataset.scpCategoryHelp),Number(help.dataset.scpRuleYear)||+DATA_CUTOFF.slice(0,4));return}
 if(help.dataset.ipRule){renderInventoryMetricTooltip(metricTooltip,help.dataset.ipRule);return}
 if(help.hasAttribute('data-nsp-assessment-help')){nspRenderAssessmentHelp(metricTooltip,nspSuccessPeriod());return}
 if(help.dataset.nspStatus){nspRenderStatusTooltip(metricTooltip,help.dataset.nspStatus==='annual');return}
 if(help.dataset.nspKpi){renderNewKpiTooltip(help);return}
 if(help.classList.contains('pp-analysis-help')){renderProjectAnalysisTooltip(metricTooltip);return}
 if(help.classList.contains('nsp-period-help')){
  const [heading,...lines]=text.split('\n'),title=document.createElement('h4'),description=document.createElement('p');
  title.textContent=heading;description.textContent=lines.join('\n');metricTooltip.append(title,description);
  return;
 }
 if(help.dataset.gdTabHelp){gdRenderScopeTooltip(metricTooltip,help);return}
 if(!help.classList.contains('card-metric-help')||!text.startsWith('入榜条件\n')){
  if(text?.includes('\n• '))metricTooltip.classList.add('metric-tooltip-lines');
  renderMetricEmphasis(metricTooltip,text,help.dataset.metricEmphasis);
  return;
 }
 for(const block of text.split('\n\n')){
  const [heading,...lines]=block.split('\n');
  const section=document.createElement('section');section.className='metric-rule-section';
  const title=document.createElement('h4');title.textContent=heading;section.append(title);
  if(heading==='总退/已收退红黄绿规则'){rpRenderReturnColorRules(section);metricTooltip.append(section);continue}
  if(heading==='店铺分红黄绿规则'){rpRenderShopScoreRules(section);metricTooltip.append(section);continue}
  let list=null,sublist=null,formulas=null;
  for(const line of lines){
   // 两空格子项及四空格说明归属上一条，保留真实列表层级。
   if(line.startsWith('  • ')&&list?.lastElementChild){
    if(!sublist){sublist=document.createElement('ul');sublist.className='metric-rule-sublist';list.lastElementChild.append(sublist)}
    const item=document.createElement('li');item.textContent=line.slice(4);sublist.append(item);continue;
   }
   if(line.startsWith('    ')&&sublist?.lastElementChild){const note=document.createElement('p');note.textContent=line.trim();sublist.lastElementChild.append(note);continue}
   sublist=null;
   if(/^(?:可售库存|可售天数|总可售天数)\s*[＝=]/.test(line)){
    list=null;
    if(!formulas){formulas=document.createElement('div');formulas.className='metric-rule-formulas';section.append(formulas)}
    const row=document.createElement('div');row.textContent=line;formulas.append(row);continue;
   }
   formulas=null;
   if(/^(?:• |\d+\. )/.test(line)){
    if(!list){list=document.createElement(heading==='排序规则'?'ol':'ul');section.append(list)}
    const item=document.createElement('li');renderMetricEmphasis(item,line.replace(/^(?:• |\d+\. )/,''),help.dataset.metricEmphasis);list.append(item);
   }else if(line){list=null;const note=document.createElement('p');note.textContent=line;section.append(note);}
  }
  metricTooltip.append(section);
 }
}
function showMetricTooltip(help) {
  metricHover.keep();
  if (!help?.matches(metricHelpSelector)||(!help.dataset.metricRule&&!help.dataset.metricTextLabel&&!metricHasRuleCard(help))) return;
  if(help.dataset.metricTextLabel&&help.scrollWidth<=help.clientWidth){hideMetricTooltip();return}
  const assessmentHelp=help.hasAttribute('data-nsp-assessment-help');
  if(assessmentHelp&&activeMetricHelp===help&&!metricTooltip.hidden)return;
  activeMetricHelp?.removeAttribute('aria-describedby');
  if(activeMetricHelp?.hasAttribute('data-nsp-assessment-help'))activeMetricHelp.setAttribute('aria-expanded','false');
  activeMetricHelp = help;
  metricTooltip.classList.toggle('metric-tooltip-gd-core',Boolean(help.dataset.gdCoreHelp));
  metricTooltip.classList.toggle('metric-tooltip-brand-share',help.matches(brandShareArcSelector));
  metricTooltip.classList.toggle('metric-tooltip-ip-stale-trend',Boolean(help.dataset.ipTrendPoint));
  metricTooltip.classList.toggle('metric-tooltip-chart',Boolean(help.dataset.ipTrendPoint||help.dataset.kpmStatBrand||help.dataset.kpmStatCategory));
  if(assessmentHelp){
    help.setAttribute('aria-expanded','true');
    metricTooltip.setAttribute('role','dialog');
    metricTooltip.setAttribute('aria-labelledby','nsp-assessment-help-title');
  }else{
    help.setAttribute('aria-describedby','metric-tooltip');
    metricTooltip.setAttribute('role','tooltip');
    metricTooltip.removeAttribute('aria-labelledby');
  }
  metricTooltip.classList.toggle('metric-tooltip-card', help.classList.contains('card-metric-help'));
  metricTooltip.classList.toggle('metric-tooltip-text',Boolean(help.dataset.metricTextLabel));
  metricTooltip.classList.toggle('metric-tooltip-kpi', help.classList.contains('nsp-kpi-help'));
  metricTooltip.classList.toggle('metric-tooltip-kpm-grade',kpmIsGradeHelp(help));
  metricTooltip.classList.toggle('metric-tooltip-nsp-card', Boolean(help.dataset.nspKpi||help.dataset.nspStatus));
  metricTooltip.classList.toggle('metric-tooltip-nsp-assessment',assessmentHelp);
  metricTooltip.classList.toggle('metric-tooltip-period', help.classList.contains('nsp-period-help'));
  metricTooltip.classList.toggle('metric-tooltip-project-analysis', help.classList.contains('pp-analysis-help'));
  metricTooltip.classList.toggle('metric-tooltip-inventory',Boolean(help.dataset.ipRule));
  metricTooltip.classList.toggle('metric-tooltip-stock-total',help.dataset.stockRule==='total');
  metricTooltip.classList.toggle('metric-tooltip-quality-rates',Boolean(help.dataset.qualityRates));
  metricTooltip.classList.toggle('metric-tooltip-scp-sourcing',Boolean(help.dataset.scpSourcingHelp||help.dataset.scpCategoryHelp||help.dataset.scpMaterialHelp||help.dataset.scpResourceHelp));
  metricTooltip.classList.toggle('metric-tooltip-scp-material',Boolean(help.dataset.scpMaterialHelp));
  metricTooltip.classList.toggle('metric-tooltip-scp-resource',Boolean(help.dataset.scpResourceHelp));
  metricTooltip.classList.toggle('metric-tooltip-shop-core',Boolean(help.dataset.rpCoreHelp));
  metricTooltip.classList.toggle('metric-tooltip-shop-core-names',Boolean(help.dataset.rpCoreNames));
  metricTooltip.toggleAttribute('data-preserve-terms',help.hasAttribute('data-preserve-terms'));
  renderMetricTooltipContent(help);
  if(!help.dataset.metricTextLabel)cleanDemoPresentation(metricTooltip);
  const dialog=help.closest('dialog[open]');
  if(dialog&&metricTooltip.parentElement!==dialog){
    // 原生模态弹窗位于顶层，其内的提示也需要进入顶层。
    metricTooltip.setAttribute('popover','manual');
    dialog.append(metricTooltip);
  }
  metricTooltip.hidden = false;
  if(dialog&&!metricTooltip.matches(':popover-open'))metricTooltip.showPopover();
  positionMetricTooltip(help);
}
// 按两根可见柱的边缘定位，忽略覆盖整个分组的透明悬浮区。
function positionBarPairTooltip(host,box,plot,bars){
 const [first,last]=Array.from(bars,bar=>bar.getBoundingClientRect());
 const gap=10,edge=8;
 const right=last.right+gap,left=first.left-gap-box.width;
 const roomRight=right+box.width<=Math.min(plot.right,innerWidth-edge);
 const roomLeft=left>=Math.max(plot.left,edge);
 const useRight=roomRight||(!roomLeft&&innerWidth-last.right>=first.left);
 const baseline=first.bottom,peak=Math.min(first.top,last.top);
 const top=Math.max(plot.top,Math.min(peak-box.height/2,baseline-box.height));
 host.style.left=Math.max(edge,Math.min(useRight?right:left,innerWidth-box.width-edge))+'px';
 host.style.top=Math.max(edge,Math.min(top,innerHeight-box.height-edge))+'px';
}
function positionMetricTooltip(help){
  if(!help||metricTooltip.hidden)return;
  metricTooltip.style.removeProperty('max-height');
  const anchor = help.getBoundingClientRect();let box = metricTooltip.getBoundingClientRect();
  if(help.dataset.ipTrendPoint){
    const plot=help.ownerSVGElement.getBoundingClientRect();
    positionBarPairTooltip(metricTooltip,box,plot,help.querySelectorAll('rect:not([fill="transparent"])'));
    return;
  }
  if(help.dataset.kpmStatBrand||help.dataset.kpmStatCategory){
    const plot=help.closest('.kpm-stat-groups').getBoundingClientRect();
    positionBarPairTooltip(metricTooltip,box,plot,help.querySelectorAll('.kpm-stat-fill'));
    return;
  }
  // 规则卡片在触发点上方或下方展开，长内容内部滚动，不覆盖问号。
  if(metricTooltip.classList.contains('metric-rule-card')){
    const available=Math.max(anchor.top-17,innerHeight-anchor.bottom-17);
    metricTooltip.style.maxHeight=Math.max(0,Math.min(box.height,available))+'px';
    box=metricTooltip.getBoundingClientRect();
  }
  const left = Math.max(8, Math.min(innerWidth - box.width - 8, anchor.left - 8));
  const below = anchor.bottom + 9;
  const top = below + box.height <= innerHeight - 8 ? below : Math.max(8, anchor.top - box.height - 9);
  metricTooltip.style.left = left + 'px';
  metricTooltip.style.top = top + 'px';
}
// 仅净销量字段调用；原始销量继续使用自身口径，日期前缀由调用方保留。
function netSalesHelp(key){
 return key==='netSales'?'<span class="metric-help net-sales-help" role="button" tabindex="0" aria-label="查看销量指标口径" data-metric-rule="此处为去退后销量"></span>':'';
}
function netSalesLabel(label,key){return esc(label)+netSalesHelp(key)}
function addMetricHelp(label, rule) {
  if(label.closest('[data-metric-help-disabled]')){label.querySelectorAll('.metric-help').forEach(help=>help.remove());return}
  if(isProfitMetricHelpSuppressed(metricLabelText(label))){label.querySelectorAll('.metric-help').forEach(help=>help.remove());return}
  if(label.querySelector('.net-sales-help'))return;
  // 关键产品经营抽屉的灯色、数量和正文不自动补通用口径问号。
  if (!rule || isReturnMetricHelpSuppressed(metricLabelText(label),label) || label.closest('.up-detail,.kpm-price-distribution,.kpm-management-heading,.kpm-management-drawer')) return;
  let help = [...label.children].find(node => node.classList.contains('metric-help'));
  if (!help) {
    help = document.createElement('span');
    help.className = 'metric-help';
    help.setAttribute('role', 'button');
    help.setAttribute('tabindex', '0');
    label.append(help);
  }
  help.setAttribute('aria-label', '查看' + metricLabelText(label) + '指标口径');
  help.dataset.metricRule = cleanMetricRule(rule);
}
function handleMetricHelp(event) {
  const help = event.target.closest?.(metricHelpSelector);
  if (!help) return;
  event.preventDefault();
  event.stopPropagation();
  showMetricTooltip(help);
}
document.addEventListener('pointerover', event => {
  const help = event.target.closest?.(metricHelpSelector);
  if (help) showMetricTooltip(help);
  else if (metricTooltip.contains(event.target)) metricHover.keep();
});
document.addEventListener('focusin', event => {
  if (event.target.matches?.(metricHelpSelector)) showMetricTooltip(event.target);
});
document.addEventListener('click', event => {
  if (event.target.closest?.(metricHelpSelector)) handleMetricHelp(event);
  else if (!metricTooltip.contains(event.target)) hideMetricTooltip();
}, true);
document.addEventListener('keydown', event => {
  if (event.target.matches?.(metricHelpSelector) && ['Enter', ' '].includes(event.key)){
    handleMetricHelp(event);
    if(event.target.hasAttribute('data-nsp-assessment-help'))metricTooltip.querySelector('[data-nsp-help-mode][aria-pressed="true"]')?.focus({preventScroll:true});
  }
  if (event.key === 'Escape' && !metricTooltip.hidden) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if(activeMetricHelp?.hasAttribute('data-nsp-assessment-help')&&metricTooltip.contains(document.activeElement))activeMetricHelp.focus({preventScroll:true});
    hideMetricTooltip();
  }
}, true);
document.addEventListener('scroll', event => {
  if (metricTooltip.contains(event.target)) return;
  const help=activeMetricHelp;
  // 新品表格自动横向滚动后，鼠标仍在问号上时重定位，不直接关掉提示。
  if(help?.classList.contains('nsp-kpi-help')&&help.matches(':hover')){
    requestAnimationFrame(()=>{
      if(activeMetricHelp!==help)return;
      if(help.isConnected&&help.matches(':hover'))showMetricTooltip(help);
      else hideMetricTooltip();
    });
  }else hideMetricTooltip();
}, true);
window.addEventListener('resize', hideMetricTooltip);
document.addEventListener('close',event=>{
  if(metricTooltip.parentElement===event.target)hideMetricTooltip();
},true);
