// 采购部保留原来的页面和导航。仅在供应商模块内适配旧运行环境，复用总看板的业务源文件。
const DATA_CUTOFF=R, dashboardToday=Mt, dashboardYears=mr, dashboardPeriodLimit=Wc, bounds=T, shiftDate=q;
const filterCatalog=ce, chains=U, pbPeople=Ve, pbOwner=wu, projects=Gt, sampleProjectRows=d0, sampleSpus=yt, pcChain=cr;
const upProduct=We, kpmGradeAssessment=uc, kpmGradeBadge=YX, upSummary=re, upMoney=Ze, titleProduct=po;
const esc=h, openModal=V, closeModal=_e, toast=K, numberSignalClass=yg, downloadImportTemplate=np, cwReadFile=d2;
const groupFilterField=Jf, rpSortHeader=qd, rpSortRows=_r, rpSortCycle=Mn, rpApplySortAria=Gs, mountListPager=wt, listPageSize=E;
const pfSelected=Be, pfControlValue=dt, pfMultiMount=si, pfIncludes=ye, pfControlSet=ka;
let renderSuppliers, drawerProfile=Fa;
const bindRender=(_,render)=>render;
const stRoute='#system-supplier-targets';
function smNavigate(route,tier){
 const settings=route===stRoute?stEditor:{tier};
 sessionStorage.setItem('supplier-settings-entry',JSON.stringify({route,...settings}));
 location.assign('index.html'+location.search+route);
}
// 旧节点上绑定了旧版筛选、导入、排序事件，保留容器属性并只接入一次共享控制器。
const originalGrid=$('#suppliergrid');
const grid=originalGrid.cloneNode(false);
originalGrid.replaceWith(grid);
$('#st-open-targets')?.remove();
function periodSelectFields(p,label,attribute='data-time',maxDate){
 const years=dashboardYears(0,p.year).reverse().filter(year=>!maxDate||year<=+maxDate.slice(0,4));
 const year=`<select ${attribute}-year aria-label="${label}年份">${years.map(year=>`<option value="${year}" ${p.year===year?'selected':''}>${year} 年</option>`).join('')}</select>`;
 if(p.mode==='year')return year;
 const limit=dashboardPeriodLimit(p,maxDate);
 const month=p.mode==='month';
 return year+`<select ${attribute}-value aria-label="${label}${month?'月份':'季度'}">${Array.from({length:limit},(_,i)=>`<option value="${i+1}" ${p.value===i+1?'selected':''}>${month?(i+1)+' 月':'Q'+(i+1)}</option>`).join('')}</select>`;
}

function kpmListedBy({actualLaunch,platformStarts},end,platforms){
 if(!actualLaunch||actualLaunch>end)return false;
 if(!platformStarts)return true;
 const selected=platforms==='all'?filterCatalog.platforms:platforms;
 return selected.some(platform=>platformStarts[platform]&&platformStarts[platform]<=end);
}
