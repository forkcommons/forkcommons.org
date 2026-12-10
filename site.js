const menuButton = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".site-nav");
if (menuButton && mainNav) {
  document.documentElement.classList.add("js-menu");
  menuButton.hidden = false;
  const closeMenu = () => {
    mainNav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
  };
  menuButton.addEventListener("click", () => {
    menuButton.setAttribute(
      "aria-expanded",
      String(mainNav.classList.toggle("is-open")),
    );
  });
  mainNav.addEventListener("click", closeMenu);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mainNav.classList.contains("is-open")) {
      closeMenu();
      menuButton.focus();
    }
  });
}
