import pathlib,json,hashlib
OUT=pathlib.Path(__file__).resolve().parent;ROOT=OUT.parents[2]
checks=json.loads((OUT/'before-sha256.json').read_text(encoding='utf8'))
rows=[]
for name,expected in checks.items():
 actual=hashlib.sha256((ROOT/name).read_bytes()).hexdigest();rows.append(dict(path=name,expected=expected,actual=actual,unchanged=actual==expected))
(OUT/'integrity-results.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
assert all(x['unchanged'] for x in rows),'Earlier artifact changed'
paths=[OUT/'sql-results/original-127-results.json']+[OUT/'sql-results/operations_reconciliation_fix02g4c5'/n for n in ['original-70-results.json','regression-results.json','new-regression-results.json','receipt-event-results.json','photo-evidence-results.json','error-rollback-results.json','prepared-results.json']]
sql=[];failures=[]
for p in paths:
 v=json.loads(p.read_text(encoding='utf8'));total=v.get('checks',v.get('probes'));passed=len(v['passed']) if isinstance(v['passed'],list) else v['passed'];failed=v.get('failed',total-passed)
 sql.append(dict(file=str(p.relative_to(OUT)),checks=total,passed=passed,failed=failed));failures += [x['name'] for x in v.get('details',[]) if x.get('passed') is False]
total=sum(x['checks'] for x in sql);passed=sum(x['passed'] for x in sql);assert total==598
vitest=json.loads((OUT/'vitest-1337.json').read_text(encoding='utf8'));assert vitest['numTotalTests']==1337
http=json.loads((OUT/'http-results.json').read_text(encoding='utf8'));cleanup=json.loads((OUT/'cleanup.json').read_text(encoding='utf8'))
result=dict(previous_http=dict(checks=1337,passed=vitest['numPassedTests'],failed=vitest['numFailedTests']),sql=dict(checks=total,passed=passed,failed=total-passed,failures=failures,suites=sql),new_real_http=dict(checks=http['checks'],passed=http['passed'],failed=http['failed'],completed=http.get('completed',False)),unchanged_artifacts=len(rows),cleanup=cleanup['complete'],remote_connections=False)
(OUT/'summary.json').write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps(result,indent=2))
