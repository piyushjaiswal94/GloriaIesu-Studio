from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
import os
ROOT=Path(__file__).resolve().parent
DESKTOP=Path.home()/'Desktop'
os.chdir(ROOT)
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path=urlsplit(self.path).path
        if path.startswith('/preview-downloads/'):
            parts=path.split('/')
            if len(parts)!=4 or parts[2] not in ('TaskLoom','ForgeDesk','LocalModelDesk') or parts[3] not in ('android.apk','macos-arm64.zip','windows-x64.zip'):
                self.send_error(404);return
            app=parts[2]; suffix=parts[3]
            file=DESKTOP/app/'artifacts/public-beta'/f'{app}-0.1.0-beta.1-{suffix}'
            if not file.is_file(): self.send_error(404,'Build unavailable');return
            self.send_response(200)
            self.send_header('Content-Type','application/octet-stream')
            self.send_header('Content-Length',str(file.stat().st_size))
            self.send_header('Content-Disposition',f'attachment; filename="{file.name}"')
            self.end_headers()
            with file.open('rb') as stream:
                import shutil
                shutil.copyfileobj(stream,self.wfile)
            return
        return super().do_GET()
if __name__=='__main__':
    print('Preview at http://127.0.0.1:8765',flush=True)
    ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
