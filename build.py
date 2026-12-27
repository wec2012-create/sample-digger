"""Turns library.py into data.js: finds each record on Deezer and checks each sample claim against Wikipedia. Run: python build.py"""
import json,os,re,sys,time,threading,unicodedata,urllib.error,urllib.parse,urllib.request
from concurrent.futures import ThreadPoolExecutor
from library import SONGS,CRATE,WIKI
sys.stdout.reconfigure(encoding='utf-8')
lock=threading.Lock();last=[0]
def get(u,gap=0):
    for n in range(4):
        if gap:
            with lock:
                w=last[0]+gap-time.time()
                if w>0:time.sleep(w)
                last[0]=time.time()
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'SampleDiggerBuild/1.0'}),timeout=20))
            if not (isinstance(d,dict) and d.get('error')):return d
        except Exception:pass
        time.sleep(1.5*(n+1))
    return {}
CF='build-cache.json';cache=json.load(open(CF,encoding='utf-8')) if os.path.exists(CF) else {}
def cached(k,f,*a):
    key=k+'|'+'|'.join(a)
    if not cache.get(key):cache[key]=f(*a)
    return cache[key]
def norm(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    s=re.sub(r"\(.*?\)|\[.*?\]| - .*$|\bfeat.*$|^the ",'',s.replace('$','s').replace('&','and'));return re.sub(r'[^a-z0-9]+','',s)
def deezer(t,a):
    best=None
    for q in(f'artist:"{a}" track:"{t}"',f'{t} {a}',f'{t.split("(")[0]} {a.split(",")[0]}'):
        for x in get('https://api.deezer.com/search?limit=12&q='+urllib.parse.quote(q),.12).get('data',[]):
            if not x.get('preview'):continue
            nt,na,xt,xa=norm(t),norm(a),norm(x['title']),norm(x['artist']['name'])
            s=(3 if nt==xt else 1.5 if nt and xt and(nt in xt or xt in nt) else 0)+(3 if na==xa else 2 if na and xa and(na in xa or xa in na) else 0)-(1.5 if re.search(r'karaoke|tribute|remix|live|cover|instrumental|sped|slowed',x['title']+x['album']['title'],re.I) else 0)
            if not best or s>best[0]:best=(s,x)
        if best and best[0]>=6:break
    if not best or best[0]<3.4:return None
    x=best[1];return {'id':x['id'],'cv':x['album'].get('md5_image') or x.get('md5_image'),'dt':x['title'],'da':x['artist']['name']}
flat=lambda z:re.sub(r'[^a-z0-9]+','',unicodedata.normalize('NFKD',z.replace('$','s')).encode('ascii','ignore').decode().lower())
def wget(p):
    """One polite Wikipedia request: at most one a second, and it waits when told to."""
    for n in range(4):
        time.sleep(1)
        try:return json.load(urllib.request.urlopen(urllib.request.Request('https://en.wikipedia.org/w/api.php?format=json&action=query&'+urllib.parse.urlencode(p),headers={'User-Agent':'SampleDiggerBuild/1.0'}),timeout=20))
        except urllib.error.HTTPError as x:time.sleep(min(90,int(x.headers.get('retry-after') or 10)+1))
        except Exception:time.sleep(5)
    return {}
def wiki(t,a,s,sa):
    """Title of a Wikipedia page that names this song, the sampled record and the sampled artist, or ''."""
    plain=lambda z:re.sub(r'\(.*?\)','',z).strip()
    for p in wget(dict(list='search',srlimit=3,srsearch=f'{plain(t)} {a} {plain(s)} {sa} sample')).get('query',{}).get('search',[]):
        x=next(iter(wget(dict(prop='extracts',explaintext=1,pageids=p['pageid'])).get('query',{}).get('pages',{}).values()),{}).get('extract','')
        for l in x.split('\n'):
            f=flat(l)
            if flat(plain(s))[:12] in f and re.search('sampl|interpolat|contains|based (on|around)',l,re.I) and (flat(plain(t))[:9] in f or flat(plain(t))[:9] in flat(p['title'])) and flat(sa.split()[-1]) in flat(x):return p['title']
    return ''
def pairs(s):return [dict(zip('hd',[y.strip() for y in x.split(':',1)])) for x in s.split(';') if x.strip()]
def song(l):
    t,a,y,p,s,sa,sy,el,tags,rec,flip,why=l.split('|')
    return dict(t=t,a=a,y=int(y),p=p,s=dict(t=s,a=sa,y=int(sy),**(cached('dz',deezer,s,sa) or {})),el=el,tags=tags.split(),rec=rec,flip=pairs(flip),why=pairs(why),**(cached('dz',deezer,t,a) or {}))
def rec(l):
    t,a,y,g,tags,grab,flip,known=[x.strip() for x in l.split('|')]
    return dict(t=t,a=a,y=int(y),g=g,tags=tags.split(),grab=grab,flip=flip,known=known,**(cached('dz',deezer,t,a) or {}))
if __name__=='__main__':
    with ThreadPoolExecutor(8) as ex:
        S=ex.map(song,SONGS.strip().split('\n'));C=ex.map(rec,CRATE.strip().split('\n'));S,C=list(S),list(C)
    keep=lambda:json.dump(cache,open(CF,'w',encoding='utf-8'),ensure_ascii=False)
    keep()
    for x in S: # one at a time, saved as it goes, so a stopped build can carry on
        x['wiki']=WIKI.get(x['t']) or ('' if '--skip-wiki' in sys.argv else cached('wiki',wiki,x['t'],x['a'],x['s']['t'],x['s']['a']));keep()
    for x in S:
        n=lambda z:f"{z.get('dt','MISSING')} / {z.get('da','')}"
        if not x['wiki'] or 'id' not in x or 'id' not in x['s'] or norm(x['a'])not in norm(x['da']) or norm(x['s']['a'])not in norm(x['s']['da']) or norm(x['t'])!=norm(x['dt']) or norm(x['s']['t'])!=norm(x['s']['dt']):print('SONG',x['t'],'| wiki',x['wiki'] or 'NOT CONFIRMED','|',n(x),'|',n(x['s']))
    for x in C:
        if 'id' not in x or norm(x['t'])!=norm(x['dt']) or norm(x['a'])not in norm(x['da']):print('CRATE',x['t'],'/',x['a'],'->',x.get('dt','MISSING'),'/',x.get('da',''))
    open('data.js','w',encoding='utf-8',newline='\n').write('// Made by build.py from library.py. Do not edit by hand.\nconst LIB='+json.dumps(S,ensure_ascii=False,separators=(',',':')).replace('},{"t"','},\n{"t"')+';\nconst CRATE='+json.dumps(C,ensure_ascii=False,separators=(',',':')).replace('},{"t"','},\n{"t"')+';\n')
    print(len(S),'songs',len(C),'records')
