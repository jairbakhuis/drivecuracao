const VALID_GA4_ID = /^G-[A-Z0-9]{10}$/;
const CAMPAIGN_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_id",
  "utm_term",
  "utm_content",
] as const;
const SAFE_PATHS = new Set([
  "/",
  "/cars",
  "/how-it-works",
  "/about",
  "/faq",
  "/review",
  "/for-rental-companies",
  "/auto-huren-curacao",
  "/car-rental-curacao-airport",
  "/cheap-car-rental-curacao",
  "/rent-a-car-willemstad",
  "/privacy",
  "/guides",
  "/guides/do-you-need-a-car-in-curacao",
  "/guides/heb-je-een-auto-nodig-op-curacao",
  "/guides/renting-a-car-at-curacao-airport",
  "/guides/auto-huren-op-curacao-airport",
  "/guides/driving-in-curacao",
  "/guides/autorijden-op-curacao",
]);
const SAFE_PAGE_TITLES: Record<string, string> = {
  "/": "Drive Curaçao — Rent a Car in Curaçao from Local Companies",
  "/cars": "Browse Curaçao Rental Cars | Drive Curaçao",
  "/how-it-works": "How Car Rental Requests Work | Drive Curaçao",
  "/about": "About Drive Curaçao | Local Car Rental Marketplace",
  "/faq": "Curaçao Car Rental FAQ | Drive Curaçao",
  "/review": "Review Your Curaçao Car Rental | Drive Curaçao",
  "/for-rental-companies": "For Curaçao Rental Companies | Drive Curaçao",
  "/auto-huren-curacao": "Auto Huren op Curaçao | Drive Curaçao",
  "/car-rental-curacao-airport": "Curaçao Airport Car Rental | Drive Curaçao",
  "/cheap-car-rental-curacao": "Affordable Car Rental in Curaçao | Drive Curaçao",
  "/rent-a-car-willemstad": "Rent a Car in Willemstad | Drive Curaçao",
  "/privacy": "Privacy Policy | Drive Curaçao",
  "/guides": "Curaçao Travel & Driving Guides | Drive Curaçao",
  "/guides/do-you-need-a-car-in-curacao": "Do You Need a Car in Curaçao? A Practical Guide | Drive Curaçao",
  "/guides/heb-je-een-auto-nodig-op-curacao": "Heb je een auto nodig op Curaçao? Praktische gids | Drive Curaçao",
  "/guides/renting-a-car-at-curacao-airport": "Renting a Car at Curaçao Airport: A Complete Guide | Drive Curaçao",
  "/guides/auto-huren-op-curacao-airport": "Auto huren op Curaçao Airport: Alles wat je moet weten | Drive Curaçao",
  "/guides/driving-in-curacao": "Driving in Curaçao: What Tourists Need to Know | Drive Curaçao",
  "/guides/autorijden-op-curacao": "Autorijden op Curaçao: Alles wat toeristen moeten weten | Drive Curaçao",
};
const SCRIPT_ID = "drivecuracao-ga4-script";
const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_PATTERN = /(?:^|\D)\+?\d[\d\s().-]{6,}\d(?:\D|$)/;
const SENSITIVE_CAMPAIGN_WORDS = /(?:^|[^a-z0-9])(?:booking|reservation|license|driver|pickup|return|flight|address|notes?|token|dob|birth|customer|contact|passport)(?:[^a-z0-9]|$)/i;

type Gtag = (...args: unknown[]) => void;

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: Gtag;
}

let activeMeasurementId: string | null = null;

export interface PageViewParameters {
  page_location: string;
  page_title: string;
  page_referrer: string;
}

export function isValidGa4MeasurementId(value: unknown): value is string {
  return typeof value === "string" && VALID_GA4_ID.test(value.trim());
}

function safeOrigin(origin: string): string {
  try {
    const url = new URL(origin);
    if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
  } catch {
    // Fall through to the production origin.
  }
  return "https://drivecuracao.com";
}

function safeRoute(pathname: string): string {
  const normalized = `/${pathname.split("/").filter(Boolean).join("/")}`.replace(/\/$/, "") || "/";
  return SAFE_PATHS.has(normalized) ? normalized : "/other";
}

function sanitizeUtmValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 160) return null;
  if (EMAIL_PATTERN.test(trimmed) || PHONE_PATTERN.test(trimmed) || SENSITIVE_CAMPAIGN_WORDS.test(trimmed)) return null;

  const sanitized = trimmed
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._~-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
  return sanitized || null;
}

export function buildSafePageLocation(
  pathname: string,
  search: string,
  origin: string,
): string {
  const url = new URL(safeRoute(pathname), safeOrigin(origin));
  const params = new URLSearchParams(search);

  for (const name of CAMPAIGN_PARAMS) {
    const value = params.get(name);
    if (!value) continue;
    const sanitized = sanitizeUtmValue(value);
    if (sanitized) url.searchParams.set(name, sanitized);
  }

  return `${url.origin}${url.pathname}${url.search}`;
}

export function getSafePageReferrer(
  documentReferrer: string,
  origin: string,
  previousInternalPage: string | null = null,
): string {
  if (previousInternalPage) return previousInternalPage;
  const currentOrigin = safeOrigin(origin);
  if (!documentReferrer) return "";

  try {
    const referrer = new URL(documentReferrer);
    if (referrer.protocol !== "http:" && referrer.protocol !== "https:") return "";
    return referrer.origin === currentOrigin ? `${currentOrigin}/` : referrer.origin;
  } catch {
    return "";
  }
}

