"""Rent market snapshot per area from the ZAP glue API (apartments ≥ 40 m², no price cap)."""
import json, statistics, sys
sys.path.insert(0, ".")
from apartments.http import Client
G = "https://glue-api.zapimoveis.com.br/v2/listings"
AREAS = [  # label, city, zone, neighborhood
    ("Glória", "Rio de Janeiro", "Zona Sul", "Glória"),
    ("Flamengo", "Rio de Janeiro", "Zona Sul", "Flamengo"),
    ("Copacabana", "Rio de Janeiro", "Zona Sul", "Copacabana"),
    ("Tijuca", "Rio de Janeiro", "Zona Norte", "Tijuca"),
    ("Nova Friburgo – Centro", "Nova Friburgo", "", "Centro"),
]
http = Client(0.7)
out = {}
for label, city, zone, nb in AREAS:
    rows = []
    for page in range(20):
        p = {"business": "RENTAL", "listingType": "USED", "categoryPage": "RESULT",
             "unitTypes": "APARTMENT", "unitTypesV3": "APARTMENT", "usageTypes": "RESIDENTIAL",
             "unitSubTypes": "UnitSubType_NONE,DUPLEX,LOFT,STUDIO,TRIPLEX",
             "addressCity": city, "addressState": "Rio de Janeiro", "addressNeighborhood": nb,
             "usableAreasMin": 40, "usableAreasMax": 90, "size": 24, "from": page * 24,
             "includeFields": "search(result(listings(listing(id,usableAreas,bedrooms,address(city,neighborhood),pricingInfos))),totalCount)"}
        if zone: p["addressZone"] = zone
        r = http.get(G, params=p, headers={"x-domain": ".zapimoveis.com.br"})
        s = r.json()["search"]; items = s["result"]["listings"]
        for it in items:
            l = it["listing"]; a = l["address"]
            if a.get("city") != city or a.get("neighborhood") != nb: continue
            pr = next((x for x in l.get("pricingInfos") or [] if x.get("businessType") == "RENTAL"), None)
            if not pr or not pr.get("price"): continue
            rent = int(float(pr["price"])); condo = int(float(pr.get("monthlyCondoFee") or 0))
            area = int((l.get("usableAreas") or [0])[0])
            if rent < 500 or area < 40: continue
            rows.append((rent, condo, area, int((l.get("bedrooms") or [0])[0])))
        if not items or (page + 1) * 24 >= s["totalCount"]: break
    def med(xs): return round(statistics.median(xs)) if xs else None
    one = [r for r in rows if r[3] == 1]; two = [r for r in rows if r[3] == 2]
    out[label] = {
        "n": len(rows), "total_listed": s["totalCount"],
        "median_rent": med([r[0] for r in rows]), "median_condo": med([r[1] for r in rows]),
        "median_rent_plus_condo": med([r[0] + r[1] for r in rows]),
        "median_rent_per_m2": round(statistics.median([r[0] / r[2] for r in rows]), 1) if rows else None,
        "median_area": med([r[2] for r in rows]),
        "1q_rent_plus_condo": med([r[0] + r[1] for r in one]), "1q_n": len(one),
        "2q_rent_plus_condo": med([r[0] + r[1] for r in two]), "2q_n": len(two),
        "share_le_4000": round(100 * sum(r[0] + r[1] <= 4000 for r in rows) / len(rows)) if rows else None,
    }
    print(label, out[label], flush=True)
json.dump(out, open("reports/market_snapshot.json", "w"), ensure_ascii=False, indent=1)
