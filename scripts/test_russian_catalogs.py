"""Private diagnostic: check provider coverage without publishing API records."""
import os,json,urllib.request,urllib.parse,datetime
from collections import Counter
key=os.environ["POISKKINO_API_KEY"]
year=datetime.date.today().year
providers={
 "Kinopoisk":["Кинопоиск","kinopoisk","Кинопоиск HD"],
 "Ivi":["ivi","Иви"],"Okko":["okko","Okko"],
 "START":["START","start"],"PREMIER":["PREMIER","Premier"],
 "KION":["KION","kion"],"Wink":["Wink","wink"],
 "Smotrim":["Смотрим","smotrim"]
}
def get(params):
    q=urllib.parse.urlencode(params,doseq=True)
    req=urllib.request.Request("https://api.poiskkino.dev/v1.5/movie?"+q,headers={"X-API-KEY":key,"Accept":"application/json"})
    with urllib.request.urlopen(req,timeout=45) as r: return json.load(r)
for label,names in providers.items():
    for period in (str(year),"2000-"+str(year-1)):
        try:
            data=get({"limit":20,"year":period,"watchability.items.name":names,"selectFields":["id","type","year","externalId","rating","watchability"]})
            docs=data.get("docs",[])
            matches=Counter(str(x.get("type")) for x in docs)
            print(label,period,"sample",len(docs),"types",dict(matches),"tmdb",sum(bool((x.get("externalId") or {}).get("tmdb")) for x in docs),"kp_rating",sum(bool((x.get("rating") or {}).get("kp")) for x in docs),"imdb_rating",sum(bool((x.get("rating") or {}).get("imdb")) for x in docs),"more",bool(data.get("hasNext")))
        except Exception as e:
            print(label,period,"ERROR",type(e).__name__,getattr(e,"code",""))
