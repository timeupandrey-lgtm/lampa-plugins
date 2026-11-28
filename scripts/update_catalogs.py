import csv, io, json, os, pathlib, datetime, urllib.request, urllib.parse, time
ROOT=pathlib.Path("data")
ROOT.mkdir(exist_ok=True)
def save(name,data):
    p=ROOT/name
    p.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
def fetch(url,headers=None):
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers=headers or {"User-Agent":"Mozilla/5.0","Accept-Encoding":"identity"})
            with urllib.request.urlopen(req,timeout=90) as r:
                return r.read()
        except Exception:
            if attempt==2: raise
            time.sleep(3*(attempt+1))
def netflix():
    raw=fetch("https://www.netflix.com/tudum/top10/data/all-weeks-global.tsv").decode("utf-8-sig")
    if not raw.strip(): raise RuntimeError("Empty chart")
    rows=list(csv.DictReader(io.StringIO(raw),delimiter="\t"))
    week=max(r["week"] for r in rows)
    charts={}
    for r in rows:
        if r["week"]!=week: continue
        category=r["category"]
        charts.setdefault(category,[]).append({"rank":int(r["weekly_rank"]),"title":r["show_title"],"season":r.get("season_title","")})
    for c in charts: charts[c].sort(key=lambda x:x["rank"])
    save("netflix.json",{"week":week,"charts":charts})
def russian():
    key=os.environ.get("POISKKINO_API_KEY")
    if not key: raise RuntimeError("Missing secret")
    # Demo validation only; no public redistribution of API results until terms confirmed.
    q=urllib.parse.urlencode({"limit":1,"year":datetime.date.today().year})
    data=json.loads(fetch("https://api.poiskkino.dev/v1.5/movie?"+q,{"X-API-KEY":key,"Accept":"application/json"}))
    if not isinstance(data.get("docs"),list): raise RuntimeError("Unexpected API schema")
    print("PoiskKino demo request successful; documents:",len(data["docs"]))
errors=[]
for fn in (netflix,russian):
    try: fn()
    except Exception as e:
        print(fn.__name__,type(e).__name__,getattr(e,"code",""))
        errors.append(fn.__name__)
if errors: raise SystemExit("Failed: "+", ".join(errors))
