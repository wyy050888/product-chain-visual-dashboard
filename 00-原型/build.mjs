import fs from 'node:fs';
import {readPrototypeAiPrompts,weeklyReportSampleFiles} from './dev/prototype-ai-prompts.mjs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

const root=path.dirname(fileURLToPath(import.meta.url));
function read(relative){
 const absolute=path.resolve(root,relative);
 if(!absolute.startsWith(root+path.sep))throw new Error('路径超出原型目录：'+relative);
 return fs.readFileSync(absolute,'utf8');
}
function writeIfChanged(relative,content){
 const file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep))throw new Error('路径超出原型目录：'+relative);
 if(fs.existsSync(file)&&fs.readFileSync(file,'utf8')===content)return 0;
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const temporary=file+'.'+randomUUID()+'.tmp';
 try{fs.writeFileSync(temporary,content);fs.renameSync(temporary,file)}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary)}
 return 1;
}
const version=content=>createHash('sha256').update(content).digest('hex').slice(0,12);

function readWeeklyReports(){
 const reports=[...weeklyReportSampleFiles()].map(([name,file])=>[name,fs.readFileSync(file,'base64')]);
 return reports.length?{'2026-10-19':Object.fromEntries(reports)}:{};
}

// 仍按原manifest次序拼接共享闭包；开发工具复用同一个构建器。
export function buildPrototype({quiet=false}={}){
 const started=performance.now(),manifest=JSON.parse(read('manifest.json'));
 const stylesheet=manifest.styles.map(item=>read(item.file)).join('\n');
 const weeklyReports=readWeeklyReports();
 // 本地文件模式同样可以从岗位原模板导出，模板只维护一份。
 const qualityWeeklyTemplates=Object.fromEntries(['pqm','pqe','sqe','lab','system'].map(role=>[
  role,fs.readFileSync(path.join(root,'assets/templates/quality-weekly',role+'.xlsx'),'base64')
 ]));
 const weeklyReportBundle='window.dashboardWeeklyReportFiles = '+JSON.stringify(weeklyReports)+';\n';
 const weeklyReportIndex=Object.fromEntries(Object.entries(weeklyReports).map(([week,files])=>[week,Object.keys(files)]));
 const app=read('src/runtime/open.js')+'const dashboardPages = '+JSON.stringify(manifest.pages)+';\n'
  +'const dashboardAiPrompts = '+JSON.stringify(readPrototypeAiPrompts())+';\n'
  +'const dashboardWeeklyReports = '+JSON.stringify(weeklyReportIndex)+';\n'
  +'const qcWeeklyTemplateBytes = '+JSON.stringify(qualityWeeklyTemplates)+';\n'
  +'const dashboardWeeklyReportBundle = "assets/weekly-reports.js?v='+version(weeklyReportBundle)+'";\n'
  +manifest.scripts.map(item=>read(item.file)).join('')+read('src/runtime/close.js');
 new vm.Script(app,{filename:'assets/app.js'});
 for(const file of manifest.images)if(!fs.existsSync(path.join(root,file)))throw new Error('图片缺失：'+file);
 const styles='<link id="dashboard-styles" rel="stylesheet" href="styles/dashboard.css?v='+version(stylesheet)+'">';
 const bootScript=read('src/boot/loading.js');
 new vm.Script(bootScript,{filename:'src/boot/loading.js'});
 const bootHead='<style>'+read('src/boot/loading.css')+'</style><script>'+bootScript+'</script>';
 const bootBody=read('src/boot/loading.html').replace('<!-- BOOT_CARDS -->',read('src/boot/card.html').repeat(6));
 let page=read(manifest.template);
 for(const marker of ['<!-- DASHBOARD_STYLES -->','<!-- DASHBOARD_SCRIPT -->','<!-- DASHBOARD_BOOT_HEAD -->','<!-- DASHBOARD_BOOT_BODY -->'])if(page.split(marker).length!==2)throw new Error('页面模板标记异常：'+marker);
 page=page.replace('<!-- DASHBOARD_BOOT_HEAD -->',bootHead).replace('<!-- DASHBOARD_BOOT_BODY -->',bootBody).replace('<!-- DASHBOARD_STYLES -->',styles)
  .replace('<!-- DASHBOARD_SCRIPT -->','<script defer src="assets/app.js?v='+version(app)+'"></script>');
 let written=writeIfChanged('assets/app.js',app)+writeIfChanged('assets/weekly-reports.js',weeklyReportBundle)
  +writeIfChanged('styles/dashboard.css',stylesheet);
 for(const entry of manifest.pages){
  if(entry.template){
   // 两张看板共享导入的运行环境，单独组装，避免把它加载到其他部门。
   const html=read(entry.template).replace(/<!-- include:([\w./-]+) -->/g,(_,file)=>read(path.join(path.dirname(entry.template),file)));
   for(const [,js] of html.matchAll(/<script(?: id="[^"]+")?>([\s\S]*?)<\/script>/g))new vm.Script(js,{filename:entry.file});
   written+=writeIfChanged(entry.file,html);
   continue;
  }
  if(entry.retired){written+=writeIfChanged(entry.file,'');continue;}
  const html=page.replace('data-dashboard-view="director"','data-dashboard-view="'+entry.view+'"')
   .replace('<!-- DASHBOARD_BOOT_TITLE -->','正在加载'+(entry.view==='director'?'产品链看板':entry.title))
   .replace(/<title>[^<]*<\/title>/,'<title>'+entry.title+'</title>');
  written+=writeIfChanged(entry.file,html);
 }
 const result={scripts:manifest.scripts.length,styles:manifest.styles.length,images:manifest.images.length,written,ms:Number((performance.now()-started).toFixed(1))};
 if(!quiet)console.log('构建完成：'+result.scripts+' 个脚本模块，'+result.styles+' 个样式文件，'+result.images+' 张图片；更新 '+written+' 个生成文件；'+result.ms+'ms。');
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))buildPrototype();
