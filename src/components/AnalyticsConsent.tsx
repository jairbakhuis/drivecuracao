import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  buildSafePageLocation,
  getSafePageTitle,
  getConsentStorageKey,
  getSafePageReferrer,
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

function getStoredConsent(measurementId: string | null): ConsentChoice {
  if (!measurementId || typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(getConsentStorageKey(measurementId));
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

function saveConsent(measurementId: string, consent: Exclude<ConsentChoice, null>): void {
  try {
    window.localStorage.setItem(getConsentStorageKey(measurementId), consent);
  } catch {
    // Analytics can still honor the in-memory choice if storage is unavailable.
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

  useEffect(() => {
    if (validMeasurementId && consent === "accepted") {
      startGa4(validMeasurementId);
    } else {
      stopGa4(validMeasurementId);
    }
  }, [consent, validMeasurementId]);

  useEffect(() => {
    if (!validMeasurementId || consent !== "accepted") {
      if (lastConsentRef.current === "accepted") {
        lastPageLocationRef.current = null;
        previousPageLocationRef.current = null;
      }
      lastConsentRef.current = consent;
      return;
    }

    if (lastConsentRef.current !== "accepted") {
      lastPageLocationRef.current = null;
      previousPageLocationRef.current = null;
    }
    if (lastPageLocationRef.current === pageLocation) return;

    const pageReferrer = getSafePageReferrer(
      document.referrer,
      window.location.origin,
      previousPageLocationRef.current,
    );
    const pageView: PageViewParameters = {
      page_location: pageLocation,
      page_title: getSafePageTitle(pathname, document.title),
      page_referrer: pageReferrer,
    };

    if (trackPageView(pageView)) {
      previousPageLocationRef.current = pageLocation;
      lastPageLocationRef.current = pageLocation;
    }
    lastConsentRef.current = "accepted";
  }, [consent, pageLocation, validMeasurementId]);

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
                  Google Analytics is optional. If you accept, it measures visitor totals, traffic sources,
                  country-level reports, and clicks on rental-partner links. We omit trip-date and time
                  parameters, keep only approved campaign tags, and reduce external referrers to their origin.
                  You can change this choice here at any time.
                </p>
                {consent && <p className="analytics-consent-current">Current choice: analytics {consent}.</p>}
              </>
            ) : (
              <p>
                Analytics is not configured on this site. No analytics script is loaded and no analytics data
                is sent. If it is configured and approved later, you will be asked for consent before tracking.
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
