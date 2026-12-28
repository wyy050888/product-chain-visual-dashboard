// 产品两榜平台多选；店铺独立单选且不提供全平台，数量取完整入榜集合。
function rpPlatformMenuLabel(platform){
 return platform==='all'?'<span>全平台</span>':rpPlatformMark(platform);
}
// 产品违规卡按 SPU 合并，抽屉按平台分行；全平台只计一次同一 SPU。
function rpPlatformPoolCounts(kind,rows){
 const counts=new Map(qrPlatforms.map(platform=>[platform,0]));
 counts.set('all',kind===0?new Set(rows.map(row=>row.spuId??row.id)).size:rows.length);
 for(const row of rows){
  const platforms=kind===0?(row.violatedPlatforms??[row.platform]):[row.channel];
  for(const platform of platforms)if(counts.has(platform))counts.set(platform,counts.get(platform)+1);
 }
 return counts;
}
function rpPlatformCounts(kind,currentRows){
 const selected=rpCardPlatform(kind);
 const matchSeason=rows=>rows.filter(row=>rpMatchesProduct(row,rpCardProductFilters(kind)));
 // 品质和退货按平台记录、店铺按所属平台分组；亏损须按各平台重新判定净利，不能拆分公司亏损结果。
 if(rpHomeQualityKinds.includes(kind))return rpPlatformPoolCounts(kind,matchSeason(rpRowsForPlatform(kind,'all')));
 return new Map(['all',...qrPlatforms].map(platform=>{
  const count=platform===selected?currentRows.length:matchSeason(rpRowsForPlatform(kind,platform)).length;
  return [platform,count];
 }));
}
function rpPlatformMenu(kind,rows){
 if([3,4].includes(kind))return `<div class="rp-filter-groups rp-card-facets">${rpCardSeasonTags(kind)}${rpCardChainControl(kind)}</div>`;
 const value=rpCardPlatform(kind),multiple=rpQualityPlatformKinds.includes(kind),counts=rpPlatformCounts(kind,rows),label=rpRankingName(kind)+'平台';
 const includeAll=kind!==1,hint='入榜记录数随期间和筛选条件更新'+(kind===0?'；同一SPU全平台去重，选择平台仅筛选该平台有品质处罚的SPU，不改变全平台排序依据。':[6,8].includes(kind)?'。'+primaryChannelRule+'按本期主销渠道筛选，每个 SPU 只统计一次。':kind===1?'；按店铺所属平台统计':'；全平台沿用整体统计口径，不将各平台数量相加');
 const buttons=[...(includeAll?['all']:[]),...qrPlatforms].map(platform=>{
  const selected=pfOptionSelected(value,platform),name=platform==='all'?'全平台':platform,count=counts.get(platform);
  return '<button type="button" class="rp-platform-tag" role="'+(multiple?'checkbox':'radio')+'" tabindex="'+(multiple||selected?'0':'-1')+'" aria-checked="'+selected+'" aria-label="'+esc(name+'，'+count+'条入榜记录')+'" title="'+esc(name+' · '+count+'条入榜记录')+'" data-rp-platform-option="'+platform+'">'+rpPlatformMenuLabel(platform)+'<b class="rp-platform-count">'+count+'</b></button>';
 }).join('');
 const facets=multiple?rpReturnProductTypeControl(kind)+rpCardSeasonTags(kind)+rpCardChainControl(kind):'';
 return `<div class="rp-platform-menu rp-card-facets${facets?' rp-filter-groups':''}" data-rp-platform-menu="${kind}"><div class="rp-platform-tags" ${[6,8].includes(kind)?'data-preserve-terms ':''}role="${multiple?'group':'radiogroup'}" aria-label="${esc(label)}" title="${esc(hint)}">${buttons}</div><select ${multiple?'multiple ':''}hidden tabindex="-1" data-rp-card-platform="${kind}" aria-label="${esc(label)}">${rpPlatformOptions(value,includeAll)}</select>${facets}</div>`;
}
// 多选方向键只移动焦点；焦点移出可见区域时只滚动标签条。
function rpFocusPlatformOption(button){
 if(!button)return;button.focus({preventScroll:true});
 const strip=button.closest('.rp-platform-tags'),item=button.getBoundingClientRect(),box=strip.getBoundingClientRect();
 if(item.left<box.left)strip.scrollLeft-=box.left-item.left+3;
 else if(item.right>box.right)strip.scrollLeft+=item.right-box.right+3;
}
document.addEventListener('click',event=>{
 const option=event.target.closest('#riskrail [data-rp-platform-option]');if(!option)return;
 const menu=option.closest('[data-rp-platform-menu]'),kind=menu.dataset.rpPlatformMenu,value=option.dataset.rpPlatformOption;
 const select=menu.querySelector('select');
 const next=rpQualityPlatformKinds.includes(Number(kind))?pfToggleChoice(rpPlatformValue(select),value):value;
 pfControlSet(select,next);select.dispatchEvent(new Event('change',{bubbles:true}));
 rpFocusPlatformOption(document.querySelector('#riskrail [data-rp-platform-menu="'+kind+'"] [data-rp-platform-option="'+value+'"]'));
});
document.addEventListener('keydown',event=>{
 const option=event.target.closest('#riskrail [data-rp-platform-option]');if(!option||event.altKey||event.ctrlKey||event.metaKey)return;
 if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
 event.preventDefault();
 const options=[...option.closest('.rp-platform-tags').querySelectorAll('[data-rp-platform-option]')],index=options.indexOf(option);
 const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+options.length)%options.length;
 if(rpQualityPlatformKinds.includes(Number(option.closest('[data-rp-platform-menu]').dataset.rpPlatformMenu)))rpFocusPlatformOption(options[next]);
 else options[next].click();
},true);
