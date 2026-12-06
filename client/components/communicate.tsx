// Assumptions, Claims, Quadrant and Range: how an agent says what it takes as given,
// how sure it is, where options sit on two measures, and how uncertain a number is.
import { Icon, TextInput } from "@getpaseo/plugin/client/react-native";
import React, { useState } from "react";
import { type LayoutChangeEvent, Pressable, View } from "react-native";
import { niceScale } from "../../shared/logic/chartMath";
import {
  assumptionReply,
  CONFIDENCE_LABEL,
  CONFIDENCE_ORDER,
  confidenceCounts,
  quadrantAxis,
  quadrantOf,
  readAssumptions,
  readClaims,
  readCorners,
  readQuadrant,
  readRanges,
  rangeValues,
  type Confidence,
  type QuadrantAxis,
} from "../../shared/core/communicate";
import { formatNumber, optionalText, text, tone as toTone, type Props } from "../../shared/logic/values";
import { ErrorLine } from "../node-renderer";
import { propsKey, toneColor, usePersistedState, useUiRuntime } from "../runtime";
import { badgeStyle, buttonStyle, chartPalette, inputStyle, RADIUS, TEXT, type ShadcnTheme } from "../theme";
import { Text } from "../ui-text";

// ── Assumptions ────────────────────────────────────────────────────────────

type Verdict = { readonly v: "ok" | "wrong"; readonly fix?: string };
type Verdicts = Readonly<Record<string, Verdict>>;

function acceptVerdicts(stored: unknown): Verdicts | null {
  return typeof stored === "object" && stored !== null && !Array.isArray(stored) ? (stored as Verdicts) : null;
}

function SmallButton({
  label,
  icon,
  selected,
  variant,
  onPress,
}: {
  label: string;
  icon: string;
  selected: boolean;
  variant: "outline" | "destructive";
  onPress(): void;
}) {
  const { theme } = useUiRuntime();
  const look = buttonStyle(theme, selected ? (variant === "destructive" ? "destructive" : "default") : "outline");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[look.container, { minHeight: 24, paddingHorizontal: 6 }]}
    >
      <Icon name={icon} size={12} color={look.iconColor} />
      <Text style={look.text}>{label}</Text>
    </Pressable>
  );
}

