import { RENTAL_PARTNERS } from "../data/rentalPartners";

/** Clearly separated external referral links; never mix these with live inventory. */
export default function RentalPartners() {
  return (
    <section className="section rental-partners-section" aria-labelledby="rental-partners-heading">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">External rental partners</span>
          <h2 id="rental-partners-heading">Explore more rental options</h2>
          <p>
            These are referral links to independent rental websites—not live cars, prices, or bookings
            in the Drive Curaçao marketplace.
          </p>
        </div>

        <div className="rental-partner-grid">
          {RENTAL_PARTNERS.map((partner) => (
            <article className="rental-partner-card reveal" key={partner.id}>
              <span className="rental-partner-label">External affiliate</span>
              <h3>{partner.name}</h3>
              <p>{partner.description}</p>
              <p className="rental-partner-note">
                Availability, prices, booking, payment, and rental terms are handled on the partner’s website.
              </p>
              <a
                className="rental-partner-link"
                href={partner.referralUrl}
                target="_blank"
                rel="sponsored nofollow noopener noreferrer"
                aria-label={`Visit ${partner.name} website (opens in a new tab)`}
              >
                Visit partner website
                <svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3h7v7M13 3 6.5 9.5" />
                  <path d="M11 9v4H3V5h4" />
                </svg>
              </a>
            </article>
          ))}
        </div>

        <p className="rental-partner-disclosure">
          Affiliate disclosure: Drive Curaçao may earn a commission when you use these links. The partner
          manages the booking and its terms; affiliate referrals are separate from live marketplace inventory.
        </p>
      </div>
    </section>
  );
}
