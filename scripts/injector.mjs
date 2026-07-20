import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const scriptPath = fileURLToPath(import.meta.url);
const here = path.dirname(scriptPath);
const root = path.resolve(here, "..");
const SKIN_VERSION = "2.0.0";
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const CDP_ID_PATTERN = /^[A-Za-z0-9._-]{1,200}$/;
const MAX_ART_BYTES = 16 * 1024 * 1024;

function parseArgs(argv) {
  const options = {
    port: 9222,
    mode: "apply",
    timeoutMs: 30000,
    themeDir: path.join(root, "presets", "tech-robot"),
    customImage: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--port") options.port = Number(argv[++i]);
    else if (arg === "--once") options.mode = "apply";
    else if (arg === "--remove") options.mode = "remove";
    else if (arg === "--timeout-ms") options.timeoutMs = Number(argv[++i]);
    else if (arg === "--theme-dir") options.themeDir = path.resolve(argv[++i]);
    else if (arg === "--image") options.customImage = path.resolve(argv[++i]);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isInteger(options.port) || options.port < 1024 || options.port > 65535) {
    throw new Error(`Invalid port: ${options.port}`);
  }
  return options;
}

function validatedDebuggerUrl(target, port) {
  const url = new URL(target.webSocketDebuggerUrl);
  const pathIsValid = /^\/devtools\/page\/[A-Za-z0-9._-]{1,200}$/.test(url.pathname);
  if (
    url.protocol !== "ws:" || !LOOPBACK_HOSTS.has(url.hostname) || Number(url.port) !== port
    || url.username || url.password || url.search || url.hash || !pathIsValid
  ) {
    throw new Error("Rejected a CDP WebSocket URL outside the allowed loopback page endpoint shape");
  }
  return url.href;
}

function isValidCdpPageTarget(item, port) {
  if (
    item?.type !== "page" || typeof item.url !== "string" || typeof item.title !== "string"
    || typeof item.id !== "string" || !CDP_ID_PATTERN.test(item.id)
    || !item.webSocketDebuggerUrl
  ) return false;
  try {
    const debuggerUrl = new URL(validatedDebuggerUrl(item, port));
    return debuggerUrl.pathname === `/devtools/page/${item.id}`;
  } catch {
    return false;
  }
}

class CdpSession {
  constructor(target, port) {
    this.target = target;
    this.ws = new WebSocket(validatedDebuggerUrl(target, port));
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
  }

  async open() {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        try { this.ws.close(); } catch {}
        reject(new Error("CDP WebSocket open timed out"));
      }, 5000);
      this.ws.addEventListener("open", () => { clearTimeout(timeout); resolve(); }, { once: true });
      this.ws.addEventListener("error", () => { clearTimeout(timeout); reject(new Error("CDP WebSocket open failed")); }, { once: true });
    });
    this.ws.addEventListener("message", (event) => this.onMessage(event));
    this.ws.addEventListener("error", () => this.close());
    this.ws.addEventListener("close", () => {
      this.closed = true;
      for (const waiter of this.pending.values()) {
        clearTimeout(waiter.timeout);
        waiter.reject(new Error("CDP socket closed"));
      }
      this.pending.clear();
    });
    await this.send("Runtime.enable");
    await this.send("Page.enable");
    return this;
  }

  onMessage(event) {
    let message;
    try {
      message = JSON.parse(String(event.data));
    } catch {
      this.close();
      return;
    }
    if (!message || typeof message !== "object") {
      this.close();
      return;
    }
    if (message.id) {
      const waiter = this.pending.get(message.id);
      if (!waiter) return;
      clearTimeout(waiter.timeout);
      this.pending.delete(message.id);
      if (message.error) waiter.reject(new Error(`${message.error.message} (${message.error.code})`));
      else waiter.resolve(message.result);
      return;
    }
    for (const listener of this.listeners.get(message.method) ?? []) {
      try { listener(message.params ?? {}); } catch (error) {
        console.error(`[workbuddy-tech-skin] CDP listener failed: ${error.message}`);
      }
    }
  }

  send(method, params = {}, timeoutMs = 10000) {
    if (this.closed) return Promise.reject(new Error("CDP session is closed"));
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timeout });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timeout);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: false,
    });
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text;
      throw new Error(`Renderer evaluation failed: ${detail}`);
    }
    return result.result?.value;
  }

  close() {
    for (const waiter of this.pending.values()) {
      clearTimeout(waiter.timeout);
      waiter.reject(new Error("CDP session closed"));
    }
    this.pending.clear();
    if (!this.closed) {
      try { this.ws.close(); } catch {}
    }
    this.closed = true;
  }
}

function httpGetJson(url, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (error) {
          reject(new Error(`Invalid JSON: ${error.message}`));
        }
      });
    });
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Request timed out"));
    });
    req.on("error", (error) => {
      reject(error);
    });
  });
}

async function listAppTargets(port) {
  const targets = await httpGetJson(`http://127.0.0.1:${port}/json/list`, 2000);
  if (!Array.isArray(targets)) throw new Error("CDP target list was not an array");
  return targets.filter((item) => isValidCdpPageTarget(item, port));
}

