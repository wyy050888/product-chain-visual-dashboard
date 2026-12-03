async function qcDownloadWeeklyReport(context,previewReport){
 if(!qcWeeklyContextAllowed(context))return;
 const report=qcReadWeeklyReport(context)||previewReport;
 if(!report)return;
 const {role}=context,layout=qcWeeklyLayouts[role];
 const bytes=Uint8Array.from(atob(qcWeeklyTemplateBytes[role]),char=>char.charCodeAt(0));
 const archive=cwWorkbookArchive(bytes.buffer),path='xl/worksheets/sheet1.xml',sheet=await archive.xml(path);
 const element=name=>sheet.createElementNS(sheet.documentElement.namespaceURI,name);
 for(const cell of sheet.getElementsByTagNameNS('*','c')){
  const address=cell.getAttribute('r');
  if(!Object.hasOwn(report.values,address))continue;
  const value=String(report.values[address]),format=layout.formats[address];
  const [,column,row]=address.match(/^([A-Z]+)(\d+)$/);
  const field=qcWeeklyFields[role].find(([start,end])=>+row>=start&&+row<=end);
  const numeric=Object.hasOwn(layout.formulas,address)||field?.[2].includes(column)||format==='percent';
  for(const child of [...cell.children])if(['is','v'].includes(child.localName))child.remove();
  if(numeric){
   const saved=element('v');
   saved.textContent=format==='percent'?String(parseFloat(value)/100):value;
   cell.setAttribute('t','n');cell.append(saved);
  }else{
   const inline=element('is'),text=element('t');
   text.textContent=value;inline.append(text);
   cell.setAttribute('t','inlineStr');cell.append(inline);
  }
 }
 const parts=Object.fromEntries(archive.names.map(name=>[name,archive.packed(name)]));
 parts[path]=new XMLSerializer().serializeToString(sheet);
 gdSaveWeeklyReportBlob(uiTemplateZip(parts),qcWeeklyImportModule(context)+' 至 '+shiftDate(context.week,6)+'.xlsx');
}
