"""Local-only characterization of the certified 2B contract, not a new migration.
A passing characterization demonstrates the canonical-authority gap, not its fix.
Reuses the unchanged certified synthetic fixture/harness; no remote connections.
"""
from pathlib import Path

base = Path(__file__).resolve().parent
harness = base / "evolution_2b5a_local.py"
source = harness.read_text(encoding="utf-8-sig")
marker = " ok('history quota triggers retained',"
assert source.count(marker) == 1, "Certified harness changed: review insertion point"
probe = r"""
 before_authority_probe=snapshot()
 state_query=f"SELECT jsonb_build_object('canonical',g.description,'legacy',z.descripcion,'canonical_id',g.id,'legacy_id',z.id) FROM geofences g JOIN geocercas z ON z.id=g.source_geocerca_id AND z.org_id=g.org_id WHERE g.id='{mirror}';"
 probe_lines=sql('BEGIN;'+prefix()+call(id=mirror,data={'description':'Canonical authority probe'})+state_query+call(model='geocercas',id=LEGACY,data={'visible':False})+state_query+'ROLLBACK;').splitlines()
 probe_json=[json.loads(line) for line in probe_lines if line.startswith('{')]
 ok('2D1 characterization returns two valid certified receipts',len(probe_json)==4 and probe_json[0]['id']==mirror and probe_json[2]['id']==LEGACY)
 first_state=probe_json[1];second_state=probe_json[3]
 ok('2D1 GAP: canonical edit leaves linked legacy description unchanged',first_state['canonical']=='Canonical authority probe' and first_state['legacy']=='Authorized bridge')
 ok('2D1 GAP: unrelated legacy visibility edit overwrites canonical description',second_state['canonical']=='Authorized bridge' and second_state['legacy']=='Authorized bridge')
 ok('2D1 probe preserves distinct explicit UUID identities',first_state['canonical_id']==mirror and first_state['legacy_id']==LEGACY and mirror!=LEGACY and second_state['canonical_id']==mirror)
 ok('2D1 probe rollback preserves complete synthetic source and history snapshot',snapshot()==before_authority_probe)
"""
source=source.replace(marker,probe+marker)
source=source.replace("'status':'GO_LOCAL'", "'status':'NO_GO_CANONICAL_AUTHORITY_REQUIRES_SQL_DESIGN'")
source=source.replace('EVOLUTION_2B5B_FIX01_LOCAL_RESULTS.json','EVOLUTION_2D1_AUTHORITY_CHARACTERIZATION_RESULTS.json')
exec(compile(source,str(harness),'exec'),{'__file__':str(harness),'__name__':'__main__'})
