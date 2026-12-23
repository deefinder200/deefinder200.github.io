// Draws satellite maps with each post's places on them, and runs the front page.
const TILES = {
  // Sharp close-ups of the United States
  usgs: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`,
  // The whole world, for non-commercial use
  eox: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/${z}/${y}/${x}.jpg`,
};
const ICONS = Object.fromEntries([...document.querySelectorAll(".chips button")].map((b) => [b.dataset.tag, b.querySelector("svg")?.innerHTML]));
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const narrow = matchMedia("(max-width: 1000px)");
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
      // Half a pixel of overlap hides the seams
      tile.style.cssText = `left:${x * size - left}px;top:${y * size - top}px;width:${size + 0.5}px;height:${size + 0.5}px`;
      waiting.push(new Promise((done) => { tile.onload = done; tile.onerror = () => { tile.remove(); done(); }; }));
      tile.src = TILES[server](zoom, ((x % count) + count) % count, y);
      box.append(tile);
    }
  }
  el.prepend(box);
  return Promise.all(waiting);
}

// Push photos or pins apart until none overlap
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

// Draw one map. Its kind decides where in the picture the places should go.
async function drawMap(el) {
  const kind = el.classList.contains("scene") ? "scene" : el.classList.contains("trip-map") ? "trip" : "card";
  const map = read(el, "map") || {}, walk = read(el, "walk") || [], stops = read(el, "stops") || [], found = read(el, "places"), pins = found?.length ? found : null;
  const { offsetWidth: width, offsetHeight: height } = el, big = kind === "scene" && !narrow.matches, small = width < 600;
  if (!width) return;
  const shape = map.outline ? await (await fetch(map.outline)).json() : null;
  const rings = [], dots = [];
  for (const { geometry: g } of shape ? shape.features : []) {
    if (g.type === "Polygon") rings.push(g.coordinates[0].map(([lng, lat]) => world(lat, lng)));
    if (g.type === "MultiPoint") dots.push(...g.coordinates.map(([lng, lat]) => world(lat, lng)));
  }
  const photo = kind === "scene" && !rings.length && !walk.length && map.lat && el.dataset.photo;
  const placed = pins ? pins.map((p) => world(p.lat, p.lng)) : rings.length ? rings.flat() : walk.length ? walk.map((w) => world(w[1], w[2])) : map.lat ? [world(map.lat, map.lng)] : [world(45, -91)];

  // The part of the picture that the places should fill: left, top, right, bottom
  let frame = [0.1, 0.12, 0.9, 0.88];
  if (kind === "trip") frame = [0.12, 0.14, 0.88, 0.86];
  if (kind === "scene") {
    const floor = big ? 1 - 170 / height : 0.8;
    if (photo) frame = big ? [0.47, floor - 0.12, 0.53, floor - 0.12] : [0.18, 0.64, 0.18, 0.64];
    else if (pins) frame = big ? [0.54, 0.17, 0.74, floor - 0.06] : [0.3, 0.17, 0.72, 0.72];
    else if (walk.length) frame = big ? [0.54, 0.15, 0.79, floor - 0.1] : [0.26, 0.17, 0.76, 0.66];
    else if (dots.length) frame = big ? [0.01, 0.09, 0.92, floor] : [-0.35, 0.12, 1.02, 0.78];
    else if (rings.length) frame = big ? [0.17, 0.32, 0.84, floor] : [-0.1, 0.26, 1.1, 0.76];
    else frame = big ? [0.6, 0.4, 0.6, 0.4] : [0.5, 0.4, 0.5, 0.4];
  }
  const xs = placed.map((p) => p[0]), ys = placed.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const closest = 256 * 2 ** (map.zoom || (walk.length ? 17.4 : photo || kind === "card" ? 10.5 : 7));
  const scale = Math.min(closest, ((frame[2] - frame[0]) * width) / (x1 - x0 || 1e-9) || closest, ((frame[3] - frame[1]) * height) / (y1 - y0 || 1e-9) || closest);
  const left = ((x0 + x1) / 2) * scale - ((frame[0] + frame[2]) / 2) * width, top = ((y0 + y1) / 2) * scale - ((frame[1] + frame[3]) / 2) * height;
  const at = ([x, y]) => [+(x * scale - left).toFixed(1), +(y * scale - top).toFixed(1)];
  const server = map.imagery || (scale > 256 * 2 ** 9.6 ? "usgs" : "eox");
  el.querySelectorAll(".tiles, .over").forEach((old) => old.remove());
  const ready = layTiles(el, scale, left, top, width, height, server);
  el.zoom = Math.log2(scale);

  let art = "";
  const id = "m" + [...document.querySelectorAll("[data-map], [data-places]")].indexOf(el);
  const round = (n, x, y, r, src) => `<clipPath id="${id}-${n}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><image href="${src}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}-${n})"/><circle class="ring" cx="${x}" cy="${y}" r="${r}"/>`;
  if (el.querySelector(".scene-chart")) art += `<rect class="shade" width="100%" height="100%" opacity=".66"/>`;
  if (photo || walk.length) art += `<rect class="shade" width="100%" height="100%" opacity=".18"/>`;

  // Sightings, then the outline around them
  if (dots.length && kind !== "card") {
    const sorted = dots.map(at).sort((a, b) => a[0] - b[0]), step = Math.ceil(sorted.length / 40);
    for (let i = 0; i * step < sorted.length; i++) art += `<path class="seen" style="--i:${i}" d="${sorted.slice(i * step, (i + 1) * step).map(([x, y]) => `M${x} ${y}h0`).join("")}"/>`;
  }
  const color = clean(map.color || "#ffd23f");
  for (const ring of rings) art += `<path class="outline" pathLength="1" fill="${color}" fill-opacity="${dots.length ? 0.14 : 0.6}" stroke="${color}" d="M${ring.map((p) => at(p).join(" ")).join("L")}Z"/>`;
  if (kind === "scene") for (const label of map.labels || []) {
    const [x, y] = at(world(label.lat, label.lng));
    art += `<text class="lab${big ? " big" : ""}" ${big ? "" : 'font-size="14"'} x="${x}" y="${y}" text-anchor="middle">${clean(label.text)}</text>`;
  }

  // A walk: the route in the order of the finds, with photos at the stops
  if (walk.length) {
    const path = walk.map((w) => at(world(w[1], w[2]))), so = [0];
    path.slice(1).forEach((p, i) => so.push(so[i] + distance(p, path[i])));
    const share = so.map((s) => +(s / (so.at(-1) || 1)).toFixed(4)), line = path.map((p) => p.join(",")).join(" ");
    if (kind === "trip") art += `<polyline class="route faint" points="${line}"/>`;
    art += `<polyline class="route" pathLength="1" points="${line}"/>` + path.map(([x, y], i) => `<circle class="find" style="--t:${share[i]}" cx="${x}" cy="${y}" r="${small ? 3.5 : 5}"/>`).join("");
    const chosen = stops.map(([find, src]) => ({ i: walk.findIndex((w) => w[0] === find), src })).filter((s) => s.i >= 0);
    el.share = Object.fromEntries(chosen.map((s) => [walk[s.i][0], share[s.i]]));
    if (kind === "trip") art += chosen.map((s, n) => `<g class="num" data-id="${walk[s.i][0]}" transform="translate(${path[s.i]})"><circle r="${small ? 13 : 16}"/><text y="6" text-anchor="middle">${n + 1}</text></g>`).join("");
    if (kind === "scene") {
      const r = small ? 21 : 40, middle = [0, 1].map((k) => path.reduce((sum, p) => sum + p[k], 0) / path.length);
      for (const s of chosen) {
        const p = path[s.i], far = distance(p, middle) || 1;
        s.at = [p[0] + ((p[0] - middle[0]) / far) * r * 2.1, p[1] + ((p[1] - middle[1]) / far) * r * 2.1];
      }
      spread(chosen, r * 2 + 14, path);
      const floor = big ? height - 130 : height * 0.86;
      art += chosen.map((s, n) => {
        const x = Math.min(Math.max(s.at[0], r + 8), width - r - 8), y = Math.min(Math.max(s.at[1], r + 56), floor - r - 8), [px, py] = path[s.i];
        return `<g class="stop" style="--t:${share[s.i]}"><line class="leader" x1="${px}" y1="${py}" x2="${x}" y2="${y}"/><circle class="spot" cx="${px}" cy="${py}" r="${small ? 5 : 8}"/>${round(n, x, y, r, clean(s.src))}</g>`;
      }).join("");
    }
  }

  // One photo in a lens, tied to its place
  if (photo) {
    const [x, y] = at(placed[0]), r = big ? Math.min(width * 0.148, (height - 210) / 2.6) : width * 0.27, cx = big ? width * 0.72 : width * 0.66, cy = big ? r + 88 : r + 62;
    art += `<g><line class="leader" x1="${x}" y1="${y}" x2="${cx}" y2="${cy}"/><circle class="spot" cx="${x}" cy="${y}" r="${small ? 7 : 10}"/><g class="lens">${round("lens", cx, cy, r, clean(photo))}</g></g><text class="lab" ${small ? 'font-size="14"' : ""} x="${x + (small ? 0 : 20)}" y="${y + (small ? 24 : 36)}">${clean(map.name || "")}</text>`;
  }
  if (kind === "card" && map.lat && !rings.length && !walk.length) { const [x, y] = at(placed[0]); art += `<circle class="spot" cx="${x}" cy="${y}" r="9"/>`; }

  // A pin for every post that has a place
  if (pins && !el.querySelector(".scene-chart")) {
    const r = small ? 14 : 20, marks = pins.map((p, i) => ({ ...p, at: at(placed[i]).map((v, k) => v + i * [Math.cos(i * 2.4), Math.sin(i * 2.4)][k]) }));
    spread(marks, r * 2.1);
    const groups = Object.values(marks.reduce((all, m) => ((all[m.name] ??= []).push(m), all), {}));
    art += marks.map((m, i) => `<g class="pin" style="--i:${i}" transform="translate(${m.at})"><g><circle r="${r}"/><svg class="ic" x="${-r * 0.6}" y="${-r * 0.6}" width="${r * 1.2}" height="${r * 1.2}" viewBox="0 0 24 24">${ICONS[m.tag] || '<circle cx="12" cy="12" r="4" fill="currentColor"/>'}</svg></g></g>`).join("");
    const spots = groups.map((g) => ({ name: g[0].name, right: Math.max(...g.map((m) => m.at[0])), left: Math.min(...g.map((m) => m.at[0])), y: g.reduce((sum, m) => sum + m.at[1], 0) / g.length }));
    art += spots.map((s) => {
      const crowded = spots.some((o) => o !== s && o.right > s.right && o.left - s.right < 160 && Math.abs(o.y - s.y) < 60);
      return `<text class="lab" ${small ? 'font-size="13"' : ""} x="${crowded ? s.left - r - 10 : s.right + r + 10}" y="${s.y + 6}" text-anchor="${crowded ? "end" : "start"}">${clean(s.name || "")}</text>`;
    }).join("");
  }
  el.insertAdjacentHTML(el.querySelector(".scene-chart") ? "afterbegin" : "beforeend", `<svg class="over" viewBox="0 0 ${width} ${height}" aria-hidden="true">${art}</svg>`);
  if (el.querySelector(".scene-chart")) el.prepend(el.querySelector(".tiles"));
  el.classList.toggle("dotted", dots.length > 0);
  return ready;
}

