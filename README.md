# Deefinder200 Blog

GitHub builds the site for you. There is nothing to install.

# Installation
1. Install Ruby and Bundler
2. Install Jekyll
	1. $ bundle init
	2. $ bundle config set --local path 'vendor/bundle'
	3. $ bundle add jekyll
3. Add Jekyll site: $ bundle exec jekyll new --force --skip-bundle .
4. Install dependencies: $ bundle install
5. Run commands under "Serving the site locally"

# Serving the site locally
1. Run: `$ bundle exec jekyll serve`
	a. This will usually serve at: http://127.0.0.1:4000/
	b. Any changes to the files will be automatically updated.

## Writing a post

Add a file to `_posts` named with the date and a short title, such as `2027-01-15-snowy-owl.md`. Start it with this, then write below the second line of dashes in Markdown:

```yaml
---
layout: post
title: A Snowy Owl on the ice
date: 2027-01-15
tags: [Birds, Winter]
excerpt: One sentence for the front page.
image: /assets/posts/2027-01-15-snowy-owl/owl.jpg
---
```

- The newest post opens the front page, with its photo (`image`), chart or satellite map taped in, whichever it has.
- A post with a future date stays hidden. It appears the first time the site is rebuilt after that date.
- Put photos in `assets/posts`, in a folder named like the post. Make them about 1600 pixels wide, so that the page loads quickly.
- `button: See the photo` changes the words on the front page's yellow button.

## Tags

**Every tag becomes a button under Posts.** Write a new tag in any post and its button appears by itself. A post can have several. Spell a tag the same way each time, capital letters included, or you get two buttons.

These seven have their own icon: `Field Trip`, `Range Map`, `Photo Find`, `By the Numbers`, `Apps`, `Chickadees`, `Quick Note`.

## Show a place on the map

Add this to the top part of any post:

```yaml
map:
  name: Madison
  lat: 43.073
  lng: -89.401
```

Use the middle of a town or park when the exact spot should stay private. For a place outside the United States, add `imagery: eox` under `map:`, because the sharpest pictures only cover the United States. Add `zoom: 12` to look closer, or `zoom: 8` to step back.

## Kinds of posts

The `layout:` line decides how the post's own page looks. The easiest way to start is to copy the sample.

| Kind | Layout | What it needs | Sample to copy |
| --- | --- | --- | --- |
| Photo find | `photo` | `image`, `alt`, `caption` and a `map` | `2026-10-18-milkweed-pod.md` |
| Quick note | `note` | `excerpt`, which holds the whole note | `2026-12-19-quick-note.md` |
| By the numbers | `post` | `chart`, with a number for each bar | `2026-12-22-year-of-sightings.md` |
| New app | `app` | `app` (the link) and `image` | `2026-11-30-chickadee-map.md` |
| Range map | `post` | `map` with an `outline` file (GeoJSON) | `2026-12-23-boreal-chickadee-range-map.md` |
| Field trip | `field-trip` | `map` with a `field-trip`, and a list of `stops` | `2026-12-21-december-morning.md` |

New apps can also go in `_data/apps.yml`, which fills the Apps section.

## A field trip from iNaturalist

1. Go to https://www.inaturalist.org/observations/export and choose your sightings from one outing.
2. Under the columns, keep only `id`, `time_observed_at`, `latitude`, `longitude`, `coordinates_obscured` and `common_name`. **Leave out `private_latitude` and `private_longitude`.** Everything in this repository is public, so those two would give away the locations you have hidden.
3. Save the file in `_data/field-trips`, for example as `january-marsh.csv`.
4. In the post, write `field-trip: january-marsh` under `map:`.
5. List a few `stops`. Each `id` is the number at the end of the sighting's address on iNaturalist. The photo links there.

A stop can also have a `sketch:`, a small drawing with a see-through background. It sits beside the name of the find.

The route is one soft line through your finds, in the order that you made them. It passes beside some of them instead of zigzagging between them. Sightings with hidden locations are skipped. Remove a row from the file to leave out anything else, such as a rare plant or a find on private land.

## A painted map (optional)

Every post works without one. The painted maps on the Boreal Chickadee post and the field trips are extras. The list of posts shows a painted map too, in place of the satellite map.

- **Field trip:** add `painting:` (the picture) and `corners:` under `map:`. The corners are the longitude and latitude of the picture's edges, in the order west, north, east, south. The picture has to use the same projection as web maps (Web Mercator) with north at the top. The red route then lands in the right place by itself. Add `north: false` under `map:` if the picture has its own compass, and `line: crayon` to draw the route in red crayon instead of pencil.
- **Top of the front page:** add `painting: boreal-range-map.html` to a post, where the name is a file in `_includes`. It replaces the photo or satellite map while that post is the newest one. For a field trip with a painted map, use `painting: field-trip-map.html`, which shows that map and draws the route on it.

## Credits

The satellite pictures come from USGS The National Map and from EOxCloudless by EOX. The EOX pictures are free for non-commercial use only. Keep the credit line at the bottom of the page.
