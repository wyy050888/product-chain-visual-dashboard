"""Re-query the actual frozen archive for the current extracted terms."""
import json,re
from pathlib import Path
from checks import sections,tables
from engine import ROOT,WORK,freeze
import evidence_views as e


def distance(a,b):
    row=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        nxt=[i]
        for j,y in enumerate(b,1):nxt.append(min(nxt[-1]+1,row[j]+1,row[j-1]+(x!=y)))
        row=nxt
    return row[-1]


def hits(term,name):
    if term in name:return '完整词组命中'
    if 3<=len(term)<=8:
        for width in [len(term)-1,len(term),len(term)+1]:
            if any(distance(term,name[i:i+width])<=1 for i in range(len(name)-width+1)):
                return '一字差候选，仅召回不确定身份'
    return None


def main():
    catalog=json.loads((ROOT/'outputs/ai-strategy-validation-20261107/.work/catalogs.json').read_text('utf-8'))
    extracted=sections((WORK/'runs/extract-03/output.md').read_text('utf-8'))['主体线索']
    heads,rows=tables(extracted)[0]
    chosen=[r for r in rows if any(w in str(r) for w in ['供应商','企业名称','工厂','企业称呼'])]
    terms=sorted({q.strip() for r in chosen for q in re.findall(r'`([^`]+)`',r.get('检索词及目标档案字段','')) if len(q.strip())>=2})
    candidates=[];events=[]
    for record in catalog['供应商']:
        reason=[(q,hits(q,record['name'])) for q in terms]
        reason=[(q,h) for q,h in reason if h]
        if reason:
            candidates.append(record);events.append({'archive_id':record['subject_key'],'terms':reason})
    coverage={'档案条数':len(catalog['供应商']),'实际逐条检索':len(catalog['供应商']),'候选数':len(candidates),'检索词':terms,'分页缺口':0,
              '范围':'本地保存的真实全量档案快照；未重新联网，不声称当前全量', '候选依据':events}
    (WORK/'retrieval-audit.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2),encoding='utf-8')
    text='### 原始材料\n'+e.extraction_view()+'\n\n### 本轮供应商线索\n'+e.table(heads,[[r[h] for h in heads] for r in chosen])
    text+='\n\n### 本轮实际召回候选\n'+json.dumps(candidates,ensure_ascii=False,indent=2)
    text+='\n\n### 实际检索回执\n'+json.dumps(coverage,ensure_ascii=False,indent=2)
    freeze('match-supplier-v3','主体匹配分类型/供应商',text)
    sku=[r for r in catalog['SKU'] if r['name']=='苏泊尔食材净化器GS50-A棕色']
    check={'query':'GS50-A棕色','complete_name_hits':sku,'passed':len(sku)==1 and sku[0]['id']=='826816109649854464' and sku[0]['spu_id']=='798636680608219136'}
    (WORK/'sku-mapping-check.json').write_text(json.dumps(check,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'supplier_catalog':len(catalog['供应商']),'candidates':len(candidates),'contains_430':any(x['id']=='430' for x in candidates),'contains_2326':any(x['id']=='2326' for x in candidates),'sku_check':check['passed']},ensure_ascii=False))


if __name__=='__main__':main()
