import assert from "node:assert/strict";
import { after, afterEach, beforeEach, mock, test } from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import * as utils from "../src/utils.ts";

// The pages run here in a fake browser, with a fixed clock and a fake API.
const SENTENCE = "This pickup time has already passed. Pick a later pickup.";
const TODAY = "2026-12-30";
const TOMORROW = "2026-12-31";
/** A moment on the Curaçao clock. */
const at = (time, date = TODAY) => new Date(`${date}T${time}:00-04:00`);

const dom = new JSDOM("<!doctype html><body></body>", { url: "https://example.test/" });
const { window } = dom;
for (const key of ["window", "document", "HTMLElement", "Node", "localStorage"]) globalThis[key] = window[key];
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};
window.IntersectionObserver = globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { MemoryRouter, Route, Routes, useLocation } = await import("react-router-dom");
const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom", logLevel: "error" });
const load = async (path) => (await vite.ssrLoadModule(path)).default;
const Home = await load("/src/pages/Home.tsx");
const Cars = await load("/src/pages/Cars.tsx");
const BookingModal = await load("/src/components/BookingModal.tsx");

const OFFER = {
  tenant_id: "t1", category_name: "Compact", name: "Compact", tier: "value", description: null, image_url: null,
  from_price: 50, currency: "USD",
  specs: { seats: 4, luggage: null, transmission: "Automatic", fuel: null, aircon: true, year: 2020 },
};
const RULES = { license_required: false };

let root;
let url;
let calls;
let bookingAnswer;
const deviceTimeZone = process.env.TZ;

beforeEach(() => {
  calls = [];
  bookingAnswer = { status: 200, body: { reservation_number: "R-1", rental_days: 1, total_amount: 50, currency: "USD" } };
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    const { status, body: answer } = body.action === "create_booking"
      ? bookingAnswer
      : { status: 200, body: { categories: [OFFER], partners: { t1: RULES } } };
    return new Response(JSON.stringify(answer), { status });
  };
});

afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = undefined;
  document.body.innerHTML = "";
  mock.timers.reset();
  if (deviceTimeZone === undefined) delete process.env.TZ;
  else process.env.TZ = deviceTimeZone;
});

after(async () => {
  await vite.close();
  window.close();
});

const setClock = (moment) => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: moment });
};

async function render(element) {
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  await act(async () => root.render(element));
}

function ShowUrl() {
  const location = useLocation();
  url = location.pathname + location.search;
  return null;
}

const open = (path) => render(
  createElement(MemoryRouter, { initialEntries: [path] },
    createElement(ShowUrl),
    createElement(Routes, null,
      createElement(Route, { path: "/", element: createElement(Home) }),
      createElement(Route, { path: "/cars", element: createElement(Cars) }))),
);

const field = (id) => document.getElementById(id);
async function fill(id, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(field(id), value);
    field(id).dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}
