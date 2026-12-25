// 汇总和双表共享精度与判灯规则，金额按万元展示。
function msDisplay(raw,unit='',signed=false){
 if(!Number.isFinite(raw))return '--';
 const n=Math.abs(raw)<.005?0:raw;
 return (signed&&n>0?'+':'')+fmt(n,2)+unit;
}
function msMetricDelta(r,key){
 // 模型 gap 表示待完成额，表内差额为实际减目标，灯色跟随 GSV 进度。
 const amount=key==='sale',margin=key==='margin';
 const signal=amount?r.gsvDeviation:margin?r.marginGap:r[key+'Deviation'];
 const custom=amount?r.gsvOp!=='gte':margin&&r.marginOp!=='gte';
 const missed=amount?r.saleMissed:r.marginMissed;
 const value=amount?(Number.isFinite(r.gap)?-r.gap:null):signal;
 return msDeltaContent(amount||margin?'差额':'偏差',msDisplay(value,amount?'万':'%',true),custom&&Number.isFinite(value)?(missed?'red':'green'):msTone(signal));
}
function msScopeValue(r,key,unit='%'){
 const raw=r[key],value=key==='sku'&&Number.isFinite(raw)?fmt(raw):msDisplay(raw);
 const suffix=!Number.isFinite(raw)?'':unit==='%'?unit:'<span>'+unit+'</span>';
 const missed=key==='sale'&&r.saleMissed||key==='actualMargin'&&r.marginMissed;
 const sign=Number.isFinite(raw)?goalPrefix(key==='target'?r.gsvOp:key==='targetMargin'?r.marginOp:null):'';
 return `<strong${missed?' class="target-missed"':''} data-ms-metric="${key}" data-value="${Number.isFinite(raw)?raw:''}">${esc(sign)}${value}${suffix}</strong>`;
}
function msScopeMetricGroup(key,label,values,detail=''){
 return `<div class="ms-summary-group" data-ms-group="${key}" role="group" aria-label="${label}">
  <span class="ms-scope-label">${label}</span>
  <div class="ms-scope-number">${values}</div>
  ${detail?'<div class="ms-scope-delta">'+detail+'</div>':''}
 </div>`;
}
function msCompanyMetrics(r){
 const divider='<span class="ms-divider">/</span>';
 const gsv=msScopeMetricGroup('gsv','实际 / 目标 GSV',msScopeValue(r,'sale','万')+divider+msScopeValue(r,'target','万'),msMetricDelta(r,'sale'));
 const rate=key=>{
  const label=key==='gsv'?'GSV 达成率':'规模达成率';
  const time=key==='scale'?'时间进度 '+msDisplay(r.progress,'%')+'<i></i>':'';
  return msScopeMetricGroup(key+'Rate',label,msScopeValue(r,key+'Rate')+msRateProgress(r,key),time+msMetricDelta(r,key));
 };
 const actual=msScopeValue(r,'actualMargin'),target=msScopeValue(r,'targetMargin');
 const margin=msScopeMetricGroup('margin','实际利润率',actual,'目标 '+target+'<i></i>'+msMetricDelta(r,'margin'));
 return `<div class="ms-revenue">${gsv}${rate('gsv')}</div>${margin}${rate('scale')}`;
}
function msChainMetrics(r){
 const target=(key,unit)=>'<span>目标</span>'+msScopeValue(r,key,unit);
 const group=(key,label,main,reference,delta)=>`<div class="ms-summary-group" data-ms-group="${key}" role="group" aria-label="${label}">
  <div><span class="ms-scope-label">${label}</span><div class="ms-scope-number">${main}</div></div>
  <div class="ms-chain-side"><div class="ms-chain-reference">${reference}</div><div class="ms-scope-delta">${msMetricDelta(r,delta)}</div></div>
 </div>`;
 return group('gsv','实际 GSV',msScopeValue(r,'sale','万'),target('target','万'),'sale')
  +group('gsvRate','GSV 达成率',msScopeValue(r,'gsvRate'),msRateProgress(r,'gsv'),'gsv')
  +group('margin','实际利润率',msScopeValue(r,'actualMargin'),target('targetMargin'),'margin')
  +group('scaleRate','规模达成率',msScopeValue(r,'scaleRate'),msRateProgress(r,'scale'),'scale');
}
function msScopeOverview(r,id,company){
 const theme=company?null:msChainThemes[r.name];
 const colors=theme?` style="--ms-accent:${theme[0]};--ms-wash:${theme[1]}"`:'';
 const sku=msScopeMetricGroup('sku','SKU 总数',msScopeValue(r,'sku','个'));
 return `<header class="ms-scope-overview">
  <div class="ms-scope-heading"${colors}>${msScopeDecoration(theme)}<h3 id="${id}">${esc(r.name)}</h3>${sku}</div>
  <div class="ms-scope-metrics">${company?msCompanyMetrics(r):msChainMetrics(r)}</div>
 </header>`;
}
function msScopeTable(section,view){
 const brand=view==='brand',label=brand?'品牌':'平台',share=brand&&section.index>=0;
 const rows=brand?msScopeBrandRows(section.brand):section.platform;
 const headers=['分'+label,'实际 / 目标 GSV（万）',...(share?['GSV 占比']:[]),'GSV 达成率','实际 / 目标利润率','规模达成率'];
 const body=rows.map(r=>{
  const pair=(actual,target,unit='')=>`<strong>${msDisplay(actual,unit)}</strong><span class="ms-target"> / ${Number.isFinite(target)?esc(goalPrefix(unit?r.marginOp:r.gsvOp)):""}${msDisplay(target,unit)}</span>`;
  const cell=(key,main)=>`<td class="ms-${key}-cell"><div class="ms-row-value">${main}</div><small>${msMetricDelta(r,key)}</small></td>`;
  const name=r.name==='其他'?'其他品牌':r.name;
  return `<tr><th scope="row">${brand?msBrandLabel(name):msPlatformLabel(name)}</th>
   ${cell('sale',pair(r.sale,r.target))}
   ${share?'<td class="ms-brand-share-value">'+msPercent(msRatio(r.sale,section.summary.sale))+'</td>':''}
   ${cell('gsv','<strong class="ms-rate">'+msDisplay(r.gsvRate,'%')+'</strong>')}
   ${cell('margin',pair(r.actualMargin,r.targetMargin,'%'))}
   ${cell('scale',msRateProgress(r)+'<strong class="ms-rate">'+msDisplay(r.scaleRate,'%')+'</strong>')}
  </tr>`;
 }).join('');
 const table=msTable(headers,body,esc(section.summary.name)+' · '+label+'明细','ms-scope-table'+(share?' ms-with-share':''));
 return `<section class="ms-scope-breakdown" data-ms-breakdown-view="${view}" aria-label="${esc(section.summary.name+'分'+label)}">${table}</section>`;
}
// 类目图标色、底色、波纹色及图形。
const msChainThemes={
 '清洁':['#3873eb','#dfedff','#83c0ff','<path fill="currentColor" fill-opacity=".14" d="M6 22l3-5h11l1 5Z"/><path d="M3 24h18l-1.8-5.5a2 2 0 0 0-2-1.5H9.5a2.4 2.4 0 0 0-2 1L3 24Zm9-7 2-4m2.3-4.3 3.4-6.2H23M9 24l2-3m3 3 1-3"/><rect x="13" y="8" width="4.5" height="6.4" rx="1.4" fill="currentColor" fill-opacity=".22" transform="rotate(28 15 11)"/><path fill="currentColor" stroke="none" d="M6 3q.4 4 4 4-3.6.5-4 4-.5-3.6-4-4 3.6-.4 4-4m17 8q.3 3 3 3-2.7.4-3 3-.4-2.7-3-3 2.7-.3 3-3"/>'],
 '厨电':['#dc852b','#fff0dc','#ffbf64','<path fill="currentColor" fill-opacity=".14" d="M5 13h18v5a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5Z"/><path d="M3 12.5h22M6 10a11 9 0 0 1 16 0m-10-4V4.7a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V6M5 16H2m21 0h3m-17 0v2"/>'],
 '环境':['#0a968b','#e0f5f2','#70daca','<circle cx="14" cy="12" r="9.5" fill="currentColor" fill-opacity=".08"/><path d="M14 22v3m-5 0h10m-5-13c-7-6 8-9 0 0Zm0 0c9-2 4 12 0 0Zm0 0c-2 9-12-2 0 0Z" fill="currentColor" fill-opacity=".16"/>'],
 '个护&健康':['#815acb','#f1eaff','#b6a5fa','<path fill="currentColor" fill-opacity=".12" d="M14 24 4.5 14C-1 7 8 0 14 7c6-7 15 0 9.5 7L14 24Z"/><path d="M6 14h5l2-4 2.7 7 2.2-4h4"/>']};
