const pcKpiBackupBooks=new Map(),pcKpiBackupLoads=new Map();
function pcKpiStorageKey(dept,quarter){return 'people-rating.kpi.v1.'+dept+'.'+quarter}

function pcKpiBook(dept,quarter){
 const key=pcKpiStorageKey(dept,quarter),backup=pcKpiBackupBooks.get(key);
 let local;
 try{local=JSON.parse(localStorage.getItem(key))}catch{}
 // 旧版只存于 localStorage，没有保存时间。两个存储都有记录时取最后确认的版本。
 return backup&&(!local||backup.savedAt>=Number(local.savedAt||0))?backup:local||null;
}

async function pcKpiBackupRequest(mode,operation){
 const db=await new Promise((resolve,reject)=>{
  const open=indexedDB.open('dashboard-quarter-kpi',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('books',{keyPath:'key'});
  open.onsuccess=()=>resolve(open.result);
  open.onerror=()=>reject(open.error);
  open.onblocked=()=>{
   open.onsuccess=()=>open.result.close();
   reject(new Error('绩效存储正在被其他页面使用'));
  };
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('books',mode);
   const request=operation(tx.objectStore('books'));
   tx.oncomplete=()=>resolve(request.result);
   tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close()}
}

function pcKpiRestore(dept){
 if(!pcKpiBackupLoads.has(dept)){
  const prefix=pcKpiStorageKey(dept,'');
  const load=pcKpiBackupRequest('readonly',store=>store.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff')))
   .then(rows=>{
    for(const {key,book} of rows)pcKpiBackupBooks.set(key,book);
    return rows.length;
   }).catch(()=>{pcKpiBackupLoads.delete(dept);return 0});
  pcKpiBackupLoads.set(dept,load);
 }
 return pcKpiBackupLoads.get(dept);
}

async function pcKpiSaveBook(dept,quarter,draft){
 await pcKpiRestore(dept);
 const key=pcKpiStorageKey(dept,quarter),prior=pcKpiBook(dept,quarter);
 const book={...draft,savedAt:Math.max(Date.now(),(prior?.savedAt||0)+1)};
 const payload=JSON.stringify(book);
 try{localStorage.setItem(key,payload);return}catch{}
 await pcKpiBackupRequest('readwrite',store=>store.put({key,book}));
 pcKpiBackupBooks.set(key,book);
}
