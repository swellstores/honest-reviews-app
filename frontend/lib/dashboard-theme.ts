// The Swell dashboard's look, so the app's pages match the dashboard around them. The dashboard tells an app page
// only its theme (light or dark), not its sizes and colors, so these are copied from the dashboard's own tokens
// (swell-admin client/src/v2/styles/_theme-mixins.scss) and from the Swell UI configuration it gives app components
// (client/src/v2/content/ui-kit.js). If the dashboard starts sending its configuration to app pages, use that instead.

export type Scheme = "light" | "dark";

const LIGHT = {
  canvas: "#f5f6f8",
  surface: "#ffffff",
  field: "#ffffff",
  raised: "#f2f4f7",
  "menu-bg": "#ffffff",
  hover: "#f5f6f8",
  line: "#e4e7ec",
  "line-strong": "#d3d8e1",
  text: "#0e1117",
  "text-2": "#444b59",
  muted: "#6a7282",
  accent: "#424fff",
  "accent-strong": "#2f39e0",
  "accent-ink": "#ffffff",
  "accent-soft": "rgba(66, 79, 255, 0.1)",
  ok: "#12945e",
  "ok-soft": "rgba(18, 148, 94, 0.1)",
  warn: "#b9700a",
  "warn-soft": "rgba(214, 140, 20, 0.12)",
  danger: "#d7373d",
  "danger-soft": "rgba(215, 55, 61, 0.1)",
  star: "#d98a0b",
  pop: "rgba(16, 24, 40, 0.25)",
};

const DARK: typeof LIGHT = {
  canvas: "#0a0b0e",
  surface: "#131417",
  field: "#0a0b0e",
  raised: "#1c1e21",
  "menu-bg": "#0a0b0e",
  hover: "#232529",
  line: "#2a2c32",
  "line-strong": "#3a3d45",
  text: "#e8eaef",
  "text-2": "#b0b5c0",
  muted: "#979ca8",
  accent: "#7480ff",
  "accent-strong": "#9aa1ff",
  "accent-ink": "#ffffff",
  "accent-soft": "rgba(116, 128, 255, 0.14)",
  ok: "#3ecf8e",
  "ok-soft": "rgba(62, 207, 142, 0.13)",
  warn: "#f0aa3c",
  "warn-soft": "rgba(240, 170, 60, 0.14)",
  danger: "#f2555a",
  "danger-soft": "rgba(242, 85, 90, 0.13)",
  star: "#f0aa3c",
  pop: "rgba(0, 0, 0, 0.7)",
};

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const R = { sm: "4px", md: "6px", lg: "8px" };

type Token = keyof typeof LIGHT;
const vars = (t: typeof LIGHT) => (Object.keys(t) as Token[]).map((k) => `--hr-${k}:${t[k]}`).join(";");

// The page's own CSS variables (--hr-*), light by default and dark under data-theme="dark"
export const THEME_CSS = `:root{${vars(LIGHT)};--hr-font:${FONT};--hr-r-sm:${R.sm};--hr-r:${R.md};--hr-r-lg:${R.lg}}:root[data-theme="dark"]{${vars(DARK)}}`;

