"""Prepare a Cloudflare Pages mirror without placing large files in Git."""
from pathlib import Path
import hashlib, json, shutil
root=Path(__file__).resolve().parent
out=root/'cloudflare-dist'
if out.exists(): shutil.rmtree(out)
out.mkdir()
for name in ('index.html','style.css','app.js','assets','livetv'):
    src=root/name
    if src.is_dir(): shutil.copytree(src,out/name)
    else: shutil.copy2(src,out/name)
(out/'_routes.json').write_text(json.dumps({'version':1,'include':['/api/*'],'exclude':[]}))
manifest={}
version='0.1.0-beta.1'
for app in ('TaskLoom','ForgeDesk','LocalModelDesk'):
    folder=Path.home()/'Desktop'/app/'artifacts/public-beta'
    for suffix in ('android.apk','macos-arm64.zip','windows-x64.zip'):
        source=folder/f'{app}-{version}-{suffix}'
        if not source.is_file(): continue
        target=out/'mirror'/app
        target.mkdir(parents=True,exist_ok=True)
        digest=hashlib.sha256()
        parts=[]
        if source.stat().st_size < 20*1024*1024:
            dest=target/source.name
            shutil.copy2(source,dest)
            digest.update(source.read_bytes())
            parts.append('/'+str(dest.relative_to(out)))
        else:
            with source.open('rb') as stream:
                index=0
                while chunk:=stream.read(18*1024*1024):
                    digest.update(chunk)
                    dest=target/(source.name+f'.part{index:03d}')
                    dest.write_bytes(chunk)
                    parts.append('/'+str(dest.relative_to(out)))
                    index+=1
        manifest[app+'/'+suffix]={'filename':source.name,'sha256':digest.hexdigest(),'parts':parts}
(out/'mirror-manifest.json').write_text(json.dumps(manifest,indent=2))
print(f'Prepared {len(manifest)} mirrored builds in {out}')
