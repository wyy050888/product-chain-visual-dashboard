const qcLbFaultStatuses=['待分析','待改善'];

function qcLbFaultGroup(row,field){
 if(field==='brand')return qcLbBrandFromProduct(row);
 const category=qcLbProductCategory(row.category),chain=qcLbChain(row.owner);
 return category||(qcLbProductCategories.includes(chain)?chain:'未登记');
}

function qcLbFaultEntry(row,status,at){
 const fields={...row,...row.detail,id:row.demo?'':row.id,factory:row.demo?'':row.factory};
 if(row.done>at){
  for(const field of ['done','result','symptom','analysis','photo','factoryCause','improvement','confirmation','closed'])fields[field]='';
 }
 if(fields.closed>at){fields.confirmation='';fields.closed=''}
 if(fields.sentBack>at)fields.sentBack='';
 return qcLbRow(row,qcLbFaultGroup(row,'category'),status,qcLbLedgerValues(qcLbFaultLedgerColumns,fields));
}

function qcLbFaultLedger(pending,ng,at){
 const [analysis,improvement]=qcLbFaultStatuses;
 const entries=[
  ...pending.map(row=>qcLbFaultEntry(row,analysis,at)),
  ...ng.filter(row=>!qcLbFaultImproved(row,at)).map(row=>qcLbFaultEntry(row,improvement,at))
 ];
 const categories=[...new Set([...qcLbProductCategories,...entries.map(row=>row.band)])];
 return {
  title:'市场问题机清单',headers:qcLbFaultLedgerColumns.map(([label])=>label),entries,
  filters:[
   qcLbGroup('band','类目',categories),
   {...qcLbGroup('status','状态',qcLbFaultStatuses),includeAll:false}
  ],
  search:'搜索机型 / 分析编号 / 工厂 / 分析人 / 责任人'
 };
}

function qcLbFaultImproved(row,at){
 const confirmation=row.confirmation?.trim().toUpperCase();
 return ['已改善','OK'].includes(confirmation)&&(!row.closed||row.closed<=at);
}

function qcLbFaultImprovementChart(ng,at,dimension){
 const byAssignee=dimension==='assignee';
 const band=byAssignee?row=>row.partner?.trim()||'未分配':row=>qcLbFaultGroup(row,'category');
 const labels=['已改善','未改善'];
 const items=ng.map(row=>({band:band(row),status:qcLbFaultImproved(row,at)?labels[0]:labels[1]}));
 const observed=[...new Set(items.map(row=>row.band))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
 const bands=byAssignee?observed:[...new Set([...qcLbProductCategories,...observed])];
 return {
  title:'改善履约',labels,palette:[0,2],readOnly:true,chartStyle:'matrix',rowLabel:byAssignee?'责任人':'类目',
  extraCounts:[{label:'需改善',value:([improved,pending])=>improved+pending}],
  rows:qcLbTotals(items,'band',labels,bands),
  tabs:{attribute:'data-lb-fault-improvement-dimension',options:[['category','分类目'],['assignee','分责任人']],
   selected:dimension,label:'改善履约分组',inHeader:true}
 };
}

function qcLbFaults(rows,range,scope){
 const {at,tested:done,ok,ng}=qcLbFaultTestResults(rows,range);
 const pending=rows.filter(r=>r.kind===4&&r.received&&r.received<=at&&(!r.done||r.done>at));
 const {dimension}=scope,band=row=>qcLbFaultGroup(row,dimension);
 const standard=dimension==='brand'?qcLbBrandOptions:qcLbProductCategories;
 const testedByBand=new Map();
 for(const row of done){
  const name=band(row);
  testedByBand.set(name,(testedByBand.get(name)||0)+1);
 }
 const bands=[...new Set([...standard,...testedByBand.keys()])];
 const passed=new Set(ok),failed=new Set(ng);
 const result=done.map(row=>({band:band(row),status:passed.has(row)?'合格':failed.has(row)?'不合格':''}));
 const tabs={attribute:'data-lb-special-dimension',options:qcLbCategoryBrandDimensions,selected:dimension,label:'市场问题机测试分组',inHeader:true};
 return {
  cards:[
   qcLbKpi('已测试',done.length,'件'),
   qcLbKpi('OK 数 / NG 数',ok.length+' / '+ng.length,'件'),
   qcLbKpi('合格率',qcLbRatio(ok.length,done.length))
  ],
  charts:[
   {...qcLbTestResultChart('市场问题机测试结果',result,bands),labels:['OK 数','NG 数'],tabs,
    extraCounts:[{label:'已测试',value:(_counts,name)=>testedByBand.get(name)||0}]},
   qcLbFaultImprovementChart(ng,at,scope.improvementDimension),
   qcLbScopedPhenChart(ng,scope.phenomenon,qcLbFaultGroup)
  ],
  ...qcLbFaultLedger(pending,ng,at)
 };
}