// The Swell UI configuration that draws the kit's elements like the dashboard's own controls
export function kitConfig(scheme: Scheme) {
  const c = (k: Token) => ({ light: LIGHT[k], dark: DARK[k] });
  const mix = (t: typeof LIGHT) => `color-mix(in srgb, ${t.raised}, ${t.text} 5%)`;
  const buttonHover = { light: mix(LIGHT), dark: mix(DARK) };
  const boolLabel = { font: { weight: 500 }, color: { foreground: c("text-2") } };
  const SMALL = { height: "26px", font: { size: "12.5px" } };
  const LARGE = { height: "40px", font: { size: "14px" } };
  return {
    theme: scheme,
    color: {
      background: c("surface"),
      foreground: c("text"),
      border: c("line"),
      accent: c("accent"),
      danger: c("danger"),
      success: c("ok"),
      warning: c("warn"),
      muted: c("muted"),
      secondary: {
        background: c("raised"),
        foreground: c("text"),
        border: c("line-strong"),
        shadow: "transparent",
        hover: { background: c("hover"), accent: c("text") },
      },
      destructive: {
        background: c("raised"),
        foreground: c("danger"),
        border: c("line-strong"),
        accent: c("danger"),
        shadow: "transparent",
        hover: { background: buttonHover },
      },
    },
    font: { family: FONT, size: "13px", medium: { weight: 500 }, heading: { weight: 600 } },
    border: { radius: R.md, xsmall: { radius: R.sm }, small: { radius: R.sm }, strong: { width: "1px" } },
    focus: { color: c("accent") },
    control: { height: "34px", font: { size: "13px" }, xsmall: SMALL, small: SMALL, large: LARGE, xlarge: LARGE },
    field: {
      padding: "10px",
      xsmall: { padding: "9px" },
      small: { padding: "9px" },
      color: { border: c("line-strong") },
      hover: { color: { border: c("line-strong") } },
      focus: { color: { ring: c("accent-soft") } },
      invalid: { focus: "focus", color: { ring: "transparent" } },
      disabled: { opacity: 1, color: { background: c("raised"), foreground: c("text-2") } },
      error: { font: { weight: 400 } },
      label: { position: "above", gap: "8px", font: { weight: 500 }, color: { foreground: c("text-2") } },
      outline: { color: { background: c("field") } },
    },
    overlay: {
      border: { radius: R.lg },
      color: { background: c("menu-bg"), border: c("line-strong"), shadow: c("pop") },
      shadow: "0 24px 64px -16px",
      offset: "4px",
      height: "360px",
    },
    components: {
      badge: {
        appearance: "filled",
        filled: { border: "solid" },
        height: "21px",
        padding: "8px",
        font: { size: "11.5px", weight: 500 },
        color: { background: c("raised"), foreground: c("text-2"), border: c("line") },
        success: { color: { background: c("ok-soft"), foreground: c("ok"), border: "transparent" } },
        warning: { color: { background: c("warn-soft"), foreground: c("warn"), border: "transparent" } },
        danger: { color: { background: c("danger-soft"), foreground: c("danger"), border: "transparent" } },
      },
      button: {
        secondary: { appearance: "filled", color: { accent: c("text") }, hover: { color: { background: buttonHover } } },
        outline: { hover: "fill" },
        press: "sink",
        large: { padding: "18px" },
        xlarge: { padding: "18px" },
        height: "32px",
        font: { size: "13px", weight: 500 },
        color: { foreground: c("accent-ink"), shadow: "transparent" },
        shadow: "0 0",
        hover: { shadow: "0 0", offset: "0px", color: { background: c("accent-strong"), border: c("accent-strong") } },
      },
      card: { border: { radius: R.lg }, padding: { inline: "18px" } },
      chip: {
        height: "28px",
        font: { size: "12.5px", weight: 400, tracking: 0 },
        color: { background: "transparent", foreground: c("text-2"), border: c("line-strong") },
      },
      radio: {
        circle: { growth: "2px" },
        label: { gap: "12.7px" },
        gap: "7.5px",
        color: { background: c("surface"), foreground: "#ffffff", shadow: "rgba(0, 0, 0, 0.25)" },
        checked: { color: { background: c("accent-soft") } },
        shadow: "0 1px 2px",
        segmented: {
          width: "fit",
          border: { radius: R.sm },
          track: { growth: "2px" },
          font: { weight: 500 },
          color: { border: c("line"), ring: c("line"), foreground: c("text-2") },
        },
      },
      checkbox: { gap: "10px", label: boolLabel, color: { foreground: "#ffffff" } },
      select: { list: { appearance: "menu" }, chevron: { color: { accent: c("text-2") } } },
      switch: { gap: "10px", label: boolLabel, shadow: "0 1px 2px", color: { foreground: "#ffffff", shadow: "rgba(0, 0, 0, 0.3)" } },
      tabs: { height: "36px", padding: "12px", gap: "2px", indicator: { inset: "6px" }, font: { weight: 500 } },
      text: { subheading: { font: { size: "15.5px" } } },
    },
  };
}
