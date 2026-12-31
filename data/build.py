#!/usr/bin/env python3
"""Build docs/data.js from transfermarkt-datasets and Wikidata.

Usage: python3 data/build.py [--refresh]
"""
import collections, csv, datetime, gzip, io, json, pathlib, sys, time, unicodedata
import urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "docs" / "data.js"
DATASET = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/"
AGENT = "superliga-grid-build"
FIRST_YEAR = 2000

# transfermarkt id, name, colour, weight in grid draws (3 = big club)
CLUBS = [
    (190, "F.C. København", "#0b3d91", 3), (206, "Brøndby IF", "#e8b800", 3),
    (865, "FC Midtjylland", "#111111", 3), (678, "AGF", "#1f4e9c", 3),
    (2778, "FC Nordsjælland", "#c8102e", 3), (173, "OB", "#1457a8", 3),
    (1053, "AaB", "#b31b1b", 3), (5724, "Randers FC", "#2a6fbb", 2),
    (1177, "Silkeborg IF", "#c4122f", 2), (1063, "Viborg FF", "#00804a", 2),
    (443, "Vejle BK", "#d0202e", 2), (369, "Lyngby BK", "#1b4f9b", 2),
    (5817, "Sønderjyske", "#6cabdd", 2), (3426, "Esbjerg fB", "#1d3f8f", 2),
    (2414, "AC Horsens", "#d6a800", 2), (5818, "Hobro IK", "#e0a100", 1),
    (19657, "Vendsyssel FF", "#f26a21", 1), (1894, "Hvidovre IF", "#c8102e", 1),
    (22110, "FC Helsingør", "#1a3a6b", 1), (20100, "FC Vestsjælland", "#7a0c2e", 1),
    (5776, "FC Fredericia", "#c1121f", 1), (362, "AB", "#1b7a3d", 1),
    (444, "BK Frem", "#a4161a", 1), (445, "Herfølge BK", "#f2b705", 1),
    (23297, "HB Køge", "#14213d", 1),
    (-1, "Køge BK", "#1d5fa8", 1),  # no transfermarkt id here, Wikidata only
]

# This season's Superliga (2026/27), by transfermarkt id. Update each summer.
CURRENT = {190, 206, 865, 678, 2778, 173, 5724, 1177, 1063, 369, 5817, 2414}

# Extra Wikidata items for the same club (parent sports club, former name, duplicate entry).
ALIASES = {
    "Q267574": 1053, "Q12311107": 2778, "Q141273417": 443, "Q141306519": 3426,
    "Q750200": 5817, "Q139555751": 369, "Q17482142": 362, "Q841152": 5818, "Q742329": 20100,
    "Q1048007": -1,  # Køge BK
    "Q12314952": 5817,  # Haderslev FK, predecessor of Sønderjyske
}

# Danish name -> spellings used by the two sources
NATIONS = {
    "Danmark": ["Denmark", "Danmark", "Kongeriget Danmark"],
    "Sverige": ["Sweden", "Sverige"], "Norge": ["Norway", "Norge"],
    "Island": ["Iceland", "Island"], "Færøerne": ["Faroe Islands", "Færøerne"],
    "Finland": ["Finland"], "Holland": ["Netherlands", "Nederlandene", "Kongeriget Nederlandene", "Holland"],
    "Kroatien": ["Croatia", "Kroatien"], "Senegal": ["Senegal"],
    "Bosnien": ["Bosnia-Herzegovina", "Bosnien-Hercegovina"],
    "Tyskland": ["Germany", "Tyskland"], "Polen": ["Poland", "Polen"],
    "Nigeria": ["Nigeria"], "Ghana": ["Ghana"], "USA": ["United States", "USA"],
    "Australien": ["Australia", "Australien"], "Brasilien": ["Brazil", "Brasilien"],
}
NATION_OF = {alias: da for da, aliases in NATIONS.items() for alias in aliases}


def fetch(url, name, refresh):
    path = RAW / name
    if refresh or not path.exists():
        req = urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept": "text/csv"})
        for attempt in range(4):
            if "wikidata" in url:  # stay under the public query service's rate limit
                time.sleep(65)
            try:
                with urllib.request.urlopen(req, timeout=300) as r:
                    body = r.read()
                break
            except OSError:
                if attempt == 3:
                    raise
                time.sleep(10 * (attempt + 1))
        path.write_bytes(body)
    return path.read_bytes()


def dataset(table, refresh):
    body = fetch(DATASET + table + ".csv.gz", table + ".csv.gz", refresh)
    return csv.DictReader(io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(body)), "utf-8"))


def sparql(query, name, refresh):
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": query})
    return list(csv.DictReader(io.StringIO(fetch(url, name, refresh).decode("utf-8"))))


def season(date):
    return int(date[:4]) - (0 if date[5:7] >= "07" else 1)


def year(value):
    return int(value[:4]) if value and value[:4].isdigit() else None


def norm(name):
    name = name.lower().replace("ø", "o").replace("æ", "ae").replace("å", "a")
    decomposed = unicodedata.normalize("NFKD", name)
    return "".join(c for c in decomposed if c.isalnum())


def logo(tm):
    """Badge path for a club, if data/logos.py has downloaded one."""
    found = sorted((ROOT / "docs" / "logos").glob("%d.*" % tm))
    return {"logo": "logos/" + found[0].name} if found else {}


