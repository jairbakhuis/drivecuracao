// Thin client for the SuaveCars marketplace API (public, keyless).
// The storefront is white-label: tenant_id is an opaque routing key and is
// never shown to the customer.

import { categoryBucketExact, bucketLabel, type CategoryBucket } from "./categoryImage.ts";

const API_URL =
  "https://lppyxeoskelndowurxay.supabase.co/functions/v1/marketplace-api";

export interface Specs {
  seats: number | null;
  luggage: number | null;
  transmission: string | null;
  fuel: string | null;
  aircon: boolean;
  year?: number | null;
}

/** A shopper-facing luggage value, including a truthful fallback when absent. */
export function luggageLabel(specs?: Specs): string {
  return specs?.luggage == null ? "Not specified" : String(specs.luggage);
}

/**
 * Age tier for the representative (cheapest) car in a class. Sets the
 * expectation that a budget price means an older — but maintained — car, so
 * customers self-select knowingly instead of being surprised (and leaving an
 * unfair review). Returns null when we don't know the year.
 */
export interface CarTier {
  key: "value" | "standard" | "newer";
  label: string;
  blurb: string;
  year: number;
}

// Thresholds match marketplace-api's tierOf() so the badge agrees with how the
// API split the class into tier cards.
export function carTier(year?: number | null): CarTier | null {
  if (!year || year < 1990) return null;
  const age = new Date().getFullYear() - year;
  if (age >= 10) {
    return { key: "value", label: "Value", year, blurb: `A well-maintained older car (around ${year}), chosen for the best price. You may get this or a similar car.` };
  }
  if (age <= 2) {
    return { key: "newer", label: "Newer", year, blurb: `A recent model (around ${year} or newer).` };
  }
  return { key: "standard", label: "Standard", year, blurb: "" };
}

export interface CategoryOffer {
  tenant_id: string;
  category_name: string;
  name: string;
  /** Age tier of this offer's representative car (from marketplace-api). */
  tier?: "value" | "standard" | "newer";
  description: string | null;
  image_url: string | null;
  from_price: number | null;
  currency: string;
  specs?: Specs;
}

export interface OfferTier {
  key: "value" | "standard" | "newer";
  label: string;
}

/** Prefer the marketplace's explicit tier; infer from year only for older API rows. */
export function offerTier(offer: Pick<CategoryOffer, "tier" | "specs">): OfferTier | null {
  const key = offer.tier ?? carTier(offer.specs?.year)?.key;
  if (!key) return null;
  const labels: Record<OfferTier["key"], string> = { value: "Value", standard: "Standard", newer: "Newer" };
  return { key, label: labels[key] };
}

export interface NotableExtra {
  id: string;
  name: string;
  daily_rate: number | null;
  flat_fee: number | null;
  /** False = no tax is due on this add-on; anything else counts as taxable. */
  is_taxable?: boolean | null;
}

/**
 * Booking rules for a partner, mirrored from their own site so the storefront
 * asks for exactly what they'd ask for. No identifying data — white-label safe.
 */
export interface PartnerReqs {
  min_age: number | null;
  license_required: boolean;
  flight_required: boolean;
  min_days: number | null;
  deposit_enabled: boolean;
  deposit_amount: number | null;
  downpayment_enabled: boolean;
  downpayment_amount: number | null;
  /** Tax percentage of this partner; 0 = none. */
  tax_rate?: number | null;
  /** True when the partner's prices already contain the tax. */
  rates_include_tax?: boolean | null;
  currency: string;
  notable_extras?: NotableExtra[];
  /** Verified average rating (1–5) of this partner, or null when unrated. */
  avg_rating?: number | null;
  /** Number of published reviews behind avg_rating. */
  review_count?: number;
}

export interface OfferExtraOption {
  extra: NotableExtra;
  currency: string;
}

/** Insurance subset of the partner extras, used by category cards. */
export type OfferInsuranceOption = OfferExtraOption;

const CATEGORY_BUCKETS: CategoryBucket[] = [
  "economy", "compact", "hatchback", "sedan", "suv", "pickup", "van", "luxury", "convertible",
];

