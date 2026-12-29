// 表格使用与 Excel 导入相同的坐标，跨行、跨列和多层表头均保留原位置。
function qcWeeklyTable(layout,values){
 const addresses=Array.from({length:layout.endCol-layout.startCol+1},(_,i)=>uiTemplateColumn(layout.startCol+i-1));
 const totalWidth=layout.widths.reduce((sum,width)=>sum+width,0);
 const columns=layout.widths.map(width=>`<col style="width:${100*width/totalWidth}%">`).join('');
 // 固定序号、分类和公式缓存均不作为填报依据。以实际输入重算，可兼容已保存的周报。
 const inputs=Object.fromEntries(Object.entries(values).filter(([key,value])=>
  !Object.hasOwn(layout.cells,key)&&!Object.hasOwn(layout.formulas,key)&&String(value??'').trim()!==''));
 const reported=qcWeeklyCalculated(layout,inputs),fields={...reported,...layout.cells};
 const structure=new Set([...layout.sections,...layout.headers,...layout.notes]);
 const visibleRows=[];
 for(let row=layout.sections[0];row<=layout.endRow;row++){
  if(structure.has(row)||addresses.some(col=>Object.hasOwn(reported,col+row)))visibleRows.push(row);
 }
 const spans=new Map(),covered=new Set();
 for(const merge of layout.merges){
  const [,first,top,last,bottom]=/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(merge);
  const left=addresses.indexOf(first),right=addresses.indexOf(last);
  const retained=visibleRows.filter(row=>row>=+top&&row<=+bottom);
  if(left<0||right<left||!retained.length)continue;
  // 若合并区域的首行被过滤，将原始首格投影到第一条可见行。
  spans.set(first+retained[0],{source:first+top,cols:right-left+1,rows:retained.length});
  for(const row of retained){
   for(let col=left;col<=right;col++)if(row!==retained[0]||col!==left)covered.add(addresses[col]+row);
  }
 }
 const rows=[];
 for(const row of visibleRows){
  if(layout.notes.includes(row)){
   // 模板的说明文字独占一行，即使 Excel 未合并整行，页面也用全表宽度展示。
   const address=addresses[0]+row;
   rows.push(`<tr class="qc-weekly-note" data-qc-row="${row}"><td data-qc-cell="${address}" colspan="${addresses.length}">${esc(String(fields[address]??''))}</td></tr>`);
   continue;
  }
  const header=layout.headers.includes(row),section=layout.sections.includes(row);
  const tag=header||section?'th':'td';
  const cells=addresses.map(column=>{
   const address=column+row;
   if(covered.has(address))return '';
   const span=spans.get(address),source=span?.source??address;
   const format=layout.formats[source];
   const emptyRate=layout===qcWeeklyLayouts.sqe&&format==='percent'&&Number(fields[(column==='D'?'B':'E')+row])===0;
   const value=emptyRate?'—':fields[source]??'';
   return `<${tag} data-qc-cell="${source}"${span?` colspan="${span.cols}" rowspan="${span.rows}"`:''}${format==='date'||format==='percent'?' class="qc-weekly-number"':''}>${esc(String(value))}</${tag}>`;
  });
  const kind=section?'section':header?'header':'detail';
  rows.push(`<tr class="qc-weekly-${kind}" data-qc-row="${row}">${cells.join('')}</tr>`);
 }
 return `<div class="pc-data-scroll qc-weekly-scroll" tabindex="0" role="region" aria-label="${esc(layout.sheet)}表格"><table class="pc-data-table qc-weekly-table" aria-label="${esc(layout.sheet)}" style="--qc-weekly-columns:${addresses.length}"><colgroup>${columns}</colgroup><tbody>${rows.join('')}</tbody></table></div>`;
}

function qcWeeklyChart(title,categories,series){
 const maximum=Math.max(1,...series.flatMap(item=>item.values.filter(Number.isFinite)));
 const legend=series.map((item,i)=>`<span><i class="qc-weekly-color-${i}"></i>${esc(item.label)}</span>`).join('');
 const groups=categories.map((label,index)=>{
  const bars=series.map((item,i)=>{
   const value=item.values[index],display=value===null?'—':String(value);
   return `<div class="qc-weekly-bar" title="${esc(label+' · '+item.label+' '+display)}"><i class="qc-weekly-color-${i}" style="height:${value===null?0:Math.max(0,value)/maximum*100}%"><b>${display}</b></i></div>`;
  }).join('');
  return `<div class="qc-weekly-chart-group"><div class="qc-weekly-plot">${bars}</div><span>${esc(label)}</span></div>`;
 }).join('');
 return `<figure class="qc-weekly-chart"><figcaption>${esc(title)}</figcaption><div class="qc-weekly-legend">${legend}</div><div class="qc-weekly-chart-scroll"><div class="qc-weekly-chart-groups">${groups}</div></div></figure>`;
}

function qcLabWeeklyCharts(values){
 const quantity=key=>{
  const value=String(values[key]??'').trim().replaceAll(',','');
  return value!==''&&Number.isFinite(Number(value))?Number(value):null;
 };
 const completed=['D8','C16','C23','E30'].map(quantity);
 const reported=completed.filter(Number.isFinite);
 completed.push(reported.length?reported.reduce((a,b)=>a+b,0):null);
 const stages=[13,14,12,15,16];
 const series=[['接收数量','B'],['完成测试数量','C'],['合格数量','E']].map(([label,col])=>({label,values:stages.map(row=>quantity(col+row))}));
 return `<div class="qc-weekly-charts">${qcWeeklyChart('各流程阶段检验完成数量',['竞品测试','PQM 样机测试','店铺拍单抽检','市场问题机分析','合计'],[{label:'完成数量（台/项）',values:completed}])}
  ${qcWeeklyChart('各阶段样机完成情况',stages.map(row=>qcWeeklyLayouts.lab.cells['A'+row]),series)}</div>`;
}

