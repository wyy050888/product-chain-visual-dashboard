"""Small, confirmed field corrections; unaffected business results are retained."""
import json
from engine import WORK,STRATEGIES,freeze
from checks import rows_for
import evidence_views as e


def contract(task):
    return (STRATEGIES/'提示词'/(task+'.txt')).read_text('utf-8').split('## 本次输入')[0]


def main():
    cases=[('root-product','root-product-v3','G06'),('root-quality','root-quality-v2','G02'),
           ('root-development','root-development-v2','G16'),('root-purchase','root-purchase-v2','CG-G07')]
    texts=[];targets=[]
    for key,source,gid in cases:
        old=(WORK/'runs'/source/'output.md').read_text('utf-8')
        group=next(r for r in rows_for(old,['稳定组标识','原因标题','根因简述']) if r['稳定组标识']==gid)
        members=[r for r in rows_for(old,['原风险标识','对应证据及待核原因']) if r['稳定组标识']==gid]
        ids={r['原风险标识'] for r in members}
        originals=[r for r in e.original(key)['B06全部风险原值'] if str(r['内部记录标识']) in ids]
        texts.append('### 案例 '+key+'\n原原因组：'+e.shown(group)+'\n原成员依据：'+e.shown(members)+'\n原风险记录：'+e.shown(originals))
        targets.append({'case':key,'source':source,'group_id':gid})
    text='只修正下列四条原因标题和根因简述中的非原因内容，保留原分组、含义、证据及所有其他字段。按“案例、稳定组标识、原因标题、根因简述”四列表返回四条记录。原因短语不包括受影响节点，简述不包括后果、措施、待核关系或证据限定；这些已在成员依据中保存。\n\n'
    text+='### 当前根因任务要求\n'+contract('13-部门项目风险根因')+'\n\n'+'\n\n'.join(texts)
    freeze('repair-root-texts','17-结果修正',text)
    (WORK/'root-text-targets.json').write_text(json.dumps(targets,ensure_ascii=False,indent=2),encoding='utf-8')
    source=WORK/'runs/project-v3'
    req=json.loads((source/'request.json').read_text('utf-8'))
    text='仅修正人员关系表中的来源依据：需确认的待办不证明已实际参与，实际参与应核对原文动作。保留业务正文、有效主责及状态，不重写或增加日期。按原人员关系表字段返回完整人员关系表；只返回此表。\n\n'+req['instruction']+'\n\n### 原始资料\n'+req['input']+'\n\n### 原返回\n'+(source/'output.md').read_text('utf-8')+'\n\n### 确认问题\n'+(WORK/'runs/review-project-final/output.md').read_text('utf-8')+'\n裁定：主表已有后续排程影响，未重复项目交付日期不作为确认错误；只修人员动作证据。'
    freeze('repair-project-people','17-结果修正',text)
    source=WORK/'runs/product-a967-v3';req=json.loads((source/'request.json').read_text('utf-8'))
    original=e.product_view('holdout-product-1')
    text='按当前产品专项完整格式返回三段正文及附表。取消仅由缺资料构成的独立经营问题，检查并同样处理其他纯资料缺口段；只将真正影响决策的缺口附在对应判断后。保留已成立事实、短期动销分析和有效行动。\n\n### 当前原专项\n'+contract('11-产品诊断')+'\n\n### 原始资料\n'+original+'\n\n### 原返回\n'+(source/'output.md').read_text('utf-8')+'\n\n### 独立复核\n'+(WORK/'runs/review-products-final/output.md').read_text('utf-8')
    freeze('product-a967-final','17-结果修正',text)
    p=WORK/'runs/product-a967-final/request.json';r=json.loads(p.read_text('utf-8'));r['logical_task']='11-产品诊断';p.write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding='utf-8')


if __name__=='__main__':main()
