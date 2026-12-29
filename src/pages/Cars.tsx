import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Layout, { useReveal } from "../components/Layout";
import CategoryCard from "../components/CategoryCard";
import BookingModal from "../components/BookingModal";
import PriceLines from "../components/PriceLines";
import {
  CategoryOffer, BookingResult, PartnerReqs, DisplayCurrency, DISPLAY_CURRENCIES,
  listCategories, groupOffers, insuranceExtrasForOffer, ratingFor, taxNote, offerTier, displayPrice, formatPrice, bookedPriceLines,
} from "../api";
import { todayPlus, rentalDaysBetween, addCalendarDays, isCalendarDate, isClockTime } from "../utils";
import { IconCalendar, IconCheck } from "../components/Icons";
import { RENTAL_PARTNERS_PATH } from "../partnerNavigation";
import { rememberRequest, totalsByCurrency, type VisitRequest } from "../visitRequests";

interface Confirmation {
  result: BookingResult;
  /** Currency of the amounts in the result. */
  currency: string;
  /** Every request of this visit, this one included. */
  requests: readonly VisitRequest[];
}

export default function Cars() {
  const [params, setParams] = useSearchParams();
  const [pickupDate, setPickupDate] = useState(params.get("pickup") || todayPlus(3));
  const [returnDate, setReturnDate] = useState(params.get("return") || todayPlus(8));
  const [pickupTime, setPickupTime] = useState(params.get("pickupTime") || "10:00");
  const [returnTime, setReturnTime] = useState(params.get("returnTime") || "10:00");
  const [offers, setOffers] = useState<CategoryOffer[] | null>(null);
  const [partners, setPartners] = useState<Record<string, PartnerReqs>>({});
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>(() => {
    try {
      const v = localStorage.getItem("dc");
      if (v === "ANG") return "XCG";
      if (v && (DISPLAY_CURRENCIES as readonly string[]).includes(v)) return v as DisplayCurrency;
    } catch { /* ignore */ }
    return "USD";
  });
  const changeCurrency = (c: DisplayCurrency) => {
    setDisplayCurrency(c);
    try { localStorage.setItem("dc", c); } catch { /* ignore */ }
  };
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ offer: CategoryOffer; preselectExtraId?: string } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const reveal = useReveal();

  // One card per car CLASS (cheapest partner wins) — the storefront is
  // white-label, so the customer picks a class, never a company.
  const groups = useMemo(() => groupOffers(offers || [], partners), [offers, partners]);
  const rentalDays = useMemo(
    () => rentalDaysBetween(pickupDate, pickupTime, returnDate, returnTime),
    [pickupDate, pickupTime, returnDate, returnTime],
  );
  const datesValid = isCalendarDate(pickupDate) && isCalendarDate(returnDate) && pickupDate < returnDate && pickupDate >= todayPlus(0)
    && isClockTime(pickupTime) && isClockTime(returnTime);

  // Keep the return date sane: never before/equal to pickup. The shift keeps the
  // number of calendar days, so equal times are used here on purpose.
  const changePickup = (d: string) => {
    setPickupDate(d);
    if (d >= returnDate) setReturnDate(addCalendarDays(d, rentalDaysBetween(pickupDate, "00:00", returnDate, "00:00")));
  };

  // Keep the shareable URL in sync with both dates and Curaçao-local times.
  useEffect(() => {
    setParams({ pickup: pickupDate, return: returnDate, pickupTime, returnTime }, { replace: true });
  }, [pickupDate, returnDate, pickupTime, returnTime, setParams]);

  // Re-fetch availability whenever the dates change (date-aware listing).
  // Never substitute an undated listing if the date-aware request fails: that
  // could present unavailable cars as available for the selected dates.
  useEffect(() => {
    if (!datesValid) {
      setOffers(null);
      setPartners({});
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setLoadError(null);
    setOffers(null);
    setPartners({});
    // Always coerce to an array — a malformed/unexpected response must resolve to
    // "no cars", never crash the render (which would leave the section blank).
    const asList = (r: { categories?: unknown }) => (Array.isArray(r?.categories) ? (r.categories as CategoryOffer[]) : []);
    (async () => {
      try {
        const r = await listCategories(pickupDate, returnDate);
        if (!cancelled) { setOffers(asList(r)); setPartners(r.partners || {}); }
      } catch {
        if (!cancelled) {
          setLoadError("We couldn't confirm availability for those dates. Please try again in a moment.");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [pickupDate, returnDate, datesValid]);

  return (
    <Layout>
      <div className="cars-page">
      <header className="page-hero" style={{ "--hero-img": "url(/images/hero-cars.jpg)" } as React.CSSProperties}>
        <div className="container" style={{ position: "relative", zIndex: 2 }}>
          <span className="eyebrow on-dark">Browse cars</span>
          <h1>Find your car in Curaçao</h1>
          <p>Pick your dates and choose a category. Every car comes from a licensed local company — you pay at pickup.</p>

          <div className="search-card" style={{ marginTop: 28 }}>
            <div className="search-grid">
              <div className="field">
                <label htmlFor="cars-pickup-date"><IconCalendar size={14} /> Pick-up date</label>
                <input id="cars-pickup-date" type="date" value={pickupDate} min={todayPlus(0)} onChange={(e) => changePickup(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cars-pickup-time">Pick-up time (Curaçao local time)</label>
                <input id="cars-pickup-time" type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cars-return-date"><IconCalendar size={14} /> Return date</label>
                <input id="cars-return-date" type="date" value={returnDate} min={isCalendarDate(pickupDate) ? addCalendarDays(pickupDate, 1) : todayPlus(1)} onChange={(e) => setReturnDate(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cars-return-time">Return time (Curaçao local time)</label>
                <input id="cars-return-time" type="time" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} />
              </div>
              <div className="field" style={{ justifyContent: "flex-end" }}>
                <div className="btn btn-dark" style={{ pointerEvents: "none" }}>
                  {datesValid ? <>{rentalDays} day{rentalDays !== 1 ? "s" : ""}</> : "–"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="section" ref={reveal}>
        <div className="container">
          {confirmation ? (
            <div className="confirm">
              {(() => {
                const { result, currency: sourceCurrency, requests } = confirmation;
                return (
                  <>
              <div className="big"><IconCheck size={30} /></div>
              <h2>{result.confirmed ? "Your car is booked" : "Request received"}</h2>
              {result.confirmed ? (
                <p>
                  Booking <strong>{result.reservation_number}</strong> is <strong>confirmed</strong>. The rental
                  company will email you the pickup details and their name shortly.
                </p>
              ) : (
                <p>
                  Your request <strong>{result.reservation_number}</strong> is in. We're confirming availability
                  with the rental company and you'll get an email shortly with the full details.
                </p>
              )}
              <PriceLines
                lines={bookedPriceLines(result).map(([label, amount]) => [label, formatPrice(amount, sourceCurrency)])}
                totals={[["Total", formatPrice(result.total_amount, sourceCurrency)]]}
                note={`For ${result.rental_days} day${result.rental_days !== 1 ? "s" : ""} — payment at pickup`}
              />
              {sourceCurrency !== displayCurrency && (
                <p className="currency-note">
                  About {displayPrice(result.total_amount, sourceCurrency, displayCurrency)}; the rental company charges in {sourceCurrency} at pickup.
                </p>
              )}
              {requests.length > 1 && (
                <>
                  <h3>Your requests this visit</h3>
                  <PriceLines
                    lines={requests.map((r) => [
                      `${r.carName} · ${r.reservationNumber} · ${r.rentalDays} day${r.rentalDays !== 1 ? "s" : ""}`,
                      formatPrice(r.total, r.currency),
                    ])}
                    totals={totalsByCurrency(requests).map(({ currency, total }, _index, all) => [
                      all.length > 1 ? `Combined total in ${currency}` : "Combined total",
                      formatPrice(total, currency),
                    ])}
                  />
                </>
              )}
              <button className="btn btn-teal" style={{ marginTop: 10 }} onClick={() => setConfirmation(null)}>
                Browse more cars
              </button>
                  </>
                );
              })()}
            </div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
                <h2 style={{ fontSize: 26 }}>Available cars</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div className="cur-switch" role="group" aria-label="Display currency">
                    {DISPLAY_CURRENCIES.map((c) => (
                      <button key={c} className={c === displayCurrency ? "on" : ""} onClick={() => changeCurrency(c)}>{c}</button>
                    ))}
                  </div>
                  <span className="currency-disclaimer">Per day · converted prices are estimates · pay in partner currency at pickup</span>
                </div>
              </div>

              {loadError && <p className="state-msg card" role="alert">{loadError}</p>}
              {!datesValid && <p className="state-msg card" role="alert">Choose a valid future pick-up date and time, and a return date after pick-up.</p>}
              {!loadError && datesValid && offers === null && <p className="state-msg">Checking availability…</p>}
              {!loadError && datesValid && offers !== null && groups.length === 0 && (
                <div className="state-msg card no-cars-state">
                  <h3>Looking for more rental options?</h3>
                  <p>No marketplace cars are available for these dates. Try different dates, or message us on WhatsApp and we'll help you find one.</p>
                  <Link className="btn btn-partner" to={RENTAL_PARTNERS_PATH}>
                    Explore Our Rental Partners <span aria-hidden="true">→</span>
                  </Link>
                </div>
              )}

              <div className="cats">
                {groups.map((g) => {
                  return (
                    <CategoryCard
                      key={g.key}
                      offer={g.best}
                      offers={g.alternatives}
                      lowestPriceOffer={g.lowestPriceOffer}
                      title={g.title}
                      disabled={!datesValid}
                      displayCurrency={displayCurrency}
                      rating={ratingFor(g.best, partners)}
                      ratingForOffer={(o) => ratingFor(o, partners)}
                      insuranceForOffer={(o) => insuranceExtrasForOffer(o, partners)}
                      taxNoteForOffer={(o) => taxNote(partners[o.tenant_id])}
                      tier={offerTier(g.best)}
                      onBook={(o, preselectExtraId) => setSelected({
                        offer: o,
                        ...(preselectExtraId ? { preselectExtraId } : {}),
                      })}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {selected && (
        <BookingModal
          offer={selected.offer}
          reqs={partners[selected.offer.tenant_id]}
          preselectExtraId={selected.preselectExtraId}
          displayCurrency={displayCurrency}
          pickupDate={pickupDate}
          returnDate={returnDate}
          pickupTime={pickupTime}
          returnTime={returnTime}
          rentalDays={rentalDays}
          onClose={() => setSelected(null)}
          onBooked={(result) => {
            const currency = result.currency || selected.offer.currency;
            const requests = rememberRequest({
              reservationNumber: result.reservation_number,
              carName: selected.offer.name,
              rentalDays: result.rental_days,
              total: result.total_amount,
              currency,
            });
            setConfirmation({ result, currency, requests });
            setSelected(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
      </div>
    </Layout>
  );
}
