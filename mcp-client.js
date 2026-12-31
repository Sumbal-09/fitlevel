const CHAT_URL = "https://sarak09.app.n8n.cloud/webhook/9b2dc3a8-3117-4d6d-8155-3dbba3dbc6fa/chat";

/* ==========================================================================
   FitLevel — MCP Client Chat Logic (Plain JavaScript)
   ========================================================================== */

const SESSION_KEY = "fitlevel_mcp_session_id";
const WELCOME_MESSAGE =
  "Hi! I can estimate your fitness level using five numbers: age (18–60), BMI (16–40), weekly workout days (0–7), push-ups (0–60), and resting heart rate (48–105). Share yours whenever you are ready.";

const sessionId = getOrCreateSessionId();
let isSending = false;

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initChat();
});

function getOrCreateSessionId() {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
  } catch {
    // Ignore storage errors (e.g. restricted file:// context)
  }

  let newId;
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    newId = window.crypto.randomUUID();
  } else {
    newId = `fit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  try {
    window.sessionStorage.setItem(SESSION_KEY, newId);
  } catch {
    // Keep in-memory sessionId for this visit
  }

  return newId;
}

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

function initChat() {
  const messagesEl = document.getElementById("chatMessages");
  const form = document.getElementById("chatForm");
  const inputEl = document.getElementById("chatInput");
  const sendBtn = document.getElementById("sendBtn");
  const sendSpinner = document.getElementById("sendSpinner");
  const sendBtnLabel = document.getElementById("sendBtnLabel");
  const clearBtn = document.getElementById("clearChatBtn");
  const starterPromptsEl = document.getElementById("starterPrompts");

  if (!messagesEl || !form || !inputEl || !sendBtn) return;

  function formatTime() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendMessage(role, text, options = {}) {
    const row = document.createElement("div");
    row.className = "msg-row";
    if (role === "user") {
      row.classList.add("msg-user");
    } else if (role === "error") {
      row.classList.add("msg-bot", "msg-error");
    } else {
      row.classList.add("msg-bot");
    }

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.textContent = text;
    row.appendChild(bubble);

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    const timeSpan = document.createElement("span");
    timeSpan.textContent = role === "user" ? `You · ${formatTime()}` : role === "error" ? `Error · ${formatTime()}` : `FitLevel · ${formatTime()}`;
    meta.appendChild(timeSpan);

    if (options.retryText) {
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "retry-btn";
      retryBtn.textContent = "Retry";
      retryBtn.addEventListener("click", () => {
        if (!isSending) {
          row.remove();
          sendChatMessage(options.retryText, { skipUserBubble: true });
        }
      });
      meta.appendChild(retryBtn);
    }

    row.appendChild(meta);
    messagesEl.appendChild(row);
    scrollToBottom();
    return row;
  }

  function createTypingIndicator() {
    const row = document.createElement("div");
    row.className = "msg-row msg-bot";
    row.id = "typingIndicator";
    row.setAttribute("aria-label", "Assistant is typing");

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";

    const dots = document.createElement("div");
    dots.className = "typing-dots";
    for (let i = 0; i < 3; i += 1) {
      dots.appendChild(document.createElement("span"));
    }

    bubble.appendChild(dots);
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollToBottom();
    return row;
  }

  function setSendingState(active) {
    isSending = active;
    sendBtn.disabled = active;
    inputEl.disabled = active;
    sendSpinner.hidden = !active;
    sendBtnLabel.textContent = active ? "Sending..." : "Send";
  }

  function resizeTextarea() {
    inputEl.style.height = "auto";
    inputEl.style.height = `${Math.min(inputEl.scrollHeight, 140)}px`;
  }

  function extractOutput(data) {
    if (data && typeof data === "object" && !Array.isArray(data) && typeof data.output === "string") {
      return data.output;
    }
    let record = data;
    if (Array.isArray(data) && data.length > 0) {
      record = data[0];
    }
    if (record && typeof record === "object" && record.json && typeof record.json === "object") {
      record = record.json;
    }
    if (record && typeof record === "object" && typeof record.output === "string") {
      return record.output;
    }

    throw new Error("The response did not include an output field.");
  }

  async function sendChatMessage(rawMessage, options = {}) {
    const message = rawMessage.trim();
    if (!message || isSending) return;

    if (!CHAT_URL || CHAT_URL === "PASTE_CHAT_URL_HERE") {
      appendMessage("error", "Please set CHAT_URL at the top of mcp-client.js to your chat webhook URL.");
      return;
    }

    if (starterPromptsEl) {
      starterPromptsEl.hidden = true;
    }

    if (!options.skipUserBubble) {
      appendMessage("user", message);
    }

    inputEl.value = "";
    resizeTextarea();
    setSendingState(true);

    const typingRow = createTypingIndicator();

    try {
      const res = await fetch(CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sendMessage", sessionId, chatInput: message }),
      });

      if (!res.ok) {
        let detail = "";
        try {
          const errText = (await res.text()).trim();
          if (errText) {
            try {
              const errJson = JSON.parse(errText);
              detail = errJson.message || errJson.error || errText;
            } catch {
              detail = errText;
            }
          }
        } catch {
          // Ignore body read error
        }
        throw new Error(
          detail
            ? `Server returned HTTP ${res.status}: ${detail}`
            : `Server returned HTTP ${res.status}. Please try again.`
        );
      }

      const data = await res.json();
      const output = extractOutput(data);
      typingRow.remove();
      appendMessage("bot", output);
    } catch (error) {
      typingRow.remove();
      let friendlyMessage = "Unable to get a reply right now. Please try again.";
      if (error instanceof TypeError) {
        friendlyMessage =
          "Could not reach the chat endpoint. Check your network connection or CORS settings.";
      } else if (error && error.message) {
        friendlyMessage = error.message;
      }
      appendMessage("error", friendlyMessage, { retryText: message });
    } finally {
      setSendingState(false);
      inputEl.focus();
    }
  }

  // Initial welcome message
  appendMessage("bot", WELCOME_MESSAGE);

  // Composer auto-resize & Enter-to-send
  inputEl.addEventListener("input", resizeTextarea);
  inputEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendChatMessage(inputEl.value);
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendChatMessage(inputEl.value);
  });

  // Starter prompt chips
  if (starterPromptsEl) {
    starterPromptsEl.querySelectorAll("[data-prompt]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const prompt = chip.getAttribute("data-prompt");
        if (prompt) {
          sendChatMessage(prompt);
        }
      });
    });
  }

  // Clear conversation (keeps same visit sessionId)
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (isSending) return;
      messagesEl.textContent = "";
      appendMessage("bot", WELCOME_MESSAGE);
      if (starterPromptsEl) {
        starterPromptsEl.hidden = false;
      }
      inputEl.focus();
    });
  }
}