const msChainWaves=Array.from({length:12},(_,i)=>'<path d="M40 '+(104+i*2)+'C125 '+(49+6*i)+' 160 '+(141-i*6)+' 215 '+(66-i*3)+'S270 0 305 '+(50-i*4)+'" opacity="'+(.48-.023*i)+'"/>').join('');
function msScopeDecoration(theme){
 if(theme){
  const [,,stroke,icon]=theme;
  return `<svg class="ms-chain-waves" viewBox="0 0 300 100" preserveAspectRatio="none" fill="none" stroke="${stroke}" stroke-width=".85" aria-hidden="true">${msChainWaves}</svg>
   <span class="ms-scope-art" aria-hidden="true"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></span>`;
 }
 const icon='<path d="M2 21h20M5 21V3h10v18M15 9h5v12M8 7h1m2 0h1m-4 4h1m2 0h1M8 15h1m2 0h1"/>';
 return `<span class="ms-scope-art" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${icon}</svg></span>`;
}
function msScopeSection(section){
 const {index,summary}=section,id='ms-scope-heading-'+(index+1);
 return `<section class="ms-scope-section ${index<0?'ms-company':'ms-chain'}" data-ms-section="${index}" aria-labelledby="${id}">
  ${msScopeOverview(summary,id,index<0)}
  <div class="ms-scope-tables" id="ms-breakdown-${index+1}">${msScopeTable(section,'brand')}${msScopeTable(section,'platform')}</div>
 </section>`;
}
function msSectionsMarkup(sections){
 return `<div class="ms-sections-host">${sections.map(msScopeSection).join('')}</div>`;
}
