import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import guideContent from "../data/travelGuides.json";

interface GuideCard {
  path: string;
  languageLabel: string;
  cardLinkLabel: string;
  cardTitle: string;
  cardDescription: string;
}

interface GuidesContent {
  landing: {
    headline: string;
    dek: string;
    intro: string;
    sectionTitle: string;
    sectionIntro: string;
  };
  articles: GuideCard[];
}

const content = guideContent as GuidesContent;

export default function Guides() {
  return (
    <Layout>
      <header className="page-hero" style={{ "--hero-img": "url(/images/hero-how.jpg)" } as React.CSSProperties}>
        <div className="container">
          <span className="eyebrow on-dark">Travel &amp; driving guides</span>
          <h1>{content.landing.headline}</h1>
          <p>{content.landing.dek}</p>
        </div>
      </header>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>{content.landing.sectionTitle}</h2>
            <p>{content.landing.intro}</p>
            <p>{content.landing.sectionIntro}</p>
          </div>

          <div className="guide-grid">
            {content.articles.map((article) => (
              <article className="guide-card" key={article.path}>
                <span className="guide-language">{article.languageLabel}</span>
                <h3><Link to={article.path}>{article.cardTitle}</Link></h3>
                <p>{article.cardDescription}</p>
                <Link className="guide-card-link" to={article.path}>
                  {article.cardLinkLabel} <span aria-hidden="true">→</span>
                </Link>
              </article>
            ))}
          </div>

          <p className="guide-index-note">
            Looking for rental information in Dutch? Visit our <Link to="/auto-huren-curacao/">Auto huren op Curaçao guide</Link>.
          </p>
        </div>
      </section>
    </Layout>
  );
}
