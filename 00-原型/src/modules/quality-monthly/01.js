

// Monthly quality rules; trend dates remain independently selectable.
const qrbPlatforms=['抖音','京东','天猫','拼多多'],qrbRawObservation=qrObservation,qrbCache=new Map();
let qrbTargets={};try{qrbTargets=JSON.parse(localStorage.getItem('quality-return-targets-reference-20261010')||'{}')}catch(_){}
if(!qrbTargets||Array.isArray(qrbTargets)||typeof qrbTargets!=='object')qrbTargets={};
function qrbTarget(p,platform){return qrbReturnTargets(p,platform).returnTarget}
// 品质预警比较两期比率的相对增长。
function qrbReturnDecision(orders,rate,previousRate,supported,context={}){const metrics={...context,orders,returnDelta:periodRateGrowth(rate,previousRate)};return !!supported&&brcResultMatch('quality-return',metrics)}
// 品质风险共用一个条件组，保留旧版“（总退增长且订单达标）或进线增长”的优先级。
function qrbQualityDecision(current,previous,supported=true){
 const contactDelta=periodRateGrowth(current.contactRate,previous.contactRate),metrics={orders:supported?current.orders:null,returnDelta:supported?periodRateGrowth(current.returnRate,previous.returnRate):null,contactDelta,value:contactDelta};
 const hit=brcResultMatch('quality-risk',metrics);
 return {hit,returnHit:hit&&supported&&brcResultMatch('quality-return',metrics),contactHit:hit&&brcResultKeyActive('quality-risk','quality.contactDelta')&&brcMatch('quality.contactDelta',contactDelta,metrics)};
}
function qrbMonthData(p,platform,start,end){
 const raw=qrbRawObservation(p,platform,start,end),seed=p.id+qrPlatforms.indexOf(platform);
 const profile=seed%6,lowSample=profile===4&&p.id%2===0;
 const totals={orders:0,sales:0,returned:0,received:0,contacts:0,qualityContacts:0,experienceContacts:0};
 const fields=Object.keys(totals);
 const points=raw.points.map(day=>{
  const month=+day.date.slice(5,7),dailyFactor=profile===0||profile===2?1+((month-1)%3)*.5:1;
  const orders=lowSample?2:day.orders,sales=lowSample?3:day.sales,dateSeed=seed+Number(day.date.slice(8));
  const returned=Math.min(sales,Math.round(lowSample?day.returnRate/100*sales:day.returned*(profile<3&&day.date>='2026-10-01'?1.8:1)));
  const contacts=Math.min(sales,Math.round((lowSample?day.contacts/day.sales*sales:day.contacts)*dailyFactor));
  const received=Math.min(returned,Math.round(returned*(.62+(dateSeed%5)*.06)));
  const point={...day,orders,sales,returned,received,contacts,...qrbContactSplit(contacts,dateSeed)};
  for(const field of fields)totals[field]+=point[field];
  return point;
 });
 const {orders,sales,returned,received,contacts,qualityContacts,experienceContacts}=totals;
 const contactRate=count=>sales?qrRate(count,sales):null;
 return {points,reviews:raw.reviews,bad:raw.bad,badRate:raw.badRate,orders,sales,returned,received,
  receivedRate:qrRate(received,sales),contacts,qualityContacts,experienceContacts,
  contactRate:contactRate(contacts),qualityContactRate:contactRate(qualityContacts),experienceContactRate:contactRate(experienceContacts),returnRate:qrRate(returned,sales)};
}
function qrbMonthly(p,platform,end,start=riskRange().start){
 const target=qrbTarget(p,platform),key=(p.spuId||p.model)+'|'+platform+'|'+start+'|'+end+'|'+target;
 if(qrbCache.has(key))return qrbCache.get(key);
 const {previousStart,previousEnd}=riskRange(start,end),current=qrbMonthData(p,platform,start,end),previous=qrbMonthData(p,platform,previousStart,previousEnd),contact=qrbContactDecision(current.contactRate,previous.contactRate),supported=qrbPlatforms.includes(platform),seed=p.id*19+qrPlatforms.indexOf(platform)*31,profile=(p.id+qrPlatforms.indexOf(platform))%6,events=[];
 if(supported&&profile<3)for(let month=start.slice(0,7);month<=end.slice(0,7);month=riskMonthShift(month,1)){
  for(const [type,hit,day,amount] of [['资金冻结',seed%19===0,5,3000+seed%9*1000],['下架',seed%17===0,11,0],['罚款',seed%11===0,14,1000+seed%7*1000],['掉权',seed%23===0,9,0]]){
   const date=month+'-'+String(day).padStart(2,'0');if(hit&&date>=start&&date<=end)events.push({type,date,amount,reasonType:'quality',source:'demo'});
  }
 }
 events.push(...qrbProductQualitySamples(p,platform,start,end));
 const {returnHit,contactHit}=qrbQualityDecision(current,previous,supported),penaltyHit=events.length>0,risks=[...(penaltyHit?['平台处罚']:[]),...(returnHit?['总退环比恶化']:[]),...(contactHit?['进线率环比恶化']:[])],data={start,end,previousStart,previousEnd,current,previous,contactGrowth:contact.growth,contactHit,target,threshold:previous.returnRate>0?previous.returnRate*(1+brcNumber('quality.returnDelta')/100):null,supported,returnHit,penaltyHit,events,risks};
 qrbCache.set(key,data);return data;
}

