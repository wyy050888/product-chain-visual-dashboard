// 供应商配置统一从总看板的系统管理进入。
grid.addEventListener('click',event=>{
 const button=event.target.closest('[data-scp-import-strategic]');
 if(button)smNavigate(ssiRoute,button.dataset.scpImportStrategic);
});
Sr=renderSuppliers;
mee=scpRender;
cee=scpRenderSourcingHelp;
const refreshSupplierSettings=()=>{
 if(!grid.isConnected)return;
 const targets=localStorage.getItem(stStorageKey),next=ssiLoad();
 if(targets===stLoadedValue&&next.revision===ssiStore.revision)return;
 stReload();
 ssiStore=next;ssiApply();scpRepaint();
};
window.addEventListener('pageshow',refreshSupplierSettings);
window.addEventListener('storage',event=>{
 if([null,SSI_STORAGE,stStorageKey].includes(event.key))refreshSupplierSettings();
 if(event.key===materialSummaryKey&&grid.isConnected)scpRepaint();
});

// 部门页头在窄屏会换行，二级定位需要避开实际占用的高度。
function syncSupplierHeader(){
 const header=grid.closest('#pb-management')?.querySelector(':scope > .sectionhead');
 if(!header)return;
 const top=(parseFloat(getComputedStyle(header).top)||0)+header.offsetHeight;
 grid.closest('#pb-suppliers')?.style.setProperty('--supplier-nav-top',top+'px');
}
const supplierHeaderObserver=new ResizeObserver(syncSupplierHeader);
supplierHeaderObserver.observe(grid);
grid.addEventListener('pb:supplier-mounted',()=>{
 syncSupplierHeader();
 if(!grid.querySelector('.scp-machine-section'))scpRender();
 else scpMountTierLinks();
});
