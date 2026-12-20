import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const template = await readFile(path.join(dist, "index.html"), "utf8");
const guideContent = JSON.parse(await readFile(path.join(root, "src/data/travelGuides.json"), "utf8"));

const pages = [
  {
    route: "cars",
    title: "Browse Curaçao Rental Cars | Drive Curaçao",
    description: "Compare car categories for your Curaçao dates, request from local rental companies, and pay at pickup.",
    image: "/images/hero-cars.jpg",
  },
  {
    route: "how-it-works",
    title: "How Car Rental Requests Work | Drive Curaçao",
    description: "See how to compare a car category, send a rental request, and arrange pickup directly with a local Curaçao company.",
    image: "/images/hero-how.jpg",
  },
  {
    route: "about",
    title: "About Drive Curaçao | Local Car Rental Marketplace",
    description: "Learn about Drive Curaçao, a local marketplace connecting visitors with Curaçao car-rental companies.",
    image: "/images/hero-about.jpg",
  },
  {
    route: "faq",
    title: "Curaçao Car Rental FAQ | Drive Curaçao",
    description: "Answers about car categories, rental requests, payment at pickup, driver requirements, and Curaçao airport pickup.",
    image: "/images/hero-faq.jpg",
  },
  {
    route: "for-rental-companies",
    title: "For Curaçao Rental Companies | Drive Curaçao",
    description: "Information for Curaçao rental companies interested in receiving marketplace booking requests.",
    image: "/images/hero-about.jpg",
  },
  {
    route: "auto-huren-curacao",
    title: "Auto Huren op Curaçao | Drive Curaçao",
    description: "Vergelijk autoklassen op Curaçao, vraag een huurauto aan en betaal de lokale verhuurder bij het ophalen.",
    image: "/images/hero-cars.jpg",
    language: "nl",
  },
  {
    route: "car-rental-curacao-airport",
    title: "Curaçao Airport Car Rental | Drive Curaçao",
    description: "Request a Curaçao rental car for your trip and coordinate Hato Airport pickup directly with the local company.",
    image: "/images/hero-cars.jpg",
  },
  {
    route: "cheap-car-rental-curacao",
    title: "Affordable Car Rental in Curaçao | Drive Curaçao",
    description: "Compare rental-car categories and prices for Curaçao. Send a request without prepayment and pay at pickup.",
    image: "/images/hero-cars.jpg",
  },
  {
    route: "rent-a-car-willemstad",
    title: "Rent a Car in Willemstad | Drive Curaçao",
    description: "Find a rental-car category for exploring Willemstad and the rest of Curaçao with local rental companies.",
    image: "/images/hero-cars.jpg",
  },
  {
    route: "review",
    title: "Review Your Curaçao Car Rental | Drive Curaçao",
    description: "Share feedback about your Curaçao car-rental experience.",
    image: "/images/hero-home.jpg",
    robots: "noindex, nofollow",
  },
  {
    route: "privacy",
    title: "Privacy Policy | Drive Curaçao",
    description: "How Drive Curaçao handles marketplace requests, optional analytics, cookies and external rental partners.",
    image: "/images/hero-home.jpg",
  },
];

function renderGuideSections(article) {
  return article.sections.map((section) => `
    <section class="guide-copy-section">
      <h2>${escapeHtml(section.heading)}</h2>
      ${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("\n      ")}
      ${section.bullets ? `<ul>${section.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
      ${section.steps ? `<ol>${section.steps.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>` : ""}
    </section>`).join("\n");
}

function renderGuideRelated(article) {
  return `
    <nav class="guide-related" aria-label="${escapeHtml(article.relatedTitle)}">
      <h2>${escapeHtml(article.relatedTitle)}</h2>
      <ul class="guide-link-list">
        ${article.relatedLinks.map((item) => `<li><a href="${escapeHtml(item.href)}"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.description)}</span></a></li>`).join("\n        ")}
      </ul>
    </nav>
    <p class="guide-language-switch"><a href="${escapeHtml(article.alternatePath)}">${escapeHtml(article.alternateLabel)}</a></p>
    <section class="guide-sources" aria-labelledby="guide-sources-title">
      <h2 id="guide-sources-title">${article.language === "nl" ? "Bronnen en verder plannen" : "Sources and further planning"}</h2>
      <p>${escapeHtml(article.sourcesIntro)}</p>
      <ul>${article.sources.map((source) => `<li><a href="${escapeHtml(source.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a></li>`).join("")}</ul>
    </section>`;
}

function renderGuideArticle(article) {
  return `<main class="guide-static">
    <header class="page-hero" style="--hero-img:url(/images/hero-how.jpg)">
      <div class="container">
        <a class="guide-breadcrumb" href="/guides/">${article.language === "nl" ? "Reis- en autogidsen" : "Travel &amp; driving guides"}</a>
        <span class="eyebrow on-dark">${escapeHtml(article.eyebrow)}</span>
        <h1>${escapeHtml(article.headline)}</h1>
        <p>${escapeHtml(article.dek)}</p>
      </div>
    </header>
    <section class="section">
      <article class="container prose guide-prose">
        <p class="big">${escapeHtml(article.intro)}</p>
        ${renderGuideSections(article)}
        ${renderGuideRelated(article)}
      </article>
    </section>
  </main>`;
}

function renderGuideLanding() {
  const landing = guideContent.landing;
  return `<main class="guide-static">
    <header class="page-hero" style="--hero-img:url(/images/hero-how.jpg)">
      <div class="container">
        <span class="eyebrow on-dark">Travel &amp; driving guides</span>
        <h1>${escapeHtml(landing.headline)}</h1>
        <p>${escapeHtml(landing.dek)}</p>
      </div>
    </header>
    <section class="section">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(landing.sectionTitle)}</h2>
          <p>${escapeHtml(landing.intro)}</p>
          <p>${escapeHtml(landing.sectionIntro)}</p>
        </div>
        <div class="guide-grid">
          ${guideContent.articles.map((article) => `<article class="guide-card">
            <span class="guide-language">${escapeHtml(article.languageLabel)}</span>
            <h3><a href="${escapeHtml(article.path)}">${escapeHtml(article.cardTitle)}</a></h3>
            <p>${escapeHtml(article.cardDescription)}</p>
            <a class="guide-card-link" href="${escapeHtml(article.path)}">${escapeHtml(article.cardLinkLabel)} <span aria-hidden="true">→</span></a>
          </article>`).join("\n          ")}
        </div>
        <p class="guide-index-note">Looking for rental information in Dutch? Visit our <a href="/auto-huren-curacao/">Auto huren op Curaçao guide</a>.</p>
      </div>
    </section>
  </main>`;
}

pages.push({
  route: "guides",
  title: guideContent.landing.seoTitle,
  description: guideContent.landing.description,
  image: "/images/hero-how.jpg",
  language: "en",
  staticContent: renderGuideLanding(),
});

function getGuideAlternates(article) {
  const group = guideContent.articles.filter((candidate) => candidate.hreflangGroup === article.hreflangGroup);
  const fallback = group.find((candidate) => candidate.language === "en");
  const languages = group.map((candidate) => candidate.hreflang);
  if (!article.hreflangGroup || !fallback || !languages.includes("en") || !languages.includes("nl")) {
    throw new Error(`Guide translation group is incomplete: ${article.hreflangGroup || article.route}`);
  }
  if (new Set(languages).size !== languages.length) {
    throw new Error(`Guide translation group has duplicate hreflang values: ${article.hreflangGroup}`);
  }

  return [
    ...group.map((candidate) => ({
      language: candidate.hreflang,
      url: `https://drivecuracao.com/${candidate.route}/`,
    })),
    { language: "x-default", url: `https://drivecuracao.com/${fallback.route}/` },
  ];
}

