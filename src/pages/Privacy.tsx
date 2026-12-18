import Layout from "../components/Layout";
import { isValidGa4MeasurementId } from "../analytics";

export default function Privacy() {
  const analyticsConfigured = isValidGa4MeasurementId(import.meta.env.VITE_GA_MEASUREMENT_ID);
  return (
    <Layout>
      <section className="section privacy-policy-section">
        <div className="container prose privacy-policy">
          <p className="eyebrow">Your privacy</p>
          <h1>Privacy Policy</h1>
          <p><strong>Last updated: December 18, 2026</strong></p>
          <p>
            Drive Curaçao helps visitors compare rental-car options from local companies. This policy explains
            information processed by this website, its marketplace service, optional analytics, and external partners.
          </p>

          <h2>Marketplace searches and requests</h2>
          <p>
            To show dated inventory, the website sends the selected pick-up and return dates to the SuaveCars
            marketplace API. If you submit a marketplace request, the form can include your name, email, phone,
            date of birth, country, driver-license details, rental dates and times, pick-up/drop-off details,
            flight number, notes and selected extras. The request is sent through the marketplace API for
            processing and routing to the rental company you selected so it can respond and handle the rental.
            No account is required to search.
          </p>
          <p>
            The marketplace API is provided through Supabase. Drive Curaçao does not control the selected rental
            company’s subsequent use or retention of a request. Contact that company for its privacy practices
            and retention period before submitting information you do not want to share.
          </p>

          <h2>Optional Google Analytics</h2>
          <p>
            {analyticsConfigured
              ? "A GA4 property is configured, but its tag loads and collects analytics only after you choose Accept analytics."
              : "No GA4 Measurement ID is configured in this release, so no Google Analytics tag is loaded and no analytics data is sent."}{" "}
            When enabled, analytics is used for page visits, broad traffic sources, country-level reports and
            rental-partner link clicks. You can reject or withdraw consent at any time using Privacy settings
            in the footer; that choice is shared with other open tabs on this site.
          </p>
          <p>
            Analytics events use an allow-listed page path, a fixed page title, approved UTM campaign tags and
            an origin-only external referrer. Pick-up/return details, search data, booking/request fields,
            contact details, driver-license information, arbitrary URL parameters and advertising click IDs are
            not included in GA4 event data. The browser’s request to Google may include an IP address and
            device/browser information; Google uses network information to provide country-level reporting.
            When enabled, Google Signals, advertising features and ads personalization remain off, and email
            redaction is enabled in the property. Google may process data outside Curaçao under its own terms. See Google’s{" "}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
            {" "}and{" "}
            <a href="https://support.google.com/analytics/answer/6004245" target="_blank" rel="noopener noreferrer">
              Analytics data and privacy information
            </a>.
          </p>

          <h2>Cookies, storage and retention</h2>
          <p>
            The analytics choice is saved in this browser’s local storage. If GA4 is enabled and you opt in,
            Google Analytics may set first-party cookies such as <code>_ga</code> and <code>_ga_*</code> to
            distinguish browsers and measure visits. These analytics cookies are not set by this site before
            acceptance. Rejecting or withdrawing stops future events and removes accessible GA cookies.
          </p>
          <p>
            When GA4 is configured, its event/user-level data retention will be set to two months. Google may
            retain aggregated reports under its own policies. Marketplace request retention is managed by the
            marketplace service and the selected rental company, not by this analytics setting.
          </p>

          <h2>External rental partners</h2>
          <p>
            External partner links open on the partner’s website. Great Value Car Rental links include a referral
            code, and the link is identified as a paid partner link. Partner websites control their own booking,
            payment, cookies and privacy practices; review their policies before providing information. Clicking
            an external link does not send your marketplace request or booking form to that partner.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about this policy or a request submitted through Drive Curaçao? Email{" "}
            <a href="mailto:hello@drivecuracao.com">hello@drivecuracao.com</a>.
          </p>
        </div>
      </section>
    </Layout>
  );
}
