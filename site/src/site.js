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

const themeButton = document.querySelector(".theme-toggle");
if (themeButton) {
  const root = document.documentElement;
  const showLabel = () => {
    const dark = root.dataset.theme === "dark";
    themeButton.innerHTML = dark
      ? '<span aria-hidden="true">☀</span> Light'
      : '<span aria-hidden="true">☾</span> Dark';
    themeButton.setAttribute(
      "aria-label",
      dark ? "Switch to light mode" : "Switch to dark mode",
    );
  };
  themeButton.hidden = false;
  showLabel();
  themeButton.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    if (next === "dark") root.dataset.theme = "dark";
    else delete root.dataset.theme;
    try {
      localStorage.setItem("fc-theme", next);
    } catch (e) {}
    showLabel();
  });
}
