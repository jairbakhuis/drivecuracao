# DriveCuracao GA4 setup (Standard, free)

This implementation is consent-gated. **No Measurement ID is currently configured**, so the site loads no Google Analytics script and sends no analytics data. Do not add the ID, merge, or deploy this branch until Roel gives final approval.

## Create the GA4 property

1. Sign in to [Google Analytics](https://analytics.google.com/) with the Google account that should own DriveCuracao reporting.
2. Create a property named **DriveCuracao**. Choose the Curaçao time zone (`America/Curacao`) and `XCG` as the reporting currency.
3. Add a **Web** data stream for `https://drivecuracao.com` and copy its `G-…` Measurement ID. GA4 Standard is sufficient; Google Analytics 360, BigQuery, and other paid services are not required.
4. In the web stream, turn off Enhanced Measurement's automatic page views/history tracking and other automatic events. This site sends manual, consent-gated page views and a manual rental-partner click event; disabling automatic collection prevents duplicate or unconsented events. Google Signals/ad personalization should remain off.

## Enable only after final approval

After Roel separately approves production activation, add a repository Actions **variable** (not a secret) named `VITE_GA_MEASUREMENT_ID` with the copied `G-…` ID under **Settings → Secrets and variables → Actions → Variables**. The build workflow reads that optional variable. It is currently absent. With no valid ID, GA4 remains inactive even if a visitor opens Privacy settings.

When enabled, tracking still starts only after the visitor chooses **Accept analytics**. A visitor can reject, or withdraw later from the persistent **Privacy settings** footer control. Withdrawal disables future events and removes the site's GA cookies. The code does not set an ID, send automatic history page views, include trip dates/times or arbitrary query strings, or send full referrer URLs.

## Reports

- **Visitor statistics:** Reports snapshot / Realtime for active users and visits.
- **Traffic sources:** Reports → Acquisition → Traffic acquisition; use the approved `utm_source`, `utm_medium`, `utm_campaign`, `utm_id`, `utm_term`, and `utm_content` tags on campaign links. Google click IDs (`gclid`, `dclid`, `gbraid`, `wbraid`) are the only other query values allowed into page-location reporting.
- **Country:** Reports → User → Demographics → Demographic details, with Country as the dimension. GA4 Standard derives broad location for reporting; no paid service is required.
- **Great Value referrals:** Reports → Engagement → Events, filter for `partner_outbound_click`. To report its values by partner, add free event-scoped custom dimensions under Admin → Data display → Custom definitions for `partner_id`, `partner_name`, and `link_domain`. The event does not change the referral link or transmit its query string.

Reports populate only after the property is activated and visitors consent. Do not use personal information, email addresses, phone numbers, booking details, or trip dates in campaign tags.
