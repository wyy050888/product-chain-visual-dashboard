"""Final direct generations and independent checks, after the correction batch ends."""
import concurrent.futures as cf
import json,time
from engine import WORK,run
from reviews import prepare
from checks import check

INITIAL=['project-v3','coordination-v2','product-v4','shop-v4','root-product-v3']
GROUPS={
 'review-project-final':['project-v3'],
 'review-coordination-final':['coordination-v2'],
 'review-products-final':['product-v4','product-a967-v3'],
 'review-egh-final':['product-egh-v3'],
 'review-shop-final':['shop-v4'],
 'review-root-pq-final':['root-product-v3','root-quality-v2'],
 'review-root-dp-final':['root-development-v2','root-purchase-v2'],
 'review-reports-final':['report-daily','report-week41','report-week43-v2'],
 'review-month-final':['report-month-v2'],
 'review-matching-final':['match-supplier-v3'],
}


def success(name):
    p=WORK/'runs'/name/'receipt.json'
    return p.exists() and json.loads(p.read_text('utf-8'))['isolated_call_valid']


def main():
    must=['root-development-v2','root-purchase-v2','report-week43-v2','report-month-v2']
    print('Use free slots while the last correction calls complete',flush=True)
    pending=INITIAL.copy();submitted=set();done=[];running={};failed=[]
    with cf.ThreadPoolExecutor(max_workers=3) as pool:
        while pending or running or not all(n in submitted for n in GROUPS):
            for name,cases in GROUPS.items():
                if name not in submitted and name not in pending and all(success(c) for c in cases):
                    prepare(name,cases);pending.append(name)
            external=sum(not (WORK/'runs'/n/'receipt.json').exists() for n in must)
            while pending and len(running)+external<3:
                n=pending.pop(0);submitted.add(n)
                running[pool.submit(run,n)]=n
            if not running:
                time.sleep(1)
                continue
            completed,_=cf.wait(running,timeout=1,return_when=cf.FIRST_COMPLETED)
            for f in completed:
                n=running.pop(f)
                try:
                    r=f.result()
                    if r['isolated_call_valid']:
                        done.append(n)
                        if not n.startswith('review-'):check(n)
                    else:failed.append(n)
                except Exception as err:
                    failed.append(n);print('FAILED '+n+' '+repr(err),flush=True)
            (WORK/'final-state.json').write_text(json.dumps({'done':done,'failed':failed,'running':list(running.values()),'pending':pending},ensure_ascii=False,indent=2),encoding='utf-8')
    print('FINAL COMPLETE '+json.dumps({'done':len(done),'failed':failed}),flush=True)


if __name__=='__main__':main()
