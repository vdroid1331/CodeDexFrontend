// Runs inside the locked frame that has the page of a user: draws it, and tests it.
// It goes there as text, so it can't import anything. `config` is what document.ts puts in front of it.
// What tests can use is at the end, in `helpers`. README.md of the problem service describes it for authors.
(() => {
  const { token, isTest, library, setup, code, modules: parts, entries, test } = config;
  const tell = (message) => parent.postMessage({ token, ...message }, "*");
  const real = { setTimeout: setTimeout.bind(window), Date, now: performance.now.bind(performance) };
  let failure; // what went wrong outside the test, such as in a click handler
  let isOver = false;

  // --- What a user sees of errors and console.log ---

  /** A value as users would write it. */
  function show(value, depth = 0) {
    if (typeof value === "string") return depth === 0 ? value : JSON.stringify(value);
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    if (value instanceof Element) return describe(value);
    if (typeof value === "function") return `function ${value.name}`;
    if (typeof value !== "object" || value === null) return String(value);
    if (depth > 3) return "…";
    if (Array.isArray(value) || value instanceof NodeList) return `[${Array.from(value, (item) => show(item, depth + 1)).join(", ")}]`;
    return `{ ${Object.entries(value).map(([key, item]) => `${key}: ${show(item, depth + 1)}`).join(", ")} }`;
  }

  /** An element as its opening tag, and a bit of its text. */
  function describe(element) {
    const tag = element.cloneNode(false).outerHTML.replace(/<\/[^>]+>$/, "");
    const text = (element.textContent ?? "").trim().replace(/\s+/g, " ");
    return `${tag.length > 120 ? `<${element.localName} …>` : tag}${text.length > 30 ? `${text.slice(0, 30)}…` : text}`;
  }

  let lines = 0;
  for (const level of ["log", "info", "warn", "error"]) {
    console[level] = (...values) => {
      if (++lines <= 100) tell({ type: "log", level, text: values.map((value) => show(value)).join(" ").slice(0, 2000) });
    };
  }

  const fail = (message) => {
    failure ??= message;
    if (!isTest) tell({ type: "error", text: message });
  };
  /** The line in the file of the user, if an error comes from there. */
  const FILE = "your-code.js";
  const names = parts ? parts.map(({ path }) => path) : [FILE];
  const nameIn = (text) => names.find((name) => text?.endsWith(name));
  /** " (line 3 of your JavaScript)", or of a file if there are many */
  const toPlace = (name, line) => (name && line ? ` (line ${line} of ${parts ? name : "your JavaScript"})` : "");
  function placeOf(error) {
    for (const [, file, line] of (error?.stack ?? "").matchAll(/([\w./-]+):(\d+):\d+/g)) if (nameIn(file)) return toPlace(nameIn(file), line);
    return "";
  }
  addEventListener("error", ({ message, filename, lineno, error }) => fail(`${error ? show(error) : message}${placeOf(error) || toPlace(nameIn(filename), lineno)}`));
  addEventListener("unhandledrejection", ({ reason }) => fail(`A promise failed: ${show(reason)}${placeOf(reason)}`));

  // --- What isn't there in a locked frame, or would leave it ---

  function inMemory() {
    const items = new Map();
    return {
      get length() {
        return items.size;
      },
      key: (i) => [...items.keys()][i] ?? null,
      getItem: (key) => items.get(String(key)) ?? null,
      setItem: (key, value) => void items.set(String(key), String(value)),
      removeItem: (key) => void items.delete(String(key)),
      clear: () => items.clear(),
    };
  }
  for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { value: inMemory(), configurable: true });

  let sent = 0;
  // Last of all, after what the page does with them
  addEventListener("submit", (event) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    sent++;
    if (!isTest) tell({ type: "log", level: "info", text: "The form was sent, and the browser would load a new page now." });
  });
  addEventListener("click", (event) => {
    const link = event.target instanceof Element && event.target.closest("a[href]");
    if (link && !event.defaultPrevented && !link.getAttribute("href").startsWith("#")) event.preventDefault();
  });

  // --- A server of its own, for the setup of a problem: serve(({ url, method, body }) => ({ status, body, delay })) ---

  const requests = [];
  function serve(answer) {
    window.fetch = (input, options = {}) =>
      new Promise((resolve, reject) => {
        const request = { url: String(input?.url ?? input), method: (options.method ?? "GET").toUpperCase(), headers: Object.fromEntries(new Headers(options.headers)), body: options.body, isAborted: false };
        try {
          if (typeof request.body === "string") request.body = JSON.parse(request.body);
        } catch {
          // It stays text
        }
        requests.push(request);
        const abort = () => {
          request.isAborted = true;
          reject(options.signal.reason ?? new DOMException("The request was aborted", "AbortError"));
        };
        if (options.signal?.aborted) return abort();
        options.signal?.addEventListener("abort", abort);
        const { status = 200, body = null, delay = 0, isDown } = answer(request, requests.length) ?? { status: 404 };
        setTimeout(() => {
          options.signal?.removeEventListener("abort", abort);
          if (isDown) reject(new TypeError("Failed to fetch"));
          else resolve(new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
        }, delay);
      });
  }

  // --- A clock that only moves when a test says so ---

  let timers; // missing while the real clock is used
  let time = 0;
  /** For the setup of a problem. Someone who only looks at the page gets the real clock. */
  function stopClock(start = "2027-01-01T09:00:00Z") {
    if (!isTest) return;
    timers = new Map();
    const startsAt = real.Date.parse(start);
    let nextId = 1;
    const add = (run, delay, every) => {
      timers.set(nextId, { run, at: time + Math.max(Number(delay) || 0, every ? 1 : 0), every: every && Math.max(Number(delay) || 0, 1), id: nextId });
      return nextId++;
    };
    window.setTimeout = (run, delay, ...args) => add(() => run(...args), delay);
    window.setInterval = (run, delay, ...args) => add(() => run(...args), delay, true);
    window.requestAnimationFrame = (run) => add(() => run(time), 16);
    window.clearTimeout = window.clearInterval = window.cancelAnimationFrame = (id) => void timers.delete(id);
    performance.now = () => time;
    window.Date = class extends real.Date {
      constructor(...args) {
        if (args.length > 0) super(...args);
        else super(startsAt + time);
      }
      static now() {
        return startsAt + time;
      }
    };
  }

  /** Lets promises and what React still has to draw happen. React only knows the real clock. */
  async function settle() {
    for (let i = 0; i < 3; i++) await new Promise((resolve) => real.setTimeout(resolve));
    followFocus();
  }

  const LONG_MS = 20_000;
  /** Moves on by some milliseconds, and runs every timer on the way at its time. In a long time, the page is only drawn now and then. */
  async function wait(ms) {
    if (!timers) {
      await new Promise((resolve) => real.setTimeout(resolve, ms));
      return settle();
    }
    const end = time + ms;
    const pause = ms > LONG_MS ? ms / 60 : 0;
    let settledAt = -Infinity;
    for (;;) {
      if (time - settledAt >= pause) {
        await settle();
        settledAt = time;
      } else await null; // promises that are done go on
      const [next] = [...timers.values()].filter(({ at }) => at <= end).sort((a, b) => a.at - b.at || a.id - b.id);
      if (!next) break;
      time = Math.max(time, next.at);
      if (next.every) next.at = time + next.every;
      else timers.delete(next.id);
      next.run();
    }
    time = end;
    await settle();
  }

  /** As if nobody looked at the tab: time passes, but no timer runs. */
  async function sleepTab(ms) {
    time += ms;
    for (const timer of timers.values()) timer.at = Math.max(timer.at, time);
    await settle();
  }

  // --- The focus. Browsers only send its events to the frame that has the real one, so they are made here ---

  let focused = null;
  let valueBefore;
  const ofFocus = ["focus", "blur", "focusin", "focusout"];
  const isText = (element) => element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "reset", "range", "file", "color"].includes(element.type));
  function followFocus() {
    if (!isTest) return;
    const now = document.activeElement === document.body ? null : document.activeElement;
    const before = focused;
    if (now === before) return;
    focused = now;
    if (before?.isConnected) {
      if (isText(before) && before.value !== valueBefore) before.dispatchEvent(new Event("change", { bubbles: true }));
      before.dispatchEvent(new FocusEvent("blur", { relatedTarget: now }));
      before.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: now }));
    }
    if (now && now === document.activeElement) {
      valueBefore = now.value;
      now.dispatchEvent(new FocusEvent("focus", { relatedTarget: before }));
      now.dispatchEvent(new FocusEvent("focusin", { bubbles: true, relatedTarget: before }));
    }
  }
  if (isTest) {
    for (const type of ofFocus) addEventListener(type, (event) => event.isTrusted && event.stopImmediatePropagation(), true);
    for (const [owner, name] of [[HTMLElement, "focus"], [HTMLElement, "blur"], [SVGElement, "focus"], [HTMLDialogElement, "showModal"], [HTMLDialogElement, "close"]]) {
      const original = owner.prototype[name];
      owner.prototype[name] = function (...args) {
        const result = original.apply(this, args);
        followFocus();
        return result;
      };
    }
  }

  // --- Finding things as a screen reader does ---

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  /** Whether it is drawn at all. Being behind something else still counts. */
  const isShown = (element) => element.isConnected && element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible";
  const isRead = (element) => element.isConnected && !element.closest("[aria-hidden=true], [inert]") && getComputedStyle(element).visibility === "visible" && (element.getClientRects().length > 0 || getComputedStyle(element).display === "contents");

  const INPUT_ROLES = { checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox", button: "button", submit: "button", reset: "button", image: "button" };
  const ROLES = {
    article: "article", aside: "complementary", button: "button", dialog: "dialog", fieldset: "group", figure: "figure", form: "form", hr: "separator", main: "main", meter: "meter", nav: "navigation",
    ol: "list", ul: "list", menu: "list", li: "listitem", option: "option", output: "status", progress: "progressbar", search: "search", table: "table", tbody: "rowgroup", thead: "rowgroup", tfoot: "rowgroup", td: "cell", tr: "row",
    textarea: "textbox", h1: "heading", h2: "heading", h3: "heading", h4: "heading", h5: "heading", h6: "heading", details: "group",
  };
  function roleOf(element) {
    const given = element.getAttribute("role")?.trim().split(/\s+/)[0];
    if (given) return given;
    const tag = element.localName;
    if (tag === "a" || tag === "area") return element.hasAttribute("href") ? "link" : undefined;
    if (tag === "img") return element.getAttribute("alt") === "" ? undefined : "img";
    if (tag === "input") return INPUT_ROLES[element.type] ?? (["hidden", "password", "file", "color", "date", "time", "month", "week", "datetime-local"].includes(element.type) ? undefined : element.hasAttribute("list") ? "combobox" : "textbox");
    if (tag === "select") return element.multiple || element.size > 1 ? "listbox" : "combobox";
    if (tag === "section") return element.hasAttribute("aria-label") || element.hasAttribute("aria-labelledby") ? "region" : undefined;
    if (tag === "th") return element.scope === "row" || element.scope === "rowgroup" ? "rowheader" : "columnheader";
    if ((tag === "header" || tag === "footer") && !element.closest("article, aside, main, nav, section")) return tag === "header" ? "banner" : "contentinfo";
    return ROLES[tag];
  }

  const clean = (text) => text.replace(/\s+/g, " ").trim();
  /** The text of an element without what screen readers leave out, and without `field`, which may be in its own label. */
  function textOf(node, field) {
    if (node.nodeType === Node.TEXT_NODE) return node.data;
    if (!(node instanceof Element) || node === field || node.getAttribute("aria-hidden") === "true" || getComputedStyle(node).display === "none") return "";
    if (node.hasAttribute("aria-label")) return node.getAttribute("aria-label");
    if (node.localName === "img") return node.alt;
    const text = [...node.childNodes].map((child) => textOf(child, field)).join("");
    return getComputedStyle(node).display === "inline" ? text : ` ${text} `;
  }
  const NAMED_BY_CONTENT = ["button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem"];
  function nameOf(element) {
    const ids = element.getAttribute("aria-labelledby")?.trim();
    if (ids) {
      const name = clean(ids.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" "));
      if (name) return name;
    }
    const label = element.getAttribute("aria-label")?.trim();
    if (label) return label;
    if (element.labels?.length > 0) return clean([...element.labels].map((label) => textOf(label, element)).join(" "));
    if (element.localName === "img") return element.alt;
    if (element.localName === "input" && ["button", "submit", "reset"].includes(element.type)) return element.value || { submit: "Submit", reset: "Reset" }[element.type] || "";
    const caption = { fieldset: "legend", table: "caption", figure: "figcaption" }[element.localName];
    const inside = caption && element.querySelector(`:scope > ${caption}`);
    if (inside) return clean(textOf(inside));
    if (NAMED_BY_CONTENT.includes(roleOf(element))) {
      const text = clean([...element.childNodes].map((child) => textOf(child)).join(""));
      if (text) return text;
    }
    return element.title ?? "";
  }
  /** Whether a switch, a checkbox or a radio button is on. */
  const stateOf = (element) => (element.hasAttribute("aria-checked") ? element.getAttribute("aria-checked") === "true" : Boolean(element.checked));
  const descriptionOf = (element) => clean((element.getAttribute("aria-describedby") ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" "));

  const fits = (text, wanted) => wanted === undefined || (wanted instanceof RegExp ? wanted.test(text) : text.toLowerCase() === wanted.toLowerCase());
  const all = (role, name) => $$("*").filter((element) => roleOf(element) === role && isRead(element) && fits(nameOf(element), name));
  function one(found, what, near) {
    if (found.length === 1) return found[0];
    if (found.length > 1) throw new Error(`There are ${found.length} of ${what}, not one`);
    throw new Error(`There is no ${what}${near?.length ? `. There is ${near.slice(0, 5).join(", ")}` : ""}`);
  }
  const quoted = (name) => (name instanceof RegExp ? String(name) : `"${name}"`);
  const find = (role, name) => one(all(role, name), `${role}${name === undefined ? "" : ` with the name ${quoted(name)}`}`, all(role).map((element) => `a ${role} ${nameOf(element) ? `"${nameOf(element)}"` : "without a name"}`));
  /** The field with this label. */
  const field = (label) => one($$("input, select, textarea, [contenteditable], [role=combobox], [role=slider], [role=spinbutton], [role=textbox]").filter((element) => isRead(element) && fits(nameOf(element), label)), `field with the label ${quoted(label)}`);
  /** Whether the page shows this text somewhere. */
  const sees = (text) => {
    const seen = clean(document.body.innerText ?? "");
    return text instanceof RegExp ? text.test(seen) : seen.toLowerCase().includes(text.toLowerCase());
  };

  // --- Doing what users do ---

  const canFocus = (element) => element.matches("a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable=false]), audio[controls], video[controls], iframe") && !element.matches(":disabled") && !element.closest("[inert]") && isShown(element);
  /** Everything that Tab stops at, in its order. */
  function tabStops() {
    const modal = $$("dialog").filter((dialog) => dialog.matches(":modal")).at(-1);
    const stops = $$("*", modal ?? document).filter((element) => {
      if (!canFocus(element) || element.tabIndex < 0) return false;
      if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name) return true;
      const group = $$("input[type=radio]").filter((radio) => radio.name === element.name && radio.form === element.form);
      return element.checked || (!group.some((radio) => radio.checked) && group[0] === element);
    });
    return [...stops.filter((element) => element.tabIndex > 0).sort((a, b) => a.tabIndex - b.tabIndex), ...stops.filter((element) => element.tabIndex === 0)];
  }

  function need(element) {
    if (!(element instanceof Element)) throw new Error("The element that the test wants to use isn't there");
    if (!isShown(element)) throw new Error(`${describe(element)} can't be seen, so nobody can use it`);
    return element;
  }
  const pointer = (type, element, options) => element.dispatchEvent(new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, composed: true, view: window, ...options }));
  const middleOf = (element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { clientX: left + width / 2, clientY: top + height / 2 };
  };

  async function click(element, { at, ...options } = {}) {
    need(element).scrollIntoView({ block: "nearest" });
    const place = { ...(at ? { clientX: at[0], clientY: at[1] } : middleOf(element)), ...options };
    pointer("pointerdown", element, place);
    if (pointer("mousedown", element, { ...place, detail: 1 })) {
      let target = element;
      while (target && !canFocus(target)) target = target.parentElement;
      if (target) target.focus();
      else document.activeElement?.blur();
    }
    pointer("pointerup", element, place);
    pointer("mouseup", element, { ...place, detail: 1 });
    // Browsers don't click on what is disabled. An event that is sent does what a real one does
    if (!element.closest(":disabled")) pointer("click", element, { ...place, detail: 1 });
    await settle();
  }

  let hovered = null;
  /** Without an element, the mouse goes away. */
  async function hover(element) {
    const before = hovered;
    hovered = element ?? null;
    if (before?.isConnected) {
      pointer("pointerout", before, { relatedTarget: element });
      pointer("mouseout", before, { relatedTarget: element });
      for (let left = before; left && !left.contains(element ?? null); left = left.parentElement) left.dispatchEvent(new MouseEvent("mouseleave", { relatedTarget: element }));
    }
    if (element) {
      need(element);
      pointer("pointerover", element, { ...middleOf(element), relatedTarget: before });
      pointer("mouseover", element, { ...middleOf(element), relatedTarget: before });
      const entered = [];
      for (let parent = element; parent && !parent.contains(before); parent = parent.parentElement) entered.unshift(parent);
      for (const parent of entered) parent.dispatchEvent(new MouseEvent("mouseenter", { relatedTarget: before }));
    }
    await settle();
  }

  /** Changes a field in a way that React notices, too. */
  function setValue(element, value, inputType) {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value").set.call(element, value);
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType }));
  }

  const CODES = { " ": "Space" };
  /** Presses a key where the focus is: press("Tab"), press("a"), press("k", { ctrlKey: true }). */
  async function press(key, options = {}) {
    followFocus();
    const target = document.activeElement ?? document.body;
    const event = { key, code: CODES[key] ?? (/^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key), bubbles: true, cancelable: true, composed: true, ...options };
    const isAllowed = target.dispatchEvent(new KeyboardEvent("keydown", event));
    if (isAllowed && !options.ctrlKey && !options.metaKey && !options.altKey) doKey(key, target, options);
    // It is let go where the focus is now
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keyup", event));
    await settle();
  }

  /** What browsers do with a key on their own. */
  function doKey(key, target, { shiftKey }) {
    if (key === "Tab") {
      const stops = tabStops();
      const index = stops.indexOf(target);
      if (stops.length === 0) return;
      // From something that isn't a stop, on to the next one behind it
      const after = index >= 0 ? index + 1 : stops.findIndex((stop) => target !== document.body && target.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING);
      const next = shiftKey ? (index > 0 ? index - 1 : stops.length - 1) : after >= 0 && after < stops.length ? after : 0;
      return stops[next].focus();
    }
    const clickable = target.matches("button, summary, input[type=button], input[type=submit], input[type=reset]");
    if (key === "Enter") {
      if (clickable || target.matches("a[href]")) return target.click();
      if (target instanceof HTMLInputElement && target.form) {
        const button = [...target.form.elements].find((element) => element.type === "submit");
        if (button) button.click();
        else target.form.requestSubmit();
        return;
      }
    }
    if (key === " " && (clickable || target.matches("input[type=checkbox], input[type=radio]"))) return target.click();
    if (key === "Escape") {
      const modal = $$("dialog").filter((dialog) => dialog.matches(":modal")).at(-1);
      if (modal?.dispatchEvent(new Event("cancel", { cancelable: true }))) modal.close();
      return;
    }
    if (target instanceof HTMLInputElement && target.type === "radio" && /^Arrow/.test(key)) {
      const group = $$("input[type=radio]").filter((radio) => radio.name === target.name && radio.form === target.form && canFocus(radio));
      const next = group[(group.indexOf(target) + (/Right|Down/.test(key) ? 1 : -1) + group.length) % group.length];
      next.focus();
      return next.click();
    }
    if (isText(target) && !target.readOnly) {
      if (key.length === 1 && (target.maxLength < 0 || target.value.length < target.maxLength)) setValue(target, target.value + key, "insertText");
      if (key === "Backspace" && target.value) setValue(target, target.value.slice(0, -1), "deleteContentBackward");
      if (key === "Enter" && target instanceof HTMLTextAreaElement) setValue(target, `${target.value}\n`, "insertLineBreak");
    }
  }

  /** Clicks into a field and types, one key after the other. */
  async function type(element, text) {
    await click(element);
    for (const key of text) await press(key);
  }
  /** Sets a field to something else at once: a text, a number, or the value of an option. */
  async function fill(element, value) {
    need(element).focus();
    setValue(element, String(value), "insertReplacementText");
    valueBefore = element.value;
    element.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
  }

  // --- Saying what is wrong ---

  function ok(value, message) {
    if (!value) throw new Error(message ?? "Something isn't as it should be");
  }
  function isSame(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && isSame(a[key], b[key]));
  }
  function equal(actual, expected, what) {
    if (!isSame(actual, expected)) throw new Error(`${what ? `${what}: ` : ""}expected ${show(expected, 1)}, but got ${show(actual, 1)}`);
  }
  /** For sizes and places in pixels. */
  function near(actual, expected, what, tolerance = 1) {
    if (!(Math.abs(actual - expected) <= tolerance)) throw new Error(`${what ? `${what}: ` : ""}expected about ${expected}, but got ${Math.round(actual * 10) / 10}`);
  }
  /** Waits until something is so, with the clock of the test. */
  async function until(check, message, ms = 1000) {
    for (let waited = 0; ; waited += 20) {
      if (await check()) return;
      if (waited >= ms) throw new Error(message ?? "It took too long");
      await wait(20);
    }
  }

  const box = (element) => need(element).getBoundingClientRect();
  const style = (element, property, pseudo) => getComputedStyle(element, pseudo).getPropertyValue(property).trim();

  // --- React ---

  const modules = {};
  let root;
  /** Draws a component of the user with other props, instead of the whole app. */
  async function render(name, props) {
    const component = typeof name === "string" ? modules[name] : name;
    if (!component) throw new Error(`Your code has to export ${name}`);
    window.ReactDOM.flushSync(() => root.render(window.React.createElement(component, props)));
    await settle();
  }

  // --- Many files ---

  const loaded = new Map();
  const UNREADABLE = new Error("A file can't be read"); // the browser has said why already
  /** What a file exports. It runs once, when somebody needs it for the first time. */
  function bring(path) {
    if (path === "react") return window.React;
    if (path === "react-dom" || path === "react-dom/client") return window.ReactDOM;
    if (loaded.has(path)) return loaded.get(path).exports;
    const part = parts.find((part) => part.path === path);
    const module = { exports: {} };
    loaded.set(path, module);
    // Each is a script of its own, so that errors know the file and the line
    window.define = (run) => {
      window.run = () => run(module.exports, bring, module);
    };
    runScript(`define(function (exports, require, module) {${part.code}\n});`, path);
    const { run } = window;
    delete window.define;
    delete window.run;
    if (!run) throw UNREADABLE;
    run();
    return module.exports;
  }
  function startFiles() {
    loaded.clear();
    try {
      entries.forEach(bring);
    } catch (error) {
      if (error !== UNREADABLE) fail(`${show(error)}${placeOf(error)}`);
    }
  }
  /** What a file of the user exports, for tests of a part without the page. */
  function load(path) {
    if (!parts?.some((part) => part.path === path)) throw new Error(`There has to be a file ${path}, and something that index.html loads has to import it`);
    return bring(path);
  }

  const helpers = {
    $, $$, all, find, field, sees, roleOf, nameOf, descriptionOf, stateOf, isShown, tabStops,
    click, hover, press, type, fill, wait, until,
    ok, equal, near, box, style, render, load, requests, modules,
    sleepTab, timersLeft: () => timers.size, openAgain,
    /** How often a form was really sent, which would have loaded a new page */
    timesSent: () => sent,
  };

  // --- Start ---

  let html;
  function runScript(text, file) {
    const script = document.createElement("script");
    // Errors and the tools of the browser then know it by this name
    script.textContent = file ? `${text}\n//# sourceURL=${file}` : text;
    document.body.append(script);
    script.remove();
  }

  /** Loads the page once more, as it was sent. What it saved is still there. */
  async function openAgain({ hasStorage = true } = {}) {
    if (!hasStorage) {
      for (const name of ["localStorage", "sessionStorage"]) {
        Object.defineProperty(window, name, {
          get() {
            throw new DOMException("The storage is blocked", "SecurityError");
          },
        });
      }
    }
    document.body.innerHTML = html;
    // In a function of its own, or the names of the first time would still be taken
    if (parts) startFiles();
    else runScript(`{${code}\n}`, FILE);
    await settle();
  }

  /** On a busy computer, a frame starts before the browser lays it out. Its size comes first, and then nothing in it has a place yet. */
  async function waitForLayout() {
    const end = real.now() + 3000;
    while ((innerWidth === 0 || document.documentElement.getClientRects().length === 0) && real.now() < end) await new Promise((resolve) => real.setTimeout(resolve, 5));
  }

  async function start() {
    await waitForLayout();
    html = document.body.innerHTML;
    Object.assign(window, { serve, stopClock });
    // In a block, so that the names in it stay free for the user
    if (setup) runScript(`{${setup}\n}`);
    delete window.serve;
    delete window.stopClock;
    if (library === "react") {
      const mount = document.createElement("div");
      mount.id = "root";
      document.body.append(mount);
      window.exports = modules;
      window.require = (name) => {
        if (name === "react") return window.React;
        if (name === "react-dom") return window.ReactDOM;
        throw new Error(`There is no "${name}" here, only "react" and "react-dom"`);
      };
    }
    if (parts) startFiles();
    else if (code) runScript(code, FILE);
    if (library === "react" && !failure) {
      if (!modules.default) fail("Your code has to export a component with `export default`");
      else {
        root = window.ReactDOM.createRoot(document.getElementById("root"));
        window.ReactDOM.flushSync(() => root.render(window.React.createElement(modules.default)));
      }
    }
    if (isTest) followFocus();
    await settle();
    if (!isTest) return tell({ type: "ready" });
    let message;
    try {
      if (!failure) {
        // A script instead of `new Function`, which the rules of the frame don't allow
        window.exports = {};
        runScript(`window.runTest = async ({ ${Object.keys(helpers).join(", ")} }) => {\n${test}\n};`);
        await window.runTest?.(helpers);
      }
    } catch (error) {
      message = error?.message ?? show(error);
      if (error instanceof TypeError || error instanceof ReferenceError) message = `The test stopped: ${message}`;
    }
    if (isOver) return;
    isOver = true;
    // What the page itself did wrong is more of a help than what followed from it
    tell({ type: "result", message: failure ? `Your page has an error: ${failure}` : message });
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start);
  else start();
})();
