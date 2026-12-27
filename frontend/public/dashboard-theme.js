// The page looks like the dashboard around it: light or dark, and a theme's own colors, corners and fonts. The dashboard
// says what it shows when the page asks and whenever that changes. In the classic dashboard, which says only light or
// dark, and outside it, the page keeps the standard look of /.swell/ui/v1/dashboard.css.
(() => {
  // The Swell UI elements these pages use, fetched while the page's own code loads
  const ELEMENTS = ["button", "input", "select", "select-option", "radio", "radio-option", "checkbox", "popover", "textarea", "switch", "chip"];
  const FONTS = "https://fonts.googleapis.com/";
  const root = document.documentElement;
  let config;
  let fonts;

  // The kit's elements are drawn like the dashboard's own controls, set before any element's code arrives
  const kit = Promise.all([import("/.swell/ui/v1/index.js"), import("/.swell/ui/v1/dashboard.js")]);
  const configure = () => kit.then(([ui, look]) => ui.configure({ ...look.default, ...config, theme: root.dataset.theme }));

  function show({ scheme, dashboard = "", ui = {}, time_zone: zone }) {
    root.dataset.theme = scheme === "dark" ? "dark" : "light";
    root.dataset.dashboard = dashboard;
    root.style.cssText = `color-scheme: ${root.dataset.theme}`;
    for (const [name, value] of Object.entries(ui.tokens ?? {})) root.style.setProperty(`--swell-dashboard-${name}`, value);

    const address = typeof ui.fonts === "string" && ui.fonts.startsWith(FONTS) ? ui.fonts : "";
    if (address !== (fonts?.dataset.from ?? "")) {
      fonts?.remove();
      fonts = undefined;
      if (address) {
        fonts = document.createElement("link");
        fonts.rel = "stylesheet";
        fonts.href = fonts.dataset.from = address;
        document.head.append(fonts);
      }
    }

    config = ui.config;
    configure().catch(() => {});

    // The store's time zone, for the dates (components/admin/when.tsx)
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
      root.dataset.timeZone = zone || "";
    } catch {
      // A zone this browser doesn't know: the dates stay in UTC
    }
    window.dispatchEvent(new Event("dashboard-theme"));
  }

  configure()
    .then(() => window.SwellUI.load(ELEMENTS.map((name) => `swell-${name}`)))
    .catch(() => {});
  if (window.parent === window) return;
  window.addEventListener("message", ({ source, data }) => {
    if (source === window.parent && data?.type === "swell:theme") show(data);
  });
  window.parent.postMessage({ type: "swell:theme:get" }, "*");
})();
