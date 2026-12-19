import pathlib,sys,subprocess,concurrent.futures,json,re,shutil
root=pathlib.Path(r'D:\ChatGPT\01-Projects\Book-Videos')
src=pathlib.Path(r'D:\Claude\books\Steve Jobs - Walter Isaacson\05 Videos')
out=root/'Steve-Jobs'/'Browser-Upload-1080p'
sys.path.insert(0,str(root/'The-Jakarta-Method'/'03-Video-Planning'/'Episode-01-Production'/'tools'))
import imageio_ffmpeg
ff=imageio_ffmpeg.get_ffmpeg_exe()
def run(a):
 return subprocess.run([ff,'-hide_banner',*a],capture_output=True,check=True,creationflags=subprocess.CREATE_NO_WINDOW)
def info(f):
 stderr=subprocess.run([ff,'-hide_banner','-i',str(f)],capture_output=True).stderr.decode(errors='replace')
 h,m,s=re.search(r'Duration: (\d+):(\d+):([\d.]+)',stderr).groups()
 return 3600*int(h)+60*int(m)+float(s)
episodes=[]
for i in range(1,6):
 ep,=src.glob(f'Episode {i:02d} - *')
 f,=ep.glob('Episode *.mp4')
 assert f.with_suffix('.srt').is_file()
 episodes.append(dict(n=i,title=ep.name.split(' - ',1)[1],source=str(f),seconds=info(f)))
(out/'Source Index.json').write_text(json.dumps(episodes,indent=2))
def work(e):
 i=e['n']; f=pathlib.Path(e['source']); duration=e['seconds']
 vbit=int(23.7*1048576*8/duration/1000)-50
 dst=out/'video'/f'episode-{i}.mp4';tmp=out/f'encode-{i}.mp4';passes=out/f'pass-{i}'
 codec=['-map','0:v:0','-vf','scale=1920:1080:flags=lanczos','-c:v','libx264','-preset','fast','-threads','2','-b:v',f'{vbit}k','-pix_fmt','yuv420p','-passlogfile',str(passes)]
 print('Encoding episode',i,round(duration,2),flush=True)
 run(['-v','error','-i',str(f),*codec,'-pass','1','-an','-f','null','NUL'])
 run(['-v','error','-i',str(f),*codec,'-pass','2','-map','0:a:0','-ac','1','-ar','24000','-c:a','aac','-b:a','48k','-movflags','+faststart','-y',str(tmp)])
 assert tmp.stat().st_size < 25*1048576
 assert abs(info(tmp)-duration)<=.15
 run(['-v','error','-xerror','-i',str(tmp),'-f','null','NUL'])
 s=f.with_suffix('.srt').read_text(encoding='utf-8-sig').strip()
 pattern=r'(?m)^(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})$'
 pairs=re.findall(pattern,s);assert len(pairs)>25
 s=re.sub(pattern,lambda a:a[0].replace(',','.'),s)
 (dst.with_suffix('.vtt')).write_text('WEBVTT\n\n'+s+'\n',encoding='utf8')
 tmp.replace(dst)
 for f1 in out.glob(f'pass-{i}-*'):
  if f1.is_file(): f1.unlink()
 print('Verified',i,dst.stat().st_size,len(pairs),flush=True)
 return dict(n=i,seconds=duration,bytes=dst.stat().st_size,cues=len(pairs))
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 try: results=list(pool.map(work,episodes))
 except subprocess.CalledProcessError as e: raise RuntimeError(e.stderr.decode(errors='replace')) from e
(out/'Media QA.json').write_text(json.dumps(results,indent=2))

