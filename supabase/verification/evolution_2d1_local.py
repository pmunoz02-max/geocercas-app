"""Run certified 2B unchanged, then 2D.1 regression suite in isolated Docker.
--focused is a development shortcut to the same certified fixture/installation.
Default runs every original check plus the additional cases; no remote network.
"""
from pathlib import Path
import sys
base=Path(__file__).resolve().parent
harness=base/'evolution_2b5a_local.py'
source=harness.read_text(encoding='utf-8-sig')
if '--focused' in sys.argv:
 marker=" sql((BASE/'evolution_2b3_verify.sql').read_text());"
 assert source.count(marker)==1
 source=source.split(marker,1)[0]+" exec((BASE/'evolution_2d1_cases.py').read_text(encoding='utf-8'),globals())\nfinally:\n if created:subprocess.run(['docker','rm','-f',CONTAINER],capture_output=True,timeout=30,check=False)\n"
else:
 marker=" result={'status':'GO_LOCAL'"
 assert source.count(marker)==1
 source=source.replace(marker," exec((BASE/'evolution_2d1_cases.py').read_text(encoding='utf-8'),globals())\n"+marker)
 source=source.replace("'status':'GO_LOCAL'","'status':'GO_LOCAL_CANONICAL_AUTHORITY'")
 source=source.replace('EVOLUTION_2B5B_FIX01_LOCAL_RESULTS.json','EVOLUTION_2D1_COMBINED_LOCAL_RESULTS.json')
exec(compile(source,str(harness),'exec'),{'__file__':str(harness),'__name__':'__main__'})
