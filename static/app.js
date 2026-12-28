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

  /* ------------------------------------------------------------------------
     9. Hero Canvas interactif : pluie de code sobre -> Pipeline Infra
        (CODE -> CI -> IAC -> PROD) avec support prefers-reduced-motion
     ------------------------------------------------------------------------ */
  const heroCanvas = document.getElementById("hero-matrix-pipeline");
  if (heroCanvas && heroCanvas.getContext) {
    const ctx = heroCanvas.getContext("2d");
    const reducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const STAGES = ["CODE", "CI", "IAC", "PROD"];
    const GLYPHS = ["0", "1", "{}", "/>", "::", "=>", "tf", "k8s", "ci", "sh", "[]", "##", "ops", "yml"];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes = [];
    let particles = [];
    let targetHover = reducedMotion ? 1 : 0;
    let hoverProgress = reducedMotion ? 1 : 0;
    let pointerX = -1000;
    let pointerY = -1000;
    let rafId = null;
    let tick = 0;

    function computePipelineGeometry() {
      const padX = 22;
      const count = STAGES.length;
      const gap = Math.max(16, Math.min(26, width * 0.065));
      const boxW = Math.max(50, Math.min(68, (width - padX * 2 - gap * (count - 1)) / count));
      const boxH = 34;
      const totalW = boxW * count + gap * (count - 1);
      const startX = (width - totalW) / 2;
      const cy = height / 2;

      nodes = STAGES.map((label, idx) => {
        const x = startX + idx * (boxW + gap);
        const y = cy - boxH / 2;
        return { label, x, y, w: boxW, h: boxH, cx: x + boxW / 2, cy };
      });
    }

    function buildTargetPoints() {
      const pts = [];
      // Points répartis autour des 4 nœuds
      nodes.forEach((n) => {
        const perims = [
          [n.x + 6, n.y],
          [n.cx, n.y],
          [n.x + n.w - 6, n.y],
          [n.x + n.w, n.cy],
          [n.x + n.w - 6, n.y + n.h],
          [n.cx, n.y + n.h],
          [n.x + 6, n.y + n.h],
          [n.x, n.cy],
          [n.x + n.w * 0.25, n.y],
          [n.x + n.w * 0.75, n.y],
          [n.x + n.w * 0.25, n.y + n.h],
          [n.x + n.w * 0.75, n.y + n.h],
        ];
        perims.forEach(([tx, ty]) => pts.push({ tx, ty, kind: "node" }));
      });

      // Points le long des 3 arêtes reliant les nœuds
      for (let i = 0; i < nodes.length - 1; i += 1) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const x1 = a.x + a.w + 2;
        const x2 = b.x - 2;
        for (let s = 1; s <= 4; s += 1) {
          pts.push({
            tx: x1 + ((x2 - x1) * s) / 5,
            ty: a.cy,
            kind: "edge",
          });
        }
      }
      return pts;
    }

    function initParticles() {
      const targets = buildTargetPoints();
      const cols = Math.max(12, Math.floor(width / 20));
      particles = targets.map((t, i) => {
        const col = i % cols;
        const rx = ((col + 0.5) / cols) * width + (Math.random() - 0.5) * 6;
        const ry = Math.random() * height;
        return {
          x: reducedMotion ? t.tx : rx,
          y: reducedMotion ? t.ty : ry,
          rx,
          ry,
          tx: t.tx,
          ty: t.ty,
          kind: t.kind,
          speed: 0.35 + Math.random() * 0.55,
          glyph: GLYPHS[i % GLYPHS.length],
          alpha: 0.2 + Math.random() * 0.3,
          phase: Math.random() * Math.PI * 2,
        };
      });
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

    function renderFrame() {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      // Lueur douce suivant le curseur au survol
      if (hoverProgress > 0.02 && pointerX >= 0 && pointerY >= 0) {
        const glow = ctx.createRadialGradient(pointerX, pointerY, 4, pointerX, pointerY, 110);
        glow.addColorStop(0, `rgba(56, 189, 248, ${0.11 * hoverProgress})`);
        glow.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      // 1. Particules / pluie de code qui convergent vers la silhouette du pipeline
      ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      particles.forEach((p) => {
        if (!reducedMotion) {
          p.ry += p.speed * (1 - hoverProgress * 0.88);
          if (p.ry > height + 10) {
            p.ry = -10;
            p.glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          }
          const destX = p.rx + (p.tx - p.rx) * hoverProgress;
          const destY = p.ry + (p.ty - p.ry) * hoverProgress;
          p.x += (destX - p.x) * 0.14;
          p.y += (destY - p.y) * 0.14;
        }

        if (hoverProgress < 0.72) {
          // Mode pluie sobre (gris-bleu / cyan discret)
          const rainAlpha = p.alpha * (1 - hoverProgress * 0.85);
          ctx.fillStyle =
            p.kind === "edge"
              ? `rgba(56, 189, 248, ${rainAlpha.toFixed(3)})`
              : `rgba(148, 163, 184, ${rainAlpha.toFixed(3)})`;
          ctx.fillText(p.glyph, p.x, p.y);
        }

        if (hoverProgress > 0.2) {
          // Petits points d'ancrage cyan qui forment la silhouette
          const dotAlpha = Math.min(0.65, hoverProgress * 0.55);
          ctx.fillStyle = `rgba(56, 189, 248, ${dotAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 2. Schéma du pipeline (fondu progressif au survol ou statique en reduced-motion)
      if (hoverProgress > 0.08) {
        const a = Math.min(1, Math.max(0, (hoverProgress - 0.08) / 0.92));

        // Arêtes & impulsions entre les 4 nœuds
        for (let i = 0; i < nodes.length - 1; i += 1) {
          const left = nodes[i];
          const right = nodes[i + 1];
          const x1 = left.x + left.w + 3;
          const x2 = right.x - 3;
          const y = left.cy;

          ctx.strokeStyle = `rgba(56, 189, 248, ${(0.32 * a).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();

          // Pointe de flèche discrète
          ctx.beginPath();
          ctx.moveTo(x2 - 4, y - 3);
          ctx.lineTo(x2, y);
          ctx.lineTo(x2 - 4, y + 3);
          ctx.stroke();

          // Impulsion lumineuse subtile le long du flux
          if (!reducedMotion) {
            const phase = ((tick * 0.015) + i * 0.33) % 1;
            const px = x1 + (x2 - x1) * phase;
            ctx.fillStyle = `rgba(125, 211, 252, ${(0.85 * a).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(px, y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Boîtes des 4 étapes CODE -> CI -> IAC -> PROD
        nodes.forEach((n, idx) => {
          drawRoundedRect(n.x, n.y, n.w, n.h, 9);
          ctx.fillStyle = `rgba(11, 18, 28, ${(0.86 * a).toFixed(3)})`;
          ctx.fill();
          const isProd = idx === nodes.length - 1;
          ctx.strokeStyle = isProd
            ? `rgba(34, 197, 94, ${(0.48 * a).toFixed(3)})`
            : `rgba(56, 189, 248, ${(0.42 * a).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
          ctx.fillStyle = isProd
            ? `rgba(134, 239, 172, ${(0.95 * a).toFixed(3)})`
            : `rgba(224, 242, 254, ${(0.95 * a).toFixed(3)})`;
          ctx.fillText(n.label, n.cx, n.cy + 0.5);
        });

        // Légende discrète en bas du canvas
        ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = `rgba(148, 163, 184, ${(0.65 * a).toFixed(3)})`;
        ctx.fillText("pipeline: active · zero-downtime", width / 2, height - 15);
      } else {
        // Légende discrète au repos
        ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = "rgba(148, 163, 184, 0.38)";
        ctx.fillText("hover → assemble pipeline", width / 2, height - 15);
      }
    }

    function loop() {
      if (document.hidden || width <= 0) {
        rafId = null;
        return;
      }
      tick += 1;
      hoverProgress += (targetHover - hoverProgress) * 0.09;
      if (Math.abs(targetHover - hoverProgress) < 0.002) {
        hoverProgress = targetHover;
      }
      renderFrame();
      rafId = window.requestAnimationFrame(loop);
    }

    function startLoop() {
      if (reducedMotion) {
        renderFrame();
        return;
      }
      if (!rafId && !document.hidden && width > 0) {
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
      initParticles();
      renderFrame();
      startLoop();
    }

    heroCanvas.addEventListener("mouseenter", () => {
      targetHover = 1;
      startLoop();
    });

    heroCanvas.addEventListener("pointermove", (ev) => {
      const rect = heroCanvas.getBoundingClientRect();
      pointerX = ev.clientX - rect.left;
      pointerY = ev.clientY - rect.top;
      targetHover = 1;
      startLoop();
    });

    heroCanvas.addEventListener("mouseleave", () => {
      if (!reducedMotion) targetHover = 0;
      pointerX = -1000;
      pointerY = -1000;
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) startLoop();
    });

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
  }
})();
