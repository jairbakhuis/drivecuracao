const VALID_GA4_ID = /^G-[A-Z0-9]{10}$/;
const CAMPAIGN_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_id",
  "utm_term",
  "utm_content",
  "gclid",
  "dclid",
  "gbraid",
  "wbraid",
] as const;
const GOOGLE_CLICK_IDS = new Set<string>(["gclid", "dclid", "gbraid", "wbraid"]);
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
};
const SCRIPT_ID = "drivecuracao-ga4-script";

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
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  if (/(?:^|\D)\+?\d[\d\s().-]{6,}\d(?:\D|$)/.test(trimmed)) return null;

  const sanitized = trimmed
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._~-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
  return sanitized || null;
}

function sanitizeClickId(value: string): string | null {
  const trimmed = value.trim();
  return /^[A-Za-z0-9_-]{8,160}$/.test(trimmed) ? trimmed : null;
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
    const sanitized = GOOGLE_CLICK_IDS.has(name) ? sanitizeClickId(value) : sanitizeUtmValue(value);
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
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitized)) return "Drive Curaçao";
  return sanitized || "Drive Curaçao";
}

export function getSafePageTitle(pathname: string, documentTitle: string): string {
  const route = safeRoute(pathname);
  return SAFE_PAGE_TITLES[route] ?? (route === "/other" ? "Drive Curaçao" : sanitizePageTitle(documentTitle));
}

export function getConsentStorageKey(measurementId: string): string {
  return `drivecuracao.analytics-consent.v1:${measurementId}`;
}

export function startGa4(measurementId: string): boolean {
  if (!isValidGa4MeasurementId(measurementId) || typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (activeMeasurementId === measurementId) return true;
  if (activeMeasurementId) stopGa4(activeMeasurementId);

  const analyticsWindow = window as AnalyticsWindow;
  Reflect.set(analyticsWindow, `ga-disable-${measurementId}`, false);
  analyticsWindow.dataLayer = [];
  activeMeasurementId = measurementId;
  analyticsWindow.gtag = (...args: unknown[]) => {
    if (activeMeasurementId === measurementId) analyticsWindow.dataLayer?.push(args);
  };
  analyticsWindow.gtag("js", new Date());
  analyticsWindow.gtag("config", measurementId, {
    send_page_view: false,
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
  script?.remove();
  clearGaCookies();
  return true;
}

export function trackPageView(parameters: PageViewParameters): boolean {
  const analyticsWindow = typeof window === "undefined" ? null : window as AnalyticsWindow;
  if (!activeMeasurementId || !analyticsWindow?.gtag) return false;
  analyticsWindow.gtag("event", "page_view", parameters);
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
