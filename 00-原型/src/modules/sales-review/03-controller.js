function msSetBreakdownVisible(button,expanded){
 button.setAttribute('aria-expanded',String(expanded));
 button.textContent=expanded?'收起品牌与平台':'展开品牌与平台';
 for(const tables of document.querySelectorAll('#salescards .ms-scope-tables'))tables.hidden=!expanded;
}
function msRenderSections(sections){
 $('#salescards').innerHTML=msSectionsMarkup(sections);
 const area=headerTimeArea($('#sales'));
 let toggle=area.querySelector('.ms-breakdown-toggle');
 if(!toggle){
  toggle=document.createElement('button');
  toggle.className='ms-breakdown-toggle';
  toggle.type='button';
  toggle.addEventListener('click',()=>msSetBreakdownVisible(toggle,toggle.getAttribute('aria-expanded')!=='true'));
  area.prepend(toggle);
 }
 toggle.setAttribute('aria-controls',sections.map(({index})=>'ms-breakdown-'+(index+1)).join(' '));
 msSetBreakdownVisible(toggle,toggle.getAttribute('aria-expanded')!=='false');
}
