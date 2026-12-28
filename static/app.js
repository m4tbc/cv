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
     6. Impression PDF / ATS : ordre ATS classique + dépliage complet
        Ordre écran : Hero -> Portfolio -> Description -> Expériences -> Stack -> Diplômes -> Formations
        Ordre ATS   : En-tête -> Description -> Expériences -> Portfolio -> Stack -> Diplômes -> Formations
     ------------------------------------------------------------------------ */
  const mainContainer = document.getElementById("main");
  const portfolioSection = document.getElementById("portfolio");
  const aboutSection = document.getElementById("about");
  const experiencesSection = document.getElementById("experiences");
  let cardsExpandedForPrint = [];
  let savedMainOrder = null;

  function prepareForPrint() {
    if (cardsExpandedForPrint.length === 0) {
      expandableCards.forEach((card) => {
        if (card.getAttribute("data-expanded") !== "true") {
          setCardState(card, true);
          cardsExpandedForPrint.push(card);
        }
      });
    }
    if (!savedMainOrder && mainContainer && portfolioSection) {
      savedMainOrder = Array.from(mainContainer.children);
      if (aboutSection) {
        mainContainer.insertBefore(aboutSection, portfolioSection);
      }
      if (experiencesSection) {
        mainContainer.insertBefore(experiencesSection, portfolioSection);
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
        if (node.parentNode === mainContainer) {
          mainContainer.appendChild(node);
        }
      });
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
    if (ev.key !== "Escape") return;
    if (contactModal && !contactModal.hidden) {
      closeContactModal();
    } else if (modal && !modal.hidden) {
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
