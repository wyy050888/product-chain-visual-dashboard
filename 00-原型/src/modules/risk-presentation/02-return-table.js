// 主销渠道退货榜共用表头和数值，完整榜单另外保留经营信息。
function rpReturnColumns(kind){
 const {start,end}=upWindow(),day=date=>Number(date.slice(5,7))+'/'+Number(date.slice(8));
 const gsv=(start===end?day(start):day(start)+'–'+day(end))+' GSV';
 const labels={return:'总退',received:'已收退',unreceived:'未收退',gsv};
 const keys=kind===6?rpReturnCardKeys:rpDeviationCardKeys;
 return keys.map(key=>{
  const rate=key.replace(/(Growth|Target)$/,'');
  return {key,label:key.endsWith('Target')?'目标'+labels[rate]:key.endsWith('Growth')?labels[rate]+'环比':labels[key]};
 });
}
function rpReturnProduct(kind,row,list=false){
 const product=upIdentity(row),type=product.developmentType;
 const tag=['自研','自选'].includes(type)?`<span class="nsp-assessment-project-type" data-project-type="${type}">${type}</span>`:'';
 const image=productThumbnail(row.name,product.image,rpRankingIdentity(row).isNew);
 const tail=list?rpRankingGradeMarkup(row):rpProductDetailLink(row.name,rpPlatformDetailAttr(row.spuId,row.channel));
 const code=list?`<small>SPU码：${esc(product.spuCode)}</small>`:'';
 return `<div class="rp-return-product rp-identity">${image}<div><div class="rp-return-name"><b title="${esc(row.name)}">${esc(row.name)}</b>${rpPlatformMark(row.channel,{primary:true})}${tag}${tail}</div>${code}</div></div>`;
}
function rpReturnValue(kind,field){
 const deviation=kind===8&&['return','received'].includes(field.key);
 const delta=deviation&&field.target!=='偏差 —'?`<em class="${field.targetTone}">${rpTargetText({...field,noNumericSignal:true})}</em>`:'';
 const tone=field.key.endsWith('Growth')?field.tone:'';
 return `<div class="rp-return-value" data-rp-field="${field.key}" data-value="${Number.isFinite(field.sortValue)?field.sortValue:''}"><strong class="${tone}">${esc(field.value)}</strong>${delta}</div>`;
}
function rpReturnTable(kind,rows){
 if(!rows.length)return '';
 const columns=rpReturnColumns(kind);
 const headers=columns.map(({key,label})=>`<th scope="col" data-rp-metric-label="${key}">${esc(label)}</th>`).join('');
 const body=rows.map((row,index)=>{
  const fields=rpFields(kind,row,columns.map(col=>col.key));
  const product=`<div class="rp-return-identity"><span class="rank">${String(index+1).padStart(2,'0')}</span>${rpReturnProduct(kind,row)}</div>`;
  return `<tr class="rp-return-row" data-rp-kind="${kind}" data-rp-row="${kind}:${row.id}" data-rp-spu="${esc(row.spuId)}" data-rp-platform-row="${esc(row.channel)}"><td>${product}</td>${fields.map(f=>'<td>'+rpReturnValue(kind,f)+'</td>').join('')}</tr>`;
 }).join('');
 return `<table class="rp-return-grid" aria-label="${esc(rpRankingName(kind))}"><thead><tr><th scope="col">产品信息</th>${headers}</tr></thead><tbody>${body}</tbody></table>`;
}