def wikidata_clubs(refresh):
    """Wikidata item -> transfermarkt id. Hobro's id is wrong there, so match by name."""
    ids = " ".join('"%d"' % c[0] for c in CLUBS if c[0] != 5818)
    rows = sparql(
        "SELECT ?club ?tm WHERE { { VALUES ?tm {%s} ?club wdt:P7223 ?tm . ?club wdt:P17 wd:Q35 } "
        'UNION { ?club rdfs:label "Hobro IK"@da . BIND("5818" AS ?tm) } }' % ids,
        "wd_clubs.csv", refresh)
    return {**{r["club"].rsplit("/", 1)[1]: int(r["tm"]) for r in rows}, **ALIASES}


def main():
    refresh = "--refresh" in sys.argv
    RAW.mkdir(parents=True, exist_ok=True)
    club_index = {c[0]: i for i, c in enumerate(CLUBS)}
    players = {}  # key -> dict

    def player(key):
        return players.setdefault(key, {"name": "", "born": None, "clubs": set(), "nats": set()})

    # 1. Appearances: the reliable source from 2012.
    covered = set()  # (club, season) with appearance data
    data_end = ""
    for a in dataset("appearances", refresh):
        club = int(a["player_club_id"] or 0)
        if club not in club_index:
            continue
        if a["competition_id"] == "DK1":
            covered.add((club, season(a["date"])))
            data_end = max(data_end, a["date"])
        player(a["player_id"])["clubs"].add(club_index[club])

    # 2. Transfers count only where there is no appearance data for that club season.
    for t in dataset("transfers", refresh):
        date = t["transfer_date"][:10]
        if not date or date > datetime.date.today().isoformat():
            continue
        joined, left = int(t["to_club_id"] or 0), int(t["from_club_id"] or 0)
        for club, spell_season in ((joined, season(date)), (left, season(date) - 1)):
            if club not in club_index or spell_season < FIRST_YEAR - 1:
                continue
            if (club, spell_season) in covered and date <= data_end:
                continue
            p = player(t["player_id"])
            p["clubs"].add(club_index[club])
            p["name"] = p["name"] or t["player_name"]

    for row in dataset("players", refresh):
        if row["player_id"] in players:
            p = players[row["player_id"]]
            p["name"] = row["name"]
            p["born"] = year(row["date_of_birth"])
            if row["country_of_citizenship"] in NATION_OF:
                p["nats"].add(NATION_OF[row["country_of_citizenship"]])

    # 3. Wikidata: older spells, and players the dataset lacks.
    by_name = {(norm(p["name"]), p["born"]): k for k, p in players.items() if p["name"]}
    wd_counts = collections.Counter()
    wd_rows = []
    modern = set()  # Wikidata players with any spell from FIRST_YEAR on
    clubs = wikidata_clubs(refresh)
    items = sorted(clubs)
    for n in range(0, len(items), 10):
        values = " ".join("wd:" + q for q in items[n:n + 10])
        rows = sparql("""
SELECT ?club ?p ?pLabel ?born ?tm ?start ?end ?apps ?natLabel WHERE {
  VALUES ?club {%s}
  ?p p:P54 ?s . ?s ps:P54 ?club .
  OPTIONAL { ?s pq:P580 ?start } OPTIONAL { ?s pq:P582 ?end } OPTIONAL { ?s pq:P1350 ?apps }
  OPTIONAL { ?p wdt:P569 ?born } OPTIONAL { ?p wdt:P2446 ?tm }
  OPTIONAL { ?p wdt:P1532 ?sport } OPTIONAL { ?p wdt:P27 ?citizen }
  BIND(COALESCE(?sport, ?citizen) AS ?nat)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "da,mul,en". }
}""" % values, "wd_players_%d.csv" % n, refresh)
        for r in rows:
            born, start, end = year(r["born"]), year(r["start"]), year(r["end"])
            if r["apps"] == "0":
                continue
            wd_rows.append(r)
            if end is not None:
                recent = end >= FIRST_YEAR
            elif start is not None:
                recent = start >= FIRST_YEAR
            else:
                recent = born is not None and born >= 1975
            if recent:
                modern.add(r["p"])

    # The era rule applies to the player, so all their clubs count.
    for r in wd_rows:
        tm_club = clubs[r["club"].rsplit("/", 1)[1]]
        born, name = year(r["born"]), r["pLabel"]
        known = r["tm"] in players or (norm(name), born) in by_name
        if not (known or r["p"] in modern) or (name[:1] == "Q" and name[1:].isdigit()):
            continue
        key = r["tm"] if r["tm"] in players else by_name.get((norm(name), born))
        key = key or r["tm"] or r["p"]
        p = player(key)
        p["name"] = p["name"] or name
        p["born"] = p["born"] or born
        by_name.setdefault((norm(p["name"]), p["born"]), key)
        p["clubs"].add(club_index[tm_club])
        if r["natLabel"] in NATION_OF:
            p["nats"].add(NATION_OF[r["natLabel"]])
        wd_counts[tm_club] += 1

    rows = sorted(
        ([p["name"], p["born"], sorted(p["clubs"]), sorted(p["nats"])]
         for p in players.values() if p["name"] and p["clubs"]),
        key=lambda r: (norm(r[0]), r[1] or 0))
    data = {
        "built": datetime.date.today().isoformat(),
        "dataEnd": data_end,
        "clubs": [{"name": n, "color": c, "weight": w, "current": tm in CURRENT, **logo(tm)} for tm, n, c, w in CLUBS],
        "players": rows,
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("window.DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
                   encoding="utf-8")

    print("players:", len(rows), "| appearances up to", data_end)
    for i, (tm, name, _, _) in enumerate(CLUBS):
        print("  %-18s %4d players (%d Wikidata rows)" % (name, sum(i in r[2] for r in rows), wd_counts[tm]))


if __name__ == "__main__":
    main()
