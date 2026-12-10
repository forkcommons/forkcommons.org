const plates = [
  {
    title: "Main Street, Longmont",
    photo: "longmont-main-street.webp",
    alt: "Historic brick storefronts at Main Street and Third Avenue in Longmont, Colorado",
    drawing: "main-street.svg",
    drawingAlt: "Conceptual architectural study of a Main Street block",
    label: "A—A   /   Street study",
  },
  {
    title: "Longmont Public Library",
    photo: "longmont-public-library.webp",
    alt: "Glass entrance and public terrace at Longmont Public Library",
    drawing: "community-building.svg",
    drawingAlt: "Illustrative cutaway of a shared community building",
    label: "B—B   /   Building section",
  },
  {
    title: "Longmont’s power plant",
    photo: "longmont-power-plant.webp",
    alt: "Historic power generation infrastructure in Longmont",
    drawing: "inference-network.svg",
    drawingAlt:
      "Concept diagram linking civic applications, local computing and federated peers",
    label: "C—C   /   Network study",
  },
];
const art = document.getElementById("plate-art");
const photo = document.getElementById("plate-photo");
const drawing = document.getElementById("plate-drawing");
let activePlate = 0;
function showPlate(step) {
  activePlate = (activePlate + step + plates.length) % plates.length;
  const plate = plates[activePlate];
  photo.src = "assets/photos/" + plate.photo;
  photo.alt = plate.alt;
  drawing.src = "assets/drawings/" + plate.drawing;
  drawing.alt = plate.drawingAlt;
  art.dataset.plate = String(activePlate);
  document.getElementById("plate-counter").textContent =
    "0" + (activePlate + 1) + " / 03";
  document.getElementById("plate-title").textContent = plate.title;
  document.getElementById("plate-plan").textContent = plate.label;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    drawing.animate(
      [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }],
      { duration: 600, easing: "ease-out" },
    );
  }
}
document.querySelector(".plate-controls").hidden = false;
document
  .getElementById("prev-plate")
  .addEventListener("click", () => showPlate(-1));
document
  .getElementById("next-plate")
  .addEventListener("click", () => showPlate(1));
const routes = {
  local: {
    path: "M151 200H214V132H269",
    description:
      "In the proposed utility, a public app sends its request to an available model on community-owned hardware.",
  },
  protected: {
    path: "M151 200H214V267H269",
    description:
      "An authorized institutional request stays on approved, protected hardware. The public service and volunteer machines are outside this route.",
  },
  federation: {
    path: "M351 132H414V200H469",
    description:
      "Under a future federation agreement, a local operator could send eligible work to another cooperative with spare capacity. Each community would govern its own resources.",
  },
};
const routeButtons = document.querySelector(".route-buttons");
const routeLine = document.getElementById("route-line");
routeButtons.hidden = false;
routeButtons.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-route]");
  if (!button) return;
  const route = routes[button.dataset.route];
  for (const choice of routeButtons.querySelectorAll("button")) {
    choice.setAttribute("aria-pressed", String(choice === button));
  }
  routeLine.setAttribute("d", route.path);
  document.getElementById("route-description").textContent = route.description;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    routeLine.animate([{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }], {
      duration: 750,
      easing: "ease-out",
    });
  }
});
document.getElementById("play-film").addEventListener("click", (event) => {
  if (
    location.protocol === "file:" ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  const frame = document.createElement("iframe");
  frame.src = "https://www.youtube-nocookie.com/embed/TMEKbOPEVXg?autoplay=1";
  frame.title = "Why cities rent their software";
  frame.allow = "autoplay; encrypted-media; picture-in-picture";
  frame.allowFullscreen = true;
  event.currentTarget.replaceWith(frame);
  frame.focus();
});
