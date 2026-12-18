registerProductChainTarget({
 id:'lt-target-page',
 controls:`<label class="lt-year-field"><select id="lt-year" aria-label="目标年度">${dashboardYears(1).map(y=>`<option value="${y}">${y}年</option>`).join('')}</select></label>`,
 markup:`<section class="lt-panel">
  <div class="lt-plan-tools">
   <div id="lt-categories" class="sm-target-options" role="tablist" aria-label="目标链群"></div>
   <div class="lt-data-actions" role="group" aria-label="目标数据操作">${smDataAction('import','导入','data-lt-import')}${smDataAction('download','下载模板','data-lt-download')}<button type="button" class="link" data-lt-history="import">导入记录</button></div>
  </div>
 <div id="lt-error" role="alert"></div><div id="lt-table" tabindex="0" aria-label="生命周期目标表，可横向滚动"></div></section>`,
 onShow(){ltEditor.error='';ltRenderPage()}
});
$('#lifecycle .titlegroup').insertAdjacentHTML('afterend','<button type="button" class="btn" id="lt-open-targets">配置目标</button>');
$('#lt-open-targets').onclick=()=>{
 ltEditor.year=periodFor('lifecycle').year;
 smNavigate(ltRouteHash);
};
window.lifecycleTargetsAudit=()=>({pageOpen:smActiveRoute===ltRouteHash,year:ltEditor.year,category:ltEditor.category,saved:ltClone(ltStore),monthly:Array.from({length:12},(_,m)=>{const q=Math.floor(m/3),parts=ltEditor.category===3?ltStore.years[ltEditor.year]?.mergedParts?.[0]?.[q]:null;return ltAggregate((parts||[ltYearValues(ltEditor.year)[ltEditor.category][0][q]]).map(value=>ltMonthValue(value,m+1))).value}),sourceActuals:withPeriod('lifecycle',()=>Array.from({length:8},(_,stage)=>lifeSumRows(lifeChannelRows(stage))).map(d=>[d.actual,d.yearActual])),dashboard:withPeriod('lifecycle',()=>ltPlans.filter((p,i,a)=>a.findIndex(x=>x.stage===p.stage)===i).map(p=>ltDashboardTotals(p.stage)))});
