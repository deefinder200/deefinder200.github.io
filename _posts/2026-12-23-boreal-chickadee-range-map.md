---
layout: post
permalink: "2026/12/boreal-chickadee-range-map/"
title: "Drawing a range map for the Boreal Chickadee"
date: 2026-12-23T09:00:00-06:00
excerpt: How we drew a range outline for the Boreal Chickadee from iNaturalist sightings, a map of forests and a few corrections by hand.
tags: [Range Map, Chickadees]
button: See how we drew it
map:
  outline: /assets/posts/2026-12-23-boreal-chickadee-range-map/outline.geojson
  name: Sax-Zim Bog
  lat: 47.15
  lng: -92.72
---

<style>
/* Floats the opening photo to the right, and gives it the full width on phones */
.photo-right { float: right; width: 300px; margin: 5px 0 15px 25px; }
.photo-right img { display: block; width: 100%; }
.photo-right figcaption { margin-top: 6px; font-size: 14px; line-height: 1.4; }
@media (max-width: 600px) { .photo-right { float: none; width: auto; margin: 0 0 15px; } }
</style>

<figure class="photo-right">
  <img src="/assets/posts/2026-12-23-boreal-chickadee-range-map/image-1.jpg" alt="A Boreal Chickadee with a brown cap, black bib and rusty sides, standing on snow">
  <figcaption>A Boreal Chickadee at the Sax-Zim Bog, Minnesota, January 2026. Photo: <a href="https://www.inaturalist.org/observations/336625843">deefinder200 on iNaturalist</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY</a>, cropped.</figcaption>
</figure>