function qcWeeklyTabs(kind,items,selected,controls,label){
 const navigationClass=kind==='role'?'qc-position-tabs qc-weekly-role-tabs':'qc-weekly-person-tabs';
 return `<div class="${navigationClass}" role="tablist" aria-label="${label}">${items.map(([key,name])=>{
  const active=key===selected;
  return `<button type="button" role="tab" id="qc-weekly-${kind}-${esc(key)}" data-qc-weekly-${kind}="${esc(key)}" aria-controls="${controls}" aria-selected="${active}" tabindex="${active?'0':'-1'}" class="${active?'is-current':''}">${esc(name)}</button>`;
 }).join('')}</div>`;
}

function qcMountPeopleWeekly(section,setPeriod,toolbar){
 const panel=section.querySelector('#qc-people-weekly'),weekTrigger=section.querySelector('[data-qc-weekly-week]');
 const permission=qcPeopleWeeklyPermission();
 const order=['pqm','pqe','sqe','lab','system'];
 const roles=qcPeopleRoles(permission).filter(([key])=>Object.hasOwn(qcWeeklyLayouts,key))
  .sort(([a],[b])=>order.indexOf(a)-order.indexOf(b))
  .map(([key,label])=>[key,qcMetricRoleName(key,label)]);
 if(!roles.length)return ()=>{panel.innerHTML='<div class="qc-weekly-empty">当前范围暂无可查看的岗位周报</div>'};
 const peopleByRole=new Map(roles.map(([key])=>[key,qcMetricRoster(key,{permission}).flatMap(([,people])=>people.map(person=>person.name))]));
 let role=roles.find(([key])=>peopleByRole.get(key).length)?.[0]||roles[0][0],week='';
 const selections=new Map();
 if(peopleByRole.get(role)?.includes(qcAccess?.profile?.name))selections.set(role,qcAccess.profile.name);
 const selection=()=>({role,person:selections.get(role)||peopleByRole.get(role)[0],week});
 const paint=()=>{
  if(setPeriod)week=dateRangeWeek(qcPeopleState.date).start;
  week||=dateRangeWeek(dashboardToday()).start;
  weekTrigger.firstElementChild.textContent=week+' — '+shiftDate(week,6);
  const context=selection(),{person}=context,names=peopleByRole.get(role);
  const report=person?qcReadWeeklyReport(context):null;
  const download='<button type="button" class="btn" data-qc-weekly-download'+(report?'':' disabled title="本周暂无可下载的周报"')+'>下载周报</button>';
  const upload=qcWeeklyUploadAllowed(context)?'<button type="button" class="btn primary" data-qc-weekly-upload>上传周报</button>':'';
  const content=report?qcWeeklyTable(qcWeeklyLayouts[role],report.values)+(role==='lab'?qcLabWeeklyCharts(report.values):''):
   `<div class="qc-weekly-empty"><strong>${person?'本周尚未上传周报':'当前范围暂无该岗位人员'}</strong></div>`;
  const roleTabs=qcWeeklyTabs('role',roles,role,'qc-weekly-role-panel','周报岗位');
  toolbar.innerHTML=`${qcPositionGroup(roleTabs)}
   ${person?`<div class="pc-metric-people"><span>人员</span>
    ${qcWeeklyTabs('person',names.map(name=>[name,name]),person,'qc-weekly-report','周报人员')}</div>
    <div class="qc-weekly-actions">${download}${upload}</div>`:''}`;
  panel.innerHTML=`<div id="qc-weekly-role-panel" role="tabpanel" aria-labelledby="qc-weekly-role-${role}">
    <div id="qc-weekly-report"${person?` role="tabpanel" aria-labelledby="qc-weekly-person-${esc(person)}"`:''}>${content}</div></div>`;
  qcQueueNavigation();
 };
 toolbar.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.hasAttribute('data-qc-weekly-download')){
   button.disabled=true;
   qcDownloadWeeklyReport(selection()).catch(()=>toast('周报下载失败，请重试')).finally(()=>{button.disabled=false});
   return;
  }
  if(button.hasAttribute('data-qc-weekly-upload')){
   qcOpenWeeklyImport(selection(),()=>{if(panel.isConnected){paint();qualityEntryView?.qcPaintSpecials?.()}});
   return;
  }
  if(button.dataset.qcWeeklyRole)role=button.dataset.qcWeeklyRole;
  else if(button.dataset.qcWeeklyPerson)selections.set(role,button.dataset.qcWeeklyPerson);
  else return;
  paint();document.getElementById(button.id)?.focus({preventScroll:true});
 });
 weekTrigger.onclick=()=>openDateWeekPicker(weekTrigger,dateRangeWeek(week),start=>{
  if(setPeriod){setPeriod('week',start);return}
  week=start;paint();
 },
  {min:dashboardYears()[0]+'-01-01',max:dashboardSyncDate});
 return paint;
}
