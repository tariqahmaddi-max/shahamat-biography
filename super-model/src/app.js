/* ============================================================
   SUPER MODEL — three-personality dossier (vanilla, no deps)
   data: window.SITE (final version), window.IMGS, window.ICONS,
         window.ICON_FILES
   ============================================================ */
(function () {
  "use strict";

  var SITE = window.SITE;
  var IMGS = window.IMGS || {};
  var ICONS = window.ICONS || {};
  var FILES = window.ICON_FILES || {};
  var M = SITE.main;
  var P2 = (SITE.people && SITE.people[0]) || null;
  var RAFI = window.RAFI || null;

  /* ---------------- helpers ---------------- */
  var FA_D = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) {
    return String(n)
      .replace(/\B(?=(\d{3})+(?!\d))/g, "٬")
      .replace(/\d/g, function (d) { return FA_D[+d]; });
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function ic(name, cls) {
    return '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' +
      (ICONS[name] || "") + "</svg>";
  }
  function host(u) {
    try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
  }

  /* markdown-lite: **bold**, [12] refs, "- " lists, blank-line paragraphs */
  function md(text) {
    var inline = function (s) {
      return esc(s)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\[(\d+)\]/g, '<span class="ref">' + "$1" + "</span>");
    };
    var blocks = String(text || "").split(/\n{2,}/);
    return blocks.map(function (b) {
      var lines = b.split("\n").filter(function (l) { return l.trim() !== ""; });
      var isList = lines.length > 0 && lines.every(function (l) { return /^\s*-\s+/.test(l); });
      if (isList) {
        return "<ul>" + lines.map(function (l) {
          return "<li>" + inline(l.replace(/^\s*-\s+/, "")) + "</li>";
        }).join("") + "</ul>";
      }
      return "<p>" + lines.map(inline).join("<br>") + "</p>";
    }).join("");
  }

  /* ---------------- personas ---------------- */
  function splitName(full) {
    // "شیر احمد عمار مهاجر" -> head / tail kept as substrings of the source name
    var w = full.trim().split(/\s+/);
    if (w.length >= 3) return [w.slice(0, 2).join(" "), w.slice(2).join(" ")];
    if (w.length === 2) return [w[0], w[1]];
    return [full, ""];
  }

  var personas = {};

  personas.shahamat = {
    key: "shahamat",
    nav: "شهامت",
    ordinal: "شخصیت یکم",
    seat: "کابل",
    honor: M.person.honorific,
    head: M.person.first,
    tail: M.person.last,
    full: M.person.full,
    role: M.person.role,
    org: M.person.org,
    orgUrl: M.person.orgUrl,
    portrait: IMGS.portrait,
    heroLine: M.heroLine,
    heroQuote: M.heroQuote,
    stats: M.heroStats,
    statsNote: M.heroStatsNote,
    marquee: M.marqueeWords,
    chips: [],
    prose: M.bioParagraphs,
    glance: M.idCard,
    glanceTitle: "شناسنامه",
    tabs: (M.visionTabs || []).map(function (t) {
      return { label: t.label, title: t.title, text: t.text, points: t.points };
    }),
    tabsTitle: "چهار محور دیدگاه",
    chapters: M.chapters,
    facts: M.facts,
    timeline: M.timeline,
    praise: M.praise,
    numbers: M.recordNumbers,
    mini: M.miniRecords,
    quote: M.quote,
    longform: M.sections,
    events: M.events,
    faqs: M.faqs,
    sources: (M.sources || []).map(function (s) { return { n: s.id, title: s.title, site: s.site, url: s.url }; }),
    accentName: "طلایی"
  };

  if (P2) {
    var nm = splitName(P2.name);
    personas.ammar = {
      key: "ammar",
      nav: P2.short,
      ordinal: "شخصیت دوم",
      seat: "هرات",
      honor: P2.honorific,
      head: nm[0],
      tail: nm[1],
      full: P2.honorific + " " + P2.name,
      role: P2.role,
      org: (P2.categories || []).join(" · "),
      orgUrl: P2.sources && P2.sources[0] ? P2.sources[0].url : "",
      portrait: IMGS.ammar,
      heroLine: P2.summary,
      heroQuote: P2.quotes && P2.quotes[0] ? { text: P2.quotes[0].text, by: P2.quotes[0].where } : null,
      stats: null,
      statsNote: null,
      marquee: (P2.timeline || []).map(function (t) { return t.title; }),
      chips: P2.categories || [],
      prose: [P2.summary],
      glance: P2.infobox,
      glanceTitle: "شناسنامه",
      tabs: (P2.sections || []).map(function (s) {
        return { label: s.title, title: s.title, text: null, body: s.body, points: null };
      }),
      tabsTitle: "پروندهٔ گزارش‌شده",
      chapters: null,
      facts: null,
      timeline: P2.timeline,
      praise: (P2.quotes || []).map(function (q) { return { quote: q.text, name: q.where, role: "", company: "" }; }),
      numbers: null,
      mini: null,
      quote: P2.quotes && P2.quotes[1] ? { text: P2.quotes[1].text, where: P2.quotes[1].where, via: "" } : null,
      longform: null,
      events: null,
      faqs: null,
      sources: (P2.sources || []).map(function (s, i) { return { n: i + 1, title: s.title, site: host(s.url), url: s.url }; }),
      accentName: "یشمی"
    };
  }

  if (RAFI) {
    var rn = splitName(RAFI.name);
    personas.rafi = {
      key: "rafi",
      nav: RAFI.short,
      ordinal: "شخصیت سوم",
      seat: RAFI.seat,
      honor: RAFI.honorific,
      head: rn[0],
      tail: rn[1],
      full: RAFI.honorific + " " + RAFI.name,
      role: RAFI.role,
      org: RAFI.org,
      orgUrl: RAFI.sources[0].url,
      portrait: IMGS.rafi,
      heroLine: RAFI.summary,
      heroQuote: null,
      stats: null,
      statsNote: null,
      marquee: RAFI.timeline.map(function (t) { return t.title; }),
      chips: ["والی پیشین نیمروز", "والی پیشین دایکندی", "ستره محکمه"],
      prose: RAFI.prose,
      glance: RAFI.infobox,
      glanceTitle: "شناسنامه",
      tabs: RAFI.sections.map(function (s) {
        return { label: s.title, title: s.title, text: null, body: s.body, points: null };
      }),
      tabsTitle: "مسیر سمت‌های ثبت‌شده",
      chapters: null,
      facts: null,
      timeline: RAFI.timeline,
      praise: null,
      numbers: null,
      mini: null,
      quote: null,
      longform: null,
      events: null,
      faqs: null,
      sources: RAFI.sources.map(function (s, i) {
        return { n: i + 1, title: s.title, site: s.site, url: s.url };
      }),
      accentName: "لاجوردی"
    };
  }

  var ORDER = Object.keys(personas);

  /* ---------------- section registry ---------------- */
  function sectionsFor(p) {
    var out = [];
    var add = function (id, nav, html) { if (html) out.push({ id: id, nav: nav, html: html }); };

    add("glance", "در یک نگاه", glanceHTML(p));
    add("story", "زندگینامه", storyHTML(p));
    add("axes", p.key === "shahamat" ? "محورها" : "پرونده", axesHTML(p));
    add("chapters", "فصل‌ها", chaptersHTML(p));
    add("facts", "واقعیت‌ها", factsHTML(p));
    add("timeline", "گاه‌شمار", timelineHTML(p));
    add("praise", "گواهی‌ها", praiseHTML(p));
    add("numbers", "ارقام", numbersHTML(p));
    add("quote", "نقل", quoteHTML(p));
    add("dossier", "سند", longformHTML(p));
    add("events", "رویدادها", eventsHTML(p));
    add("faq", "پرسش‌ها", faqHTML(p));
    add("sources", "منابع", sourcesHTML(p));
    return out;
  }

  /* ---------------- section builders ---------------- */
  function glanceHTML(p) {
    if (!p.glance || !p.glance.length) return "";
    return head("شناسنامه", p.glanceTitle === "شناسنامه" ? "آنچه در یک نگاه می‌ماند" : "", "همهٔ اقلام زیر از متن همین نسخه گرفته شده‌اند؛ هیچ قلمی افزوده نشده است.") +
      '<dl class="glance">' + p.glance.map(function (r) {
        return "<div><dt>" + esc(r.k) + "</dt><dd>" + esc(r.v) + "</dd></div>";
      }).join("") + "</dl>";
  }

  function storyHTML(p) {
    if (!p.prose || !p.prose.length) return "";
    var lead = p.key === "shahamat"
      ? "از سنگر هرات تا میز ریاست ادارهٔ تعلیمات تخنیکی و مسلکی."
      : "روایتی فشرده بر پایهٔ گزارش‌های عمومی و منابع پیوندشده.";
    return head("زندگینامه", p.full, lead) +
      '<div class="prose">' + p.prose.map(function (t) { return "<p>" + md(t).replace(/^<p>|<\/p>$/g, "") + "</p>"; }).join("") + "</div>";
  }

  function axesHTML(p) {
    if (!p.tabs || !p.tabs.length) return "";
    return head("محورها", p.tabsTitle, p.key === "shahamat"
      ? "چهار ستونی که در سخنان و تصمیم‌های او تکرار می‌شوند."
      : "بخش‌های پرونده؛ برای خواندن، هر عنوان را انتخاب کنید.") +
      '<div class="tabs" role="tablist" aria-label="' + esc(p.tabsTitle) + '">' +
      p.tabs.map(function (t, i) {
        return '<button role="tab" id="tab-' + p.key + "-" + i + '" aria-controls="panel-' + p.key + "-" + i + '"' +
          (i === 0 ? ' aria-selected="true"' : ' aria-selected="false"') + ">" + esc(t.label) + "</button>";
      }).join("") + "</div>" +
      p.tabs.map(function (t, i) {
        return '<div class="tabpanel" role="tabpanel" id="panel-' + p.key + "-" + i + '" aria-labelledby="tab-' + p.key + "-" + i + '"' +
          (i === 0 ? "" : " hidden") + ">" +
          "<h3>" + esc(t.title) + "</h3>" +
          (t.text ? "<p>" + esc(t.text) + "</p>" : "") +
          (t.body ? md(t.body) : "") +
          (t.points ? '<ul class="points">' + t.points.map(function (x) {
            return "<li>" + ic("check") + "<span>" + esc(x) + "</span></li>";
          }).join("") + "</ul>" : "") +
          "</div>";
      }).join("");
  }

  function chaptersHTML(p) {
    if (!p.chapters || !p.chapters.length) return "";
    var img = IMGS.chapter1 || "";
    return head("سه فصل", "از جادهٔ هرات تا کارگاه فردا", "روایت کوتاه سه دورهٔ زندگی کاری؛ برگرفته از همان متن نسخهٔ نهایی.") +
      '<div class="chapters">' + p.chapters.map(function (c) {
        return '<article class="chapter">' +
          (img ? '<img src="' + img + '" alt="" loading="lazy">' : "") +
          '<div class="no">' + esc(c.no) + "</div>" +
          "<h3>" + esc(c.title) + "</h3>" +
          "<p>" + esc(c.text) + "</p>" +
          "</article>";
      }).join("") + "</div>";
  }

  function factsHTML(p) {
    if (!p.facts || !p.facts.length) return "";
    return head("واقعیت‌های کوچک", "جزئیاتی که کم‌تر دیده شده‌اند", "هر کارت یک گزارش مستند است؛ شمارهٔ منبع در پایان صفحه.") +
      '<div class="facts">' + p.facts.map(function (f) {
        return '<article class="fact' + (f.wide ? " wide" : "") + '">' +
          '<div class="ico">' + ic(f.icon || "spark") + "</div>" +
          "<h4>" + esc(f.title) + "</h4>" +
          "<p>" + esc(f.text) + "</p>" +
          (f.src ? '<span class="src">منبع ' + fa(f.src) + "</span>" : "") +
          "</article>";
      }).join("") + "</div>";
  }

  function timelineHTML(p) {
    if (!p.timeline || !p.timeline.length) return "";
    var title = p.key === "shahamat" ? "چهارده ایستگاه" : fa(p.timeline.length) + " ایستگاه گزارش‌شده";
    var lead = p.key === "shahamat"
      ? "از حوت ۱۴۰۰ تا میزان ۱۴۰۵؛ تاریخ‌ها همان‌گونه که در نسخهٔ نهایی آمده‌اند."
      : "تاریخ‌ها بر پایهٔ منابع پیوندشده در همین پرونده آمده‌اند.";
    return head("گاه‌شمار", title, lead) +
      '<div class="timeline">' + p.timeline.map(function (t) {
        return '<div class="tl-item"><time>' + esc(t.date) + "</time><h4>" + esc(t.title) + "</h4><p>" + md(t.text || "").replace(/^<p>|<\/p>$/g, "") + "</p></div>";
      }).join("") + "</div>";
  }

  function praiseHTML(p) {
    if (!p.praise || !p.praise.length) return "";
    return head("گواهی‌ها", p.key === "ammar" ? "آنچه او گفته است" : "دیگران دربارهٔ او چه گفتند", "به ترتیب نسخهٔ نهایی؛ هر مورد با منبع خودش.") +
      '<div class="praise">' + p.praise.map(function (q) {
        return '<figure class="quote-card">' + ic("quote") +
          "<p>" + esc(q.quote) + "</p>" +
          "<footer><b>" + esc(q.name) + "</b>" +
          (q.role ? "<span>" + esc(q.role) + "</span>" : "") +
          (q.company ? "<span>" + esc(q.company) + "</span>" : "") +
          "</footer></figure>";
      }).join("") + "</div>";
  }

  function numbersHTML(p) {
    if (!p.numbers || !p.numbers.length) return "";
    return head("ارقام", "سه عدد که کار را نشان می‌دهد", "ارقام به گزارش‌های خود اداره؛ جزئیات در فهرست منابع.") +
      '<div class="numbers">' + p.numbers.map(function (n) {
        var val = (n.prefix || "") + fa(n.value);
        return '<div class="num">' +
          "<b>" + val + "</b>" +
          "<span>" + esc(n.label) + "</span>" +
          "<p>" + esc(n.text) + "</p></div>";
      }).join("") + "</div>" +
      (p.mini && p.mini.length ? '<div class="mini">' + p.mini.map(function (m) {
        return "<div><b>" + esc(m.title) + "</b><p>" + esc(m.text) + "</p></div>";
      }).join("") + "</div>" : "");
  }

  function quoteHTML(p) {
    if (!p.quote || !p.quote.text) return "";
    return '<div class="bigquote"><blockquote>' + esc(p.quote.text) + "</blockquote><footer>" +
      (p.quote.where ? "<span>" + esc(p.quote.where) + "</span>" : "") +
      (p.quote.via ? "<span>" + esc(p.quote.via) + "</span>" : "") +
      "</footer></div>";
  }

  function longformHTML(p) {
    if (!p.longform || !p.longform.length) return "";
    var s = p.longform[0];
    return head("سند بلند", s.title, "متن کامل همان بخش، بدون کوتاه‌سازی.") +
      '<div class="tabpanel">' + md(s.body) + "</div>";
  }

  function eventsHTML(p) {
    if (!p.events || !p.events.length) return "";
    return head("رویدادها", "شش رویدادی که ثبت شده‌اند", "هر کارت به گزارش اصلی پیوند دارد.") +
      '<div class="events">' + p.events.map(function (e) {
        return '<article class="event">' +
          '<div class="meta"><span class="tag">' + esc(e.tag) + "</span><span>" + esc(e.date) + "</span></div>" +
          "<h4>" + esc(e.title) + "</h4>" +
          "<p>" + esc(e.text) + "</p>" +
          (e.url ? '<a class="src" href="' + esc(e.url) + '" target="_blank" rel="noopener">' + esc(e.source || host(e.url)) + ic("external") + "</a>" : "") +
          "</article>";
      }).join("") + "</div>";
  }

  function faqHTML(p) {
    if (!p.faqs || !p.faqs.length) return "";
    return head("پرسش‌های کوتاه", "چهار پرسش پرتکرار", "پاسخ‌ها همان پاسخ‌های نسخهٔ نهایی‌اند.") +
      '<div class="faq">' + p.faqs.map(function (f, i) {
        return "<details" + (i === 0 ? " open" : "") + "><summary>" + esc(f.q) + "</summary><p>" + esc(f.a) + "</p></details>";
      }).join("") + "</div>";
  }

  function sourcesHTML(p) {
    if (!p.sources || !p.sources.length) return "";
    var sourceLead = p.key === "rafi"
      ? "منابع عمومی استفاده‌شده برای این پروندهٔ افزوده‌شده."
      : "همهٔ پیوندها از نسخهٔ نهایی؛ به ترتیب همان فهرست.";
    return head("منابع", fa(p.sources.length) + " منبع", sourceLead) +
      '<ol class="sources">' + p.sources.map(function (s) {
        return '<li><span class="n">' + fa(s.n) + "</span><span>" +
          '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + "</a>" +
          (s.site ? "<small>" + esc(s.site) + "</small>" : "") +
          "</span></li>";
      }).join("") + "</ol>";
  }

  function head(kicker, title, lead) {
    return '<div class="sec-head"><span class="kicker">' + esc(kicker) + "</span>" +
      (title ? "<h2>" + esc(title) + "</h2>" : "") +
      (lead ? "<p>" + esc(lead) + "</p>" : "") + "</div>";
  }

  /* ---------------- chrome ---------------- */
  function emblemSVG(p) {
    return '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true">' +
      (ICONS["emblem-" + p.key] || "") + "</svg>";
  }

  function switchHTML() {
    return ORDER.map(function (k) {
      var p = personas[k];
      return '<button class="seg" type="button" data-goto="' + k + '" aria-pressed="false" title="' + esc(p.full) + '">' +
        '<img src="' + p.portrait + '" alt="">' +
        "<span>" + esc(p.nav) + "</span></button>";
    }).join("");
  }

  function heroHTML(p) {
    var stats = p.stats && p.stats.length
      ? '<div class="stats">' + p.stats.map(function (s) {
          return '<div class="stat"><b data-count="' + s.value + '">' + fa(s.value) + "</b><span>" + esc(s.label) + "</span></div>";
        }).join("") + "</div>" +
        (p.statsNote ? '<p class="stats-note">' + esc(p.statsNote) + "</p>" : "")
      : (p.chips && p.chips.length
          ? '<div class="chips">' + p.chips.map(function (c) { return '<span class="chip a">' + esc(c) + "</span>"; }).join("") + "</div>"
          : "");

    var hq = p.heroQuote && p.heroQuote.text
      ? '<div class="float-quote">«' + esc(p.heroQuote.text) + '»<b>— ' + esc(p.heroQuote.by || "") + "</b></div>"
      : "";

    return '<section class="hero" id="top"><div class="wrap"><div class="hero-grid">' +
      '<div class="hero-copy">' +
        '<span class="eyebrow"><span class="dot"></span>' + esc(p.ordinal) + " · " + esc(p.seat) + "</span>" +
        '<h1><span class="honor" style="display:block;font-size:.32em;font-family:var(--ff);color:var(--muted);margin-bottom:10px">' + esc(p.honor) + "</span>" +
          esc(p.head) + " <em>" + esc(p.tail) + "</em></h1>" +
        '<p class="role"><b>' + esc(p.role) + "</b></p>" +
        '<p class="hero-line">' + esc(p.heroLine) + "</p>" +
        (p.org && !(p.chips && p.chips.length) ? '<p class="stats-note" style="margin-bottom:22px">' + esc(p.org) + "</p>" : "") +
        '<div class="hero-actions">' +
          '<a class="btn primary" href="#story">' + ic("arrow") + "خواندن زندگینامه</a>" +
          '<a class="btn ghost" href="#kit">' + ic("download") + "دانلود SVGها</a>" +
          '<a class="btn ghost" href="#sources">' + ic("link") + "منابع</a>" +
        "</div>" +
        stats +
      "</div>" +
      '<div class="hero-art">' +
        '<div class="tilt" data-tilt><img src="' + p.portrait + '" alt="' + esc(p.full) + '">' +
          '<div class="plate"><span><b>' + esc(p.head + " " + p.tail) + "</b><small>" + esc(p.role) + "</small></span>" +
          '<span class="seal">' + ic("star") + "</span></div></div>" +
        hq +
      "</div>" +
      "</div></div>" +
      '<div class="marquee" aria-hidden="true"><ul>' +
        p.marquee.concat(p.marquee).map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") +
      "</ul></div></section>";
  }

  function iconCount() {
    return Object.keys(ICONS).filter(function (k) { return k.indexOf("emblem-") !== 0; }).length;
  }

  function kitHTML(p) {
    var list = Object.keys(ICONS).filter(function (k) { return k.indexOf("emblem-") !== 0 && k !== "all-icons"; });
    var emblems = ORDER.map(function (k) {
      var pp = personas[k];
      return '<div class="kit-item emblem-card"><svg viewBox="0 0 64 64">' + (ICONS["emblem-" + k] || "") + "</svg>" +
        '<div class="inner"><span>نشان ' + esc(pp.nav) + "</span>" +
        '<a href="' + FILES["emblem-" + k] + '" download="emblem-' + k + '.svg">' + ic("download") + "SVG</a></div></div>";
    }).join("");

    return '<div class="wrap">' +
      head("کیت SVG", "همهٔ آیکون‌ها، قابل دانلود",
        "هر تصویر برداری این صفحه یک فایل SVG مستقل است: روی «SVG» بزنید تا فایل با نام خودش ذخیره شود. کدها بی‌طرف‌اند و با currentColor رنگ می‌گیرند.") +
      '<div class="kitbar">' +
        '<a class="btn primary" href="' + FILES["all-icons"] + '" download="super-model-icons.svg">' + ic("package") + "دانلود همه (یک فایل اسپرایت)</a>" +
        '<button class="btn ghost" type="button" data-copyfilenames>' + ic("check") + "فهرست نام فایل‌ها</button>" +
        '<p class="kitnote">' + fa(iconCount()) + " فایل آیکون مستقل + " + fa(ORDER.length) + " نشان + ۱ اسپرایت کامل. همهٔ فایل‌های SVG به همین کیت متصل‌اند و در پوشهٔ <code>assets/svg</code> نیز ذخیره شده‌اند.</p>" +
      "</div>" +
      '<div class="kit-emblem">' + emblems + "</div>" +
      '<div class="kit">' +
        list.map(function (k) {
          return '<div class="kit-item"><svg viewBox="0 0 24 24">' + ICONS[k] + "</svg><span>" + esc(k) + "</span>" +
            '<a href="' + FILES[k] + '" download="' + k + '.svg">' + ic("download") + "SVG</a></div>";
        }).join("") +
      "</div></div>";
  }

  /* ---------------- render ---------------- */
  var state = { key: ORDER[0] };

  function render(key, opts) {
    opts = opts || {};
    var p = personas[key];
    if (!p) return;
    state.key = key;
    document.body.setAttribute("data-persona", key);

    var secs = sectionsFor(p);

    /* header */
    document.querySelector(".brand .mark-slot").innerHTML = emblemSVG(p);
    document.querySelector(".brand .txt b").textContent = "چهره‌ها";
    document.querySelector(".brand .txt small").textContent = "پروندهٔ سه شخصیت · نسخهٔ سوپر";

    var topnav = document.querySelector(".topnav");
    topnav.innerHTML = secs.filter(function (s) { return ["glance", "story", "axes", "timeline", "sources"].indexOf(s.id) >= 0 || s.id === "kit"; })
      .map(function (s) { return '<a href="#' + s.id + '">' + esc(s.nav) + "</a>"; }).join("");

    document.querySelectorAll(".switch .seg").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-goto") === key ? "true" : "false");
    });

    /* main */
    var main = document.getElementById("app");
    var html = heroHTML(p) + "<main>" +
      secs.map(function (s) {
        return '<section id="' + s.id + '"><div class="wrap">' + s.html + "</div></section>";
      }).join("") +
      '<section id="kit">' + kitHTML(p) + "</section>" +
      '<footer class="site"><div class="wrap"><div class="row">' +
        "<span>چهره‌ها · سه پروندهٔ مستند؛ دو شخصیت اصلی از نسخهٔ نهایی و پروندهٔ افزودهٔ نجیب‌الله رفیع.</span>" +
        '<span><a href="#top">' + ic("arrow") + " بازگشت به بالا</a></span>" +
      "</div></div></footer></main>";
    main.innerHTML = html;

    /* doc metadata */
    document.title = p.full + " · پروندهٔ سه شخصیت";
    document.documentElement.setAttribute("lang", "fa");
    document.documentElement.setAttribute("dir", "rtl");

    bindTabs();
    bindCounters();
    bindTilt();
    bindReveal();
    document.getElementById("app").classList.add("fade-swap");
    if (!opts.silent) {
      try { history.replaceState(null, "", "#" + key); } catch (e) {}
    }
  }

  /* ---------------- behaviour ---------------- */
  function bindTabs() {
    document.querySelectorAll('.tabs [role="tab"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.parentNode;
        var panels = group.parentNode.querySelectorAll(".tabpanel");
        group.querySelectorAll('[role="tab"]').forEach(function (b) { b.setAttribute("aria-selected", "false"); });
        btn.setAttribute("aria-selected", "true");
        var idx = Array.prototype.indexOf.call(group.children, btn);
        panels.forEach(function (pn, i) { pn.hidden = i !== idx; });
      });
    });
  }

  function bindCounters() {
    var nodes = document.querySelectorAll("[data-count]");
    if (!nodes.length) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, target = +el.getAttribute("data-count"), t0 = null;
        var step = function (ts) {
          if (!t0) t0 = ts;
          var k = Math.min(1, (ts - t0) / 1100);
          var eased = 1 - Math.pow(1 - k, 3);
          el.textContent = fa(Math.round(target * eased));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        io.unobserve(el);
      });
    }, { threshold: 0.4 });
    nodes.forEach(function (n) { io.observe(n); });
  }

  function bindTilt() {
    var el = document.querySelector("[data-tilt]");
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(max-width: 1020px)").matches) return;
    el.addEventListener("mousemove", function (e) {
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = "rotateX(" + (-y * 7).toFixed(2) + "deg) rotateY(" + (x * 9).toFixed(2) + "deg) translateZ(0)";
    });
    el.addEventListener("mouseleave", function () { el.style.transform = ""; });
  }

  function bindReveal() {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("fade-swap"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll("main > section").forEach(function (s) { io.observe(s); });
  }

  function toast(msg) {
    var t = document.querySelector(".toast");
    t.querySelector("span").textContent = msg;
    t.classList.add("on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    document.querySelector(".switch").innerHTML = switchHTML();
    document.querySelector(".toast").innerHTML = ic("check") + "<span></span>";

    document.querySelector(".switch").addEventListener("click", function (e) {
      var b = e.target.closest("[data-goto]");
      if (!b) return;
      var k = b.getAttribute("data-goto");
      if (k === state.key) return;
      render(k);
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast("شخصیت عوض شد: " + personas[k].nav);
    });

    document.addEventListener("click", function (e) {
      var a = e.target.closest('a[download]');
      if (a) toast("دانلود شد: " + a.getAttribute("download"));
      var c = e.target.closest("[data-copyfilenames]");
      if (c) {
        var names = Object.keys(FILES).filter(function (k) { return k !== "all-icons"; })
          .map(function (k) { return (k.indexOf("emblem-") === 0 ? k : k) + ".svg"; }).join("\n");
        if (navigator.clipboard) navigator.clipboard.writeText(names).then(function () { toast("فهرست نام فایل‌ها کاپی شد"); },
          function () { toast("کاپی نشد؛ فایل‌ها در assets/svg هستند"); });
        else toast("فایل‌ها در assets/svg هستند");
      }
    });

    /* progress bar */
    var bar = document.querySelector(".progress > i");
    var onScroll = function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + "%";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    var hk = (location.hash || "").replace("#", "");
    render(personas[hk] ? hk : ORDER[0], { silent: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