export function Assumptions({ props }: { props: Props }) {
  const { theme, setQueued, answer, superseded } = useUiRuntime();
  const read = readAssumptions(props.items);
  const scope = `assume:${propsKey(props.items)}`;
  const [verdicts, setVerdicts] = usePersistedState<Verdicts>(scope, {}, acceptVerdicts);
  if (!read.ok) return <ErrorLine message={read.error} />;
  const open = !answer && !superseded;
  const title = optionalText(props.title) ?? "I'm assuming";

  const decide = (index: number, item: string, next: Verdict | null) => {
    setVerdicts((prev) => {
      const copy: Record<string, Verdict> = { ...prev };
      if (next === null) delete copy[index];
      else copy[index] = next;
      return copy;
    });
    setQueued(`${scope}:${index}`, next === null ? null : assumptionReply(item, next.v, next.fix ?? ""));
  };

  const answered = Object.keys(verdicts).length;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ color: theme.colors.foreground, fontSize: TEXT.xs, fontWeight: "500" }}>{title}</Text>
        <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>
          {open
            ? answered === 0
              ? "Confirm or correct any of these; your answers are added to your next message."
              : `${answered} of ${read.items.length} answered; they go with your next message.`
            : "Answered."}
        </Text>
      </View>
      <View style={{ borderWidth: 1, borderColor: theme.colors.border, borderRadius: RADIUS.lg, overflow: "hidden" }}>
        {read.items.map((a, i) => {
          const v = verdicts[i] ?? null;
          return (
            <View
              key={i}
              style={{
                gap: 8,
                padding: 10,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: theme.colors.border,
                backgroundColor: v?.v === "wrong" ? theme.colors.destructiveSubtle : "transparent",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    selectable
                    style={{
                      color: theme.colors.foreground,
                      fontSize: TEXT.sm,
                      textDecorationLine: v?.v === "wrong" ? "line-through" : "none",
                    }}
                  >
                    {a.text}
                  </Text>
                  {a.why !== "" ? <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>{a.why}</Text> : null}
                </View>
                {open ? (
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    <SmallButton
                      label="Right"
                      icon="Check"
                      variant="outline"
                      selected={v?.v === "ok"}
                      onPress={() => decide(i, a.text, v?.v === "ok" ? null : { v: "ok" })}
                    />
                    <SmallButton
                      label="Wrong"
                      icon="X"
                      variant="destructive"
                      selected={v?.v === "wrong"}
                      onPress={() => decide(i, a.text, v?.v === "wrong" ? null : { v: "wrong", fix: "" })}
                    />
                  </View>
                ) : v !== null ? (
                  <View style={badgeStyle(theme, v.v === "ok" ? "secondary" : "destructive").container}>
                    <Text style={badgeStyle(theme, v.v === "ok" ? "secondary" : "destructive").text}>
                      {v.v === "ok" ? "Confirmed" : "Corrected"}
                    </Text>
                  </View>
                ) : null}
              </View>
              {open && v?.v === "wrong" ? (
                <TextInput
                  autoFocus
                  defaultValue={v.fix ?? ""}
                  placeholder="What's right instead? (optional)"
                  placeholderTextColor={theme.colors.mutedForeground}
                  onChangeText={(fix) => decide(i, a.text, { v: "wrong", fix })}
                  style={inputStyle(theme)}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── Claims ─────────────────────────────────────────────────────────────────

function confidenceColor(theme: ShadcnTheme, c: Confidence): string {
  return c === "verified" ? theme.colors.statusSuccess : c === "likely" ? theme.colors.mutedForeground : theme.colors.statusWarning;
}

export function Claims({ props }: { props: Props }) {
  const { theme, openFile } = useUiRuntime();
  const read = readClaims(props.items);
  if (!read.ok) return <ErrorLine message={read.error} />;
  const counts = confidenceCounts(read.items);

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {CONFIDENCE_ORDER.filter((c) => counts[c] > 0).map((c) => {
          const look = badgeStyle(theme, "outline", confidenceColor(theme, c));
          return (
            <View key={c} style={look.container}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: look.dotColor }} />
              <Text style={look.text}>
                {counts[c]} {CONFIDENCE_LABEL[c].toLowerCase()}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={{ gap: 8 }}>
        {read.items.map((c, i) => {
          const color = confidenceColor(theme, c.confidence);
          const where = c.file === "" ? null : `${c.file}${c.line === null ? "" : `:${c.line}`}`;
          return (
            <View key={i} style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ width: 3, borderRadius: 2, backgroundColor: color, opacity: c.confidence === "likely" ? 0.6 : 1 }} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ color, fontSize: TEXT.xxs, fontWeight: "500", textTransform: "uppercase", letterSpacing: 0.4 }}>
                    {CONFIDENCE_LABEL[c.confidence]}
                  </Text>
                </View>
                <Text selectable style={{ color: theme.colors.foreground, fontSize: TEXT.sm }}>
                  {c.text}
                </Text>
                {where !== null ? (
                  <Pressable
                    disabled={!openFile}
                    onPress={() => void openFile?.(c.file, c.line ?? undefined)}
                    style={{ alignSelf: "flex-start" }}
                  >
                    <Text
                      style={{
                        color: openFile ? theme.colors.primary : theme.colors.mutedForeground,
                        fontSize: TEXT.xs,
                        fontFamily: "monospace",
                        textDecorationLine: openFile ? "underline" : "none",
                      }}
                    >
                      {where}
                    </Text>
                  </Pressable>
                ) : null}
                {c.evidence.map((e, k) => (
                  <Text key={k} selectable style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>
                    {"↳ "}
                    {e}
                  </Text>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ── Quadrant ───────────────────────────────────────────────────────────────

export function Quadrant({ props }: { props: Props }) {
  const { theme, compact } = useUiRuntime();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const read = readQuadrant(props.items);
  if (!read.ok) return <ErrorLine message={read.error} />;
  const xName = text(props.x) || "x";
  const yName = text(props.y) || "y";
  const corners = readCorners(props.corners);
  const xa: QuadrantAxis = quadrantAxis(read.items.map((i) => i.x));
  const ya: QuadrantAxis = quadrantAxis(read.items.map((i) => i.y));
  const size = Math.min(width, compact ? 300 : 360);
  const pad = 14;
  const px = (v: number) => pad + ((v - xa.min) / (xa.max - xa.min || 1)) * (width - 2 * pad);
  const py = (v: number) => size - pad - ((v - ya.min) / (ya.max - ya.min || 1)) * (size - 2 * pad);
  const midX = px(xa.mid);
  const midY = py(ya.mid);
  const base = chartPalette(theme)[0]!;
  const sel = active === null ? null : read.items[active]!;

  const cornerLabel = (label: string, pos: { top?: number; bottom?: number; left?: number; right?: number }, align: "left" | "right") =>
    label === "" ? null : (
      <Text
        pointerEvents="none"
        style={{
          position: "absolute",
          ...pos,
          maxWidth: "45%",
          textAlign: align,
          color: theme.colors.mutedForeground,
          fontSize: TEXT.xxs,
          fontWeight: "500",
          textTransform: "uppercase",
          letterSpacing: 0.4,
        }}
      >
        {label}
      </Text>
    );

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>↑ {yName}</Text>
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
        style={{
          height: size || 280,
          borderRadius: RADIUS.lg,
          borderWidth: 1,
          borderColor: theme.colors.border,
          overflow: "hidden",
        }}
      >
        {width > 0 ? (
          <>
            <View style={{ position: "absolute", left: midX, top: 0, width: midX < width ? width - midX : 0, height: midY, backgroundColor: theme.colors.muted, opacity: 0.6 }} />
            <View style={{ position: "absolute", left: midX, top: 0, bottom: 0, width: 1, backgroundColor: theme.colors.border }} />
            <View style={{ position: "absolute", top: midY, left: 0, right: 0, height: 1, backgroundColor: theme.colors.border }} />
            {cornerLabel(corners[0], { top: 8, left: 10 }, "left")}
            {cornerLabel(corners[1], { top: 8, right: 10 }, "right")}
            {cornerLabel(corners[2], { bottom: 8, left: 10 }, "left")}
            {cornerLabel(corners[3], { bottom: 8, right: 10 }, "right")}
            {read.items.map((item, i) => {
              const color = item.tone === "" ? base : toneColor(theme, toTone(item.tone as never));
              const x = px(item.x);
              const y = py(item.y);
              const onRight = x > width * 0.7;
              return (
                <Pressable
                  key={i}
                  accessibilityLabel={`${item.label}: ${xName} ${item.x}, ${yName} ${item.y}`}
                  onPress={() => setActive(active === i ? null : i)}
                  onHoverIn={() => setActive(i)}
                  onHoverOut={() => setActive(null)}
                  hitSlop={6}
                  style={{
                    position: "absolute",
                    left: onRight ? undefined : x - 6,
                    right: onRight ? width - x - 6 : undefined,
                    top: y - 6,
                    flexDirection: onRight ? "row-reverse" : "row",
                    alignItems: "center",
                    gap: 5,
                    maxWidth: width * 0.45,
                  }}
                >
                  <View
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      backgroundColor: color,
                      borderWidth: 2,
                      borderColor: active === i ? theme.colors.ring : theme.colors.card,
                    }}
                  />
                  {item.label !== "" ? (
                    <Text
                      numberOfLines={1}
                      style={{
                        color: theme.colors.foreground,
                        fontSize: TEXT.xxs,
                        fontWeight: active === i ? "500" : "400",
                        backgroundColor: theme.colors.card,
                        paddingHorizontal: 3,
                        borderRadius: 3,
                      }}
                    >
                      {item.label}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </>
        ) : null}
      </View>
      <Text style={{ alignSelf: "flex-end", color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>{xName} →</Text>
      {sel ? (
        <View style={{ gap: 2 }}>
          <Text style={{ color: theme.colors.foreground, fontSize: TEXT.xs, fontWeight: "500" }}>
            {sel.label || "Point"} · {xName} {formatNumber(sel.x)} · {yName} {formatNumber(sel.y)}
            {corners[quadrantOf(sel, xa, ya)] !== "" ? ` · ${corners[quadrantOf(sel, xa, ya)]}` : ""}
          </Text>
          {sel.note !== "" ? <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>{sel.note}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

// ── Range ──────────────────────────────────────────────────────────────────

export function Range({ props }: { props: Props }) {
  const { theme } = useUiRuntime();
  const [width, setWidth] = useState(0);
  const read = readRanges(props.items);
  if (!read.ok) return <ErrorLine message={read.error} />;
  const unit = optionalText(props.unit) ?? "";
  const fmt = (v: number) => (unit ? `${formatNumber(v)} ${unit}` : formatNumber(v));
  const vals = rangeValues(read.items);
  const scale = niceScale(Math.min(...vals), Math.max(...vals), 4);
  const x = (v: number) => ((v - scale.min) / (scale.max - scale.min || 1)) * width;
  const color = chartPalette(theme)[0]!;

  return (
    <View style={{ gap: 12 }}>
      {read.items.map((r, i) => {
        const inRange = r.actual === null ? null : r.actual >= r.low && r.actual <= r.high;
        // The unit once, after the range: "3–7 weeks · likely 4".
        const summary = [
          `${formatNumber(r.low)}–${fmt(r.high)}`,
          r.likely === null ? "" : `likely ${formatNumber(r.likely)}`,
          r.actual === null ? "" : `actual ${formatNumber(r.actual)}`,
          r.target === null ? "" : `target ${formatNumber(r.target)}`,
        ].filter((s) => s !== "");
        return (
          <View key={i} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <Text style={{ color: theme.colors.foreground, fontSize: TEXT.xs, fontWeight: "500" }}>{r.name || `#${i + 1}`}</Text>
              <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs, fontVariant: ["tabular-nums"] }}>{summary.join(" · ")}</Text>
            </View>
            <View
              onLayout={i === 0 ? (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)) : undefined}
              style={{ height: 16, justifyContent: "center" }}
            >
              {width > 0 ? (
                <>
                  <View style={{ position: "absolute", left: 0, right: 0, top: 7.5, height: 1, backgroundColor: theme.colors.border }} />
                  <View
                    style={{
                      position: "absolute",
                      left: x(r.low),
                      width: Math.max(4, x(r.high) - x(r.low)),
                      top: 3,
                      height: 10,
                      borderRadius: RADIUS.full,
                      backgroundColor: color,
                      opacity: 0.25,
                    }}
                  />
                  {r.likely !== null ? (
                    <View style={{ position: "absolute", left: x(r.likely) - 1.5, width: 3, top: 0, height: 16, borderRadius: 2, backgroundColor: color }} />
                  ) : null}
                  {r.target !== null ? (
                    <View style={{ position: "absolute", left: x(r.target) - 0.5, width: 1, top: -2, height: 20, backgroundColor: theme.colors.ring }} />
                  ) : null}
                  {r.actual !== null ? (
                    <View
                      style={{
                        position: "absolute",
                        left: x(r.actual) - 6,
                        top: 2,
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: inRange ? theme.colors.statusSuccess : theme.colors.statusWarning,
                        borderWidth: 2,
                        borderColor: theme.colors.card,
                      }}
                    />
                  ) : null}
                </>
              ) : null}
            </View>
            {r.note !== "" ? <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>{r.note}</Text> : null}
          </View>
        );
      })}
      {width > 0 ? (
        <View style={{ height: 14 }}>
          {scale.ticks.map((t) => (
            <Text
              key={t}
              style={{
                position: "absolute",
                left: Math.min(Math.max(0, x(t) - 30), width - 60),
                width: 60,
                textAlign: x(t) < 30 ? "left" : x(t) > width - 30 ? "right" : "center",
                color: theme.colors.mutedForeground,
                fontSize: TEXT.xxs,
                fontVariant: ["tabular-nums"],
              }}
            >
              {fmt(t)}
            </Text>
          ))}
        </View>
      ) : null}
      {read.items.some((r) => r.likely !== null || r.actual !== null || r.target !== null) ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          <Legend swatch={<View style={{ width: 14, height: 8, borderRadius: 4, backgroundColor: color, opacity: 0.25 }} />} label="range" />
          {read.items.some((r) => r.likely !== null) ? <Legend swatch={<View style={{ width: 3, height: 12, borderRadius: 2, backgroundColor: color }} />} label="likely" /> : null}
          {read.items.some((r) => r.actual !== null) ? <Legend swatch={<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.statusSuccess }} />} label="actual" /> : null}
          {read.items.some((r) => r.target !== null) ? <Legend swatch={<View style={{ width: 1, height: 12, backgroundColor: theme.colors.ring }} />} label="target" /> : null}
        </View>
      ) : null}
    </View>
  );
}

function Legend({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  const { theme } = useUiRuntime();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      {swatch}
      <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xxs }}>{label}</Text>
    </View>
  );
}
