#!/usr/bin/env python3
"""Download club badges from Wikipedia into docs/logos/<transfermarkt id>.png|jpg.

Badges are the clubs' trademarks. Usage: python3 data/logos.py
"""
import json, pathlib, time, urllib.parse, urllib.request
from build import ALIASES, CLUBS, RAW, ROOT, wikidata_clubs

OUT = ROOT / "docs" / "logos"
AGENT = "superliga-grid-build/1.0"
# The main Wikidata item where a club has several.
MAIN = {5818: "Q841152", 20100: "Q742329", -1: "Q1048007"}


def get(url):
    for attempt in range(5):
        time.sleep(2 + attempt * 20)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=60) as r:
                return r.read()
        except OSError as error:
            last = error
    raise last


def api(host, **params):
    params.update(action=params.pop("action", "query"), format="json")
    return json.loads(get("https://%s/w/api.php?%s" % (host, urllib.parse.urlencode(params))))


def main():
    OUT.mkdir(exist_ok=True)
    items = {}
    for qid, tm in wikidata_clubs(False).items():
        if qid not in ALIASES:
            items[tm] = qid
    items.update(MAIN)
    entities = api("www.wikidata.org", action="wbgetentities", props="sitelinks",
                   ids="|".join(items.values()))["entities"]
    for tm, name, _, _ in CLUBS:
        if any(OUT.glob("%d.*" % tm)):
            continue
        links = entities.get(items.get(tm), {}).get("sitelinks", {})
        for wiki in ("en", "da"):
            if wiki + "wiki" not in links:
                continue
            pages = api(wiki + ".wikipedia.org", prop="pageimages", piprop="thumbnail|name",
                        pithumbsize=250, pilicense="any", titles=links[wiki + "wiki"]["title"])
            page = next(iter(pages["query"]["pages"].values()))
            if "thumbnail" in page:
                url = page["thumbnail"]["source"]
                ext = "jpg" if url.lower().split("?")[0].endswith((".jpg", ".jpeg")) else "png"
                (OUT / ("%d.%s" % (tm, ext))).write_bytes(get(url))
                print("ok     ", name, "<-", page.get("pageimage"))
                break
        else:
            print("MISSING", name)


if __name__ == "__main__":
    main()
