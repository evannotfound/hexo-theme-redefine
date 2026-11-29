import {
  getStyleStatus,
  styleStatus,
  updateStyleStatus,
} from "../state/styleStatus.js";

const mermaidSelector = ".mermaid";
const THEME_MODES = ["system", "light", "dark"];
const MODE_ICONS = {
  system: "fa-regular fa-circle-half-stroke",
  light: "fa-regular fa-brightness",
  dark: "fa-regular fa-moon",
};
const DEFAULT_MODE_LABELS = {
  system: "Theme mode: System",
  light: "Theme mode: Light",
  dark: "Theme mode: Dark",
};
let didInitAuto = false;

const normalizeThemeMode = (mode) =>
  THEME_MODES.includes(mode) ? mode : "system";

const ensureOriginalData = () => {
  document.querySelectorAll(mermaidSelector).forEach((element) => {
    if (!element.getAttribute("data-original-code")) {
      element.setAttribute("data-original-code", element.innerHTML);
    }
  });
};

const resetProcessed = () => {
  document.querySelectorAll(mermaidSelector).forEach((element) => {
    const originalCode = element.getAttribute("data-original-code");
    if (originalCode !== null) {
      element.removeAttribute("data-processed");
      element.innerHTML = originalCode;
    }
  });
};

export const ModeToggle = {
  modeToggleButton_dom: null,
  iconDom: null,
  mermaidLightTheme: null,
  mermaidDarkTheme: null,

  mermaidInit(theme) {
    if (!window.mermaid) {
      return;
    }

    ensureOriginalData();
    resetProcessed();
    mermaid.initialize({ theme });
    mermaid.init({ theme }, document.querySelectorAll(mermaidSelector));
  },

  applyAppearance(isDark, { themeMode, persist = true } = {}) {
    const mode = normalizeThemeMode(themeMode ?? (isDark ? "dark" : "light"));

    document.body.classList.remove(isDark ? "light-mode" : "dark-mode");
    document.documentElement.classList.remove(isDark ? "light" : "dark");
    document.body.classList.add(isDark ? "dark-mode" : "light-mode");
    document.documentElement.classList.add(isDark ? "dark" : "light");
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";

    if (persist) {
      updateStyleStatus({ isDark, themeMode: mode });
    } else {
      styleStatus.isDark = isDark;
      styleStatus.themeMode = mode;
    }

    this.updateToggleUi(mode);
    this.mermaidInit(isDark ? this.mermaidDarkTheme : this.mermaidLightTheme);
    this.setGiscusTheme();
    this.setUtterancesTheme();
  },

  updateToggleUi(mode = this.getThemeMode()) {
    const normalizedMode = normalizeThemeMode(mode);
    if (this.iconDom) {
      this.iconDom.className = MODE_ICONS[normalizedMode];
    }

    if (this.modeToggleButton_dom) {
      const labelKey = `themeLabel${normalizedMode[0].toUpperCase()}${normalizedMode.slice(1)}`;
      const label =
        this.modeToggleButton_dom.dataset?.[labelKey] ||
        DEFAULT_MODE_LABELS[normalizedMode];
      this.modeToggleButton_dom.dataset.themeMode = normalizedMode;
      this.modeToggleButton_dom.setAttribute("aria-label", label);
      this.modeToggleButton_dom.setAttribute("title", label);
    }
  },

  getThemeMode() {
    const storedStatus = getStyleStatus();
    if (storedStatus) {
      return normalizeThemeMode(storedStatus.themeMode);
    }
    return normalizeThemeMode(styleStatus.themeMode);
  },

  setThemeMode(mode, { persist = true } = {}) {
    const normalizedMode = normalizeThemeMode(mode);
    const isDark =
      normalizedMode === "dark"
        ? true
        : normalizedMode === "light"
          ? false
          : Boolean(this.isDarkPrefersColorScheme()?.matches);

    this.applyAppearance(isDark, { themeMode: normalizedMode, persist });
  },

  enableLightMode(options = {}) {
    this.applyAppearance(false, { themeMode: "light", ...options });
  },

  enableDarkMode(options = {}) {
    this.applyAppearance(true, { themeMode: "dark", ...options });
  },

  async setGiscusTheme(theme) {
    if (!document.querySelector("#giscus-container")) {
      return;
    }

    let giscusFrame = document.querySelector("iframe.giscus-frame");
    while (!giscusFrame) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      giscusFrame = document.querySelector("iframe.giscus-frame");
    }

    while (giscusFrame.classList.contains("giscus-frame--loading")) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    theme ??= styleStatus.isDark ? "dark" : "light";
    giscusFrame.contentWindow.postMessage(
      {
        giscus: {
          setConfig: {
            theme,
          },
        },
      },
      "https://giscus.app",
    );
  },

  async setUtterancesTheme(theme) {
    const container = document.querySelector("#utterances-container");
    if (!container) {
      return;
    }

    const themeLight =
      container.dataset.utterancesThemeLight || "github-light";
    const themeDark =
      container.dataset.utterancesThemeDark || "github-dark";
    theme ??= styleStatus.isDark ? themeDark : themeLight;

    const maxAttempts = 10;
    let utterancesFrame = document.querySelector("iframe.utterances-frame");

    for (let attempt = 0; attempt < maxAttempts && !utterancesFrame; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      utterancesFrame = document.querySelector("iframe.utterances-frame");
    }

    if (!utterancesFrame || !utterancesFrame.contentWindow) {
      return;
    }

    utterancesFrame.contentWindow.postMessage(
      { type: "set-theme", theme },
      "https://utteranc.es",
    );
  },

  isDarkPrefersColorScheme() {
    return (
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)")
    );
  },

  initModeStatus() {
    const storedStatus = getStyleStatus();
    const mode = normalizeThemeMode(storedStatus?.themeMode);
    this.setThemeMode(mode, { persist: Boolean(storedStatus) });
  },

  initModeToggleButton(signal) {
    if (!this.modeToggleButton_dom) {
      return;
    }

    const handler = () => {
      const currentMode = this.getThemeMode();
      const nextMode =
        THEME_MODES[(THEME_MODES.indexOf(currentMode) + 1) % THEME_MODES.length];
      this.setThemeMode(nextMode);
    };

    if (signal) {
      this.modeToggleButton_dom.addEventListener("click", handler, { signal });
    } else {
      this.modeToggleButton_dom.addEventListener("click", handler);
    }
  },

  initModeAutoTrigger(appSignal) {
    const isDarkMode = this.isDarkPrefersColorScheme();
    if (!isDarkMode || didInitAuto) {
      return;
    }

    didInitAuto = true;
    const handler = () => {
      if (this.getThemeMode() === "system") {
        this.setThemeMode("system", { persist: Boolean(getStyleStatus()) });
      }
    };

    if (appSignal) {
      isDarkMode.addEventListener("change", handler, { signal: appSignal });
      appSignal.addEventListener(
        "abort",
        () => {
          didInitAuto = false;
        },
        { once: true },
      );
    } else {
      isDarkMode.addEventListener("change", handler);
    }
  },

  init({ signal, appSignal } = {}) {
    this.modeToggleButton_dom = document.getElementById("theme-toggle");
    this.iconDom = this.modeToggleButton_dom?.querySelector("i");

    const mermaidThemeConfig =
      theme.plugins?.mermaid?.theme || theme.mermaid?.style || {};
    this.mermaidLightTheme = mermaidThemeConfig.light || "default";
    this.mermaidDarkTheme = mermaidThemeConfig.dark || "dark";

    this.initModeStatus();
    this.initModeToggleButton(signal);
    this.initModeAutoTrigger(appSignal);

    ensureOriginalData();
  },
};

export default function initModeToggle(options = {}) {
  ModeToggle.init(options);
}
