# Reuse only the isolated minimal schema/identity fixtures from the tested 7I-D-A suite.
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'automation-stage7ida/local-test.py'
source=base.read_text(encoding='utf-8').split('before_functions=')[0]
source=source.replace("container='geofield-stage7ida-local'","container='geofield-stage7idb-local'")
state={'__file__':str(base),'__name__':'__main__'}
exec(compile(source,str(base),'exec'),state)
state['good']((base.parent/'proposed.sql').read_text(encoding='utf-8'))
print('Isolated 7I-D-B fixtures ready; network none')
