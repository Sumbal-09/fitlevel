/* ==========================================================================
   FitLevel — Home & Predict Page Logic (Plain JavaScript)
   ========================================================================== */

const PREDICT_URL = "https://sarak09.app.n8n.cloud/webhook/fitness";
const METER_CIRCUMFERENCE = 2 * Math.PI * 90; // r = 90 in SVG

const FIELD_RULES = {
  age: { label: "Age", min: 18, max: 60, integer: true, unit: "years" },
  bmi: { label: "BMI", min: 16, max: 40, integer: false, unit: "kg/m²" },
  workout_days: { label: "Workout days", min: 0, max: 7, integer: true, unit: "days/week" },
  pushups: { label: "Push-ups", min: 0, max: 60, integer: true, unit: "reps" },
  resting_hr: { label: "Resting heart rate", min: 48, max: 105, integer: true, unit: "bpm" },
};

const PRESETS = {
  starter: { age: 42, bmi: 28.5, workout_days: 1, pushups: 8, resting_hr: 82 },
  active: { age: 30, bmi: 23.8, workout_days: 3, pushups: 24, resting_hr: 66 },
  athletic: { age: 25, bmi: 21.6, workout_days: 6, pushups: 48, resting_hr: 54 },
};

const LEVEL_COPY = {
  beginner:
    "Your current metrics suggest a foundational fitness base. Steady weekly movement and gradual strength sessions can build momentum over time.",
  intermediate:
    "Your inputs point to a solid, consistent routine. Adding progressive overload or one extra recovery-focused session can keep you progressing.",
  advanced:
    "Your metrics reflect strong aerobic conditioning, regular training consistency, and above-average bodyweight strength.",
};

document.addEventListener("DOMContentLoaded", () => {
  initMobileMenu();
  initPredictScrollLinks();
  initPredictorForm();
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
    const isOpen = menu.classList.contains("is-open");
    setOpen(!isOpen);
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

function initPredictScrollLinks() {
  const scrollLinks = document.querySelectorAll("[data-scroll-predict]");
  const predictSection = document.getElementById("predict");
  const ageInput = document.getElementById("age");
  if (!predictSection) return;

  scrollLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      predictSection.scrollIntoView({ behavior: "smooth", block: "start" });
      if (ageInput) {
        window.setTimeout(() => ageInput.focus({ preventScroll: true }), 420);
      }
    });
  });
}

