import assert from "node:assert/strict";
import test from "node:test";
import { addCalendarDays, curacaoLocalDateTimeISO, isCalendarDate, todayPlus } from "../src/utils.ts";
import {
  buildSafePageLocation,
  getConsentStorageKey,
  getSafePageTitle,
  getSafePageReferrer,
  isValidGa4MeasurementId,
  sanitizePageTitle,
  startGa4,
  stopGa4,
  trackPageView,
  trackPartnerOutboundClick,
} from "../src/analytics.ts";
import { createBooking, DISPLAY_CURRENCIES, displayPrice, formatPrice, listCategories } from "../src/api.ts";
import { RENTAL_PARTNERS } from "../src/data/rentalPartners.ts";
import {
  getRentalPartnersScrollOptions,
  handleRepeatedRentalPartnersClick,
  isRentalPartnersLocation,
  scrollToRentalPartnersElements,
} from "../src/partnerNavigation.ts";

test("calendar arithmetic stays on the intended date across leap days", () => {
  assert.equal(addCalendarDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addCalendarDays("2028-02-29", 1), "2028-03-01");
  assert.equal(addCalendarDays("2026-12-31", 1), "2027-01-01");
});

test("calendar validation rejects impossible dates", () => {
  assert.equal(isCalendarDate("2028-02-29"), true);
  assert.equal(isCalendarDate("2027-02-29"), false);
  assert.throws(() => addCalendarDays("2026-02-31", 1), RangeError);
});