function normalizeWords(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const CATEGORY_NAME_HINTS = [
  ...CATEGORY_BUCKETS.map((bucket) => bucketLabel(bucket)),
  "small car", "large car", "minivan", "truck", "mid size", "midsize",
].map(normalizeWords);

/** Read-only applicability metadata, when the existing marketplace response includes it. */
type InsuranceApplicabilityMetadata = NotableExtra & {
  applicable_categories?: string[] | null;
  category_name?: string | null;
};

function hasVehicleCategoryInName(name: string): boolean {
  const words = ` ${normalizeWords(name)} `;
  return CATEGORY_NAME_HINTS.some((hint) => hint && words.includes(` ${hint} `));
}

function sameVehicleCategory(left: string, right: string): boolean {
  const leftBucket = categoryBucketExact(left);
  const rightBucket = categoryBucketExact(right);
  if (leftBucket && rightBucket) return leftBucket === rightBucket;
  return normalizeWords(left) === normalizeWords(right);
}

function isInsuranceExtra(extra: NotableExtra): boolean {
  return /\b(insurance|protection|coverage|cover|deductible|collision|damage waiver|cdw|ldw|sli|pai|liability)\b/i.test(extra.name);
}

function insuranceExtraAppliesToOffer(extra: NotableExtra, offer: CategoryOffer): boolean {
  const metadata = extra as InsuranceApplicabilityMetadata;
  const declaredCategories = metadata.applicable_categories ??
    (metadata.category_name != null ? [metadata.category_name] : null);
  if (declaredCategories !== null) {
    return declaredCategories.some((category) => sameVehicleCategory(category, offer.category_name || offer.name));
  }
  return !hasVehicleCategoryInName(extra.name);
}

/**
 * All partner add-ons that can be selected for this offer. Non-insurance extras
 * remain available; the insurance subset uses conservative applicability rules.
 */
export function bookingExtrasForOffer(
  offer: CategoryOffer,
  partners: Record<string, PartnerReqs>
): OfferExtraOption[] {
  const partner = partners[offer.tenant_id];
  if (!partner) return [];
  return (partner.notable_extras ?? [])
    .filter((extra) => !isInsuranceExtra(extra) || insuranceExtraAppliesToOffer(extra, offer))
    .map((extra) => ({ extra, currency: partner.currency || offer.currency }));
}

/** Insurance choices for the category card; applicability is identical to the modal subset. */
export function insuranceExtrasForOffer(
  offer: CategoryOffer,
  partners: Record<string, PartnerReqs>
): OfferInsuranceOption[] {
  return bookingExtrasForOffer(offer, partners).filter(({ extra }) => isInsuranceExtra(extra));
}

export type ExtraPricing =
  | { kind: "flat"; amount: number }
  | { kind: "daily"; amount: number }
  | { kind: "unknown" };

/** Positive flat fees take precedence; otherwise use an explicit daily rate. */
export function extraPricing(extra: NotableExtra): ExtraPricing {
  if (extra.flat_fee != null && extra.flat_fee > 0) return { kind: "flat", amount: extra.flat_fee };
  if (extra.daily_rate != null) return { kind: "daily", amount: extra.daily_rate };
  return { kind: "unknown" };
}

/** Charge in the partner's source currency, or null when it is genuinely unknown. */
export function extraCharge(extra: NotableExtra, rentalDays: number): number | null {
  const pricing = extraPricing(extra);
  if (pricing.kind === "unknown") return null;
  return pricing.kind === "flat" ? pricing.amount : pricing.amount * rentalDays;
}

export type PartnerTax = Pick<PartnerReqs, "tax_rate" | "rates_include_tax">;

/** The partner's own tax percentage and where it sits; rate 0 when there is none. */
export function taxOf(partner?: PartnerTax | null): { rate: number; included: boolean } {
  const rate = Number(partner?.tax_rate);
  return { rate: rate > 0 && Number.isFinite(rate) ? rate : 0, included: partner?.rates_include_tax === true };
}

/** Short tax remark next to a day price, or null when the partner charges no tax. */
export function taxNote(partner?: PartnerTax | null): string | null {
  const { rate, included } = taxOf(partner);
  if (!rate) return null;
  return included ? "incl. tax" : `excl. ${rate}% tax`;
}

const round2 = (amount: number) => Math.round(amount * 100) / 100;

export interface BookingEstimate {
  /** Rental and add-ons at the partner's own prices. */
  subtotal: number;
  /** Tax on top of the subtotal, or the part of it that is tax when prices include it. */
  tax: number;
  /** What the renter pays. */
  total: number;
  /** The partner's currency; convert for display only. */
  currency: string;
}

/**
 * Estimate the selected offer and its extras in the partner's currency, by the
 * same tax rule as the server. Null when a selected add-on has no known price.
 */
export function bookingEstimate(
  offer: CategoryOffer,
  extras: OfferExtraOption[],
  selectedExtraIds: string[],
  rentalDays: number,
  partner?: PartnerTax | null
): BookingEstimate | null {
  let taxable = (offer.from_price ?? 0) * rentalDays;
  let untaxed = 0;
  for (const option of extras) {
    if (!selectedExtraIds.includes(option.extra.id)) continue;
    const charge = extraCharge(option.extra, rentalDays);
    if (charge == null) return null;
    const amount = convertPrice(charge, option.currency, offer.currency);
    if (option.extra.is_taxable === false) untaxed += amount;
    else taxable += amount;
  }
  const { rate, included } = taxOf(partner);
  const subtotal = taxable + untaxed;
  const tax = included ? round2(taxable - taxable / (1 + rate / 100)) : round2((taxable * rate) / 100);
  return { subtotal, tax, total: included ? subtotal : subtotal + tax, currency: offer.currency };
}

/** Rating shown on a class card — the booking partner's verified rating. */
export interface CardRating { avg: number; count: number }

/**
 * The rating to display for a class, i.e. the rating of the partner the Book
 * button will actually use (the group's `best`). Null when that partner has no
 * published reviews yet, so the card can show a neutral "New" state instead of
 * an empty or fake score.
 */
export function ratingFor(
  offer: CategoryOffer,
  partners: Record<string, PartnerReqs>
): CardRating | null {
  const p = partners[offer.tenant_id];
  if (!p || p.avg_rating == null || !p.review_count) return null;
  return { avg: Number(p.avg_rating), count: Number(p.review_count) };
}

export interface BookingInput {
  tenant_id: string;
  category_name: string;
  /** Book the cheapest available car of this age tier (must match the chosen card). */
  tier?: "value" | "standard" | "newer";
  rental_start_date: string; // ISO
  rental_end_date: string; // ISO
  pickup_location_details?: string;
  return_location_details?: string;
  flight_number?: string;
  notes?: string;
  extras?: string[];
  customer: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    date_of_birth: string; // YYYY-MM-DD
    driver_license_number?: string;
    driver_license_expiry?: string; // YYYY-MM-DD
    country?: string;
    communication_preference?: "email" | "whatsapp" | "both";
  };
}

