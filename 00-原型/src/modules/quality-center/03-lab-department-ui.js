// 岗位看板只做数据绑定。卡片、分布条、日期弹层、筛选、表格和分页均由现有组件呈现。
function qcLbChartSelector({field,label,selected,options,disabled}){
 const choices=options.map(([key,text])=>'<option value="'+esc(key)+'"'+(key===selected?' selected':'')+'>'+esc(text)+'</option>');
 return '<div class="ui-business-filters"><label class="unified-input-group"><span class="unified-field-name">'+esc(label)+'</span>'+
  '<select data-lb-result-scope="'+esc(field)+'" aria-label="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+choices.join('')+'</select></label></div>';
}
function qcLbDeptChart(c,state){
 const peak=c.percentBase||Math.max(1,...c.rows.map(([,vs])=>vs.reduce((n,v)=>n+v,0)));
 // 第四、五个系列沿用部门周报图例的蓝色和青色。
 const tones=[
  ['pp-green','green','green'],['pp-yellow','orange','orange'],['pp-red','red','red'],
  ['qc-weekly-color-0','qc-weekly-color-0','qc-chart-blue'],['qc-weekly-color-1','qc-weekly-color-1','qc-chart-teal']
 ];
 const series=c.labels.map((label,i)=>({label,colors:tones[c.palette?.[i]??i]}));
 const legend=series.map(({label,colors})=>'<span><i class="dot '+colors[1]+'" aria-hidden="true"></i>'+esc(label)+'</span>').join('');
 const columns='<div class="qc-chart-columns"><span></span><span class="pp-bar-line"><span class="qc-chart-column-space"></span><span class="pp-distribution-counts">'+legend+'</span></span></div>';
 const bars=c.rows.map(([name,vs,caption])=>{
  const attrs=c.readOnly?'':'data-lb-chart="'+c.action+'" data-value="'+esc(name)+'"',hint=vs.map((v,i)=>c.labels[i]+' '+v).join('，');
  const segments=vs.map((v,i)=>v?'<i class="'+series[i].colors[0]+'" style="width:'+v*100/peak+'%" '+attrs+' data-segment="'+esc(series[i].label)+'" title="'+esc(series[i].label+' '+v)+'"></i>':'').join('');
  const counts=series.map(({label,colors},i)=>'<b class="'+colors[2]+'" title="'+esc(label+' '+vs[i])+'">'+esc(caption??vs[i])+'</b>').join('');
  const active=c.action==='symptom'?state.symptom===name:state.filters[['course','assignee'].includes(c.action)?c.action:'band']===name;
  if(c.readOnly)return '<div class="pp-link" aria-label="'+esc(name+'，'+hint)+'">'+ppDistributionRowParts(name,segments,counts,hint,false).join('')+'</div>';
  return '<button type="button" class="pp-link'+(active?' selected':'')+'" '+attrs+' aria-pressed="'+active+'" aria-label="'+esc(name+'，'+hint)+'">'+ppDistributionRowParts(name,segments,counts,hint,true).join('')+'</button>';
 }).join('');
 const tools=c.selector?qcLbChartSelector(c.selector):c.sub?'<small>'+esc(c.sub)+'</small>':'';
 return '<article class="qc-cost-chart pp-distribution qc-distribution'+(c.fullWidth?' fullspan':'')+'" style="--qc-chart-series:'+series.length+'">'+
  '<div class="pp-card-head"><h3>'+esc(c.title)+'</h3>'+tools+'</div><div class="pp-bars">'+
  (bars?columns+bars:'<div class="empty">'+esc(c.empty||'本期无记录')+'</div>')+'</div></article>';
}
function qcLbDeptTime(s,staff,id){
 const week=s.mode==='week',range=qcLbPeriod(s.mode,s.date),title=week?'统计周':'统计月份',panel=id+'-period';
 return '<div class="period-segment" role="group" aria-label="时间粒度">'+(staff?'':['week'].map(m=>'<button type="button" data-lb-mode="'+m+'" aria-pressed="'+week+'">周</button>').join(''))+'<button type="button" data-lb-mode="month" aria-pressed="'+!week+'">月</button></div>'+
 dateRangeWeekTrigger(panel,title,'data-lb-period-trigger data-period-start="'+range[0]+'"',week?range.join(' — '):uiNaturalPeriodLabel(pcPeoplePeriod('month',s.date)))+
 (week?'':'<div class="nsp-period-panel ui-natural-period" id="'+panel+'" popover="auto" role="dialog" aria-label="选择统计月份"></div>');
}
function qcLbDeptBindTime(section,s,apply,max=()=>qcLabSnapshotDate){
 const trigger=section.querySelector('[data-lb-period-trigger]');
 if(s.mode==='week'){trigger.onclick=()=>openDateWeekPicker(trigger,dateRangeWeek(s.date),apply,{min:'2026-01-01',max});return}
 return uiBindNaturalPeriod({trigger,panel:section.querySelector('.ui-natural-period'),modes:['month'],getSelection:()=>pcPeoplePeriod('month',s.date),getMaxDate:max,onApply:(_p,r)=>apply(r.start)});
}
function qcLbDeptFacets(model,s){
 return '<div class="pp-scope-tabs">'+model.filters.map(f=>{
  const v=s.filters[f.field],selected=v&&v!=='all'?[v]:[],count=k=>model.entries.filter(r=>(k==='all'||r[f.field]===k)&&qcLbMatches(r,s,f.field)).length;
  return '<div class="tabs pp-scope-group" data-lb-group="'+f.field+'" role="group" aria-label="'+esc(f.label)+'"><span class="pp-scope-label">'+esc(f.label)+'</span>'+ppScopeTabMarkup([['all','全部'],...f.options.map(x=>[x,x])],selected,'data-lb-option',count)+'</div>';
 }).join('')+'</div>';
}
function qcLbDeptDetail(section,s,model){
 const matches=model.entries.filter(x=>qcLbMatches(x,s)),host=section.querySelector('[data-lb-results]'),facets=section.querySelector('[data-lb-facets]');
 facets.innerHTML=model.filters.length?qcLbDeptFacets(model,s):'';
 const key=section.id+'-details',page=pcPersonnelPage(matches,s.page,key);s.page=page.current;
 s.previewObserver?.disconnect();
 const previewColumns=new Set(model.previewColumns);
 const rows=page.rows.map(x=>x.values.map((v,j)=>{
  const cell=model.formatCell?.(v,j)??(model.originalCells?esc(String(v??'')):qcLbEsc(v));
  return v&&previewColumns.has(j)?gdCellPreview(cell,model.headers[j],'更多'):cell;
 }));
 const tableClasses=['pc-data-table',previewColumns.size?'qc-detail-preview':'',model.tableClass].filter(Boolean).join(' ');
 host.innerHTML='<div class="pc-data-scroll" tabindex="0" role="region" aria-label="'+esc(model.title)+'">'+
  table(model.headers,rows,tableClasses)+'</div>'+page.pager;
 s.previewObserver=previewColumns.size?gdObserveTaskPreviews(host,[...host.querySelectorAll('.gd-task-preview')]):null;
 bindListPager(host,next=>{s.page=next;qcLbDeptDetail(section,s,model)},key);
}
function qcDepartmentSpecialHTML(id,title,s,model,{detailActions='',detailHeading=true}={}){
 return '<div class="sectionhead"><div class="titlegroup"><h2>'+esc(title)+'</h2></div><div class="module-header-time">'+qcLbDeptTime(s,false,id)+'</div></div>'+
  '<div class="qc-cost-body">'+qcDepartmentCards(model.cards,title+'指标',{showIcons:false,tones:model.cardTones})+(model.chartControls||'')+'<div class="qc-cost-charts">'+model.charts.map(chart=>(chart.render||qcLbDeptChart)(chart,s)).join('')+'</div>'+
  '<div><div class="qc-cost-list-heading">'+(detailHeading?'<h3>'+esc(model.title)+'</h3>':'')+detailActions+'<label class="ui-search-field"><input type="search" data-lb-search aria-label="'+esc(model.search)+'" placeholder="'+esc(model.search)+'" value="'+esc(s.query)+'"></label></div>'+
  '<div data-lb-facets></div><div data-lb-results></div></div></div>';
}
