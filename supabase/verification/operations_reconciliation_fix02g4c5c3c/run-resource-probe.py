import subprocess,pathlib,json,time
out=pathlib.Path(__file__).resolve().parent
root=out.parents[2]
node=r"C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt/dependencies/node/bin/node.exe"
start=time.monotonic()
try:
 r=subprocess.run([node,'--max-old-space-size=96',str(out/'numeric-resource-probe.mjs')],cwd=root,text=True,capture_output=True,timeout=2)
 result={'timeout':False,'exit_code':r.returncode,'elapsed_seconds':time.monotonic()-start,'stdout':r.stdout[:2000],'stderr':r.stderr[:2000]}
except subprocess.TimeoutExpired as error:
 captured=error.stdout or ''
 if isinstance(captured,bytes):captured=captured.decode('utf-8',errors='replace')
 result={'timeout':True,'elapsed_seconds':time.monotonic()-start,'ceiling_seconds':2,'stdout':captured[:2000]}
(out/'resource-results.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))
