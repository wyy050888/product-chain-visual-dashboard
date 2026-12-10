// 岗位看板共用卡片、图表行、日期弹层、筛选、表格和分页。
function qcLbChartSelector({field,label,selected,options,disabled}){
 const choices=options.map(([key,text])=>'<option value="'+esc(key)+'"'+(key===selected?' selected':'')+'>'+esc(text)+'</option>');
 return '<div class="ui-business-filters"><label class="unified-input-group"><span class="unified-field-name">'+esc(label)+'</span>'+
  '<select data-lb-result-scope="'+esc(field)+'" aria-label="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+choices.join('')+'</select></label></div>';
}
function qcLbChartOptions({label,selected,options,disabled,attribute}){
 if(disabled)return '';
 const buttons=ppScopeTabMarkup(options,selected==='all'?[]:[selected],attribute);
 return '<div class="pp-scope-tabs"><div class="tabs pp-scope-group" role="group" aria-label="'+esc(label)+'">'+
  '<span class="pp-scope-label">'+esc(label)+'</span>'+buttons+'</div></div>';
}
function qcLbDeptChart(c,state){
 const chartStyle=c.chartStyle,showBars=!chartStyle;
 const barSeries=c.barSeries?new Set(c.barSeries):null;
 const peak=showBars?(c.percentBase||Math.max(1,...c.rows.map(([,vs])=>vs.reduce((n,v,i)=>n+(!barSeries||barSeries.has(i)?v:0),0)))):1;
 // 第四、五个系列沿用部门周报图例的蓝色和青色。
 const tones=[
  ['pp-green','green','green'],['pp-yellow','orange','orange'],['pp-red','red','red'],
  ['qc-weekly-color-0','qc-weekly-color-0','qc-chart-blue'],['qc-weekly-color-1','qc-weekly-color-1','qc-chart-teal'],
  ['qc-chart-muted','qc-chart-muted','muted']
 ];
 const series=c.labels.map((label,i)=>({label,colors:tones[c.palette?.[i]??i],value:counts=>counts[i],hasBar:showBars&&(!barSeries||barSeries.has(i))}));
 const countColumns=[...(c.extraCounts||[]),...series,...(c.trailingCounts||[])];
 const selectorButtons=c.selector?.presentation==='buttons';
 const options=selectorButtons?qcLbChartOptions(c.selector):'';
 const inlineOptions=c.inlineOptions&&options;
 const legend=countColumns.map(({label,colors,hasBar})=>'<span>'+(colors&&hasBar?'<i class="dot '+colors[1]+'" aria-hidden="true"></i>':'')+esc(label)+'</span>').join('');
 const rowLabel=c.rowLabel?'<span class="pp-bar-label">'+esc(c.rowLabel)+'</span>':'<span></span>';
 const columns='<div class="qc-chart-columns'+(inlineOptions?' qc-chart-columns-with-options':'')+'">'+(inlineOptions||rowLabel)+
  '<span class="pp-bar-line"><span class="qc-chart-column-space"></span><span class="pp-distribution-counts">'+legend+'</span></span></div>';
 const rows=c.rows.map(([name,vs,caption])=>{
  const readOnly=c.readOnly;
  const attrs=readOnly?'':'data-lb-chart="'+c.action+'" data-value="'+esc(name)+'"',hint=countColumns.map(({label,value})=>label+' '+value(vs,name)).join('，');
  const track=vs.map((v,i)=>v&&series[i].hasBar?
   '<i class="'+series[i].colors[0]+'" style="width:'+v*100/peak+'%" '+attrs+
   (readOnly?'':' data-segment="'+esc(series[i].label)+'"')+' title="'+esc(series[i].label+' '+v)+'"></i>':'').join('');
  const counts=countColumns.map(({label,colors,value},i)=>{
   const total=value(vs,name);
   const pending=chartStyle==='matrix'&&i===countColumns.length-1&&total>0?' qc-chart-pending':'';
   return '<b class="'+(colors?.[2]||'')+pending+'" title="'+esc(label+' '+total)+'">'+esc(caption??total)+'</b>';
  }).join('');
  const active=state.filters[c.action]===name;
  if(readOnly)return '<div class="pp-link" aria-label="'+esc(name+'，'+hint)+'">'+ppDistributionRowParts(name,track,counts,hint,false).join('')+'</div>';
  return '<button type="button" class="pp-link'+(active?' selected':'')+'" '+attrs+' aria-pressed="'+active+'" aria-label="'+esc(name+'，'+hint)+'">'+ppDistributionRowParts(name,track,counts,hint,true).join('')+'</button>';
 }).join('');
 const tools=c.selector&&!selectorButtons?qcLbChartSelector(c.selector):c.sub?'<small>'+esc(c.sub)+'</small>':'';
 const tabs=c.tabs?ppChartTabs(c.tabs.attribute,c.tabs.options,c.tabs.selected,c.tabs.label):'';
 const headerTabs=c.tabs?.inHeader?tabs:'';
 const headerControls=c.inlineOptions?headerTabs+tools:tools+headerTabs;
 const sampleChart=c.sampleChart?' data-lb-sample-chart="'+esc(c.sampleChart)+'"':'';
 const styleClass=chartStyle?' qc-chart-'+chartStyle:'';
 return '<article class="qc-cost-chart pp-distribution qc-distribution'+styleClass+(c.fullWidth?' fullspan':'')+'"'+sampleChart+' style="--qc-chart-series:'+countColumns.length+'">'+
  '<div class="pp-card-head"><h3>'+esc(c.title)+'</h3>'+headerControls+'</div>'+(headerTabs?'':tabs)+(inlineOptions?'':options)+'<div class="pp-bars">'+
  (rows||inlineOptions?columns:'')+(rows||'<div class="empty">'+esc(c.empty||'本期无记录')+'</div>')+'</div></article>';
}
function qcLbDeptTime(s,id,maxDate){
 const week=s.mode==='week',range=qcLbPeriod(s.mode,s.date),start='data-period-start="'+range[0]+'"';
 const selection=week?dateRangeWeekTrigger(id+'-period','统计周','data-lb-period-trigger '+start,range.join(' — ')):
  '<div class="period-picker" '+start+'>'+periodSelectFields(pcPeoplePeriod('month',s.date),'统计','data-period-month',maxDate)+'</div>';
 return '<div class="period-segment" role="group" aria-label="时间粒度"><button type="button" data-lb-mode="week" aria-pressed="'+week+'">周</button>'+
  '<button type="button" data-lb-mode="month" aria-pressed="'+!week+'">月</button></div>'+selection;
}
function qcLbDeptBindTime(section,s,apply,max=()=>qcLabSnapshotDate,min='2026-01-01'){
 const trigger=section.querySelector('[data-lb-period-trigger]');
 if(trigger){trigger.onclick=()=>openDateWeekPicker(trigger,dateRangeWeek(s.date),apply,{min,max});return}
 bindPeriodMonthFields(section.querySelector('.period-picker[data-period-start]'),()=>pcPeoplePeriod('month',s.date),apply,max);
}
function qcLbDeptFacets(model,s){
 return '<div class="pp-scope-tabs">'+model.filters.map(f=>{
  const v=s.filters[f.field],selected=v&&v!=='all'?[v]:[],count=k=>model.entries.filter(r=>(k==='all'||r[f.field]===k)&&qcLbMatches(r,s,f.field)).length;
  const options=f.options.map(x=>[x,x]);
  if(f.includeAll!==false)options.unshift(['all','全部']);
  return '<div class="tabs pp-scope-group" data-lb-group="'+f.field+'" role="group" aria-label="'+esc(f.label)+'"><span class="pp-scope-label">'+esc(f.label)+'</span>'+ppScopeTabMarkup(options,selected,'data-lb-option',count)+'</div>';
 }).join('')+'</div>';
}
const qcLbDetailStatusHeaders=new Set([
 '竞品是否留样','测试状态','产品测试状态','竞品测试状态','测试结果','对比结果','测试结论','NGOK异常','改善效果确认',
 '文件状态（新增还是旧版更新）','是否延期','验证是否闭环'
]);
const qcLbDetailStatusTones=new Map([
 ...['已完成','合格','OK','优于竞品','已改善','闭环','已闭环'].map(value=>[value,'green']),
 ...['未完成','进行中','待验证','待改善'].map(value=>[value,'orange']),
 ...['不合格','NG','劣于竞品','未改善','未闭环','已延期','延期'].map(value=>[value,'red'])
]);
function qcLbDetailStatus(value,header){
 const label=String(value??'').trim();
 if(!label||['-','--','—'].includes(label))return;
 const key=label.toUpperCase();
 const tone=header==='是否延期'&&label==='是'?'orange':qcLbDetailStatusTones.get(key)||'muted';
 return gdTag(label,tone);
}
function qcLbDeptDetail(section,s,model){
 const matches=model.entries.filter(x=>qcLbMatches(x,s)),host=section.querySelector('[data-lb-results]'),facets=section.querySelector('[data-lb-facets]');
 facets.innerHTML=model.filters.length?qcLbDeptFacets(model,s):'';
 const key=section.id+'-details',page=pcPersonnelPage(matches,s.page,key);s.page=page.current;
 s.previewObserver?.disconnect();
 const previewColumns=new Set(model.previewColumns);
 const statusHeaders=model.headers.map(header=>header.replace(/\s/g,'')).map(header=>qcLbDetailStatusHeaders.has(header)?header:null);
 const rows=page.rows.map(x=>x.values.map((v,j)=>{
  const statusHeader=statusHeaders[j];
  const cell=model.formatCell?.(v,j)??(statusHeader?qcLbDetailStatus(v,statusHeader):undefined)??(model.originalCells?esc(String(v??'')):qcLbEsc(v));
  return v&&previewColumns.has(j)?gdCellPreview(cell,model.headers[j],'更多'):cell;
 }));
 const tableClasses=['pc-data-table',previewColumns.size?'qc-detail-preview':'',model.tableClass].filter(Boolean).join(' ');
 host.innerHTML='<div class="pc-data-scroll" tabindex="0" role="region" aria-label="'+esc(model.title)+'">'+
  table(model.headers,rows,tableClasses)+'</div>'+page.pager;
 s.previewObserver=previewColumns.size?gdObserveTaskPreviews(host,[...host.querySelectorAll('.gd-task-preview')]):null;
 bindListPager(host,next=>{s.page=next;qcLbDeptDetail(section,s,model)},key);
}
function qcSourceRefreshButton(attribute,hint){
 return '<button type="button" class="link qc-special-refresh" '+attribute+' title="'+esc(hint)+
  '"><span aria-hidden="true">↻</span>刷新数据源</button>';
}
function qcLbDeptSource(title,source){
 const label=source.emphasis+(source.sheet?' · '+source.sheet:'');
 const help=qcRuleHelpButton('查看'+title+'数据源',{summary:label,emphasis:label,href:source.href,items:source.items},'',source.items?'计算规则':'数据源');
 return '<div class="qc-special-source-actions">'+help+
  qcSourceRefreshButton('data-qc-refresh-source','重新读取当前模块台账快照')+'</div>';
}
function qcLbDeptBindSource(section,refresh){
 const button=section.querySelector('[data-qc-refresh-source]');
 if(!button)return;
 button.onclick=()=>{
  refresh();
  section.querySelector('[data-qc-refresh-source]').focus({preventScroll:true});
  toast('已刷新当前台账快照');
 };
}
function qcDepartmentSpecialHTML(id,title,s,model,{detailActions='',detailHeading=true,maxDate=qcLabSnapshotDate,source}={}){
 return '<div class="sectionhead qc-special-section-head"><div class="titlegroup"><h2>'+esc(title)+'</h2>'+(source?qcLbDeptSource(title,source):'')+'</div><div class="module-header-time">'+qcLbDeptTime(s,id,maxDate)+'</div></div>'+
  '<div class="qc-cost-body">'+qcDepartmentCards(model.cards,title+'指标',{showIcons:false,tones:model.cardTones})+'<div class="qc-cost-charts">'+model.charts.map(chart=>(chart.render||qcLbDeptChart)(chart,s)).join('')+'</div>'+
  '<div><div class="qc-cost-list-heading">'+(detailHeading?'<h3>'+esc(model.title)+'</h3>':'')+detailActions+
  '<label class="ui-search-field"><input type="search" data-lb-search aria-label="'+esc(model.search)+'" placeholder="'+esc(model.search)+'" value="'+esc(s.query)+'"></label></div>'+
  '<div data-lb-facets></div><div data-lb-results></div></div></div>';
}
