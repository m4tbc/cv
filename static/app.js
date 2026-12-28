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
     2. Cartes dépliables unifiées (Portfolio & Expériences)
        - Survol temporisé & fluide sur desktop (280 ms ouverture / 240 ms grâce)
        - Clic n'importe où sur la carte (hors liens) pour épingler / désépingler
        - Clavier (Entrée / Espace) et tactile prioritaires
     ------------------------------------------------------------------------ */
  const canHover =
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const HOVER_OPEN_DELAY = 280;
  const HOVER_CLOSE_DELAY = 240;

  const expandableCards = Array.from(document.querySelectorAll("[data-expandable-card]"));
  const projectsGrid = document.querySelector(".projects-grid");
  const projectCards = expandableCards.filter(
    (card) => card.getAttribute("data-expandable-card") === "project"
  );
  const expCards = expandableCards.filter(
    (card) => card.getAttribute("data-expandable-card") === "experience"
  );
  const toggleAllExpBtn = document.getElementById("toggle-all-exp");

  function syncProjectsGridState() {
    if (!projectsGrid) return;
    const anyExpanded = projectCards.some(
      (c) => c.getAttribute("data-expanded") === "true"
    );
    projectsGrid.classList.toggle("has-expanded-card", anyExpanded);
  }

  function setCardState(card, expanded, pinned) {
    card.setAttribute("data-expanded", String(expanded));
    card.setAttribute("aria-expanded", String(expanded));
    if (typeof pinned === "boolean") {
      card.setAttribute("data-pinned", String(pinned));
    }
    const drawer = card.querySelector(".card-drawer");
    if (drawer) {
      drawer.setAttribute("aria-hidden", String(!expanded));
    }
    if (card.getAttribute("data-expandable-card") === "project") {
      syncProjectsGridState();
    }
  }

  function getVisibleExpCards() {
    return expCards.filter((card) => {
      const item = card.closest(".timeline-item");
      return !item || !item.classList.contains("is-filtered-out");
    });
  }

  function syncToggleAllExpButton() {
    if (!toggleAllExpBtn) return;
    const visible = getVisibleExpCards();
    const allOpen =
      visible.length > 0 &&
      visible.every((card) => card.getAttribute("data-pinned") === "true");
    toggleAllExpBtn.textContent = allOpen ? "Tout replier" : "Tout déplier";
    toggleAllExpBtn.setAttribute("aria-pressed", String(allOpen));
  }

  expandableCards.forEach((card) => {
    let openTimer = null;
    let closeTimer = null;

    const clearTimers = () => {
      if (openTimer) {
        window.clearTimeout(openTimer);
        openTimer = null;
      }
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
    };

    const togglePin = () => {
      clearTimers();
      const isPinned = card.getAttribute("data-pinned") === "true";
      if (isPinned) {
        setCardState(card, false, false);
      } else {
        // Portfolio : une seule carte épinglée à la fois (sans affecter les autres cartes visuellement)
        if (card.getAttribute("data-expandable-card") === "project") {
          projectCards.forEach((other) => {
            if (other !== card && other.getAttribute("data-pinned") === "true") {
              setCardState(other, false, false);
            }
          });
        }
        setCardState(card, true, true);
      }
      syncToggleAllExpButton();
    };

    if (canHover) {
      card.addEventListener("mouseenter", () => {
        if (closeTimer) {
          window.clearTimeout(closeTimer);
          closeTimer = null;
        }
        if (
          card.getAttribute("data-pinned") === "true" ||
          card.getAttribute("data-expanded") === "true"
        ) {
          return;
        }
        openTimer = window.setTimeout(() => {
          openTimer = null;
          setCardState(card, true);
        }, HOVER_OPEN_DELAY);
      });

      card.addEventListener("mouseleave", () => {
        if (openTimer) {
          window.clearTimeout(openTimer);
          openTimer = null;
        }
        if (card.getAttribute("data-pinned") === "true") return;
        closeTimer = window.setTimeout(() => {
          closeTimer = null;
          if (card.getAttribute("data-pinned") !== "true") {
            setCardState(card, false);
          }
        }, HOVER_CLOSE_DELAY);
      });
    }

    card.addEventListener("click", (ev) => {
      // Ne pas intercepter les liens externes ou boutons internes
      if (ev.target.closest("a, button, input, label")) return;
      // Ne pas replier si l'utilisateur sélectionne du texte
      const sel = window.getSelection ? window.getSelection().toString().trim() : "";
      if (sel.length > 0) return;
      togglePin();
    });

    card.addEventListener("keydown", (ev) => {
      if (ev.target !== card) return;
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        togglePin();
      }
    });
  });

  if (toggleAllExpBtn) {
    toggleAllExpBtn.addEventListener("click", () => {
      const visible = getVisibleExpCards();
      const shouldOpen = !visible.every(
        (card) => card.getAttribute("data-pinned") === "true"
      );
      visible.forEach((card) => {
        setCardState(card, shouldOpen, shouldOpen);
      });
      syncToggleAllExpButton();
    });
  }

  /* ------------------------------------------------------------------------
     4. Filtre de focus en direct (Complet / Infra & SysAdmin / DevOps & IaC)
     ------------------------------------------------------------------------ */
  const focusButtons = Array.from(document.querySelectorAll("[data-focus-filter]"));
  const focusCards = Array.from(document.querySelectorAll("[data-focus-tags]"));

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
     5. Recherche & filtre rapide des compétences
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
     6. Impression PDF : Moderne (Sidebar 2 pages plein bord) ou ATS brut
        Page 1 : Sidebar (Identité + Stack) | Main (Accroche + Expériences)
        Page 2 : Sidebar (Diplômes + Formations + lien GitHub) | Main (Portfolio)
        Dépliage complet avant impression et restauration exacte sur afterprint
     ------------------------------------------------------------------------ */
  const mainContainer = document.getElementById("main");
  const printHeaderEl = mainContainer ? mainContainer.querySelector(".print-header") : null;
  const printSidebarGithubEl = document.getElementById("print-sidebar-github");
  const portfolioSection = document.getElementById("portfolio");
  const aboutSection = document.getElementById("about");
  const experiencesSection = document.getElementById("experiences");
  const stackSection = document.getElementById("stack");
  const diplomasSection = document.getElementById("diplomas");
  const trainingsSection = document.getElementById("trainings");
  let cardsExpandedForPrint = [];
  let savedMainOrder = null;
  let printModernGrid = null;

  function prepareForPrint() {
    if (cardsExpandedForPrint.length === 0) {
      expandableCards.forEach((card) => {
        if (card.getAttribute("data-expanded") !== "true") {
          setCardState(card, true);
          cardsExpandedForPrint.push(card);
        }
      });
    }

    if (!savedMainOrder && mainContainer) {
      savedMainOrder = Array.from(mainContainer.children);
      const layout = document.body.getAttribute("data-print-layout") || "modern";

      if (layout === "modern") {
        const wrapper = document.createElement("div");
        wrapper.className = "print-modern-pages";

        // Page 1 : Identité + Stack dans la sidebar | Accroche + Expériences à droite
        const page1 = document.createElement("div");
        page1.className = "print-modern-page print-modern-page--1";

        const sidebar1 = document.createElement("aside");
        sidebar1.className = "print-modern-sidebar print-modern-sidebar--p1";

        const mainCol1 = document.createElement("div");
        mainCol1.className = "print-modern-main print-modern-main--p1";

        [printHeaderEl, stackSection].forEach((el) => {
          if (el) sidebar1.appendChild(el);
        });

        [aboutSection, experiencesSection].forEach((el) => {
          if (el) mainCol1.appendChild(el);
        });

        page1.appendChild(sidebar1);
        page1.appendChild(mainCol1);

        // Page 2 : Diplômes + Formations + lien GitHub en bas de sidebar | Portfolio à droite
        const page2 = document.createElement("div");
        page2.className = "print-modern-page print-modern-page--2";

        const sidebar2 = document.createElement("aside");
        sidebar2.className = "print-modern-sidebar print-modern-sidebar--p2";

        const mainCol2 = document.createElement("div");
        mainCol2.className = "print-modern-main print-modern-main--p2";

        [diplomasSection, trainingsSection, printSidebarGithubEl].forEach((el) => {
          if (el) sidebar2.appendChild(el);
        });

        if (portfolioSection) {
          mainCol2.appendChild(portfolioSection);
        }

        page2.appendChild(sidebar2);
        page2.appendChild(mainCol2);

        wrapper.appendChild(page1);
        wrapper.appendChild(page2);

        printModernGrid = wrapper;
        mainContainer.insertBefore(printModernGrid, mainContainer.firstChild);
      } else if (portfolioSection) {
        if (aboutSection) {
          mainContainer.insertBefore(aboutSection, portfolioSection);
        }
        if (experiencesSection) {
          mainContainer.insertBefore(experiencesSection, portfolioSection);
        }
      }
    }
  }

  function restoreAfterPrint() {
    cardsExpandedForPrint.forEach((card) => {
      const pinned = card.getAttribute("data-pinned") === "true";
      setCardState(card, pinned);
    });
    cardsExpandedForPrint = [];

    if (savedMainOrder && mainContainer) {
      savedMainOrder.forEach((node) => {
        if (node) {
          mainContainer.appendChild(node);
        }
      });
      if (printModernGrid && printModernGrid.parentNode === mainContainer) {
        mainContainer.removeChild(printModernGrid);
      }
      printModernGrid = null;
      savedMainOrder = null;
    }

    syncToggleAllExpButton();
  }

  window.addEventListener("beforeprint", prepareForPrint);
  window.addEventListener("afterprint", restoreAfterPrint);

  /* ------------------------------------------------------------------------
     7. Modal Contact anonyme (POST JSON sans exposition d'adresse e-mail)
     ------------------------------------------------------------------------ */
  const contactModal = document.getElementById("contact-modal");
  const openContactTriggers = Array.from(document.querySelectorAll("[data-open-contact]"));
  const closeContactTriggers = Array.from(document.querySelectorAll("[data-close-contact]"));
  const contactForm = document.getElementById("contact-form");
  const contactStatus = document.getElementById("contact-status");
  const contactSubmitBtn = document.getElementById("contact-submit-btn");

  let isSendingContact = false;

  function setContactStatus(text, state) {
    if (!contactStatus) return;
    if (!text) {
      contactStatus.hidden = true;
      contactStatus.textContent = "";
      contactStatus.className = "contact-status";
      return;
    }
    contactStatus.hidden = false;
    contactStatus.textContent = text;
    contactStatus.className = "contact-status" + (state ? ` is-${state}` : "");
  }

  function openContactModal() {
    if (!contactModal) return;
    setContactStatus("", "");
    contactModal.hidden = false;
    document.body.style.overflow = "hidden";
    const firstInput = contactModal.querySelector("#contact-name");
    if (firstInput) firstInput.focus();
  }

  function closeContactModal() {
    if (!contactModal || isSendingContact) return;
    contactModal.hidden = true;
    document.body.style.overflow = "";
  }

  openContactTriggers.forEach((el) => el.addEventListener("click", openContactModal));
  closeContactTriggers.forEach((el) => el.addEventListener("click", closeContactModal));

  if (contactModal) {
    contactModal.addEventListener("click", (ev) => {
      if (ev.target === contactModal) closeContactModal();
    });
  }

  if (contactForm) {
    contactForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (isSendingContact) return;

      const endpoint = (contactForm.getAttribute("data-endpoint") || "").trim();
      const gotcha = (contactForm.querySelector('[name="_gotcha"]')?.value || "").trim();
      const name = (contactForm.querySelector('[name="name"]')?.value || "").trim();
      const role = (contactForm.querySelector('[name="role"]')?.value || "").trim();
      const message = (contactForm.querySelector('[name="message"]')?.value || "").trim();

      // Honeypot rempli -> succès silencieux sans requête réseau
      if (gotcha) {
        setContactStatus("Message envoyé ✓", "ok");
        contactForm.reset();
        return;
      }

      if (!endpoint) {
        setContactStatus(
          "Endpoint de contact non encore configuré dans cv.yaml. Merci d'utiliser LinkedIn en attendant.",
          "error"
        );
        return;
      }

      if (!name || !message) {
        setContactStatus("Merci de renseigner votre nom/prénom ainsi que votre message.", "error");
        return;
      }

      isSendingContact = true;
      if (contactSubmitBtn) {
        contactSubmitBtn.disabled = true;
        contactSubmitBtn.textContent = "Envoi…";
      }
      setContactStatus("Envoi du message en cours…", "");

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);

      try {
        const resp = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name,
            role,
            message,
            _gotcha: gotcha,
            source: "m4tbc.github.io/cv",
            ts: new Date().toISOString(),
          }),
          signal: controller.signal,
        });

        if (!resp.ok) {
          let detail = "";
          try {
            const errJson = await resp.json();
            if (errJson && typeof errJson.error === "string") {
              detail = ` (${errJson.error})`;
            }
          } catch (_) {
            // ignore non-JSON body
          }
          throw new Error(`HTTP ${resp.status}${detail}`);
        }

        setContactStatus("Message envoyé ✓ Merci pour votre prise de contact.", "ok");
        contactForm.reset();
      } catch (err) {
        if (err && err.name === "AbortError") {
          setContactStatus(
            "Délai d'attente dépassé (8 s). Réessayez ou passez par LinkedIn.",
            "error"
          );
        } else {
          setContactStatus(
            "Impossible d'envoyer le message pour le moment. Réessayez ou passez par LinkedIn.",
            "error"
          );
        }
      } finally {
        window.clearTimeout(timeoutId);
        isSendingContact = false;
        if (contactSubmitBtn) {
          contactSubmitBtn.disabled = false;
          contactSubmitBtn.textContent = "Envoyer";
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. Modal "Export PDF / ATS" + micro-simulation CI/CD
     ------------------------------------------------------------------------ */
  const modal = document.getElementById("export-modal");
  const openTriggers = Array.from(document.querySelectorAll("[data-open-export]"));
  const closeTriggers = Array.from(document.querySelectorAll("[data-close-export]"));
  const runExportBtn = document.getElementById("run-export-btn");
  const ciLog = document.getElementById("ci-log");
  const ciStatus = document.getElementById("ci-status");

  let isRunningPipeline = false;
  let exportRunId = 0;
  const exportReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resetExportTerminal() {
    if (ciStatus) {
      ciStatus.textContent = "ready";
      ciStatus.className = "ci-badge";
    }
    if (ciLog) {
      ciLog.textContent = "$ prêt — sélectionnez vos options puis lancez l'export PDF.";
    }
  }

  function openModal() {
    if (!modal) return;
    const currentFocus = document.body.getAttribute("data-print-focus") || "all";
    const focusRadio = modal.querySelector(`input[name="export-focus"][value="${currentFocus}"]`);
    if (focusRadio) focusRadio.checked = true;

    const currentLayout = document.body.getAttribute("data-print-layout") || "modern";
    const layoutRadio = modal.querySelector(`input[name="export-layout"][value="${currentLayout}"]`);
    if (layoutRadio) layoutRadio.checked = true;

    resetExportTerminal();
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (runExportBtn) runExportBtn.focus();
  }

  function closeModal() {
    if (!modal) return;
    // Permet d'annuler proprement un run CI en cours (via Annuler, Échap ou clic extérieur)
    exportRunId += 1;
    isRunningPipeline = false;
    if (runExportBtn) runExportBtn.disabled = false;
    modal.hidden = true;
    document.body.style.overflow = "";
    resetExportTerminal();
  }

  openTriggers.forEach((el) => el.addEventListener("click", openModal));
  closeTriggers.forEach((el) => el.addEventListener("click", closeModal));

  if (modal) {
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) closeModal();
    });
  }

  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    if (contactModal && !contactModal.hidden) {
      closeContactModal();
    } else if (modal && !modal.hidden) {
      closeModal();
    }
  });

  function wait(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  async function runExportStep(lines, prefixText, durationMs, runId) {
    const lineIndex = lines.length;
    if (exportReducedMotion) {
      lines.push(`${prefixText}... ✓`);
      if (ciLog) ciLog.textContent = lines.join("\n");
      return true;
    }

    const frames = [".", "..", "..."];
    const sliceMs = Math.max(80, Math.round(durationMs / frames.length));
    for (let i = 0; i < frames.length; i += 1) {
      if (runId !== exportRunId) return false;
      lines[lineIndex] = `${prefixText}${frames[i]}`;
      if (ciLog) ciLog.textContent = lines.join("\n");
      if (ciStatus) {
        ciStatus.textContent = `running${frames[i]}`;
        ciStatus.className = "ci-badge is-running";
      }
      await wait(sliceMs);
    }

    if (runId !== exportRunId) return false;
    lines[lineIndex] = `${prefixText}... ✓`;
    if (ciLog) ciLog.textContent = lines.join("\n");
    return true;
  }

  async function runExportPipeline() {
    if (!modal || isRunningPipeline) return;

    const layoutInput = modal.querySelector('input[name="export-layout"]:checked');
    const focusInput = modal.querySelector('input[name="export-focus"]:checked');
    const projectsInput = modal.querySelector('input[name="export-projects"]:checked');
    const layout = layoutInput ? layoutInput.value : "modern";
    const focus = focusInput ? focusInput.value : "all";
    const includeProjects = projectsInput ? projectsInput.value : "yes";

    const layoutLabel = layout === "ats" ? "ATS brut" : "Moderne (Sidebar)";
    const focusLabel =
      focus === "infra"
        ? "Infra & SysAdmin"
        : focus === "devops"
          ? "DevOps & IaC"
          : "Complet";

    const runId = ++exportRunId;
    isRunningPipeline = true;
    if (runExportBtn) runExportBtn.disabled = true;

    const lines = [];

    if (!(await runExportStep(lines, "[1/3] Parsing cv.yaml", 520, runId))) return;

    // Applique les filtres et le layout sur la vue imprimable (et cohérence DOM)
    document.body.setAttribute("data-print-layout", layout);
    document.body.setAttribute("data-print-focus", focus);
    document.body.setAttribute("data-print-projects", includeProjects);
    applyScreenFocus(focus);

    if (
      !(await runExportStep(
        lines,
        `[2/3] Applying profile (layout="${layoutLabel}", focus="${focusLabel}", projects=${includeProjects})`,
        540,
        runId
      ))
    ) {
      return;
    }

    const renderStepLabel =
      layout === "ats"
        ? "[3/3] Rendering ATS print view"
        : "[3/3] Rendering Modern Sidebar print view";
    if (!(await runExportStep(lines, renderStepLabel, 500, runId))) return;

    if (ciStatus) {
      ciStatus.textContent = "passing ✓";
      ciStatus.className = "ci-badge is-ok";
    }

    if (!exportReducedMotion) {
      await wait(440);
      if (runId !== exportRunId) return;
    }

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

  /* ------------------------------------------------------------------------
     9. Hero Canvas interactif : pluie de code continue (descente seule)
        qui s'arrête sur les toits des 4 blocs CODE -> CI -> IAC -> PROD au survol
     ------------------------------------------------------------------------ */
  const heroCanvas = document.getElementById("hero-matrix-pipeline");
  if (heroCanvas && heroCanvas.getContext) {
    const ctx = heroCanvas.getContext("2d");
    const reducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const STAGES = ["CODE", "CI", "IAC", "PROD"];
    const SINGLE_GLYPHS = ["0", "1", "{", "}", "[", "]", ":", ";", "/", "\\", ">", "=", "_", "-", "~", "$"];
    const TOKEN_GLYPHS = ["k8s", "tf", "ci", "sh"];
    const FONT_SIZES = [9, 10, 11];
    const HOVER_RAMP_SEC = 1.4;
    const LEAVE_DEBOUNCE_MS = 120;
    const TRAIL_LEN = 6;
    const STEP_Y = 11;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes = [];
    let pipelineBounds = null;
    let drops = [];
    let splashes = [];
    let targetHover = reducedMotion ? 1 : 0;
    let hoverProgress = reducedMotion ? 1 : 0;
    let leaveTimer = null;
    let rafId = null;
    let lastTs = 0;
    let elapsed = 0;

    function randomGlyph() {
      // Majorité de glyphes simples + tokens tech (k8s, tf, ci, sh) pour la matière technique sans surcharge
      if (Math.random() < 0.14) {
        return TOKEN_GLYPHS[Math.floor(Math.random() * TOKEN_GLYPHS.length)];
      }
      return SINGLE_GLYPHS[Math.floor(Math.random() * SINGLE_GLYPHS.length)];
    }

    function computePipelineGeometry() {
      const padX = 20;
      const count = STAGES.length;
      const gap = Math.max(15, Math.min(24, width * 0.06));
      const boxW = Math.max(48, Math.min(68, (width - padX * 2 - gap * (count - 1)) / count));
      const boxH = 34;
      const totalW = boxW * count + gap * (count - 1);
      const startX = (width - totalW) / 2;
      const cy = height * 0.52;

      nodes = STAGES.map((label, idx) => {
        const x = startX + idx * (boxW + gap);
        const y = cy - boxH / 2;
        return { label, x, y, w: boxW, h: boxH, cx: x + boxW / 2, cy, roofGlow: 0 };
      });

      // Rectangle englobant strict (4 blocs + connecteurs + padding de sécurité)
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      pipelineBounds = {
        left: first.x - 12,
        right: last.x + last.w + 12,
        top: first.y - 8,
        bottom: first.y + first.h + 12,
      };
    }

    function makeDrop(x, initialY) {
      const trail = [];
      for (let i = 0; i < TRAIL_LEN; i += 1) {
        trail.push(randomGlyph());
      }
      return {
        x,
        y: initialY,
        baseSpeed: 20 + Math.random() * 24,
        alpha: 0.18 + Math.random() * 0.34,
        fontSize: FONT_SIZES[Math.floor(Math.random() * FONT_SIZES.length)],
        tintCyan: Math.random() < 0.38,
        trail,
        glyphTimer: Math.random() * 0.6,
        state: "falling", // "falling" | "rooftop"
        roofNode: null,
        roofLife: 0,
      };
    }

    function respawnDrop(drop) {
      drop.y = -Math.random() * (height * 0.55) - 10;
      drop.baseSpeed = 20 + Math.random() * 24;
      drop.alpha = 0.18 + Math.random() * 0.34;
      drop.fontSize = FONT_SIZES[Math.floor(Math.random() * FONT_SIZES.length)];
      drop.tintCyan = Math.random() < 0.38;
      drop.state = "falling";
      drop.roofNode = null;
      drop.roofLife = 0;
      for (let i = 0; i < drop.trail.length; i += 1) {
        drop.trail[i] = randomGlyph();
      }
    }

    function initDrops() {
      const colSpacing = 9.5;
      const cols = Math.max(24, Math.floor((width - 10) / colSpacing));
      const offsetX = (width - (cols - 1) * colSpacing) / 2;
      drops = [];
      splashes = [];
      for (let c = 0; c < cols; c += 1) {
        const x = offsetX + c * colSpacing;
        drops.push(makeDrop(x, Math.random() * (height + 40) - 20));
        if (c % 2 === 0) {
          drops.push(makeDrop(x, Math.random() * (height + 40) - height * 0.55));
        }
      }
    }

    function isInPipelineHorizontalSpan(x) {
      return Boolean(pipelineBounds && x >= pipelineBounds.left && x <= pipelineBounds.right);
    }

    function findNodeAtX(x) {
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        if (x >= n.x - 1 && x <= n.x + n.w + 1) {
          return n;
        }
      }
      return null;
    }

    function spawnRoofSplash(x, y) {
      for (let dir = -1; dir <= 1; dir += 2) {
        splashes.push({
          x,
          y,
          vx: dir * (10 + Math.random() * 14),
          vy: -(4 + Math.random() * 6),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
        });
      }
    }

    function drawRoundedRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function updateSimulation(dt) {
      elapsed += dt;

      // Amortissement très lent (~1.4s) entre 0 et 1
      const delta = dt / HOVER_RAMP_SEC;
      if (hoverProgress < targetHover) {
        hoverProgress = Math.min(targetHover, hoverProgress + delta);
      } else if (hoverProgress > targetHover) {
        hoverProgress = Math.max(targetHover, hoverProgress - delta);
      }

      const pipelineActive = hoverProgress > 0.15;

      // Décroissance douce de la lueur sur le toit de chaque bloc
      nodes.forEach((n) => {
        n.roofGlow = Math.max(0, n.roofGlow - dt * 1.4);
      });

      // Mise à jour des gouttes (descente uniquement, jamais de remontée)
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        d.glyphTimer -= dt;
        if (d.glyphTimer <= 0) {
          d.glyphTimer = 0.35 + Math.random() * 0.55;
          d.trail[0] = randomGlyph();
        }

        if (d.state === "rooftop") {
          if (!pipelineActive) {
            // Le pipeline disparaît : la goutte reprend librement sa chute vers le bas
            d.state = "falling";
            d.roofNode = null;
            d.roofLife = 0;
          } else {
            d.roofLife += dt / 0.6;
            if (d.roofLife >= 1) {
              respawnDrop(d);
            }
          }
          continue;
        }

        const inZone = pipelineActive && isInPipelineHorizontalSpan(d.x);
        const node = inZone ? findNodeAtX(d.x) : null;
        const stopY = node ? node.y : pipelineBounds ? pipelineBounds.top : height;
        let speed = d.baseSpeed;

        // Ralentissement progressif à l'approche du périmètre supérieur du pipeline
        if (inZone && d.y < stopY && stopY - d.y < 18) {
          const proximity = Math.max(0.2, (stopY - d.y) / 18);
          speed *= 0.3 + 0.7 * proximity;
        }

        const prevY = d.y;
        d.y += speed * dt;

        // Arrêt net avant d'entrer dans la bounding-box du pipeline (blocs + intervalles connecteurs)
        if (inZone && prevY <= stopY + 1 && d.y >= stopY - 0.5) {
          d.y = stopY;
          d.state = "rooftop";
          d.roofNode = node;
          d.roofLife = 0;
          if (node) {
            node.roofGlow = Math.min(1, node.roofGlow + 0.42);
            spawnRoofSplash(d.x, node.y);
          }
          continue;
        }

        if (d.y - TRAIL_LEN * STEP_Y > height + 8) {
          respawnDrop(d);
        }
      }

      // Mise à jour des micro-éclaboussures sur le toit
      for (let i = splashes.length - 1; i >= 0; i -= 1) {
        const s = splashes[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          splashes.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 28 * dt;
      }
    }

    function renderFrame() {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      // Courbe smoothstep pour le fondu du pipeline
      const ease = hoverProgress * hoverProgress * (3 - 2 * hoverProgress);
      const maskStrength = Math.min(1, Math.max(0, (hoverProgress - 0.12) / 0.33));

      // 1. Pluie de code continue (toujours descendante, coupée dans toute la bounding-box pipeline)
      if (!reducedMotion) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        for (let i = 0; i < drops.length; i += 1) {
          const d = drops[i];
          const roofFade = d.state === "rooftop" ? Math.max(0, 1 - d.roofLife) : 1;
          const inHorizZone = isInPipelineHorizontalSpan(d.x);

          ctx.font = `500 ${d.fontSize}px "JetBrains Mono", ui-monospace, monospace`;

          for (let t = 0; t < TRAIL_LEN; t += 1) {
            const gy = d.y - t * STEP_Y;
            if (gy < -12 || gy > height + 12) continue;

            // Masque strict sur tout le rectangle englobant le pipeline (blocs + espaces entre blocs + sous connecteurs)
            let zoneMask = 1;
            if (
              maskStrength > 0 &&
              inHorizZone &&
              pipelineBounds &&
              gy > pipelineBounds.top &&
              gy < pipelineBounds.bottom
            ) {
              zoneMask = 1 - maskStrength;
              if (zoneMask <= 0.01) continue;
            }

            const trailDecay = 1 - t / TRAIL_LEN;
            const alpha = d.alpha * trailDecay * trailDecay * roofFade * zoneMask;
            if (alpha <= 0.01) continue;

            if (t === 0 && (d.tintCyan || (d.state === "rooftop" && d.roofNode))) {
              ctx.fillStyle = `rgba(125, 211, 252, ${Math.min(0.7, alpha * 1.45).toFixed(3)})`;
            } else {
              ctx.fillStyle = `rgba(148, 163, 184, ${alpha.toFixed(3)})`;
            }
            ctx.fillText(d.trail[t], d.x, gy);
          }

          // Petite lueur cyan discrète uniquement sur le toit des 4 blocs
          if (d.state === "rooftop" && d.roofNode && d.roofLife < 0.85) {
            const impactAlpha = (1 - d.roofLife / 0.85) * 0.55 * ease;
            const glow = ctx.createRadialGradient(d.x, d.y, 0.5, d.x, d.y, 7);
            glow.addColorStop(0, `rgba(125, 211, 252, ${impactAlpha.toFixed(3)})`);
            glow.addColorStop(1, "rgba(56, 189, 248, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(d.x, d.y, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Micro-éclaboussures sur le toit
        for (let i = 0; i < splashes.length; i += 1) {
          const s = splashes[i];
          const a = (1 - s.life / s.maxLife) * 0.55 * ease;
          if (a <= 0.01) continue;
          ctx.fillStyle = `rgba(125, 211, 252, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Silhouette du pipeline CODE -> CI -> IAC -> PROD (fondu progressif, sans texte d'aide)
      if (ease > 0.01) {
        // Connecteurs fins entre les 4 blocs
        for (let i = 0; i < nodes.length - 1; i += 1) {
          const left = nodes[i];
          const right = nodes[i + 1];
          const x1 = left.x + left.w + 3;
          const x2 = right.x - 3;
          const y = left.cy;

          ctx.strokeStyle = `rgba(56, 189, 248, ${(0.28 * ease).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x2 - 4, y - 2.8);
          ctx.lineTo(x2, y);
          ctx.lineTo(x2 - 4, y + 2.8);
          ctx.stroke();

          // Impulsion très douce sur l'arête
          if (!reducedMotion) {
            const phase = (elapsed * 0.55 + i * 0.33) % 1;
            const px = x1 + (x2 - x1) * phase;
            ctx.fillStyle = `rgba(125, 211, 252, ${(0.65 * ease).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(px, y, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Les 4 blocs du pipeline
        nodes.forEach((n, idx) => {
          const isProd = idx === nodes.length - 1;
          drawRoundedRect(n.x, n.y, n.w, n.h, 9);
          ctx.fillStyle = `rgba(5, 6, 8, ${(0.92 * ease).toFixed(3)})`;
          ctx.fill();

          ctx.strokeStyle = isProd
            ? `rgba(34, 197, 94, ${(0.42 * ease).toFixed(3)})`
            : `rgba(56, 189, 248, ${(0.36 * ease).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.stroke();

          // Légère accumulation lumineuse sur le bord supérieur du bloc quand la pluie touche le toit
          if (!reducedMotion && n.roofGlow > 0.02) {
            const roofLineAlpha = n.roofGlow * 0.55 * ease;
            ctx.strokeStyle = `rgba(125, 211, 252, ${roofLineAlpha.toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(n.x + 7, n.y + 0.5);
            ctx.lineTo(n.x + n.w - 7, n.y + 0.5);
            ctx.stroke();
          }

          ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = isProd
            ? `rgba(134, 239, 172, ${(0.92 * ease).toFixed(3)})`
            : `rgba(224, 242, 254, ${(0.92 * ease).toFixed(3)})`;
          ctx.fillText(n.label, n.cx, n.cy + 0.5);
        });
      }
    }

    function loop(ts) {
      if (document.hidden || width <= 0) {
        rafId = null;
        lastTs = 0;
        return;
      }
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      updateSimulation(dt);
      renderFrame();
      rafId = window.requestAnimationFrame(loop);
    }

    function startLoop() {
      if (reducedMotion) {
        renderFrame();
        return;
      }
      if (!rafId && !document.hidden && width > 0) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(loop);
      }
    }

    function resizeCanvas() {
      const rect = heroCanvas.getBoundingClientRect();
      width = Math.floor(rect.width);
      height = Math.floor(rect.height);
      if (width <= 0 || height <= 0) return;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      heroCanvas.width = Math.floor(width * dpr);
      heroCanvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      computePipelineGeometry();
      initDrops();
      renderFrame();
      startLoop();
    }

    heroCanvas.addEventListener("mouseenter", () => {
      if (leaveTimer) {
        window.clearTimeout(leaveTimer);
        leaveTimer = null;
      }
      targetHover = 1;
      startLoop();
    });

    heroCanvas.addEventListener("mouseleave", () => {
      if (reducedMotion) return;
      if (leaveTimer) window.clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(() => {
        leaveTimer = null;
        targetHover = 0;
      }, LEAVE_DEBOUNCE_MS);
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) startLoop();
    });

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
  }
})();
