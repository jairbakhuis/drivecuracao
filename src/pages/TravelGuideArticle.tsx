import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Layout from "../components/Layout";
import NotFound from "./NotFound";
import guideContent from "../data/travelGuides.json";

interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  steps?: string[];
}

interface GuideLink {
  href: string;
  label: string;
  description: string;
}

interface GuideSource {
  label: string;
  href: string;
}

interface GuideArticleData {
  route: string;
  hreflangGroup: string;
  path: string;
  language: string;
  hreflang: string;
  seoTitle: string;
  description: string;
  eyebrow: string;
  headline: string;
  dek: string;
  intro: string;
  sections: GuideSection[];
  relatedTitle: string;
  relatedLinks: GuideLink[];
  alternateLabel: string;
  alternatePath: string;
  sourcesIntro: string;
  sources: GuideSource[];
}

const articles = guideContent.articles as GuideArticleData[];

function RelatedLink({ item }: { item: GuideLink }) {
  return (
    <li>
      <Link to={item.href}>
        <strong>{item.label}</strong>
        <span>{item.description}</span>
      </Link>
    </li>
  );
}

export default function TravelGuideArticle() {
  const { pathname } = useLocation();
  const route = pathname.replace(/^\/+|\/+$/g, "");
  const article = articles.find((item) => item.route === route);

  useEffect(() => {
    if (!article) return;

    const restore: Array<() => void> = [];
    const setHeadElement = (
      selector: string,
      tagName: "meta" | "link",
      attributes: Record<string, string>,
    ) => {
      let element = document.head.querySelector<HTMLElement>(selector);
      const created = !element;
      if (!element) {
        element = document.createElement(tagName);
        document.head.appendChild(element);
      }
      const original = new Map<string, string | null>();
      for (const [name, value] of Object.entries(attributes)) {
        original.set(name, element.getAttribute(name));
        element.setAttribute(name, value);
      }
      const target = element;
      restore.push(() => {
        if (created) {
          target.remove();
          return;
        }
        for (const [name, value] of original) {
          if (value === null) target.removeAttribute(name);
          else target.setAttribute(name, value);
        }
      });
    };

    const previousTitle = document.title;
    const previousLanguage = document.documentElement.lang;
    document.title = article.seoTitle;
    document.documentElement.lang = article.language;
    restore.push(() => {
      document.title = previousTitle;
      document.documentElement.lang = previousLanguage;
    });

    const canonicalUrl = `https://drivecuracao.com${article.path}`;
    setHeadElement('meta[name="description"]', "meta", { name: "description", content: article.description });
    setHeadElement('meta[property="og:title"]', "meta", { property: "og:title", content: article.seoTitle });
    setHeadElement('meta[property="og:description"]', "meta", { property: "og:description", content: article.description });
    setHeadElement('meta[property="og:url"]', "meta", { property: "og:url", content: canonicalUrl });
    setHeadElement('link[rel="canonical"]', "link", { rel: "canonical", href: canonicalUrl });

    const group = articles.filter((candidate) => candidate.hreflangGroup === article.hreflangGroup);
    const english = group.find((candidate) => candidate.language === "en");
    if (english) {
      for (const alternate of group) {
        setHeadElement(`link[rel="alternate"][hreflang="${alternate.hreflang}"]`, "link", {
          rel: "alternate",
          hreflang: alternate.hreflang,
          href: `https://drivecuracao.com${alternate.path}`,
        });
      }
      setHeadElement('link[rel="alternate"][hreflang="x-default"]', "link", {
        rel: "alternate",
        hreflang: "x-default",
        href: `https://drivecuracao.com${english.path}`,
      });
    }

    return () => {
      for (const undo of restore.reverse()) undo();
    };
  }, [article]);

  if (!article) return <NotFound />;

  return (
    <Layout>
      <header className="page-hero" style={{ "--hero-img": "url(/images/hero-how.jpg)" } as React.CSSProperties}>
        <div className="container">
          <Link className="guide-breadcrumb" to="/guides/">
            {article.language === "nl" ? "Reis- en autogidsen" : "Travel & driving guides"}
          </Link>
          <span className="eyebrow on-dark">{article.eyebrow}</span>
          <h1>{article.headline}</h1>
          <p>{article.dek}</p>
        </div>
      </header>

      <section className="section">
        <article className="container prose guide-prose">
          <p className="big">{article.intro}</p>

          {article.sections.map((section) => (
            <section className="guide-copy-section" key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets && (
                <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>
              )}
              {section.steps && (
                <ol>{section.steps.map((item) => <li key={item}>{item}</li>)}</ol>
              )}
            </section>
          ))}

          <nav className="guide-related" aria-label={article.relatedTitle}>
            <h2>{article.relatedTitle}</h2>
            <ul className="guide-link-list">
              {article.relatedLinks.map((item) => <RelatedLink item={item} key={item.href} />)}
            </ul>
          </nav>

          <p className="guide-language-switch">
            <Link to={article.alternatePath}>{article.alternateLabel}</Link>
          </p>

          <section className="guide-sources" aria-labelledby="guide-sources-title">
            <h2 id="guide-sources-title">{article.language === "nl" ? "Bronnen en verder plannen" : "Sources and further planning"}</h2>
            <p>{article.sourcesIntro}</p>
            <ul>
              {article.sources.map((source) => (
                <li key={source.href}>
                  <a href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a>
                </li>
              ))}
            </ul>
          </section>
        </article>
      </section>
    </Layout>
  );
}
