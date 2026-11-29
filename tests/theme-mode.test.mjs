import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const headTemplate = fs.readFileSync(
  new URL("../layout/components/head.ejs", import.meta.url),
  "utf8",
);
const headScriptMatch = headTemplate.match(
  /<!-- Completely eliminate flash of wrong theme -->\s*<script>([\s\S]*?)<\/script>/,
);
assert.ok(headScriptMatch, "Expected inline theme script in head.ejs");
const headInlineScript = headScriptMatch[1];

const createClassList = () => {
  const values = new Set();
  return {
    add: (...items) => items.forEach((item) => values.add(item)),
    remove: (...items) => items.forEach((item) => values.delete(item)),
    contains: (item) => values.has(item),
  };
};

const createStorage = (initial = {}) => {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
};

test("head inline script resolves system mode even with legacy REDEFINE-THEME-STATUS", () => {
  const root = { classList: createClassList(), style: {} };
  let body = null;
  const observers = [];
  let osDark = true;
  const mediaListeners = [];

  const localStorage = createStorage({
    "REDEFINE-THEME-STATUS": JSON.stringify({ isDark: false, isOpenPageAside: true }),
  });

  const mediaQuery = {
    get matches() {
      return osDark;
    },
    addEventListener(type, listener) {
      if (type === "change") mediaListeners.push(listener);
    },
  };

  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.disconnected = false;
    }
    observe() {
      observers.push(this);
    }
    disconnect() {
      this.disconnected = true;
    }
  }

  const context = vm.createContext({
    localStorage,
    matchMedia: () => mediaQuery,
    MutationObserver: FakeMutationObserver,
    document: {
      documentElement: root,
      get body() {
        return body;
      },
    },
  });

  vm.runInContext(headInlineScript, context);
  assert.equal(root.classList.contains("dark"), true);
  assert.equal(root.style.colorScheme, "dark");

  body = { classList: createClassList() };
  observers.forEach((observer) => {
    if (!observer.disconnected) observer.callback();
  });
  assert.equal(body.classList.contains("dark-mode"), true);

  osDark = false;
  mediaListeners.forEach((listener) => listener({ matches: false }));
  assert.equal(root.classList.contains("light"), true);
  assert.equal(body.classList.contains("light-mode"), true);

  localStorage.setItem(
    "REDEFINE-THEME-STATUS",
    JSON.stringify({ isDark: true, themeMode: "dark" }),
  );
  osDark = false;
  mediaListeners.forEach((listener) => listener({ matches: false }));
  assert.equal(root.classList.contains("light"), true);
  assert.equal(body.classList.contains("light-mode"), true);

  osDark = true;
  mediaListeners.forEach((listener) => listener({ matches: true }));
  assert.equal(root.classList.contains("light"), true);
});

test("ModeToggle cycles system -> light -> dark -> system and guards manual mode from OS changes", async (t) => {
  const originalGlobals = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: Object.getOwnPropertyDescriptor(globalThis, "localStorage"),
    theme: globalThis.theme,
  };

  const localStorage = createStorage();
  const root = { classList: createClassList(), style: {} };
  const body = { classList: createClassList() };
  const iconDom = { className: "fa-regular fa-circle-half-stroke" };
  const button = new EventTarget();
  const buttonAttrs = new Map();
  button.dataset = {
    themeLabelSystem: "Theme mode: System",
    themeLabelLight: "Theme mode: Light",
    themeLabelDark: "Theme mode: Dark",
  };
  button.setAttribute = (key, value) => buttonAttrs.set(key, value);
  button.getAttribute = (key) => buttonAttrs.get(key);
  button.querySelector = (selector) => (selector === "i" ? iconDom : null);

  let osDark = true;
  const mediaListeners = new Set();
  const mediaQuery = {
    get matches() {
      return osDark;
    },
    addEventListener(type, listener, options) {
      if (type !== "change") return;
      mediaListeners.add(listener);
      options?.signal?.addEventListener(
        "abort",
        () => mediaListeners.delete(listener),
        { once: true },
      );
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: localStorage,
  });
  globalThis.theme = { colors: { default_mode: "light" } };
  globalThis.document = {
    documentElement: root,
    body,
    getElementById: (id) => (id === "theme-toggle" ? button : null),
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  globalThis.window = {
    localStorage,
    matchMedia: () => mediaQuery,
  };

  const pageController = new AbortController();
  const appController = new AbortController();

  t.after(() => {
    pageController.abort();
    appController.abort();
    globalThis.window = originalGlobals.window;
    globalThis.document = originalGlobals.document;
    if (originalGlobals.localStorage) {
      Object.defineProperty(globalThis, "localStorage", originalGlobals.localStorage);
    } else {
      delete globalThis.localStorage;
    }
    globalThis.theme = originalGlobals.theme;
  });

  const { default: initModeToggle } = await import(
    `../source/js/tools/lightDarkSwitch.js?test=${Date.now()}`
  );

  initModeToggle({ signal: pageController.signal, appSignal: appController.signal });

  assert.equal(localStorage.getItem("REDEFINE-THEME-STATUS"), null);
  assert.equal(body.classList.contains("dark-mode"), true);
  assert.equal(button.dataset.themeMode, "system");
  assert.equal(iconDom.className, "fa-regular fa-circle-half-stroke");

  osDark = false;
  mediaListeners.forEach((listener) => listener({ matches: false }));
  assert.equal(body.classList.contains("light-mode"), true);
  assert.equal(button.dataset.themeMode, "system");
  assert.equal(iconDom.className, "fa-regular fa-circle-half-stroke");

  // system -> light
  button.dispatchEvent(new Event("click"));
  assert.equal(button.dataset.themeMode, "light");
  assert.equal(iconDom.className, "fa-regular fa-brightness");
  assert.equal(body.classList.contains("light-mode"), true);
  assert.equal(
    JSON.parse(localStorage.getItem("REDEFINE-THEME-STATUS")).themeMode,
    "light",
  );

  // Manual light mode ignores OS dark transition
  osDark = true;
  mediaListeners.forEach((listener) => listener({ matches: true }));
  assert.equal(body.classList.contains("light-mode"), true);
  assert.equal(button.dataset.themeMode, "light");

  // light -> dark
  button.dispatchEvent(new Event("click"));
  assert.equal(button.dataset.themeMode, "dark");
  assert.equal(iconDom.className, "fa-regular fa-moon");
  assert.equal(body.classList.contains("dark-mode"), true);

  // Manual dark mode ignores OS light transition
  osDark = false;
  mediaListeners.forEach((listener) => listener({ matches: false }));
  assert.equal(body.classList.contains("dark-mode"), true);

  // dark -> system (immediately adopts current OS light mode)
  button.dispatchEvent(new Event("click"));
  assert.equal(button.dataset.themeMode, "system");
  assert.equal(iconDom.className, "fa-regular fa-circle-half-stroke");
  assert.equal(body.classList.contains("light-mode"), true);
  assert.equal(buttonAttrs.get("aria-label"), "Theme mode: System");
});
