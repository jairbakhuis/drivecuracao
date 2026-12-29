import test from "node:test";
import assert from "node:assert/strict";
import {
  bookedPriceLines,
  bookingExtrasForOffer,
  bookingEstimate,
  createBooking,
  displayPrice,
  extraCharge,
  extraPricing,
  groupOffers,
  insuranceExtrasForOffer,
  luggageLabel,
  offerTier,
  ratingFor,
  taxNote,
} from "../src/api.ts";
import { rememberRequest, totalsByCurrency } from "../src/visitRequests.ts";

function offer(tenantId, price, extra = {}) {
  return {
    tenant_id: tenantId,
    category_name: "Compact",
    name: "Compact",
    tier: "value",
    description: null,
    image_url: null,
    from_price: price,
    currency: "USD",
    specs: {
      seats: 4,
      luggage: null,
      transmission: "Automatic",
      fuel: null,
      aircon: true,
      year: 2020,
    },
    ...extra,
  };
}

test("single-offer category keeps one exact selectable offer", () => {
  const only = offer("tenant-single", 42);
  const groups = groupOffers([only]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].alternatives.length, 1);
  assert.equal(groups[0].best, only);
  assert.equal(groups[0].alternatives[0], only);
});

test("multiple partner offers across tiers stay in one category card", () => {
  const higher = offer("tenant-higher", 55, {
    tier: "newer",
    specs: { seats: 5, luggage: null, transmission: "Automatic", fuel: null, aircon: true, year: 2016 },
  });
  const lower = offer("tenant-lower", 31, { tier: "value" });
  const groups = groupOffers([higher, lower]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].alternatives.length, 2);
  assert.equal(groups[0].best, lower);
  assert.deepEqual(groups[0].alternatives, [lower, higher]);
  assert.deepEqual(groups[0].alternatives.map((item) => item.tenant_id), ["tenant-lower", "tenant-higher"]);
  assert.deepEqual(groups[0].alternatives.map((item) => item.tier), ["value", "newer"]);
  assert.equal(offerTier(higher).key, "newer"); // explicit tier wins over its 2016 model year
});

test("selected offer authoritative tier takes precedence over model-year inference", () => {
  const selected = offer("selected-tier", 42, {
    tier: "newer",
    specs: { seats: 4, luggage: null, transmission: "Automatic", fuel: null, aircon: true, year: 2016 },
  });
  assert.equal(offerTier(selected).key, "newer");
  assert.equal(offerTier(selected).label, "Newer");
});

test("different vehicle categories remain separate cards", () => {
  const compactValue = offer("tenant-compact-value", 31, { tier: "value" });
  const compactStandard = offer("tenant-compact-standard", 55, { tier: "standard" });
  const suv = offer("tenant-suv", 72, { category_name: "SUV", name: "SUV", tier: "standard" });
  const groups = groupOffers([compactValue, compactStandard, suv]);

  assert.equal(groups.length, 2);
  assert.equal(groups.find((group) => group.title === "Compact").alternatives.length, 2);
  assert.equal(groups.find((group) => group.title === "SUV").alternatives.length, 1);
});

test("missing specifications do not discard an offer or affect grouping", () => {
  const withoutSpecs = offer("tenant-no-specs", 39, { specs: undefined });
  const groups = groupOffers([withoutSpecs]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].alternatives[0], withoutSpecs);
  assert.equal(groups[0].best.specs, undefined);
  assert.equal(luggageLabel(withoutSpecs.specs), "Not specified");
  const [unpriced] = groupOffers([offer("tenant-on-request", null)]);
  assert.equal(unpriced.lowestPriceOffer, null);
});

test("changing display currency changes only the formatted price", () => {
  const usd = displayPrice(100, "USD", "USD");
  const eur = displayPrice(100, "USD", "EUR");
  const xcg = displayPrice(100, "USD", "XCG");

  assert.match(usd, /^\$/);
  assert.match(eur, /^€/);
  assert.match(xcg, /^XCG /);
  assert.notEqual(usd, eur);
  assert.notEqual(usd, xcg);
});

test("category minimum converts mixed currencies independently of rating ranking", () => {
  const lowXcg = offer("low-xcg", 60, { currency: "XCG", tier: "value" });
  const higherRatedUsd = offer("rated-usd", 35, {
    currency: "USD",
    tier: "newer",
    specs: { seats: 5, luggage: null, transmission: "Automatic", fuel: null, aircon: true, year: 2016 },
  });
  const partners = {
    "low-xcg": { currency: "XCG", avg_rating: null, review_count: 0 },
    "rated-usd": { currency: "USD", avg_rating: 5, review_count: 10 },
  };
  const [group] = groupOffers([lowXcg, higherRatedUsd], partners);

  assert.equal(group.best, higherRatedUsd); // 5★ boost ranks $35 above $60 XCG
  assert.equal(group.lowestPriceOffer, lowXcg); // 60 XCG converts to $33.52, less than $35 USD
  assert.equal(displayPrice(group.lowestPriceOffer.from_price, group.lowestPriceOffer.currency, "USD"), "$33.52");
  assert.deepEqual(ratingFor(higherRatedUsd, partners), { avg: 5, count: 10 });
  assert.equal(ratingFor(lowXcg, partners), null);
});

