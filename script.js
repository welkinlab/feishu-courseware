(() => {
  "use strict";

  const STORAGE_KEY = "feishu_courseware_lang";
  const TITLES = {
    zh: "Feishu Courseware — 飞书知识库，直接变成你的会员课件站",
    en: "Feishu Courseware — Turn Feishu Wiki into your own member course site",
  };

  let currentLang = "zh";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "zh" || saved === "en") {
      currentLang = saved;
    }
  } catch {
    // Ignore storage access restrictions
  }

  const langToggle = document.getElementById("lang-toggle");
  const copyBtn = document.getElementById("copy-quickstart-btn");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");
  const lightboxTriggers = document.querySelectorAll(".js-lightbox-trigger");

  let activeTrigger = null;
  let copyTimer = null;

  function updateLightboxCaption() {
    if (!activeTrigger || !lightboxCaption) return;
    const caption = activeTrigger.getAttribute(
      currentLang === "en" ? "data-caption-en" : "data-caption-zh"
    );
    lightboxCaption.textContent = caption || "";
  }

  function applyLanguage(lang) {
    currentLang = lang === "en" ? "en" : "zh";
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";
    document.title = TITLES[currentLang];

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

    try {
      window.localStorage.setItem(STORAGE_KEY, currentLang);
    } catch {
      // Ignore storage access restrictions
    }
  }

  if (langToggle) {
    langToggle.addEventListener("click", () => {
      applyLanguage(currentLang === "zh" ? "en" : "zh");
    });
  }

  // Shared Full-Screen Lightbox for all 3 real-UI screenshots
  function openLightbox(trigger) {
    if (!lightbox || !lightboxImg) return;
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
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove("lightbox-open");
    if (activeTrigger) {
      activeTrigger.focus();
      activeTrigger = null;
    }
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

  // One-Click Terminal Quickstart Copy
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
        copyBtn.textContent = currentLang === "en" ? "Copied" : "已复制";
        copyTimer = window.setTimeout(() => {
          copyBtn.textContent =
            copyBtn.getAttribute(currentLang === "en" ? "data-en" : "data-zh") || "Copy";
        }, 1800);
      }
    });
  }

  applyLanguage(currentLang);
})();
