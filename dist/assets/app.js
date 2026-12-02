(() => {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("fieldbook-theme");
  const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = savedTheme || (preferredDark ? "dark" : "light");

  document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("fieldbook-theme", next);
  });

  const menuButton = document.querySelector("[data-menu-toggle]");
  const sidebar = document.querySelector(".sidebar");
  menuButton?.addEventListener("click", () => {
    const open = sidebar.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
  });

  const progress = document.querySelector(".reading-progress span");
  const updateProgress = () => {
    const available = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = available > 0 ? window.scrollY / available : 0;
    if (progress) progress.style.transform = `scaleX(${Math.min(1, Math.max(0, ratio))})`;
  };
  updateProgress();
  window.addEventListener("scroll", updateProgress, { passive: true });

  const dialog = document.querySelector("[data-search-dialog]");
  const searchInput = document.querySelector("[data-search-input]");
  const results = document.querySelector("[data-search-results]");
  const searchRoot = document.body.dataset.searchRoot || "";
  let index = [];

  const openSearch = async () => {
    if (!index.length) {
      try { index = await fetch(`${searchRoot}search-index.json`).then((response) => response.json()); }
      catch { index = []; }
    }
    dialog.showModal();
    searchInput.focus();
  };

  document.querySelector("[data-search-open]")?.addEventListener("click", openSearch);
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      event.preventDefault();
      openSearch();
    }
  });

  const runSearch = () => {
    const query = searchInput.value.trim().toLowerCase();
    if (!query) {
      results.innerHTML = '<p class="empty-state">Type a word or phrase to search all chapters.</p>';
      return;
    }
    const terms = query.split(/\s+/);
    const matches = index.map((item) => {
      const haystack = `${item.title} ${item.subtitle} ${item.text}`.toLowerCase();
      const score = terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
      return { item, score };
    }).filter(({ score }) => score === terms.length).slice(0, 8);

    results.innerHTML = matches.length ? matches.map(({ item }) => `
      <a class="search-result" href="${searchRoot}${item.href}">
        <strong>${item.title}</strong><span>${item.subtitle || "Open chapter"}</span>
      </a>`).join("") : '<p class="empty-state">No chapter matched every search term.</p>';
  };
  searchInput?.addEventListener("input", runSearch);
  searchInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      const first = results.querySelector("a");
      if (first) { event.preventDefault(); first.click(); }
    }
  });

  const tocLinks = [...document.querySelectorAll(".page-toc a")];
  if (tocLinks.length && "IntersectionObserver" in window) {
    const targets = tocLinks.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;
      tocLinks.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === `#${visible.target.id}`));
    }, { rootMargin: "-15% 0px -75% 0px" });
    targets.forEach((target) => observer.observe(target));
  }
})();
