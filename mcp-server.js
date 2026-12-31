/* ==========================================================================
   FitLevel — MCP Server Page Logic (Information Only)
   NOTE: This script intentionally makes NO network requests.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initCopyEndpoint();
});

function initMobileMenu() {
  const toggle = document.getElementById("menuToggle");
  const menu = document.getElementById("mobileMenu");
  if (!toggle || !menu) return;

  const setOpen = (isOpen) => {
    menu.classList.toggle("is-open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
  };

  toggle.addEventListener("click", () => {
    setOpen(!menu.classList.contains("is-open"));
  });

  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 780 && menu.classList.contains("is-open")) {
      setOpen(false);
    }
  });
}

function initCopyEndpoint() {
  const copyBtn = document.getElementById("copyEndpointBtn");
  const copyLabel = document.getElementById("copyEndpointLabel");
  const urlEl = document.getElementById("mcpEndpointUrl");
  const feedbackEl = document.getElementById("copyFeedback");
  if (!copyBtn || !urlEl || !copyLabel) return;

  const defaultFeedback =
    "Copy this link into your MCP client configuration. No requests are made from this browser page.";
  let resetTimer = null;

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    // Fallback for file:// or non-secure contexts
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    helper.style.left = "-9999px";
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(helper);
    if (!ok) {
      throw new Error("Copy command unavailable");
    }
  }

  copyBtn.addEventListener("click", async () => {
    const endpoint = urlEl.textContent.trim();
    if (resetTimer) window.clearTimeout(resetTimer);

    try {
      await copyText(endpoint);
      copyLabel.textContent = "Copied";
      if (feedbackEl) {
        feedbackEl.textContent = "Server URL copied to your clipboard.";
        feedbackEl.style.color = "var(--teal)";
      }
    } catch {
      copyLabel.textContent = "Select URL";
      if (feedbackEl) {
        feedbackEl.textContent = "Could not copy automatically. Please select and copy the URL above.";
        feedbackEl.style.color = "var(--rose)";
      }
    }

    resetTimer = window.setTimeout(() => {
      copyLabel.textContent = "Copy URL";
      if (feedbackEl) {
        feedbackEl.textContent = defaultFeedback;
        feedbackEl.style.color = "";
      }
    }, 2600);
  });
}
