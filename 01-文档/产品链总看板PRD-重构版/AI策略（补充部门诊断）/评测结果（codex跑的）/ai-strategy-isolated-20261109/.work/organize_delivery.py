"""Arrange the V1 developer package without changing runtime instructions."""
from pathlib import Path
import hashlib,json,os,re

ROOT=Path(__file__).resolve().parents[3]
BASE=ROOT/'01-文档/产品链总看板PRD-重构版/AI策略'
BACKUP=Path(__file__).resolve().parent/'development-layout-before'


def safe(path):
    if not path.resolve().is_relative_to(ROOT.resolve()):raise ValueError('Outside workspace: '+str(path))
    return path


def main():
    originals={p:p.read_bytes() for p in BASE.rglob('*') if p.is_file()}
    mapping={}
    strategies=['AI共用策略-岗位协作与决策建议.md','总诊断-AI策略.md','产品诊断-AI策略.md','店铺诊断-AI策略.md','部门项目风险根因分析-AI策略.md']
    for name in strategies:mapping[BASE/name]=BASE/'01-策略说明'/name
    for name in ['AI输入口径.json','原型字段逐列对照.md','开发验收清单.md']:
        mapping[BASE/name]=BASE/'03-开发接入'/name
    mapping[BASE/'结果展示示例.md']=BASE/'04-展示示例/结果展示示例.md'
    mapping[BASE/'00-开发交付说明.md']=BASE/'README.md'
    oldprompts=BASE/'提示词'
    redundant=oldprompts/'02-主体匹配.txt'
    for p in oldprompts.rglob('*'):
        if not p.is_file() or p==redundant:continue
        if p.name=='00-返回约定.md':target=BASE/'02-提示词'/p.name
        elif p.parent.name=='主体匹配分类型':target=BASE/'02-提示词/01-资料处理/02-主体匹配'/p.name
        elif p.parent.name=='含原建议版本':target=BASE/'02-提示词/03-跟进更新/产品与店铺原建议'/p.name
        else:
            number=int(p.name.split('-')[0])
            group='01-资料处理' if number<=3 else '02-专项诊断' if number<=13 else '03-跟进更新' if number<=15 else '04-复核修正'
            target=BASE/'02-提示词'/group/p.name
        mapping[p]=target
    dirs={oldprompts:BASE/'02-提示词',oldprompts/'主体匹配分类型':BASE/'02-提示词/01-资料处理/02-主体匹配',oldprompts/'含原建议版本':BASE/'02-提示词/03-跟进更新/产品与店铺原建议'}
    lookup={**{k.resolve():v for k,v in mapping.items()},**{k.resolve():v for k,v in dirs.items()}}
    lookup[redundant.resolve()]=BASE/'02-提示词/01-资料处理/02-主体匹配'
    for p,data in originals.items():
        dest=safe(BACKUP/p.relative_to(BASE));dest.parent.mkdir(parents=True,exist_ok=True)
        if not dest.exists():dest.write_bytes(data)
    # Archive the redundant template outside the developer package; all six resolved forms remain.
    for old,new in mapping.items():
        safe(old);safe(new);new.parent.mkdir(parents=True,exist_ok=True)
        if new.exists():raise ValueError('Destination exists: '+str(new))
        old.rename(new)
    safe(redundant).unlink()
    for old,new in mapping.items():
        if new.suffix!='.md' or new.name in ['README.md','00-返回约定.md']:continue
        text=originals[old].decode('utf-8').replace('\r\n','\n')
        def link(m):
            val=m[1]
            if re.match(r'^[A-Za-z][\w+.-]*:',val) or val.startswith('#'):return m[0]
            path,sep,anchor=val.strip('<>').partition('#')
            original=(old.parent/path).resolve()
            dest=lookup.get(original,original)
            rel=os.path.relpath(dest,new.parent).replace('\\','/')
            return ']('+rel+('#'+anchor if sep else '')+')'
        text=re.sub(r'\]\(([^)]+)\)',link,text)
        for name in ['原型字段逐列对照.md','AI输入口径.json']:
            rel=os.path.relpath(BASE/'03-开发接入'/name,new.parent).replace('\\','/')
            text=text.replace('《'+name+'》','['+name+']('+rel+')')
        if new.name==strategies[0]:
            text=text.replace('实际调用只选当前主体类型的完整版本','实际调用只选该目录中当前主体类型的完整文本')
            text=text.replace('完整文本位于本目录“提示词”','完整文本位于[02-提示词](../02-提示词/)目录')
            text=text.replace('具体返回分区见“提示词/00-返回约定.md”。','具体返回分区见[模型返回约定](../02-提示词/00-返回约定.md)。')
            text=text.replace('使用“含原建议版本”','使用[产品与店铺原建议](../02-提示词/03-跟进更新/产品与店铺原建议/)中的对应完整文本')
            text=text.replace('加载主体档案、已有关系、组织岗位、规则配置、字段显示字典及AI输入口径.json。','加载主体档案、已有关系、组织岗位、规则配置、字段显示字典及[AI输入口径.json](../03-开发接入/AI输入口径.json)。')
        new.write_text(text,encoding='utf-8')
    readme='''# AI策略 V1 开发交付

版本：V1，首次开发交付。交付日期：26/11/09。

本目录定义AI业务规则、任务提示词和页面接入要求；生产取数、模型调用、事项台账及页面绑定由开发实现。

| 目录 | 内容 | 使用者 |
| --- | --- | --- |
| [01-策略说明](01-策略说明/) | 共用策略及总诊断、产品、店铺、部门项目风险根因四份专项策略 | 产品、后端、模型开发 |
| [02-提示词](02-提示词/) | 按资料处理、专项诊断、跟进更新、复核修正分类的调用文本 | 模型开发 |
| [03-开发接入](03-开发接入/) | 指标口径、原型字段映射和开发验收清单 | 后端、前端、测试 |
| [04-展示示例](04-展示示例/) | 真实历史数据下的字段表达、字色和加粗示例 | 产品、前端、测试 |

## 阅读顺序

1. 阅读[共用策略](01-策略说明/AI共用策略-岗位协作与决策建议.md)及[指标口径](03-开发接入/AI输入口径.json)，再按模块阅读对应专项。
2. 根据[字段逐列对照](03-开发接入/原型字段逐列对照.md)落实模型与程序分工、关联和页面绑定。源码链接供同项目原型对照，字段定义可独立阅读。
3. 对照[展示示例](04-展示示例/结果展示示例.md)和[开发验收清单](03-开发接入/开发验收清单.md)验收；分别记录通过、不通过、不适用及数据受限。

## 提示词选择

| 分类 | 使用方式 |
| --- | --- |
| [01-资料处理](02-提示词/01-资料处理/) | 01抽取原文；02主体匹配直接选六类对应的完整文本；03仅在需要补查时使用。 |
| [02-专项诊断](02-提示词/02-专项诊断/) | 按模块选择04—13。项目卡点和新增高危先执行程序入选规则；日报未提交由程序处理。 |
| [03-跟进更新](02-提示词/03-跟进更新/) | 14更新业务事项，15更新报告问题。产品或店铺有原建议时，使用该目录内“产品与店铺原建议”中的完整文本，替代基础专项文本，不重复拼接或更新。 |
| [04-复核修正](02-提示词/04-复核修正/) | 程序先检查；16独立核对判断，17只修正确认错误及其连带范围。 |

每份TXT已含角色、原则、任务及字段定义。每次只加载当前任务，替换输入占位内容，补充[返回约定](02-提示词/00-返回约定.md)中本任务适用的分区和共同关联要求；不要再次拼入全部策略或其他任务。未变化资料按共用策略复用。

## 接入及示例边界

1. 系统字段、稳定标识、分页、数据就绪日、有效规则、报告目录及组织映射按真实来源接入。新增高危历史、日报应交规则和SPU进线工单等所需输入，均按对应策略取得；缺失与无记录、0分开处理。
2. 台账保存原事项身份、首次发现、实际更新及状态依据；日期、部门拼接、来源名称、统计和样式由程序处理。
3. 示例展示业务核心字段，页面完整字段以正式映射为准。示例数值、人员、日期及结论不作为生产默认值，也不作为独立生成时的预期答案。
'''
    (BASE/'README.md').write_text(readme,encoding='utf-8')
    for p in sorted([p for p in BASE.rglob('*') if p.is_dir()],key=lambda p:len(p.parts),reverse=True):
        if not any(p.iterdir()):safe(p).rmdir()
    errors=[]
    for old,new in mapping.items():
        if new.suffix=='.txt' or new.name in ['AI输入口径.json','00-返回约定.md']:
            if new.read_bytes()!=originals[old]:errors.append('Runtime content changed: '+str(new))
    for p in BASE.rglob('*.md'):
        for val in re.findall(r'\]\(([^)]+)\)',p.read_text('utf-8')):
            if re.match(r'^[A-Za-z][\w+.-]*:',val) or val.startswith('#'):continue
            if not (p.parent/val.strip('<>').split('#')[0]).exists():errors.append('Missing link: '+str(p)+' -> '+val)
    result={'version':'V1','files_before':len(originals),'files_after':len([p for p in BASE.rglob('*') if p.is_file()]),
            'root_files':[p.name for p in BASE.iterdir() if p.is_file()],
            'removed_redundant_template':'提示词/02-主体匹配.txt','errors':errors,
            'path_mapping':{old.relative_to(BASE).as_posix():new.relative_to(BASE).as_posix() for old,new in mapping.items()}}
    (BACKUP/'organization-check.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k!='path_mapping'},ensure_ascii=False))
    if errors:raise SystemExit(1)


if __name__=='__main__':main()
