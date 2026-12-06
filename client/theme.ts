import type { PluginTheme } from "@getpaseo/plugin";
import { Platform } from "react-native";

/**
 * shadcn preset b1D0dvA8: style "mira", base color neutral, font Inter, radius medium (0.625rem).
 * Values are the preset's oklch variables converted to sRGB hex, because React Native has no oklch.
 */
interface ShadcnColors {
  readonly background: string;
  readonly foreground: string;
  readonly card: string;
  readonly cardForeground: string;
  readonly popover: string;
  readonly popoverForeground: string;
  readonly primary: string;
  readonly primaryForeground: string;
  readonly secondary: string;
  readonly secondaryForeground: string;
  readonly muted: string;
  readonly mutedForeground: string;
  readonly accentBg: string;
  readonly accentBgForeground: string;
  readonly destructive: string;
  /** destructive at 10% (light) or 20% (dark): the mira destructive Button/Badge fill. */
  readonly destructiveSubtle: string;
  readonly input: string;
  /** input at 20% (light) or 30% (dark): the mira Input/outline fill. */
  readonly inputSubtle: string;
  /** foreground at 10%: the mira Card ring. */
  readonly ring10: string;
  readonly ring: string;
  readonly chart1: string;
  readonly chart2: string;
  readonly chart3: string;
  readonly chart4: string;
  readonly chart5: string;
}

const LIGHT: ShadcnColors = {
  background: "#ffffff",
  foreground: "#0a0a0a",
  card: "#ffffff",
  cardForeground: "#0a0a0a",
  popover: "#ffffff",
  popoverForeground: "#0a0a0a",
  primary: "#171717",
  primaryForeground: "#fafafa",
  secondary: "#f5f5f5",
  secondaryForeground: "#171717",
  muted: "#f5f5f5",
  mutedForeground: "#737373",
  accentBg: "#f5f5f5",
  accentBgForeground: "#171717",
  destructive: "#e7000b",
  destructiveSubtle: "rgba(231,0,11,0.10)",
  input: "#e5e5e5",
  inputSubtle: "rgba(229,229,229,0.20)",
  ring10: "rgba(10,10,10,0.10)",
  ring: "#a1a1a1",
  chart1: "#d4d4d4",
  chart2: "#737373",
  chart3: "#525252",
  chart4: "#404040",
  chart5: "#262626",
};

const DARK: ShadcnColors = {
  background: "#0a0a0a",
  foreground: "#fafafa",
  card: "#171717",
  cardForeground: "#fafafa",
  popover: "#171717",
  popoverForeground: "#fafafa",
  primary: "#e5e5e5",
  primaryForeground: "#171717",
  secondary: "#262626",
  secondaryForeground: "#fafafa",
  muted: "#262626",
  mutedForeground: "#a1a1a1",
  accentBg: "#262626",
  accentBgForeground: "#fafafa",
  destructive: "#ff6467",
  destructiveSubtle: "rgba(255,100,103,0.20)",
  input: "rgba(255,255,255,0.15)",
  inputSubtle: "rgba(255,255,255,0.045)",
  ring10: "rgba(250,250,250,0.10)",
  ring: "#737373",
  chart1: "#d4d4d4",
  chart2: "#737373",
  chart3: "#525252",
  chart4: "#404040",
  chart5: "#262626",
};

/** --radius 0.625rem = 10px; sm/md/lg/xl follow the preset's calc() multipliers. */
export const RADIUS = { sm: 6, md: 8, lg: 10, xl: 14, full: 999 } as const;

/** mira type scale: text-[0.625rem], text-xs, text-sm, text-base. */
export const TEXT = { xxs: 10, xs: 12, sm: 14, base: 16 } as const;

/** mira control heights: h-5 (badge), h-6 (sm), h-7 (default button/input), h-8 (lg, tabs). */
export const HEIGHT = { badge: 20, sm: 24, control: 28, lg: 32, tableHead: 40 } as const;

/** Inter where the device has it, else the system font. Native platforms keep their default. */
export const FONT_SANS: string | undefined =
  Platform.OS === "web"
    ? "Inter, 'Inter Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
    : undefined;

export type ShadcnTheme = PluginTheme & {
  readonly colors: PluginTheme["colors"] & ShadcnColors;
  readonly dark: boolean;
};

function luminance(color: string): number | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  let rgb: number[] | null = null;
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else {
    const fn = /^rgba?\(([^)]+)\)/i.exec(color.trim());
    if (fn) rgb = fn[1].split(/[ ,/]+/).slice(0, 3).map(Number);
  }
  if (!rgb || rgb.some((v) => Number.isNaN(v))) return null;
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isDarkTheme(base: PluginTheme): boolean {
  const l = luminance(base.colors.surface0);
  return l === null ? true : l < 0.4;
}

const cache = new WeakMap<PluginTheme, ShadcnTheme>();

/**
 * Paseo's theme with the preset's colors. Paseo's own names map to their shadcn roles so every
 * existing theme.colors.* use picks up the preset; success and warning stay Paseo's, as shadcn has none.
 */