function qrbGrowth(m){return periodRateGrowthText(m.contactGrowth)}
function qrbMetric(o,key,tone=''){
 const m=o.monthly,c=m.current[key],prev=m.previous[key];
 const growth=periodRateGrowth(c,prev),color=growth===null||growth===0?'muted':growth>0?'red':'green';
 const comparison='环比 '+periodRateGrowthText(growth);
 return `<div class="qrb-rate" data-qrb-metric="${key}"><b class="${tone}">${Number.isFinite(c)?fmt(c,1)+'%':'--'}</b><small class="qrb-mom ${color}">${comparison}</small></div>`;
}
function qrbRules(){return '按产品SPU×渠道/平台独立判定。总进线率＝本期品质问题与体验问题进线工单数之和÷本期销售数；环比增长率＝（本期比率－上期比率）÷上期比率×100%。上期为0或任一期缺失时显示—。进线率环比增长率'+brcDescribe('quality.contactDelta')+'作为组内进线条件。本期截至所选结束日期，上期取紧邻的等长区间。抖音、京东、天猫、拼多多：每个SPU、每个平台可独立设置目标退货率；当期'+brcResultText('quality-risk')+'触发品质预警；总退货率＝退货件数÷销售件数。上述四个平台本期发生至少1次资金冻结、下架、掉权或罚款直接红灯。快手、视频号执行进线环比规则，退货和处罚阈值尚未配置，不套用其他平台阈值。已收退货率＝消费者签收后退货件数÷同期销售件数；高差评按差评率≥8%标识，仅展示风险类型，不单独入榜。P1表示已发生平台处罚事件，类型包括平台处罚、资金冻结、链接下架、掉权；其他类型为高退货、高差评。当前业务明细、处罚事件和默认目标均为演示数据，目标配置仅保存至当前浏览器。'}
qrWindow=function(){const {start,end}=riskRange();return{start,end}};
qrObservation=function(p,platform,start,end){
 const row=qrbRawObservation(p,platform,start,end,false),monthly=qrbMonthly(p,platform,end,start);
 // 保留 points 的惰性读取，风险榜和诊断只取汇总时无需展开逐日趋势。
 Object.defineProperties(row,Object.getOwnPropertyDescriptors(monthly.current));
 return Object.assign(row,{monthly,risks:monthly.risks,penalty:monthly.penaltyHit,
  offShelf:monthly.events.some(event=>event.type==='下架'),
  platformCause:monthly.penaltyHit?'本期发生平台处罚，直接红灯':monthly.risks.length?'已触发本期品质预警规则，需核实业务凭证':'当前未命中已配置预警规则',
  score:(monthly.penaltyHit?1000:0)+(monthly.returnHit?100:0)+(monthly.contactHit?50:0)+monthly.current.returnRate});
};
qrRows=function(platform=qrState.platform,start=qrWindow().start,end=qrWindow().end){return qrCatalog().flatMap(p=>(platform==='all'?qrPlatforms:[platform]).map(c=>{const o=qrObservation(p,c,start,end);return{...o,...o.monthly.current}})).filter(o=>o.risks.length).sort((a,b)=>b.score-a.score||a.id-b.id||qrPlatforms.indexOf(a.platform)-qrPlatforms.indexOf(b.platform))};
function qrbRiskTypes(o){const m=o.monthly,types=[];if(m.events.some(e=>e.type==='罚款'||e.type==='平台处罚'))types.push('平台处罚');if(m.events.some(e=>e.type==='资金冻结'))types.push('资金冻结');if(m.events.some(e=>e.type==='下架'))types.push('链接下架');if(m.events.some(e=>e.type==='掉权'))types.push('掉权');if(m.returnHit)types.push('高退货');if(o.badRate>=8)types.push('高差评');return types;}
qrPenaltyLevel=function(o){const types=qrbRiskTypes(o);return {label:(o.monthly.penaltyHit?'P1 · ':'')+(types.join('、')||'—'),color:types.length?'red':'neutral'}};
const qrbOriginalCard=qrCard;qrCard=function(){return qrbOriginalCard().replace('近30天 · 进线率','本期 · 进线率')};
function qrbBusinessPanel(o){const m=o.monthly;return `<section class="qrb-business"><div class="qrb-heading"><h3>${o.platform} · 本期业务数据与预警判定</h3><button class="btn small" id="qrb-config">配置总退货率目标</button></div><p class="note">本期 ${m.start} — ${m.end}　对比上期 ${m.previousStart} — ${m.previousEnd}</p><div class="qrb-grid"><article><h4>进线率环比</h4><p>本期产品问题进线 <b>${m.current.contacts}</b> / 销售 <b>${formatSalesQuantity(m.current.sales)}</b></p><p>上期产品问题进线 <b>${m.previous.contacts}</b> / 销售 <b>${formatSalesQuantity(m.previous.sales)}</b></p><p>本期 ${fmt(m.current.contactRate,1)}% · 上期 ${fmt(m.previous.contactRate,1)}%</p><strong class="${m.contactHit?'red':'green'}">${qrbGrowth(m)}</strong><small>品质预警条件：${esc(brcResultText('quality-risk'))}</small><span class="tag ${m.contactHit?'red':'green'}">${m.contactHit?'命中':'未命中'}</span></article><article><h4>总退货率环比</h4><p>有效订单 <b>${m.current.orders}</b> 单 · ${brcMatch('quality.orders',m.current.orders)?'样本条件命中':'样本条件未命中'}</p><p>退货 <b>${m.current.returned}</b> / 销售 <b>${formatSalesQuantity(m.current.sales)}</b> 件</p><p>${m.supported?'上期总退 '+upPercent(m.previous.returnRate)+' · 环比增长率 '+periodRateGrowthText(periodRateGrowth(m.current.returnRate,m.previous.returnRate),'--'):'该平台退货预警规则待配置'}</p><strong class="${m.returnHit?'red':'green'}">${fmt(m.current.returnRate,1)}%</strong><small>${esc(brcResultText('quality-risk'))}</small><span class="tag ${m.returnHit?'red':m.supported?'green':'orange'}">${m.returnHit?'命中':m.supported?'未命中':'未配置'}</span></article><article><h4>平台处罚 · 直接红灯</h4><p>${m.supported?'本期处罚事件 '+m.events.length+' 次':'该平台处罚规则待配置'}</p>${m.events.map(e=>`<p class="red">${e.date} · ${e.type}${e.amount?' · '+fmt(e.amount)+' 元':''}</p>`).join('')||'<p class="muted">当前无已配置规则下的处罚事件</p>'}<strong class="${m.penaltyHit?'red':'green'}">${m.penaltyHit?'红灯':m.supported?'未命中':'未配置'}</strong><small>本期资金冻结 / 下架 / 掉权 / 罚款任一≥1次</small></article></div></section>`}
function qrbConfig(product=null){const catalog=qrCatalog(),fromDetail=!!product;let selected=product||catalog[0];if(!selected)return;qrPreserve();openModal('总退货率目标配置',`<div class="qrb-target-form"><label>产品 SPU<select id="qrb-product">${catalog.map(p=>`<option value="${p.id}" ${p.id===selected.id?'selected':''}>${esc(p.name)} · ${p.model}</option>`).join('')}</select></label><p class="note">每个产品、平台独立设置退货偏差目标；品质预警按${esc(brcResultText('quality-return'))}判定。</p><form id="qrb-target-form"><div id="qrb-target-inputs"></div><p class="red" id="qrb-target-error" role="alert"></p></form></div>`);const fill=()=>{$('#qrb-target-inputs').innerHTML=qrbPlatforms.map(platform=>`<label>${platform}<span><input type="number" required min="0" max="100" step="0.01" data-qrb-target="${platform}" value="${qrbTarget(selected,platform)}"> %</span></label>`).join('')};fill();$('#qrb-product').onchange=e=>{selected=catalog.find(p=>p.id===+e.target.value);fill()};const back=(refresh=false)=>{const render=()=>fromDetail?withPeriod('risk',qrRenderDetail):withPeriod('risk',qrOpenList);if(drawerFrames.length)drawerReturn(refresh?render:null);else drawerReplace(render)};$('#dialogactions').innerHTML='<button class="btn" id="qrb-cancel">取消</button><button class="btn primary" type="submit" form="qrb-target-form">保存</button>';$('#qrb-cancel').onclick=()=>back();$('#qrb-target-form').onsubmit=e=>{e.preventDefault();const next={...qrbTargets};for(const input of $$('[data-qrb-target]')){const n=Number(input.value);if(input.value===''||!Number.isFinite(n)||n<0||n>100){$('#qrb-target-error').textContent='目标退货率需为0至100之间的有效百分比。';return}next[(selected.spuId||selected.model)+'|'+input.dataset.qrbTarget]=n}try{localStorage.setItem('quality-return-targets-reference-20261010',JSON.stringify(next))}catch(_){$('#qrb-target-error').textContent='本地保存失败，请检查浏览器存储。';return}qrbTargets=next;qrbCache.clear();window.dispatchEvent(new Event('quality-return-targets-updated'));qrState.listPage=1;renderRisks();back(true);toast('目标已保存')};}
qrOpenList=function(){openModal('高危品质风险榜 · 完整榜单',`<div class="qr-list-tools"><label>平台 <select id="qr-list-platform">${qrPlatformOptions(qrState.platform)}</select></label><label>排序 <select id="qr-list-sort"><option value="risk">平台处罚红灯优先</option><option value="bad">差评率从高到低</option><option value="returns">退货率从高到低</option><option value="contact">进线率从高到低</option></select></label><span class="note">本期 ${qrWindow().start} — ${qrWindow().end}</span><button class="btn small" id="qrb-list-config">配置总退货率目标</button></div><div id="qr-list-table" class="qrb-list-table"></div><details class="qr-rules"><summary>指标口径</summary><p>${qrbRules()}</p></details>`,false,'按产品 SPU × 渠道 / 平台展示');
 const fill=()=>withPeriod('risk',()=>{const rows=qrRows(),sortKey={contact:'contactRate',returns:'returnRate',bad:'badRate'}[qrState.sort];if(sortKey)rows.sort((a,b)=>sortKey==='badRate'?b.badRate-a.badRate:b.monthly.current[sortKey]-a.monthly.current[sortKey]);const pages=Math.max(1,Math.ceil(rows.length/listPageSize('qr-list-table',20)));qrState.listPage=Math.max(1,Math.min(qrState.listPage,pages));const heads=['序号','产品名称/型号','所属渠道','总退货率','总退货率目标','已收退货率','本期进线率','差评率','平台处罚风险等级','操作'];$('#qr-list-table').innerHTML=rows.length?table(heads,rows.slice((qrState.listPage-1)*listPageSize('qr-list-table',20),qrState.listPage*listPageSize('qr-list-table',20)).map((o,i)=>{const m=o.monthly,penalty=qrPenaltyLevel(o);return[(qrState.listPage-1)*listPageSize('qr-list-table',20)+i+1,`<div class="qrb-list-product">${riskThumbnail(o.name)}<div><b>${esc(o.name)}</b><small>${esc(o.model)}</small></div></div>`,o.platform,qrbMetric(o,'returnRate',m.returnHit?'red':''),m.supported?fmt(m.target,1)+'%':'未配置',qrbMetric(o,'receivedRate'),qrbMetric(o,'contactRate',m.contactHit?'red':''),`<b class="${m.current.badRate>=8?'red':''}">${fmt(m.current.badRate,1)}%</b>`,`<span class="tag ${penalty.color}">${penalty.label}</span>`,`<button class="link" data-qr-detail="${o.key}">查看详情</button>`]})):'<div class="empty">当前平台暂无命中已配置规则的产品</div>';$('#qr-list-table').insertAdjacentHTML('beforeend',listPager(rows.length,qrState.listPage,listPageSize('qr-list-table',20)));bindListPager($('#qr-list-table'),next=>{qrState.listPage=next;fill()});});$('#qrb-list-config').onclick=()=>withPeriod('risk',()=>qrbConfig());$('#qr-list-sort').value=qrState.sort;$('#qr-list-sort').onchange=e=>{qrState.sort=e.target.value;qrState.listPage=1;fill()};$('#qr-list-platform').onchange=e=>{qrState.platform=e.target.value;qrState.listPage=1;renderRisks();fill()};fill();};
qrAnalysis=function(o){const m=o.monthly;return `${o.platform}：本期产品问题进线 ${m.current.contacts} / 销售 ${formatSalesQuantity(m.current.sales)}，进线率 ${fmt(m.current.contactRate,1)}%；上期 ${fmt(m.previous.contactRate,1)}%，环比 ${qrbGrowth(m)}。有效订单 ${m.current.orders} 单，总退货率 ${fmt(m.current.returnRate,1)}%；${m.supported?'目标 '+fmt(m.target,1)+'%；预警条件：'+brcResultText('quality-return')+'。':'本平台退货规则未配置。'}${m.penaltyHit?'本期发生 '+m.events.map(e=>e.type).join('、')+'，直接红灯。':''}${m.risks.length?'命中：'+m.risks.join('、')+'。需核对订单、进线工单和处罚凭证后落实处置。':'当前未命中已配置规则，保持监测。'}`};
const qrbPreviousPlan=qrPlan;qrPlan=function(o){return qrAnalysis(o)+'\n\n'+qrbPreviousPlan(o)};
const qrbPreviousNotify=qrNotify;qrNotify=function(v,o){return qrbPreviousNotify(v,o)+'\n\n本期判定数据：\n'+qrAnalysis(o)};
