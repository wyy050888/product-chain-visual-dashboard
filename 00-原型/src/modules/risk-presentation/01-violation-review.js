const rpViolationReviewStorage='dashboard.violation-reviews.v1';
let rpViolationReviews=rpReadViolationReviews();
let rpViolationReviewRevision=0;

function rpReadViolationReviews(){
 try{
  return new Map(Object.entries(JSON.parse(localStorage.getItem(rpViolationReviewStorage)||'{}')));
 }catch{return new Map()}
}

// 平台有违规编号时按编号关联。演示记录按原始事件字段和同日重复序号定位。
function rpIdentifyViolationEvents(events,scope,owner,platform){
 const duplicates=new Map();
 return events.map(event=>{
  const number=event.violationId??event.number;
  const identity=number&&event.shopId
   ?[platform,String(event.shopId),String(number)]
   :[scope,String(owner),platform,event.date,event.type,number??event.id??'',event.linkId??'',event.shopId??'',event.reasonType??'',event.amount??0,event.reason??''];
  const fingerprint=JSON.stringify(identity),ordinal=duplicates.get(fingerprint)||0;
  duplicates.set(fingerprint,ordinal+1);
  return {...event,reviewKey:fingerprint+'#'+ordinal};
 });
}

function rpViolationIsReviewed(event){
 return Boolean(rpViolationReviews.get(event.reviewKey)?.reviewed);
}

function rpSaveViolationReview(key,patch){
 // 在每次保存前读入其它页面已提交的记录，避免覆盖无关批注。
 const records=rpReadViolationReviews(),previous=records.get(key)||{note:'',reviewed:false};
 const next={...previous,...patch};
 if(next.reviewed&&!next.note)return '请先填写排查说明';
 if(previous.note===next.note&&previous.reviewed===next.reviewed)return '';
 if(next.reviewed!==previous.reviewed){
  next.reviewedAt=new Date().toISOString();
  next.reviewedBy=upTodoCurrentUser;
 }
 if(!next.note&&!next.reviewed)records.delete(key);
 else records.set(key,next);
 try{localStorage.setItem(rpViolationReviewStorage,JSON.stringify(Object.fromEntries(records)))}
 catch{return '保存失败，请重试'}
 const changed=Boolean(rpViolationReviews.get(key)?.reviewed)!==next.reviewed;
 rpViolationReviews=records;
 if(changed)rpViolationReviewRevision++;
 return '';
}

function rpViolationScopeCheck(attribute,label,checked,className=''){
 return `<label class="${className}"><input type="checkbox" ${attribute} ${checked!==false?'checked':''}>${label}</label>`;
}
function rpViolationDetailChecks(prefix,state){
 const style='up-violation-quality-check';
 return rpViolationScopeCheck('data-'+prefix+'-violation-quality','展示品质违规统计',state.violationQualityOnly,style)
  +rpViolationScopeCheck('data-'+prefix+'-violation-exclude-reviewed','过滤复核非品质违规',state.violationExcludeReviewed,style);
}

const rpViolationReviewHeaders=['排查说明','操作'];
function rpViolationReviewCells(event){
 const key=esc(event.reviewKey),record=rpViolationReviews.get(event.reviewKey);
 return [
  `<input type="text" class="rp-violation-note" aria-label="排查说明" placeholder="请填写" data-violation-note="${key}" value="${esc(record?.note||'')}">`,
  `<label class="up-violation-quality-check"><input type="checkbox" data-violation-reviewed="${key}" ${record?.reviewed?'checked':''}>复核非品质违规</label>`
 ];
}

function rpMountViolationReview(host,refresh,kind){
 host.onclick=event=>{
  const input=event.target.closest('td')?.querySelector('[data-violation-note]');
  if(input&&event.target!==input)input.focus();
 };
 host.addEventListener('focusout',event=>{
  const input=event.target.closest('[data-violation-note]');
  if(!input)return;
  const key=input.dataset.violationNote,saved=rpViolationReviews.get(key)?.note||'',note=input.value.trim();
  if(note===saved){input.value=saved;return}
  const error=rpSaveViolationReview(key,{note});
  if(error)toast(error);
  input.value=error?saved:note;
 });
 host.onchange=event=>{
  const input=event.target.closest('[data-violation-reviewed]');
  if(!input)return;
  const error=rpSaveViolationReview(input.dataset.violationReviewed,{reviewed:input.checked});
  if(error){
   input.checked=!input.checked;
   toast(error);
   if(input.checked===false)input.closest('tr').querySelector('[data-violation-note]')?.focus();
   return;
  }
  const grids=()=>host.matches('.up-table')?[host]:[...host.querySelectorAll('.up-table')];
  const table=input.closest('.up-table'),left=table?.scrollLeft||0,grid=grids().indexOf(table);
  refresh();
  const refreshed=grids()[grid];
  if(refreshed){
   refreshed.scrollLeft=left;
   [...refreshed.querySelectorAll('[data-violation-reviewed]')]
    .find(control=>control.dataset.violationReviewed===input.dataset.violationReviewed)?.focus({preventScroll:true});
  }
  if($('#riskrail [data-rp-board="'+kind+'"]'))renderRisks([kind]);
 };
}