export function toShadcnTheme(base: PluginTheme): ShadcnTheme {
  if ("dark" in base && "card" in base.colors) return base as ShadcnTheme;
  const hit = cache.get(base);
  if (hit) return hit;
  const dark = isDarkTheme(base);
  const s = dark ? DARK : LIGHT;
  const theme: ShadcnTheme = {
    ...base,
    dark,
    colors: {
      ...base.colors,
      ...s,
      surface0: s.background,
      surface1: s.card,
      surface2: s.muted,
      border: dark ? "rgba(255,255,255,0.10)" : "#e5e5e5",
      foreground: s.foreground,
      foregroundMuted: s.mutedForeground,
      accent: s.primary,
      accentForeground: s.primaryForeground,
      statusDanger: s.destructive,
    },
  };
  cache.set(base, theme);
  return theme;
}

/**
 * Colors for untoned chart series: the preset's chart-1..5, ordered so the first series has the most
 * contrast on the card and neighbours differ (light: darkest first; dark: lightest first).
 */
export function chartPalette(theme: PluginTheme): readonly string[] {
  const t = toShadcnTheme(theme);
  const c = t.colors;
  return t.dark ? [c.chart1, c.chart2, c.chart4, c.chart3, c.chart5] : [c.chart5, c.chart2, c.chart1, c.chart4, c.chart3];
}

export type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive" | "link";

/** Spec names to mira variants; "primary" is the spec's name for shadcn's default. */
export function buttonVariant(raw: string | null | undefined): ButtonVariant {
  switch ((raw ?? "").trim().toLowerCase()) {
    case "primary":
    case "default":
      return "default";
    case "secondary":
      return "secondary";
    case "ghost":
      return "ghost";
    case "destructive":
    case "danger":
      return "destructive";
    case "link":
      return "link";
    default:
      return "outline";
  }
}

/** mira Button: h-7, px-2, gap-1, rounded-md, text-xs font-medium, 1px border (transparent unless outline). */
export function buttonStyle(theme: ShadcnTheme, variant: ButtonVariant, selected = false) {
  const c = theme.colors;
  const look: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    default: { bg: c.primary, fg: c.primaryForeground, border: "transparent" },
    secondary: { bg: c.secondary, fg: c.secondaryForeground, border: "transparent" },
    outline: { bg: theme.dark ? c.inputSubtle : c.background, fg: c.foreground, border: c.border },
    ghost: { bg: "transparent", fg: c.foreground, border: "transparent" },
    destructive: { bg: c.destructiveSubtle, fg: c.destructive, border: "transparent" },
    link: { bg: "transparent", fg: c.primary, border: "transparent" },
  };
  const l = look[variant];
  const bg = selected && (variant === "outline" || variant === "ghost") ? c.muted : l.bg;
  return {
    container: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      justifyContent: "center" as const,
      gap: 4,
      minHeight: HEIGHT.control,
      paddingHorizontal: 8,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: l.border,
      backgroundColor: bg,
    },
    text: {
      color: l.fg,
      fontSize: TEXT.xs,
      lineHeight: 18,
      fontWeight: "500" as const,
      textDecorationLine: variant === "link" ? ("underline" as const) : ("none" as const),
    },
    iconColor: l.fg,
    iconSize: 14,
  };
}

export type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

/** mira Badge: h-5, rounded-full, px-2, text-[0.625rem] font-medium. */
export function badgeStyle(theme: ShadcnTheme, variant: BadgeVariant, toneColor?: string) {
  const c = theme.colors;
  const look: Record<BadgeVariant, { bg: string; fg: string; border: string }> = {
    default: { bg: c.primary, fg: c.primaryForeground, border: "transparent" },
    secondary: { bg: c.secondary, fg: c.secondaryForeground, border: "transparent" },
    destructive: { bg: c.destructiveSubtle, fg: c.destructive, border: "transparent" },
    outline: { bg: theme.dark ? c.inputSubtle : c.background, fg: toneColor ?? c.foreground, border: c.border },
  };
  const l = look[variant];
  return {
    container: {
      flexDirection: "row" as const,
      alignItems: "center" as const,
      alignSelf: "flex-start" as const,
      gap: 4,
      height: HEIGHT.badge,
      paddingHorizontal: 8,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: l.border,
      backgroundColor: l.bg,
    },
    text: { color: l.fg, fontSize: TEXT.xxs, fontWeight: "500" as const },
    dotColor: toneColor ?? l.fg,
  };
}

/** mira Input: h-7, rounded-md, border-input, bg-input/20 (dark /30), px-2, text-sm; focus uses ring. */
export function inputStyle(theme: ShadcnTheme, focused = false, multiline = false) {
  const c = theme.colors;
  return {
    minHeight: multiline ? 64 : HEIGHT.control,
    paddingHorizontal: 8,
    paddingVertical: multiline ? 6 : 2,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: focused ? c.ring : c.input,
    backgroundColor: c.inputSubtle,
    color: c.foreground,
    fontSize: TEXT.sm,
    ...(FONT_SANS ? { fontFamily: FONT_SANS } : {}),
  };
}
