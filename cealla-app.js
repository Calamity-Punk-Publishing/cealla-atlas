/* ==========================================================
   CEALLA — UNIFIED APP
   Hex map + environment index + adversary index in one embed.

   Needs, in this order on the page:
     Leaflet 1.9 (css + js), cealla-app.css, cealla-data.js,
     then this file. Mounts into <div id="cealla-app">.

   Mount options (data-attributes on #cealla-app):
     data-view="map|env|adv|city"   starting view (default map)
     data-views="city"         only mount these views (comma list);
                               one view hides the tab bar. Default: all
     data-city="ardenfell"     city the Cities view opens on
     data-atlas="/atlas"       where links to views this embed doesn't
                               mount (e.g. an environment, from a
                               city-only embed) should go
     data-cities="URL|none"    city data file; default: cealla-cities.js
                               next to this script
     data-fullpage="true"      fill the viewport below the site header
     data-offset="0"           extra px to subtract in full-page mode
     data-header="header#header"  selector for the site header to
                               measure (Squarespace 7.1 default)

   Links inside the app look like  #/map/20.13  #/env/slug  #/adv/slug
   #/city/ardenfell  #/city/ardenfell/the-unending-auction
   and can be shared — opening the page with one jumps straight there.
   ?view=env  or  ?view=adv/slug  does the same, for URL redirects.

   Data: reads cealla-data.js exactly as the Cealla Forge writes it.
   An environment's  adversaries  is a list of adversary slugs (the
   Forge writes this since the switch to slugs); older files with a
   comma-separated string of names still work. Each entry that matches
   an adversary becomes a link. Map settings live in CONFIG below, not in the data file,
   because the Data Forge rewrites that file whole on every publish.

   Namespace: window.CEALLA  (core, blocks, router, views)
   ========================================================== */
