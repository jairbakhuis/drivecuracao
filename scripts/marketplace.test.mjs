import test from "node:test";
import assert from "node:assert/strict";
import {
  createBooking,
  displayPrice,
  groupOffers,
  insuranceExtrasForOffer,
  luggageLabel,
  offerTier,
  ratingFor,
} from "../src/api.ts";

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

test("insurance extras are category-applicable, priced in partner currency, and exclude other vehicle classes", () => {
  const compact = offer("partner", 50);
  const suv = offer("other-partner", 80, { category_name: "SUV", name: "SUV" });
  const partners = {
    partner: {
      currency: "XCG",
      notable_extras: [
        { id: "suv-only", name: "All Risk Insurance SUV", daily_rate: 50, flat_fee: null },
        { id: "compact-only", name: "All Risk Insurance Compact Car", daily_rate: 35, flat_fee: null },
        { id: "generic", name: "Reduced Deductible Insurance", daily_rate: 10, flat_fee: null },
        { id: "not-insurance", name: "Child seat", daily_rate: 5, flat_fee: null },
      ],
    },
  };

  const options = insuranceExtrasForOffer(compact, partners, [compact, suv]);
  assert.deepEqual(options.map(({ extra }) => extra.id), ["compact-only", "generic"]);
  assert.ok(options.every((option) => option.currency === "XCG"));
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
