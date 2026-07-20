/*
 * WorkBuddy Tech Skin - renderer injection script (v2, data-driven)
 * Idempotent DOM integration and cleanup. Runs in the WorkBuddy renderer
 * context via CDP Runtime.evaluate. The palette is NOT hard-coded here:
 * installSkin() reads cfg.palette[shell] and writes --wb-* custom properties,
 * so a single engine renders any theme purely from its theme.json data.
 */
(function () {
  "use strict";

  const NAMESPACE = "workbuddy-tech-skin";
  const LEGACY_NAMESPACE = "workbuddy-dream-skin";
  const MARKER_ID = "__workbuddy_tech_skin_marker__";
  const CSS_ID = "__workbuddy_tech_skin_css__";
  const META_ID = "__workbuddy_tech_skin_meta__";
  const LEGACY_IDS = [
    "__workbuddy_dream_skin_css__",
    "__workbuddy_dream_skin_meta__",
    "__workbuddy_dream_skin_marker__",
  ];
  const DATA_ATTRS = [
    "data-wb-shell", "data-wb-scrim", "data-wb-overlay", "data-wb-body", "data-wb-art-safe",
    "data-dream-shell", "data-dream-art-url", "data-dream-art-safe", "data-dream-art-safe-area",
  ];

  // theme.json palette key -> CSS custom property suffix (after "--wb-").
  const PALETTE_MAP = {
    bg: "bg", panel: "panel", panel2: "panel-2", text: "text", muted: "muted", line: "line",
    accent: "accent", accentHover: "accent-hover", accentSoft: "accent-soft",
    secondary: "secondary", highlight: "highlight", roseDeep: "rose-deep", gold: "gold",
    white: "white", cardShade: "card-shade", onAccent: "on-accent",
    panelText: "panel-text", panelTextMuted: "panel-text-muted", panelTextFaint: "panel-text-faint",
    bgRgb: "bg-rgb", panelRgb: "panel-rgb", panel2Rgb: "panel-2-rgb", textRgb: "text-rgb",
    mutedRgb: "muted-rgb", accentRgb: "accent-rgb", whiteRgb: "white-rgb",
  };

  function detectShell() {
    const html = document.documentElement;
    if (html.classList.contains("vscode-dark")) return "dark";
    if (html.classList.contains("vscode-light")) return "light";
    if (html.classList.contains("vscode-high-contrast")) return "dark";
    if (html.classList.contains("vscode-high-contrast-light")) return "light";
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
    return "light";
  }

  function resolveShell(config) {
    if (config.appearance === "dark") return "dark";
    if (config.appearance === "light") return "light";
    return detectShell();
  }

  function applyVars(html, config, shell) {
    const palette = (config.palette && config.palette[shell]) || {};
    for (const key in PALETTE_MAP) {
      if (Object.prototype.hasOwnProperty.call(palette, key) && palette[key] != null) {
        html.style.setProperty(`--wb-${PALETTE_MAP[key]}`, String(palette[key]));
      }
    }

    const art = config.art || {};
    html.style.setProperty("--wb-wallpaper-opacity", String(art.wallpaperOpacity ?? 0.95));
    html.style.setProperty(
      "--wb-wallpaper-filter",
      art.wallpaperFilter && art.wallpaperFilter !== "none" ? art.wallpaperFilter : "none",
    );
    html.style.setProperty("--wb-art-position", `${((art.focusX ?? 0.5) * 100).toFixed(2)}% ${((art.focusY ?? 0.5) * 100).toFixed(2)}%`);
    html.style.setProperty("--wb-focus-x", `${((art.focusX ?? 0.5) * 100).toFixed(2)}%`);
    html.style.setProperty("--wb-focus-y", `${((art.focusY ?? 0.5) * 100).toFixed(2)}%`);
    if (config.artUrl) html.style.setProperty("--wb-art-url", `url(${config.artUrl})`);
    else html.style.removeProperty("--wb-art-url");

    const surfaces = config.surfaces || {};
    html.style.setProperty("--wb-shadow-rgb", surfaces.shadowTintRgb || "25 118 210");
    html.setAttribute("data-wb-scrim", surfaces.scrim ? "on" : "off");
    html.setAttribute("data-wb-overlay", surfaces.overlay ? "on" : "off");
    html.setAttribute("data-wb-body", surfaces.bodySolid ? "solid" : "transparent");
  }

  function applyShell(html, config) {
    const shell = resolveShell(config);
    html.setAttribute("data-wb-shell", shell);
    applyVars(html, config, shell);
    return shell;
  }

  function detachSchemeListener() {
    const api = window.__workbuddyTechSkin;
    if (api && api._mql && api._handler) {
      try {
        if (api._mql.removeEventListener) api._mql.removeEventListener("change", api._handler);
        else if (api._mql.removeListener) api._mql.removeListener(api._handler);
      } catch (_) { /* noop */ }
    }
    if (api) { api._mql = null; api._handler = null; api._cfg = null; }
  }

  function clearOwnedInlineVars(html) {
    for (let i = html.style.length - 1; i >= 0; i -= 1) {
      const prop = html.style[i];
      if (prop && (prop.indexOf("--wb-") === 0 || prop.indexOf("--dream-") === 0)) {
        html.style.removeProperty(prop);
      }
    }
  }

  function removeSkin() {
    const html = document.documentElement;
    detachSchemeListener();
    html.classList.remove(NAMESPACE);
    html.classList.remove(LEGACY_NAMESPACE);
    DATA_ATTRS.forEach((attr) => html.removeAttribute(attr));
    clearOwnedInlineVars(html);
    [CSS_ID, META_ID, MARKER_ID, ...LEGACY_IDS].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  function installSkin(config) {
    removeSkin();

    const html = document.documentElement;
    const api = window.__workbuddyTechSkin;
    api._cfg = config;

    html.classList.add(NAMESPACE);

    const css = document.createElement("style");
    css.id = CSS_ID;
    css.textContent = config.cssText ?? "";
    document.head.appendChild(css);

    const meta = document.createElement("meta");
    meta.id = META_ID;
    meta.name = NAMESPACE;
    meta.content = JSON.stringify({ version: config.version, name: config.name, id: config.id });
    document.head.appendChild(meta);

    const marker = document.createElement("div");
    marker.id = MARKER_ID;
    marker.style.cssText = "display:none;";
    document.body.appendChild(marker);

    const art = config.art || {};
    const safeArea = art.safeArea ?? config.safeArea ?? "left";
    html.setAttribute("data-wb-art-safe", safeArea);

    const shell = applyShell(html, config);

    if (config.appearance === "auto" && window.matchMedia) {
      const mql = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = () => {
        if (window.__workbuddyTechSkin && window.__workbuddyTechSkin._cfg) {
          applyShell(document.documentElement, window.__workbuddyTechSkin._cfg);
        }
      };
      api._mql = mql;
      api._handler = handler;
      if (mql.addEventListener) mql.addEventListener("change", handler);
      else if (mql.addListener) mql.addListener(handler);
    }

    return {
      installed: true,
      shell,
      artUrl: config.artUrl ?? "",
      safeArea,
      focusX: art.focusX ?? 0.5,
      focusY: art.focusY ?? 0.5,
      scrim: Boolean(config.surfaces && config.surfaces.scrim),
    };
  }

  function isInstalled() {
    return document.documentElement.classList.contains(NAMESPACE);
  }

  window.__workbuddyTechSkin = { installSkin, removeSkin, isInstalled, _cfg: null, _mql: null, _handler: null };

  // If a pending config is present on the window, apply it immediately.
  if (window.__workbuddyTechSkinPendingConfig) {
    try {
      installSkin(window.__workbuddyTechSkinPendingConfig);
    } catch (error) {
      console.error("[workbuddy-tech-skin] pending install failed:", error);
    }
  }
})();
