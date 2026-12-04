// ── Theme toggle: system (default) → light → dark → system ──────────────────
const THEME_KEY = "theme";
const MODES = ["system", "light", "dark"];
const root = document.documentElement;

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return MODES.includes(value) ? value : "system";
  } catch {
    return "system";
  }
}

function applyTheme(mode, toggle) {
  if (mode === "system") delete root.dataset.theme;
  else root.dataset.theme = mode;

  try {
    if (mode === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }

  if (toggle) {
    const label = toggle.getAttribute(`data-label-${mode}`);
    toggle.dataset.mode = mode;
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  }
}

const themeToggle = document.querySelector("[data-theme-toggle]");
if (themeToggle) {
  applyTheme(storedTheme(), themeToggle);
  themeToggle.addEventListener("click", () => {
    const next = MODES[(MODES.indexOf(themeToggle.dataset.mode) + 1) % MODES.length];
    applyTheme(next, themeToggle);
  });
}

// ── Search ───────────────────────────────────────────────────────────────────
const dialog = document.getElementById("search");

if (dialog) {
  const input = dialog.querySelector("input");
  const list = dialog.querySelector("[data-search-results]");
  const status = dialog.querySelector("[data-search-status]");
  let index = null;

  // Lowercase and strip accents so "ingenieur" matches "ingénieur".
  // NFD + removing combining marks keeps the string length for Latin text,
  // so positions found in the normalized text map back onto the original.
  const normalize = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const escapeHTML = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  async function loadIndex() {
    if (index) return index;
    const response = await fetch(dialog.dataset.index);
    const data = await response.json();
    index = data.map((doc) => ({
      ...doc,
      content: doc.content.normalize("NFC"),
      nTitle: normalize(doc.title.normalize("NFC")),
      nContent: normalize(doc.content.normalize("NFC")),
    }));
    return index;
  }

  function countOccurrences(haystack, needle) {
    let count = 0;
    for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + needle.length)) count++;
    return count;
  }

  function highlight(original, terms) {
    const normalized = normalize(original);
    const ranges = [];
    for (const term of terms) {
      for (let i = normalized.indexOf(term); i !== -1; i = normalized.indexOf(term, i + term.length)) {
        ranges.push([i, i + term.length]);
      }
    }
    ranges.sort((a, b) => a[0] - b[0]);

    let html = "";
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start < cursor) continue;
      html += escapeHTML(original.slice(cursor, start)) + "<mark>" + escapeHTML(original.slice(start, end)) + "</mark>";
      cursor = end;
    }
    return html + escapeHTML(original.slice(cursor));
  }

  function snippet(doc, terms) {
    const first = Math.min(...terms.map((t) => doc.nContent.indexOf(t)).filter((i) => i !== -1));
    const start = Number.isFinite(first) ? Math.max(0, first - 60) : 0;
    const text = doc.content.slice(start, start + 180);
    return (start > 0 ? "…" : "") + highlight(text, terms) + (start + 180 < doc.content.length ? "…" : "");
  }

  function search(query) {
    const terms = [...new Set(normalize(query).split(/\s+/).filter((t) => t.length >= 2))];
    if (terms.length === 0) return null;

    return index
      .map((doc) => {
        let score = 0;
        for (const term of terms) {
          const inTitle = countOccurrences(doc.nTitle, term);
          const inBody = countOccurrences(doc.nContent, term);
          if (inTitle + inBody === 0) return null; // every term must match
          score += inTitle * 10 + Math.min(inBody, 10);
        }
        return { doc, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map(({ doc }) => ({ doc, terms }));
  }

  function render(results) {
    list.innerHTML = "";
    if (results === null) {
      status.textContent = dialog.dataset.hint;
      return;
    }
    if (results.length === 0) {
      status.textContent = dialog.dataset.noResults;
      return;
    }
    status.textContent = "";
    list.innerHTML = results
      .map(
        ({ doc, terms }) => `
        <li>
          <a href="${escapeHTML(doc.url)}">
            <span class="search__meta">${escapeHTML(doc.section)}${doc.date ? " · " + escapeHTML(doc.date) : ""}</span>
            <span class="search__title">${highlight(doc.title, terms)}</span>
            <span class="search__snippet">${snippet(doc, terms)}</span>
          </a>
        </li>`,
      )
      .join("");
  }

  async function open() {
    if (!dialog.open) dialog.showModal();
    input.focus();
    input.select();
    try {
      await loadIndex();
      render(search(input.value));
    } catch {
      status.textContent = dialog.dataset.noResults;
    }
  }

  document.querySelectorAll("[data-search-open]").forEach((btn) => btn.addEventListener("click", open));
  dialog.querySelector("[data-search-close]").addEventListener("click", () => dialog.close());

  // Close when clicking the backdrop.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  input.addEventListener("input", () => {
    if (index) render(search(input.value));
  });

  // Keyboard: "/" or Ctrl/Cmd+K opens; arrows move through results; Enter opens the first.
  document.addEventListener("keydown", (event) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
      event.preventDefault();
      open();
    }
  });

  dialog.addEventListener("keydown", (event) => {
    const links = [...list.querySelectorAll("a")];
    const current = links.indexOf(document.activeElement);
    if (event.key === "ArrowDown" && links.length) {
      event.preventDefault();
      links[Math.min(current + 1, links.length - 1)].focus();
    } else if (event.key === "ArrowUp" && links.length) {
      event.preventDefault();
      if (current <= 0) input.focus();
      else links[current - 1].focus();
    } else if (event.key === "Enter" && document.activeElement === input && links.length) {
      event.preventDefault();
      links[0].click();
    }
  });
}

