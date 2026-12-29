function qcQualityRateButton(group,value,person,attribute){
 if(!group.detail)return qcTargetPercent(value,group.targetPercent,attribute,group.targetOp);
 const owner=person.name==='汇总'?'':person.name;
 return `<button type="button" ${attribute} class="${qcTargetTone(value,group.targetPercent,group.targetOp)}" data-qc-quality-detail="${group.detail}"
  data-cycle="${group.cycle||''}" data-kind="${group.kind||''}" data-owner="${esc(owner)}" data-chain="${esc(person.chain||'')}"
  aria-label="查看${esc(person.name)}${group.cycle||''}${esc(group.label)}明细" ${group.detail==='closure'?'title="在新页面打开品质经营中心"':'aria-haspopup="dialog"'}><span data-drill-value>${qcMetricPercent(value)}</span></button>`;
}

function qcDetailColumns(detail){
 const fields=detail==='returns'?
  [['owner','品质'],['shortName','产品简称'],['channel','主销渠道'],['sold','销量'],['returned','退货量'],['rate','总退'],['target','目标总退'],['diff','偏差'],['status','考核结果']]:
  [['owner','品质'],['launch','上市日期'],['review','复盘日期'],['sold','首批销量'],['returned','首批退货量'],['rate','首批总退货率'],['target','目标退货率'],['diff','偏差'],['status','考核结果']];
 return [['name','产品信息'],...fields,['action','操作']];
}

function qcDetailCell(row,key,i){
 const value=row[key];
 if(key==='name'){
  const channel=!row.shortName&&['抖音','快手','视频号'].includes(row.channel)?'兴趣电商':row.channel;
  const product={...row,channel};
  return `<div class="pp-product">${ppProductContent(product)}</div>`;
 }
 if(key==='action')return `<button type="button" class="link" data-qcd-view="${i}">查看</button>`;
 if(key==='status'){
  const tone=value==='已达标'?'green':value==='未达标'?'red':'muted';
  return `<span class="${tone}">${value}</span>${row.remaining?`<small>剩余${row.remaining}天</small>`:''}`;
 }
 if(value==null)return '—';
 if(['launch','review'].includes(key))return value.slice(2).replaceAll('-','/');
 if(key==='age')return value+'天';
 if(key==='rate'&&row.status==='未达标')return `<span class="red">${value.toFixed(1)}%</span>`;
 if(key==='rate'||key==='target')return value.toFixed(1)+'%';
 if(key==='diff'){
  const rounded=Number(value.toFixed(1));
  return `<span class="${rounded>0?'red':''}">${rounded>0?'+':''}${rounded.toFixed(1)}%</span>`;
 }
 return typeof value==='number'?fmt(value):esc(value);
}

