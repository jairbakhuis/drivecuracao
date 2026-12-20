import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Wordmark } from "./Brand";
import { useOpenAnalyticsSettings } from "./AnalyticsConsent";
import { handleRepeatedRentalPartnersClick, RENTAL_PARTNERS_PATH, scrollToRentalPartners } from "../partnerNavigation";

const WHATSAPP = "https://wa.me/59995262538?text=Hi%2C%20I%27m%20interested%20in%20renting%20a%20car%20in%20Cura%C3%A7ao";

function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return scrolled;
}

/** Reveal children on scroll (adds .in to .reveal elements). */
export function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = ref.current?.querySelectorAll(".reveal");
    if (!els?.length) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("in")),
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

export default function Layout({ children, onHero = false }: { children: React.ReactNode; onHero?: boolean }) {
  const scrolled = useScrolled();
  const [menuOpen, setMenuOpen] = useState(false);
  const navLinksRef = useRef<HTMLDivElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const { pathname, hash } = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  const toggleMenu = () => {
    const nextOpen = !menuOpen;
    setMenuOpen(nextOpen);
    if (nextOpen) {
      window.requestAnimationFrame(() => navLinksRef.current?.querySelector<HTMLAnchorElement>("a")?.focus());
    } else {
      menuToggleRef.current?.focus();
    }
  };

  return (
    <>
      <nav className={`nav${scrolled ? " scrolled" : ""}${onHero ? " on-hero" : " scrolled"}`}>
        <div className="container nav-inner">
          <Link to="/" aria-label="Drive Curaçao home"><Wordmark /></Link>
          <div
            ref={navLinksRef}
            id="primary-navigation"
            className={`nav-links${menuOpen ? " open" : ""}`}
            onKeyDown={(event) => {
              if (event.key === "Escape" && menuOpen) {
                event.preventDefault();
                setMenuOpen(false);
                menuToggleRef.current?.focus();
              }
            }}
          >
            <NavLink to="/cars">Browse cars</NavLink>
            <Link
              to={RENTAL_PARTNERS_PATH}
              onClick={(event) => {
                setMenuOpen(false);
                handleRepeatedRentalPartnersClick(pathname, hash, event, scrollToRentalPartners);
              }}
            >
              Rental Partners
            </Link>
            <NavLink to="/how-it-works">How it works</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/faq">FAQ</NavLink>
            <NavLink to="/for-rental-companies">List your cars</NavLink>
            <a className="btn btn-coral nav-cta" href={WHATSAPP} target="_blank" rel="noreferrer">Get help</a>
          </div>
          <button
            ref={menuToggleRef}
            className="nav-mobile-toggle"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-controls="primary-navigation"
            aria-expanded={menuOpen}
            onClick={toggleMenu}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </nav>
      <main>{children}</main>
      <Footer />
    </>
  );
}

function Footer() {
  const openAnalyticsSettings = useOpenAnalyticsSettings();

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-about">
            <Wordmark light />
            <p>
              Explore live marketplace categories from local rental companies or follow clearly marked
              partner links to book on their own websites. Marketplace requests are paid directly to the
              rental company at pickup.
            </p>
          </div>
          <div>
            <h4>Explore</h4>
            <Link to="/cars">Browse cars</Link>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/about">About us</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/for-rental-companies">List your cars</Link>
          </div>
          <div>
            <h4>Car rental guides</h4>
            <Link to="/guides/">Travel &amp; driving guides</Link>
            <Link to="/auto-huren-curacao">Auto huren Curaçao</Link>
            <Link to="/car-rental-curacao-airport">Curaçao airport car rental</Link>
            <Link to="/cheap-car-rental-curacao">Cheap car rental Curaçao</Link>
            <Link to="/rent-a-car-willemstad">Rent a car Willemstad</Link>
          </div>
          <div>
            <h4>Contact</h4>
            <a href={WHATSAPP} target="_blank" rel="noreferrer">WhatsApp us</a>
            <a href="mailto:hello@drivecuracao.com">hello@drivecuracao.com</a>
            <Link to="/privacy">Privacy Policy</Link>
            <span style={{ display: "block", padding: "5px 0", fontSize: 14.5, opacity: 0.72 }}>Willemstad, Curaçao</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Drive Curaçao. Live inventory comes from participating local rental companies; external affiliate links are booked on partner websites.</span>
          <span className="footer-bottom-meta">
            <span>Made in Curaçao</span>
            <button
              className="footer-privacy-settings"
              type="button"
              aria-controls="analytics-preferences"
              onClick={openAnalyticsSettings}
            >
              Privacy settings
            </button>
          </span>
        </div>
      </div>
    </footer>
  );
}

export { WHATSAPP };
