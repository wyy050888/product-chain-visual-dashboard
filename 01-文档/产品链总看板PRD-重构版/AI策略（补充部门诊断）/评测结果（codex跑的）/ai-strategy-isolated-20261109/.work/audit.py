"""Evidence-based runtime statistics; transport success is not business accuracy."""
import datetime as dt
import json
from pathlib import Path
import statistics
from engine import WORK,ROOT,STRATEGIES,digest


def receipts(base):
    result=[]
    for p in base.glob('*/receipt.json'):
        r=json.loads(p.read_text('utf-8'))
        r['case']=p.parent.name
        if r.get('started_at') and r.get('completed_at'):
            r['measured_seconds']=(dt.datetime.fromisoformat(r['completed_at'])-dt.datetime.fromisoformat(r['started_at'])).total_seconds()
        result.append(r)
    return result


def summarize(rows):
    valid=[r for r in rows if r.get('isolated_call_valid')]
    times=[r.get('elapsed_seconds',r.get('measured_seconds',0)) for r in rows]
    events=[]
    for r in rows:
        events.extend([(dt.datetime.fromisoformat(r['started_at']),1),(dt.datetime.fromisoformat(r['completed_at']),-1)])
    active=peak=0
    for _,change in sorted(events):
        active+=change;peak=max(peak,active)
    return {'calls':len(rows),'valid_transport_calls':len(valid),'failed_transport_calls':len(rows)-len(valid),'observed_peak_parallel':peak,
        'sum_call_minutes':round(sum(times)/60,2),
        'wall_span_minutes':round((max(dt.datetime.fromisoformat(r['completed_at']) for r in rows)-min(dt.datetime.fromisoformat(r['started_at']) for r in rows)).total_seconds()/60,2) if rows else 0,
        'median_call_seconds':round(statistics.median(times),2) if times else 0,
        'input_tokens':sum(r.get('usage',{}).get('input_tokens',0) for r in rows),
        'cached_input_tokens':sum(r.get('usage',{}).get('cached_input_tokens',0) for r in rows),
        'output_tokens':sum(r.get('usage',{}).get('output_tokens',0) for r in rows)}


def main():
    old=receipts(ROOT/'outputs/ai-strategy-isolated-20261108/.work/runs')
    current=receipts(WORK/'runs')
    initial=json.loads((WORK/'formal-strategy-manifest.json').read_text('utf-8'))
    defs=STRATEGIES/'AI输入口径.json'
    result={'previous':summarize(old),'current':summarize(current),
      'previous_review_calls':sum(r['case'].startswith('review-') for r in old),
      'model':'gpt-6.1-sol','reasoning_effort':'medium','configured_workers_per_batch':3,
      'definitions_unchanged':digest(defs.read_text('utf-8'))==initial['AI输入口径.json'],
      'current_calls':[{k:r.get(k) for k in ['case','elapsed_seconds','isolated_call_valid','usage','unexpected_tool_events']} for r in current],
      'current_strategy_hashes':{str(p.relative_to(STRATEGIES)):digest(p.read_text('utf-8')) for p in STRATEGIES.rglob('*') if p.is_file()}}
    (WORK/'audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k not in ['current_calls','current_strategy_hashes']},ensure_ascii=False))


if __name__=='__main__':main()
