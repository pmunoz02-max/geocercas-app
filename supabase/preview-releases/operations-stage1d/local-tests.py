"""Local PG17 catalog test. Storage HTTP transport is deliberately not simulated as proof."""
import json,subprocess,uuid,concurrent.futures
C='geofield-stage1d-local';ORG='10000000-0000-4000-8000-000000000001';OWNER='00000000-0000-4000-8000-000000000001';WORKER='00000000-0000-4000-8000-000000000002';SECOND='00000000-0000-4000-8000-000000000004';OTHER='00000000-0000-4000-8000-000000000003';ENTRY='c0000000-0000-4000-8000-000000000041';SESSION='b0000000-0000-4000-8000-000000000031'
checks=[]
def sql(q,check=True):
 p=subprocess.run(['docker','exec','-i',C,'psql','-X','-qAt','-U','postgres','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose'],input=q,text=True,capture_output=True,timeout=25)
 if check and p.returncode:raise RuntimeError(p.stderr)
 return p

def ok(v,label):assert v,label;checks.append(label)
def error(q,code,label):
 r=sql(q,False);ok(r.returncode!=0 and code in r.stderr,label)
def literal(data):return "'"+json.dumps(data).replace("'","''")+"'::jsonb"
def attach(data,op=None,actor=WORKER,runtime=True):return f"SELECT public.attach_work_photo('{ORG}','{actor}',{str(runtime).lower()},'{op or uuid.uuid4()}',{literal(data)});"
def read(actor=WORKER,write=False,runtime=False):return f"SELECT public.read_work_photos('{ORG}','{actor}',{str(runtime).lower()},'{ENTRY}',{str(write).lower()});"
# Fresh pending evidence fixture on an existing completed session: finishing does not approve it.
sql(f"INSERT INTO public.work_progress_entries(id,org_id,session_id,declared_quantity,recorded_at) VALUES('{ENTRY}','{ORG}','{SESSION}',1,clock_timestamp());")
base={'id':str(uuid.uuid4()),'progress_id':ENTRY,'sha256':'a'*64,'mime_type':'image/png','byte_size':68,'attached_at':'2026-11-27T12:00:00Z','location':None}
error(attach(base),'22023','metadata rejects missing Storage object')
error(read(actor=SECOND),'42501','coworker read denied')
error(read(actor=OTHER),'42501','other organization read denied')
error(attach(base,actor=OWNER,runtime=False),'42501','manager cannot attach for a worker')
error(read(actor=OWNER,runtime=True),'42501','runtime owner denied')
path=lambda d:f"{ORG}/{ENTRY}/{d['id']}/{d['sha256']}.png"
def seed(d):sql(f"INSERT INTO storage.objects(bucket_id,name) VALUES('operations-evidence','{path(d)}');")
seed(base);op=str(uuid.uuid4());result=json.loads(sql(attach(base,op)).stdout)
ok(result['photo']['sha256']=='a'*64,'immutable content hash metadata persisted')
ok(json.loads(sql(attach(base,op)).stdout)==result,'exact replay returns original confirmation')
error(attach(dict(base,byte_size=69),op),'PT409','altered replay rejected')
with concurrent.futures.ThreadPoolExecutor(2) as pool:replays=list(pool.map(lambda _:sql(attach(base,op)).stdout,range(2)))
ok(replays[0]==replays[1],'parallel replays remain identical')
ok(json.loads(sql(read(actor=OWNER)).stdout)['items'][0]['storage_path']==path(base),'manager can read authorized private metadata')
ok(len(json.loads(sql(read()).stdout)['items'])==1,'author can read own photo')
for letter in ['b','c']:
 d=dict(base,id=str(uuid.uuid4()),sha256=letter*64);seed(d);sql(attach(d))
d=dict(base,id=str(uuid.uuid4()),sha256='d'*64);seed(d);error(attach(d),'22023','maximum three attachments enforced')
ok(sql(f"SELECT count(*) FROM public.work_progress_photos WHERE progress_id='{ENTRY}';").stdout.strip()=='3','replay never duplicates photos')
# Review and attachment are serialized by the same organization advisory lock.
sql(f"UPDATE public.work_progress_entries SET review_status='approved',approved_quantity=1,reviewed_by='{OWNER}',reviewed_at=clock_timestamp(),version=2 WHERE id='{ENTRY}';")
error(read(write=True),'22023','new evidence blocked after review')
ok(json.loads(sql(attach(base,op)).stdout)==result,'confirmed attachment replay survives final review')
sql(f"UPDATE public.personal SET vigente=false WHERE id='30000000-0000-4000-8000-000000000001';")
error(attach(base,op),'42501','personal revocation takes precedence over replay')
sql("UPDATE public.personal SET vigente=true WHERE id='30000000-0000-4000-8000-000000000001';")
for kind in ['activities','people','units']:
 q=f"SELECT public.read_operations_setup('{ORG}','{OWNER}','{kind}',NULL);"
 items=json.loads(sql(q).stdout)['items'];ok(len(items)>0,kind+' manager setup populated')
 error(q.replace(OWNER,WORKER),'42501',kind+' tracker setup denied')
error(f"SELECT public.read_operations_setup('{ORG}','{OWNER}','arbitrary',NULL);",'22023','unknown catalog denied')
for role in ['anon','authenticated','service_role']:
 error(f'SET ROLE {role}; SELECT * FROM public.work_progress_photos;','42501',role+' direct photo table denied')
error(f"SET ROLE service_role; SELECT public.operations_photo_entry('{ORG}','{WORKER}',false,'{ENTRY}',false);",'42501','helper private even to service role')
for role in ['anon','authenticated']:
 error('SET ROLE '+role+'; '+read(),'42501',role+' RPC denied')
ok(sql("SELECT public=false AND file_size_limit=2097152 FROM storage.buckets WHERE id='operations-evidence';").stdout.strip()=='t','private bucket with 2 MB size limit')
ok(sql("SELECT relrowsecurity FROM pg_class WHERE relname='work_progress_photos';").stdout.strip()=='t','photo table RLS enabled')
print(json.dumps({'engine':'PostgreSQL 17 isolated with minimal storage catalog','passed':len(checks),'checks':checks},indent=2))