function qcOpenQualityDetail(entry,range){
 const detail=entry.qcQualityDetail,columns=qcDetailColumns(detail);
 if(detail==='returns'){const {start,end}=qcPqmReturnPeriod(range);range=[start,end]}
 const staticColumns=['name','owner','status','action'];
 const rows=qcReturnDetails(detail,range);
 const groups=qcDetailFilterGroups(detail,rows,entry.chain);
 const selected=Object.fromEntries(groups.map(([key])=>[key,entry[key]||'']));
 const filters=groups.map(([key,title,values])=>`<div role="group" aria-label="${title}">
  <span class="pp-scope-label">${title}</span>${['',...values].map(value=>
   `<button type="button" data-qcd-filter="${key}" value="${esc(value)}">${esc(value||'全部')}<span></span></button>`).join('')}</div>`).join('');
 const hint='搜索产品名称 / 型号 / 品质';
 const statusLabel='考核结果';
 const owners=[...new Set(rows.map(row=>row.owner).filter(Boolean))];
 openModal(qcDetailTitles[detail],`<article class="qc-quality-detail" data-detail="${detail}" data-preserve-terms>
  <div class="qcd-filters"><div class="qcd-status" role="group" aria-label="${statusLabel}"></div>${filters}</div>
  <div class="qcd-summary"><strong>达成率 <b></b></strong>
   <input type="search" placeholder="${hint}" aria-label="${hint}" list="qcd-owners" value="${esc(entry.owner||'')}">
   <datalist id="qcd-owners">${owners.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
  </div>
  <div class="qcd-scroll"><table data-metric-help-disabled><thead></thead><tbody></tbody></table></div><footer></footer>
 </article>`,true,range.join(' 至 '));
 const root=$('#dialogbody .qc-quality-detail'),pager=root.querySelector('footer'),scroll=root.querySelector('.qcd-scroll');
 const options=root.querySelectorAll('[data-qcd-filter]'),search=root.querySelector('input[type=search]');
 let status='全部',sortKey='',direction=1,page=1,shown=[];
 function render(){
  const query=search.value.trim().toLowerCase();
  const {scope,filtered,counts:optionCounts}=qcDetailFilterRows(rows,selected,query,status);
  for(const option of options){
   const key=option.dataset.qcdFilter;
   option.setAttribute('aria-pressed',selected[key]===option.value);
   option.querySelector('span').textContent=optionCounts[key].get(option.value)||0;
  }
  const {total,counts,percent}=qcDetailStats(scope);
  if(detail==='returns')delete counts['待复盘'];
  root.querySelector('.qcd-summary b').textContent=percent;
  root.querySelector('.qcd-status').innerHTML=`<span class="pp-scope-label">${statusLabel}</span>`+Object.entries({全部:total,...counts}).map(([key,n])=>
   `<button type="button" data-qcd-state="${key}" aria-pressed="${status===key}">${key} <span>${n}</span></button>`).join('');
  const priority=['未达标','已达标'];
  filtered.sort((a,b)=>{
   if(!sortKey)return priority.indexOf(a.status)-priority.indexOf(b.status)||(b.review||b.launch).localeCompare(a.review||a.launch);
   const x=a[sortKey],y=b[sortKey];
   if(x==null||y==null)return Number(x==null)-Number(y==null);
   return direction*(typeof x==='number'?x-y:x.localeCompare(y,'zh-CN'));
  });
  const size=listPageSize(pager);
  page=Math.min(page,Math.max(1,Math.ceil(filtered.length/size)));
  shown=filtered.slice((page-1)*size,page*size);
  root.querySelector('thead').innerHTML='<tr>'+columns.map(([key,label])=>staticColumns.includes(key)?`<th data-qcd-column="${key}">${label}</th>`:
   `<th aria-sort="${sortKey!==key?'none':direction===1?'ascending':'descending'}"><button type="button" data-qcd-sort="${key}">${label}</button></th>`).join('')+'</tr>';
  root.querySelector('tbody').innerHTML=shown.map((row,i)=>'<tr>'+columns.map(([key])=>`<td>${qcDetailCell(row,key,i)}</td>`).join('')+'</tr>').join('')||
   `<tr><td colspan="${columns.length}">暂无符合条件的记录</td></tr>`;
  scroll.scrollTop=0;
  mountListPager(pager,filtered.length,page,next=>{page=next;render()});
 }
 search.oninput=()=>{page=1;render()};
 root.addEventListener('click',event=>{
  const button=event.target.closest('[data-qcd-filter],[data-qcd-state],[data-qcd-sort],[data-qcd-view]');
  if(!button)return;
  const {qcdFilter,qcdState,qcdSort,qcdView}=button.dataset;
  if(qcdView!=null){
   const row=shown[qcdView];
   upOpenDetail({spuId:row.spuId,start:row.start,end:row.end,platform:detail==='returns'?row.channel:'all',tab:'quality',module:'new'});
   return;
  }
  if(qcdFilter)selected[qcdFilter]=button.value;
  if(qcdState)status=qcdState;
  if(qcdSort){direction=sortKey===qcdSort?-direction:1;sortKey=qcdSort}
  page=1;render();
 });
 render();
}