// ── Contact form: submit in the background, show the result inline ──────────
document.querySelectorAll("[data-contact-form]").forEach((form) => {
  const status = form.querySelector("[data-form-status]");
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.className = "contact-form__status";
    status.textContent = form.dataset.sending;
    button.disabled = true;

    try {
      if (!form.getAttribute("action")) throw new Error("Contact form endpoint is not configured");
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      form.reset();
      status.classList.add("is-success");
      status.textContent = form.dataset.success;
    } catch (error) {
      console.error(error);
      status.classList.add("is-error");
      status.textContent = form.dataset.error;
    } finally {
      button.disabled = false;
    }
  });
});

// ── Copy button on code blocks ───────────────────────────────────────────────
const labels = document.body.dataset;

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Fallback for non-HTTPS previews: copy through a temporary textarea.
  const area = Object.assign(document.createElement("textarea"), { value: text });
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;opacity:0";
  document.body.append(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

document.querySelectorAll(".prose pre").forEach((pre) => {
  const code = pre.querySelector("code") || pre;
  const host = pre.parentElement.classList.contains("highlight") ? pre.parentElement : pre;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-btn";
  button.textContent = labels.i18nCopy;
  button.setAttribute("aria-label", labels.i18nCopyCode);

  let timer;
  button.addEventListener("click", async () => {
    try {
      await copyText(code.innerText.replace(/\n$/, ""));
      button.textContent = labels.i18nCopied;
      button.classList.add("is-copied");
    } catch (error) {
      console.error(error);
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = labels.i18nCopy;
      button.classList.remove("is-copied");
    }, 2000);
  });

  host.classList.add("has-copy");
  host.append(button);
});

// ── Mobile menu ──────────────────────────────────────────────────────────────
const header = document.querySelector("[data-site-header]");
const menuToggle = header?.querySelector("[data-menu-toggle]");

if (header && menuToggle) {
  const setMenu = (open) => {
    header.classList.toggle("is-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
  };

  menuToggle.addEventListener("click", () => setMenu(!header.classList.contains("is-open")));
  // Close after choosing a link (also covers same-page anchors like #contact).
  header.querySelectorAll("#site-menu a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && header.classList.contains("is-open")) {
      setMenu(false);
      menuToggle.focus();
    }
  });
  // Reset when the viewport grows to the desktop layout.
  window.matchMedia("(min-width: 56rem)").addEventListener("change", (event) => {
    if (event.matches) setMenu(false);
  });
}
