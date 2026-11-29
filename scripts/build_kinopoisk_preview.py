"""Prepare candidate KP collections and Netflix ratings for review, not public deployment."""
import json,os,pathlib,datetime,urllib.request,urllib.parse,unicodedata,time
from functools import lru_cache
root=pathlib.Path("data")
def fetch(base,path,params,headers):
    url=base+path+"?"+urllib.parse.urlencode(params)
    for attempt in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=20) as r: return json.load(r)
        except Exception:
            if attempt: raise RuntimeError("Metadata request failed")
            time.sleep(1)
def kp(path,**params): return fetch("https://kinopoiskapiunofficial.tech",path,params,{"X-API-KEY":os.environ["KINOPOISK_API_KEY"]})
def tm(path,**params): return fetch("https://api.themoviedb.org/3/",path,{**params,"api_key":os.environ["TMDB_API_KEY"]},{})
def norm(s): return "".join(c for c in unicodedata.normalize("NFKC",s or "").casefold() if c.isalnum())
def ratings(x): return {k:v for k,v in {"kp":x.get("ratingKinopoisk"),"imdb":x.get("ratingImdb")}.items() if isinstance(v,(float,int)) and 0<v<=10}
@lru_cache(maxsize=300)
def detail(i): return kp("/api/v2.2/films/"+str(i))
def match(card):
    imdb=(card.get("external_ids") or {}).get("imdb_id") or card.get("imdb_id")
    if imdb:
        rows=kp("/api/v2.2/films",imdbId=imdb,page=1).get("items",[])
        if len(rows)==1:
            x=detail(rows[0]["kinopoiskId"])
            if x.get("imdbId")==imdb: return x
    # Name/year alone is a candidate, not a verified cross-ID match.
    return None
def build():
    chart=json.loads((root/"netflix-cards.json").read_text())
    out={"week":chart["week"],"ratings":{},"collections":{}}
    seen=set()
    for rows in chart["charts"].values():
        for row in rows:
            c=row.get("card") or {}
            if not c.get("id"): continue
            k=c["media_type"]+":"+str(c["id"])
            if k in seen: continue
            seen.add(k)
            x=match(c)
            if x and ratings(x): out["ratings"][k]=ratings(x)
    print("Netflix verified ratings",len(out["ratings"]),"/",len(seen))
    for name,params in [("popular",{"type":"TOP_POPULAR_ALL"}),("movies250",{"type":"TOP_250_MOVIES"}),("tv250",{"type":"TOP_250_TV_SHOWS"}),("russian_new",{"countries":34,"yearFrom":datetime.date.today().year,"yearTo":datetime.date.today().year,"type":"ALL"})]:
        endpoint="/api/v2.2/films" if name=="russian_new" else "/api/v2.2/films/collections"
        rows=kp(endpoint,page=1,**params).get("items",[])
        cards=[]
        for rank,x in enumerate(rows,1):
            if not x.get("kinopoiskId"): continue
            x=detail(x["kinopoiskId"])
            imdb=x.get("imdbId")
            if not imdb: continue
            result=tm("find/"+imdb,external_source="imdb_id",language="ru-RU")
            candidates=[(kind,c) for kind in ("movie","tv") for c in result.get(kind+"_results",[])]
            if len(candidates)!=1: continue
            kind,c=candidates[0]
            c.update(source="tmdb",media_type=kind,world_streaming_rank=rank,world_streaming_ratings=ratings(x))
            cards.append(c)
        out["collections"][name]={"results":cards,"sample_size":len(rows)}
        print(name,"matched",len(cards),"/",len(rows))
    (root/"kinopoisk-preview.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
if __name__=="__main__": build()
