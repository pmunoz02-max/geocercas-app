"""Execute unchanged original tests; redirect result JSON only, never assertions or source."""
import pathlib,runpy,sys,json
ROOT=pathlib.Path(__file__).resolve().parents[3];OUT=pathlib.Path(__file__).resolve().parent
original_write=pathlib.Path.write_text
verification=ROOT/'supabase/verification'
def capture(path,data,*a,**kw):
 try:relative=path.resolve().relative_to(verification.resolve())
 except ValueError:return original_write(path,data,*a,**kw)
 if path.suffix=='.json' and not str(relative).startswith('operations_reconciliation_fix02g4c5c6'):
  path=OUT/'sql-results'/relative;path.parent.mkdir(parents=True,exist_ok=True)
 return original_write(path,data,*a,**kw)
pathlib.Path.write_text=capture
(OUT/'sql-results').mkdir(exist_ok=True)
codes=[]
for name,args in [('operations_reconciliation_fix02g4a/run-local.py',[str(OUT/'sql-results/original-127-results.json')]),('operations_reconciliation_fix02g4c5/run-regressions.py',[]),('operations_reconciliation_fix02g4c5/run-prepared.py',[])]:
 sys.argv=[str(verification/name),*args]
 try:runpy.run_path(str(verification/name),run_name='__main__');code=0
 except SystemExit as ex:code=ex.code or 0
 codes.append({'script':name,'exit_code':code});print('ORIGINAL_EXECUTOR_RESULT',name,code,flush=True)
original_write(OUT/'sql-exit-codes.json',json.dumps(codes,indent=2),encoding='utf8')
