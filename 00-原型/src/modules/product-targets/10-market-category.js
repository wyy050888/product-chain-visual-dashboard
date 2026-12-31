// 公共三级类目接口的原型数据。末级名称与品牌份额数据中的品类对应。
const ptMarketCategories={
 电风扇:{落地扇:['直流落地扇','交流落地扇'],循环扇:['台式循环扇','落地循环扇']},
 电暖器:{暖风机:['桌面暖风机','立式暖风机'],电热油汀:['标准油汀','带烘衣架油汀']},
 吸尘器:{手持吸尘器:['有线手持吸尘器','无线手持吸尘器'],桶式吸尘器:['干式桶吸','干湿两用桶吸']},
 洗地机:{家用洗地机:['单滚刷洗地机','双滚刷洗地机'],商用洗地机:['手推式洗地机','驾驶式洗地机']},
 除螨仪:{有线除螨仪:['有线拍打式除螨仪','有线滚刷式除螨仪'],无线除螨仪:['无线拍打式除螨仪','无线滚刷式除螨仪']}
};
// 预设目标用一级类目，配置页保存末级类目。各级沿用同一链群归属。
const ptMarketChainByCategory=new Map();
for(const [root,chain] of Object.entries({电风扇:'环境',电暖器:'环境',吸尘器:'清洁',洗地机:'清洁',除螨仪:'清洁'})){
 ptMarketChainByCategory.set(root,chain);
 for(const [group,items] of Object.entries(ptMarketCategories[root])){
  ptMarketChainByCategory.set(group,chain);
  for(const item of items)ptMarketChainByCategory.set(item,chain);
 }
}
function ptBindMarketCategory(trigger,panel){
 const columns=panel.querySelectorAll('[role=group]');
 let chosen=[],path=[];
 function browse(next){
  const [root,group]=next;
  const options=[Object.keys(ptMarketCategories),Object.keys(ptMarketCategories[root]||{}),ptMarketCategories[root]?.[group]||[]];
  columns.forEach((col,i)=>{
   // 仅重绘下级，避免悬浮和键盘焦点丢失。
   if(!col.children.length||next[i-1]!==path[i-1]){
    col.innerHTML=options[i].map(name=>`<div class="ssi-category-option"><button type="button" class="ssi-category-label" data-level="${i}" value="${esc(name)}">${esc(name)}${i<2?'<span class="ssi-category-arrow" aria-hidden="true"></span>':''}</button></div>`).join('');
   }
   for(const item of col.children)item.classList.toggle('is-active',item.firstElementChild.value===next[i]);
  });
  path=next;
 }
 function position(){
  const a=trigger.getBoundingClientRect(),p=panel.getBoundingClientRect();
  const left=Math.max(8,Math.min(a.left,innerWidth-p.width-8)),above=a.bottom+8+p.height>innerHeight&&a.top>innerHeight-a.bottom;
  panel.style.left=left+'px';
  panel.style.top=Math.max(8,above?a.top-p.height-8:a.bottom+8)+'px';
  panel.dataset.placement=above?'top':'bottom';
  panel.style.setProperty('--ssi-category-arrow-left',a.left+a.width/2-left+'px');
 }
 panel.addEventListener('beforetoggle',e=>{
  if(e.newState==='open')browse(chosen.length?chosen:[Object.keys(ptMarketCategories)[0],Object.keys(Object.values(ptMarketCategories)[0])[0]]);
 });
 panel.addEventListener('toggle',e=>{
  const open=e.newState==='open';
  trigger.setAttribute('aria-expanded',String(open));
  if(open){position();window.addEventListener('resize',position);document.addEventListener('scroll',position,true)}
  else{window.removeEventListener('resize',position);document.removeEventListener('scroll',position,true)}
 });
 function choose(e){
  const button=e.target.closest('button[data-level]');
  if(!button)return;
  const level=Number(button.dataset.level),next=path.slice(0,level).concat(button.value);
  if(level<2){
   if(path[level]!==button.value){
    if(level===0)next.push(Object.keys(ptMarketCategories[next[0]])[0]);
    browse(next);
   }
  }else if(e.type==='click'){
   chosen=next;
   trigger.value=button.value;
   trigger.querySelector('span').textContent=trigger.title=chosen.join(' / ');
   panel.hidePopover();
   trigger.focus({preventScroll:true});
  }
 }
 panel.addEventListener('mouseover',choose);
 panel.addEventListener('click',choose);
}
