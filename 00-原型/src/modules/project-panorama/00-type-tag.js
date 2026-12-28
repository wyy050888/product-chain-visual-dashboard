// 项目类型可按场景展示简称或整改子类型，颜色沿用主类型。
function ppTypeLabel(value){
 return value==='自研开发'?'自研':value==='自选开发'?'自选':value;
}
function projectTypeBadge(type,label=type){
 const tag=document.createElement('span');
 tag.dataset.projectType=type||'—';
 tag.textContent=label||'—';
 return tag.outerHTML;
}
