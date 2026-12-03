document.addEventListener('change',e=>{if(e.target.hasAttribute('data-cw-rank')){cwSelected=+e.target.value;}});
document.addEventListener('click',e=>{if(e.target.closest('[data-cw-import]'))cwImport(cwSelected);});
const cwPreviousModal=openModal;openModal=function(...args){$('#dialog').classList.remove('cw-dialog');return cwPreviousModal(...args);};