/**
 * HAPPY HOURS | shared script for every page.
 * Each feature looks for its own elements and exits quietly if they are absent.
 */
(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Create a button element with a label and class name. */
  const createButton = (label, className = "") => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.className = className;
    return button;
  };

  /* Mobile navigation ------------------------------------------------------ */
  function initNavigation() {
    const button = document.getElementById("menuButton");
    const links = document.getElementById("navLinks");
    if (!button || !links) return;

    // Lets the CSS collapse the menu only when this script can reopen it
    document.documentElement.classList.add("js");
    button.setAttribute("aria-controls", "navLinks");

    const setOpen = (open) => {
      links.classList.toggle("is-open", open);
      button.setAttribute("aria-expanded", String(open));
      button.textContent = open ? "Close" : "Menu";
    };
    const isOpen = () => links.classList.contains("is-open");

    setOpen(false);
    button.addEventListener("click", () => setOpen(!isOpen()));

    links.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });

    document.addEventListener("click", (event) => {
      if (isOpen() && !event.target.closest(".navbar")) setOpen(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) {
        setOpen(false);
        button.focus();
      }
    });

    // Reset when the window grows to the desktop layout
    window.matchMedia("(min-width: 721px)").addEventListener("change", () => setOpen(false));
  }

  /* Header shadow once the page is scrolled -------------------------------- */
  function initHeaderShadow() {
    const header = document.querySelector(".site-header");
    if (!header) return;

    const update = () => header.classList.toggle("is-scrolled", window.scrollY > 10);
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* Open web links (WhatsApp, Instagram, Maps, Zomato) in a new tab -------- */
  function initExternalLinks() {
    document.querySelectorAll('a[href^="http"]').forEach((link) => {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    });
  }

  /* Menu page: filter the price table by category -------------------------- */
  function initMenuFilter() {
    const box = document.querySelector(".menu-table-box");
    if (!box) return;

    const rows = [...box.querySelectorAll("tbody tr")];
    const categoryOf = (row) => row.cells[1]?.textContent.trim() ?? "";
    const categories = [...new Set(rows.map(categoryOf).filter(Boolean))];
    if (categories.length < 2) return;

    const bar = document.createElement("div");
    bar.className = "menu-filters";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Filter menu items by category");

    ["All", ...categories].forEach((category) => {
      const button = createButton(category, "filter-button");
      button.setAttribute("aria-pressed", String(category === "All"));

      button.addEventListener("click", () => {
        rows.forEach((row) => {
          row.hidden = category !== "All" && categoryOf(row) !== category;
        });
        bar.querySelectorAll("button").forEach((other) => {
          other.setAttribute("aria-pressed", String(other === button));
        });
      });

      bar.append(button);
    });

    box.before(bar);
  }

  /* Contact page: highlight today and show whether the cafe is open -------- */
  function initOpeningHours() {
    const table = [...document.querySelectorAll("table")].find((item) =>
      item.tHead?.textContent.includes("Opening Hours")
    );
    if (!table) return;

    // Converts "10:30 PM" to minutes after midnight
    const toMinutes = ([, hour, minute = 0, period]) =>
      ((Number(hour) % 12) + (period.toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(minute);

    const status = document.createElement("p");
    status.className = "open-status";

    const update = () => {
      // Always use the cafe's time zone, not the visitor's
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const get = (type) => parts.find((part) => part.type === type).value;

      let todayRow = null;
      [...table.tBodies[0].rows].forEach((row) => {
        const isToday = row.cells[0].textContent.trim() === get("weekday");
        row.classList.toggle("is-today", isToday);
        if (isToday) todayRow = row;
      });

      // Hours are read from the table, so the HTML stays the single source
      const times = [
        ...(todayRow?.cells[1].textContent ?? "").matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi),
      ];
      if (times.length !== 2) {
        status.remove();
        return;
      }

      const [opens, closes] = times.map(toMinutes);
      const now = Number(get("hour")) * 60 + Number(get("minute"));
      const open = now >= opens && now < closes;

      status.classList.toggle("is-open", open);
      if (open) {
        status.textContent = `Open now · closes ${times[1][0]}`;
      } else if (now < opens) {
        status.textContent = `Closed now · opens ${times[0][0]} today`;
      } else {
        status.textContent = "Closed for today";
      }
      if (!status.isConnected) table.before(status);
    };

    update();
    window.setInterval(update, 60000);
  }

  /* Gallery page: full-screen image viewer --------------------------------- */
  function initLightbox() {
    const cards = [...document.querySelectorAll(".gallery-card")];
    const images = cards.map((card) => card.querySelector("img"));
    if (!cards.length || images.includes(null) || !window.HTMLDialogElement) return;

    const dialog = document.createElement("dialog");
    dialog.className = "lightbox";
    dialog.setAttribute("aria-label", "Image viewer");

    const picture = document.createElement("img");
    const controls = document.createElement("div");
    controls.className = "lightbox-controls";

    const previous = createButton("← Previous");
    const close = createButton("Close");
    const next = createButton("Next →");
    controls.append(previous, close, next);
    previous.hidden = next.hidden = cards.length < 2;

    dialog.append(picture, controls);
    document.body.append(dialog);

    let current = 0;
    const show = (index) => {
      current = (index + images.length) % images.length;
      picture.src = images[current].src;
      picture.alt = images[current].alt;
    };

    cards.forEach((card, index) => {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `View photo ${index + 1}: ${images[index].alt}`);

      const open = () => {
        show(index);
        dialog.showModal();
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    });

    previous.addEventListener("click", () => show(current - 1));
    next.addEventListener("click", () => show(current + 1));
    close.addEventListener("click", () => dialog.close());

    // Escape is handled natively by <dialog>
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") show(current - 1);
      if (event.key === "ArrowRight") show(current + 1);
    });

    // A click on the empty area around the photo closes the viewer
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target === controls) dialog.close();
    });
  }

  /* Fade cards in as they scroll into view --------------------------------- */
  function initScrollReveal() {
    if (reducedMotion || !("IntersectionObserver" in window)) return;

    const targets = document.querySelectorAll(
      ".info-card, .category-card, .contact-card, .gallery-card"
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => {
          if (!isIntersecting) return;
          target.classList.add("is-visible");
          observer.unobserve(target);
        });
      },
      { threshold: 0.1 }
    );

    targets.forEach((target) => {
      target.classList.add("reveal");
      observer.observe(target);
    });
  }

  initNavigation();
  initHeaderShadow();
  initExternalLinks();
  initMenuFilter();
  initOpeningHours();
  initLightbox();
  initScrollReveal();
})();
