"""Freeze isolated corrections after fixing the authoritative strategy or source query."""
import json,sys
from engine import WORK,STRATEGIES,freeze,digest
from checks import check
import evidence_views as e

MAP={
 'product-v3':('product-v2','11-产品诊断','review-products-main'),
 'product-a967-v3':('product-a967-v2','11-产品诊断','review-products-main'),
 'product-egh-v3':('product-egh-v2','11-产品诊断','review-product-egh'),
 'shop-v3':('shop-v2','12-店铺诊断','review-shop-v2'),
 'root-product-v2':('root-product','13-部门项目风险根因','review-roots-pq'),
 'root-quality-v2':('root-quality','13-部门项目风险根因','review-roots-pq'),
 'root-development-v2':('root-development','13-部门项目风险根因','review-roots-dp'),
 'root-purchase-v2':('root-purchase','13-部门项目风险根因','review-roots-dp'),
 'report-week43-v2':('report-week43','10-日周月报诊断','review-reports'),
 'report-month-v2':('report-month','10-日周月报诊断','review-month'),
}


def prepare(name):
    previous,task,review=MAP[name]
    old=WORK/'runs'/previous
    req=json.loads((old/'request.json').read_text('utf-8'))
    data=req['input']
    if task.startswith('11-'):
        data=data.replace('| 当前任务 |','| 项目所列任务名称（不是任务完成记录） |')
        data=data.replace('| 预计规模 |','| 项目预计规模原字段（单位及首单对应关系未提供） |')
    if task.startswith('12-'):
        data+='\n\n程序期间关系：26/11/01—26/11/05相对26/10/01—26/10/05为较上月同期；26/10/07—26/11/05相对26/09/07—26/10/06为较前30日。以上四个期间均不构成同比。'
    if previous=='report-week43':
        doc=e.original('report-week43')['目标报告完整材料'][0]
        block=next(b for b in doc['完整正文表格'] if b['位置']=='表009')
        rows=[r for r in block['内容'] if r['行'] in [3,4,5,6]]
        calc=[]
        for index,label in [(1,'自研'),(2,'自选')]:
            vals=[int(r['单元格'][index]) for r in rows]
            calc.append({'来源':'week43','位置':'表009第3—6行','列':label,'操作数':vals,'运算':'求和','结果':sum(vals)})
        data+='\n\n### 程序按原表纯数字列核算\n'+json.dumps(calc,ensure_ascii=False)
        (WORK/'report-arithmetic.json').write_text(json.dumps(calc,ensure_ascii=False,indent=2),encoding='utf-8')
    contract=(STRATEGIES/'提示词'/ (task+'.txt')).read_text('utf-8').split('## 本次输入')[0]
    findings=(WORK/'runs'/review/'output.md').read_text('utf-8')
    if task.startswith('12-'):
        findings+='\n复核意见裁定：部门资料缺失不是模型正文错误。人员字段只返姓名、部门由程序查询；本次人员归属未取得，不编造部门，也不强制正文增加缺部门声明。其余确认的期间名称、重点片段错误须修正。'
    text='修正方式：按当前原专项完整字段返回本案例完整结果，不输出修正说明。只修改有证据的错误及其必要连带范围，保留其他成立内容。\n\n'
    text+='### 当前原专项要求\n'+contract+'\n\n### 本案例原始资料\n'+data
    text+='\n\n### 原返回（待修正，不是源事实）\n'+(old/'output.md').read_text('utf-8')
    text+='\n\n### 独立复核及裁定\n'+findings+'\n\n### 程序检查\n'+json.dumps(check(previous),ensure_ascii=False)
    freeze(name,'17-结果修正',text,images=req['images'])
    path=WORK/'runs'/name/'request.json'
    saved=json.loads(path.read_text('utf-8'))
    saved['logical_task']=task;saved['previous_case']=previous;saved['review_case']=review
    saved['strategy_hashes']['提示词/'+task+'.txt']=digest((STRATEGIES/'提示词'/(task+'.txt')).read_text('utf-8'))
    path.write_text(json.dumps(saved,ensure_ascii=False,indent=2),encoding='utf-8')


if __name__=='__main__':
    for name in sys.argv[1:]:prepare(name)
