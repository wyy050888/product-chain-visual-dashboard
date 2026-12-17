"""Deliver three coarse folders, with unchanged prompts stored as selectable blocks."""
from pathlib import Path
import hashlib,json,os,re

ROOT=Path(__file__).resolve().parents[3]
BASE=ROOT/'01-文档/产品链总看板PRD-重构版/AI策略'
BACKUP=Path(__file__).resolve().parent/'development-coarse-before'


def check_path(path):
    assert path.resolve().is_relative_to(ROOT.resolve()),path


def slug(title):
    return re.sub(r'[^\w\- ]','',title).lower().replace(' ','-')


def main():
    oldfiles={p:p.read_bytes() for p in BASE.rglob('*') if p.is_file()}
    for path,blob in oldfiles.items():
        dest=BACKUP/path.relative_to(BASE);check_path(dest);dest.parent.mkdir(parents=True,exist_ok=True)
        if not dest.exists():dest.write_bytes(blob)
    promptroot=BASE/'02-提示词'
    groups={'01-资料处理.md':[],'02-诊断分析.md':[],'03-跟进与复核.md':[]}
    names={'SPU':'SPU','SKU':'SKU','店铺':'SHOP','供应商':'SUPPLIER','人员':'PERSON','项目':'PROJECT'}
    links={};targets={};proof=[]
    for p,blob in oldfiles.items():
        if p.suffix!='.txt':continue
        text=blob.decode('utf-8').replace('\r\n','\n').rstrip('\n')
        if p.parent.name=='02-主体匹配':
            category='01-资料处理.md';title='02-'+names[p.stem]+' '+p.stem
        elif p.parent.name=='产品与店铺原建议':
            category='03-跟进与复核.md';title=p.stem+'（含原建议）'
        else:
            number=int(p.name.split('-')[0]);title=p.stem
            category='01-资料处理.md' if number<=3 else '02-诊断分析.md' if number<=13 else '03-跟进与复核.md'
        groups[category].append((title,text,p))
        links[p.resolve()]=(promptroot/category,slug(title))
    for filename,items in groups.items():
        items.sort(key=lambda x:x[0])
        title={'01-资料处理.md':'资料处理提示词','02-诊断分析.md':'诊断分析提示词','03-跟进与复核.md':'跟进与复核提示词'}[filename]
        parts=['# '+title,'版本：V1。按章节选择当前任务，提取该章节的完整text代码块后填入实际输入；不将整份合集、目录或其他任务一起发送。每个代码块已包含角色、原则和字段定义。',
               '返回分区及共同关联要求见[开发接入说明](../03-开发参考/开发接入说明.md#11-模型返回约定)。','## 目录']
        for heading,_,__ in items:parts.append('- ['+heading+'](#'+slug(heading)+')')
        if filename=='01-资料处理.md':
            parts.extend(['## 02-主体匹配','匹配按SPU、SKU、店铺、供应商、人员、项目分别选择下方完整文本；不合并六类规则。'])
        for heading,text,source in items:
            parts.extend(['## '+heading,'````text\n'+text+'\n````'])
            proof.append({'source':source.relative_to(BASE).as_posix(),'file':filename,'heading':heading,'text_sha256':hashlib.sha256(text.encode()).hexdigest()})
        targets[promptroot/filename]='\n\n'.join(parts)+'\n'
    mapping={}
    for p in oldfiles:
        if p.parent.name=='01-策略说明':mapping[p.resolve()]=(BASE/'01-策略'/p.name,'')
        elif p.name=='AI输入口径.json':mapping[p.resolve()]=(BASE/'03-开发参考'/p.name,'')
        elif p.name=='原型字段逐列对照.md':mapping[p.resolve()]=(BASE/'03-开发参考/开发接入说明.md','')
        elif p.name=='结果展示示例.md':mapping[p.resolve()]=(BASE/'03-开发参考'/p.name,'')
    protocol=promptroot/'00-返回约定.md'
    mapping[protocol.resolve()]=(BASE/'03-开发参考/开发接入说明.md','11-模型返回约定')
    mapping.update(links)
    for old,new in [('01-策略说明','01-策略'),('03-开发接入','03-开发参考'),('04-展示示例','03-开发参考')]:
        mapping[(BASE/old).resolve()]=(BASE/new,'')
    for old in ['01-资料处理','01-资料处理/02-主体匹配']:
        mapping[(promptroot/old).resolve()]=(promptroot/'01-资料处理.md','02-主体匹配' if '02-主体' in old else '')
    mapping[(promptroot/'02-专项诊断').resolve()]=(promptroot/'02-诊断分析.md','')
    for old in ['03-跟进更新','03-跟进更新/产品与店铺原建议','04-复核修正']:
        mapping[(promptroot/old).resolve()]=(promptroot/'03-跟进与复核.md','')
    mapping[(BASE/'README.md').resolve()]=(BASE/'README.md','')
    def relink(text,old,new):
        def sub(m):
            value=m[1]
            if re.match(r'^[A-Za-z][\w+.-]*:',value) or value.startswith('#'):return m[0]
            path,sep,anchor=value.strip('<>').partition('#')
            dest,newanchor=mapping.get((old.parent/path).resolve(),((old.parent/path).resolve(),''))
            return ']('+os.path.relpath(dest,new.parent).replace('\\','/')+('#'+(newanchor or anchor) if newanchor or sep else '')+')'
        return re.sub(r'\]\(([^)]+)\)',sub,text)
    for old,blob in oldfiles.items():
        if old.resolve() not in mapping or old.suffix!='.md' or old==protocol:continue
        new,anchor=mapping[old.resolve()]
        if anchor or old.name=='README.md':continue
        text=relink(blob.decode('utf-8').replace('\r\n','\n'),old,new)
        text=text.replace('开发验收清单','各专项的字段、边界和异常处理要求')
        text=text.replace('完整文本位于[02-提示词](../02-提示词/)目录','完整文本位于[02-提示词](../02-提示词/)中的三份合集，调用时只提取对应章节的text代码块')
        text=text.replace('实际调用只选该目录中当前主体类型的完整文本','实际调用只提取当前主体类型章节的完整text代码块')
        text=text.replace('每次只读取当前任务、当前主体类型和必要的原建议版本','每次只提取当前任务、当前主体类型和必要的原建议场景所对应的代码块')
        if old.name=='原型字段逐列对照.md':
            text=text.replace('# 原型字段逐列对照','# 开发接入说明',1)
            text+='\n\n## 11. 模型返回约定\n\n调用时只选当前任务适用的返回要求及共同关联要求，不把整份接入说明发送给模型。\n\n````text\n'+oldfiles[protocol].decode('utf-8').replace('\r\n','\n').rstrip('\n')+'\n````\n'
        targets[new]=text
    readme='''# AI策略 V1

首次开发交付，直接交付本目录即可。生产取数、模型调用和页面绑定由开发实现。

| 目录 | 看什么 |
| --- | --- |
| [01-策略](01-策略/) | 共用策略，以及总诊断、产品、店铺、部门根因四份专项策略。 |
| [02-提示词](02-提示词/) | 三份提示词合集：资料处理、诊断分析、跟进与复核。按目录跳转到需要的任务。 |
| [03-开发参考](03-开发参考/) | 开发接入说明（字段映射及返回约定）、指标口径、结果展示示例。 |

先看共用策略和自己负责的专项，再看接入说明与示例。提示词调用只提取所选章节的完整text代码块，填入实际资料，不把整份合集发送给模型。产品、店铺有原建议时，使用“跟进与复核”中的含原建议完整文本，替代基础诊断文本。

示例用于理解表达与样式，不作为生产默认值或模型预期答案。程序负责日期、部门拼接、来源名称、统计及样式，按既定字段、边界和异常处理要求完成接入。
'''
    targets[BASE/'README.md']=readme
    jsonold=next(p for p in oldfiles if p.name=='AI输入口径.json')
    # All removed files remain available in the internal backup, outside this handoff.
    for p in oldfiles:check_path(p);p.unlink()
    for p,text in targets.items():check_path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text,encoding='utf-8')
    jsonnew=BASE/'03-开发参考/AI输入口径.json';jsonnew.parent.mkdir(parents=True,exist_ok=True);jsonnew.write_bytes(oldfiles[jsonold])
    for p in sorted([p for p in BASE.rglob('*') if p.is_dir()],key=lambda p:len(p.parts),reverse=True):
        if not any(p.iterdir()):check_path(p);p.rmdir()
    errors=[]
    for filename,items in groups.items():
        content=(promptroot/filename).read_text('utf-8')
        blocks=re.findall(r'^````text\n(.*?)\n````$',content,re.M|re.S)
        if blocks!=[x[1] for x in items]:errors.append('Prompt blocks changed: '+filename)
    for p in BASE.rglob('*.md'):
        for val in re.findall(r'\]\(([^)]+)\)',p.read_text('utf-8')):
            if re.match(r'^[A-Za-z][\w+.-]*:',val) or val.startswith('#'):continue
            if not (p.parent/val.strip('<>').split('#')[0]).exists():errors.append('Broken link: '+str(p)+' -> '+val)
    assert jsonnew.read_bytes()==oldfiles[jsonold]
    result={'version':'V1','files_before':len(oldfiles),'files_after':len([p for p in BASE.rglob('*') if p.is_file()]),'prompt_blocks':len(proof),'removed_standalone_acceptance':True,'errors':errors,'prompt_manifest':proof}
    (BACKUP/'coarse-check.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k!='prompt_manifest'},ensure_ascii=False))
    if errors:raise SystemExit(1)


if __name__=='__main__':main()