export function sanitizePageTitle(title: string): string {
  const sanitized = title
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 120);
  if (EMAIL_PATTERN.test(sanitized) || PHONE_PATTERN.test(sanitized)) return "Drive Curaçao";
  return sanitized || "Drive Curaçao";
}

export function getSafePageTitle(pathname: string, documentTitle: string): string {
  const route = safeRoute(pathname);
  return SAFE_PAGE_TITLES[route] ?? (route === "/other" ? "Drive Curaçao" : sanitizePageTitle(documentTitle));
}

function sanitizeReferrerValue(referrerValue: string, pageOrigin: string): string {
  if (!referrerValue) return "";
  try {
    const referrer = new URL(referrerValue);
    if (referrer.protocol !== "http:" && referrer.protocol !== "https:") return "";
    if (referrer.origin !== pageOrigin) return referrer.origin;
    return buildSafePageLocation(referrer.pathname, referrer.search, referrer.origin);
  } catch {
    return "";
  }
}

export function sanitizePageViewParameters(parameters: PageViewParameters): PageViewParameters {
  let location: URL;
  try {
    location = new URL(parameters.page_location);
  } catch {
    location = new URL("https://drivecuracao.com/");
  }
  const pageLocation = buildSafePageLocation(location.pathname, location.search, location.origin);
  return {
    page_location: pageLocation,
    page_title: getSafePageTitle(location.pathname, parameters.page_title),
    page_referrer: sanitizeReferrerValue(parameters.page_referrer, location.origin),
  };
}

export function getConsentStorageKey(measurementId: string): string {
  return `drivecuracao.analytics-consent.v1:${measurementId}`;
}

export function startGa4(measurementId: string, initialPage: PageViewParameters): boolean {
  if (!isValidGa4MeasurementId(measurementId) || typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (activeMeasurementId === measurementId) return true;
  if (activeMeasurementId) stopGa4(activeMeasurementId);

  const analyticsWindow = window as AnalyticsWindow;
  Reflect.set(analyticsWindow, `ga-disable-${measurementId}`, false);
  analyticsWindow.dataLayer ??= [];
  analyticsWindow.dataLayer.length = 0;
  activeMeasurementId = measurementId;
  analyticsWindow.gtag = function () {
    if (activeMeasurementId === measurementId) analyticsWindow.dataLayer?.push(arguments);
  };
  const safePage = sanitizePageViewParameters(initialPage);
  analyticsWindow.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  analyticsWindow.gtag("js", new Date());
  analyticsWindow.gtag("set", safePage);
  analyticsWindow.gtag("config", measurementId, {
    send_page_view: false,
    page_location: safePage.page_location,
    page_referrer: safePage.page_referrer,
    page_title: safePage.page_title,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.drivecuracaoGa4 = "true";
    document.head.appendChild(script);
  }
  return true;
}

function clearGaCookies(): void {
  if (typeof document === "undefined") return;
  const cookieNames = document.cookie
    .split(";")
    .map((cookie) => cookie.trim().split("=", 1)[0])
    .filter((name) => /^_(?:ga(?:_|$)|gid$|gat(?:_|$))/.test(name));
  const hostname = typeof window === "undefined" ? "" : window.location.hostname;
  const domains = new Set<string | null>([null, hostname || null, hostname ? `.${hostname}` : null]);
  if (hostname === "drivecuracao.com" || hostname.endsWith(".drivecuracao.com")) {
    domains.add("drivecuracao.com");
    domains.add(".drivecuracao.com");
  }

  for (const name of cookieNames) {
    for (const domain of domains) {
      const domainPart = domain ? `; Domain=${domain}` : "";
      document.cookie = `${name}=; Max-Age=0; Path=/${domainPart}; SameSite=Lax`;
    }
  }
}

export function stopGa4(measurementId: string | null = activeMeasurementId): boolean {
  if (!measurementId || !isValidGa4MeasurementId(measurementId)) return false;
  if (typeof window === "undefined" || typeof document === "undefined") return false;

  const analyticsWindow = window as AnalyticsWindow;
  const wasActive = activeMeasurementId === measurementId;
  const script = document.getElementById(SCRIPT_ID);
  if (wasActive) activeMeasurementId = null;
  Reflect.set(analyticsWindow, `ga-disable-${measurementId}`, true);
  if (analyticsWindow.dataLayer) analyticsWindow.dataLayer.length = 0;
  if (wasActive || script) analyticsWindow.gtag = () => undefined;
  // Keep the tag runtime in place after a withdrawal. The disabled flag,
  // empty queue and no-op gtag prevent further events; re-acceptance reuses
  // this runtime instead of injecting a duplicate script.
  clearGaCookies();
  return true;
}

export function trackPageView(parameters: PageViewParameters): boolean {
  const analyticsWindow = typeof window === "undefined" ? null : window as AnalyticsWindow;
  if (!activeMeasurementId || !analyticsWindow?.gtag) return false;
  const safePage = sanitizePageViewParameters(parameters);
  analyticsWindow.gtag("set", safePage);
  analyticsWindow.gtag("event", "page_view", safePage);
  return true;
}

export function trackPartnerOutboundClick(partner: { id: string; name: string; referralUrl: string }): boolean {
  const analyticsWindow = typeof window === "undefined" ? null : window as AnalyticsWindow;
  if (!activeMeasurementId || !analyticsWindow?.gtag) return false;

  let linkDomain = "";
  try {
    linkDomain = new URL(partner.referralUrl).hostname;
  } catch {
    return false;
  }

  analyticsWindow.gtag("event", "partner_outbound_click", {
    partner_id: partner.id.slice(0, 60),
    partner_name: sanitizePageTitle(partner.name),
    link_domain: linkDomain,
    outbound: true,
  });
  return true;
}