for (const article of guideContent.articles) {
  pages.push({
    route: article.route,
    title: article.seoTitle,
    description: article.description,
    image: "/images/hero-how.jpg",
    language: article.language,
    alternates: getGuideAlternates(article),
    staticContent: renderGuideArticle(article),
  });
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("'", "&#39;");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function setMeta(html, attribute, key, content) {
  const tag = `<meta ${attribute}="${escapeHtml(key)}" content="${escapeHtml(content)}" />`;
  const pattern = new RegExp(`<meta\\b(?=[^>]*\\b${attribute}=["']${escapeRegExp(key)}["'])[^>]*>`, "i");
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace("</head>", `  ${tag}\n</head>`);
}

for (const page of pages) {
  const url = `https://drivecuracao.com/${page.route}/`;
  let html = template.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(page.title)}</title>`);
  html = setMeta(html, "name", "description", page.description);
  html = setMeta(html, "property", "og:title", page.title);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "property", "og:description", page.description);
  html = setMeta(html, "property", "og:image", `https://drivecuracao.com${page.image}`);
  html = setMeta(html, "property", "og:image:alt", page.title);
  html = setMeta(html, "name", "twitter:title", page.title);
  html = setMeta(html, "name", "twitter:description", page.description);
  html = setMeta(html, "name", "twitter:image", `https://drivecuracao.com${page.image}`);
  if (page.robots) html = setMeta(html, "name", "robots", page.robots);
  html = html.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${url}" />`
  );
  if (page.language) {
    html = html.replace(/<html\b([^>]*)>/i, (_match, attributes) => {
      const withoutLanguage = attributes.replace(/\s+lang=["'][^"']*["']/i, "");
      return `<html${withoutLanguage} lang="${escapeHtml(page.language)}">`;
    });
  }
  if (page.alternates) {
    const links = page.alternates.map((alternate) =>
      `  <link rel="alternate" hreflang="${escapeHtml(alternate.language)}" href="${escapeHtml(alternate.url)}" />`
    ).join("\n");
    html = html.replace("</head>", `${links}\n</head>`);
  }
  html = html.replace(/(src|href)="\.\/assets\//g, '$1="/assets/');
  // Vite emits relative public asset URLs; nested shells need the root favicon.
  html = html.replace(/href="\.\/(favicon(?:-96|-192)?\.(?:png|ico))"/g, 'href="/$1"');
  const staticFallback = page.staticContent
    ? ""
    : `<noscript><main><h1>${escapeHtml(page.title)}</h1><p>${escapeHtml(page.description)}</p><p><a href="/cars/">Browse Curaçao rental cars</a></p></main></noscript>`;
  const rootMarkup = `<div id="root">${page.staticContent ?? ""}</div>`;
  html = html.replace('<div id="root"></div>', `${rootMarkup}\n    ${staticFallback}`);

  // GitHub Pages serves these as real static files (HTTP 200) while React
  // still renders the requested route in the browser. The root asset base
  // keeps scripts and styles loading from each nested directory.
  const directory = path.join(dist, page.route);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, "index.html"), html);
}

console.log(`Generated ${pages.length} route-specific static HTML shells.`);