function initPredictorForm() {
  const form = document.getElementById("predictForm");
  if (!form) return;

  const submitBtn = document.getElementById("submitBtn");
  const submitSpinner = document.getElementById("submitSpinner");
  const submitBtnLabel = document.getElementById("submitBtnLabel");
  const clearBtn = document.getElementById("clearFormBtn");
  const formError = document.getElementById("formError");
  const formErrorText = document.getElementById("formErrorText");

  const stateIdle = document.getElementById("stateIdle");
  const stateLoading = document.getElementById("stateLoading");
  const stateResult = document.getElementById("stateResult");

  const meterCircle = document.getElementById("meterCircle");
  const meterPercent = document.getElementById("meterPercent");
  const meterAria = document.getElementById("meterAria");
  const resultLevel = document.getElementById("resultLevel");
  const resultSummary = document.getElementById("resultSummary");
  const metricWorkouts = document.getElementById("metricWorkouts");
  const metricPushups = document.getElementById("metricPushups");
  const metricHr = document.getElementById("metricHr");

  let animationFrameId = null;

  // Sync range sliders and number inputs
  Object.keys(FIELD_RULES).forEach((key) => {
    const input = document.getElementById(key);
    const slider = document.querySelector(`[data-sync="${key}"]`);
    if (!input || !slider) return;

    slider.addEventListener("input", () => {
      input.value = slider.value;
      clearFieldError(key);
      hideFormError();
    });

    input.addEventListener("input", () => {
      const numeric = Number(input.value);
      const rule = FIELD_RULES[key];
      if (input.value !== "" && Number.isFinite(numeric)) {
        slider.value = String(Math.min(rule.max, Math.max(rule.min, numeric)));
      }
      clearFieldError(key);
      hideFormError();
    });
  });

  // Sample presets
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const presetKey = btn.getAttribute("data-preset");
      const preset = PRESETS[presetKey];
      if (!preset) return;

      Object.keys(preset).forEach((key) => {
        const input = document.getElementById(key);
        const slider = document.querySelector(`[data-sync="${key}"]`);
        if (input) input.value = String(preset[key]);
        if (slider) slider.value = String(preset[key]);
        clearFieldError(key);
      });
      hideFormError();
    });
  });

  // Clear form
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      form.reset();
      Object.keys(FIELD_RULES).forEach((key) => clearFieldError(key));
      hideFormError();
      showPanel("idle");
    });
  }

  function showPanel(mode) {
    stateIdle.hidden = mode !== "idle";
    stateLoading.hidden = mode !== "loading";
    stateResult.hidden = mode !== "result";
    if (mode === "result") {
      stateResult.classList.remove("is-animated");
      void stateResult.offsetWidth;
      stateResult.classList.add("is-animated");
    }
  }

  function setLoading(isLoading) {
    submitBtn.disabled = isLoading;
    submitSpinner.hidden = !isLoading;
    submitBtnLabel.textContent = isLoading ? "Predicting..." : "Predict my level";
  }

  function showFormError(message) {
    formErrorText.textContent = message;
    formError.hidden = false;
  }

  function hideFormError() {
    formError.hidden = true;
    formErrorText.textContent = "";
  }

  function setFieldError(key, message) {
    const field = document.querySelector(`[data-field="${key}"]`);
    const errorEl = document.getElementById(`error-${key}`);
    if (field) field.classList.add("has-error");
    if (errorEl) errorEl.textContent = message;
  }

  function clearFieldError(key) {
    const field = document.querySelector(`[data-field="${key}"]`);
    const errorEl = document.getElementById(`error-${key}`);
    if (field) field.classList.remove("has-error");
    if (errorEl) errorEl.textContent = "";
  }

  function validateForm() {
    const payload = {};
    let firstInvalidInput = null;
    let hasErrors = false;

    Object.entries(FIELD_RULES).forEach(([key, rule]) => {
      const input = document.getElementById(key);
      const raw = input ? input.value.trim() : "";

      if (raw === "") {
        setFieldError(key, `Please enter your ${rule.label.toLowerCase()}.`);
        hasErrors = true;
        if (!firstInvalidInput) firstInvalidInput = input;
        return;
      }

      const num = Number(raw);
      if (!Number.isFinite(num)) {
        setFieldError(key, "Please enter a valid number.");
        hasErrors = true;
        if (!firstInvalidInput) firstInvalidInput = input;
        return;
      }

      if (rule.integer && !Number.isInteger(num)) {
        setFieldError(key, `Please enter a whole number between ${rule.min} and ${rule.max}.`);
        hasErrors = true;
        if (!firstInvalidInput) firstInvalidInput = input;
        return;
      }

      if (num < rule.min || num > rule.max) {
        setFieldError(key, `Enter a value between ${rule.min} and ${rule.max} ${rule.unit}.`);
        hasErrors = true;
        if (!firstInvalidInput) firstInvalidInput = input;
        return;
      }

      clearFieldError(key);
      payload[key] = Number(num);
    });

    if (firstInvalidInput) {
      firstInvalidInput.focus();
    }

    return hasErrors ? null : payload;
  }

  function normalizePrediction(data) {
    let record = data;
    if (Array.isArray(data) && data.length > 0) {
      record = data[0];
    }
    if (record && typeof record === "object" && record.json && typeof record.json === "object") {
      record = record.json;
    }
    if (record && typeof record === "object" && record.data && typeof record.data === "object") {
      record = record.data;
    }

    if (!record || typeof record !== "object") {
      throw new Error("The server returned an unexpected response format.");
    }

    const levelRaw = record.level ?? record.prediction;
    const confRaw = Number(record.confidence);

    if (typeof levelRaw !== "string" || !levelRaw.trim()) {
      throw new Error("The prediction response did not include a fitness level.");
    }

    if (!Number.isFinite(confRaw)) {
      throw new Error("The prediction response did not include a valid confidence score.");
    }

    // Handle either 0-1 decimal (e.g. 0.973) or 0-100 percentage
    const normalizedConfidence = confRaw > 1 ? Math.min(100, Math.max(0, confRaw)) / 100 : Math.min(1, Math.max(0, confRaw));

    return {
      level: levelRaw.trim().toLowerCase(),
      confidence: normalizedConfidence,
    };
  }

  function animateMeter(confidence, levelKey) {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
    }

    const targetPercent = confidence * 100;
    const targetOffset = METER_CIRCUMFERENCE * (1 - confidence);

    // Choose gradient stroke matching level
    meterCircle.setAttribute(
      "stroke",
      levelKey === "beginner" ? "url(#meterGradBeginner)" : "url(#meterGrad)"
    );

    // Reset start state
    meterCircle.style.transition = "none";
    meterCircle.setAttribute("stroke-dashoffset", String(METER_CIRCUMFERENCE));
    void meterCircle.getBoundingClientRect();

    // Animate arc
    meterCircle.style.transition = "stroke-dashoffset 1100ms cubic-bezier(0.16, 1, 0.3, 1)";
    meterCircle.setAttribute("stroke-dashoffset", String(targetOffset));

    // Animate percentage count-up
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      meterPercent.textContent = `${targetPercent.toFixed(1)}%`;
      meterAria.setAttribute("aria-label", `Confidence score ${targetPercent.toFixed(1)} percent`);
      return;
    }

    const duration = 950;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = targetPercent * eased;
      meterPercent.textContent = `${current.toFixed(progress < 1 ? 0 : 1)}%`;

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        meterAria.setAttribute("aria-label", `Confidence score ${targetPercent.toFixed(1)} percent`);
      }
    }

    animationFrameId = requestAnimationFrame(step);
  }

  function renderResult(prediction, payload) {
    const levelKey = prediction.level;
    resultLevel.textContent = levelKey;
    resultLevel.className = "result-level";
    if (levelKey === "beginner" || levelKey === "intermediate" || levelKey === "advanced") {
      resultLevel.classList.add(`level-${levelKey}`);
    }

    resultSummary.textContent =
      LEVEL_COPY[levelKey] ||
      "This classification is based on the five everyday fitness metrics you submitted.";

    metricWorkouts.textContent = `${payload.workout_days} / wk`;
    metricPushups.textContent = `${payload.pushups} reps`;
    metricHr.textContent = `${payload.resting_hr} bpm`;

    showPanel("result");
    animateMeter(prediction.confidence, levelKey);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideFormError();

    const payload = validateForm();
    if (!payload) return;

    setLoading(true);
    showPanel("loading");

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch(PREDICT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`The prediction service returned an error (HTTP ${response.status}). Please try again.`);
      }

      const rawText = await response.text();
      if (!rawText.trim()) {
        throw new Error("The server returned an empty response. Please check your connection and try again.");
      }

      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error("Could not read the prediction response as JSON.");
      }

      const prediction = normalizePrediction(data);
      renderResult(prediction, payload);
    } catch (error) {
      showPanel("idle");
      if (error && error.name === "AbortError") {
        showFormError("The request timed out. Please verify the endpoint is active and try again.");
      } else if (error instanceof TypeError) {
        showFormError(
          "Unable to reach the prediction endpoint. Check your internet connection or CORS settings and try again."
        );
      } else {
        showFormError(error.message || "Something went wrong while fetching your prediction.");
      }
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  });
}
