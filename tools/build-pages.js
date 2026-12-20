#!/usr/bin/env node
/* Writes the pages that let search engines and chat apps see each apostle on his own:
     ko/index.html                Korean home page
     <id>/index.html              English page for each apostle   (e.g. peter/)
     ko/<id>/index.html           Korean page for each apostle    (e.g. ko/peter/)
     og/en-<id>.jpg, og/ko-<id>.jpg   share pictures (1200 x 630)
     sitemap.xml
   It also refreshes the ?v= version strings in index.html, so browsers fetch new copies after a change.

   index.html is the one page to edit by hand. Every other page is copied from it, so run this again after
   changing index.html, app.js, styles.css or the text of any road:
     node tools/build-pages.js            (pages and pictures)
     node tools/build-pages.js --no-og    (pages only, faster)
   It needs Node and Playwright with Chromium; the site itself still needs no build step to run. */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), crypto = require("crypto");
const { chromium } = require("playwright");

const DIR = path.resolve(__dirname, ".."), SITE = "https://chanwoo777.github.io/apostles-timeline/", MOUNT = "/apostles-timeline/";
const NO_OG = process.argv.includes("--no-og");
const read = f => fs.readFileSync(path.join(DIR, f), "utf8");
const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(DIR, f)), { recursive: true }); fs.writeFileSync(path.join(DIR, f), s); };
const hash = (f, n) => crypto.createHash("sha256").update(fs.readFileSync(path.join(DIR, f))).digest("hex").slice(0, n);
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (s, n) => { s = String(s).replace(/\s+/g, " ").trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/[\s,;:.·]+\S*$/, "") + "…"; };
const jsonld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";

const T = {
  en: { site: "The Apostles on the Way", alt: "길 위의 사도들", locale: "en_US", altLocale: "ko_KR",
    title: d => `${d.name}: his road after the resurrection and how he died · The Apostles on the Way`,
    desc: d => clip(`${d.name}: ${d.tag} Walk his ${d.stops.length} milestones, from Scripture to the historical witnesses` + (d.verdict ? `, and weigh how he died: ${d.verdict} (${d.levelName}).` : "."), 300),
    homeTitle: "The Apostles on the Way · 길 위의 사도들",
    milestones: "milestones", howDie: "How did he die?", walk: "Walk his road", earliest: "Earliest account",
    road: "His road", others: "All fourteen roads", noJs: "This page is interactive. Turn on JavaScript to walk the road on the map.",
    kinds: { scr: "Scripture", hist: "History", trad: "Tradition" } },
  ko: { site: "길 위의 사도들", alt: "The Apostles on the Way", locale: "ko_KR", altLocale: "en_US",
    title: d => `${d.name}: 부활 이후의 길과 그의 죽음 · 길 위의 사도들`,
    desc: d => clip(`${d.name}: ${d.tag} 성경에서 역사적 증인들까지 이정표 ${d.stops.length}개를 따라 걷고` + (d.verdict ? `, 그의 죽음에 관한 증언을 저울질해 보세요: ${d.verdict} (${d.levelName}).` : " 보세요."), 300),
    homeTitle: "길 위의 사도들 · The Apostles on the Way",
    homeDesc: "열두 사도와 맛디아, 바울이 부활 이후 걸어간 길을 지도와 연표로 따라갑니다. 연도별 지도, 신약 성경이 기록된 곳, 역사적 증인들, 그리고 사도들이 어떻게 죽었는지를 개역개정과 함께 보여 줍니다. English (NIV) available.",
    milestones: "이정표", howDie: "그는 어떻게 죽었을까?", walk: "그의 길 걷기", earliest: "가장 이른 기록",
    road: "그의 길", others: "열네 사도의 길", noJs: "이 페이지는 상호작용 지도입니다. 지도에서 길을 따라가려면 JavaScript를 켜 주세요.",
    kinds: { scr: "성경", hist: "역사", trad: "전승" } }
};
const urlOf = (lang, id) => SITE + (lang === "ko" ? "ko/" : "") + (id ? id + "/" : "");
const ogOf = (lang, id) => `og/${lang}-${id}.jpg`;

/* ---------- serve the folder, as GitHub Pages does ---------- */
function serve() {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".xml": "application/xml" };
  return new Promise(ok => {
    const srv = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split("?")[0]);
      if (!u.startsWith(MOUNT)) { r.writeHead(404); return r.end(); }
      let f = path.join(DIR, u.slice(MOUNT.length));
      if (!f.startsWith(DIR)) { r.writeHead(403); return r.end(); }
      if (u.endsWith("/")) f = path.join(f, "index.html");
      fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" }); r.end(d); });
    }).listen(0, "127.0.0.1", () => ok(srv));
  });
}