test("offers are compared with tax included while the shown price stays the partner's own", () => {
  const withoutTax = offer("on-top", 100);
  const withTax = offer("inside", 105);
  const partners = {
    "on-top": { currency: "USD", tax_rate: 9, rates_include_tax: false },
    inside: { currency: "USD", tax_rate: 9, rates_include_tax: true },
  };
  const [group] = groupOffers([withoutTax, withTax], partners);
  assert.deepEqual(group.alternatives, [withTax, withoutTax]);
  assert.equal(group.lowestPriceOffer, withTax);
  assert.equal(group.lowestPriceOffer.from_price, 105);

  // The same comparison decides the order of the classes.
  const suv = offer("on-top", 100, { category_name: "SUV", name: "SUV" });
  assert.deepEqual(groupOffers([suv, withTax], partners).map((item) => item.title), ["Compact", "SUV"]);
});

test("booking modal preserves non-insurance add-ons while sharing conservative insurance filtering", () => {
  const compact = offer("partner", 50);
  const partners = {
    partner: {
      currency: "XCG",
      notable_extras: [
        { id: "suv-only", name: "All Risk Insurance SUV", daily_rate: 50, flat_fee: 0 },
        { id: "name-only-compact", name: "All Risk Insurance Compact Car", daily_rate: 35, flat_fee: 0 },
        { id: "generic", name: "Reduced Deductible Insurance", daily_rate: 10, flat_fee: 0 },
        { id: "authoritative-compact", name: "All Risk Insurance", applicable_categories: ["Compact"], daily_rate: 20, flat_fee: 0 },
        { id: "authoritative-suv", name: "All Risk Insurance", category_name: "SUV", daily_rate: 30, flat_fee: 0 },
        { id: "child-seat", name: "Child seat", daily_rate: 5, flat_fee: 0 },
        { id: "unknown-seat", name: "Child seat deposit", daily_rate: null, flat_fee: null },
      ],
    },
  };

  // No SUV offer is available. Both surfaces use the same insurance applicability
  // rule: generic/authoritatively Compact extras remain, uncertain class names do not.
  const chooser = insuranceExtrasForOffer(compact, partners);
  const modal = bookingExtrasForOffer(compact, partners);
  assert.deepEqual(chooser.map(({ extra }) => extra.id), ["generic", "authoritative-compact"]);
  assert.ok(modal.some(({ extra }) => extra.id === "child-seat"));
  assert.ok(modal.some(({ extra }) => extra.id === "unknown-seat"));
  assert.ok(!modal.some(({ extra }) => ["suv-only", "name-only-compact", "authoritative-suv"].includes(extra.id)));
  assert.ok(chooser.every((option) => option.currency === "XCG"));
  assert.deepEqual(extraPricing(modal.find(({ extra }) => extra.id === "child-seat").extra), { kind: "daily", amount: 5 });
  assert.equal(extraCharge(modal.find(({ extra }) => extra.id === "child-seat").extra, 5), 25);
});

test("flat fees take precedence over daily rates and estimates convert each source currency", () => {
  const selectedOffer = offer("tenant", 25, { currency: "USD", tier: "standard" });
  const insurance = {
    extra: { id: "insurance-xcg", name: "Daily cover", daily_rate: 10, flat_fee: 0 },
    currency: "XCG",
  };
  const flat = { ...insurance.extra, flat_fee: 14 };

  assert.equal(extraCharge(insurance.extra, 5), 50);
  assert.equal(displayPrice(insurance.extra.daily_rate, insurance.currency, "USD"), "$5.59");
  assert.equal(bookingEstimate(selectedOffer, [insurance], [insurance.extra.id], 5).total.toFixed(2), "152.93");
  assert.equal(displayPrice(bookingEstimate(selectedOffer, [insurance], [insurance.extra.id], 5).total, "USD", "XCG"), "XCG 273.75");
  assert.deepEqual(extraPricing(flat), { kind: "flat", amount: 14 });
  assert.equal(extraCharge(flat, 5), 14);
});

test("unknown add-on prices are not treated as free in booking estimates", () => {
  const selectedOffer = offer("tenant", 25, { currency: "USD" });
  const unknown = {
    extra: { id: "unknown", name: "Child seat", daily_rate: null, flat_fee: null },
    currency: "XCG",
  };
  assert.deepEqual(extraPricing(unknown.extra), { kind: "unknown" });
  assert.equal(extraCharge(unknown.extra, 5), null);
  assert.equal(bookingEstimate(selectedOffer, [unknown], [unknown.extra.id], 5), null);
});

