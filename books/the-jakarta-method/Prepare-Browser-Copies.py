import pathlib,sys,subprocess,concurrent.futures,json,re,shutil,math
root=pathlib.Path(r'D:\ChatGPT\01-Projects\Book-Videos\The-Jakarta-Method')
src=root/'05-Videos'/'Three-Episode-Edition'
out=src/'Browser-Upload'
sys.path.insert(0,str(root/'03-Video-Planning'/'Episode-01-Production'/'tools'))
import imageio_ffmpeg
ff=imageio_ffmpeg.get_ffmpeg_exe()
def run(a):
 return subprocess.run([ff,'-hide_banner',*a],capture_output=True,check=True,creationflags=subprocess.CREATE_NO_WINDOW)
def work(i):
 ep=src/f'Episode-{i:02d}'
 f,=ep.glob('Episode *.mp4')
 timed=json.loads((ep/'Timed Beats - microsoft.json').read_text(encoding='utf8'))
 duration=float(timed['duration'])
 vbit=int(23.7*1048576*8/duration/1000)-50
 dst=out/'video'/f'episode-{i}.mp4'
 tmp=out/f'encode-{i}.mp4'
 passes=out/f'pass-{i}'
 codec=['-map','0:v:0','-vf','scale=1280:720:flags=lanczos','-c:v','libx264','-preset','fast','-threads','3','-b:v',f'{vbit}k','-pix_fmt','yuv420p','-passlogfile',str(passes)]
 print('Encoding episode',i,flush=True)
 run(['-v','error','-i',str(f),*codec,'-pass','1','-an','-f','null','NUL'])
 run(['-v','error','-i',str(f),*codec,'-pass','2','-map','0:a:0','-ac','1','-ar','24000','-c:a','aac','-b:a','48k','-movflags','+faststart','-y',str(tmp)])
 assert tmp.stat().st_size < 25*1048576
 z=run(['-v','error','-xerror','-i',str(tmp),'-progress','pipe:1','-f','null','NUL']).stdout.decode()
 frames=int(re.findall(r'(?m)^frame=(\d+)',z)[-1])
 assert abs(frames/25-duration)<=.08
 vtt=(ep/'Captions - microsoft.vtt')
 assert vtt.read_bytes().startswith(b'WEBVTT')
 shutil.copyfile(vtt,dst.with_suffix('.vtt'))
 tmp.replace(dst)
 for f1 in out.glob(f'pass-{i}-*'):
  if f1.is_file(): f1.unlink()
 print('Verified',i,frames,dst.stat().st_size,flush=True)
 return dict(n=i,seconds=duration,frames=frames,bytes=dst.stat().st_size)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 try: results=list(pool.map(work,(1,2,3)))
 except subprocess.CalledProcessError as e: raise RuntimeError(e.stderr.decode(errors='replace')) from e
(out/'Media QA.json').write_text(json.dumps(results,indent=2))
