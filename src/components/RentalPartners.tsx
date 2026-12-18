import { RENTAL_PARTNERS } from "../data/rentalPartners";
import { trackPartnerOutboundClick } from "../analytics";

/** Clearly separated external referral links; never mix these with live inventory. */
export default function RentalPartners() {
  return (
    <section id="rental-partners" className="section rental-partners-section" aria-labelledby="rental-partners-heading">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">More ways to explore</span>
          <h2 id="rental-partners-heading" tabIndex={-1}>Our Rental Partners</h2>
          <p>
            Discover additional rental options. External partner bookings are handled directly on their
            websites and are separate from live marketplace inventory.
          </p>
        </div>

        <div className="rental-partner-grid">
          {RENTAL_PARTNERS.map((partner) => (
            <article className="rental-partner-card reveal" key={partner.id}>
              <span className="rental-partner-label">Local Rental Partner</span>
              <h3>{partner.name}</h3>
              <p>{partner.description}</p>
              <p className="rental-partner-note">
                Prices, availability and rental terms are managed directly by our rental partner.
              </p>
              <a
                className="rental-partner-link"
                href={partner.referralUrl}
                onClick={() => trackPartnerOutboundClick(partner)}
                target="_blank"
                rel="sponsored nofollow noopener noreferrer"
                aria-label={`Explore Rental Cars with ${partner.name} (opens in a new tab)`}
              >
                Explore Rental Cars
                <svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3h7v7M13 3 6.5 9.5" />
                  <path d="M11 9v4H3V5h4" />
                </svg>
              </a>
              <p className="rental-partner-disclosure">
                Paid partner link.
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
