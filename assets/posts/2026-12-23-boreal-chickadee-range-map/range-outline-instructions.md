# Draw a species range outline from iNaturalist sightings and a habitat map

Instructions for an AI assistant that can run Python. They describe how we drew the outline in "Drawing a range map for the Boreal Chickadee" (December 2026), so that you can repeat it with the person you are working with, for a land species anywhere in the world.

The result is a smooth, closed curve of about 100 to 200 points. It is a guide to where to expect a species. **It is not scientifically validated.** Say so wherever you show it.

## How to work with the person

You do the computing. The person decides where the line should go, because they know the species and the land. Work in this order, and show a picture after every step:

1. Draw a first curve from the sightings alone.
2. Lay a habitat map under it, and show where the two disagree.
3. Correct the curve one stretch at a time. Ask the person to choose the stretches.
4. After each correction, report what changed and which sightings ended up outside.

Before you start, ask which species and which region they want, and which habitats the species uses. Ask whether it migrates too, because each season then needs its own outline. Look up the habitats in a trusted source and cite it. Don't rely on memory.

## Rules to follow

- **Be gentle with iNaturalist.** Stay under 60 requests a minute and 10,000 a day. Download once and save the file.
- **Use only research grade sightings.** iNaturalist [gives this grade](https://www.inaturalist.org/posts/62770-what-is-a-verifiable-observation-and-how-does-it-reach-research-grade) to a sighting of a wild organism that has a date, a place, and a photo or sound, once at least two people have identified it and more than two thirds of them agree on the species. Anything less may be misidentified, or may be a captive animal or a garden plant. One wrong identification far from home can pull the whole curve toward it. The download code asks for them with `quality_grade=research`, so leave that in. The grade isn't proof, so still look closely at any sighting that seems out of place.
- **Respect licenses.** Draw only from sightings licensed CC0, CC BY or CC BY-NC, unless the person's use allows others. Credit the iNaturalist community and the habitat map.
- **Respect hidden locations.** Skip sightings marked as obscured, and never try to work out where they were.
- **Don't trace published range maps.** When we read them in December 2026, the IUCN Red List and eBird terms both required written permission to redraw or store their ranges in an app. Check the current terms.
- **Separate facts from guesses.** "No sightings here" is a fact. "Nobody looked here" is a guess until you check it.

## Setup

```
pip install numpy scipy shapely pyproj pyshp
```

Put the code blocks below into one file, in order.

**The Boreal Chickadee is only an example.** It runs through the code to show what filled-in settings look like, and so that you can check your copy against our results. Its numbers, region names and coordinates mean nothing for another species. Start a new folder for yours, because the code reuses the files it downloads, and work these out again:

| Setting | Where | What it is |
| --- | --- | --- |
| `TAXON_ID`, `REGION`, `MONTHS` | Setup | The species, the part of the world, and the season |
| `SCALE` | Setup | How large the range is, which shrinks or stretches every distance |
| `WIDER_GROUP`, `BUSY` | Setup and Step 3 | How to tell a stray from a rarely visited place |
| `MIXED`, `MOUNTAIN`, `core`, `habitat` | Step 4 | The regions where the species lives |
| `north_edge` | Step 7 | One correction, on the example's northern edge |

```python
import json, math, os, time, urllib.request
import numpy as np, shapefile, shapely
from pyproj import Transformer
from scipy.interpolate import splprep, splev
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.affinity import translate
from shapely.ops import linemerge, substring, unary_union

# Example settings for the Boreal Chickadee. Change all of them for your species.
TAXON_ID = 144821                  # from the species page address on iNaturalist
REGION = (-170, 38, -50, 75)       # west, south, east, north, in degrees, well beyond the range
MONTHS = range(1, 13)              # all year; for a species that migrates, one season at a time
SCALE = 1                          # 1 for a range about 5,000 km wide, 0.1 for one about 500 km wide
WIDER_GROUP = 3                    # what the same people also report: 3 is birds, 40151 mammals, 47126 plants
BUSY = 20000                       # see Step 3

west, south, east, north = REGION
middle = (west + east) / 2
# Equal-area projection in kilometers, centered on your region
PROJECTION = f"+proj=laea +lat_0={(south + north) / 2} +lon_0={middle} +units=km"

to_km = Transformer.from_crs(4326, PROJECTION, always_xy=True)
to_degrees = Transformer.from_crs(PROJECTION, 4326, always_xy=True)

def wrap(lon):
    """Keep longitudes in one piece when the region crosses the 180 degree line."""
    return (lon - middle + 180) % 360 - 180 + middle

def ask(query):
    """One request to iNaturalist, at a gentle pace."""
    request = urllib.request.Request("https://api.inaturalist.org/v1/observations?quality_grade=research&" + query,
                                     headers={"User-Agent": "range-outline/1.0"})
    answer = json.load(urllib.request.urlopen(request, timeout=60))
    time.sleep(1.1)
    return answer

def project(geometry):
    """Longitude and latitude to kilometers."""
    return shapely.transform(geometry, lambda p: np.c_[to_km.transform(p[:, 0], p[:, 1])])

def largest(geometry):
    return max(getattr(geometry, "geoms", [geometry]), key=lambda part: part.area)
```

If the region crosses the 180° line, as Fiji does, let `east` run past 180: `(176, -20, 182, -15)`.

Always measure and smooth in kilometers. In degrees, distances from east to west shrink as you move away from the equator, and the curve comes out lopsided.

## Step 1: Download the sightings

```python
def download(path="sightings.json"):
    if os.path.exists(path):
        return json.load(open(path))
    rows, last = [], 0
    while True:
        results = ask(f"taxon_id={TAXON_ID}&per_page=200&order_by=id&order=asc&id_above={last}")["results"]
        if not results:
            break
        for r in results:
            place = (r.get("geojson") or {}).get("coordinates")
            if place:
                rows.append({"lon": wrap(place[0]), "lat": place[1], "error_m": r.get("public_positional_accuracy") or 0,
                             "hidden": bool(r.get("obscured")), "date": r["observed_on"],
                             "person": r["user"]["id"], "license": r.get("license_code")})
        last = results[-1]["id"]
    json.dump(rows, open(path, "w"))
    return rows

usable = [r for r in download() if not r["hidden"] and r["error_m"] <= max(1000, 10000 * SCALE)
          and west < r["lon"] < east and south < r["lat"] < north and int(r["date"][5:7]) in MONTHS]
drawn_from = [r for r in usable if r["license"] in ("cc0", "cc-by", "cc-by-nc")]
test_set = [r for r in usable if r["license"] not in ("cc0", "cc-by", "cc-by-nc")]

def points(rows):
    return np.c_[to_km.transform([r["lon"] for r in rows], [r["lat"] for r in rows])]
```

The sightings with other licenses never touch the drawing, so they make a free test set. For the test, you only count how many fall inside.

## Step 2: Draw a curve around everything

Put a wide circle around each sighting, merge the circles so that they bridge the gaps, shrink the shape back, then smooth its edge.

```python
def first_curve(xy, reach=500 * SCALE, margin=60 * SCALE, spacing=150 * SCALE, wiggle=15 * SCALE):
    cell = 5 * SCALE
    spots = np.unique(np.round(xy / cell) * cell, axis=0)
    blob = largest(unary_union([Point(p).buffer(reach) for p in spots]).buffer(margin - reach))
    count = int(blob.exterior.length / spacing)
    edge = np.array([blob.exterior.interpolate(i / count, normalized=True).coords[0] for i in range(count)])
    edge = np.vstack([edge, edge[:1]])
    spline, _ = splprep(edge.T, s=len(edge) * wiggle ** 2, per=True)
    smooth = np.array(splev(np.linspace(0, 1, count * 4 + 1)[:-1], spline)).T
    return largest(Polygon(smooth).buffer(0)).simplify(6 * SCALE)

xy = points(drawn_from)
rough = first_curve(xy)
```

- `reach`: half the widest gap to bridge, in km. Too small breaks the range into islands. Too large swallows places where the species doesn't live.
- `margin`: how far the curve sits outside the sightings, in km.
- `wiggle`: how far the smooth edge may stray from the rough one, in km.

The code keeps only the largest piece. If a species has separate populations, or lives in places where people introduced it, draw each one as its own curve with its own `REGION`.

## Step 3: Set strays aside

A lone sighting far from the rest may be a wanderer, or it may come from a place that few people visit. The two need opposite treatment, and distance alone can't tell them apart. **What tells them apart is how many people were looking.** Where people report a great many birds but almost never this one, a single sighting says little about where the species lives. Where hardly anyone goes, a single sighting is precious.

This code finds places near the edge of the curve where fewer than five people saw the species. It then asks iNaturalist how many sightings of the wider group people reported around each one.

```python
def reported_nearby(lat, lon, path="nearby.json"):
    """Sightings of the wider group around a place. Saves the answers, so that each one is asked only once."""
    saved = json.load(open(path)) if os.path.exists(path) else {}
    query = f"taxon_id={WIDER_GROUP}&lat={lat}&lng={(lon + 180) % 360 - 180}&radius={100 * SCALE}&per_page=0"
    if query not in saved:
        saved[query] = ask(query)["total_results"]
        json.dump(saved, open(path, "w"))
    return saved[query]

def find_strays(few=5):
    people = np.array([r["person"] for r in drawn_from])
    nearby = cKDTree(xy).query_ball_point(xy, 100 * SCALE)
    left = [i for i, near in enumerate(nearby)
            if len(set(people[near])) < few and rough.exterior.distance(Point(xy[i])) < 200 * SCALE]
    places = []
    while left:
        group = [i for i in left if np.hypot(*(xy[i] - xy[left[0]])) < 50 * SCALE]
        left = [i for i in left if i not in set(group)]
        spot = drawn_from[group[0]]
        places.append((reported_nearby(spot["lat"], spot["lon"]), spot["lat"], spot["lon"], group))
    for count, lat, lon, group in sorted(places):
        print(f"  {lat:.1f}, {lon:.1f}: {len(group)} here, {count:,} of the wider group nearby",
              "- stray" if count > BUSY else "")
    return [i for count, _, _, group in places if count > BUSY for i in group]

strays = find_strays()
kept = np.delete(xy, strays, axis=0)
curve = first_curve(kept)
```

Read the list before you settle on `BUSY`, and look for a jump in the counts. In the example, 38 places had between 1 and about 16,000 bird sightings nearby, and five had 29,000 to 626,000. Setting `BUSY` between them left out eight sightings in those five busy places, and kept every sighting from the rarely visited north. If your list has no clear jump, show it to the person and let them choose.

## Step 4: Add the habitat map

We used [RESOLVE Ecoregions 2017](https://ecoregions.appspot.com) (CC BY 4.0). Download `Ecoregions2017.zip` (about 150 MB) and unzip it. It covers all land on Earth, but no sea, so a marine species needs a different habitat map.

```python
def read_land(raw):
    """Build one region from its rings, skipping specks. The library's own converter takes minutes on these files."""
    starts = list(raw.parts) + [len(raw.points)]
    rings = [Polygon(raw.points[a:b]) for a, b in zip(starts, starts[1:]) if b - a > 3]
    rings = [r for r in rings if r.area > 0.002 * SCALE ** 2]
    tidy = lambda some: unary_union([shapely.make_valid(shapely.simplify(r, 0.04 * SCALE)) for r in some])
    holes = [r for r in rings if r.exterior.is_ccw]          # shapefiles draw holes counterclockwise
    return tidy([r for r in rings if not r.exterior.is_ccw]).difference(tidy(holes))

def load_regions(path="Ecoregions2017"):
    reader = shapefile.Reader(path, encoding="latin-1")
    names = [f[0] for f in reader.fields[1:]]
    window, regions = box(*REGION), []
    for i in range(len(reader)):
        raw = reader.shape(i)
        # The file stops at 180 degrees, so look one turn to either side as well
        turns = [t for t in (-360, 0, 360) if raw.points and box(*raw.bbox).intersects(translate(window, -t))]
        if not turns:
            continue
        row, whole = dict(zip(names, reader.record(i))), read_land(raw)
        land = unary_union([translate(whole, t).intersection(window) for t in turns])
        if not land.is_empty:
            regions.append((row["ECO_NAME"], row["BIOME_NAME"], project(shapely.segmentize(land, 1)).buffer(0)))
    return regions

regions = load_regions()
for share, name, biome in sorted(((shapely.contains_xy(g, *xy.T).mean(), n, b) for n, b, g in regions), reverse=True)[:12]:
    print(f"  {share:.0%} of sightings in {name} ({biome})")
```

This lists the regions that hold the most sightings. Agree with the person on which ones count as habitat, then name them. For the Boreal Chickadee, we chose these:

```python
MIXED = {"New England-Acadian forests", "Western Great Lakes forests",
         "Eastern Canadian Forest-Boreal transition", "Gulf of St. Lawrence lowland forests"}
MOUNTAIN = {"Northern Rockies conifer forests", "Alberta-British Columbia foothills forests",
            "Central British Columbia Mountain forests", "Fraser Plateau and Basin conifer forests"}
core = unary_union([g for name, biome, g in regions if biome.startswith("Boreal")])
habitat = unary_union([core] + [g for name, biome, g in regions if name in MIXED | MOUNTAIN])
```

`core` is the main habitat, which is boreal forest in the example. `habitat` is everything the species regularly uses.

## Step 5: Measure every version

Run this after every change, and show the person the numbers beside the picture.

```python
def report(name, curve):
    inside = lambda rows: shapely.contains_xy(curve, *points(rows).T).mean()
    print(f"{name}: core habitat inside {core.intersection(curve).area / core.area:.0%}, "
          f"curve that is habitat {habitat.intersection(curve).area / curve.area:.0%}, "
          f"sightings drawn from {inside(drawn_from):.1%}, test sightings {inside(test_set):.1%}")

def describe_change(before, after):
    """What kind of land was added or removed?"""
    for word, change in (("added", after.difference(before)), ("removed", before.difference(after))):
        if change.area > 1000 * SCALE ** 2:
            parts = sorted(((change.intersection(g).area / change.area, name) for name, _, g in regions), reverse=True)
            print(f"  {word} {change.area:,.0f} square km:", ", ".join(f"{share:.0%} {name}" for share, name in parts[:3]))

report("First curve", curve)
```

Two numbers pull against each other. "Core habitat inside" rises as the curve grows, and "curve that is habitat" falls if it grows in the wrong places. A good correction raises one without hurting the other.

## Step 6: Look for famous visitors

A rare visitor draws a crowd, so one bird can look like a population. The stray rule counts people, not birds, and misses these. This lists places where many people saw the species, but only within a few months:

```python
def famous_visitors(days=120, crowd=5, reach=50 * SCALE):
    left = list(range(len(drawn_from)))
    while left:
        group = [i for i in left if np.hypot(*(xy[i] - xy[left[0]])) < reach]
        left = [i for i in left if i not in set(group)]
        rows = [drawn_from[i] for i in group if drawn_from[i]["date"]]
        dates, watchers = sorted(r["date"] for r in rows), {r["person"] for r in rows}
        if len(watchers) >= crowd and np.datetime64(dates[-1]) - np.datetime64(dates[0]) < np.timedelta64(days, "D"):
            print(f"  {rows[0]['lat']:.1f}, {rows[0]['lon']:.1f}: {len(watchers)} people, {dates[0]} to {dates[-1]}")

famous_visitors()
```

In the example it lists four places. We took two of them to be single birds that many people went to see. The other two are in southern Ontario. A crowd within a few weeks, and nobody in other years, usually means one visitor. Ask the person whether to leave it out. Ask too whether the species is spreading, because a lone animal at a moving edge may be a pioneer.

## Step 7: Correct the curve by hand

Show the person the curve over the habitat map, with numbers along it so that you can both say "from 5 to 9". They can answer in words, pin a comment on the picture, or draw on it. There are two kinds of correction.

**Replace a stretch with a drawn line.** Use this to go around mountains, along a coast, or past a lone visitor.

```python
def smooth_line(line, spacing=55 * SCALE, wiggle=20 * SCALE):
    line = LineString(line)
    count = max(8, int(line.length / spacing))
    p = np.array([line.interpolate(i / (count - 1), normalized=True).coords[0] for i in range(count)])
    weights = np.ones(count)
    weights[[0, 1, -2, -1]] = 20       # hold the ends still so that the joins don't kink
    spline, _ = splprep(p.T, w=weights, s=count * wiggle ** 2)
    return np.array(splev(np.linspace(0, 1, count * 2), spline)).T

def splice(curve, line):
    """Swap the shorter stretch of the curve between the line's two ends for the line."""
    ring, line = curve.exterior, np.asarray(line)
    a, b = sorted((ring.project(Point(line[0])), ring.project(Point(line[-1]))))
    middle = np.array(substring(ring, a, b).coords)
    around = np.vstack([np.array(substring(ring, b, ring.length).coords), np.array(substring(ring, 0, a).coords)[1:]])
    rest = max((middle, around), key=lambda part: LineString(part).length)
    if np.hypot(*(rest[0] - line[-1])) > np.hypot(*(rest[-1] - line[-1])):
        rest = rest[::-1]
    return Polygon(largest(Polygon(np.vstack([line, rest])).buffer(0)).exterior).simplify(4 * SCALE)

def pixel_to_degrees(x, y, center, zoom, width, height):
    """A spot on a web map screenshot to longitude and latitude. Sizes are in CSS pixels."""
    world = 256 * 2 ** zoom
    lat, lon = center
    top = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * world + y - height / 2
    return lon + (x - width / 2) / world * 360, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * top / world))))
```

If the person draws on a screenshot, note the map's center, zoom and size when you take it. Then find their line by its color, list 10 to 25 points along it, turn each one into longitude and latitude with `pixel_to_degrees`, project them to kilometers, and pass the result through `smooth_line` and `splice`. High-resolution screenshots have two or more image pixels per CSS pixel, so divide first.

**Follow the habitat's edge.** Use this where there is plenty of habitat but few sightings, because few people go there.

```python
def follow_habitat(curve, habitat, area):
    """Move the curve out to the habitat's edge inside `area`, a polygon in degrees."""
    area = project(shapely.segmentize(area, 1))
    patch = Polygon(largest(habitat.intersection(area)).exterior)
    if not patch.intersects(curve):
        raise ValueError("The habitat in this area doesn't touch the curve. Make the area reach the curve, or draw a second one.")
    patch = largest(patch.buffer(-35 * SCALE).buffer(80 * SCALE).buffer(-37 * SCALE))     # drop thin fingers, fill small nicks
    grown = Polygon(largest(curve.union(patch)).exterior)
    edge = grown.exterior.intersection(area)
    edge = linemerge(edge) if edge.geom_type == "MultiLineString" else edge
    edge = max(getattr(edge, "geoms", [edge]), key=lambda part: part.length)
    return splice(grown, smooth_line(edge.coords))
```

In the example, few people visit the forest between the Mackenzie River and Hudson Bay, so this moves the line out to the forest's northern edge:

```python
north_edge = Polygon([(-134.6, 67.3), (-134.6, 70.5), (-90, 70.5), (-90, 58.6),
                      (-97, 58.0), (-112, 59.5), (-122, 62.5), (-128, 65.5)])
corrected = follow_habitat(curve, core, north_edge)
report("Northern edge", corrected)
describe_change(curve, corrected)
```

Draw `area` generously on the outside, and make it cross the curve only where the correction should start and end.

## Step 8: Check each correction

- Look at the picture. Zoom in on both ends of every new stretch and fix any kink.
- Check that the shape is valid and is still one piece.
- List the sightings that moved outside, with their places, dates and number of people. **Check the test set too.** We first checked only the sightings we had drawn from, and missed two that had slipped just outside.
- Look at what the land you added or removed is. "91% alpine tundra" is a better reason for a cut than "it looked bare".
- Keep every version, so that the person can go back.

## Step 9: Save the outline

```python
def save(curve, path="outline.geojson"):
    lon, lat = to_degrees.transform(*np.array(curve.exterior.coords).T)
    digits = 2 if SCALE > 0.3 else 3
    ring = [[round(float(x), digits), round(float(y), digits)] for x, y in zip(wrap(lon), lat)]
    note = "Hand-corrected guide from iNaturalist sightings and habitat. Not scientifically validated."
    json.dump({"type": "Feature", "properties": {"note": note, "taxon_id": TAXON_ID},
               "geometry": {"type": "Polygon", "coordinates": [ring]}}, open(path, "w"))
    print(len(ring) - 1, "points saved to", path)

save(corrected)
```

Two decimal places are about 1 km, which is plenty for a wide range. The whole outline is around 3 KB, small enough to paste into a web page.

## What to expect

With our December 2026 download, the first curve came out like this. Yours will differ a little as new sightings arrive.

| Measure | First curve | After all our corrections |
| --- | --- | --- |
| Points | 138 | 197 |
| Boreal forest inside the curve | 68% | 98% |
| Share of the curve that is forest | 72% | 81% |
| Test sightings inside | 98.5% | 97.2% |

The last number fell on purpose, because we left out wandering birds in the south.

To check the code beyond North America, we also ran it on the Superb Lyrebird in Australia (`SCALE = 0.25`) and the Orange Dove in Fiji (`SCALE = 0.05`), whose range crosses the 180° line. Both gave a sensible first curve, but nobody has corrected or reviewed them.

## Tell the reader

Publish these with the outline: the date of the download, how many sightings and people it rests on, what was corrected by hand and why, which stretches rest on habitat alone, and that it has not been scientifically validated.
