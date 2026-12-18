import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  buildSafePageLocation,
  getConsentStorageKey,
  getSafePageReferrer,
  getSafePageTitle,
  isValidGa4MeasurementId,
  startGa4,
  stopGa4,
  trackPageView,
  type PageViewParameters,
} from "../analytics";

type ConsentChoice = "accepted" | "rejected" | null;

const AnalyticsSettingsContext = createContext<() => void>(() => undefined);

export function useOpenAnalyticsSettings(): () => void {
  return useContext(AnalyticsSettingsContext);
}

function parseConsent(value: string | null): ConsentChoice {
  return value === "accepted" || value === "rejected" ? value : null;
}

function getStoredConsent(measurementId: string | null): ConsentChoice {
  if (!measurementId || typeof window === "undefined") return null;
  try {
    return parseConsent(window.localStorage.getItem(getConsentStorageKey(measurementId)));
  } catch {
    return null;
  }
}

function saveConsent(measurementId: string, consent: Exclude<ConsentChoice, null>): void {
  try {
    window.localStorage.setItem(getConsentStorageKey(measurementId), consent);
  } catch {
    // The in-memory choice still applies in this tab when storage is unavailable.
  }
}

export function AnalyticsConsentProvider({
  children,
  measurementId,
}: {
  children: ReactNode;
  measurementId?: string;
}) {
  const { pathname, search } = useLocation();
  const validMeasurementId = isValidGa4MeasurementId(measurementId) ? measurementId : null;
  const [consent, setConsent] = useState<ConsentChoice>(() => getStoredConsent(validMeasurementId));
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeading = useRef(false);
  const lastConsentRef = useRef<ConsentChoice>(consent);
  const lastPageLocationRef = useRef<string | null>(null);
  const previousPageLocationRef = useRef<string | null>(null);
  const pageLocation = buildSafePageLocation(pathname, search, window.location.origin);
  const showBanner = Boolean(validMeasurementId && consent === null && !bannerDismissed);
  const panelOpen = preferencesOpen || showBanner;

  // Storage events are emitted in other same-origin tabs, not in the tab
  // which made the choice. Keep this tab's state and tag in sync immediately.
  useEffect(() => {
    if (!validMeasurementId) return;
    const storageKey = getConsentStorageKey(validMeasurementId);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      const next = event.key === null ? null : parseConsent(event.newValue);
      if (next !== "accepted") stopGa4(validMeasurementId);
      setConsent(next);
      setBannerDismissed(false);
      setPreferencesOpen(next === null);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [validMeasurementId]);

  useEffect(() => {
    if (!validMeasurementId || consent !== "accepted") {
      stopGa4(validMeasurementId);
      lastPageLocationRef.current = null;
      previousPageLocationRef.current = null;
      lastConsentRef.current = consent;
      return;
    }

    if (lastConsentRef.current !== "accepted") {
      lastPageLocationRef.current = null;
      previousPageLocationRef.current = null;
    }
    if (lastPageLocationRef.current === pageLocation) return;

    const pageView: PageViewParameters = {
      page_location: pageLocation,
      page_title: getSafePageTitle(pathname, document.title),
      page_referrer: getSafePageReferrer(
        document.referrer,
        window.location.origin,
        previousPageLocationRef.current,
      ),
    };

    // The first accepted page seeds a sanitized global context before gtag
    // config. trackPageView refreshes that context before each SPA page_view;
    // partner and any enabled automatic events inherit the same safe values.
    if (!startGa4(validMeasurementId, pageView)) return;
    if (trackPageView(pageView)) {
      previousPageLocationRef.current = pageLocation;
      lastPageLocationRef.current = pageLocation;
    }
    lastConsentRef.current = "accepted";
  }, [consent, pageLocation, pathname, validMeasurementId]);

  useEffect(() => {
    if (preferencesOpen && shouldFocusHeading.current) {
      headingRef.current?.focus();
      shouldFocusHeading.current = false;
    }
  }, [preferencesOpen]);

  function openPreferences(): void {
    setBannerDismissed(false);
    shouldFocusHeading.current = true;
    setPreferencesOpen(true);
  }

  function chooseConsent(choice: Exclude<ConsentChoice, null>): void {
    if (!validMeasurementId) return;
    if (choice === "rejected") stopGa4(validMeasurementId);
    saveConsent(validMeasurementId, choice);
    setConsent(choice);
    setPreferencesOpen(false);
    setBannerDismissed(false);
  }

  function closePreferences(): void {
    setPreferencesOpen(false);
    if (consent === null) setBannerDismissed(true);
  }

  return (
    <AnalyticsSettingsContext.Provider value={openPreferences}>
      {children}
      {panelOpen && (
        <section
          id="analytics-preferences"
          className="analytics-consent-panel"
          role="region"
          aria-labelledby="analytics-preferences-title"
        >
          <div className="analytics-consent-copy">
            <h2 id="analytics-preferences-title" ref={headingRef} tabIndex={-1}>
              Privacy settings
            </h2>
            {validMeasurementId ? (
              <>
                <p>
                  Optional analytics helps us understand visits, broad traffic sources, country reports and
                  partner-link clicks. Booking and contact details are not included. <Link to="/privacy">Privacy Policy</Link>.
                </p>
                {consent && <p className="analytics-consent-current">Analytics {consent}.</p>}
              </>
            ) : (
              <p>
                Analytics is not configured. No Google tag or analytics data is sent. <Link to="/privacy">Privacy Policy</Link>.
              </p>
            )}
          </div>
          <div className="analytics-consent-actions">
            {validMeasurementId && (
              <>
                <button className="btn btn-ghost" type="button" onClick={() => chooseConsent("rejected")}>
                  Reject analytics
                </button>
                <button className="btn btn-ghost" type="button" onClick={() => chooseConsent("accepted")}>
                  Accept analytics
                </button>
              </>
            )}
            <button className="analytics-consent-close" type="button" onClick={closePreferences}>
              Close
            </button>
          </div>
        </section>
      )}
    </AnalyticsSettingsContext.Provider>
  );
}
