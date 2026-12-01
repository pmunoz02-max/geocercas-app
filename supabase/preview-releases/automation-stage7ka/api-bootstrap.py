from pathlib import Path
base=Path(__file__).with_name('local-test.py')
ns={'__file__':str(base),'__name__':'bootstrap'}
exec(compile(base.read_text(encoding='utf-8').split('empty=json.loads')[0],str(base),'exec'),ns)
ns['create'].__globals__['start']=ns['good']('select (current_date+1)::text')
for zone in ['UTC','America/New_York','Australia/Lord_Howe','Pacific/Chatham','Pacific/Apia','Asia/Kathmandu']:
 ns['create'](zone=zone)
print('six active local rules; synthetic isolated database only')