export interface BookingResult {
  ok: boolean;
  reservation_id: string;
  reservation_number: string;
  /** What the renter pays, tax included. */
  total_amount: number;
  subtotal?: number;
  tax_amount?: number;
  tax_rate?: number;
  rates_include_tax?: boolean;
  daily_rate: number;
  rental_days: number;
  payment: string;
  /** Currency returned with the total, when the API includes it. */
  currency?: string;
  /** Always false: the rental company still has to confirm. */
  confirmed?: boolean;
}

/**
 * The amounts of a sent request exactly as the server answered them, never
 * worked out again here. No lines when there is no tax: the total says it all.
 */
export function bookedPriceLines(result: BookingResult): [label: string, amount: number][] {
  const { subtotal, tax_amount } = result;
  const { rate, included } = taxOf(result);
  if (!rate || subtotal == null || tax_amount == null) return [];
  return [
    ["Rental and add-ons", subtotal],
    [included ? `Tax (${rate}%, included)` : `Tax (${rate}%)`, tax_amount],
  ];
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  // Guard against a hung request leaving the UI stuck on a loading state.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

/** Pass both moments with their time (see curacaoLocalDateTimeISO) for availability. */
export function listCategories(
  pickupDate?: string,
  returnDate?: string
): Promise<{ categories: CategoryOffer[]; partners?: Record<string, PartnerReqs> }> {
  return call({
    action: "list_categories",
    ...(pickupDate && returnDate ? { pickup_date: pickupDate, return_date: returnDate } : {}),
  });
}

export function createBooking(input: BookingInput): Promise<BookingResult> {
  return call({ action: "create_booking", ...input });
}

export interface ReviewInput {
  reservation_id: string;
  rating: number; // 1–5
  comment?: string;
  reviewer_name?: string;
  reviewer_country?: string;
}

export function submitReview(input: ReviewInput): Promise<{ ok: boolean; review_id: string }> {
  return call({ action: "submit_review", ...input });
}

export function formatPrice(amount: number, currency: string): string {
  if (currency === "XCG") return `XCG ${amount.toFixed(2)}`;
  const symbol = currency === "ANG" ? "ƒ" : currency === "EUR" ? "€" : "$";
  return `${symbol}${amount.toFixed(2)}`;
}

// ---------------------------------------------------------------------------
// Display-currency conversion. Rental companies price in their own currency and
// you always pay THEM in it at pickup — so this is a shopper convenience only,
// to compare classes in one currency. USD is the default. USD↔XCG is a fixed
// peg (Caribbean guilder); legacy ANG offers share that peg. EUR floats, so it's
// an estimate. Keep these easy to refresh.

export const DISPLAY_CURRENCIES = ["USD", "EUR", "XCG"] as const;
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

// Rates expressed as "1 USD = N <code>".
const USD_RATES: Record<string, number> = { USD: 1, ANG: 1.79, XCG: 1.79, EUR: 0.92 };

export function convertPrice(amount: number, from: string, to: string): number {
  const f = USD_RATES[from] ?? 1;
  const t = USD_RATES[to] ?? 1;
  return (amount / f) * t;
}

/** Convert then format into the shopper's chosen display currency. */
export function displayPrice(amount: number, from: string, to: DisplayCurrency): string {
  return formatPrice(convertPrice(amount, from, to), to);
}

/**
 * The cheapest offer in a class whose partner offers a notable extra (insurance
 * / protection). Returns null when no partner in the class offers one. Used to
 * surface a peace-of-mind option without revealing which company provides it.
 */
export interface InsuranceOption { offer: CategoryOffer; extra: NotableExtra }

export function insuranceOption(
  group: CategoryGroup,
  partners: Record<string, PartnerReqs>
): InsuranceOption | null {
  let best: InsuranceOption | null = null;
  for (const o of group.alternatives) {
    const extra = insuranceExtrasForOffer(o, partners)[0]?.extra;
    if (!extra) continue;
    if (!best || normalizedPrice(o, partners) < normalizedPrice(best.offer, partners)) {
      best = { offer: o, extra };
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Collapse the raw per-(partner, category) offers into ONE card per car class.
// The storefront is white-label: a customer chooses a CLASS of car ("a compact,
// or similar"), never a company. So when several partners offer the same class
// we show a single card at the cheapest available price and book that partner
// behind the scenes. The other offers are kept as `alternatives` so a later
// step can surface a partner's noteworthy extra (e.g. included insurance) as an
// optional upgrade — without ever exposing who the partner is.

export interface CategoryGroup {
  /** Stable grouping key for one vehicle category, regardless of tier. */
  key: string;
  /** Canonical vehicle-category key. */
  classKey: string;
  /** Clean customer-facing title, e.g. "Compact", "SUV". */
  title: string;
  /** Rating-adjusted representative offer; never used to calculate the category minimum. */
  best: CategoryOffer;
  /** Actual lowest daily rate with tax included, in USD, regardless of rating rank. */
  lowestPriceOffer: CategoryOffer | null;
  /** All individual partner/tier offers in the category, best first. */
  alternatives: CategoryOffer[];
}

type Partners = Record<string, PartnerReqs>;

/**
 * Day price used only to COMPARE offers: in USD and with tax included, so a
 * partner that quotes without tax does not look cheaper than it is.
 */
function normalizedPrice(offer: CategoryOffer, partners?: Partners): number {
  if (offer.from_price == null || !Number.isFinite(offer.from_price)) return Infinity;
  const { rate, included } = taxOf(partners?.[offer.tenant_id]);
  return convertPrice(offer.from_price, offer.currency, "USD") * (included ? 1 : 1 + rate / 100);
}

/** Find the real lowest-priced offer independently of rating-adjusted ranking. */
export function lowestPricedOffer(offers: CategoryOffer[], partners?: Partners): CategoryOffer | null {
  return offers.reduce<CategoryOffer | null>((lowest, candidate) => {
    const candidatePrice = normalizedPrice(candidate, partners);
    if (!Number.isFinite(candidatePrice)) return lowest;
    return lowest == null || candidatePrice < normalizedPrice(lowest, partners) ? candidate : lowest;
  }, null);
}

/**
 * Effective price used to RANK offers — real price nudged down slightly for a
 * strongly-rated partner, so quality wins some placements instead of a pure
 * race to the bottom (MARKETPLACE_PLAN §3b: don't rank on price alone). The
 * the USD-normalized category minimum is calculated separately and never uses
 * this rating adjustment.
 *
 * Conservative and self-disabling: a partner needs ≥3 reviews to earn any
 * boost, and the boost is capped at 6% (a 4.5★ partner competes as if ~5%
 * cheaper). With no reviews yet, the boost is 0 → identical to cheapest-first.
 */
function rankPrice(o: CategoryOffer, partners?: Partners): number {
  const price = normalizedPrice(o, partners);
  if (!partners || !isFinite(price)) return price;
  const p = partners[o.tenant_id];
  if (!p || p.avg_rating == null || !p.review_count || p.review_count < 3) return price;
  const boost = Math.max(0, Math.min(0.06, (Number(p.avg_rating) - 4) * 0.05));
  return price * (1 - boost);
}

export function groupOffers(
  offers: CategoryOffer[],
  partners?: Record<string, PartnerReqs>
): CategoryGroup[] {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  // One card per vehicle class. Keep all partner and age-tier variants in the
  // group's alternatives so the shopper can choose the exact offer to book.
  const groups = new Map<string, { classKey: string; title: string; members: CategoryOffer[] }>();

  for (const o of offers) {
    const raw = o.category_name || o.name || "";
    const bucket = categoryBucketExact(raw);
    const classKey = bucket ?? `name:${norm(raw)}`;
    const title = bucket ? bucketLabel(bucket) : (o.name || raw).trim();
    const key = classKey;
    const g = groups.get(key);
    if (g) g.members.push(o);
    else groups.set(key, { classKey, title, members: [o] });
  }

  // Blended ranking (price nudged by rating); ties and the no-reviews case fall
  // back to cheapest, then to real price, so ordering stays stable.
  const blendedFirst = (a: CategoryOffer, b: CategoryOffer) =>
    rankPrice(a, partners) - rankPrice(b, partners)
    || normalizedPrice(a, partners) - normalizedPrice(b, partners);

  const out: CategoryGroup[] = [];
  for (const [key, { classKey, title, members }] of groups) {
    members.sort(blendedFirst);
    out.push({
      key,
      classKey,
      title,
      best: members[0],
      lowestPriceOffer: lowestPricedOffer(members, partners),
      alternatives: members,
    });
  }

  // Order categories by their lowest available real price. Tier variants stay
  // together inside each category card.
  const classMin = new Map<string, number>();
  for (const g of out) {
    const p = g.lowestPriceOffer ? normalizedPrice(g.lowestPriceOffer, partners) : Infinity;
    if (!classMin.has(g.classKey) || p < classMin.get(g.classKey)!) classMin.set(g.classKey, p);
  }
  out.sort((a, b) =>
    (classMin.get(a.classKey)! - classMin.get(b.classKey)!) ||
    a.classKey.localeCompare(b.classKey) ||
    blendedFirst(a.best, b.best)
  );
  return out;
}
