// 同帧先测量、后写入；按测量函数和宿主去重，避免各模块交替读写强制重排。
const dashboardLayoutJobs=new Map();let dashboardLayoutFrame=0;
// 同一批变更只处理最外层容器。沿父链查找，避免每个节点和全部候选逐对比较。
function dashboardChangedRoots(scopes,visit){
 for(const node of scopes){
  if(!node.isConnected)continue;
  let parent=node.parentNode;
  while(parent&&!scopes.has(parent))parent=parent.parentNode;
  if(!parent)visit(node);
 }
}
function dashboardQueueLayout(target,measure){
 let targets=dashboardLayoutJobs.get(measure);
 if(!targets){targets=new Set();dashboardLayoutJobs.set(measure,targets)}
 targets.add(target);if(dashboardLayoutFrame)return;
 dashboardLayoutFrame=requestAnimationFrame(()=>{
  dashboardLayoutFrame=0;
  const batch=[...dashboardLayoutJobs];dashboardLayoutJobs.clear();
  const writes=[];
  for(const [read,hosts] of batch)for(const host of hosts)if(host.isConnected){const write=read(host);if(write)writes.push(write)}
  for(const write of writes)write();
 });
}
function dashboardMeasureResetScroll(host){if(host.scrollTop)return ()=>{host.scrollTop=0}}

function dashboardOffscreenSizes(nodes){
 const offscreen=[];
 for(const node of nodes){
  const rect=node.getBoundingClientRect();
  if(!rect.height||(rect.bottom>0&&rect.top<window.innerHeight))continue;
  const css=getComputedStyle(node);
  const insets=['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth']
   .reduce((sum,key)=>sum+(parseFloat(css[key])||0),0);
  offscreen.push({node,contentHeight:Math.max(0,rect.height-insets)});
 }
 return offscreen;
}

// 遮罩打开时，保留屏外模块的原高度，跳过其内部布局和绘制。
function dashboardMeasureOffscreen(nodes,paused){
 const offscreen=dashboardOffscreenSizes(nodes.filter(node=>!paused.has(node)));
 return ()=>{
  for(const {node,contentHeight} of offscreen){
   const style=node.style;
   paused.set(node,[style.contentVisibility,style.containIntrinsicBlockSize]);
   style.containIntrinsicBlockSize=contentHeight+'px';
   style.contentVisibility='hidden';
  }
 };
}
function dashboardRestoreOffscreen(paused){
 for(const [node,[visibility,size]] of paused){
  node.style.contentVisibility=visibility;
  node.style.containIntrinsicBlockSize=size;
 }
 paused.clear();
}

// 图表输出未变时保留已有SVG、悬浮事件和布局结果；宿主被其他视图重建后仍重新挂载。
const dashboardRenderedMarkup=new WeakMap();
function dashboardRenderMarkup(host,markup){
 const previous=dashboardRenderedMarkup.get(host);
 if(previous?.markup===markup&&previous.first===host.firstChild)return false;
 host.innerHTML=markup;dashboardRenderedMarkup.set(host,{markup,first:host.firstChild});return true;
}