/* ---------- share picture ---------- */
function ogHtml(d, lang) {
  const t = T[lang], ko = lang === "ko";
  const n = d.stops.length, W = 1072, step = n > 1 ? W / (n - 1) : 0;
  let lastScr = 0; d.stops.forEach((s, i) => { if (s.k !== "trad") lastScr = i; });
  const dots = d.stops.map((s, i) => {
    const x = (64 + i * step).toFixed(1);
    if (s.k === "hist") return `<i class="m h" style="left:${x}px"></i>`;
    return `<i class="m ${s.k}" style="left:${x}px"></i>`;
  }).join("");
  const pips = d.level ? [1, 2, 3, 4, 5].map(l => `<b class="${l <= d.level ? "on" : ""}"></b>`).join("") : "";
  /* the same strength colours as the site: very strong and probable green, uncertain blue, weak amber, unknown grey */
  const lvc = { 5: "#5FCB9F", 4: "#5FCB9F", 3: "#86AEF2", 2: "#E8B35E", 1: "#AC9E80" }[d.level] || "#AC9E80";
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Hanken+Grotesk:wght@400;500&family=IBM+Plex+Mono:wght@500&family=Song+Myung&family=Gothic+A1:wght@400;500&display=block">
<style>
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{position:relative;background:radial-gradient(90% 80% at 12% -10%,#4a3d22 0%,rgba(74,61,34,0) 60%),#2A2418;color:#F4EAD2;font-family:"Hanken Grotesk","Gothic A1",sans-serif}
.top{position:absolute;left:64px;right:64px;top:44px;display:flex;justify-content:space-between;align-items:center;padding-bottom:22px;border-bottom:1px solid #4B412F;font:500 15px/1 "IBM Plex Mono","Gothic A1",monospace;letter-spacing:.16em;text-transform:uppercase;color:#DCCFB2}
.top b{font-weight:500;background:#E9C27A;color:#2A2418;padding:6px 8px 5px;border-radius:3px;margin-left:12px;letter-spacing:.04em}
.name{position:absolute;left:64px;top:146px;font:400 ${ko ? 118 : 150}px/.9 ${ko ? '"Song Myung"' : '"Instrument Serif"'},serif;letter-spacing:${ko ? "0" : "-.03em"}}
.name em{font:italic 400 52px/1 Georgia,serif;color:#E9C27A;letter-spacing:0;margin-left:22px;vertical-align:.32em}
.sub{position:absolute;left:68px;top:112px;font:500 17px/1 "IBM Plex Mono","Gothic A1",monospace;letter-spacing:.16em;text-transform:uppercase;color:#E9C27A}
.tag{position:absolute;left:64px;top:${ko ? 300 : 312}px;width:880px;font:${ko ? "400 31px/1.48" : "italic 400 37px/1.18"} ${ko ? '"Song Myung"' : '"Instrument Serif"'},serif;color:#DCCFB2}
.road{position:absolute;left:0;right:0;top:494px;height:20px}
.road .pave{position:absolute;left:64px;top:9px;height:2px;background:#A88A4E;width:${(lastScr * step).toFixed(1)}px}
.road .trail{position:absolute;left:${(64 + lastScr * step).toFixed(1)}px;right:64px;top:9px;border-top:2px dotted #AC9E80}
.m{position:absolute;top:4px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#2A2418;border:2px solid #E9C27A}
.m.scr{background:#E9C27A}
.m.trad{border:2px dashed #AC9E80}
.m.h{border-radius:1px;transform:rotate(45deg) scale(.85);border-color:#F4EAD2}
.foot{position:absolute;left:64px;right:64px;bottom:44px;display:flex;justify-content:space-between;align-items:center;font:500 15px/1 "IBM Plex Mono","Gothic A1",monospace;letter-spacing:.14em;text-transform:uppercase;color:#AC9E80}
.verdict{display:flex;align-items:center;gap:16px;color:#F4EAD2}
.chip{border:1px solid ${lvc};color:${lvc};border-radius:999px;padding:7px 14px 6px;letter-spacing:.06em;text-transform:none;font:500 17px/1 "Hanken Grotesk","Gothic A1",sans-serif}
.pips{display:flex;gap:4px}.pips b{width:14px;height:14px;border-radius:2px;background:#4B412F}.pips b.on{background:${lvc}}
</style></head><body>
<div class="top"><span>${esc(t.site)} · ${esc(t.alt)}</span><span>${esc(t.milestones)}<b>${n}</b></span></div>
${d.name !== d.short ? `<div class="sub">${esc(d.sub)}</div>` : ""}<div class="name">${esc(d.short)}<em>${esc(d.greek)}</em></div>
<div class="tag">${esc(d.tag)}</div>
<div class="road"><i class="pave"></i><i class="trail"></i>${dots}</div>
<div class="foot"><span class="verdict">${d.verdict ? `<span class="chip">${esc(d.verdict)}</span><span class="pips">${pips}</span>${d.levelName !== d.verdict ? `<span>${esc(d.levelName)}</span>` : ""}` : ""}</span><span>${esc(t.howDie)} →</span></div>
</body></html>`;
}

/* ---------- pages ---------- */
function head(tpl, o) {
  let s = tpl;
  const rep = (re, v) => { if (!re.test(s)) throw new Error("template is missing " + re); s = s.replace(re, v); };
  rep(/<html lang="[^"]*">/, `<html lang="${o.lang}">`);
  rep(/<title>[^<]*<\/title>/, `<title>${esc(o.title)}</title>`);
  rep(/(<meta name="description" content=")[^"]*/, "$1" + esc(o.desc));
  rep(/(<meta property="og:title" content=")[^"]*/, "$1" + esc(o.title));
  rep(/(<meta property="og:description" content=")[^"]*/, "$1" + esc(o.desc));
  rep(/(<meta property="og:url" content=")[^"]*/, "$1" + esc(o.url));
  rep(/(<meta property="og:locale" content=")[^"]*/, "$1" + o.locale);
  rep(/(<meta property="og:locale:alternate" content=")[^"]*/, "$1" + o.altLocale);
  rep(/(<meta property="og:image" content=")[^"]*/, "$1" + esc(o.image));
  rep(/(<meta property="og:image:alt" content=")[^"]*/, "$1" + esc(o.imageAlt));
  rep(/(<meta name="twitter:title" content=")[^"]*/, "$1" + esc(o.title));
  rep(/(<meta name="twitter:description" content=")[^"]*/, "$1" + esc(o.desc));
  rep(/(<meta name="twitter:image" content=")[^"]*/, "$1" + esc(o.image));
  rep(/(<link rel="canonical" href=")[^"]*/, "$1" + esc(o.url));
  /* assets live in the root folder */
  s = s.replace(/(href|src)="(styles\.css|app\.js|favicon\.svg)/g, `$1="${o.up}$2`);
  s = s.replace(/<!-- pages:head -->[\s\S]*?<!-- \/pages:head -->/, "<!-- pages:head -->\n" + o.headExtra + "\n<!-- /pages:head -->");
  s = s.replace(/<!-- pages:body -->[\s\S]*?<!-- \/pages:body -->/, "<!-- pages:body -->\n" + o.bodyExtra + "\n<!-- /pages:body -->");
  return s;
}
function alternates(id) {
  return [`<link rel="alternate" hreflang="en" href="${urlOf("en", id)}">`, `<link rel="alternate" hreflang="ko" href="${urlOf("ko", id)}">`, `<link rel="alternate" hreflang="x-default" href="${urlOf("en", id)}">`].join("\n");
}
function navList(all, lang) {
  return '<ul>' + all.map(d => `<li><a href="${urlOf(lang, d.id)}">${esc(d.name)}</a></li>`).join("") + "</ul>";
}
function noscriptHome(all, lang) {
  const t = T[lang];
  return `<noscript><div class="nos"><p>${esc(t.noJs)}</p><h2>${esc(t.others)}</h2>${navList(all, lang)}</div></noscript>`;
}
function noscriptApostle(d, all, lang) {
  const t = T[lang];
  const stops = d.stops.map((s, i) => `<li><b>${esc(s.t)}</b> · ${esc(s.d)}${s.p ? " · " + esc(s.p) : ""} <i>(${esc(t.kinds[s.k])}${s.r.length ? ": " + esc(s.r.join("; ")) : ""})</i></li>`).join("");
  return `<noscript><div class="nos"><p>${esc(t.noJs)}</p><h1>${esc(d.name)}</h1><p>${esc(d.aka)}</p><p><i>${esc(d.tag)}</i></p>` +
    (d.verdict ? `<h2>${esc(t.howDie)}</h2><p><b>${esc(d.verdict)} (${esc(d.levelName)})</b>. ${esc(d.how)} · ${esc(d.where)} · ${esc(d.when)}</p><p>${esc(d.sum)}</p><p>${esc(t.earliest)}: ${esc(d.first)}</p>` : "") +
    `<h2>${esc(t.road)}</h2><ol>${stops}</ol><h2>${esc(t.others)}</h2>${navList(all, lang)}</div></noscript>`;
}
function ldSite(lang) {
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": SITE + "#site", name: "The Apostles on the Way", alternateName: "길 위의 사도들", url: SITE, inLanguage: ["en", "ko"] };
}
function ldApostle(d, lang) {
  return { "@context": "https://schema.org", "@type": ["WebPage", "LearningResource"], name: T[lang].title(d), description: T[lang].desc(d), url: urlOf(lang, d.id), inLanguage: lang,
    isPartOf: { "@id": SITE + "#site" }, image: SITE + ogOf(lang, d.id), learningResourceType: lang === "ko" ? "상호작용 지도와 연표" : "Interactive map and timeline",
    about: { "@type": "Person", name: d.short, alternateName: d.sub, description: d.aka } };
}

(async () => {
  /* 1. version strings in index.html */
  let index = read("index.html");
  index = index.replace(/styles\.css\?v=[0-9a-f]+/, "styles.css?v=" + hash("styles.css", 10)).replace(/app\.js\?v=[0-9a-f]+/, "app.js?v=" + hash("app.js", 10));
  if (!index.includes("<!-- pages:head -->") || !index.includes("<!-- pages:body -->")) throw new Error("index.html needs the <!-- pages:head --> and <!-- pages:body --> markers");

  /* 2. read the roads in both languages from the page itself */
  const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}${MOUNT}`;
  write("index.html", index);
  const browser = await chromium.launch();
  const data = {};
  for (const lang of ["en", "ko"]) {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    await ctx.addInitScript(l => { try { localStorage.setItem("apostles.lang", l); } catch (e) {} }, lang);
    const p = await ctx.newPage();
    await p.goto(base, { waitUntil: "load" });
    await p.waitForFunction(() => typeof window.apostlesPageData === "function");
    data[lang] = await p.evaluate(() => window.apostlesPageData());
    await ctx.close();
  }

  /* 3. share pictures */
  if (!NO_OG) {
    const p = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    for (const lang of ["en", "ko"]) for (const d of data[lang]) {
      await p.setContent(ogHtml(d, lang), { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      fs.mkdirSync(path.join(DIR, "og"), { recursive: true });
      await p.screenshot({ path: path.join(DIR, ogOf(lang, d.id)), type: "jpeg", quality: 84 });
    }
  }
  await browser.close(); srv.close();

  /* 4. pages */
  const rootHead = alternates(null) + "\n" + jsonld(ldSite("en"));
  index = index.replace(/<!-- pages:head -->[\s\S]*?<!-- \/pages:head -->/, "<!-- pages:head -->\n" + rootHead + "\n<!-- /pages:head -->")
               .replace(/<!-- pages:body -->[\s\S]*?<!-- \/pages:body -->/, "<!-- pages:body -->\n" + noscriptHome(data.en, "en") + "\n<!-- /pages:body -->");
  write("index.html", index);
  const tpl = index;
  write("ko/index.html", head(tpl, { lang: "ko", title: T.ko.homeTitle, desc: T.ko.homeDesc, url: urlOf("ko"), locale: "ko_KR", altLocale: "en_US",
    image: SITE + "og.png?v=" + hash("og.png", 8), imageAlt: "ΑΠΟΣΤΟΛΟΙ, 길 위의 사도들 · The Apostles on the Way", up: "../",
    headExtra: rootHead, bodyExtra: noscriptHome(data.ko, "ko") }));
  const urls = [null];
  for (const lang of ["en", "ko"]) for (const d of data[lang]) {
    const t = T[lang], img = ogOf(lang, d.id);
    const v = fs.existsSync(path.join(DIR, img)) ? "?v=" + hash(img, 8) : "";
    write((lang === "ko" ? "ko/" : "") + d.id + "/index.html", head(tpl, { lang, title: t.title(d), desc: t.desc(d), url: urlOf(lang, d.id), locale: t.locale, altLocale: t.altLocale,
      image: SITE + img + v, imageAlt: `${d.name} · ${d.tag}`, up: lang === "ko" ? "../../" : "../",
      headExtra: alternates(d.id) + "\n" + jsonld(ldApostle(d, lang)), bodyExtra: noscriptApostle(d, data[lang], lang) }));
    if (lang === "en") urls.push(d.id);
  }

  /* 5. sitemap */
  const today = new Date().toISOString().slice(0, 10);
  write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.map(id => ["en", "ko"].map(lang => `  <url><loc>${urlOf(lang, id)}</loc><lastmod>${today}</lastmod>` +
      `<xhtml:link rel="alternate" hreflang="en" href="${urlOf("en", id)}"/><xhtml:link rel="alternate" hreflang="ko" href="${urlOf("ko", id)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${urlOf("en", id)}"/></url>`).join("\n")).join("\n") +
    "\n</urlset>\n");
  console.log(`Wrote ${urls.length * 2 - 1} pages, ${NO_OG ? 0 : (urls.length - 1) * 2} pictures and sitemap.xml`);
})().catch(e => { console.error(e); process.exit(1); });
