
const numberFormatters=new Map();
// 只格式化金额目标，保留各页面的千分位习惯和原始计算精度。
function formatTargetAmount(value,grouped=false){
 if(!Number.isFinite(value))return '--';
 const text=fmt(Math.abs(value)<.005?0:value,2).replace(/\.?0{1,2}$/,'');
 return grouped?text:text.replaceAll(',','');
}
function fmt(n,d=0){let formatter=numberFormatters.get(d);if(!formatter){formatter=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});numberFormatters.set(d,formatter);}return formatter.format(Number(n));}
function formatSalesQuantity(value,unit=''){
 if(!Number.isFinite(value))return '--';
 const display=Math.abs(value)>10000?fmt(value/10000,1).replaceAll(',','')+'w':fmt(value);
 return display+unit;
}
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chains=filterCatalog.chainByIndex,brands=[...new Set(['海尔','创维','康佳','美的','苏泊尔',...sampleSpus.map(p=>p.brand)])],channels=filterCatalog.platforms,depts=['产品部','项目部','品质部','研发部','采购部'],types=['自研立项','选品立项','自研上品','选品上品','产品迭代','创新研发','产品下市','自选','自研','品质整改','创新项目'];
const config={green:brcNumber('lights.green'),yellow:brcNumber('lights.yellow'),low:20,high:60,profit:10,delay:brcNumber('lights.projectDelay'),returnGrowth:5,inventory:1.2};
let quarter=3,projectStatus='all',projectPage=1,lifeIndex=2,lifeView='chain',matrixTab='B',invView='chain',modalData=[],modalHeaders=[],activeRisk=0,aiTab=0,lastFocus=null,toastTimer,activeSales=-1,salesView='brand';
// 六个位置仅是旧演示计算的模板；所有名称都取SPU主表，不生成新产品。
const names=Array.from({length:4},(_,chain)=>{const pool=sampleSpus.filter(p=>p.chain===chain);return Array.from({length:6},(_,i)=>pool[i%pool.length].name)});
const people=['林悦','周铭','陈嘉','许宁','刘畅','唐琪','王磊','沈舟'];
const baseSales=[{sku:96,sale:3200,target:3500,profit:14.2,annual:14000,ytd:9250},{sku:78,sale:2450,target:3000,profit:10.4,annual:12000,ytd:6850},{sku:64,sale:1850,target:2000,profit:13.1,annual:8000,ytd:5100},{sku:48,sale:1150,target:1500,profit:12,annual:6000,ytd:2900}];
function totalSales(){const a=sales();return{name:'公司整体',sku:a.reduce((s,x)=>s+x.sku,0),sale:a.reduce((s,x)=>s+x.sale,0),target:a.reduce((s,x)=>s+x.target,0),profit:a.reduce((s,x)=>s+x.sale*x.profit,0)/a.reduce((s,x)=>s+x.sale,0),annual:a.reduce((s,x)=>s+x.annual,0),ytd:a.reduce((s,x)=>s+x.ytd,0)}}
function status(v){const tone=brcBandTone('attainment',v);return tone==='yellow'?'orange':tone}
function badge(v,label){const c=status(v);return `<span class="tag ${c}">${label||fmt(v,1)+'%'}</span>`}
function traffic(s){return `<span class="tag ${s==='红灯'?'red':s==='黄灯'?'orange':'green'}">● ${s}</span>`}
function projects(){return sampleProjectRows()}
function productRows(isNew){return sampleProductRows(isNew)}
function category(p){return p.sales>=config.high?(p.profit>=config.profit?'A':'B'):(p.profit>=config.profit?'C':'D')}
// 统一展示策略：类目/季品保留数据和筛选，明细表不重复为独立列；首列分组名称保留。
// 兼容旧表：把原分级单元格移入产品身份，不改变其分级值。
function tableInlineProductGrade(cell,gradeCell){
 const template=document.createElement('template'),grade=document.createElement('span');
 template.innerHTML=String(gradeCell??'');const text=template.content.textContent.trim();
 if(!text||text==='待分级')return String(cell??'');
 grade.className='product-grade-label';grade.dataset.productGrade=/^[SABCD]/.test(text)?text[0]:'unrated';
 grade.textContent=text;grade.setAttribute('aria-label','产品分级：'+text);
 template.innerHTML=String(cell??'');let line=template.content.querySelector('.product-name-line');
 if(!line){
  const name=template.content.querySelector('.prodname strong,.dp-product b,.rp-identity b,strong,b');
  line=document.createElement('span');line.className='product-name-line';
  if(name){name.before(line);line.append(name);while(line.nextElementSibling?.matches('.rp-platform-mark,.channel-icon'))line.append(line.nextElementSibling)}
  else{line.append(...template.content.childNodes);template.content.append(line)}
 }
 line.append(grade);return template.innerHTML;
}
function table(headers,rows,cls=''){
 const plain=header=>String(header).replace(/<[^>]*>/g,'').trim(),gradeIndex=headers.findIndex(header=>/^(?:产品分级|产品等级)$/.test(plain(header)));
 const columns=headers.flatMap((header,index)=>index>0&&/^(?:季品|链群|所属链群|产品链群|产品分级|产品等级)$/.test(plain(header))?[]:[index]);
 rows=rows.map(original=>{
  const row=[...original];
  if(gradeIndex>0){
   let identity=row.findIndex((cell,index)=>index!==gradeIndex&&/class=["'][^"']*(?:prodname|dp-product|rp-identity)/.test(String(cell)));
   if(identity<0)identity=headers.findIndex((header,index)=>index!==gradeIndex&&/(?:产品|SPU|SKU)/.test(plain(header)));
   if(identity<0)identity=0;row[identity]=tableInlineProductGrade(row[identity],row[gradeIndex]);
  }
  return columns.map(index=>row[index]);
 });headers=columns.map(index=>headers[index]);
 return `<table class="${cls}"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):`<tr><td colspan="${headers.length}" class="empty">暂无符合条件的数据</td></tr>`}</tbody></table>`}
function titleProduct(p,{showBrand=true,showNew=false,subtitle,gradeMarkup=''}={}){return `<div class="prodname">${showNew?productThumbnail(p.name,p.image,true):riskThumbnail(p.name)}<div>${gradeMarkup?'<div class="product-name-line"><strong>'+p.name+'</strong>'+gradeMarkup+'</div>':'<strong>'+p.name+'</strong>'}<small>${subtitle!=null?esc(subtitle):(p.spuCode?'SPU码：'+esc(p.spuCode):'型号：'+esc(p.model||'—'))+(showBrand?' · '+esc(p.brand):'')}</small></div></div>`}
function spark(i=0){let points=Array.from({length:22},(_,k)=>`${k*10},${25-Math.sin(k*.8+i)*5-k*.5}`).join(' ');return `<svg class="spark" viewBox="0 0 210 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points} 210,32 0,32" fill="#eef1ff" stroke="none"/><polyline points="${points}" fill="none" stroke="#8594ff" stroke-width="1.5"/></svg>`}
function toast(t){$('#toast').textContent=t;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,Math.min(10000,Math.max(3200,String(t).split('\n').length*900)))}
function downloadCsv(headers,rows,name){const cell=x=>'"'+String(x??'').replace(/<[^>]*>/g,'').replace(/^[=+@-]/,"'" ).replace(/"/g,'""')+'"';const blob=new Blob(['\ufeff'+[headers,...rows].map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
let modalLayoutFrame=0;
function openModal(title,body,drawer=false,sub=''){
 const overlay=$('#overlay'),content=$('#dialogbody'),firstOpen=overlay.hidden;
 if(firstOpen)lastFocus=document.activeElement;
 $('#dialog').classList.toggle('drawer',drawer);
 $('#dialogtitle').textContent=title;
 $('#dialogsub').textContent=sub;
 content.innerHTML=body;
 $('#dialogactions').innerHTML='<button class="btn small" id="modalclose">关闭</button>';
 $('#modalclose').onclick=closeModal;
 overlay.hidden=false;
 document.body.style.overflow='hidden';
 cancelAnimationFrame(modalLayoutFrame);
 const finishLayout=()=>{
  modalLayoutFrame=0;
  if(overlay.hidden)return;
  content.scrollTop=0;
  if(!firstOpen||!overlay.contains(document.activeElement))$('#close').focus({preventScroll:true});
 };
 // 首次打开时等列表、标签和公共控件写完，再定位滚动与焦点。
 if(firstOpen)modalLayoutFrame=requestAnimationFrame(finishLayout);
 else finishLayout();
}
function closeModal(){
 cancelAnimationFrame(modalLayoutFrame);modalLayoutFrame=0;
 $('#overlay').hidden=true;
 document.body.style.overflow='';
 lastFocus?.focus({preventScroll:true});
}

const riskTitles=['高危品质风险榜','高危劣质店铺榜','高危亏损产品榜','库存风险榜','高危滞销产品榜','高危延期项目榜','高危退货恶化榜'];
function riskRows(k){if(k===0)return sampleQualityCatalog();if(k===5)return projects().filter(p=>p.delay>config.delay).sort((a,b)=>b.delay-a.delay).map(p=>({...p,value:p.delay+' 天',metric:p.delay,desc:p.stage}));return Array.from({length:8},(_,i)=>{const ci=(i+k)%4,p={id:i,name:k===1?brands[i%5]+['生活电器旗舰店','家电专营店'][i%2]:names[ci][i%6],model:['CL','KT','EN','HC'][ci]+'-'+(101+i),chain:ci,brand:brands[i%5],channel:channels[i%channels.length],owner:people[i%8],metric:0};const f=snapshotFactor();const val=[((18.2-i*1.2)*f).toFixed(1)+'%',(3.2+i*.08+(1-f)*.25).toFixed(2)+' 分',((12.8-i*1.1)*f).toFixed(1)+' 万',Math.round((268-i*23)*f)+' 万',Math.round((156-i*13)*f)+' 万','',((28.6-i*2.1)*f).toFixed(1)+'%'][k];return{...p,...(k===1?{}:sampleSpuIdentity(ci,Math.floor(i/4),false)),value:val,metric:parseFloat(val),desc:[i===0?'平台处罚 · 一票置顶':'高退货 / 差评','违规扣分 / 流量下滑','当月毛利为负','库龄 >90 天且近30天无动销',i<4?'两季品 · 优先处置':'四季品 · 动销不足','','退货率环比增长'][k]}})}
function renderRisks(){$('#riskrail').innerHTML=riskTitles.map((t,k)=>{const rows=riskRows(k);return `<article class="riskcard"><div class="rhead"><h3><i class="riskbadge"></i>${t}</h3><button class="link" data-risk="${k}">全部 ${rows.length} ›</button></div><div class="riskfoot" style="margin:0 0 3px"><span>风险对象</span><span>${['差评率','店铺评分','月度亏损金额','库存总金额','滞销积压金额','延迟天数','退货率环比增长率'][k]}</span></div>${rows.slice(0,6).map((p,i)=>`<button class="riskline" data-riskitem="${k},${p.id}"><span class="rank ${i<3?'top':''}">${String(i+1).padStart(2,'0')}</span>${riskThumbnail(p.name,k===1)}<span class="rname" title="${esc(p.name)}">${p.name}</span><span class="rvalue">${p.value}</span></button>`).join('')}</article>`}).join('')}
function openRisk(k){activeRisk=k;let rows=riskRows(k);const labels=['差评率','店铺评分','月度亏损金额','库存总金额','滞销积压金额','延迟天数','退货率环比增长率'];openModal(riskTitles[k]+' · 完整榜单',`<div class="contextstrip"><span class="note">${['平台处罚优先，其余按综合风险排序','违规清店风险优先，评分辅助判断','月度亏损金额 > 3 万元','展示库存金额，榜单按呆滞金额及周转异常排序','近30天销售额 < 1 万元，积压 > 10 万元；两季品优先','延迟天数 > '+config.delay+' 天','近30天销售额 ≥ 5 万元，环比增长率 > '+config.returnGrowth+'%'][k]}</span><select id="risksort" aria-label="风险排序"><option value="default">默认风险排序</option><option value="desc">${labels[k]}从高到低</option><option value="asc">${labels[k]}从低到高</option></select></div><div id="riskfull" class="tablewrap"></div>`);function fill(order){let a=[...rows];if(order!=='default')a.sort((a,b)=>order==='desc'?b.metric-a.metric:a.metric-b.metric);$('#riskfull').innerHTML=table(['排名',k===1?'店铺名称':'产品 / 项目','所属链群',labels[k],'风险原因','责任人','操作'],a.map((p,i)=>[i+1,`<span class="risk-product-name">${riskThumbnail(p.name,k===1)}${esc(p.name)}</span>`,chains[p.chain],`<span class="red">${p.value}</span>`,p.desc,p.owner,`<button class="link" data-riskitem="${k},${p.id}">查看详情</button>`]));modalData=a.map((p,i)=>[i+1,p.name,chains[p.chain],p.value,p.desc,p.owner])}fill('default');$('#risksort').onchange=e=>fill(e.target.value)}
function riskDetail(k,id){const p=riskRows(k).find(p=>p.id===id);if(k===5){projectDetail(p.id);return}const labels=['差评率','店铺评分','月度亏损金额','库存总金额','滞销积压金额','','退货率环比增长率'];openModal(p.name+' · 风险详情',`<div class="detailgrid">${[['型号',p.model],['所属链群',chains[p.chain]],['所属品牌',p.brand],['销售渠道',p.channel],['核心指标',labels[k]+' '+p.value],['风险等级','高危'],['责任人',p.owner],['风险原因',p.desc]].map(([a,b])=>`<div class="detailitem"><small>${a}</small>${b}</div>`).join('')}</div><div class="aitext"><h3>建议处理方向</h3><p>${['优先核实平台处罚，复盘退货与差评原因，对高频故障安排品质复测。','复核违规记录并安排申诉，拆分流量来源，跟踪店铺体验分修复。','拆解采购、平台、物流及退货损耗成本，评估调价与降本空间。','按库龄及近30天动销复核呆滞库存，形成渠道调拨与清库方案。','季节性产品优先评估清库窗口，测算折扣后的利润与库存回收。','','对比相邻周期发货和退货数量，确认波动来源，排查品质与物流异常。'][k]}</p><p class="source">证据来源：模拟${['品质风险台账','店铺运营月报','财务毛利台账','库存库龄台账','产品动销台账','','退货台账'][k]} · ${dateBack(0)}</p></div><div class="notice">这是设计示例，AI 建议需人工复核；任务草稿仅保存在当前浏览器。</div>`);$('#dialogactions').insertAdjacentHTML('afterbegin',`<button class="btn primary small" id="riskdraft">生成整改草稿</button>`);$('#riskdraft').onclick=()=>draft(p.name+'风险整改',p.owner)}
const aiLabels=['核心卡点','工作偏差','优先工作','资源调配'];
const aiContent=[[
['P0 · 厨电 / 采购部','海尔1.2升多功能破壁豆浆机核心物料资质复审未完成，影响样机交付及后续量产排期。建议采购部在 2 个工作日内完成复审并确认替代供应商。','采购日报、项目卡点台账 · 责任人：周铭'],['P1 · 清洁 / 研发部','洗地机测试版本交付滞后，品质复测与上品计划出现依赖阻塞。建议明确版本冻结时间并预留测试窗口。','研发日报、跨链协同记录 · 责任人：林悦'],['26 项高风险卡点','高危 12 项、中风险 14 项；以项目为单位去重，同一项目保留主要卡点。','模拟项目台账 · 按当前所选截止日项目快照']],
[['流程遗漏 · 3 项','部分立项缺少竞品与成本评估附件，建议产品部完成材料补齐后再推进评审。','立项资料检查记录'],['重心错位 2 项 · 资源浪费 1 项','研发资源集中于常规迭代，优先项目缺少测试支持；建议复核本周资源投入。','部门日报、人员排期记录'],['协同漏洞 · 4 项','跨链交付事项存在未回复与逾期，建议在周例会上确定单一责任人和闭环时限。','跨链协同台账、会议纪要']],
[['P0 · 完成核心物料资质复审','责任人：周铭 / 采购部。明日关键行动：确认补充材料、完成复核、给出可执行交付日期。','关联：海尔1.2升多功能破壁豆浆机 / KT-102'],['P0 · 洗地机关键测试闭环','责任人：林悦 / 研发部。明日关键行动：冻结测试版本，安排品质复测，确认上品风险。','关联：苏泊尔洗地机EWV-M22 / CL-105'],['P1 · 制定季节性产品库存处置方案','责任人：陈嘉 / 产品部。本周工作：按渠道复核积压库存，测算促销及调拨成本。','库存月报、滞销产品台账']],
[['R001 · 研发人力调配建议','建议评估从环境临时抽调 1 位工程师支持厨电两周。调配可能影响环境常规迭代，需双方部长确认后执行。','资源排期表、跨链协同记录'],['R002 · 品质检测窗口建议','建议为高危整改产品预留复测窗口，调整低优先级样品送检顺序。需品质部评估资质与检测能力。','检测排期、红灯项目台账'],['R003 · 备用供应商导入建议','建议对现有储备供应商安排并行小样验证，缓解单一物料供应风险。费用与采购份额需采购部确认。','供应商池、核心物料风险清单']]];
function openAI(tab=0){aiTab=tab;const selectedPeriod=copyPeriod(periodFor('ai'));const key='pc-ai-v2-'+periodKey(selectedPeriod)+'-'+tab;let edited='';try{edited=localStorage.getItem(key)||''}catch{}openModal('全局 AI 总诊断',`<div class="tabs">${aiLabels.map((x,i)=>`<button data-ai="${i}" class="${i===tab?'active':''}">${x}</button>`).join('')}</div><div class="notice">示例诊断 · 复盘范围见顶部日期；历史工作项仅供回溯，AI 建议须人工确认。</div><div id="aireport">${edited?`<div class="aitext"><h3>人工复核版本</h3><p style="white-space:pre-wrap">${esc(edited)}</p><p class="source">已保存在当前浏览器 · 原始示例证据来源见编辑日志</p></div>`:aiContent[tab].map((x,i)=>`<article class="aitext"><h3>${x[0]}</h3><p>${x[1]}</p><p class="source">证据来源：${x[2]}</p>${tab===2?`<button class="link" data-draft="${esc(x[0])}">生成工作草稿 →</button>`:''}</article>`).join('')}</div><button class="link" id="editai">✎ 人工复核编辑</button><button class="link" id="ailogs" style="margin-left:15px">查看编辑日志</button>`,true,'演示生成时间：'+dateBack(0)+' 09:00');$('#editai').onclick=()=>{const before=edited||aiContent[tab].map(x=>x[0]+'\n'+x[1]+'\n证据来源：'+x[2]).join('\n\n');$('#aireport').innerHTML=`<textarea id="edittext" aria-label="人工编辑诊断内容">${esc(before)}</textarea><button class="btn primary small" id="saveedit" style="margin:12px 0">保存到本地并留痕</button>`;$('#saveedit').onclick=()=>{try{let after=$('#edittext').value;localStorage.setItem(key,after);let logs=JSON.parse(localStorage.getItem('pc-ai-logs')||'[]');logs.push({人:'演示负责人',时间:new Date().toLocaleString(),周期:periodLabel(selectedPeriod),类型:aiLabels[tab],修改前:before,修改后:after});localStorage.setItem('pc-ai-logs',JSON.stringify(logs));openAI(tab);toast('已保存本地复核版本及编辑日志')}catch{toast('浏览器未允许本地存储，未保存')}}};$('#ailogs').onclick=()=>{let logs=[];try{logs=JSON.parse(localStorage.getItem('pc-ai-logs')||'[]')}catch{}openModal('AI 编辑日志',logs.length?logs.map(l=>`<div class="aitext"><h3>${esc(l.类型)} · ${esc(l.时间)}</h3><p>操作人：${esc(l.人)} · ${esc(l.周期||('Q'+l.季度))}</p><details><summary>修改前后内容</summary><p style="white-space:pre-wrap">修改前：${esc(l.修改前)}\n\n修改后：${esc(l.修改后)}</p></details></div>`).join(''):'<div class="empty">暂无编辑记录</div>',true)}}
