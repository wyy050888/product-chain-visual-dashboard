// 两张图各自在同一尺度上比较 GSV，占比与利润率按分汇总后计算。
function nspDistributionMetrics(facts){
 const sum=key=>facts.length&&facts.every(f=>Number.isFinite(f[key]))?facts.reduce((total,f)=>total+f[key],0):null;
 const gsv=sum('gsvCents'),profit=sum('profitCents');
 return {gsv,margin:gsv>0&&profit!==null?profit/gsv*100:null};
}
function nspDistributionChart(items,byPrice){
 const kind=byPrice?'price':'channel',title=byPrice?'新品价格带分布':'各平台新品 GSV 与利润率';
 const total=items.reduce((sum,item)=>sum+(item.gsv??0),0);
 const max=Math.max(1,...items.map(item=>item.gsv??0));
 const rows=items.map(({key,name,gsv,margin,count})=>{
  const amount=gsv===null?'—':fmt(gsv/1000000,1)+'万';
  const share=gsv!==null&&total>0?upPercent(gsv/total*100):'—';
  const rate=margin===null?'—':upPercent(margin);
  const ratio=Math.max(0,gsv??0)/max;
  const number=byPrice?`<strong>${count?fmt(count)+'<small>个</small>':'—'}</strong>`:'';
  const info=byPrice?(count?'，新品数 '+count+' 个':'，暂无产品'):'';
  const label=esc(name+info+'，GSV '+amount+'，占比 '+share+'，利润率 '+rate);
  const content=`<span class="nsp-distribution-name">${byPrice?esc(name):nspChannelIcon(name)+'<span>'+esc(name)+'</span>'}</span>
   <span class="nsp-gsv-track"><i style="--ratio:${ratio}"></i><span class="nsp-gsv-text"><b data-nsp-${kind}-gsv>${amount}</b></span>${byPrice&&!count?'<span class="nsp-price-empty">暂无产品</span>':''}</span>
   <span data-nsp-${kind}-share>${share}</span>
   ${number}<span data-nsp-${kind}-margin class="nsp-distribution-rate${margin===null?' missing':margin<0?' negative':''}">${rate}</span>`;
  if(!key)return `<div class="nsp-distribution-row nsp-price-missing">${content}</div>`;
  return `<button type="button" class="nsp-distribution-row" data-nsp-${kind}="${esc(key)}"${byPrice?' data-price-count="'+count+'"':''} aria-pressed="${nspFilters[kind]===key}" aria-label="${label}">${content}</button>`;
 }).join('');
 return `<section class="${byPrice?'nsp-price-distribution':'nsp-channels'}"><h4>${title}</h4>
  <div class="nsp-distribution-list" role="group" data-preserve-terms aria-label="${byPrice?'新品价格带':'主销渠道'}筛选">
   <div class="nsp-distribution-row nsp-distribution-head" data-metric-help-disabled><span>${byPrice?'价格带':'平台'}</span><span>GSV</span><span>GSV占比</span>${byPrice?'<span>新品数</span>':''}<span>利润率</span></div>
   ${rows}
  </div>
 </section>`;
}
function nspPlatformChart(rows){
 const facts=rows.flatMap(row=>row.platformFacts).filter(f=>Number.isFinite(f.gsvCents));
 const items=filterCatalog.platforms.map(name=>({
  key:name,name,...nspDistributionMetrics(facts.filter(f=>f.platform===name))
 }));
 return nspDistributionChart(items,false);
}