// Draw each map once, when it is first needed
const drawn = new Map();
const need = (el) => drawn.get(el) || (drawn.set(el, drawMap(el).catch(() => {})), drawn.get(el));
const soon = new IntersectionObserver((seen) => seen.forEach((s) => { if (s.isIntersecting) { soon.unobserve(s.target); need(s.target); } }), { rootMargin: "300px" });
document.querySelectorAll(".card-map, .trip-map").forEach((el) => soon.observe(el));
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

// The front page: the newest posts take turns on the big map
const stage = document.querySelector(".stage");
if (stage) {
  const caps = [...stage.querySelectorAll(".cap")], tabs = [...stage.querySelectorAll(".strip button")];
  const scenes = new Map([...stage.querySelectorAll(".scene")].map((s) => [s.dataset.scene, s])), places = scenes.get("places");
  let current = null, turn = 0;
  const fly = async (next) => {
    const mine = ++turn;
    // Give the satellite pictures a moment, but never hold the page up
    await Promise.race([need(next), new Promise((done) => setTimeout(done, 1500))]);
    if (mine !== turn || next === current) return;
    const from = current, deeper = from && next.zoom > from.zoom + 0.3;
    current = next;
    scenes.forEach((s) => s.classList.remove("on", "leaving"));
    next.classList.add("on");
    stage.classList.toggle("busy", next.classList.contains("dotted"));
    if (!from || still) return;
    const timing = { duration: 1000, easing: "cubic-bezier(.55, 0, .25, 1)" };
    from.classList.add("leaving");
    from.style.transformOrigin = next.style.transformOrigin = narrow.matches ? "50% 60%" : "68% 62%";
    from.animate([{ transform: "none", opacity: 1 }, { transform: deeper ? "scale(3)" : "scale(.8)", opacity: 0 }], timing).onfinish = () => from.classList.remove("leaving");
    next.animate([{ transform: deeper ? "none" : "scale(2.2)", opacity: 0 }, { transform: "none", opacity: 1 }], timing);
  };
  const show = (i) => {
    caps.forEach((c, k) => (c.hidden = k !== i));
    tabs.forEach((t, k) => t.setAttribute("aria-pressed", k === i));
    if (narrow.matches) tabs[i].parentElement.scrollTo({ left: tabs[i].offsetLeft - 18, behavior: still ? "auto" : "smooth" });
    return fly(scenes.get(String(i)) || places);
  };
  let opening;
  tabs.forEach((t, i) => t.addEventListener("click", () => { clearTimeout(opening); show(i); }));
  // Open on every place in the blog, then dive to the newest post
  if (still) show(0);
  else fly(places).then(() => { if (scenes.get("0")) need(scenes.get("0")); opening = setTimeout(() => show(0), 1700); });

  // The buttons under Posts are the tags
  const entries = [...document.querySelectorAll(".entry")], chips = [...document.querySelectorAll(".chips button")];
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

// A field trip: the route grows as you scroll from stop to stop
const trip = document.querySelector(".trip-map"), list = [...document.querySelectorAll(".trip li")];
function follow() {
  const route = trip?.querySelector(".route:not(.faint)");
  if (!route) return;
  const line = innerHeight * (innerWidth <= 760 ? 0.85 : 0.6), now = list.filter((s) => s.getBoundingClientRect().top < line).at(-1)?.dataset.id;
  route.style.strokeDashoffset = 1 - (trip.share[now] ?? 0);
  trip.querySelectorAll(".num").forEach((n) => n.classList.toggle("now", n.dataset.id === now));
}
if (trip) {
  addEventListener("scroll", follow, { passive: true });
  need(trip).then(follow);
}
