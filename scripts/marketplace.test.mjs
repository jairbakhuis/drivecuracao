import test from "node:test";
import assert from "node:assert/strict";
import { displayPrice, groupOffers } from "../src/api.ts";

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

test("multiple offers stay separate and rank the cheapest offer first", () => {
  const higher = offer("tenant-higher", 55);
  const lower = offer("tenant-lower", 31);
  const groups = groupOffers([higher, lower]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].alternatives.length, 2);
  assert.equal(groups[0].best, lower);
  assert.deepEqual(groups[0].alternatives, [lower, higher]);
  assert.deepEqual(groups[0].alternatives.map((item) => item.tenant_id), ["tenant-lower", "tenant-higher"]);
});

test("missing specifications do not discard an offer or affect grouping", () => {
  const withoutSpecs = offer("tenant-no-specs", 39, { specs: undefined });
  const groups = groupOffers([withoutSpecs]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].alternatives[0], withoutSpecs);
  assert.equal(groups[0].best.specs, undefined);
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
