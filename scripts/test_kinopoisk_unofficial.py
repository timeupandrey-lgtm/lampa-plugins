"""Compare metadata sources without publishing third-party API records."""
import os,json,urllib.request,urllib.parse,pathlib,time,datetime
key=os.environ["KINOPOISK_API_KEY"]
base="https://kinopoiskapiunofficial.tech"
def get(path,params=None):
    url=base+path+("?" + urllib.parse.urlencode(params) if params else "")
    req=urllib.request.Request(url,headers={"X-API-KEY":key,"Accept":"application/json"})
    with urllib.request.urlopen(req,timeout=25) as r: return json.load(r)
def probe(label,path,params=None):
    try:
        d=get(path,params)
        rows=d.get("items",d.get("films",[]))
        print(label,"total",d.get("total",d.get("totalFilms","unknown")),"sample",len(rows),"KP ratings",sum(bool(x.get("ratingKinopoisk")) for x in rows),"IMDb ratings",sum(bool(x.get("ratingImdb")) for x in rows))
    except Exception as e:
        print(label,"ERROR",type(e).__name__,getattr(e,"code",""))
year=datetime.date.today().year
probe("Current films","/api/v2.2/films",{"yearFrom":year,"yearTo":year,"type":"FILM","page":1})
probe("Archive series","/api/v2.2/films",{"yearFrom":2000,"yearTo":year-1,"type":"TV_SERIES","page":1})
for t in ("TOP_POPULAR_ALL","TOP_250_MOVIES","TOP_250_TV_SHOWS","POPULAR_SERIES","COMING_SOON"):
    probe(t,"/api/v2.2/films/collections",{"type":t,"page":1})
chart=json.loads(pathlib.Path("data/netflix-cards.json").read_text(encoding="utf-8"))
seen=set()
stats={"attempted":0,"matched":0,"ambiguous":0,"kp":0,"imdb":0,"errors":0}
for category,rows in chart["charts"].items():
    for row in rows:
        c=row.get("card") or {}
        imdb=(c.get("external_ids") or {}).get("imdb_id") or c.get("imdb_id")
        if not imdb or imdb in seen: continue
        seen.add(imdb)
        stats["attempted"]+=1
        try:
            d=get("/api/v2.2/films",{"imdbId":imdb,"page":1})
            items=d.get("items",[])
            if len(items)!=1:
                if len(items)>1: stats["ambiguous"]+=1
                print("IMDb lookup",category,row["rank"],"matches",len(items))
                continue
            x=get("/api/v2.2/films/"+str(items[0]["kinopoiskId"]))
            if x.get("imdbId")!=imdb:
                print("IMDb lookup",category,row["rank"],"unverified")
                continue
            stats["matched"]+=1
            stats["kp"]+=bool(x.get("ratingKinopoisk"))
            stats["imdb"]+=bool(x.get("ratingImdb"))
        except Exception as e:
            stats["errors"]+=1
            print("IMDb lookup",category,row["rank"],"ERROR",type(e).__name__,getattr(e,"code",""))
        time.sleep(.25)
print("Netflix coverage",json.dumps(stats))
if not stats["matched"]: raise SystemExit("No verified IMDb matches; inspect diagnostics")
