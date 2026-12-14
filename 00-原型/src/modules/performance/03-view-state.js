// 根节点上的 :has 会把局部筛选扩散到整页。仅在模块搬移、视图显隐或弹窗变化时同步状态。
(() => {
 const page=document.querySelector('main.page');
 if(!page)return;
 const overlay=document.getElementById('overlay');
 const viewObserver=new MutationObserver(syncView);
 function syncView(){
  viewObserver.disconnect();
  viewObserver.observe(page,{childList:true});
  let department=false;
  for(const child of page.children){
   if(child.id!=='department-view'&&child.id!=='purchasing-view')continue;
   viewObserver.observe(child,{attributes:true,attributeFilter:['hidden']});
   if(!child.hidden)department=true;
  }
  document.body.classList.toggle('dashboard-signals',!department);
  document.body.classList.toggle('dashboard-risk-home',document.getElementById('risk')?.parentElement===page);
 }
 function syncModal(){
  const locked=(overlay&&!overlay.hidden)||!!document.querySelector('dialog:modal');
  document.documentElement.classList.toggle('dashboard-modal-open',locked);
 }
 const modalObserver=new MutationObserver(syncModal);
 if(overlay)modalObserver.observe(overlay,{attributes:true,attributeFilter:['hidden']});
 modalObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 document.addEventListener('close',syncModal,true);
 syncView();
 syncModal();
})();
