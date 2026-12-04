from pathlib import Path
p=Path(__file__).resolve().parent
body=(p/'stop-body.sql').read_text(encoding='utf-8')
(p/'start.sql').write_text((p/'start-template.sql').read_text(encoding='utf-8').replace('__STOP_BODY__',body),encoding='utf-8')
(p/'stop.sql').write_text("-- REVIEW ONLY: scoped empty-page pilot closure. No history deletion.\nBEGIN;SET LOCAL statement_timeout='15s';SET LOCAL lock_timeout='2s';SET LOCAL search_path='';\nDO $manual$\n"+body+"\n$manual$;\nCOMMIT;\n",encoding='utf-8')
