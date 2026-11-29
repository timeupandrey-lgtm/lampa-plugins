"""Build a staged Netflix chart cache using an owner-supplied TMDB key."""
import json, os, pathlib, urllib.parse, urllib.request, unicodedata, time
from concurrent.futures import ThreadPoolExecutor
root=pathlib.Path("data")
key=os.environ.get("TMDB_API_KEY","")
if not key:
    raise SystemExit("TMDB_API_KEY is not configured")
def api(path, **params):
    params["api_key"]=key
    url="https://api.themoviedb.org/3/"+path+"?"+urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=15) as r:
                return json.load(r)
        except Exception:
            if attempt==2: raise RuntimeError("TMDB request failed")
            time.sleep(2**attempt)
def norm(s):
    return "".join(c for c in unicodedata.normalize("NFKD",s or "").casefold() if c.isalnum())
def resolve(category,row,week):
    kind="tv" if category.startswith("TV") else "movie"
    title=row["title"]
    ids=set()
    matches={}
    aliases=[title]
    if title=="Dr. Seuss' The Grinch": aliases.append("The Grinch")
    for query in aliases:
        for lang in ("en-US","ru-RU"):
            data=api("search/"+kind,query=query,language=lang,include_adult="false")
            for m in data.get("results",[]):
                if any(norm(m.get(f))==norm(query) for f in ("title","name","original_title","original_name")):
                    matches[m["id"]]=m
    if week=="2026-11-22" and kind=="movie" and title in ("Dr. Seuss' The Grinch","Obsession"):
        imdb={"Dr. Seuss' The Grinch":"tt2709692","Obsession":"tt37287335"}[title]
        found=api("find/"+imdb,external_source="imdb_id").get("movie_results",[])
        if len(found)==1: matches={found[0]["id"]:found[0]}
    if len(matches)>1:
        for ident in matches:
            regions=api(f"{kind}/{ident}/watch/providers").get("results",{})
            if any(any(p.get("provider_id")==8 for p in v.get("flatrate",[])) for v in regions.values()):
                ids.add(ident)
        if len(ids)==1: matches={i:matches[i] for i in ids}
    if len(matches)!=1: return {**row,"status":"unresolved"}
    ident=next(iter(matches))
    card=api(f"{kind}/{ident}",language="ru-RU",append_to_response="external_ids")
    card={k:v for k,v in card.items() if k in ("id","title","name","original_title","original_name","poster_path","backdrop_path","release_date","first_air_date","overview","vote_average","vote_count","genre_ids","original_language","adult","external_ids","imdb_id")}
    card.update(source="tmdb",media_type=kind,world_streaming_rank=row["rank"],world_streaming_season=row.get("season",""))
    return {**row,"status":"resolved","card":card}
def main():
    chart=json.loads((root/"netflix.json").read_text(encoding="utf-8"))
    out={"week":chart["week"],"charts":{}}
    for category,rows in chart["charts"].items():
        if sorted(r["rank"] for r in rows)!=list(range(1,11)): raise RuntimeError("Invalid source ranks")
        with ThreadPoolExecutor(max_workers=3) as pool:
            results=list(pool.map(lambda r:resolve(category,r,chart["week"]),rows))
        out["charts"][category]=results
        print(category, sum(r["status"]=="resolved" for r in results),"/",len(results))
        for row in results:
            if row["status"]!="resolved": print("Unresolved:", category, row["rank"], row["title"])
    if len(out["charts"])!=4: raise RuntimeError("Expected four charts")
    (root/"netflix-cards.staging.json").write_text(json.dumps(out,ensure_ascii=False),encoding="utf-8")
if __name__=="__main__": main()
