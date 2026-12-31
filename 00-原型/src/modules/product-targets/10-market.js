// 排名来自数智罗盘的品牌份额结果，按品牌和品类精确匹配。
const ptMarketDefaults=[['创维','电风扇',3],['创维','电暖器',1],['苏泊尔','吸尘器',5],['苏泊尔','洗地机',5],['苏泊尔','除螨仪',10]];
// 按期间提供独立名次，年度名次不回填到月、季或日区间。
function ptRankSamples({year,mode,value,start,end}){
 if(year!==2026)return [];
 const ranks=mode==='year'?[2,1,6,4,12]:mode==='quarter'?
  [[5,3,8,6,14],[4,2,7,6,11],[3,2,6,5,12],[2,1,5,4,11]][value-1]:
  mode==='month'?[3,1,4,6,9]:[2,1,5,6,10];
 return ptMarketDefaults.map(([brand,category],i)=>({brand,category,start,end,rank:ranks[i]}));
}
function ptMarketGoals(year){
 return ptRead('market/'+year,+year===2026?ptMarketDefaults.map(row=>row.slice()):[]);
}
function ptMarketSummary(period,scope){
 const {start,end}=upWindow(period),year=Number(end.slice(0,4));
 const targets=ptMarketGoals(year).filter(([,category])=>!scope||scope.includes(ptMarketChainByCategory.get(category)));
 if(!targets.length)return '';
 const source=window.brandShareRankRows??ptRankSamples({...period,year,start,end});
 const matching=source.filter(row=>{
  if(row.start||row.end)return row.start===start&&row.end===end;
  if(+row.year!==year||(row.mode??'year')!==period.mode)return false;
  return period.mode==='year'||(['quarter','month'].includes(period.mode)&&+row.value===+period.value);
 });
 const dates=[...new Set([start,end])].map(date=>date.slice(2).replaceAll('-','/')).join(' — ');
 const items=targets.map(([brand,category,limit])=>{
  const rank=matching.find(row=>row.brand===brand&&row.category===category)?.rank;
  const valid=Number.isInteger(rank)&&rank>0;
  const missed=valid&&goalMissed(rank,limit,'lte');
  return `<div><dt>${esc(brand)} · ${esc(category)}</dt><dd><b${missed?' class="target-missed"':''}>${valid?'第 '+rank+' 名':pcDashEmpty}</b><small>年度目标 TOP ${limit}</small></dd></div>`;
 }).join('');
 return `<section class="pt-market-summary"><h4>市占率排名${nspKpiHelp('市占率排名','取数智罗盘「竞品洞察 · 品牌份额」所选期间的品牌品类排名，名次不超过年度目标即达标。')}<span class="pt-market-period">${esc(dates)}</span></h4><dl>${items}</dl></section>`;
}
const ptMarketPage=registerProductTarget({
 id:'pt-market-page',controls:ptYearSelect('pt-market-year'),
 markup:`<section class="lt-panel"><div id="pt-market-table"></div>
 <p class="pt-message" role="status"></p></section>`,
 onShow(){ptRenderMarket(ptState.year)}
});
function ptRenderMarket(year){
 $('#pt-market-year').value=year;
 const goals=ptMarketGoals(year);
 const rows=goals.map(([brand,category,rank],i)=>`<tr><th scope="row">${esc(brand)}</th><td>${esc(category)}</td>
  <td>${ptInput(brand+category+'排名',rank,`data-rank="${i}"`,0,'名').replace('min="0"','min="1"')}</td>
  <td><button type="button" class="link" data-rank-remove="${i}">移除</button></td></tr>`);
 const picker=(key,title,items)=>`<input class="lt-target-input" id="pt-rank-${key}" list="pt-${key}-list" aria-label="${title}" placeholder="选择${title}" maxlength="40">
 <datalist id="pt-${key}-list">${[...new Set(items.filter(Boolean))].map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist>`;
 const choices=ptMarketDefaults.concat(goals);
 rows.push(`<tr><td>${picker('brand','品牌',choices.map(r=>r[0]).concat(sampleSpus.map(r=>r.brand)))}</td>
 <td><button type="button" id="pt-rank-category" popovertarget="pt-category-panel" aria-expanded="false" aria-label="选择品类"><span>选择品类</span></button>
 <div id="pt-category-panel" class="ssi-category-panel" popover><div class="ssi-category-menu">
 ${['一级类目','二级类目','三级类目'].map(label=>`<section><div role="group" aria-label="${label}"></div></section>`).join('')}
 </div></div></td>
 <td>${ptInput('目标排名',null,'id="pt-rank-limit"',0,'名').replace('min="0"','min="1"')}</td>
 <td><button class="link" type="button" data-rank-add>添加目标</button></td></tr>`);
 $('#pt-market-table').innerHTML=ptTable('市占率排名',['品牌','品类','年度目标（TOP）','操作'],rows.join(''));
 ptBindMarketCategory($('#pt-rank-category'),$('#pt-category-panel'));
 ptMarketPage.querySelector('.pt-message').textContent='';
}
function ptMarketSave(input){
 const year=ptState.year,goals=ptMarketGoals(year),msg=ptMarketPage.querySelector('.pt-message');
 msg.classList.add('red');
 if(input.hasAttribute('data-rank-remove'))goals.splice(+input.dataset.rankRemove,1);
 else{
  const add=input.hasAttribute('data-rank-add'),field=add?$('#pt-rank-limit'):input,rank=field.valueAsNumber;
  if(!Number.isSafeInteger(rank)||rank<1){field.setAttribute('aria-invalid','true');msg.textContent='排名须为正整数';return}
  field.removeAttribute('aria-invalid');
  if(add){
   const brand=$('#pt-rank-brand').value.trim(),category=$('#pt-rank-category').value.trim();
   if(!brand||!category){msg.textContent='请选择品牌和品类';return}
   if(goals.some(([b,c])=>brand===b&&category===c)){msg.textContent='该品牌和品类已配置目标';return}
   goals.push([brand,category,rank]);
  }else goals[input.dataset.rank][2]=rank;
 }
 try{ptWrite('market/'+year,goals)}catch{msg.textContent='保存失败，请检查浏览器存储空间';return}
 if(!input.hasAttribute('data-rank'))ptRenderMarket(year);
 msg.classList.remove('red');msg.textContent='已自动保存';
 ptRefresh('market/'+year);
}
ptMarketPage.addEventListener('change',({target})=>{
 if(target.id==='pt-market-year'){ptState.year=+target.value;ptRenderMarket(ptState.year)}
 if(target.hasAttribute('data-rank'))ptMarketSave(target);
});
ptMarketPage.addEventListener('click',({target})=>{
 if(target.matches('[data-rank-add],[data-rank-remove]'))ptMarketSave(target);
});
