// Opening hours in 24-hour time, Sunday first. null = closed.
const HOURS = [null, [8, 17], [8, 17], [8, 17], [8, 17], [8, 17], [8, 16]];

const $$ = (sel) => document.querySelectorAll(sel);
const root = document.documentElement;

/* ---------- Section transitions ----------
   [what to animate, how it enters]. Items in one row follow each other. */
const REVEALS = [
  ["#top h1, #top h1 ~ *", ""],
  ["#about .grid > div", "from-left"],
  ["#about .grid > dl", "from-right"],
  [".profile", "zoom"],
  ["#services h2, #services article", ""],
  ["#concerns .grid > div", "from-left"],
  ["#bodyMap", "from-right"],
  ["#testimonials h2, .quote", ""],
  ["#gallery h2, #gallery h2 + p", ""],
  [".gallery figure", "zoom"],
  ["#faq .grid > div:first-child", "from-left"],
  [".faq details", ""],
  ["#contact .grid > div:first-child", "from-left"],
  ["#contact .grid > div:last-child", "from-right"],
];
const toReveal = [];
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  REVEALS.forEach(([selector, effect]) => $$(selector).forEach((el, i) => {
    el.classList.add("reveal");
    if (effect) el.classList.add(effect);
    el.style.setProperty("--d", `${Math.min(i, 5) * 0.09}s`);
    toReveal.push(el);
  }));
}
function startReveals() {
  const watcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
    if (!isIntersecting && boundingClientRect.bottom > 0) return; // still below the screen
    watcher.unobserve(target);
    target.classList.add("shown");
    setTimeout(() => target.classList.remove("reveal", "shown", "from-left", "from-right", "zoom"), 1600);
  }), { threshold: 0.12 });
  toReveal.forEach((el) => watcher.observe(el));
}

/* ---------- Counting numbers ----------
   Any element with data-count counts up from 0 to the number written in the
   HTML the first time it is seen. Signs such as ₱ and + are kept. */
const COUNT_TIME = 1800;
const counters = [];
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  $$("[data-count]").forEach((el) => {
    const text = el.textContent;
    const [digits] = text.match(/[\d,]+/);
    const [before, after] = text.split(digits);
    // Screen readers get the real number; only the visible copy counts
    const real = Object.assign(document.createElement("span"), { className: "sr-only", textContent: text });
    const shown = Object.assign(document.createElement("span"), { className: "counter", textContent: text });
    shown.setAttribute("aria-hidden", "true");
    el.replaceChildren(real, shown);
    const write = (n) => (shown.textContent = before + Math.round(n).toLocaleString("en-US") + after);
    counters.push({ el, shown, write, target: Number(digits.replace(/,/g, "")) });
  });
}
function startCounters() {
  const watcher = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    watcher.unobserve(entry.target);
    const { write, target } = counters.find((item) => item.el === entry.target);
    let began;
    requestAnimationFrame(function step(now) {
      began ??= now;
      const t = Math.min((now - began) / COUNT_TIME, 1);
      write(target * (1 - (1 - t) ** 3)); // fast at first, then settles
      if (t < 1) requestAnimationFrame(step);
    });
  }), { threshold: 0.5 });
  counters.forEach(({ el, shown, write }) => {
    shown.style.minWidth = `${shown.offsetWidth}px`; // hold the space so nothing shifts
    write(0);
    watcher.observe(el);
  });
}

/* ---------- Booking pop-up (bottom left) ----------
   Appears 3 seconds after the page opens. It steps aside from the contact section down, and on
   short screens it waits until it no longer covers the hero buttons.
   Once closed, it stays closed for the rest of the visit. */
const booking = document.getElementById("booking");
const footer = document.getElementById("footer");
const contact = document.getElementById("contact");
const heroButtons = document.getElementById("heroButtons");
let bookingReady = false, bookingClosed = false;
try { bookingClosed = sessionStorage.getItem("bookingClosed") === "1"; } catch {}
function updateBooking() {
  const buttons = heroButtons.getBoundingClientRect();
  const popupTop = innerHeight - 20 - booking.offsetHeight;
  const atContact = contact.getBoundingClientRect().top < innerHeight * 0.6; // contact section and below
  const coversButtons = buttons.bottom > popupTop && buttons.top < innerHeight - 20;
  booking.classList.toggle("show", bookingReady && !atContact && !bookingClosed && !coversButtons);
}
addEventListener("scroll", updateBooking, { passive: true });
addEventListener("resize", updateBooking);
document.getElementById("bookingClose").addEventListener("click", () => {
  bookingClosed = true;
  try { sessionStorage.setItem("bookingClosed", "1"); } catch {}
  updateBooking();
});
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) footer.classList.add("drawn"); // draws the flowing lines
}, { rootMargin: "0px 0px -120px 0px" }).observe(footer);

