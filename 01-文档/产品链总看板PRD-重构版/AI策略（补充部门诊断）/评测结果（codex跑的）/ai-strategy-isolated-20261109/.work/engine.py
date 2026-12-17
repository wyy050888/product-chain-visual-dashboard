"""Fresh official CLI model calls with bounded concurrency and immutable receipts."""
import concurrent.futures
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import tomllib
import urllib.parse
from concurrency import slot

ROOT = Path(__file__).resolve().parents[3]
WORK = Path(__file__).resolve().parent
STRATEGIES = ROOT / '01-文档/产品链总看板PRD-重构版/AI策略'
MODEL = 'gpt-6.1-sol'
NODE = Path('D:/Program Files/nodejs/node.exe')
CLI = Path('D:/Program Files/nodejs/node_modules/@openai/codex/bin/codex.js')
BINARY = Path('C:/Users/嗡嗡/AppData/Local/OpenAI/Codex/bin/f71a721e0e6193a9/codex.exe')


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def digest(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8')


def freeze(name, task, evidence, *, images=(), history=False, extra=None):
    directory = WORK / 'runs' / name
    directory.mkdir(parents=True, exist_ok=False)
    relative = '提示词/' + ('含原建议版本/' if history else '') + task + '.txt'
    template = (STRATEGIES / relative).read_text('utf-8')
    # Input placeholders mark the single data boundary; no chapter references remain at runtime.
    instruction = template.split('## 本次输入')[0].rstrip()
    protocol = (STRATEGIES / '提示词/00-返回约定.md').read_text('utf-8')
    instruction += '\n\n' + protocol
    if extra:
        instruction += '\n\n' + extra
    prompt = instruction + '\n\n## 本次输入\n' + evidence
    prompt += '\n\n本次使用以上已保存的真实资料，不调用工具、不读取工作区或外部信息。未取得内容按实际范围说明。只返回本任务结果。'
    hashes = {relative: digest(template), '提示词/00-返回约定.md': digest(protocol)}
    request = {'name': name, 'task': task, 'model': MODEL, 'history': history,
               'instruction': instruction, 'input': evidence, 'images': list(map(str, images)),
               'strategy_hashes': hashes, 'input_sha256': digest(evidence),
               'source_mode': '真实快照回放；不是当前线上状态', 'created_at': now()}
    write(directory / 'request.json', json.dumps(request, ensure_ascii=False, indent=2))
    write(directory / 'prompt.txt', prompt)
    write(directory / 'input.md', evidence)
    return name


def _run(name, queue_wait_seconds=0):
    directory = WORK / 'runs' / name
    request = json.loads((directory / 'request.json').read_text('utf-8'))
    if (directory / 'receipt.json').exists() or (directory / 'output.md').exists() or (directory / 'transport.jsonl').exists():
        raise ValueError('Existing call must never be overwritten: ' + name)
    config_path = Path.home() / '.codex/config.toml'
    config = tomllib.loads(config_path.read_text('utf-8')) if config_path.exists() else {}
    # Config is not loaded by the child. Preserve managed auth, never export credentials.
    for value in [os.environ.get('OPENAI_BASE_URL'), os.environ.get('CHATGPT_BASE_URL')]:
        if value and urllib.parse.urlparse(value).hostname not in ('api.openai.com','chatgpt.com'):
            raise ValueError('Unapproved model destination')
    command = [str(BINARY), 'exec', '--ignore-user-config', '--json', '--ephemeral',
               '--skip-git-repo-check', '--sandbox', 'read-only', '--model', MODEL,
               '-c', 'model_provider="openai"', '-c', 'model_reasoning_effort="medium"',
               '-c', 'project_doc_max_bytes=0', '-c', 'web_search="disabled"']
    for feature in ['apps','plugins','multi_agent','memories','hooks','shell_tool','browser_use',
                    'computer_use','image_generation','workspace_dependencies']:
        command += ['-c', 'features.' + feature + '=false']
    command += ['--output-last-message', str(directory / 'output.md')]
    for path in request['images']:
        if not Path(path).is_file():
            raise ValueError('Image does not exist: ' + path)
        command += ['--image', path]
    command += ['-']
    prompt = (directory / 'prompt.txt').read_text('utf-8')
    receipt = {'name': name, 'model': MODEL, 'provider': 'openai', 'reasoning_effort': 'medium',
               'started_at': now(), 'parent_chat': False, 'ephemeral': True,
               'project_instructions_bytes': 0, 'user_config_loaded': False,
               'tools_allowed': False, 'global_concurrency_limit': 3, 'queue_wait_seconds': queue_wait_seconds,
               'cli_binary': str(BINARY), 'destination_hosts': ['chatgpt.com','api.openai.com'],
               'strategy_hashes': request['strategy_hashes'], 'prompt_sha256': digest(prompt),
               'input_sha256': request['input_sha256'], 'prompt_chars': len(prompt),
               'input_chars': len(request['input']), 'image_count': len(request['images'])}
    print('START ' + name, flush=True)
    start = time.monotonic()
    env = os.environ.copy()
    env['PYTHONIOENCODING'] = 'utf-8'
    try:
        with (directory/'transport.jsonl').open('w',encoding='utf-8') as stdout, (directory/'transport.stderr.log').open('w',encoding='utf-8') as stderr:
            result = subprocess.run(command, input=prompt, stdout=stdout, stderr=stderr, text=True, encoding='utf-8',
                                    errors='replace', cwd=directory, env=env, timeout=480,
                                    creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        receipt['exit_code'] = result.returncode
    except subprocess.TimeoutExpired as error:
        receipt['exit_code'] = 'timeout'
    receipt['completed_at'] = now()
    receipt['elapsed_seconds'] = round(time.monotonic() - start, 3)
    tools = []
    errors = []
    for line in (directory / 'transport.jsonl').read_text('utf-8').splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if event.get('type') == 'thread.started':
            receipt['isolated_session_id'] = event.get('thread_id')
        item = event.get('item', {})
        if item.get('type') in ('command_execution','mcp_tool_call','web_search','collab_tool_call','file_change'):
            tools.append(item['type'])
        if event.get('type') == 'turn.completed':
            receipt['usage'] = event.get('usage', {})
        if event.get('type') in ('error','turn.failed'):
            errors.append(event)
    receipt['unexpected_tool_events'] = tools
    receipt['error_events'] = errors
    output = directory / 'output.md'
    receipt['raw_output_exists'] = output.is_file()
    receipt['isolated_call_valid'] = receipt['exit_code'] == 0 and output.is_file() and not tools
    if output.is_file():
        receipt['output_sha256'] = digest(output.read_text('utf-8'))
    write(directory / 'receipt.json', json.dumps(receipt, ensure_ascii=False, indent=2))
    print('END ' + name + ' ' + json.dumps({'valid': receipt['isolated_call_valid'],
          'seconds': receipt['elapsed_seconds'], 'input_tokens': receipt.get('usage',{}).get('input_tokens')}, ensure_ascii=False), flush=True)
    return receipt


def run(name):
    with slot() as wait_seconds:
        return _run(name,wait_seconds)


if __name__ == '__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(run, sys.argv[1:]))
    raise SystemExit(0 if all(r['isolated_call_valid'] for r in results) else 1)