async function probeSession(session) {
  return session.evaluate(`(() => {
    const html = document.documentElement;
    const title = document.title || "";
    const url = location.href || "";
    const markers = {
      monaco: Boolean(document.querySelector('.monaco-workbench') || document.querySelector('.monaco-editor')),
      workbench: Boolean(document.querySelector('#workbench') || document.querySelector('.workbench-container')),
      workbuddy: /workbuddy|genie|codebuddy/i.test(title + url),
    };
    return { title, href: url, markers, workbuddy: markers.workbench || markers.monaco || markers.workbuddy };
  })()`);
}

async function connectWorkBuddyTargets(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const targets = await listAppTargets(port);
      const connected = [];
      for (const target of targets) {
        let session;
        try {
          session = await new CdpSession(target, port).open();
          const probe = await probeSession(session);
          if (probe?.workbuddy) connected.push({ target, session, probe });
          else session.close();
        } catch (error) {
          session?.close();
          lastError = error;
        }
      }
      if (connected.length) return connected;
      lastError = new Error("No page matched the expected WorkBuddy shell markers");
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`No verified WorkBuddy renderer on 127.0.0.1:${port}: ${lastError?.message ?? "timed out"}`);
}

async function loadTheme(themeDir, customImage) {
  const assetsRoot = await fs.realpath(themeDir);
  const configPath = path.join(assetsRoot, "theme.json");
  const config = JSON.parse(await fs.readFile(configPath, "utf8"));
  if (!config.palette || !config.palette.light || !config.palette.dark) {
    throw new Error(`Theme "${config.id ?? themeDir}" is missing a v2 palette (light + dark). This engine requires schemaVersion 2; see docs/theming.md.`);
  }
  const imageName = customImage ? path.basename(customImage) : (config.image || "background.png");
  const imagePath = customImage ? path.resolve(customImage) : path.join(assetsRoot, imageName);
  assertContainedPath(assetsRoot, imagePath, "Theme image");
  const imageStat = await fs.stat(imagePath);
  if (imageStat.size > MAX_ART_BYTES) throw new Error(`Theme image exceeds ${MAX_ART_BYTES} bytes`);
  const imageBuffer = await fs.readFile(imagePath);
  const mime = imagePath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  const artUrl = `data:${mime};base64,${imageBuffer.toString("base64")}`;
  const cssPath = path.join(root, "assets", "workbuddy-tech-skin.css");
  const cssText = await fs.readFile(cssPath, "utf8");
  const jsPath = path.join(root, "assets", "renderer-inject.js");
  const jsText = await fs.readFile(jsPath, "utf8");
  return { config, cssText, jsText, artUrl };
}

function assertContainedPath(rootPath, candidatePath, label) {
  const relative = path.relative(rootPath, candidatePath);
  if (
    relative === ""
    || (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`))
  ) return;
  throw new Error(`${label} must stay inside its theme directory`);
}

async function applyToSession(session, payload) {
  const { cssText, jsText, config, artUrl } = payload;
  const injectConfig = {
    version: SKIN_VERSION,
    name: config.name,
    id: config.id,
    cssText,
    artUrl,
    appearance: config.appearance || "auto",
    art: config.art || {},
    surfaces: config.surfaces || {},
    palette: config.palette || {},
  };
  const escaped = JSON.stringify(jsText).replace(/[\u2028\u2029]/g, "");
  const configLiteral = JSON.stringify(injectConfig).replace(/[\u2028\u2029]/g, "");
  const expression = `
    (() => {
      ${jsText}
      const cfg = ${configLiteral};
      if (typeof window.__workbuddyTechSkin === "undefined") {
        window.__workbuddyTechSkinPendingConfig = cfg;
        const s = document.createElement("script");
        s.textContent = ${escaped};
        document.head.appendChild(s);
      }
      return window.__workbuddyTechSkin.installSkin(cfg);
    })()
  `;
  return session.evaluate(expression);
}

async function removeFromSession(session) {
  return session.evaluate(`
    (() => {
      if (typeof window.__workbuddyTechSkin !== "undefined") {
        window.__workbuddyTechSkin.removeSkin();
        return { removed: true };
      }
      return { removed: false };
    })()
  `);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const { WebSocket } = await import("ws");
  global.WebSocket = WebSocket;

  if (options.mode === "remove") {
    const sessions = await connectWorkBuddyTargets(options.port, options.timeoutMs);
    for (const { session } of sessions) {
      const result = await removeFromSession(session);
      console.log(`[workbuddy-tech-skin] removed from ${session.target.title}:`, result);
      session.close();
    }
    return;
  }

  const payload = await loadTheme(options.themeDir, options.customImage);
  const sessions = await connectWorkBuddyTargets(options.port, options.timeoutMs);
  for (const { session, probe } of sessions) {
    const result = await applyToSession(session, payload);
    console.log(`[workbuddy-tech-skin] applied to ${probe.title}:`, result);
    session.close();
  }
}

main().catch((error) => {
  console.error(`[workbuddy-tech-skin] ${error.message}`);
  process.exit(1);
});