test("todayPlus uses the Curaçao calendar date", () => {
  const expected = new Intl.DateTimeFormat("en", {
    timeZone: "America/Curacao",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date()).reduce((parts, part) => {
    parts[part.type] = part.value;
    return parts;
  }, {});
  const today = `${expected.year}-${expected.month}-${expected.day}`;
  assert.equal(todayPlus(0), today);
  assert.equal(todayPlus(2), addCalendarDays(today, 2));
});

test("Curaçao pickup wall time serializes with the correct UTC-04:00 offset", () => {
  const value = curacaoLocalDateTimeISO("2026-10-26", "10:00");
  assert.equal(value, "2026-10-26T10:00:00-04:00");
  assert.equal(new Date(value).toISOString(), "2026-10-26T14:00:00.000Z");
  assert.throws(() => curacaoLocalDateTimeISO("2026-02-31", "10:00"), RangeError);
  assert.throws(() => curacaoLocalDateTimeISO("2026-10-26", "25:00"), RangeError);
});

test("display currencies use XCG for the Caribbean guilder and format it unambiguously", () => {
  assert.deepEqual(DISPLAY_CURRENCIES, ["USD", "EUR", "XCG"]);
  assert.equal(formatPrice(25, "XCG"), "XCG 25.00");
  assert.equal(displayPrice(50, "USD", "XCG"), "XCG 89.50");
  assert.equal(displayPrice(50, "ANG", "XCG"), "XCG 50.00");
});

test("affiliate partners use unique IDs, HTTPS, and the exact Great Value DCCX URL", () => {
  const ids = RENTAL_PARTNERS.map((partner) => partner.id);
  assert.ok(RENTAL_PARTNERS.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  for (const partner of RENTAL_PARTNERS) {
    assert.equal(partner.type, "external-affiliate");
    assert.ok(partner.referralUrl.startsWith("https://"));
  }

  const greatValue = RENTAL_PARTNERS.find((partner) => partner.id === "great-value");
  assert.ok(greatValue);
  assert.equal(greatValue.name, "Great Value Car Rental");
  assert.equal(greatValue.description, "Discover rental options and book directly with Great Value Car Rental.");
  assert.equal(greatValue.referralUrl, "https://greatvaluecarrental.com?rf=DCCX");
  assert.equal(new URL(greatValue.referralUrl).searchParams.get("rf"), "DCCX");
});

test("partner section navigation respects reduced motion and focuses its heading", () => {
  const scrollCalls = [];
  const focusCalls = [];
  scrollToRentalPartnersElements(
    { scrollIntoView: (options) => scrollCalls.push(options) },
    { focus: (options) => focusCalls.push(options) },
    false,
  );
  scrollToRentalPartnersElements(
    { scrollIntoView: (options) => scrollCalls.push(options) },
    null,
    true,
  );

  assert.deepEqual(scrollCalls, [
    { behavior: "smooth", block: "start" },
    { behavior: "auto", block: "start" },
  ]);
  assert.deepEqual(focusCalls, [{ preventScroll: true }]);
  assert.equal(isRentalPartnersLocation("/", "#rental-partners"), true);
  assert.equal(isRentalPartnersLocation("/cars", "#rental-partners"), false);
});

test("repeated partner navigation at the current hash scrolls instead of doing nothing", () => {
  let prevented = false;
  let scrollCount = 0;
  const handled = handleRepeatedRentalPartnersClick(
    "/",
    "#rental-partners",
    { preventDefault: () => { prevented = true; } },
    () => { scrollCount += 1; return true; },
  );

  assert.equal(handled, true);
  assert.equal(prevented, true);
  assert.equal(scrollCount, 1);

  let otherRoutePrevented = false;
  const otherRouteHandled = handleRepeatedRentalPartnersClick(
    "/cars",
    "#rental-partners",
    { preventDefault: () => { otherRoutePrevented = true; } },
    () => { scrollCount += 1; return true; },
  );
  assert.equal(otherRouteHandled, false);
  assert.equal(otherRoutePrevented, false);
  assert.equal(scrollCount, 1);

  for (const modifiers of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
  ]) {
    let modifiedClickPrevented = false;
    const modifiedClickHandled = handleRepeatedRentalPartnersClick(
      "/",
      "#rental-partners",
      { preventDefault: () => { modifiedClickPrevented = true; }, ...modifiers },
      () => { scrollCount += 1; return true; },
    );
    assert.equal(modifiedClickHandled, false);
    assert.equal(modifiedClickPrevented, false);
    assert.equal(scrollCount, 1);
  }
});

test("live marketplace category requests keep the existing API contract", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (input, init) => {
    request = { url: String(input), method: init?.method, body: JSON.parse(String(init?.body)) };
    return new Response(JSON.stringify({ categories: [], partners: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const result = await listCategories("2026-12-20", "2026-12-25");
    assert.deepEqual(result, { categories: [], partners: {} });
    assert.equal(request.url, "https://lppyxeoskelndowurxay.supabase.co/functions/v1/marketplace-api");
    assert.equal(request.method, "POST");
    assert.deepEqual(request.body, {
      action: "list_categories",
      pickup_date: "2026-12-20",
      return_date: "2026-12-25",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("live marketplace bookings keep the existing tenant-routed API payload", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (input, init) => {
    request = { url: String(input), method: init?.method, body: JSON.parse(String(init?.body)) };
    return new Response(JSON.stringify({ ok: true, reservation_id: "test-id", reservation_number: "TEST-1" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const booking = {
    tenant_id: "opaque-live-tenant",
    category_name: "Compact",
    rental_start_date: "2026-12-20T10:00:00.000Z",
    rental_end_date: "2026-12-25T10:00:00.000Z",
    customer: {
      first_name: "Test",
      last_name: "Renter",
      email: "renter@example.test",
      phone: "+59990000000",
      date_of_birth: "1990-01-01",
    },
  };

  try {
    await createBooking(booking);
    assert.equal(request.url, "https://lppyxeoskelndowurxay.supabase.co/functions/v1/marketplace-api");
    assert.equal(request.method, "POST");
    assert.deepEqual(request.body, { action: "create_booking", ...booking });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("GA4 configuration accepts only standard measurement IDs and scopes stored consent to that ID", () => {
  assert.equal(isValidGa4MeasurementId("G-ABC1234567"), true);
  assert.equal(isValidGa4MeasurementId("G-ABC123"), false);
  assert.equal(isValidGa4MeasurementId("UA-ABC1234567"), false);
  assert.equal(isValidGa4MeasurementId(undefined), false);
  assert.equal(getConsentStorageKey("G-ABC1234567"), "drivecuracao.analytics-consent.v1:G-ABC1234567");
});

test("GA4 page locations retain only known routes and approved, sanitized campaign parameters", () => {
  const page = buildSafePageLocation(
    "/cars/",
    "?pickup=2026-12-21&return=2026-12-26&utm_source=Google%20Ads&utm_medium=cpc&utm_campaign=Holiday%20Cars&email=roel%40example.com&debug=secret&gclid=ABCD12345678",
    "https://drivecuracao.com",
  );

  assert.equal(
    page,
    "https://drivecuracao.com/cars?utm_source=Google_Ads&utm_medium=cpc&utm_campaign=Holiday_Cars&gclid=ABCD12345678",
  );
  assert.equal(
    buildSafePageLocation("/users/roel@example.com", "?pickup=2026-12-21", "https://drivecuracao.com"),
    "https://drivecuracao.com/other",
  );
  assert.equal(buildSafePageLocation("/", "?utm_term=roel%40example.com", "https://drivecuracao.com"), "https://drivecuracao.com/");
  assert.equal(buildSafePageLocation("/", "?utm_campaign=5999-555-1234", "https://drivecuracao.com"), "https://drivecuracao.com/");
});

test("GA4 referrers expose only the previous safe page or an external origin", () => {
  assert.equal(
    getSafePageReferrer("https://search.example/results?q=private#top", "https://drivecuracao.com"),
    "https://search.example",
  );
  assert.equal(
    getSafePageReferrer("https://drivecuracao.com/cars?pickup=2026-12-21", "https://drivecuracao.com"),
    "https://drivecuracao.com/",
  );
  assert.equal(
    getSafePageReferrer("", "https://drivecuracao.com", "https://drivecuracao.com/about"),
    "https://drivecuracao.com/about",
  );
  assert.equal(sanitizePageTitle("roel@example.com"), "Drive Curaçao");
  assert.equal(getSafePageTitle("/faq", "Home page title"), "Curaçao Car Rental FAQ | Drive Curaçao");
  assert.equal(getSafePageTitle("/customer/roel@example.com", "Personal content"), "Drive Curaçao");
});

test("GA4 loads only with a valid ID, sends manual events, and stops after consent withdrawal", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const scripts = [];
  const cookieWrites = [];
  let cookieValue = "_ga=visitor; _ga_ABC1234567=session; unrelated=keep";
  const fakeDocument = {
    head: { appendChild: (script) => scripts.push(script) },
    createElement: () => ({ id: "", async: false, src: "", dataset: {}, remove() { scripts.splice(scripts.indexOf(this), 1); } }),
    getElementById: (id) => scripts.find((script) => script.id === id) ?? null,
    get cookie() { return cookieValue; },
    set cookie(value) {
      cookieWrites.push(value);
      const name = value.split("=", 1)[0];
      if (/^_(?:ga(?:_|$)|gid$|gat(?:_|$))/.test(name)) {
        cookieValue = cookieValue.split(";").map((cookie) => cookie.trim()).filter((cookie) => !cookie.startsWith(`${name}=`)).join("; ");
      }
    },
  };
  const fakeWindow = { location: { hostname: "drivecuracao.com", origin: "https://drivecuracao.com" } };

  Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: fakeWindow });
  Object.defineProperty(globalThis, "document", { configurable: true, writable: true, value: fakeDocument });
  try {
    assert.equal(stopGa4("G-ABC1234567"), true);
    assert.equal(fakeWindow.gtag, undefined);
    assert.equal(fakeWindow.dataLayer, undefined);
    assert.equal(trackPageView({ page_location: "https://drivecuracao.com/", page_title: "Home", page_referrer: "" }), false);
    assert.equal(trackPartnerOutboundClick({ id: "great-value", name: "Great Value", referralUrl: "https://greatvaluecarrental.com?rf=DCCX" }), false);
    assert.equal(startGa4("not-a-measurement-id"), false);
    assert.equal(scripts.length, 0);

    assert.equal(startGa4("G-ABC1234567"), true);
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].src, "https://www.googletagmanager.com/gtag/js?id=G-ABC1234567");
    const config = fakeWindow.dataLayer.find((command) => command[0] === "config");
    assert.equal(config[2].send_page_view, false);
    assert.equal(config[2].allow_google_signals, false);

    assert.equal(trackPageView({ page_location: "https://drivecuracao.com/", page_title: "Home", page_referrer: "" }), true);
    assert.equal(trackPartnerOutboundClick({ id: "great-value", name: "Great Value Car Rental", referralUrl: "https://greatvaluecarrental.com?rf=DCCX" }), true);
    assert.ok(fakeWindow.dataLayer.some((command) => command[0] === "event" && command[1] === "page_view"));
    const partnerClick = fakeWindow.dataLayer.find((command) => command[0] === "event" && command[1] === "partner_outbound_click");
    assert.equal(partnerClick[2].partner_id, "great-value");
    assert.equal(partnerClick[2].link_domain, "greatvaluecarrental.com");
    assert.equal("link_url" in partnerClick[2], false);

    assert.equal(stopGa4("G-ABC1234567"), true);
    assert.equal(fakeWindow["ga-disable-G-ABC1234567"], true);
    assert.equal(scripts.length, 0);
    assert.equal(fakeWindow.dataLayer.length, 0);
    assert.equal(trackPageView({ page_location: "https://drivecuracao.com/cars", page_title: "Cars", page_referrer: "" }), false);
    assert.equal(trackPartnerOutboundClick({ id: "great-value", name: "Great Value Car Rental", referralUrl: "https://greatvaluecarrental.com?rf=DCCX" }), false);
    assert.ok(cookieWrites.some((value) => value.startsWith("_ga=; Max-Age=0")));
    assert.ok(cookieValue.includes("unrelated=keep"));
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete globalThis.document;
  }
});
