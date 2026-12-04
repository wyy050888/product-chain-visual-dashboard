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

function qcLbOrders(rows,range,mode,scope){
 const orders=rows.filter(r=>r.kind===3),weekly=mode==='week';
 // 原型 12 月首周跨月时仍使用 12 月计划，实际完成按测试日期统计。
 const planAnchor=qcUsesDecember(range)?qcDecember.start:range[0];
 const monthPlan=qcLbPlan(orders,qcLbPeriod('month',planAnchor),'month');
 const detailPlan=weekly?qcLbPlan(orders,range,'week'):monthPlan;
 const actual=orders.filter(r=>qcLbIn(r.done,range)),judged=actual.filter(r=>qcLbTestVerdicts.includes(r.result));
 const bad=judged.filter(r=>r.result==='不合格'),good=judged.length-bad.length;
 const {dimension}=scope,band=r=>qcLbOrderGroup(r,dimension);
 const bands=[...new Set([...monthPlan,...actual].map(band))].sort();
 const standard=dimension==='brand'?qcLbBrandOptions:dimension==='category'?qcLbProductCategories:[];
 const orderedBands=[...new Set([...standard,...bands])];
 const plan=monthPlan.map(r=>({band:band(r),status:qcLbTestState(r,qcLabSnapshotDate,qcLbPlanDate(r))}));
 const result=judged.map(r=>({band:band(r),status:r.result}));
 const [onTime,late]=qcLbTestStates.map(status=>plan.filter(r=>r.status===status).length);
 const tested=weekly?actual.length:onTime+late;
 const tabs={attribute:'data-lb-special-dimension',options:qcLbOrderDimensions,selected:dimension,label:'拍单测试分组',inHeader:true};
 const entries=detailPlan.filter(r=>!r.done||r.done>qcLabSnapshotDate).map(r=>{
  const values=qcLbLedgerValues(qcLbOrderLedgerColumns,{...r,...r.detail,id:r.demo?'':r.id});
  return {...qcLbRow(r,band(r),'未完成',values),platform:qcLbOrderGroup(r,'platform'),category:qcLbOrderGroup(r,'category')};
 });
 const filters=[['platform','拍单平台'],['category','产品类目']].map(([field,label])=>
  qcLbGroup(field,label,[...new Set(detailPlan.map(r=>qcLbOrderGroup(r,field)))].sort()));
 return {
  cards:[
   qcLbKpi('计划数 / 已测试',plan.length+' / '+tested,'单'),
   qcLbKpi('按时完成率',weekly?'—':qcLbRatio(onTime,plan.length)),
   qcLbKpi('合格数 / 不合格数',good+' / '+bad.length,'单'),
   qcLbKpi('测试合格率',qcLbRatio(good,judged.length))
  ],
  charts:[
   {...qcLbOrderProgress(plan,actual.map(r=>({band:band(r)})),orderedBands,weekly,dimension),tabs},
   {...qcLbTestResultChart('拍单测试结果',result,orderedBands),tabs},
   ...qcLbDefectCharts(bad,scope,qcLbOrderGroup,'单')
  ],
  headers:qcLbOrderLedgerColumns.map(([label])=>label),entries,filters,
  formatCell:(value,column)=>column===0&&['','-','—'].includes(String(value??'').trim())?'':undefined,
  search:'搜索产品 / 拍单平台 / 拍单工程师',title:'未完成拍单测试清单'
 };
}