const onTop = { tax_rate: 9, rates_include_tax: false };
const inside = { tax_rate: 9, rates_include_tax: true };
const noTax = { tax_rate: 0, rates_include_tax: false };
const xcgCar = offer("tenant", 65, { currency: "XCG" });
const addOn = (is_taxable) => ({
  extra: { id: "add-on", name: "Child seat", daily_rate: null, flat_fee: 10, is_taxable },
  currency: "XCG",
});

test("tax on top of the price is added to the total", () => {
  assert.deepEqual(bookingEstimate(xcgCar, [], [], 11, onTop), { subtotal: 715, tax: 64.35, total: 779.35, currency: "XCG" });
});

test("tax inside the price leaves the total unchanged", () => {
  assert.deepEqual(bookingEstimate(xcgCar, [], [], 11, inside), { subtotal: 715, tax: 59.04, total: 715, currency: "XCG" });
});

test("a zero or missing tax rate changes nothing", () => {
  const plain = { subtotal: 715, tax: 0, total: 715, currency: "XCG" };
  assert.deepEqual(bookingEstimate(xcgCar, [], [], 11, noTax), plain);
  assert.deepEqual(bookingEstimate(xcgCar, [], [], 11, { ...noTax, rates_include_tax: true }), plain);
  assert.deepEqual(bookingEstimate(xcgCar, [], [], 11), plain);
});

test("the day price says where the partner's own tax sits", () => {
  assert.equal(taxNote(onTop), "excl. 9% tax");
  assert.equal(taxNote({ tax_rate: 6, rates_include_tax: false }), "excl. 6% tax");
  assert.equal(taxNote({ tax_rate: 7.5, rates_include_tax: false }), "excl. 7.5% tax");
  assert.equal(taxNote(inside), "incl. tax");
  assert.equal(taxNote(noTax), null);
  assert.equal(taxNote(undefined), null);
});

test("only add-ons marked untaxed stay out of the tax", () => {
  assert.equal(bookingEstimate(xcgCar, [addOn(false)], ["add-on"], 11, onTop).total.toFixed(2), "789.35");
  assert.equal(bookingEstimate(xcgCar, [addOn(true)], ["add-on"], 11, onTop).total.toFixed(2), "790.25");
  assert.equal(bookingEstimate(xcgCar, [addOn(undefined)], ["add-on"], 11, onTop).total.toFixed(2), "790.25");
  assert.deepEqual(bookingEstimate(xcgCar, [addOn(false)], ["add-on"], 11, inside), { subtotal: 725, tax: 59.04, total: 725, currency: "XCG" });
});

test("tax is worked out in the partner currency and converted only for display", () => {
  const { total, currency } = bookingEstimate(xcgCar, [], [], 11, onTop);
  assert.equal(displayPrice(total, currency, "USD"), "$435.39");
});

test("after sending, the amounts of the server are shown as they came", () => {
  // Deliberately not the result of the tax rule: nothing may be worked out again.
  const answer = { subtotal: 700, tax_amount: 1.23, total_amount: 750.5, tax_rate: 9, rates_include_tax: false };
  assert.deepEqual(bookedPriceLines(answer), [["Rental and add-ons", 700], ["Tax (9%)", 1.23]]);
  assert.deepEqual(bookedPriceLines({ ...answer, rates_include_tax: true })[1], ["Tax (9%, included)", 1.23]);
  assert.deepEqual(bookedPriceLines({ ...answer, tax_amount: 0, tax_rate: 0 }), []);
  assert.deepEqual(bookedPriceLines({ total_amount: 750.5 }), []);
});

test("requests of one visit add up to one total per currency", () => {
  const request = (reservationNumber, total, currency) =>
    ({ reservationNumber, carName: "SUV", rentalDays: 11, total, currency });
  rememberRequest(request("A", 779.35, "XCG"));
  const two = rememberRequest(request("B", 779.35, "XCG"));
  assert.equal(two.length, 2);
  assert.deepEqual(totalsByCurrency(two), [{ currency: "XCG", total: 1558.7 }]);
  const three = rememberRequest(request("C", 100.1, "USD"));
  assert.deepEqual(totalsByCurrency(three), [{ currency: "XCG", total: 1558.7 }, { currency: "USD", total: 100.1 }]);
});

test("createBooking forwards the exact selected partner and tier through a local fetch stub", async () => {
  const originalFetch = globalThis.fetch;
  let requestBody;
  globalThis.fetch = async (_url, init) => {
    requestBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: true, booking_id: "test-only" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    await createBooking({
      tenant_id: "selected-sedan-partner",
      category_name: "Sedan",
      tier: "standard",
      rental_start_date: "2026-12-23",
      rental_end_date: "2026-12-28",
      customer: {
        first_name: "Test",
        last_name: "Driver",
        email: "test@example.com",
        phone: "+10000000000",
        date_of_birth: "2000-01-01",
      },
    });
    assert.equal(requestBody.action, "create_booking");
    assert.equal(requestBody.tenant_id, "selected-sedan-partner");
    assert.equal(requestBody.tier, "standard");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
