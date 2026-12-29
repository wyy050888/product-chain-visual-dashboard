// 以供应商归集本年已登记的月考核，等级直接取自月绩效表。
function qcSqeAssessmentRows(year,people){
 const factories=new Map();
 for(const person of people){
  for(const [month,records] of Object.entries(qcSqeMonthlyScores[person.name]||{})){
   if(month.slice(0,4)!==year)continue;
   for(const [name,score,grade] of records){
    if(!qcIncludesChain('people-metrics',qcSqeSampleCategories[name],'sqe'))continue;
    if(!factories.has(name))factories.set(name,new Map());
    factories.get(name).set(month,{score,grade});
   }
  }
 }
 return [...factories];
}

function qcMountSqeAssessment(panel,month,people){
 if(!people.length)return;
 const year=month.slice(0,4),rows=qcSqeAssessmentRows(year,people);
 if(month===qcDecember.month)for(const [,records] of rows){
  const latest=[...records.keys()].sort().at(-1);
  if(latest&&!records.has(month))records.set(month,records.get(latest));
 }
 const months=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'));
 const selected=rows.map(([,records])=>records.get(month)).filter(Boolean);
 const distribution=['A','B','C','D'].map(grade=>{
  const count=selected.filter(record=>record.grade===grade).length;
  const bar=selected.length?`<span class="qc-sqe-share" aria-hidden="true"><i style="width:${100*count/selected.length}%"></i></span>`:'';
  return `<span class="qc-sqe-stat" data-grade="${grade}"><b class="qc-sqe-grade" data-grade="${grade}">${grade}级</b><span>${selected.length?count+' 家':'—'}</span>${bar}</span>`;
 }).join('');
 const headers=months.map((key,i)=>`<th scope="col"${key===month?' class="qc-sqe-focus" aria-current="true"':''}>${i+1}月</th>`).join('');
 panel.insertAdjacentHTML('beforeend',`<section class="qc-sqe-grades" aria-label="核心整机供应商月度考核" data-preserve-terms>
  <header class="qc-metric-block-title"><h3>核心整机供应商月度考核 <button type="button" class="metric-help" aria-label="查看核心整机供应商月度考核数据源"
   data-qc-rule data-metric-rule-title="数据来源" data-metric-rule="各供应商的月度评分和等级取自《供应商审核-月度绩效考核表》。" data-metric-emphasis="《供应商审核-月度绩效考核表》"
   data-rule-href="https://alidocs.dingtalk.com/i/nodes/7dx2rn0JbYavkjZoIl4qZqdBVMGjLRb3"></button></h3><input type="search" aria-label="搜索供应商" placeholder="搜索供应商"></header>
  <div class="qc-sqe-summary"><strong>${year}年${Number(month.slice(5))}月等级分布</strong>${distribution}${selected.length?'':'<small>当月暂无考核记录</small>'}</div>
  <div class="pc-data-scroll qc-sqe-scroll" tabindex="0" role="region" aria-label="各供应商月度评分与等级"><table class="pc-data-table">
  <thead><tr><th scope="col">供应商</th>${headers}</tr></thead><tbody></tbody></table></div><div class="qc-sqe-pager"></div></section>`);
 const root=panel.querySelector('.qc-sqe-grades'),input=root.querySelector('input'),scroll=root.querySelector('.qc-sqe-scroll');
 const body=root.querySelector('tbody'),pager=root.querySelector('.qc-sqe-pager'),pagerKey='qc-sqe-assessment';
 function paint(page){
  const query=input.value.trim().toLocaleLowerCase();
  const matches=rows.filter(([name])=>name.toLocaleLowerCase().includes(query));
  const size=listPageSize(pagerKey),start=(page-1)*size;
  body.innerHTML=matches.slice(start,start+size).map(([name,records])=>{
   const cells=months.map(key=>{
    const record=records.get(key);
    const value=record?`<span class="qc-sqe-result"><span>${esc(record.score)} 分</span> <b class="qc-sqe-grade" data-grade="${esc(record.grade)}">${esc(record.grade)}级</b></span>`:'<span class="muted">—</span>';
    return `<td${key===month?' class="qc-sqe-focus"':''}>${value}</td>`;
   }).join('');
   return `<tr><th scope="row">${esc(name)}</th>${cells}</tr>`;
  }).join('')||`<tr><td colspan="13" class="empty">${query?'未找到匹配的供应商':'本年度暂无考核记录'}</td></tr>`;
  mountListPager(pager,matches.length,page,paint,pagerKey);
  pager.hidden=matches.length<=10;
 }
 input.addEventListener('input',()=>paint(1));
 paint(1);
 // 仅滚动矩阵，固定供应商列并将选定月份带入视野。
 const focus=scroll.querySelector('thead .qc-sqe-focus');
 const overflow=focus.getBoundingClientRect().right-scroll.getBoundingClientRect().right;
 if(overflow>0)scroll.scrollLeft=Math.ceil(overflow)+1;
}