The Boreal Chickadee is a small bird of the northern spruce forests, hardy enough to stay through the winter [as far north as the Arctic Circle](https://www.audubon.org/field-guide/bird/boreal-chickadee). But where does it live exactly?

As an experiment with Claude, I drew a range outline for the Boreal Chickadee. It began as a curve around public iNaturalist sightings, and we (Claude and I) then corrected it by hand using a map of forests. The result holds 98% of North America's boreal forest, and 97% of the sightings we kept aside to test it.

The outline is for a [web app](https://deefinder200.github.io/poecile-map/map.html) that helps people review chickadee observations on iNaturalist. We wanted the map to show where each species is expected. The outline is still a draft and isn't in the app yet. The main published range maps, from the IUCN Red List and eBird, need written permission before an app can store or redraw them. iNaturalist has public range maps too, but loading them on every visit would put extra strain on its servers.

So we tried our hand at drawing one ourselves, with the Boreal Chickadee as the first test.

**Before trusting this data, remember this is not scientifically validated.**

## Starting with the sightings

iNaturalist had 4,071 confirmed ("research grade") Boreal Chickadee sightings when we downloaded them in December 2026. We drew from 3,081 of them, shared by 1,318 people. Each had a public location, no stated error over 10 km, and one of three open licenses: CC0, CC BY or CC BY-NC.

![Satellite map of North America with white dots for Boreal Chickadee sightings from Alaska to Newfoundland](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-2.jpg)

*The sightings we drew from, in white. The red dots are strays that we left out.*

We set aside eight sightings in the south, where fewer than five people had seen the species within 100 km. A lone bird far from the rest says little about where that species lives.

Then Claude drew the curve. It put a wide circle around every sighting, merged the circles to bridge the gaps, shrank the merged shape back and smoothed it. The whole outline was 138 points, small enough to sit inside a web page.

![The same sightings with a smooth yellow curve drawn around them](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-3.jpg)

*The first curve, drawn from sightings alone.*

To test the curve, we used 779 sightings that we had kept out of the drawing because they carried other licenses or none. The curve held 98.5% of them.

There was a catch. A curve around sightings follows birders as much as birds. It dipped south wherever few people had reported anything, such as northern Quebec and the Northwest Territories.

## Adding the forest

Boreal Chickadees live mainly in conifer forest, especially spruce, and generally stay all year ([Audubon](https://www.audubon.org/field-guide/bird/boreal-chickadee)). So we laid a forest map under the curve to see where the two disagreed.

We used [RESOLVE Ecoregions 2017](https://ecoregions.appspot.com), which divides the world into natural regions, and colored three kinds of forest:

- **Boreal forest**, the great northern belt from Alaska to Newfoundland
- **Mixed forest** along its southern edge, around the Great Lakes and the Northeast
- **Western mountain forest**, the conifers of the Rockies and British Columbia

![The first curve over boreal forest in green, mixed forest in yellow-green and western mountain forest in purple](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-4.jpg)

*The first curve over the three kinds of forest.*

The match was close. About 90% of the places with sightings were in one of these forests or within 10 km of one. The map also showed where the curve was wrong:

- **Too small in the north.** It held only 68% of the boreal forest.
- **Too generous elsewhere.** About 28% of the area inside it was none of these forests, including prairie, bare mountains and open water.

## Correcting the curve by hand

We corrected the curve one stretch at a time. The forest was our guide, and after each change we checked which sightings had ended up outside.

### Northern Alaska and Yukon: up to the forest's edge

The first curve cut through the middle of Alaska's boreal forest. We moved it north to the forest's edge, just south of the Brooks Range.

![Close-up of Alaska and Yukon, with the curve moved north to the edge of the boreal forest](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-5.jpg)

*Northern Alaska and Yukon. The dashed line shows the curve before the change.*

**Why:** the gap looked like missing birders, not missing birds. The test sightings support that. One naturalist recorded ten sightings in far northern Yukon in spring 2019, and the first curve held none of them. Moving the line brought in seven.

### Hudson Bay to Labrador: along the coast

The first curve crossed northern Quebec far south of the forest's edge. The new line follows the shore of Hudson Bay and James Bay, crosses to Ungava Bay, then swoops down to Labrador.

![Close-up of Hudson Bay and Quebec, with the curve following the coast and crossing to Ungava Bay](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-6.jpg)

*Hudson Bay, James Bay and northern Quebec.*

**Why:** northern Quebec has very few sightings but a great deal of boreal forest, and the coast is a natural edge for a bird that lives in trees. This was the largest change. It added about 839,000 km², nearly all of it boreal forest, and raised the share of boreal forest inside the curve from 72% to 87%.

### Three red lines: mountains, prairie and wandering birds

The next three corrections were drawn straight onto a picture of the map.

![The numbered curve with three hand-drawn red lines: around the Yukon mountains, above the prairie and across the Great Lakes](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-7.jpg)

*The corrections, drawn in red. The numbers were there so that we could talk about places along the curve.*

- **Around the bare mountains.** The curve now goes around the mountains of northern Yukon and the Northwest Territories. **Why:** about 91% of the 246,000 km² we removed is mapped as alpine tundra, which is too high and cold for a large forest.
- **Up off the prairie.** Between Saskatchewan and the Rockies, the line moved north to the forest's edge. **Why:** the 104,000 km² we removed is grassland and aspen parkland, with no boreal forest and no sightings.
- **North of the wandering birds.** Two bulges had dipped to the western end of Lake Erie and to the border of New Jersey and Pennsylvania. **Why:** each seems to have been a single winter visitor that many people went to see, one in early 2019 and one around New Year's 2023. Our rule for strays counted people, not birds, so a popular visitor looked like a population.

Audubon notes that a few birds appear south of the breeding range after [occasional small irruptions in fall](https://www.audubon.org/field-guide/bird/boreal-chickadee). The same line left out five places in southern Ontario, where nearly all the sightings were between October and April.

![The curve after the three red-line corrections, with the earlier curve dashed](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-8.jpg)

*After the three red lines. The left-out sightings are now red.*

Forest now made up 80% of the area inside the curve, up from 74%.

### The northern edge: as far as the trees go

From the Mackenzie River to Hudson Bay, the curve now follows the northern edge of the boreal forest.

![Close-up of northern Canada, with the curve following the northern edge of the boreal forest](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-9.jpg)

*The Mackenzie River to Hudson Bay.*

**Why:** Boreal Chickadees live in spruces [as far north as the treeline](https://www.audubon.org/field-guide/bird/boreal-chickadee). There are almost no sightings in the area we added, so this stretch rests on habitat. It added about 653,000 km², and the curve now holds 98% of the boreal forest.

## Where the curve stands

The curve now fits the forest much better than the first version did, and still holds 97% of the test sightings.

![The current curve over the forests and sightings](/assets/posts/2026-12-23-boreal-chickadee-range-map/image-10.jpg)

*The curve today.*

| Version | Boreal forest inside the curve | Share of the curve that is forest | Test sightings inside |
| --- | --- | --- | --- |
| First curve | 68% | 72% | 98.5% |
| Northern Alaska and Yukon | 72% | 72% | 99.4% |
| Hudson Bay to Labrador | 87% | 74% | 99.5% |
| Three red lines | 87% | 80% | 97.2% |
| Northern edge | 98% | 81% | 97.2% |

The last column drops at the red lines because we left the wandering birds out on purpose. Of the 22 test sightings now outside, 17 are in the south. The other five are in far northern Yukon: two are within 2 km of the line, and three are about 80 km beyond it, on tundra.

The curve is a guide to where to expect the species, not a survey. It still runs over open water off Labrador, Newfoundland and Nova Scotia, and over coastal ice in southern Alaska. Those stretches aren't chickadee habitat. We left them in only to keep the curve smooth.

If you know a place where the curve is wrong, I'd love to hear about it!

## Try it yourself

We wrote up the method as instructions that you can give to an AI assistant, with the code included. They use the Boreal Chickadee as the example, and can be adapted to other species.

<a href="/assets/posts/2026-12-23-boreal-chickadee-range-map/range-outline-instructions.md" download>Download the instructions (.md)</a>

## Credits

- **Sightings:** the iNaturalist community, downloaded December 2026
- **Forest regions:** [RESOLVE Ecoregions 2017](https://ecoregions.appspot.com), CC BY 4.0
- **Satellite imagery:** EOxCloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2025)
- **Map labels:** OpenStreetMap contributors, rendering by EOX
- **Habitat and behavior:** [Audubon field guide, Boreal Chickadee](https://www.audubon.org/field-guide/bird/boreal-chickadee)
