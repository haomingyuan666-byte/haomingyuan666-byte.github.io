"use strict";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const carousel = document.querySelector(".feature-carousel");
const track = carousel.querySelector(".feature-track");
const controls = carousel.querySelector(".feature-controls");
const indicators = controls.querySelector(".feature-indicators");
const status = controls.querySelector("[role=status]");
const slides = [...track.querySelectorAll("article")];
const dots = slides.map((slide, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", slide.querySelector("h3").textContent);
  button.setAttribute("aria-controls", track.id);
  button.addEventListener("click", () => goTo(index));
  indicators.append(button);
  slide.setAttribute("aria-roledescription", "幻灯片");
  return button;
});

let active = 0;
let scrollTimer;
let drag;
let suppressClick = false;

function select(index) {
  active = index;
  dots.forEach((dot, position) => {
    dot.setAttribute("aria-current", String(position === index));
    slides[position].querySelector("a").tabIndex = position === index ? 0 : -1;
  });
  status.textContent = `${index + 1} / ${slides.length} · ${dots[index].getAttribute("aria-label")}`;
}

function goTo(index) {
  clearTimeout(scrollTimer);
  select((index + slides.length) % slides.length);
  track.scrollTo({left: active * track.clientWidth, behavior: reducedMotion.matches ? "instant" : "smooth"});
}

controls.querySelectorAll("[data-step]").forEach(button => {
  button.addEventListener("click", () => goTo(active + Number(button.dataset.step)));
});
carousel.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  goTo(active + (event.key === "ArrowLeft" ? -1 : 1));
});
track.addEventListener("scroll", () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    if (!drag?.moved) select(Math.round(track.scrollLeft / track.clientWidth));
  }, 110);
}, {passive: true});

track.addEventListener("dragstart", event => event.preventDefault());
track.addEventListener("pointerdown", event => {
  if (event.pointerType !== "mouse" || event.button !== 0) return;
  suppressClick = false;
  drag = {id: event.pointerId, x: event.clientX, left: track.scrollLeft, moved: false};
});
track.addEventListener("pointerleave", () => {
  if (!drag?.moved) drag = undefined;
});
track.addEventListener("pointermove", event => {
  if (drag?.id !== event.pointerId) return;
  const offset = event.clientX - drag.x;
  if (!drag.moved && Math.abs(offset) < 7) return;
  if (!drag.moved) {
    track.setPointerCapture(event.pointerId);
    track.classList.add("is-dragging");
    drag.moved = true;
  }
  track.scrollLeft = drag.left - offset;
});
function finishDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const {moved, x, left} = drag;
  drag = undefined;
  if (!moved) return;
  const offset = event.clientX - x;
  const start = Math.round(left / track.clientWidth);
  const target = start + (event.type === "pointerup" && Math.abs(offset) > 35 ? -Math.sign(offset) : 0);
  suppressClick = event.type === "pointerup";
  track.classList.remove("is-dragging");
  goTo(Math.max(0, Math.min(slides.length - 1, target)));
}
track.addEventListener("pointerup", finishDrag);
track.addEventListener("pointercancel", finishDrag);
track.addEventListener("click", event => {
  if (!suppressClick || event.detail === 0) return;
  suppressClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

carousel.classList.add("is-ready");
controls.hidden = false;
select(0);

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("awaiting-reveal");
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll("main > .section, .footer").forEach(section => {
    if (section.getBoundingClientRect().top < window.innerHeight) return;
    section.classList.add("reveal", "awaiting-reveal");
    observer.observe(section);
  });
}
