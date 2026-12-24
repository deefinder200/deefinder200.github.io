// Draws maps with each post's places on them, and runs the tag buttons and field trips.
const TILES = {
  // Sharp close-ups of the United States
  usgs: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`,
  // The whole world, for non-commercial use
  eox: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${z}/${y}/${x}.jpg`,
};
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = matchMedia("(max-width: 760px)");
const read = (el, name) => (el.dataset[name] && el.dataset[name] !== "null" ? JSON.parse(el.dataset[name]) : null);
const clean = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Longitude and latitude to a spot on a square world map, 0 to 1 (Web Mercator)
const world = (lat, lng) => [(lng + 180) / 360, (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2];

// Lay satellite pictures under a view. `scale` is the width of the whole world in pixels.
function layTiles(el, scale, left, top, width, height, server) {
  const zoom = Math.min(Math.max(Math.round(Math.log2(scale / 256)), 0), server === "usgs" ? 16 : 14);
  const count = 2 ** zoom, size = scale / count, box = document.createElement("div"), waiting = [];
  box.className = "tiles";
  for (let y = Math.max(0, Math.floor(top / size)); y <= Math.min(count - 1, Math.floor((top + height) / size)); y++) {
    for (let x = Math.floor(left / size); x <= Math.floor((left + width) / size); x++) {
      const tile = new Image();
      tile.alt = "";
      // A pixel of overlap hides the seams
      tile.style.cssText = `left:${x * size - left}px;top:${y * size - top}px;width:${size + 1}px;height:${size + 1}px`;
      waiting.push(new Promise((done) => { tile.onload = done; tile.onerror = () => { tile.remove(); done(); }; }));
      tile.src = TILES[server](zoom, ((x % count) + count) % count, y);
      box.append(tile);
    }
  }
  el.prepend(box);
  return Promise.all(waiting);
}

// Push the numbers of the stops apart until none overlap
function spread(items, gap, avoid = []) {
  for (let round = 0; round < 120; round++) {
    for (const a of items) {
      for (const b of [...items, ...avoid.map((at) => ({ at, fixed: true }))]) {
        if (a === b) continue;
        const room = b.fixed ? gap * 0.62 : gap, far = distance(a.at, b.at) || 0.01;
        if (far >= room) continue;
        const push = (room - far) / (b.fixed ? 2 : 4), dx = (a.at[0] - b.at[0] || 0.01) / far, dy = (a.at[1] - b.at[1]) / far;
        a.at = [a.at[0] + dx * push, a.at[1] + dy * push];
        if (!b.fixed) b.at = [b.at[0] - dx * push, b.at[1] - dy * push];
      }
    }
  }
}

// Draw one map. A field trip gets the red pencil route and its stops, any other map is a small satellite picture.
async function drawMap(el) {
  const trip = !!el.closest(".trip-map"), painting = trip && el.querySelector("img");
  const map = read(el, "map") || {}, walk = read(el, "walk") || [], stops = read(el, "stops") || [];
  if (painting) await painting.decode().catch(() => {});
  const { offsetWidth: width, offsetHeight: height } = el, small = width < 600;
  if (!width) return;
  const shape = map.outline ? await (await fetch(map.outline)).json() : null;
  const rings = [], dots = [];
  for (const { geometry: g } of shape ? shape.features : []) {
    if (g.type === "Polygon") rings.push(g.coordinates[0].map(([lng, lat]) => world(lat, lng)));
    if (g.type === "MultiPoint") dots.push(...g.coordinates.map(([lng, lat]) => world(lat, lng)));
  }
  const placed = rings.length ? rings.flat() : walk.length ? walk.map((w) => world(w[1], w[2])) : map.lat ? [world(map.lat, map.lng)] : [world(45, -91)];

  // The part of the picture that the places should fill: left, top, right, bottom
  const frame = trip ? [0.12, 0.14, 0.88, 0.86] : [0.1, 0.12, 0.9, 0.88];
  const xs = placed.map((p) => p[0]), ys = placed.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const closest = 256 * 2 ** (map.zoom || (walk.length ? 17.4 : 10.5));
  let scale = Math.min(closest, ((frame[2] - frame[0]) * width) / (x1 - x0 || 1e-9) || closest, ((frame[3] - frame[1]) * height) / (y1 - y0 || 1e-9) || closest);
  let left = ((x0 + x1) / 2) * scale - ((frame[0] + frame[2]) / 2) * width, top = ((y0 + y1) / 2) * scale - ((frame[1] + frame[3]) / 2) * height;
  // A painted map says where its own corners are: west, north, east, south
  if (painting) {
    const [west, north, east, south] = map.corners, a = world(north, west), b = world(south, east);
    scale = width / (b[0] - a[0]);
    left = a[0] * scale;
    top = a[1] * scale;
  }
  const at = ([x, y]) => [+(x * scale - left).toFixed(1), +(y * scale - top).toFixed(1)];
  const server = map.imagery || (scale > 256 * 2 ** 9.6 ? "usgs" : "eox");
  el.querySelectorAll(".tiles, .over").forEach((old) => old.remove());
  const ready = painting ? null : layTiles(el, scale, left, top, width, height, server);

  let art = "";
  // Sightings, then the outline around them
  if (dots.length) {
    const sorted = dots.map(at).sort((a, b) => a[0] - b[0]), step = Math.ceil(sorted.length / 40);
    for (let i = 0; i * step < sorted.length; i++) art += `<path class="seen" style="--i:${i}" d="${sorted.slice(i * step, (i + 1) * step).map(([x, y]) => `M${x} ${y}h0`).join("")}"/>`;
  }
  const color = clean(map.color || "#ffd23f");
  for (const ring of rings) art += `<path class="outline" pathLength="1" fill="${color}" fill-opacity="${dots.length ? 0.14 : 0.6}" stroke="${color}" d="M${ring.map((p) => at(p).join(" ")).join("L")}Z"/>`;
  if (!small) for (const label of map.labels || []) {
    const [x, y] = at(world(label.lat, label.lng));
    art += `<text class="lab" x="${x}" y="${y}" text-anchor="middle">${clean(label.text)}</text>`;
  }

  // A walk: the route in the order of the finds, with numbers at the stops
  if (walk.length) {
    const path = walk.map((w) => at(world(w[1], w[2]))), so = [0];
    path.slice(1).forEach((p, i) => so.push(so[i] + distance(p, path[i])));
    const share = so.map((s) => +(s / (so.at(-1) || 1)).toFixed(4)), line = path.map((p) => p.join(",")).join(" ");
    el.share = {};
    // The route is red pencil behind a mask, so that it can grow
    const id = "walked" + [...document.querySelectorAll("[data-map]")].indexOf(el), c = small ? 2.5 : 4;
    const marks = `${painting ? "" : `<polyline class="edge" points="${line}"/>`}<polyline points="${line}"/><path d="${path.map(([x, y]) => `M${x - c} ${y - c}l${2 * c} ${2 * c}m0-${2 * c}l-${2 * c} ${2 * c}`).join("")}"/>`;
    art += `<mask id="${id}" maskUnits="userSpaceOnUse" width="${width}" height="${height}"><polyline class="route" pathLength="1" points="${line}"/></mask>${trip ? `<g class="pencil faint">${marks}</g>` : ""}<g class="pencil${small ? " fine" : ""}" mask="url(#${id})">${marks}</g>`;
    if (trip) {
      const r = small ? 14 : 21, middle = [0, 1].map((k) => path.reduce((sum, p) => sum + p[k], 0) / path.length);
      const chosen = stops.map(([id]) => walk.findIndex((w) => w[0] === id)).filter((i) => i >= 0).map((i) => {
        const p = path[i], far = distance(p, middle) || 1;
        return { i, at: [0, 1].map((k) => p[k] + ((p[k] - middle[k]) / far) * r * 2) };
      });
      spread(chosen, r * 3.2, path);
      chosen.forEach(({ i, at: [x, y] }, n) => {
        const [px, py] = path[i], id = walk[i][0];
        el.share[id] = share[i];
        x = Math.min(Math.max(x, r + 4), width - r - 4);
        y = Math.min(Math.max(y, r + 4), height - r - 4);
        art += `<line class="leader" x1="${px}" y1="${py}" x2="${x}" y2="${y}"/><g class="num" data-id="${id}" transform="translate(${x} ${y}) scale(${r / 21})"><circle r="21"/><path d="M-17-14C-5-30 24-28 23 0S0 29-17 20-25-14-9-23"/><text y="10" text-anchor="middle">${n + 1}</text></g>`;
      });
    }
  }
  if (painting) art += `<g class="north" transform="translate(${width - 70} 26) scale(${small ? 0.6 : 1})"><path d="M0 74V4M-12 20L0 0L12 20"/><text y="104" text-anchor="middle">N</text></g>`;
  if (!trip && map.lat && !rings.length && !walk.length) { const [x, y] = at(placed[0]); art += `<circle class="spot" cx="${x}" cy="${y}" r="9"/>`; }

  el.insertAdjacentHTML("beforeend", `<svg class="over" viewBox="0 0 ${width} ${height}" aria-hidden="true">${art}</svg>`);
  return ready;
}

// Draw each map once, when it is first needed
const drawn = new Map();
const need = (el) => drawn.get(el) || (drawn.set(el, drawMap(el).catch(() => {})), drawn.get(el));
const soon = new IntersectionObserver((seen) => seen.forEach((s) => { if (s.isIntersecting) { soon.unobserve(s.target); need(s.target); } }), { rootMargin: "300px" });
document.querySelectorAll("[data-map]").forEach((el) => soon.observe(el));
let wide = innerWidth, waiting;
addEventListener("resize", () => {
  if (innerWidth === wide) return;
  wide = innerWidth;
  clearTimeout(waiting);
  waiting = setTimeout(async () => {
    for (const el of drawn.keys()) await drawMap(el).catch(() => {});
    follow();
  }, 250);
});

// The buttons under Posts are the tags
const chips = [...document.querySelectorAll(".chips button")];
if (chips.length) {
  const entries = [...document.querySelectorAll(".entry")];
  const filter = (tag) => {
    chips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.tag === tag));
    entries.forEach((e) => (e.hidden = tag !== "" && !e.dataset.tags.split(" ").includes(tag)));
    const first = entries.find((e) => !e.hidden);
    entries.forEach((e) => e.classList.toggle("lead", e === first && !e.classList.contains("is-note")));
    // A card that changed size needs its map drawn again
    entries.forEach((e) => { const m = e.querySelector(".card-map"); if (m && drawn.has(m) && !e.hidden) drawMap(m).catch(() => {}); });
  };
  chips.forEach((c) => c.addEventListener("click", () => filter(c.dataset.tag)));
  const asked = new URLSearchParams(location.search).get("tag");
  if (chips.some((c) => c.dataset.tag === asked)) filter(asked);
}

// A field trip: the route grows from stop to stop as you scroll
const trip = document.querySelector(".trip-map [data-map]"), list = [...document.querySelectorAll(".trip li")];
function follow() {
  const route = trip?.querySelector(".route");
  if (!route) return;
  // On phones the map stays in view, so the route keeps up with the photos. On larger screens
  // it is finished by the time the map has scrolled away.
  const bottom = trip.getBoundingClientRect().bottom + scrollY - innerHeight * 0.35, end = document.documentElement.scrollHeight - innerHeight;
  const reached = still || scrollY > end - 2 ? list.length + 1 : phone.matches
    ? list.filter((s) => s.getBoundingClientRect().top < innerHeight * 0.65).length
    : 1 + Math.floor((scrollY / Math.max(Math.min(bottom, end - 1), 1)) * list.length);
  const now = list[reached - 1]?.dataset.id;
  route.style.strokeDashoffset = 1 - (reached > list.length ? 1 : trip.share[now] ?? 0);
  trip.querySelectorAll(".num").forEach((n) => n.classList.toggle("now", n.dataset.id === now));
}
if (trip) {
  addEventListener("scroll", follow, { passive: true });
  need(trip).then(follow);
}
