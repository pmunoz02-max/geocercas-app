"""Local evidence archive. No network, database, deletion or extraction operations."""
from pathlib import Path, PurePosixPath
import argparse, hashlib, json, zipfile

MAX_FILE=8*1024*1024
MAX_TOTAL=32*1024*1024
PROJECT='mujwsfhkocsuuahlrssn'

def digest(data):
    return hashlib.sha256(data).hexdigest()

def safe_name(name):
    if not isinstance(name,str) or not name or '\\' in name or ':' in name:
        raise ValueError('unsafe_name')
    p=PurePosixPath(name)
    if p.is_absolute() or any(x in ('','.', '..') for x in name.split('/')):
        raise ValueError('unsafe_name')
    return name

def pack(spec_path,output):
    spec_path=Path(spec_path).resolve()
    spec=json.loads(spec_path.read_text(encoding='utf-8'))
    if spec.get('project')!=PROJECT or spec.get('environment')!='preview':
        raise ValueError('preview_scope_required')
    entries=spec.get('files')
    if not isinstance(entries,list) or not 1<=len(entries)<=32:
        raise ValueError('file_count')
    files=[];names=set();total=0
    for item in entries:
        name=safe_name(item['name'])
        if name=='manifest.json' or name.casefold() in names:
            raise ValueError('duplicate_name')
        names.add(name.casefold())
        source=(spec_path.parent/item['source']).resolve()
        if not source.is_file() or source.stat().st_size>MAX_FILE:
            raise ValueError('file_size')
        data=source.read_bytes();total+=len(data)
        if total>MAX_TOTAL or digest(data)!=item['sha256']:
            raise ValueError('source_hash_or_size')
        files.append((name,data))
    output=Path(output)
    if output.resolve() in {(spec_path.parent/i['source']).resolve() for i in entries}:
        raise ValueError('output_is_source')
    manifest={'protocol':'geofield-evidence-1','project':PROJECT,'environment':'preview',
              'scope':spec['scope'],'snapshot_at':spec['snapshot_at'],
              'database_backup':False,'purge_authorized':False,
              'files':[{'name':n,'bytes':len(d),'sha256':digest(d)} for n,d in files]}
    # Exclusive create prevents replacing an existing evidence package.
    with output.open('xb') as stream:
        with zipfile.ZipFile(stream,'w',compression=zipfile.ZIP_DEFLATED) as z:
            for name,data in [('manifest.json',(json.dumps(manifest,sort_keys=True,indent=2)+'\n').encode()),*files]:
                info=zipfile.ZipInfo(name,date_time=(1980,1,1,0,0,0))
                info.compress_type=zipfile.ZIP_DEFLATED
                z.writestr(info,data)
    return {'sha256':digest(output.read_bytes()),'files':len(files),'bytes_uncompressed':total}

def verify(archive,expected):
    path=Path(archive)
    if path.stat().st_size>MAX_TOTAL+1024*1024:
        raise ValueError('archive_size')
    if digest(path.read_bytes())!=expected:
        raise ValueError('archive_hash')
    with zipfile.ZipFile(path) as z:
        infos=z.infolist();names=[safe_name(i.filename) for i in infos]
        if len(names)>33 or len(set(n.casefold() for n in names))!=len(names):
            raise ValueError('duplicate_or_excess_entries')
        if sum(i.file_size for i in infos)>MAX_TOTAL or any(i.file_size>MAX_FILE for i in infos):
            raise ValueError('expanded_size')
        manifest=json.loads(z.read('manifest.json'))
        if manifest.get('protocol')!='geofield-evidence-1' or manifest.get('project')!=PROJECT or manifest.get('environment')!='preview' or manifest.get('database_backup') is not False or manifest.get('purge_authorized') is not False:
            raise ValueError('manifest_scope')
        entries=manifest.get('files')
        if not isinstance(entries,list) or not entries:
            raise ValueError('manifest_files')
        wanted=[safe_name(i['name']) for i in entries]
        if len(set(wanted))!=len(wanted) or set(names)!={'manifest.json',*wanted}:
            raise ValueError('manifest_members')
        for item in entries:
            data=z.read(item['name'])
            if len(data)!=item['bytes'] or digest(data)!=item['sha256']:
                raise ValueError('entry_hash')
        return {'verified':True,'files':len(entries),'sha256':expected,'database_backup':False,'purge_authorized':False}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='action',required=True)
    p=sub.add_parser('pack');p.add_argument('spec');p.add_argument('output')
    p=sub.add_parser('verify');p.add_argument('archive');p.add_argument('--sha256',required=True)
    args=parser.parse_args()
    result=pack(args.spec,args.output) if args.action=='pack' else verify(args.archive,args.sha256)
    print(json.dumps(result))
