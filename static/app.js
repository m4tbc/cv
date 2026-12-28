(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Navigation active au scroll (IntersectionObserver)
     ------------------------------------------------------------------------ */
  const navLinks = Array.from(document.querySelectorAll("[data-nav]"));
  const sections = Array.from(document.querySelectorAll("[data-section]"));

  if ("IntersectionObserver" in window && sections.length && navLinks.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const id = visible.target.getAttribute("data-section");
        navLinks.forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("data-nav") === id);
        });
      },
      { rootMargin: "-18% 0px -62% 0px", threshold: [0.1, 0.35, 0.6] }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  /* ------------------------------------------------------------------------
     2. Hero : bouton discret "Lire la suite" si l'accroche dépasse 2 lignes
     ------------------------------------------------------------------------ */
  const heroSummary = document.getElementById("hero-summary");
  const heroSummaryToggle = document.getElementById("hero-summary-toggle");

  function syncHeroSummaryToggle() {
    if (!heroSummary || !heroSummaryToggle) return;
    if (!heroSummary.classList.contains("is-clamped")) return;
    const isOverflowing = heroSummary.scrollHeight > heroSummary.clientHeight + 2;
    heroSummaryToggle.hidden = !isOverflowing;
  }

  if (heroSummary && heroSummaryToggle) {
    syncHeroSummaryToggle();
    window.addEventListener("resize", syncHeroSummaryToggle);
    heroSummaryToggle.addEventListener("click", () => {
      const clamped = heroSummary.classList.toggle("is-clamped");
      heroSummaryToggle.textContent = clamped ? "Lire la suite" : "Réduire";
      heroSummaryToggle.setAttribute("aria-expanded", String(!clamped));
    });
  }

  /* ------------------------------------------------------------------------
     3. Filtre de focus + bouton "Tout déplier / Tout replier" (Expériences)
     ------------------------------------------------------------------------ */
  const focusButtons = Array.from(document.querySelectorAll("[data-focus-filter]"));
  const focusCards = Array.from(document.querySelectorAll("[data-focus-tags]"));
  const expDetails = Array.from(document.querySelectorAll("details.exp-details"));
  const toggleAllExpBtn = document.getElementById("toggle-all-exp");

  function getVisibleExpDetails() {
    return expDetails.filter((el) => {
      const item = el.closest(".timeline-item");
      return !item || !item.classList.contains("is-filtered-out");
    });
  }

  function syncToggleAllExpButton() {
    if (!toggleAllExpBtn) return;
    const visible = getVisibleExpDetails();
    const allOpen = visible.length > 0 && visible.every((el) => el.open);
    toggleAllExpBtn.textContent = allOpen ? "Tout replier" : "Tout déplier";
    toggleAllExpBtn.setAttribute("aria-pressed", String(allOpen));
  }

  if (toggleAllExpBtn) {
    toggleAllExpBtn.addEventListener("click", () => {
      const visible = getVisibleExpDetails();
      const shouldOpen = !visible.every((el) => el.open);
      visible.forEach((el) => {
        el.open = shouldOpen;
      });
      syncToggleAllExpButton();
    });
  }

  expDetails.forEach((el) => {
    el.addEventListener("toggle", syncToggleAllExpButton);
  });

  function applyScreenFocus(focus) {
    focusButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-focus-filter") === focus);
    });
    focusCards.forEach((card) => {
      const tags = (card.getAttribute("data-focus-tags") || "").split(/\s+/);
      const match = focus === "all" || tags.includes(focus);
      card.classList.toggle("is-filtered-out", !match);
    });
    document.body.setAttribute("data-print-focus", focus);
    syncToggleAllExpButton();
  }

  focusButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      applyScreenFocus(btn.getAttribute("data-focus-filter") || "all");
    });
  });

  syncToggleAllExpButton();

  /* ------------------------------------------------------------------------
     4. Recherche & filtre rapide des compétences
     ------------------------------------------------------------------------ */
  const searchInput = document.getElementById("skill-search");
  const catButtons = Array.from(document.querySelectorAll("[data-skill-cat]"));
  const skillCards = Array.from(document.querySelectorAll("[data-skill-group]"));
  const skillCounter = document.getElementById("skill-counter");
  const skillsEmpty = document.getElementById("skills-empty");

  let activeCategory = "all";

  function filterSkills() {
    const query = (searchInput ? searchInput.value : "").trim().toLowerCase();
    let visibleGroups = 0;
    let visibleItems = 0;
    let totalItems = 0;

    skillCards.forEach((card) => {
      const groupId = card.getAttribute("data-skill-group");
      const categoryMatch = activeCategory === "all" || groupId === activeCategory;
      const items = Array.from(card.querySelectorAll("[data-skill-item]"));
      totalItems += items.length;

      let groupVisibleCount = 0;
      items.forEach((item) => {
        const text = item.getAttribute("data-skill-item") || "";
        const itemMatch = categoryMatch && (!query || text.includes(query));
        item.classList.toggle("is-filtered-out", !itemMatch);
        if (itemMatch) {
          groupVisibleCount += 1;
          visibleItems += 1;
        }
      });

      const showCard = groupVisibleCount > 0;
      card.classList.toggle("is-filtered-out", !showCard);
      if (showCard) visibleGroups += 1;
    });

    if (skillCounter) {
      skillCounter.textContent = `${visibleItems} / ${totalItems}`;
    }
    if (skillsEmpty) {
      skillsEmpty.hidden = visibleGroups > 0;
    }
  }

  catButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.getAttribute("data-skill-cat") || "all";
      catButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
      filterSkills();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", filterSkills);
  }
  filterSkills();

  /* ------------------------------------------------------------------------
     4b. Cartes Portfolio : hover fluide + clic persistant (épinglage)
     ------------------------------------------------------------------------ */
  const canHover =
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const projectCards = Array.from(document.querySelectorAll("[data-expandable-project]"));

  projectCards.forEach((card) => {
    const details = card.querySelector("details.project-details");
    const summary = details ? details.querySelector("summary") : null;
    if (!details || !summary) return;

    let hoverTimer = null;

    if (canHover) {
      card.addEventListener("mouseenter", () => {
        if (card.getAttribute("data-pinned") === "true") return;
        hoverTimer = window.setTimeout(() => {
          details.open = true;
        }, 120);
      });

      card.addEventListener("mouseleave", () => {
        if (hoverTimer) {
          window.clearTimeout(hoverTimer);
          hoverTimer = null;
        }
        if (card.getAttribute("data-pinned") !== "true") {
          details.open = false;
        }
      });
    }

    summary.addEventListener("click", (ev) => {
      ev.preventDefault();
      if (hoverTimer) {
        window.clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      const isPinned = card.getAttribute("data-pinned") === "true";
      if (isPinned) {
        // Déjà épinglé -> désépingler et replier
        card.setAttribute("data-pinned", "false");
        details.open = false;
      } else {
        // Fermé ou ouvert simplement au survol -> ouvrir et épingler
        card.setAttribute("data-pinned", "true");
        details.open = true;
      }
    });
  });

  /* ------------------------------------------------------------------------
     5. Impression PDF / ATS : ordre ATS classique + dépliage des accordéons
     ------------------------------------------------------------------------ */
  const mainContainer = document.getElementById("main");
  const portfolioSection = document.getElementById("portfolio");
  const experiencesSection = document.getElementById("experiences");
  const allAccordions = Array.from(
    document.querySelectorAll("details.exp-details, details.project-details")
  );
  let accordionsOpenedForPrint = [];
  let expOriginalNextSibling = null;
  let reorderedForPrint = false;

  function prepareForPrint() {
    // 1. Déplier tous les accordéons (Expériences + Portfolio)
    if (accordionsOpenedForPrint.length === 0) {
      allAccordions.forEach((el) => {
        if (!el.open) {
          el.open = true;
          accordionsOpenedForPrint.push(el);
        }
      });
    }
    // 2. Ordre DOM ATS classique : En-tête -> Profil -> Expériences -> Portfolio -> Stack -> Formation
    if (!reorderedForPrint && mainContainer && portfolioSection && experiencesSection) {
      expOriginalNextSibling = experiencesSection.nextElementSibling;
      mainContainer.insertBefore(experiencesSection, portfolioSection);
      reorderedForPrint = true;
    }
  }

  function restoreAfterPrint() {
    accordionsOpenedForPrint.forEach((el) => {
      el.open = false;
    });
    accordionsOpenedForPrint = [];

    if (reorderedForPrint && mainContainer && experiencesSection) {
      if (expOriginalNextSibling && expOriginalNextSibling.parentNode === mainContainer) {
        mainContainer.insertBefore(experiencesSection, expOriginalNextSibling);
      } else {
        mainContainer.appendChild(experiencesSection);
      }
      reorderedForPrint = false;
      expOriginalNextSibling = null;
    }

    syncToggleAllExpButton();
  }

  window.addEventListener("beforeprint", prepareForPrint);
  window.addEventListener("afterprint", restoreAfterPrint);

  /* ------------------------------------------------------------------------
     6. Modal "Export PDF / ATS" + micro-simulation CI/CD
     ------------------------------------------------------------------------ */
  const modal = document.getElementById("export-modal");
  const openTriggers = Array.from(document.querySelectorAll("[data-open-export]"));
  const closeTriggers = Array.from(document.querySelectorAll("[data-close-export]"));
  const runExportBtn = document.getElementById("run-export-btn");
  const ciLog = document.getElementById("ci-log");
  const ciStatus = document.getElementById("ci-status");

  let isRunningPipeline = false;

  function openModal() {
    if (!modal) return;
    const currentFocus = document.body.getAttribute("data-print-focus") || "all";
    const radio = modal.querySelector(`input[name="export-focus"][value="${currentFocus}"]`);
    if (radio) radio.checked = true;

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (runExportBtn) runExportBtn.focus();
  }

  function closeModal() {
    if (!modal || isRunningPipeline) return;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  openTriggers.forEach((el) => el.addEventListener("click", openModal));
  closeTriggers.forEach((el) => el.addEventListener("click", closeModal));

  if (modal) {
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) closeModal();
    });
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && modal && !modal.hidden) {
      closeModal();
    }
  });

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function runExportPipeline() {
    if (!modal || isRunningPipeline) return;

    const focusInput = modal.querySelector('input[name="export-focus"]:checked');
    const projectsInput = modal.querySelector('input[name="export-projects"]:checked');
    const focus = focusInput ? focusInput.value : "all";
    const includeProjects = projectsInput ? projectsInput.value : "yes";

    const focusLabel =
      focus === "infra"
        ? "Infra & SysAdmin"
        : focus === "devops"
          ? "DevOps & IaC"
          : "Complet";

    isRunningPipeline = true;
    if (runExportBtn) runExportBtn.disabled = true;
    if (ciStatus) {
      ciStatus.textContent = "running…";
      ciStatus.className = "ci-badge";
    }

    const lines = [];
    const appendLine = (text) => {
      lines.push(text);
      if (ciLog) ciLog.textContent = lines.join("\n");
    };

    appendLine("[1/3] Parsing cv.yaml...");
    await wait(220);
    appendLine(`[2/3] Applying profile (focus="${focusLabel}", projects=${includeProjects})...`);

    document.body.setAttribute("data-print-focus", focus);
    document.body.setAttribute("data-print-projects", includeProjects);
    applyScreenFocus(focus);

    await wait(240);
    appendLine("[3/3] Rendering ATS print view... ✓");
    if (ciStatus) {
      ciStatus.textContent = "passing ✓";
      ciStatus.className = "ci-badge is-ok";
    }

    await wait(200);
    isRunningPipeline = false;
    if (runExportBtn) runExportBtn.disabled = false;
    modal.hidden = true;
    document.body.style.overflow = "";

    prepareForPrint();
    window.print();
  }

  if (runExportBtn) {
    runExportBtn.addEventListener("click", runExportPipeline);
  }
})();