const button = (text) => [...document.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const click = (element) => act(async () => element.click());
const listings = () => calls.filter((c) => c.action === "list_categories" && c.pickup_date);
const bookings = () => calls.filter((c) => c.action === "create_booking");

function assertSentenceAt(id) {
  const input = field(id);
  const sentence = document.getElementById(input.getAttribute("aria-describedby"));
  assert.equal(sentence?.textContent, SENTENCE);
  assert.equal(sentence.getAttribute("role"), "alert");
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.ok(input.closest(".field").contains(sentence));
}
const assertNoSentence = () => assert.equal(document.body.textContent.includes(SENTENCE), false);

// 1. The rule

test("a pick-up is over only once its moment on the Curaçao clock has passed", () => {
  setClock(at("09:00"));
  assert.equal(utils.isPickupPast(TODAY, "10:00"), false);
  setClock(at("10:00"));
  assert.equal(utils.isPickupPast(TODAY, "10:00"), false);
  setClock(at("10:01"));
  assert.equal(utils.isPickupPast(TODAY, "10:00"), true);
  assert.equal(utils.isPickupPast(TODAY, "23:30"), false);
  assert.equal(utils.isPickupPast(TOMORROW, "00:00"), false);
  setClock(at("23:31"));
  assert.equal(utils.isPickupPast(TODAY, "23:30"), true);
  assert.equal(utils.isPickupPast(TOMORROW, "00:00"), false);
  assert.equal(utils.isPickupPast("", "10:00"), false);
  assert.equal(utils.isPickupPast(TODAY, ""), false);
});

test("the time zone of the device makes no difference, also when UTC is a day ahead", () => {
  for (const zone of ["Europe/Amsterdam", "America/Los_Angeles"]) {
    process.env.TZ = zone;
    setClock(at("10:01"));
    assert.equal(new Date().getHours(), zone === "Europe/Amsterdam" ? 15 : 6);
    assert.equal(utils.isPickupPast(TODAY, "10:00"), true, zone);
    assert.equal(utils.isPickupPast(TODAY, "10:02"), false, zone);
    assert.equal(utils.earliestPickupTime(TODAY), "10:01", zone);
    assert.equal(utils.defaultPickupTime(TODAY), "12:00", zone);

    // 00:30 UTC on the 31st is 20:30 on the 30th in Curaçao.
    setClock(new Date("2026-12-31T00:30:00Z"));
    assert.equal(utils.isPickupPast(TODAY, "20:00"), true, zone);
    assert.equal(utils.isPickupPast(TODAY, "21:00"), false, zone);
    assert.equal(utils.isPickupPast(TOMORROW, "00:00"), false, zone);
    assert.equal(utils.defaultPickupTime(TODAY), "22:00", zone);
  }
});

test("the proposed time is the next whole hour with at least an hour to spare", () => {
  for (const [now, proposal] of [
    ["09:59", "10:00"], ["10:00", "10:00"], ["10:01", "12:00"], ["11:00", "12:00"], ["12:41", "14:00"],
    ["22:00", "23:00"], ["22:01", "10:00"], ["23:59", "10:00"],
  ]) {
    setClock(at(now));
    assert.equal(utils.defaultPickupTime(TODAY), proposal, now);
    assert.equal(utils.defaultPickupTime(TOMORROW), "10:00", now);
  }
});

// 2 and 3. The sentence and the time field, on both pages

for (const [page, path] of [["home", "/"], ["cars", "/cars"]]) {
  test(`${page}: a pick-up time that is over shows the sentence, later today is fine`, async () => {
    setClock(at("12:41"));
    await open(path);
    assertNoSentence();
    assert.equal(field(`${page}-pickup-time`).min, "");
    await fill(`${page}-pickup-date`, TODAY);
    await fill(`${page}-pickup-time`, "12:40");
    assertSentenceAt(`${page}-pickup-time`);
    assert.equal(field(`${page}-pickup-time`).min, "12:41");
    if (page === "home") assert.equal(button("Search cars").disabled, true);

    await fill(`${page}-pickup-time`, "12:42");
    assertNoSentence();
    assert.equal(field(`${page}-pickup-time`).hasAttribute("aria-invalid"), false);
    if (page === "home") assert.equal(button("Search cars").disabled, false);
    else assert.equal(listings().at(-1).pickup_date, `${TODAY}T12:42:00-04:00`);
  });

  // 4. The proposal

  test(`${page}: picking today proposes a time that is still ahead`, async () => {
    setClock(at("12:41"));
    await open(path);
    await fill(`${page}-pickup-date`, TODAY);
    assert.equal(field(`${page}-pickup-time`).value, "14:00");
    assertNoSentence();
    await fill(`${page}-pickup-date`, TOMORROW);
    assert.equal(field(`${page}-pickup-time`).value, "10:00");
  });

  test(`${page}: late in the evening the time stays and the sentence shows`, async () => {
    setClock(at("22:30"));
    await open(path);
    await fill(`${page}-pickup-date`, TODAY);
    assert.equal(field(`${page}-pickup-time`).value, "10:00");
    assertSentenceAt(`${page}-pickup-time`);
  });

  test(`${page}: a time the visitor typed is never changed`, async () => {
    setClock(at("12:41"));
    await open(path);
    await fill(`${page}-pickup-time`, "09:15");
    await fill(`${page}-pickup-date`, TODAY);
    assert.equal(field(`${page}-pickup-time`).value, "09:15");
    assertSentenceAt(`${page}-pickup-time`);
  });
}

test("cars knows whether the time from the home search was typed or the default", async () => {
  setClock(at("12:41"));
  await open("/");
  await click(button("Search cars"));
  assert.match(url, /^\/cars\?.*pickupTime=10%3A00/);
  await fill("cars-pickup-date", TODAY);
  assert.equal(field("cars-pickup-time").value, "14:00");
  await act(async () => root.unmount());

  await open("/");
  await fill("home-pickup-time", "10:30");
  await click(button("Search cars"));
  await fill("cars-pickup-date", TODAY);
  assert.equal(field("cars-pickup-time").value, "10:30");
  assertSentenceAt("cars-pickup-time");
});

// 5. A shared link

test("a shared link with a time that is over shows the sentence and loads no offers", async () => {
  setClock(at("12:41"));
  await open(`/cars?pickup=${TODAY}&return=2027-01-04&pickupTime=10:00&returnTime=10:00`);
  assert.equal(field("cars-pickup-time").value, "10:00");
  assertSentenceAt("cars-pickup-time");
  assert.equal(document.querySelectorAll('[role="alert"]').length, 1);
  assert.deepEqual(calls, []);
});

test("a shared link for tomorrow 10:00 loads offers as before", async () => {
  setClock(at("12:41"));
  await open(`/cars?pickup=${TOMORROW}&return=2027-01-04&pickupTime=10:00&returnTime=10:00`);
  assertNoSentence();
  assert.deepEqual(calls, [{
    action: "list_categories", pickup_date: `${TOMORROW}T10:00:00-04:00`, return_date: "2027-01-04T10:00:00-04:00",
  }]);
  assert.ok(button("Request"));
});

// 6. The request form

const openForm = (onBooked = () => {}) => render(
  createElement(MemoryRouter, null, createElement(BookingModal, {
    offer: OFFER, reqs: RULES, displayCurrency: "USD", rentalDays: 1,
    pickupDate: TODAY, pickupTime: "13:00", returnDate: TOMORROW, returnTime: "10:00",
    onClose: () => {}, onBooked,
  })),
);
const send = () => act(async () => {
  document.querySelector("form").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
});

test("the form does not send a pick-up that went over while it was open", async () => {
  setClock(at("12:41"));
  await openForm();
  setClock(at("13:01"));
  await send();
  assert.deepEqual(bookings(), []);
  assert.equal(document.querySelector('.form-error[role="alert"]')?.textContent, SENTENCE);
});

test("the form sends a pick-up that is still ahead", async () => {
  setClock(at("12:41"));
  let booked;
  await openForm((result) => { booked = result; });
  await send();
  assert.equal(bookings()[0].rental_start_date, `${TODAY}T13:00:00-04:00`);
  assert.equal(booked.reservation_number, "R-1");
});

test("the form shows the server's own sentence for pickup_in_past", async () => {
  setClock(at("12:41"));
  bookingAnswer = { status: 400, body: { error: "Sentence from the server.", code: "pickup_in_past" } };
  await openForm();
  await send();
  assert.equal(bookings().length, 1);
  assert.equal(document.querySelector('.form-error[role="alert"]')?.textContent, "Sentence from the server.");
});

test("cars does not open the form when the pick-up went over while the page was open", async () => {
  setClock(at("12:41"));
  await open(`/cars?pickup=${TODAY}&return=2027-01-04&pickupTime=13:00&returnTime=10:00`);
  setClock(at("13:01"));
  await click(button("Request"));
  assert.equal(document.querySelectorAll('[role="dialog"]').length, 0);
  assertSentenceAt("cars-pickup-time");
  assert.equal(document.activeElement.id, "cars-pickup-time");
});
