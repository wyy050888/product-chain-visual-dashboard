"""Recompute original cells and recover image placement from the original DOCX."""
from decimal import Decimal
import hashlib,json,zipfile
from pathlib import Path
import xml.etree.ElementTree as ET
from engine import WORK,freeze,STRATEGIES
from checks import rows_for
import evidence_views as e


def main():
    manifest=json.loads((e.WORK/'source-manifest.json').read_text('utf-8'))
    source=next(x for x in manifest['sources'] if x['key']=='quarter3')
    path=Path(source['path']);blob=path.read_bytes()
    if hashlib.sha256(blob).hexdigest()!=source['sha256']:raise ValueError('Original document changed')
    ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
        'a':'http://schemas.openxmlformats.org/drawingml/2006/main',
        'r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
    anchors=[]
    with zipfile.ZipFile(path) as z:
        rels={r.attrib['Id']:r.attrib['Target'] for r in ET.fromstring(z.read('word/_rels/document.xml.rels'))}
        body=ET.fromstring(z.read('word/document.xml')).find('w:body',ns)
        tabs=[x for x in body if x.tag.endswith('}tbl')]
        for ti,tab in enumerate(tabs,1):
            for ri,row in enumerate(tab.findall('w:tr',ns),1):
                col=1
                for cell in row.findall('w:tc',ns):
                    for image in cell.findall('.//a:blip',ns):
                        rid=image.get('{'+ns['r']+'}embed');target=rels.get(rid,'')
                        if target.endswith('image5.png'):
                            anchors.append({'来源':'quarter3-image5','表':ti,'行':ri,'原表网格列':col,'当前格文字':''.join(t.text or '' for t in cell.findall('.//w:t',ns)),
                              '图片sha256':hashlib.sha256(z.read('word/'+target)).hexdigest()})
                    span=cell.find('w:tcPr/w:gridSpan',ns)
                    col+=int(span.get('{'+ns['w']+'}val')) if span is not None else 1
    doc=e.original('report-month')['目标报告完整材料'][0]
    table=next(b for b in doc['完整正文表格'] if b['位置']=='表001')
    headers=table['内容'][0]['单元格'];body=[r for r in table['内容'] if 2<=r['行']<=8]
    calc=[]
    for idx in [8,9,10,11]:
        operands=[r['单元格'][idx].strip() for r in body]
        calc.append({'来源':'quarter3','位置':'表001第2—8行','列':headers[idx],
           '操作数':operands,'运算':'求和','结果':str(sum(map(Decimal,operands))),
           '原合计行':table['内容'][8]['单元格'][idx].strip()})
    quarter=sum(Decimal(r['结果']) for r in calc[:3])
    calc.append({'来源':'quarter3','位置':'表001第2—8行7—9月','运算':'部门各月明细合计','结果':str(quarter)})
    image=rows_for((WORK/'runs/extract-month-image5/output.md').read_text('utf-8'),['涉及对象','状态（原文）','是否整改有效（原文）'])
    values={'source':'quarter3-image5','原记录':image,'原文状态为整改有效的行数':sum(r['是否整改有效（原文）']=='整改有效' for r in image),
            '计数性质':'只计报告图片的状态陈述，不认定真实整改效果','原件定位':anchors}
    (WORK/'month-arithmetic.json').write_text(json.dumps({'核算':calc,'图片结构化计数':values},ensure_ascii=False,indent=2),encoding='utf-8')
    contract=(STRATEGIES/'提示词/10-日周月报诊断.txt').read_text('utf-8').split('## 本次输入')[0]
    text='按当前报告专项完整格式返回本月报结果。仅修正确认核算问题及本次补取图片能证实的遗漏，保留其余已核成立项，不为迎合复核改变原文。\n\n### 原专项\n'+contract
    text+='\n\n### 原始完整可读材料\n'+e.report_view('report-month')
    text+='\n\n### 程序原表核算与独立图片抽取\n'+json.dumps({'核算':calc,'图片原格及计数':values},ensure_ascii=False,indent=2)
    text+='\n\n### 原结果\n'+(WORK/'runs/report-month-v2/output.md').read_text('utf-8')
    text+='\n\n### 独立复核\n'+(WORK/'runs/review-month-final/output.md').read_text('utf-8')
    images=[x['原文件路径'] for x in doc['内嵌图片']]
    freeze('report-month-v3','17-结果修正',text,images=images)
    p=WORK/'runs/report-month-v3/request.json';r=json.loads(p.read_text('utf-8'));r['logical_task']='10-日周月报诊断';p.write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'anchors':anchors,'quarter_sum':str(quarter),'image_effective':values['原文状态为整改有效的行数']},ensure_ascii=False))


if __name__=='__main__':main()
