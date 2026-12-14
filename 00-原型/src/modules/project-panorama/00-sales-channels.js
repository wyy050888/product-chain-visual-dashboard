const projectSalesChannels=Object.freeze(['兴趣电商','天猫','京东','拼多多','TK','亚马逊&其他跨境','线下渠道']);
const projectChannelWordmarks={兴趣电商:['interest','兴趣'],TK:['tk','TK'],线下渠道:['offline','线下']};

const projectSalesChannelValue=(project={})=>project.salesChannels??project.salesChannel??project.launchChannel??project.channel;
function projectSalesChannelNames(value){
 const labels=Array.isArray(value)?value:[value];
 const names=new Set(labels.flatMap(label=>String(label??'').split(/[、，,；;/\n]+/))
  .map(label=>label.trim().replaceAll('＆','&').replace(/^tk$/i,'TK')));
 return projectSalesChannels.filter(name=>names.has(name));
}
function projectSalesChannelMarks(value){
 const channels=projectSalesChannelNames(value);
 if(!channels.length)return '';
 const marks=channels.map(name=>{
  const [style,text]=projectChannelWordmarks[name]||[];
  const content=text||(name==='亚马逊&其他跨境'
   ?'<img src="assets/platform-logos/amazon.png" width="16" height="16" alt="">'
   :rpPlatformMark(name));
  const wordmark=style?' project-channel-wordmark':'';
  const attributes=style?' data-channel-style="'+style+'"':'';
  return `<span class="project-channel-logo${wordmark}"${attributes} role="img" aria-label="${esc(name)}" title="${esc(name)}">${content}</span>`;
 }).join('');
 return '<span class="project-channel-logos" data-preserve-terms>'+marks+'</span>';
}
