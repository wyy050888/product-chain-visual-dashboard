// 仅计算岗位模板定义的公式。按操作数判断是否有填报，空行保持空白，避免缓存或历史样例参与统计。
function qcWeeklyCalculated(layout,inputs){
 const values={...inputs},computed=new Map();
 const number=value=>value===null||value===''||value===undefined?null:Number.isFinite(Number(value))?Number(value):null;
 const cell=address=>{
  if(computed.has(address))return computed.get(address);
  if(!Object.hasOwn(layout.formulas,address))return inputs[address]??null;
  computed.set(address,null);
  const value=expression(layout.formulas[address].replace(/^=/,''));
  computed.set(address,value);
  return value;
 };
 const args=text=>{
  const result=[];let level=0,start=0;
  for(let i=0;i<text.length;i++){
   if(text[i]==='(')level++;
   if(text[i]===')')level--;
   if(text[i]===','&&!level){result.push(text.slice(start,i));start=i+1}
  }
  result.push(text.slice(start));return result;
 };
 const operands=list=>list.flatMap(arg=>{
  const range=arg.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
  if(!range)return [expression(arg)];
  const result=[];
  for(let row=+range[2];row<=+range[4];row++)for(let col=qcWeeklyColumn(range[1]);col<=qcWeeklyColumn(range[3]);col++)result.push(cell(uiTemplateColumn(col-1)+row));
  return result;
 });
 function expression(source){
  const text=source.trim(),fn=text.match(/^([A-Z]+)\((.*)\)$/);
  if(fn){
   const parameters=args(fn[2]);
   if(fn[1]==='IF')return expression(parameters[0])?expression(parameters[1]):expression(parameters[2]);
   if(fn[1]==='IFERROR')return expression(parameters[0])??expression(parameters[1]);
   if(fn[1]==='OR')return parameters.some(value=>expression(value));
   const present=operands(fn[1]==='COUNTIF'?parameters.slice(0,1):parameters).filter(value=>value!==null&&value!=='');
   // PQE 的两种达标状态共用监控总数。有监控产品时，未命中的状态计为零。
   if(!present.length)return fn[1]==='COUNTIF'&&layout.formulas.B5&&cell('B5')>0?0:null;
   if(fn[1]==='COUNTA')return present.length;
   if(fn[1]==='COUNTIF')return present.filter(value=>String(value)===parameters[1].replace(/^"|"$/g,'')).length;
   const nums=present.map(number).filter(value=>value!==null);
   if(fn[1]==='COUNT')return nums.length;
   if(fn[1]==='SUM')return nums.length?nums.reduce((a,b)=>a+b,0):null;
   return null;
  }
  if(/^".*"$/.test(text))return text.slice(1,-1)||null;
  if(/^\d+(\.\d+)?$/.test(text))return Number(text);
  if(/^[A-Z]+\d+$/.test(text))return cell(text);
  if(text.startsWith('(')&&text.endsWith(')'))return expression(text.slice(1,-1));
  let level=0;
  // 等号和四则运算在括号外分割，Excel 模板没有任意脚本或外部引用。
  for(const operators of ['=<','+-','*/']){
   for(let i=text.length-1;i>=0;i--){
    const ch=text[i];
    if(ch===')'){level++;continue}if(ch==='('){level--;continue}
    if(level||!operators.includes(ch))continue;
    const left=expression(text.slice(0,i)),right=expression(text.slice(i+1));
    if(ch==='=')return left===right||(right===0&&Number(left)===0);
    if(ch==='<')return Number(left)<Number(right);
    const a=number(left),b=number(right);
    if(a===null||b===null||ch==='/'&&b===0)return null;
    if(ch==='+')return a+b;if(ch==='-')return a-b;if(ch==='*')return a*b;return a/b;
   }
  }
  return null;
 }
 for(const address of Object.keys(layout.formulas)){
  const result=cell(address);
  if(result===null||!Number.isFinite(result))continue;
  values[address]=layout.formats[address]==='percent'?Number((result*100).toFixed(2))+'%':String(Number(result.toFixed(8)));
 }
 // SQE 明细行可直接填百分比，留空时按整机、零部件各自的家数计算。
 if(layout===qcWeeklyLayouts.sqe){
  for(const row of [6,7])for(const [rate,part,total] of [['D','C','B'],['G','F','E']]){
   const a=number(values[part+row]),b=number(values[total+row]);
   if(a!==null&&b>0)values[rate+row]??=Number((100*a/b).toFixed(2))+'%';
  }
 }
 return values;
}
