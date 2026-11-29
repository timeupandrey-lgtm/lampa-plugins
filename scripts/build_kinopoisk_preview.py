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
def pk(path,**params): return fetch("https://api.poiskkino.dev/v1.5/",path,params,{"X-API-KEY":os.environ["POISKKINO_API_KEY"]})
def names(x,fields): return {norm(x.get(f)) for f in fields if x.get(f)}
def kind_of(x):
    if x.get("type")=="FILM": return "movie"
    if x.get("type") in ("TV_SERIES","MINI_SERIES","TV_SHOW"): return "tv"
    return None
def tm_kind(c): return c.get("media_type") or ("tv" if c.get("first_air_date") else "movie")
def compatible(x,c,kind):
    if kind_of(x)!=kind: return False
    y=str(c.get("release_date") or c.get("first_air_date") or "")[:4]
    return y==str(x.get("year")) and bool(names(x,("nameRu","nameEn","nameOriginal")) & names(c,("title","original_title","name","original_name")))
@lru_cache(maxsize=300)
def bridge(kid):
    try:
        x=pk("movie/"+str(kid))
        return x.get("externalId") or {} if x.get("id")==kid else {}
    except RuntimeError: return {}
def collection_match(x):
    imdb=x.get("imdbId")
    kind=kind_of(x)
    if imdb:
        result=tm("find/"+imdb,external_source="imdb_id",language="ru-RU")
        candidates=[(k,c) for k in ("movie","tv") for c in result.get(k+"_results",[])]
        if len(candidates)==1: return (*candidates[0],"imdb")
    if not kind: return None
    b=bridge(x["kinopoiskId"])
    if b.get("tmdb"):
        c=tm(kind+"/"+str(b["tmdb"]),language="ru-RU",append_to_response="external_ids")
        ci=(c.get("external_ids") or {}).get("imdb_id")
        if compatible(x,c,kind) and not (imdb and ci and imdb!=ci): return kind,c,"poiskkino"
    candidates={}
    if not x.get("year"): return None
    for q in dict.fromkeys(x.get(f) for f in ("nameOriginal","nameRu","nameEn") if x.get(f)):
        d=tm("search/"+kind,query=q,language="ru-RU",include_adult="false",**{("year" if kind=="movie" else "first_air_date_year"):x["year"]})
        for c in d.get("results",[]):
            if compatible(x,c,kind): candidates[c["id"]]=c
    if len(candidates)==1:
        c=next(iter(candidates.values()))
        # Retain as a review candidate, never treat title/year alone as verified.
        return kind,c,"title_candidate"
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
            hit=collection_match(x)
            if not hit: continue
            kind,c,method=hit
            c["match_method"]=method
            c.update(source="tmdb",media_type=kind,world_streaming_rank=rank,world_streaming_ratings=ratings(x) if method!="title_candidate" else {})
            cards.append(c)
        out["collections"][name]={"results":cards,"sample_size":len(rows)}
        print(name,"matched",len(cards),"/",len(rows),"verified",sum(c["match_method"]!="title_candidate" for c in cards),"title candidates",sum(c["match_method"]=="title_candidate" for c in cards))
    (root/"kinopoisk-preview.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
if __name__=="__main__": build()
