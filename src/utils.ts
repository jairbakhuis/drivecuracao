const CURACAO_TIME_ZONE = "America/Curacao";

/** Calendar date in Curaçao, independent of the visitor's device timezone. */
export function todayPlus(days: number): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: CURACAO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(Number(value.year), Number(value.month) - 1, Number(value.day) + days));
  return date.toISOString().slice(0, 10);
}

/** Add days to a YYYY-MM-DD calendar date without local/UTC rollover. */
export function addCalendarDays(value: string, days: number): string {
  if (!isCalendarDate(value)) throw new RangeError(`Invalid calendar date: ${value}`);
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Serialize a Curaçao wall-clock time with its explicit year-round UTC-04:00 offset. */
export function curacaoLocalDateTimeISO(date: string, time: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new RangeError("Invalid Curaçao date or time");
  }
  const [hour, minute] = time.split(":").map(Number);
  if (hour > 23 || minute > 59) throw new RangeError("Invalid Curaçao date or time");
  // Validate the calendar date before sending an ISO timestamp to the API.
  addCalendarDays(date, 0);
  return `${date}T${time}:00-04:00`;
}

export function isClockTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const DEFAULT_PICKUP_TIME = "10:00";

/** The server refuses a pick-up that is over with this same sentence. */
export const PICKUP_PAST_MESSAGE = "This pickup time has already passed. Pick a later pickup.";

/**
 * Whether a pick-up on the Curaçao clock is already over. Compares moments, so
 * the time zone of the visitor's device plays no part. Incomplete input is not
 * over; the other checks deal with that.
 */
export function isPickupPast(date: string, time: string): boolean {
  if (!isCalendarDate(date) || !isClockTime(time)) return false;
  return Date.parse(curacaoLocalDateTimeISO(date, time)) < Date.now();
}

/** The first minute still ahead when the pick-up is today; no limit on another day. */
export function earliestPickupTime(date: string): string | undefined {
  if (date !== todayPlus(0)) return undefined;
  const nextMinute = Math.ceil(Date.now() / MINUTE_MS) * MINUTE_MS;
  const lastMinute = Date.parse(curacaoLocalDateTimeISO(date, "23:59"));
  return new Date(Math.min(nextMinute, lastMinute)).toLocaleTimeString("en-GB", {
    timeZone: CURACAO_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * The time to propose for a pick-up date: 10:00, or when that is over today the
 * next whole hour with at least an hour to spare. Stays 10:00 when today has no
 * such hour left.
 */
export function defaultPickupTime(date: string): string {
  if (date !== todayPlus(0) || !isPickupPast(date, DEFAULT_PICKUP_TIME)) return DEFAULT_PICKUP_TIME;
  const wholeHours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);
  return wholeHours.find((time) => Date.parse(curacaoLocalDateTimeISO(date, time)) - Date.now() >= HOUR_MS)
    ?? DEFAULT_PICKUP_TIME;
}

/**
 * Chargeable rental days, by the same rule as the server: every started 24-hour
 * period counts, with a minimum of 1. Incomplete input also gives that minimum.
 */
export function rentalDaysBetween(pickupDate: string, pickupTime: string, returnDate: string, returnTime: string): number {
  if (!isCalendarDate(pickupDate) || !isCalendarDate(returnDate) || !isClockTime(pickupTime) || !isClockTime(returnTime)) return 1;
  const ms = Date.parse(curacaoLocalDateTimeISO(returnDate, returnTime)) - Date.parse(curacaoLocalDateTimeISO(pickupDate, pickupTime));
  return Math.max(1, Math.ceil(ms / 86_400_000));
}

export const FAQS: { q: string; a: string }[] = [
  {
    q: "How does Drive Curaçao work?",
    a: "For live marketplace cars, you pick your dates, choose a category, and send a request. The rental company confirms availability and emails you the details. Marketplace requests have no prepayment; you pay at pickup. External partner links are booked separately on the partner’s website.",
  },
  {
    q: "Do I book a specific car or a category?",
    a: "You book a category — for example \"Compact automatic\" — and the rental company assigns you a specific car of that type (or similar) when they confirm. This keeps things flexible and gets you the best available car in your class.",
  },
  {
    q: "When and how do I pay?",
    a: "For marketplace bookings, you pay the rental company directly at pickup under its normal terms. Drive Curaçao does not collect payment for marketplace requests. External partner bookings follow the partner’s own payment terms.",
  },
  {
    q: "Which company will I rent from?",
    a: "All our partners are licensed local rental companies in Curaçao. You'll see the confirmed company's name and pickup details in your confirmation email once your request is accepted.",
  },
  {
    q: "What do I need to rent a car?",
    a: "A valid driver's license, a form of ID or passport, and to meet the rental company's minimum age (usually 21–23). Some companies ask for a credit card for the security deposit. Requirements are confirmed by the company when they accept your request.",
  },
  {
    q: "Can I cancel my booking?",
    a: "For marketplace bookings, you can cancel before pickup for free by contacting us or the rental company. External partner bookings follow the partner’s own cancellation terms.",
  },
  {
    q: "Is my driver's license from abroad valid in Curaçao?",
    a: "Most foreign licenses in English, Dutch, Spanish, or with an International Driving Permit are accepted for short-term rentals. If in doubt, message us before booking and we'll check for you.",
  },
  {
    q: "Do you offer airport pickup?",
    a: "Many partners offer pickup at or near Hato International Airport (CUR). Add your flight number when you book and the company will coordinate the handover with you.",
  },
];