/* ---------- Booking, Privacy and Disclaimer windows ---------- */
$$("[data-modal]").forEach((trigger) => trigger.addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById(trigger.dataset.modal).showModal();
}));
// A click on the dark area outside the box closes it
$$(".modal").forEach((modal) => modal.addEventListener("click", (e) => {
  const box = modal.getBoundingClientRect();
  const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  if (e.target === modal && outside) modal.close();
}));

/* ---------- Loading screen ---------- */
const MIN_SHOW = matchMedia("(prefers-reduced-motion: reduce)").matches ? 300 : 1600;
const MAX_WAIT = 4500; // never hold visitors longer than this on slow connections
let revealed = false;

root.classList.add("loading");
function reveal() {
  if (revealed) return;
  revealed = true;
  document.getElementById("loader").classList.add("done");
  root.classList.remove("loading");
  root.classList.add("ready");
  startReveals();
  startCounters();
  setTimeout(() => { bookingReady = true; updateBooking(); }, 3000);
}
const whenLoaded = () => setTimeout(reveal, Math.max(0, MIN_SHOW - performance.now()));
if (document.readyState === "complete") whenLoaded();
else addEventListener("load", whenLoaded);
setTimeout(reveal, MAX_WAIT);

/* ---------- Hero pictures: fade to the next one every 5 seconds ---------- */
const slides = $$(".hero-slides img");
if (slides.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let current = 0;
  setInterval(() => {
    slides[current].classList.remove("on");
    current = (current + 1) % slides.length;
    slides[current].classList.add("on");
  }, 5000);
}

/* ---------- Mobile menu ---------- */
const nav = document.getElementById("nav");
const menuBtn = document.getElementById("menuBtn");
function setMenu(open) {
  nav.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", open);
}
menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
});

/* ---------- Open / closed status (Philippine time, UTC+8) ---------- */
function showStatus() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  const day = now.getUTCDay();
  const hour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const clock = (h) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const today = HOURS[day];

  let title, detail;
  if (today && hour >= today[0] && hour < today[1]) {
    title = "Open now";
    detail = `Until ${clock(today[1])} today`;
  } else {
    let add = today && hour < today[0] ? 0 : 1;
    while (!HOURS[(day + add) % 7]) add++;
    const next = (day + add) % 7;
    title = "Closed now";
    detail = `Opens ${add === 0 ? "today" : add === 1 ? "tomorrow" : names[next]} at ${clock(HOURS[next][0])}`;
  }
  document.getElementById("openStatus").textContent = title;
  document.getElementById("openDetail").textContent = detail;
  $$("[data-days]").forEach((row) => row.classList.toggle("today", row.dataset.days.split(" ").includes(String(day))));
}
showStatus();
setInterval(showStatus, 60000);

/* ---------- Body map ---------- */
const concerns = $$("#concernList button");
function pick(button) {
  const areas = button.dataset.area.split(" ");
  concerns.forEach((b) => b.setAttribute("aria-pressed", b === button));
  $$(".spot").forEach((s) => {
    const all = areas[0] === "all" && s.dataset.spot !== "sciatic";
    s.classList.toggle("on", all || areas.includes(s.dataset.spot));
  });
}
// Moves to the next concern by itself while the section is on screen.
// Waits while the pointer or keyboard is on the list, and for 8 seconds after a click.
const CONCERN_EVERY = 2500;
const concernList = document.getElementById("concernList");
let concernsVisible = false, concernsBusy = false, concernsHoldUntil = 0;
concerns.forEach((b) => b.addEventListener("click", () => {
  pick(b);
  concernsHoldUntil = Date.now() + 8000;
}));
concernList.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") concernsBusy = true; });
concernList.addEventListener("pointerleave", () => (concernsBusy = false));
new IntersectionObserver(([entry]) => (concernsVisible = entry.isIntersecting), { threshold: 0.2 })
  .observe(document.getElementById("concerns"));
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  setInterval(() => {
    const keyboard = concernList.querySelector(":focus-visible");
    if (!concernsVisible || concernsBusy || keyboard || Date.now() < concernsHoldUntil) return;
    const now = [...concerns].findIndex((b) => b.getAttribute("aria-pressed") === "true");
    pick(concerns[(now + 1) % concerns.length]);
  }, CONCERN_EVERY);
}
pick(document.querySelector('#concernList [aria-pressed="true"]'));

document.getElementById("year").textContent = new Date().getFullYear();