(function (W, D) {
"use strict";

var NS = W.CEALLA = W.CEALLA || {};
var DATA = W.CEALLA_DATA || null;
/* folder this script was served from — the city data file is found there */
var SCRIPT_BASE = ((D.currentScript && D.currentScript.src) || "").replace(/[^\/]*$/, "");

/* ============================================================
   CONFIG — edit map settings here. (cealla-data.js may also carry a
   map: { ... } block, but the Data Forge doesn't keep one, so
   prefer this.) linkBase comes from cealla-data.js.
   ============================================================ */
var CONFIG = {
  title: "Cealla",
  subtitle: "Field records",

  cols: 44, rows: 36, hexSize: 21,
  baseImage: "https://static1.squarespace.com/static/673f340165a71b0fc817fb27/t/6a74aa281adc2239c6292295/1786030633171/Cealla+Map+HEX+%281%29.png",
  imageOpacity: 1,
  imgW: 4961, imgH: 3508,
  fitMode: "contain",          // "contain" or "fill"
  /* hex colours — ink grid, ochre for written regions (Gazette palette) */
  gridColor: "#191517",
  gridOpacity: 0.16,
  litColor: "#896d1f",
  litOpacity: 1,
  litWeight: 2,
  litTint: 0.16,
  hoverColor: "#191517",
  mask: [],                    // [[colFrom,rowFrom,colTo,rowTo], ...]

  linkBase: "/lore/",
  cityFitMode: "fill",         // city art is portrait: start zoomed to fill
  atlasPage: "/atlas",
  linkTarget: "_self"
};

/* one table for every view — fixes the old Town / "City / Town" drift */
var KINDS = {
  city:       { label: "City",          beacon: "city" },
  town:       { label: "Town",          beacon: "town" },
  settlement: { label: "Township",      beacon: "town" },
  fangyskyll: { label: "Fangyskyll",    beacon: "town" },
  litri:      { label: "Litri Station", beacon: "town" },
  ruin:       { label: "Ruin",          beacon: null },
  wild:       { label: "Wilderness",    beacon: null },
  sea:        { label: "Open Water",    beacon: null }
};
var ENV_TYPES = ["Event", "Exploration", "Social", "Traversal"];
var ADV_TYPES = ["Bruiser", "Horde", "Leader", "Minion", "Ranged",
                 "Skulk", "Social", "Solo", "Standard", "Support"];

/* ============================================================
   HELPERS
   ============================================================ */
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function slugify(s) {
  return String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function hexLabel(c, r) { return String(c).padStart(2, "0") + "." + String(r).padStart(2, "0"); }
function el(tag, cls, html) {
  var n = D.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}
function routeLink(route, label, cls) {
  return '<a class="' + (cls || "cea-xref") + '" href="#/' + esc(route) +
         '" data-route="' + esc(route) + '">' + label + '</a>';
}
function plainText(html) { return String(html || "").replace(/<[^>]*>/g, " "); }

/* rich(): written prose (feature text, flavor, motives...) may use a little
   formatting. Everything is escaped first, then only these tags are let back
   in, with no attributes: <b> <strong> <i> <em> <br>. Tag case is ignored, so
   <b>...</B> works. Tags left open are closed and stray closing tags dropped,
   so one typo can't spill bold or italics into the rest of the page. */
var RICH_OK = { b: 1, strong: 1, i: 1, em: 1, br: 1 };
function rich(s) {
  var open = [];
  var out = esc(s).replace(/&lt;(\/?)([a-zA-Z]+)\s*\/?&gt;/g, function (m, close, tag) {
    tag = tag.toLowerCase();
    if (!RICH_OK[tag]) return m;
    if (tag === "br") return "<br>";
    if (!close) { open.push(tag); return "<" + tag + ">"; }
    var at = open.lastIndexOf(tag);
    if (at < 0) return "";
    var shut = "";
    while (open.length > at) shut += "</" + open.pop() + ">";
    return shut;
  });
  while (open.length) out += "</" + open.pop() + ">";
  return out;
}

/* ============================================================
   CORE — normalise data, build lookups, cross-references, checks
   ============================================================ */
var core = NS.core = (function () {
  var warnings = [];
  function warn(msg) { warnings.push(msg); if (W.console) console.warn("[Cealla] " + msg); }

  if (DATA) {
    if (DATA.linkBase) CONFIG.linkBase = DATA.linkBase;
    if (DATA.map && typeof DATA.map === "object") {
      Object.keys(DATA.map).forEach(function (k) { CONFIG[k] = DATA.map[k]; });
    }
  }

  var envs = DATA ? (DATA.environments || DATA.entries || []) : [];
  var advs = DATA ? (DATA.adversaries || []) : [];

  /* every record gets a stable _id for routing: its slug, or a slug of its name */
  function assignIds(list, kind) {
    var seen = {};
    list.forEach(function (e) {
      if (!e || !e.name) { warn(kind + " entry without a name skipped"); return; }
      e.name = String(e.name).trim();
      var id = e.slug || slugify(e.name);
      if (seen[id]) { warn("Duplicate " + kind + " slug \"" + id + "\" (" + e.name + ")"); id = id + "-" + (seen[id] + 1); }
      seen[id] = (seen[id] || 0) + 1;
      e._id = id;
    });
    return list.filter(function (e) { return e && e.name; });
  }
  envs = assignIds(envs, "environment");
  advs = assignIds(advs, "adversary");

  var advById = {}, advByName = {};
  advs.forEach(function (a) {
    advById[a._id] = a;
    if (a.slug) advById[a.slug] = a;
    advByName[a.name.toLowerCase()] = a;
  });
  var envById = {};
  envs.forEach(function (e) { envById[e._id] = e; });

  /* Adversary references on an environment.
     Accepts the new form   adversaries: ["slug-one", "slug-two", "Some Unstatted Thing"]
     or the old free text   adversaries: "Name One, Name Two"
     Either way, anything matching an adversary's slug or name becomes a link. */
  function advRefs(e) {
    var raw = e.adversaries;
    if (!raw) return [];
    var parts = Array.isArray(raw) ? raw : String(raw).split(/\s*[,;]\s*/);
    return parts.map(function (p) { return String(p).trim(); }).filter(Boolean).map(function (p) {
      var k = p.toLowerCase();
      /* exact slug, exact name, then a simple plural ("Tiyruuks" -> "Tiyruuk") */
      var a = advById[p] || advByName[k] ||
              advByName[k.replace(/es$/, "")] || advByName[k.replace(/s$/, "")] || null;
      return { label: a ? a.name : p, adv: a };
    });
  }

  /* reverse lookup: adversary _id -> environments that list it */
  var foundIn = {};
  envs.forEach(function (e) {
    advRefs(e).forEach(function (r) {
      if (!r.adv) return;
      (foundIn[r.adv._id] = foundIn[r.adv._id] || []);
      if (foundIn[r.adv._id].indexOf(e) === -1) foundIn[r.adv._id].push(e);
    });
  });

  /* hexes: environments with col/row inside the grid */
  var hexes = [], hexByKey = {};
  envs.forEach(function (e) {
    if (e.col == null || e.row == null) return;
    if (e.col < 0 || e.row < 0 || e.col >= CONFIG.cols || e.row >= CONFIG.rows) {
      warn(e.name + " sits at " + e.col + "," + e.row + ", outside the " + CONFIG.cols + "x" + CONFIG.rows + " grid");
      return;
    }
    var k = e.col + ":" + e.row;
    if (hexByKey[k]) { warn(e.name + " and " + hexByKey[k].name + " share hex " + hexLabel(e.col, e.row) + "; keeping " + hexByKey[k].name); return; }
    hexByKey[k] = e;
    hexes.push(e);
  });

  /* references that look like slugs but don't resolve are probably typos */
  envs.forEach(function (e) {
    advRefs(e).forEach(function (r) {
      if (!r.adv && /^[a-z0-9]+(-[a-z0-9]+)+$/.test(r.label))
        warn(e.name + " lists adversary \"" + r.label + "\" but no adversary has that slug");
    });
    if (e.kind && !KINDS[e.kind]) warn(e.name + " has unknown kind \"" + e.kind + "\"");
  });

  return {
    loaded: !!DATA, envs: envs, advs: advs, hexes: hexes,
    envById: envById, advById: advById, hexByKey: hexByKey,
    advRefs: advRefs,
    foundIn: function (a) { return foundIn[a._id] || []; },
    warnings: warnings
  };
})();

/* ============================================================
   CITIES — reads CEALLA_DATA.cities (cealla-cities.js, written by
   the City Forge) and ties each city to its environment entry.
   ============================================================ */
var cities = NS.cities = (function () {
  function list() {
    var d = W.CEALLA_DATA;
    return (d && Array.isArray(d.cities)) ? d.cities.filter(function (c) { return c && c.slug; }) : [];
  }
  function bySlug(slug) {
    var l = list();
    for (var i = 0; i < l.length; i++) if (l[i].slug === slug) return l[i];
    return null;
  }
  function samePlace(e, c) {
    if (e.slug === c.slug || e._id === c.slug) return true;
    return !!e.link && e.link.replace(/\/+$/, "").toLowerCase() === "/cities/" + c.slug;
  }
  /* the environment entry that describes a city (Ardenfell -> "ardenfell") */
  function envFor(c) {
    for (var i = 0; i < core.envs.length; i++) if (samePlace(core.envs[i], c)) return core.envs[i];
    return null;
  }
  function forEnv(e) {
    var l = list();
    for (var i = 0; i < l.length; i++) if (samePlace(e, l[i])) return l[i];
    return null;
  }
  /* The city's environment names its features by district
     ("Glasswork Hollow: Unrelenting Excellence"); match them up.
     "Arden Floating Market" matches "Floating Market: ...". */
  function districtFeature(c, d) {
    var e = envFor(c);
    if (!e || !d || !d.name) return null;
    var dn = d.name.toLowerCase().trim();
    var fs = e.features || [];
    for (var i = 0; i < fs.length; i++) {
      var full = String(fs[i].name || "");
      var cut = full.indexOf(":");
      if (cut < 1) continue;
      var pre = full.slice(0, cut).trim().toLowerCase();
      if (pre === dn || dn.slice(-(pre.length + 1)) === " " + pre || pre.slice(-(dn.length + 1)) === " " + dn)
        return { env: e, feature: fs[i], title: full.slice(cut + 1).trim() };
    }
    return null;
  }
  function load(src) {
    return new Promise(function (resolve) {
      if (list().length || !src) return resolve();
      var done = false;
      function fin() { if (!done) { done = true; resolve(); } }
      var sc = D.createElement("script");
      sc.src = src; sc.async = true; sc.onload = fin; sc.onerror = fin;
      setTimeout(fin, 4000);
      (D.head || D.body).appendChild(sc);
    });
  }
  return { list: list, bySlug: bySlug, envFor: envFor, forEnv: forEnv, districtFeature: districtFeature, load: load };
})();

/* ============================================================
   BLOCKS — the one Daggerheart stat-block renderer
   ctx: "index" or "popup"
   ============================================================ */
var blocks = NS.blocks = (function () {

  function features(list) {
    if (!list || !list.length) return "";
    return '<div class="cea-dh-feats">Features</div>' + list.map(function (f) {
      return '<p class="cea-dh-feat"><b>' + esc(f.name) +
        (f.type ? ' - <span class="cea-dh-ftype">' + esc(f.type) + '</span>' : '') +
        ':</b> ' + rich(f.text) + '</p>';
    }).join("");
  }
  function tierLine(tier, type) {
    if (tier == null && !type) return "";
    return '<div class="cea-dh-tier">' + (tier != null ? "Tier " + esc(tier) + " " : "") + esc(type || "") + '</div>';
  }
  /* Only an entry's own page (its  link, e.g. a city gazetteer page)
     gets a "Read the full entry" button. The Atlas is the index now,
     so linkBase (the old environments page) would only point back here. */
  function pageUrl(e) {
    return e.link || "";
  }
  function loreLink(e) {
    var u = pageUrl(e);
    return u ? '<a class="cea-go" href="' + esc(u) + '" target="' + esc(CONFIG.linkTarget) + '">Read the full entry</a>' : "";
  }

  function env(e, ctx) {
    var out = '<div class="cea-dh-title">' + esc(e.name) + '</div>' + tierLine(e.tier, e.envType);
    if (e.flavor) out += '<p class="cea-dh-flavor">' + rich(e.flavor) + '</p>';
    else if (e.teaser) out += '<p class="cea-dh-flavor">' + rich(e.teaser) + '</p>';
    if (e.impulses) out += '<div class="cea-dh-line"><b>Impulses:</b> ' + rich(e.impulses) + '</div>';

    var refs = core.advRefs(e);
    if (e.difficulty != null || refs.length) {
      out += '<div class="cea-dh-box">';
      if (e.difficulty != null) out += '<div><b>Difficulty:</b> ' + esc(e.difficulty) + '</div>';
      if (refs.length) out += '<div><b>Potential Adversaries:</b> ' + refs.map(function (r) {
        return r.adv ? routeLink("adv/" + r.adv._id, esc(r.label)) : esc(r.label);
      }).join(", ") + '</div>';
      out += '</div>';
    }
    out += features(e.features);
    if (e.threat) out += '<div class="cea-dh-line"><b>Threat:</b> ' + rich(e.threat) + '</div>';

    var acts = loreLink(e);
    if (ctx === "popup") acts += routeLink("env/" + e._id, "Open in index", "cea-ghost");
    else if (e.col != null && core.hexByKey[e.col + ":" + e.row] === e)
      acts += routeLink("map/" + hexLabel(e.col, e.row), "View on map", "cea-ghost");
    var city = cities.forEnv(e);
    if (city) acts += routeLink("city/" + city.slug, "City map", "cea-ghost");
    if (acts) out += '<div class="cea-actions">' + acts + '</div>';
    return out;
  }

  function adv(a) {
    var out = '<div class="cea-dh-title">' + esc(a.name) + '</div>' + tierLine(a.tier, a.advType);
    if (a.flavor) out += '<p class="cea-dh-flavor">' + rich(a.flavor) + '</p>';
    if (a.motives) out += '<div class="cea-dh-line"><b>Motives &amp; Tactics:</b> ' + rich(a.motives) + '</div>';

    var stats = [];
    if (a.difficulty != null) stats.push(["Difficulty", a.difficulty]);
    if (a.thresholds)         stats.push(["Thresholds", a.thresholds]);
    if (a.hp != null)         stats.push(["HP", a.hp]);
    if (a.stress != null)     stats.push(["Stress", a.stress]);
    if (stats.length) out += '<div class="cea-stats">' + stats.map(function (s) {
      return '<div class="cea-stat"><span>' + s[0] + '</span><b>' + esc(s[1]) + '</b></div>';
    }).join("") + '</div>';

    var rows = [];
    if (a.atk != null || a.attack) {
      var line = '<b>ATK:</b> ' + (a.atk != null ? esc(a.atk) : "—");
      if (a.attack) line += ' &nbsp;<b>' + esc(a.attack.name || "Attack") + ':</b> ' +
        esc(a.attack.range || "") + (a.attack.damage ? " | " + esc(a.attack.damage) : "");
      rows.push(line);
    }
    if (a.experience) rows.push('<b>Experience:</b> ' + rich(a.experience));
    if (rows.length) out += '<div class="cea-dh-box">' + rows.map(function (r) { return '<div>' + r + '</div>'; }).join("") + '</div>';

    if (a.location) out += '<div class="cea-dh-line"><b>Where it is found:</b> ' + rich(a.location) + '</div>';
    out += features(a.features);

    var homes = core.foundIn(a);
    if (homes.length) {
      out += '<div class="cea-dh-feats">Appears in</div><div class="cea-dh-line cea-xref-list">' +
        homes.map(function (e) {
          var onMap = e.col != null && core.hexByKey[e.col + ":" + e.row] === e;
          return '<span>' + routeLink("env/" + e._id, esc(e.name)) +
            (onMap ? '<small>' + routeLink("map/" + hexLabel(e.col, e.row), hexLabel(e.col, e.row)) + '</small>' : '') +
            '</span>';
        }).join("") + '</div>';
    }
    var acts = loreLink(a);
    if (acts) out += '<div class="cea-actions">' + acts + '</div>';
    return out;
  }

  return { env: env, adv: adv };
})();

/* ============================================================
   INDEX — one factory builds both the environment and adversary
   lists. Rows are built once; filters only hide/show them, so open
   entries stay open while you type.
   ============================================================ */
function createIndex(o) {
  var root = el("div", "cea-ix");
  var inner = el("div", "cea-ix-inner");
  root.appendChild(inner);
  inner.appendChild(el("div", "cea-ix-head", "<h2>" + o.title + "</h2><p>" + o.sub + "</p>"));

  var controls = el("div", "cea-controls");
  var search = el("input", "cea-search");
  search.type = "search"; search.placeholder = o.placeholder; search.autocomplete = "off";
  search.setAttribute("aria-label", o.placeholder);
  var tierRow = el("div", "cea-filter-row", '<span class="cea-filter-label">Tier</span>');
  var typeRow = el("div", "cea-filter-row", '<span class="cea-filter-label">Type</span>');
  var count = el("span", "cea-count");
  controls.appendChild(search); controls.appendChild(tierRow); controls.appendChild(typeRow);
  inner.appendChild(controls);
  var list = el("div", "cea-list");
  inner.appendChild(list);

  var q = "", tierF = 0, typeF = "";
  var items = o.items.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
  var rows = {};

  if (!items.length) {
    list.innerHTML = '<div class="cea-empty">' + (core.loaded ? "Nothing written yet" : "Data file failed to load") + '</div>';
  }

  items.forEach(function (e) {
    var item = el("div", "cea-item");
    item.setAttribute("data-id", e._id);
    var btn = el("button", "cea-row",
      '<span class="cea-row-name">' + esc(e.name) + '</span>' + o.badges(e) + '<span class="cea-chev"></span>');
    btn.type = "button";
    btn.setAttribute("aria-expanded", "false");
    var body = el("div", "cea-body", '<div class="cea-body-inner"><div class="cea-block-wrap">' + o.block(e) + '</div></div>');
    item.appendChild(btn); item.appendChild(body);
    list.appendChild(item);
    var hay = (e.name + " " + plainText(o.haystack(e)) + " " +
      (e.features || []).map(function (f) { return f.name + " " + plainText(f.text); }).join(" ")).toLowerCase();
    rows[e._id] = { e: e, item: item, btn: btn, hay: hay };

    btn.addEventListener("click", function () {
      var open = setOpen(e._id, !item.classList.contains("is-open"));
      if (o.onToggle) o.onToggle(e, open);
    });
  });

  function setOpen(id, open) {
    var r = rows[id]; if (!r) return false;
    r.item.classList.toggle("is-open", open);
    r.btn.setAttribute("aria-expanded", open ? "true" : "false");
    return open;
  }

  function apply() {
    var shown = 0;
    items.forEach(function (e) {
      var ok = (!tierF || e.tier === tierF) &&
               (!typeF || e[o.typeKey] === typeF) &&
               (!q || rows[e._id].hay.indexOf(q) > -1);
      rows[e._id].item.hidden = !ok;
      if (ok) shown++;
    });
    count.textContent = shown + " of " + items.length + " entries";
    var none = list.querySelector(".cea-empty.is-filter");
    if (!shown && items.length && !none) list.appendChild(el("div", "cea-empty is-filter", "No entries match"));
    if ((shown || !items.length) && none) none.remove();
  }

  function chip(label, on, fn) {
    var b = el("button", "cea-chip" + (on ? " is-on" : ""));
    b.type = "button"; b.textContent = label;
    b.addEventListener("click", fn);
    return b;
  }
  function chips() {
    [].slice.call(tierRow.querySelectorAll(".cea-chip")).forEach(function (c) { c.remove(); });
    [].slice.call(typeRow.querySelectorAll(".cea-chip")).forEach(function (c) { c.remove(); });
    tierRow.appendChild(chip("All", tierF === 0, function () { tierF = 0; chips(); apply(); }));
    [1, 2, 3, 4].forEach(function (t) {
      tierRow.appendChild(chip("Tier " + t, tierF === t, function () { tierF = t; chips(); apply(); }));
    });
    typeRow.appendChild(chip("All", typeF === "", function () { typeF = ""; chips(); apply(); }));
    o.types.forEach(function (t) {
      typeRow.appendChild(chip(t, typeF === t, function () { typeF = t; chips(); apply(); }));
    });
    typeRow.appendChild(count);
  }

  search.addEventListener("input", function () { q = search.value.trim().toLowerCase(); apply(); });
  chips(); apply();

  /* open one entry by id — clears filters if they're hiding it */
  function focus(id) {
    var r = rows[id];
    if (!r) return false;
    if (r.item.hidden) { q = ""; search.value = ""; tierF = 0; typeF = ""; chips(); apply(); }
    setOpen(id, true);
    r.item.classList.remove("is-flash"); void r.item.offsetWidth; r.item.classList.add("is-flash");
    setTimeout(function () {
      var top = r.item.offsetTop - 12;   /* .cea-ix is the offsetParent */
      root.scrollTo ? root.scrollTo({ top: top, behavior: "smooth" }) : (root.scrollTop = top);
    }, 30);
    return true;
  }

  return { el: root, focus: focus, count: items.length };
}

/* ============================================================
   MAP — the hex survey. Built the first time the tab is shown,
   because Leaflet can't measure a hidden container.
   ============================================================ */
function createMapView(app) {
  var root = el("div", "cea-mapview is-collapsed");
  root.innerHTML =
    '<div class="cea-canvas"><div class="cea-map"></div></div>' +
    '<aside class="cea-panel"><div class="cea-panel-inner">' +
      '<div class="cea-panel-head">' +
        '<p class="cea-eyebrow">Charted</p>' +
        '<p class="cea-bigcount"><em data-r="done">0</em> / <span data-r="total">0</span><small>regions written</small></p>' +
        '<div class="cea-bar"><i data-r="bar" style="width:0%"></i></div>' +
        '<input class="cea-search is-slim" type="search" placeholder="Find a region or settlement" aria-label="Find a region or settlement">' +
      '</div>' +
      '<div class="cea-scroll">' +
        '<div class="cea-group" data-r="results"></div>' +
        '<div class="cea-group"><p class="cea-eyebrow">Legend</p>' +
          '<div class="cea-key is-lit"><i></i>Written &mdash; entry available</div>' +
          '<div class="cea-key is-quiet"><i></i>Not yet written</div></div>' +
        '<div class="cea-group"><p class="cea-eyebrow">Display</p>' +
          '<label class="cea-toggle"><input type="checkbox" data-r="written"> Written regions only</label>' +
          '<label class="cea-toggle"><input type="checkbox" data-r="nogrid"> Hide the grid</label></div>' +
      '</div>' +
    '</div></aside>';

  function $(r) { return root.querySelector('[data-r="' + r + '"]'); }
  var mapEl = root.querySelector(".cea-map");
  var map = null, shapes = {}, fitMap = function () {}, built = false;

  var S = CONFIG.hexSize, SQ3 = Math.sqrt(3);
  function masked(c, r) { return (CONFIG.mask || []).some(function (m) { return c >= m[0] && c <= m[2] && r >= m[1] && r <= m[3]; }); }
  var totalHexes = 0;
  for (var rr = 0; rr < CONFIG.rows; rr++) for (var cc = 0; cc < CONFIG.cols; cc++) if (!masked(cc, rr)) totalHexes++;
  var done = core.hexes.length;

  $("done").textContent = done;
  $("total").textContent = totalHexes;
  $("bar").style.width = (totalHexes ? Math.round(done / totalHexes * 100) : 0) + "%";

  function build() {
    if (built) return;
    built = true;
    if (!W.L) {
      root.querySelector(".cea-canvas").appendChild(el("div", "cea-nomap", "Map library failed to load"));
      return;
    }
    var L = W.L;
    function axial(col, row) { return { q: col - ((row - (row & 1)) / 2), r: row }; }
    function center(q, r) { return { x: S * SQ3 * (q + r / 2), y: S * 1.5 * r }; }
    function corners(cx, cy) {
      var pts = [];
      for (var i = 0; i < 6; i++) {
        var a = Math.PI / 180 * (60 * i - 30);
        pts.push([-(cy + S * Math.sin(a)), cx + S * Math.cos(a)]);
      }
      return pts;
    }

    map = L.map(mapEl, { crs: L.CRS.Simple, minZoom: -2.5, maxZoom: 1.5, zoomSnap: 0.25,
                         attributionControl: false, zoomControl: true });
    map.zoomControl.setPosition("bottomright");

    var gw = S * SQ3 * (CONFIG.cols + 0.5), gh = S * (1.5 * CONFIG.rows + 0.5);
    var x0 = -S * SQ3 * 0.5, y0 = -S;
    var bounds = L.latLngBounds([-(y0 + gh), x0], [-y0, x0 + gw]);
    if (CONFIG.baseImage) L.imageOverlay(CONFIG.baseImage, bounds, { opacity: CONFIG.imageOpacity }).addTo(map);

    fitMap = function () {
      if (CONFIG.fitMode === "fill") map.setView(bounds.getCenter(), map.getBoundsZoom(bounds, true));
      else map.fitBounds(bounds);
    };
    fitMap();
    map.setMaxBounds(bounds.pad(0.25));

    var gridRenderer = L.canvas({ padding: 0.6 });
    map.createPane("ceaLit");
    map.getPane("ceaLit").style.zIndex = 450;
    var beaconLayer = L.layerGroup().addTo(map);

    function style(charted) {
      return charted
        ? { color: CONFIG.litColor, weight: CONFIG.litWeight, opacity: CONFIG.litOpacity, fillColor: CONFIG.litColor, fillOpacity: CONFIG.litTint }
        : { color: CONFIG.gridColor, weight: 1, opacity: CONFIG.gridOpacity, fillColor: CONFIG.gridColor, fillOpacity: 0 };
    }
    function popup(col, row, e) {
      var meta = '<div class="cea-pop-meta"><span>Region ' + hexLabel(col, row) + '</span><span>' +
        (e ? (KINDS[e.kind] ? KINDS[e.kind].label : "Field record") : "No data") + '</span></div>';
      if (!e) return '<div class="cea-pop">' + meta + '<h4>Uncharted</h4>' +
        '<p>No survey has been written for this region yet.</p><div class="cea-locked">Survey pending</div></div>';
      return '<div class="cea-pop">' + meta + blocks.env(e, "popup") + '</div>';
    }

    for (var row = 0; row < CONFIG.rows; row++) {
      for (var col = 0; col < CONFIG.cols; col++) {
        if (masked(col, row)) continue;
        (function (col, row) {
          var e = core.hexByKey[col + ":" + row] || null;
          var a = axial(col, row), c = center(a.q, a.r);
          var opts = style(!!e);
          if (e) { opts.className = "cea-lit"; opts.pane = "ceaLit"; } else { opts.renderer = gridRenderer; }
          var poly = L.polygon(corners(c.x, c.y), opts);
          poly.on("mouseover", function () { this.setStyle({ color: e ? CONFIG.litColor : CONFIG.hoverColor, weight: 2, opacity: 1 }); this.bringToFront(); });
          poly.on("mouseout", function () { this.setStyle(style(!!e)); });
          /* popups for the ~1,500 empty hexes are built only when clicked */
          poly.bindPopup(function () { return popup(col, row, e); }, { autoPanPadding: [30, 30], maxWidth: 340 });
          poly.on("popupopen", function () {
            if (e) app.router.replace("map/" + hexLabel(col, row));
          });
          poly.addTo(map);
          shapes[col + ":" + row] = { poly: poly, latlng: L.latLng(-c.y, c.x) };

          var beacon = e && KINDS[e.kind] ? KINDS[e.kind].beacon : null;
          if (beacon) {
            var bx = c.x, by = c.y;
            if (e.px != null && e.py != null && CONFIG.imgW && CONFIG.imgH) {
              bx = x0 + (e.px / CONFIG.imgW) * gw;
              by = y0 + (e.py / CONFIG.imgH) * gh;
            }
            L.marker([-by, bx], { interactive: false, icon: L.divIcon({ className: "",
              html: '<div class="cea-beacon' + (beacon === "town" ? " is-town" : "") + '"><i></i></div>', iconSize: [0, 0] })
            }).addTo(beaconLayer);
          }
        })(col, row);
      }
    }

    var writtenOnly = false, gridOn = true;
    function applyVisibility() {
      var gridEl = gridRenderer._container, litEl = map.getPane("ceaLit");
      if (gridEl) gridEl.style.display = (gridOn && !writtenOnly) ? "" : "none";
      if (litEl) litEl.style.display = gridOn ? "" : "none";
      if (gridOn) beaconLayer.addTo(map); else map.removeLayer(beaconLayer);
    }
    $("written").addEventListener("change", function (ev) { writtenOnly = ev.target.checked; applyVisibility(); });
    $("nogrid").addEventListener("change", function (ev) { gridOn = !ev.target.checked; applyVisibility(); });

    var fitTimer;
    W.addEventListener("resize", function () {
      if (!app.isView("map")) return;
      clearTimeout(fitTimer);
      fitTimer = setTimeout(function () { map.invalidateSize(); fitMap(); }, 180);
    });

    /* keep the map sized while the side panel slides */
    var slideTimer;
    root.addEventListener("transitionstart", function (ev) {
      if (ev.target !== root) return;
      clearInterval(slideTimer);
      slideTimer = setInterval(function () { map.invalidateSize({ animate: false }); }, 40);
    });
    root.addEventListener("transitionend", function (ev) {
      if (ev.target !== root) return;
      clearInterval(slideTimer);
      map.invalidateSize({ animate: false });
    });
  }

  /* side-panel list */
  var results = $("results");
  function renderList(term) {
    term = (term || "").trim().toLowerCase();
    var pool = core.hexes.filter(function (e) { return !term || e.name.toLowerCase().indexOf(term) > -1; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!pool.length) {
      results.innerHTML = term
        ? '<p class="cea-eyebrow">No match</p><p class="cea-empty-note">Nothing written under that name yet.</p>'
        : '<p class="cea-eyebrow">Written regions</p><p class="cea-empty-note">None yet. Give an environment a col/row and it appears here.</p>';
      return;
    }
    results.innerHTML = '<p class="cea-eyebrow">' + (term ? pool.length + " match" + (pool.length > 1 ? "es" : "") : "Written regions") + '</p>' +
      pool.map(function (e) {
        return '<button type="button" class="cea-hit" data-route="map/' + hexLabel(e.col, e.row) + '">' + esc(e.name) +
          '<u>' + hexLabel(e.col, e.row) + ' &middot; ' + (KINDS[e.kind] ? KINDS[e.kind].label : "region") + '</u></button>';
      }).join("");
  }
  root.querySelector(".cea-search").addEventListener("input", function (ev) { renderList(ev.target.value); });
  renderList("");

  return {
    el: root, done: done, total: totalHexes,
    show: function () {
      if (!built) { build(); return; }
      if (map) map.invalidateSize({ animate: false });
    },
    focus: function (col, row) {
      var s = shapes[col + ":" + row];
      if (!s) return false;
      /* jump without animation so the popup's auto-pan can run;
         panning and opening at the same time left tall popups clipped */
      map.setView(s.latlng, Math.max(map.getZoom(), -0.25), { animate: false });
      s.poly.openPopup();
      return true;
    },
    setPanel: function (open) {
      root.classList.toggle("is-collapsed", !open);
      if (open) setTimeout(function () { root.querySelector(".cea-search").focus({ preventScroll: true }); }, 320);
    },
    panelOpen: function () { return !root.classList.contains("is-collapsed"); }
  };
}

/* ============================================================
   CITY — a city's map with its locales, grouped by district.
   Same contract as the old city widget: data from cealla-cities.js,
   a locale's own link wins, then its district's page, then a
   "write-up pending" stub. Built the first time it's shown.
   ============================================================ */
function createCityView(app, startCity) {
  var root = el("div", "cea-mapview cea-cityview");
  if (W.innerWidth < 900) root.classList.add("is-collapsed");
  root.innerHTML =
    '<div class="cea-canvas"></div>' +
    '<aside class="cea-panel"><div class="cea-panel-inner">' +
      '<div class="cea-panel-head" data-r="head"></div>' +
      '<div class="cea-scroll"><div class="cea-group" data-r="results"></div></div>' +
    '</div></aside>';
  function $(r) { return root.querySelector('[data-r="' + r + '"]'); }
  var canvas = root.querySelector(".cea-canvas");
  var map = null, city = null, marks = {}, districts = {}, order = [], fit = function () {}, bounds = null;

  function normLink(u) { return /^(\/|https?:\/\/|#)/.test(u) ? u : "/" + u; }
  function destination(p) {
    if (p.link) return normLink(p.link);
    var d = p.district && districts[p.district];
    return (d && d.link) ? normLink(d.link) : null;
  }

  function card(p, key) {
    var d = p.district && districts[p.district];
    var out = '<div class="cea-pop">' +
      '<div class="cea-pop-meta"><span>' + esc(d ? d.name : city.name) + '</span><span>' + esc(p.locType || "Locale") + '</span></div>' +
      '<div class="cea-dh-title">' + esc(p.name) + '</div>';
    if (p.flavor) out += '<p class="cea-dh-flavor">' + rich(p.flavor) + '</p>';
    var df = d && cities.districtFeature(city, d);
    if (df) out += '<div class="cea-dh-line"><b>Neighborhood feature:</b> ' +
      routeLink("env/" + df.env._id, esc(df.title || df.feature.name)) +
      (df.feature.type ? ' <span class="cea-dh-ftype">(' + esc(df.feature.type) + ')</span>' : '') + '</div>';
    var dest = destination(p);
    out += '<div class="cea-actions">' + (dest
      ? '<a class="cea-go" href="' + esc(dest) + '" target="' + esc(CONFIG.linkTarget) + '">' + (d ? "Read about " + esc(d.name) : "Read the full write-up") + '</a>'
      : '<div class="cea-locked">Write-up pending</div>') + '</div></div>';
    return out;
  }

  function renderHead() {
    var all = cities.list();
    var env = cities.envFor(city);
    var n = Object.keys(marks).length;
    $("head").innerHTML =
      '<p class="cea-eyebrow">A Cealla Gazetteer</p>' +
      '<p class="cea-bigcount cea-cityname">' + esc(city.name) + '<small>' + n + ' locale' + (n === 1 ? '' : 's') + ' marked</small></p>' +
      (env ? '<p class="cea-city-env">' + routeLink("env/" + env._id, "The " + esc(city.name) + " environment") +
        (env.col != null && core.hexByKey[env.col + ":" + env.row] === env ? ' &middot; ' + routeLink("map/" + hexLabel(env.col, env.row), "On the world map") : '') + '</p>' : '') +
      (all.length > 1 ? '<select class="cea-search is-slim" data-r="pick" aria-label="Choose a city">' +
        all.map(function (c) { return '<option value="' + esc(c.slug) + '"' + (c === city ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join("") +
        '</select>' : '') +
      '<input class="cea-search is-slim" data-r="q" type="search" placeholder="Find a locale" aria-label="Find a locale" autocomplete="off">';
    var pick = $("pick");
    if (pick) pick.addEventListener("change", function () { app.router.go("city/" + pick.value); });
    $("q").addEventListener("input", function (ev) { renderList(ev.target.value); });
  }

  function renderList(term) {
    term = (term || "").trim().toLowerCase();
    var groups = {}, has = false;
    Object.keys(marks).forEach(function (k) {
      var m = marks[k], p = m.poi, d = p.district && districts[p.district];
      var hay = (p.name + " " + (p.locType || "") + " " + (d ? d.name : "") + " " + plainText(p.flavor)).toLowerCase();
      if (term && hay.indexOf(term) === -1) return;
      var g = d ? p.district : "";
      (groups[g] = groups[g] || []).push({ key: k, m: m });
      has = true;
    });
    var res = $("results");
    if (!has) {
      res.innerHTML = '<p class="cea-empty-note">' + (term ? 'Nothing marked under that name.' :
        'No locales marked yet. Add this city’s locales in the City Forge and publish, and they appear here.') + '</p>';
      return;
    }
    var seq = order.filter(function (s) { return groups[s]; });
    if (groups[""]) seq.push("");
    res.innerHTML = seq.map(function (g) {
      var d = g ? districts[g] : null;
      var df = d && cities.districtFeature(city, d);
      var items = groups[g].sort(function (a, b) { return a.m.order - b.m.order; });
      return '<div class="cea-district"><span>' + esc(d ? d.name : (order.length ? "Elsewhere" : city.name)) + '</span>' +
        (d && d.link ? '<a class="cea-xref" href="' + esc(normLink(d.link)) + '" target="' + esc(CONFIG.linkTarget) + '">Store page</a>' : '') +
        (df ? routeLink("env/" + df.env._id, "Feature") : '') + '</div>' +
        items.map(function (x) {
          return '<button type="button" class="cea-hit" data-route="city/' + esc(city.slug) + '/' + esc(x.key) + '">' + x.m.poi.name +
            '<u>' + esc(x.m.poi.locType || "Locale") + '</u></button>';
        }).join("");
    }).join("");
  }

  function build(c) {
    city = c; marks = {}; districts = {}; order = [];
    (c.districts || []).forEach(function (d) { if (d && d.slug) { districts[d.slug] = d; order.push(d.slug); } });
    if (map) { map.remove(); map = null; }
    canvas.innerHTML = '<div class="cea-map"></div>';
    if (!W.L) { canvas.appendChild(el("div", "cea-nomap", "Map library failed to load")); renderHead(); renderList(""); return; }
    var L = W.L, w = c.w || 2500, h = c.h || 3233;
    map = L.map(canvas.firstChild, { crs: L.CRS.Simple, attributionControl: false, zoomControl: true,
                                     zoomSnap: 0.25, zoomDelta: 0.5, minZoom: -6, maxZoom: 1.5 });
    map.zoomControl.setPosition("bottomright");
    bounds = L.latLngBounds([[0, 0], [-h, w]]);
    if (c.image) L.imageOverlay(c.image, bounds).addTo(map);
    map.setMaxBounds(bounds.pad(0.25));
    fit = function () {
      var contain = map.getBoundsZoom(bounds, false);
      map.setMinZoom(contain);
      map.setView(bounds.getCenter(), CONFIG.cityFitMode === "fill" ? map.getBoundsZoom(bounds, true) : contain, { animate: false });
    };
    fit();
    (c.pois || []).forEach(function (p, i) {
      if (p.x == null || p.y == null) return;
      var key = p.slug || ("poi-" + (i + 1));
      var ll = L.latLng(-p.y, p.x);
      var mk = L.marker(ll, { icon: L.divIcon({ className: "", html: '<div class="cea-pin"></div>',
        iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8] }) });
      mk.bindTooltip(esc(p.name), { direction: "top", offset: [0, -9], className: "cea-tip" });
      mk.bindPopup(function () { return card(p, key); }, { autoPanPadding: [30, 30], maxWidth: 340 });
      mk.on("popupopen", function () { app.router.replace("city/" + c.slug + "/" + key); });
      mk.addTo(map);
      marks[key] = { poi: p, marker: mk, latlng: ll, order: i };
    });
    renderHead();
    renderList("");
  }

  var slideTimer;
  root.addEventListener("transitionstart", function (ev) {
    if (ev.target !== root || !map) return;
    clearInterval(slideTimer);
    slideTimer = setInterval(function () { map.invalidateSize({ animate: false }); }, 40);
  });
  root.addEventListener("transitionend", function (ev) {
    if (ev.target !== root || !map) return;
    clearInterval(slideTimer);
    map.invalidateSize({ animate: false });
    map.setMinZoom(map.getBoundsZoom(bounds, false));
  });
  W.addEventListener("resize", function () {
    if (!map || !app.isView("city")) return;
    map.invalidateSize({ animate: false });
    map.setMinZoom(map.getBoundsZoom(bounds, false));
  });

  return {
    el: root,
    count: function () { return Object.keys(marks).length; },
    cityName: function () { return city ? city.name : ""; },
    /* id: "ardenfell" or "ardenfell/the-unending-auction" */
    show: function (id) {
      var parts = (id || "").split("/");
      var c = cities.bySlug(parts[0]) || (city || cities.bySlug(startCity) || cities.list()[0]);
      if (!c) { canvas.innerHTML = '<div class="cea-nomap">No city data published yet</div>'; return; }
      if (c !== city) build(c);
      else if (map) map.invalidateSize({ animate: false });
      var key = parts[1];
      if (key && marks[key] && map) {
        var m = marks[key];
        setTimeout(function () {
          map.setView(m.latlng, Math.max(map.getZoom(), 0), { animate: false });
          m.marker.openPopup();
        }, 60);
      }
    },
    hasPoi: function (key) { return !!marks[key]; },
    setPanel: function (open) { root.classList.toggle("is-collapsed", !open); },
    panelOpen: function () { return !root.classList.contains("is-collapsed"); }
  };
}

/* ============================================================
   APP — shell, tabs, router, full-page sizing
   ============================================================ */
function mount(host) {
  if (host.__cealla) return host.__cealla;
  var app = {};
  host.classList.add("cea");
  host.innerHTML = "";

  /* which views this embed carries */
  var ALL = ["map", "env", "adv"];
  if (cities.list().length) ALL.push("city");
  var want = (host.getAttribute("data-views") || "").split(",").map(function (v) { return v.trim(); }).filter(Boolean);
  var VIEWS = want.length ? ALL.filter(function (v) { return want.indexOf(v) > -1; }) : ALL;
  if (!VIEWS.length) VIEWS = ["map"];
  var single = VIEWS.length === 1;
  var atlas = host.getAttribute("data-atlas") || CONFIG.atlasPage;
  var startCity = host.getAttribute("data-city") || "";
  if (single) host.classList.add("is-single", "is-single-" + VIEWS[0]);

  var TAB = {
    map: function () { return 'Map'; },
    env: function () { return 'Environments<sup>' + core.envs.length + '</sup>'; },
    adv: function () { return 'Adversaries<sup>' + core.advs.length + '</sup>'; },
    city: function () { var n = cities.list().length; return (n === 1 ? esc(cities.list()[0].name) : 'Cities<sup>' + n + '</sup>'); }
  };

  /* ---- header ---- */
  var head = el("header", "cea-head");
  var firstCity = cities.bySlug(startCity) || cities.list()[0];
  var title = single && VIEWS[0] === "city" && firstCity ? firstCity.name : CONFIG.title;
  var subtitle = single && VIEWS[0] === "city" ? "A Cealla Gazetteer" : CONFIG.subtitle;
  head.innerHTML =
    '<div class="cea-title"><b>' + esc(title) + '</b><span>' + esc(subtitle) + '</span></div>' +
    (single ? '' : '<nav class="cea-tabs" role="tablist">' + VIEWS.map(function (v) {
      return '<button type="button" class="cea-tab" role="tab" data-route="' + v + '">' + TAB[v]() + '</button>';
    }).join("") + '</nav>') +
    '<div class="cea-head-right">' +
      '<span class="cea-head-count"></span>' +
      '<button type="button" class="cea-btn cea-paneltab" aria-expanded="false" hidden>' +
        '<svg width="9" height="11" viewBox="0 0 9 11" aria-hidden="true"><path d="M7 1 2 5.5 7 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '<span>Survey log</span></button>' +
    '</div>';
  host.appendChild(head);
  var views = el("div", "cea-views");
  host.appendChild(views);
  var panelBtn = head.querySelector(".cea-paneltab");
  var headCount = head.querySelector(".cea-head-count");

  /* ---- router ---- */
  var current = null;
  function parse(h) {
    var m = /^#\/(map|env|adv|city)(?:\/(.+))?$/.exec(h || "");
    return m ? { view: m[1], id: m[2] ? decodeURIComponent(m[2]) : null } : null;
  }
  app.router = {
    go: function (route, push) {
      var r = parse("#/" + route); if (!r) return;
      /* a view this embed doesn't carry lives on the Atlas page */
      if (VIEWS.indexOf(r.view) === -1) { if (atlas) W.location.href = atlas + "#/" + route; return; }
      show(r.view, r.id);
      if (push !== false && location.hash !== "#/" + route) history.pushState(null, "", "#/" + route);
    },
    replace: function (route) {
      if (location.hash !== "#/" + route) history.replaceState(null, "", "#/" + route);
    }
  };
  app.isView = function (v) { return current === v; };

  /* ---- views (maps built lazily on first show) ---- */
  var mapView = VIEWS.indexOf("map") > -1 ? createMapView(app) : null;
  var cityView = VIEWS.indexOf("city") > -1 ? createCityView(app, startCity) : null;
  var envIndex = VIEWS.indexOf("env") > -1 ? createIndex({
    title: "Environments of " + esc(CONFIG.title), sub: "Field Records",
    placeholder: "Search by name, adversary, or feature…",
    items: core.envs, types: ENV_TYPES, typeKey: "envType",
    badges: function (e) {
      return (e.tier != null ? '<span class="cea-badge tier">Tier ' + esc(e.tier) + '</span>' : '') +
        (e.envType ? '<span class="cea-badge type">' + esc(e.envType) + '</span>' : '') +
        (KINDS[e.kind] ? '<span class="cea-badge kind">' + KINDS[e.kind].label + '</span>' : '');
    },
    haystack: function (e) {
      return [e.flavor, e.impulses, core.advRefs(e).map(function (r) { return r.label; }).join(" ")].join(" ");
    },
    block: function (e) { return blocks.env(e, "index"); },
    onToggle: function (e, open) { app.router.replace(open ? "env/" + e._id : "env"); }
  }) : null;
  var advIndex = VIEWS.indexOf("adv") > -1 ? createIndex({
    title: "Adversaries of " + esc(CONFIG.title), sub: "Field Records",
    placeholder: "Search by name, motive, or feature…",
    items: core.advs, types: ADV_TYPES, typeKey: "advType",
    badges: function (a) {
      return (a.tier != null ? '<span class="cea-badge tier">Tier ' + esc(a.tier) + '</span>' : '') +
        (a.advType ? '<span class="cea-badge type">' + esc(a.advType) + '</span>' : '');
    },
    haystack: function (a) {
      return [a.flavor, a.motives, a.experience, a.advType, a.location, a.attack && a.attack.name].join(" ");
    },
    block: function (a) { return blocks.adv(a); },
    onToggle: function (a, open) { app.router.replace(open ? "adv/" + a._id : "adv"); }
  }) : null;
  var VIEW_OBJ = { map: mapView, env: envIndex, adv: advIndex, city: cityView };

  var panes = {};
  VIEWS.forEach(function (name) {
    var v = el("section", "cea-view");
    v.setAttribute("data-view", name);
    v.appendChild(VIEW_OBJ[name].el);
    views.appendChild(v);
    panes[name] = v;
  });

  function panelView() { return current === "map" ? mapView : current === "city" ? cityView : null; }
  function syncPanelBtn() {
    var pv = panelView();
    panelBtn.hidden = !pv;
    if (!pv) return;
    panelBtn.querySelector("span").textContent = current === "city" ? "Legend" : "Survey log";
    var open = pv.panelOpen();
    host.classList.toggle("map-collapsed", !open);
    panelBtn.setAttribute("aria-expanded", String(open));
  }

  function show(view, id) {
    if (VIEWS.indexOf(view) === -1) view = VIEWS[0];
    current = view;
    VIEWS.forEach(function (v) { panes[v].classList.toggle("is-on", v === view); });
    [].slice.call(head.querySelectorAll(".cea-tab")).forEach(function (t) {
      var on = t.getAttribute("data-route") === view;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });

    if (view === "map") {
      mapView.show();
      if (id) {
        var m = /^(\d+)\.(\d+)$/.exec(id);
        if (m) setTimeout(function () { mapView.focus(+m[1], +m[2]); }, 60);
      }
    } else if (view === "city") {
      cityView.show(id || startCity);
    } else if (id) {
      (view === "env" ? envIndex : advIndex).focus(id);
    }

    headCount.innerHTML = view === "map"
      ? '<em>' + mapView.done + '</em> / ' + mapView.total + ' charted'
      : view === "env" ? '<em>' + core.envs.length + '</em> environments'
      : view === "adv" ? '<em>' + core.advs.length + '</em> adversaries'
      : '<em>' + cityView.count() + '</em> locales marked';
    if (single && view === "city") head.querySelector(".cea-title b").textContent = cityView.cityName() || title;
    syncPanelBtn();
  }

  /* one delegated handler for every in-app link: tabs, cross-refs,
     panel lists, popups. Capture phase so Leaflet can't swallow it. */
  host.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("[data-route]");
    if (!t || !host.contains(t)) return;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;   // let new-tab clicks through
    ev.preventDefault();
    ev.stopPropagation();
    app.router.go(t.getAttribute("data-route"));
  }, true);

  panelBtn.addEventListener("click", function () {
    var pv = panelView(); if (!pv) return;
    pv.setPanel(!pv.panelOpen());
    syncPanelBtn();
  });

  /* Links from the retired pages carry a bare #slug: /environments#jhess
     and /adversaries#tiyruuk redirect to /atlas?view=env / ?view=adv with
     the #slug kept, and /world-map#... to /atlas. Work out what it names:
     an environment, an adversary, a hex (20.13) or a city locale. */
  function legacyHash(h) {
    var qv = /[?&]view=([a-z]+)/.exec(location.search);
    var hint = qv ? qv[1] : "";
    var env = core.envById[h], adv = core.advById[h];
    var hex = /^\d+\.\d+$/.test(h) ? h : (env && env.col != null && core.hexByKey[env.col + ":" + env.row] === env ? hexLabel(env.col, env.row) : "");
    var c = cities.bySlug(startCity) || cities.list()[0];
    var tries = {
      env: env && VIEWS.indexOf("env") > -1 ? { view: "env", id: env._id } : null,
      adv: adv && VIEWS.indexOf("adv") > -1 ? { view: "adv", id: adv._id } : null,
      map: hex && VIEWS.indexOf("map") > -1 ? { view: "map", id: hex } : null,
      city: c && cityView && (c.pois || []).some(function (p, i) { return (p.slug || ("poi-" + (i + 1))) === h; })
            ? { view: "city", id: c.slug + "/" + h } : null
    };
    var order = hint === "map" ? ["map", "env", "adv", "city"]
              : hint === "adv" ? ["adv", "env", "map", "city"]
              : hint === "city" || (VIEWS.length === 1 && VIEWS[0] === "city") ? ["city"]
              : ["env", "adv", "map", "city"];
    for (var i = 0; i < order.length; i++) if (tries[order[i]]) return tries[order[i]];
    return null;
  }

  /* #/env/slug wins; otherwise ?view=env/slug (for URL redirects, which
     Squarespace may not let carry a #); a bare #locale-slug on a city
     embed opens that locale (the old city widget's links); otherwise
     data-view */
  function fromLocation() {
    var r = parse(location.hash);
    if (!r && /^#[^\/]/.test(location.hash)) r = legacyHash(decodeURIComponent(location.hash.slice(1)));
    if (!r && !current) {
      var qv = /[?&]view=([^&#]+)/.exec(location.search);
      if (qv) r = parse("#/" + decodeURIComponent(qv[1]));
    }
    if (r && VIEWS.indexOf(r.view) > -1) show(r.view, r.id);
    else if (!current) show(host.getAttribute("data-view") || VIEWS[0]);
  }
  W.addEventListener("popstate", fromLocation);
  W.addEventListener("hashchange", fromLocation);

  /* ---- full-page sizing ---- */
  if (host.getAttribute("data-fullpage") === "true") {
    host.classList.add("is-full");
    var sel = host.getAttribute("data-header") || "header#header";
    var extra = parseInt(host.getAttribute("data-offset") || "0", 10) || 0;
    var size = function () {
      var hdr = D.querySelector(sel);
      var h = hdr ? hdr.getBoundingClientRect().height : 0;
      /* Squarespace often floats the header over the first section
         (position absolute/fixed). Push the app down by any overlap so
         its own title bar isn't hidden underneath. */
      var overlap = 0;
      if (hdr && /^(absolute|fixed)$/.test(W.getComputedStyle(hdr).position)) {
        host.style.marginTop = "";
        var top = host.getBoundingClientRect().top + W.pageYOffset;
        overlap = Math.max(0, Math.round(hdr.offsetHeight - top));
      }
      host.style.marginTop = overlap ? overlap + "px" : "";
      host.style.setProperty("--cea-full-h", Math.max(420, W.innerHeight - h - extra) + "px");
      if (current === "map") mapView.show();
      if (current === "city") cityView.show();
    };
    size();
    W.addEventListener("resize", size);
    W.addEventListener("load", size);
    /* the site header can change height after its fonts arrive, and
       entering or leaving browser full screen resizes everything */
    D.addEventListener("fullscreenchange", size);
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(size);
    setTimeout(size, 1500);
  }

  fromLocation();
  host.__cealla = app;
  NS.app = app;
  return app;
}

NS.CONFIG = CONFIG;
NS.KINDS = KINDS;
NS.mount = mount;

function boot() {
  var host = D.getElementById("cealla-app");
  if (!host) return;
  var src = host.getAttribute("data-cities");
  if (src == null) src = SCRIPT_BASE ? SCRIPT_BASE + "cealla-cities.js" : "";
  if (src === "none") src = "";
  cities.load(src).then(function () { mount(host); });
}
if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
else boot();

})(window, document);
