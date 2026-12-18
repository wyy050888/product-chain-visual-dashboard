const qcLbOrderDimensions=[['platform','分平台'],...qcLbCategoryBrandDimensions];

function qcLbOrderGroup(row,field){
 if(field==='brand')return qcLbBrandFromProduct(row);
 return (field==='category'?qcLbProductCategory(row.category):row[field]?.trim())||'未登记';
}

function qcLbOrderProgress(plan,actual,bands,weekly,dimension){
 const title='拍单测试进度',readOnly=dimension==='brand';
 if(weekly){
  return {title,labels:['本月计划数','本周完成'],barSeries:[1],palette:[5,0],readOnly,action:dimension,
   rows:bands.map(name=>[name,[plan.filter(row=>row.band===name).length,actual.filter(row=>row.band===name).length]])};
 }
 return {...qcLbTestProgress(title,plan,bands),sub:'',action:dimension,readOnly,fullWidth:false};
}

function qcLbOrders(rows,range,mode,scope,ledger){
 const orders=rows.filter(r=>r.kind===3),weekly=mode==='week';
 const months=range.map(date=>date.slice(0,7));
 const planMonth=row=>qcLbPlanDate(row).slice(0,7);
 const monthPlan=orders.filter(row=>qcLbIn(planMonth(row),months));
 const detailPlan=weekly?qcLbPlan(orders,range,'week'):monthPlan;
 const actual=orders.filter(r=>qcLbIn(r.done,range));
 const testedOrders=ledger.filter(r=>qcLbOrderTestedInRange(r,range));
 const good=testedOrders.filter(r=>r.result==='合格').length;
 const failed=testedOrders.filter(r=>r.result==='不合格').length;
 const {dimension}=scope,band=r=>qcLbOrderGroup(r,dimension);
 const bands=[...new Set([...monthPlan,...actual,...testedOrders].map(band))].sort();
 const standard=dimension==='brand'?qcLbBrandOptions:dimension==='category'?qcLbProductCategories:[];
 const orderedBands=[...new Set([...standard,...bands])];
 const plan=monthPlan.map(r=>({band:band(r),status:!r.done?'未测试':r.done.slice(0,7)===planMonth(r)?'按时测试':'延期测试'}));
 const result=testedOrders.map(r=>({band:band(r),status:r.result}));
 const [onTime,late]=qcLbTestStates.map(status=>plan.filter(r=>r.status===status).length);
 const tested=onTime+late;
 const tabs={attribute:'data-lb-special-dimension',options:qcLbOrderDimensions,selected:dimension,label:'拍单测试分组',inHeader:true};
 const entries=detailPlan.filter(r=>!r.done).map(r=>{
  const values=qcLbLedgerValues(qcLbOrderLedgerColumns,{...r,...r.detail,id:r.demo?'':r.id});
  return {...qcLbRow(r,band(r),'未完成',values),platform:qcLbOrderGroup(r,'platform'),category:qcLbOrderGroup(r,'category')};
 });
 const filters=[['platform','拍单平台'],['category','产品类目']].map(([field,label])=>
  qcLbGroup(field,label,[...new Set(detailPlan.map(r=>qcLbOrderGroup(r,field)))].sort()));
 return {
  cards:[
   qcLbKpi('总任务 / 已测试',plan.length+' / '+tested,'单'),
   qcLbKpi('按时完成率',qcLbRatio(onTime,plan.length)),
   qcLbKpi('合格数 / 不合格数',good+' / '+failed,'单'),
   qcLbKpi('合格率',qcLbRatio(good,testedOrders.length))
  ],
  charts:[
   {...qcLbOrderProgress(plan,actual.map(r=>({band:band(r)})),orderedBands,weekly,dimension),tabs},
   {...qcLbTestResultChart('拍单测试结果',result,orderedBands),tabs},
   qcLbScopedPhenChart(actual.filter(r=>r.result==='不合格'),scope.phenomenon,qcLbOrderGroup)
  ],
  headers:qcLbOrderLedgerColumns.map(([label])=>label),entries,filters,
  formatCell:(value,column)=>column===0&&['','-','—'].includes(String(value??'').trim())?'':undefined,
  search:'搜索产品 / 拍单平台 / 拍单工程师',title:'未完成拍单测试清单'
 };
}
