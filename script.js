(() => {
  "use strict";

  const STORAGE_KEY = "feishu_courseware_lang";
  const TITLES = {
    zh: "Feishu Courseware — 飞书知识库，直接变成你的会员课件站",
    en: "Feishu Courseware — Turn Feishu Wiki into your own member course site",
  };

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  let currentLang = "zh";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "zh" || saved === "en") {
      currentLang = saved;
    }
  } catch {
    // Ignore storage access restrictions
  }

  const header = document.querySelector(".site-header");
  const langToggle = document.getElementById("lang-toggle");
  const copyBtn = document.getElementById("copy-quickstart-btn");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxTriggers = document.querySelectorAll(".js-lightbox-trigger");
  const langFadeTargets = document.querySelectorAll("main, .site-nav, .footer-inner");

  let activeTrigger = null;
  let copyTimer = null;
  let lightboxCloseTimer = null;
  let langFadeTimer = null;

  // =========================================================================
  // 1. Sticky Header Scroll State
  // =========================================================================
  function syncHeaderScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }

  syncHeaderScroll();
  window.addEventListener("scroll", syncHeaderScroll, { passive: true });

  // =========================================================================
  // 2. Progressive Scroll Reveals (IntersectionObserver, once-only)
  // =========================================================================
  const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
  let revealObserver = null;

  function settleAllRevealsImmediately() {
    document.documentElement.classList.remove("js-motion");
    revealEls.forEach((el) => {
      el.classList.add("is-revealed", "is-settled");
    });
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
  }

  function revealElement(el) {
    if (el.classList.contains("is-revealed")) return;
    el.classList.add("is-revealed");

    const rawDelay = window.getComputedStyle(el).getPropertyValue("--reveal-delay").trim();
    const delayMs = rawDelay.endsWith("ms")
      ? parseFloat(rawDelay) || 0
      : rawDelay.endsWith("s")
        ? (parseFloat(rawDelay) || 0) * 1000
        : 0;

    window.setTimeout(() => {
      el.classList.add("is-settled");
    }, 580 + delayMs);
  }

  function initScrollReveals() {
    if (revealEls.length === 0) return;

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      settleAllRevealsImmediately();
      return;
    }

    document.documentElement.classList.add("js-motion");

    revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            revealElement(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px -24px 0px",
      }
    );

    revealEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight - 16) {
        revealElement(el);
      } else {
        revealObserver.observe(el);
      }
    });
  }

  initScrollReveals();

  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", (event) => {
      if (event.matches) {
        settleAllRevealsImmediately();
        document.querySelectorAll(".faq-item").forEach((item) => {
          item.classList.toggle("is-open", item.hasAttribute("open"));
        });
      }
    });
  }

  // =========================================================================
  // 3. Language Toggle (ZH / EN) with Subtle Micro-Fade (Zero Layout Jump)
  // =========================================================================
  function updateLightboxCaption() {
    if (!activeTrigger || !lightboxCaption) return;
    const caption = activeTrigger.getAttribute(
      currentLang === "en" ? "data-caption-en" : "data-caption-zh"
    );
    lightboxCaption.textContent = caption || "";
  }

  function triggerLangMicroFade() {
    if (prefersReducedMotion() || langFadeTargets.length === 0) return;
    if (langFadeTimer) window.clearTimeout(langFadeTimer);

    langFadeTargets.forEach((el) => {
      el.classList.remove("is-lang-fading");
      void el.offsetWidth;
      el.classList.add("is-lang-fading");
    });

    langFadeTimer = window.setTimeout(() => {
      langFadeTargets.forEach((el) => el.classList.remove("is-lang-fading"));
      langFadeTimer = null;
    }, 220);
  }

  function applyLanguage(lang, { animate = false } = {}) {
    currentLang = lang === "en" ? "en" : "zh";
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";
    document.title = TITLES[currentLang];

    if (copyTimer) {
      window.clearTimeout(copyTimer);
      copyTimer = null;
    }
    if (copyBtn) {
      copyBtn.classList.remove("is-copied");
    }

    const nodes = document.querySelectorAll("[data-zh][data-en]");
    nodes.forEach((el) => {
      const value = el.getAttribute(currentLang === "en" ? "data-en" : "data-zh");
      if (value !== null) {
        el.textContent = value;
      }
    });

    if (langToggle) {
      const zhOpt = langToggle.querySelector('[data-lang-opt="zh"]');
      const enOpt = langToggle.querySelector('[data-lang-opt="en"]');
      if (zhOpt) zhOpt.classList.toggle("is-active", currentLang === "zh");
      if (enOpt) enOpt.classList.toggle("is-active", currentLang === "en");
      langToggle.setAttribute(
        "aria-label",
        currentLang === "en" ? "切换到中文" : "Switch to English"
      );
    }

    if (lightbox && !lightbox.hidden) {
      updateLightboxCaption();
    }

    if (animate) {
      triggerLangMicroFade();
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, currentLang);
    } catch {
      // Ignore storage access restrictions
    }
  }

  if (langToggle) {
    langToggle.addEventListener("click", () => {
      applyLanguage(currentLang === "zh" ? "en" : "zh", { animate: true });
    });
  }

  // =========================================================================
  // 4. Smooth Full-Screen Lightbox (Backdrop Fade + Image Scale 0.97 -> 1)
  // =========================================================================
  function openLightbox(trigger) {
    if (!lightbox || !lightboxImg) return;
    if (lightboxCloseTimer) {
      window.clearTimeout(lightboxCloseTimer);
      lightboxCloseTimer = null;
    }

    activeTrigger = trigger;

    const preferredSrc = trigger.getAttribute("data-lightbox-src");
    const fallbackSrc = trigger.getAttribute("data-lightbox-fallback");
    const imgEl = trigger.querySelector("img");
    const altText = imgEl ? imgEl.alt : "Feishu Courseware screenshot";

    lightboxImg.alt = altText;
    lightboxImg.onerror = () => {
      if (fallbackSrc && lightboxImg.getAttribute("src") !== fallbackSrc) {
        lightboxImg.src = fallbackSrc;
      }
    };
    lightboxImg.src = preferredSrc || fallbackSrc || "";

    updateLightboxCaption();
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");

    if (prefersReducedMotion()) {
      lightbox.classList.add("is-open");
    } else {
      void lightbox.offsetWidth;
      window.requestAnimationFrame(() => {
        lightbox.classList.add("is-open");
      });
    }

    if (lightboxClose) lightboxClose.focus();
  }

  function finishCloseLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.classList.remove("lightbox-open");
    if (activeTrigger) {
      activeTrigger.focus();
      activeTrigger = null;
    }
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    if (lightboxCloseTimer) {
      window.clearTimeout(lightboxCloseTimer);
      lightboxCloseTimer = null;
    }

    lightbox.classList.remove("is-open");

    if (prefersReducedMotion()) {
      finishCloseLightbox();
      return;
    }

    let settled = false;
    const onEnd = (event) => {
      if (event.target !== lightbox || event.propertyName !== "opacity") return;
      if (settled) return;
      settled = true;
      lightbox.removeEventListener("transitionend", onEnd);
      if (lightboxCloseTimer) {
        window.clearTimeout(lightboxCloseTimer);
        lightboxCloseTimer = null;
      }
      finishCloseLightbox();
    };

    lightbox.addEventListener("transitionend", onEnd);
    lightboxCloseTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      lightbox.removeEventListener("transitionend", onEnd);
      lightboxCloseTimer = null;
      finishCloseLightbox();
    }, 320);
  }

  if (lightbox && lightboxTriggers.length > 0) {
    lightboxTriggers.forEach((trigger) => {
      trigger.addEventListener("click", () => openLightbox(trigger));
    });

    if (lightboxClose) {
      lightboxClose.addEventListener("click", closeLightbox);
    }

    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  // =========================================================================
  // 5. Smooth FAQ Accordion (grid-template-rows 0fr <-> 1fr + Plus -> Cross)
  // =========================================================================
  const faqItems = Array.from(document.querySelectorAll(".faq-item"));
  const faqTimers = new WeakMap();

  faqItems.forEach((item) => {
    const summary = item.querySelector(".faq-q");
    const body = item.querySelector(".faq-body");
    if (!summary || !body) return;

    if (item.hasAttribute("open")) {
      item.classList.add("is-open");
    }

    summary.addEventListener("click", (event) => {
      if (prefersReducedMotion() || !document.documentElement.classList.contains("js-motion")) {
        return;
      }

      event.preventDefault();

      const pendingTimer = faqTimers.get(item);
      if (pendingTimer) {
        window.clearTimeout(pendingTimer);
        faqTimers.delete(item);
      }

      const isCurrentlyOpen = item.classList.contains("is-open");

      if (!isCurrentlyOpen) {
        item.setAttribute("open", "");
        void body.offsetHeight;
        window.requestAnimationFrame(() => {
          item.classList.add("is-open");
        });
      } else {
        item.classList.remove("is-open");
        let closed = false;

        const finishClose = () => {
          if (closed) return;
          closed = true;
          body.removeEventListener("transitionend", onEnd);
          const timer = faqTimers.get(item);
          if (timer) {
            window.clearTimeout(timer);
            faqTimers.delete(item);
          }
          if (!item.classList.contains("is-open")) {
            item.removeAttribute("open");
          }
        };

        const onEnd = (e) => {
          if (e.target !== body || e.propertyName !== "grid-template-rows") return;
          finishClose();
        };

        body.addEventListener("transitionend", onEnd);
        faqTimers.set(item, window.setTimeout(finishClose, 380));
      }
    });
  });

  // =========================================================================
  // 6. One-Click Terminal Quickstart Copy with Tactile Confirmation
  // =========================================================================
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const cmd = copyBtn.getAttribute("data-copy") || "";
      let copied = false;

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(cmd);
          copied = true;
        } catch {
          copied = false;
        }
      }

      if (!copied) {
        const ta = document.createElement("textarea");
        ta.value = cmd;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          copied = document.execCommand("copy");
        } catch {
          copied = false;
        }
        document.body.removeChild(ta);
      }

      if (copied) {
        if (copyTimer) window.clearTimeout(copyTimer);
        copyBtn.classList.remove("is-copied");
        void copyBtn.offsetWidth;
        copyBtn.classList.add("is-copied");
        copyBtn.textContent = currentLang === "en" ? "✓ Copied" : "✓ 已复制";
        copyTimer = window.setTimeout(() => {
          copyBtn.classList.remove("is-copied");
          copyBtn.textContent =
            copyBtn.getAttribute(currentLang === "en" ? "data-en" : "data-zh") || "Copy";
          copyTimer = null;
        }, 1800);
      }
    });
  }

  applyLanguage(currentLang, { animate: false });
})();
