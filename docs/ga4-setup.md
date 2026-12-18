# DriveCuracao GA4 setup (Standard, free)

This implementation is consent-gated. **No Measurement ID is configured**, so the site loads no Google Analytics tag and sends no analytics data. Do not add an ID, merge, or deploy until Roel gives final approval.

## Create the GA4 property

1. Sign in to [Google Analytics](https://analytics.google.com/) with the Google account that should own DriveCuracao reporting.
2. Create a property named **DriveCuracao**. Choose Curaçao time zone (`America/Curacao`) and `XCG` as the reporting currency.
3. Add a **Web** data stream for `https://drivecuracao.com` and copy its `G-…` Measurement ID. GA4 Standard is sufficient; Google Analytics 360, BigQuery and other paid services are not required.
4. Turn off Enhanced Measurement automatic page views/history tracking and other automatic events. The site sends consent-gated manual page views, and the Google tag receives a sanitized global page context for partner and any enabled automatic events.

## Privacy settings to apply before activation

1. Under **Admin → Data settings → Data retention**, set event/user-level retention to **2 months** (the short retention option).
2. In the web stream’s Google tag settings, enable **Data redaction** for email addresses. If URL-query redaction is available, redact sensitive keys such as `pickup`, `return`, date/time fields, `email`, `phone`, `booking`, `reservation`, `notes`, `flight` and `token`. Do not redact approved UTM keys if source attribution is wanted; the website already omits all other query values.
3. Keep **Google Signals**, advertising features and ads personalization off. Do not link Google Ads or enable advertising audiences. The code explicitly sets `ad_storage`, `ad_user_data` and `ad_personalization` to denied, and disables Google Signals/ad personalization.
4. Do not add advertising click identifiers (`gclid`, `dclid`, `gbraid`, `wbraid`); they are excluded. Only `utm_source`, `utm_medium`, `utm_campaign`, `utm_id`, `utm_term` and `utm_content` can be included, after sanitization. Never put personal, booking, driver-license, email, phone or trip information in UTM values.

## Enable only after final approval

After Roel separately approves production activation, add a repository Actions **variable** (not a secret) named `VITE_GA_MEASUREMENT_ID` with the copied `G-…` ID under **Settings → Secrets and variables → Actions → Variables**. The build workflow reads that optional variable. It is currently absent. A valid ID only makes the consent prompt available; tracking starts only after a visitor chooses **Accept analytics**.

Visitors can reject or withdraw from the persistent footer **Privacy settings** control. The choice is stored per measurement ID and synchronized across open same-origin tabs. Withdrawal stops future events, disables the tag, clears queued events and accessible GA cookies, and keeps re-acceptance from injecting a duplicate tag. Details are on the public [/privacy](https://drivecuracao.com/privacy) page.

## Reports

- **Visitor statistics:** Reports snapshot / Realtime for users and visits.
- **Traffic sources:** Reports → Acquisition → Traffic acquisition; use the approved UTM tags above.
- **Country:** Reports → User → Demographics → Demographic details, with Country as the dimension. GA4 Standard provides broad country reporting without a paid service.
- **Great Value referrals:** Reports → Engagement → Events, filter for `partner_outbound_click`. To report partner values, add free event-scoped custom dimensions under Admin → Data display → Custom definitions for `partner_id`, `partner_name` and `link_domain`. The event does not alter the referral URL or send its query string.

When configured, GA4 event/user-level retention should remain at two months. Google may retain aggregated reports under its own terms. The public Privacy Policy describes marketplace request handling, analytics, cookies, retention, withdrawal and external partner links.
