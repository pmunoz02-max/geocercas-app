from pathlib import Path
import hashlib,json,sys
p=Path(__file__).resolve().parent
body=(p/'stop-body.sql').read_text(encoding='utf-8')
start=(p/'start-template.sql').read_text(encoding='utf-8').replace('__STOP_BODY__',body)
stop="-- REVIEW ONLY: one-candidate pilot closure. Preserve all history.\nBEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';\nDO $manual$\n"+body+"\n$manual$;\nCOMMIT;\n"
(p/'start.sql').write_text(start,encoding='utf-8');(p/'stop.sql').write_text(stop,encoding='utf-8')
if len(sys.argv)>1:
 out=Path(sys.argv[1]);out.mkdir(exist_ok=True)
 files={}
 for name,content in [('START',start),('STOP',stop),('OBSERVE',(p/'observe.sql').read_text(encoding='utf-8'))]:
  path=out/('GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_'+name+'_REVIEW.sql' if name!='OBSERVE' else 'GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_OBSERVE.sql')
  path.write_text(content,encoding='utf-8');files[name]={'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
 (out/'GEOFIELD_AUTOMATION_STAGE7LF_CANDIDATE_REVIEW.json').write_text(json.dumps({'prepared_only':True,'remote_activated':False,'files':files},indent=2)+'\n',encoding='utf-8')
