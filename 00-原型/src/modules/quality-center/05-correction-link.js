function qcOpenCorrectionList({cycle,kind,chain,owner}){
 if(!qcCan('cost-benefit')||chain&&!qcIncludesChain('cost-benefit',chain)){
  toast('当前账号无权查看该范围的整改收益明细');return;
 }
 const url=new URL(location.href);
 const board=qualityEntryView.dataset.board;
 url.hash=board==='director'?'':'qc-board-'+board;
 const fields={type:cycle+kind,chain,owner,mode:qcPeopleState.mode,date:qcPeopleState.date};
 for(const [key,value] of Object.entries(fields)){
  if(value)url.searchParams.set('qc-cost-'+key,value);
  else url.searchParams.delete('qc-cost-'+key);
 }
 window.open(url.href,'_blank','noopener');
}

function qcCorrectionEntry(categories){
 if(qcEntryBoard()&&qcEntryBoard()!==qualityEntryView.dataset.board)return null;
 const params=new URLSearchParams(location.search),get=key=>params.get('qc-cost-'+key);
 const type=get('type'),mode=get('mode'),date=get('date'),chain=get('chain');
 if(!ppCorrectionTypes.includes(type)||!['month','quarter','year'].includes(mode)||!ppDate(date))return null;
 const category=chain==='厨电'?'厨房':chain||'all';
 if(!categories.includes(category)&&chain)return null;
 return {type,mode,date,category,owner:get('owner')||''};
}

function qcCostListTools(owner){
 return `<div class="qc-cost-list-tools">
  <input type="search" data-qc-cost-owner aria-label="品质" placeholder="搜索品质人员" autocomplete="off" value="${esc(owner)}">
 </div>`;
}
