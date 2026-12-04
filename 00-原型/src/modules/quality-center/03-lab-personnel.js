function qcLbStaffRows(rows,all,range,view){
 const ctx={...qcPeopleRatingContext,state:{mode:'month',month:{mode:'month',year:+range[0].slice(0,4),value:+range[0].slice(5,7)},week:range[0]}};
 const entries=[],base=qcLbPeople.map(owner=>({owner,category:qcLbChain(owner)}));
 if(view==='评分'){
  const scored=pcPeopleRatingData(ctx).people;
  for(const r of base){
   const s=scored.find(x=>(x.name==='宋文豪'?'宋文毫':x.name)===r.owner);const status=s?.score!=null?'已评分':'暂无评分';
   const item=qcLbRow(r,r.category,status,[r.owner,r.category,s?.score??'—',s?.weeks?.filter(w=>w.row.score!=null).length||0,status]);
   item.scoreName=s?.name;entries.push(item);
  }
 }else if(view==='周报'){
  // 月控件下列出与所选月份有交集的周报，保留原周报的查看、下载与上传权限。
  for(let week=qcLbPeriod('week',range[0])[0];week<=range[1]&&week<=qcLabSnapshotDate;week=shiftDate(week,7)){
   for(const r of base){
    const context={role:'lab',person:r.owner,week},report=qcReadWeeklyReport(context),status=report?'已填报':'未填报';
    const x=qcLbRow(r,r.category,status,[r.owner,r.category,week+' — '+shiftDate(week,6),status]);Object.assign(x,{context,report});entries.push(x);
   }
  }
 }else for(const r of base)entries.push(qcLbRow(r,r.category,'',[r.owner,r.category]));
 const finished=rows.filter(r=>qcLbIn(r.done,range)),labels=['样机测试','店铺拍单测试','故障分析'];
 return {cards:[['岗位人数',base.length,'人'],['样机测试完成',finished.filter(r=>qcLbStage(r)).length,'项'],['店铺拍单测试完成',finished.filter(r=>r.kind===3).length,'单'],[qcLabAnalysisMetric,finished.filter(r=>r.kind===4).length,'件']],
 charts:[{title:'人员测试产出',labels,rows:base.map(({owner})=>{const rs=finished.filter(r=>r.owner===owner);return [owner,[rs.filter(r=>qcLbStage(r)).length,rs.filter(r=>r.kind===3).length,rs.filter(r=>r.kind===4).length]]}),action:'owner'}],
 entries,filters:[qcLbGroup('band','链群',qcLbChains),...(view==='周报'?[qcLbGroup('status','状态',['已填报','未填报'])]:[])],ctx,
 headers:view==='评分'?['人员','链群','月度评分','已计分周数','状态','操作']:['人员','链群','报告周期','状态','操作'],search:'搜索人员 / 链群',title:'人员明细'};
}
function qcLbMatrix(entries,rows,all,range){
 if(!entries.length)return '<div class="empty">无匹配人员</div>';
 const groups=qcLabMetrics.groups,cols=groups.flatMap(g=>g.columns),roster=entries.map(x=>[[x.band],[{name:x.owner}]]);
 const selected=new Set(entries.map(x=>x.owner)),totals=qcLbMetricValues(rows.filter(r=>selected.has(r.owner)),range,selected.size===1?entries[0].band:null,all);
 return qcMetricGrid(roster,qcMetricHeaders(groups,range,true),cols,p=>qcLbMetricValues(rows.filter(r=>r.owner===p.name),range,qcLbChain(p.name),all),groups,totals,true);
}
