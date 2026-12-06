import React, { useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, ScrollView, View } from "react-native";
import { Text } from "../ui-text";
import {
  funnelStages,
  formatShare,
  intensity,
  niceScale,
  numericValue,
  percentages,
  pieSlices,
  radarPoint,
  scatterPoints,
  stackSeries,
  trendLabel,
  type Scale,
} from "../../shared/logic/chartMath";
import {
  finiteNumber,
  formatNumber,
  isObject,
  list,
  optionalText,
  text,
  tone as toTone,
  type Props,
  type Tone,
} from "../../shared/logic/values";
import { ErrorLine } from "../node-renderer";
import { toneColor, useUiRuntime } from "../runtime";
import { chartPalette, RADIUS, TEXT, type ShadcnTheme } from "../theme";

export interface ChartSeries {
  readonly name: string;
  readonly values: readonly (number | null)[];
  /** An explicit tone from the spec; null means the next preset chart color. */
  readonly tone: Tone | null;
}

export function parseChartSeries(raw: unknown): ChartSeries[] {
  if (Array.isArray(raw)) return [{ name: "Value", values: raw.map((v) => finiteNumber(v)), tone: null }];
  if (!isObject(raw)) return [];
  return Object.entries(raw).map(([name, entry]) => {
    if (Array.isArray(entry)) return { name, values: entry.map((v) => finiteNumber(v)), tone: null };
    if (isObject(entry) && Array.isArray(entry.values)) {
      return {
        name,
        values: entry.values.map((v) => finiteNumber(v)),
        tone: entry.tone === undefined ? null : toTone(entry.tone as never),
      };
    }
    return { name, values: [], tone: null };
  });
}

export function seriesColors(theme: ShadcnTheme, series: readonly ChartSeries[]): string[] {
  const palette = chartPalette(theme);
  let auto = 0;
  return series.map((s) => (s.tone !== null ? toneColor(theme, s.tone) : palette[auto++ % palette.length]!));
}

/** 1234 → 1.2k, for axis ticks where space is short. */
function shortNumber(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `${formatNumber(Number((v / 1e9).toFixed(1)))}B`;
  if (a >= 1e6) return `${formatNumber(Number((v / 1e6).toFixed(1)))}M`;
  if (a >= 1e4) return `${formatNumber(Number((v / 1e3).toFixed(1)))}k`;
  return formatNumber(v);
}

/** A straight line between two points, drawn as a rotated View: no SVG needed. */
function Segment(p: { x1: number; y1: number; x2: number; y2: number; color: string; width?: number; opacity?: number }) {
  const w = p.width ?? 2;
  const dx = p.x2 - p.x1;
  const dy = p.y2 - p.y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: (p.x1 + p.x2) / 2 - len / 2,
        top: (p.y1 + p.y2) / 2 - w / 2,
        width: len,
        height: w,
        borderRadius: w / 2,
        backgroundColor: p.color,
        opacity: p.opacity ?? 1,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
    />
  );
}

function Dot({ x, y, color, size = 6, ring }: { x: number; y: number; color: string; size?: number; ring?: string }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        borderWidth: ring ? 1.5 : 0,
        borderColor: ring,
      }}
    />
  );
}

function Legend({ names, colors }: { names: readonly string[]; colors: readonly string[] }) {
  const { theme } = useUiRuntime();
  if (names.length < 2) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
      {names.map((name, i) => (
        <View key={`${name}:${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: colors[i] }} />
          <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>{name}</Text>
        </View>
      ))}
    </View>
  );
}

function useWidth(initial = 0): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(initial);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

/** The values at the label being pointed at: the chart's tooltip, which also works by tap on phones. */
function Readout({
  label,
  rows,
}: {
  label: string;
  rows: readonly { name: string; value: string; color: string }[];
}) {
  const { theme } = useUiRuntime();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, minHeight: 18 }}>
      <Text style={{ color: theme.colors.foreground, fontSize: TEXT.xs, fontWeight: "500" }}>{label}</Text>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: r.color }} />
          {rows.length > 1 ? <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs }}>{r.name}</Text> : null}
          <Text style={{ color: theme.colors.foreground, fontSize: TEXT.xs, fontVariant: ["tabular-nums"] }}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

const AXIS_W = 40;
const X_AXIS_H = 18;

/** Columns, lines and areas over categorical labels, with a y axis and grid lines. */
function CartesianChart({
  kind,
  labels,
  series,
  colors,
  stacked,
  fmt,
}: {
  kind: "bar" | "line" | "area";
  labels: readonly string[];
  series: readonly ChartSeries[];
  colors: readonly string[];
  stacked: boolean;
  fmt: (v: number) => string;
}) {
  const { theme, compact } = useUiRuntime();
  const [width, onLayout] = useWidth();
  const count = Math.max(labels.length, ...series.map((s) => s.values.length));
  const [active, setActive] = useState<number | null>(null);
  const height = compact ? 150 : 190;

  const stack = useMemo(() => (stacked ? stackSeries(series.map((s) => s.values)) : null), [stacked, series]);
  const scale: Scale = useMemo(() => {
    const vals = stack
      ? stack.flatMap((row) => row.flatMap((seg) => (seg ? [seg.from, seg.to] : [])))
      : series.flatMap((s) => s.values.filter((v): v is number => v !== null));
    if (vals.length === 0) return niceScale(0, 1, 4, true);
    return niceScale(Math.min(...vals), Math.max(...vals), 4, kind !== "line");
  }, [stack, series, kind]);

  const plotW = Math.max(0, width - AXIS_W);
  const band = count > 0 ? plotW / count : 0;
  const y = (v: number) => height - ((v - scale.min) / (scale.max - scale.min || 1)) * height;
  const cx = (i: number) => AXIS_W + band * (i + 0.5);
  const zeroY = y(Math.min(Math.max(0, scale.min), scale.max));
  const shown = active ?? count - 1;
  const labelEvery = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(plotW / 52))));

  const marks: React.ReactNode[] = [];
  if (width > 0 && count > 0) {
    if (kind === "bar") {
      const inner = band * 0.72;
      const barW = stack ? inner : Math.max(2, (inner - (series.length - 1) * 2) / series.length);
      series.forEach((s, si) => {
        for (let i = 0; i < count; i++) {
          const seg = stack ? stack[si]![i] : null;
          const v = s.values[i] ?? null;
          if (stack ? seg === null : v === null) continue;
          const from = stack ? seg!.from : 0;
          const to = stack ? seg!.to : v!;
          const top = Math.min(y(from), y(to));
          const h = Math.max(1, Math.abs(y(to) - y(from)));
          const left = stack ? cx(i) - inner / 2 : cx(i) - inner / 2 + si * (barW + 2);
          const up = to >= from;
          const rounded = !stack || seg!.outer;
          marks.push(
            <View
              key={`b${si}:${i}`}
              pointerEvents="none"
              style={{
                position: "absolute",
                left,
                top,
                width: barW,
                height: h,
                backgroundColor: colors[si],
                opacity: active === null || active === i ? 1 : 0.45,
                borderTopLeftRadius: rounded && up ? 4 : 0,
                borderTopRightRadius: rounded && up ? 4 : 0,
                borderBottomLeftRadius: rounded && !up ? 4 : 0,
                borderBottomRightRadius: rounded && !up ? 4 : 0,
              }}
            />,
          );
        }
      });
    } else {
      series.forEach((s, si) => {
        const top = (i: number): number | null => {
          if (stack) return stack[si]![i]?.to ?? null;
          return s.values[i] ?? null;
        };
        const base = (i: number): number => (stack ? stack[si]![i]?.from ?? 0 : Math.max(0, scale.min));
        for (let i = 0; i < count - 1; i++) {
          const a = top(i);
          const b = top(i + 1);
          if (a === null || b === null) continue;
          if (kind === "area") {
            // Whole-pixel slices that meet without overlapping, so the translucent fill has no seams.
            const x1 = Math.round(cx(i));
            const x2 = Math.round(cx(i + 1));
            for (let x = x1; x < x2; x += 2) {
              const w = Math.min(2, x2 - x);
              const t = (x + w / 2 - cx(i)) / (cx(i + 1) - cx(i));
              const yt = y(a + (b - a) * t);
              const yb = y(base(i) + (base(i + 1) - base(i)) * t);
              marks.push(
                <View
                  key={`a${si}:${i}:${x}`}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: x,
                    top: Math.min(yt, yb),
                    width: w,
                    height: Math.abs(yb - yt),
                    backgroundColor: colors[si],
                    opacity: 0.22,
                  }}
                />,
              );
            }
          }
          marks.push(<Segment key={`l${si}:${i}`} x1={cx(i)} y1={y(a)} x2={cx(i + 1)} y2={y(b)} color={colors[si]!} />);
        }
        if (count <= 24 || active !== null) {
          for (let i = 0; i < count; i++) {
            const v = top(i);
            if (v === null) continue;
            if (count > 24 && active !== i) continue;
            marks.push(
              <Dot
                key={`d${si}:${i}`}
                x={cx(i)}
                y={y(v)}
                color={active === i ? colors[si]! : theme.colors.card}
                ring={colors[si]}
                size={active === i ? 8 : 6}
              />,
            );
          }
        }
      });
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {count > 0 ? (
        <Readout
          label={labels[shown] ?? `#${shown + 1}`}
          rows={series.map((s, si) => {
            const v = s.values[shown];
            return { name: s.name, value: v === null || v === undefined ? "—" : fmt(v), color: colors[si]! };
          })}
        />
      ) : null}
      <View onLayout={onLayout} style={{ height: height + X_AXIS_H }}>
        {width > 0
          ? scale.ticks.map((t) => (
              <React.Fragment key={`t${t}`}>
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: AXIS_W,
                    right: 0,
                    top: y(t),
                    height: 1,
                    backgroundColor: theme.colors.border,
                    opacity: t === 0 ? 1 : 0.6,
                  }}
                />
                <Text
                  style={{
                    position: "absolute",
                    left: 0,
                    width: AXIS_W - 6,
                    top: y(t) - 7,
                    textAlign: "right",
                    color: theme.colors.mutedForeground,
                    fontSize: TEXT.xxs,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {shortNumber(t)}
                </Text>
              </React.Fragment>
            ))
          : null}
        {kind === "bar" && scale.min < 0 ? (
          <View style={{ position: "absolute", left: AXIS_W, right: 0, top: zeroY, height: 1, backgroundColor: theme.colors.ring }} />
        ) : null}
        {marks}
        {width > 0
          ? Array.from({ length: count }, (_, i) => (
              <Pressable
                key={`h${i}`}
                accessibilityLabel={`${labels[i] ?? i + 1}`}
                onPress={() => setActive(active === i ? null : i)}
                onHoverIn={() => setActive(i)}
                onHoverOut={() => setActive(null)}
                style={{ position: "absolute", left: AXIS_W + band * i, width: band, top: 0, height: height + X_AXIS_H }}
              >
                {i % labelEvery === 0 ? (
                  <Text
                    numberOfLines={1}
                    style={{
                      position: "absolute",
                      bottom: 0,
                      // An explicit width: react-native-web ignores \`right\` on a Text with numberOfLines.
                      left: -(band * labelEvery - band) / 2,
                      width: band * labelEvery,
                      textAlign: "center",
                      color: active === i ? theme.colors.foreground : theme.colors.mutedForeground,
                      fontSize: TEXT.xxs,
                    }}
                  >
                    {labels[i] ?? ""}
                  </Text>
                ) : null}
              </Pressable>
            ))
          : null}
      </View>
    </View>
  );
}

function ScatterChart({
  labels,
  series,
  colors,
  fmt,
}: {
  labels: readonly string[];
  series: readonly ChartSeries[];
  colors: readonly string[];
  fmt: (v: number) => string;
}) {
  const { theme, compact } = useUiRuntime();
  const [width, onLayout] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const height = compact ? 150 : 190;
  const xs = labels.map((l) => numericValue(l));
  const points = useMemo(() => scatterPoints(xs, series.map((s) => s.values)), [labels, series]);
  if (points.length === 0) return <ErrorLine message="Scatter needs numeric labels (x) and values (y)" />;
  const xScale = niceScale(Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x)), 4);
  const yScale = niceScale(Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y)), 4);
  const plotW = Math.max(0, width - AXIS_W - 8);
  const px = (v: number) => AXIS_W + ((v - xScale.min) / (xScale.max - xScale.min || 1)) * plotW;
  const py = (v: number) => height - ((v - yScale.min) / (yScale.max - yScale.min || 1)) * height;
  const sel = active === null ? null : points[active];

  return (
    <View style={{ gap: 8 }}>
      <Readout
        label={sel ? `x ${formatNumber(sel.x)}` : `${points.length} points`}
        rows={sel ? [{ name: series[sel.series]!.name, value: fmt(sel.y), color: colors[sel.series]! }] : []}
      />
      <View onLayout={onLayout} style={{ height: height + X_AXIS_H }}>
        {width > 0 ? (
          <>
            {yScale.ticks.map((t) => (
              <React.Fragment key={`y${t}`}>
                <View style={{ position: "absolute", left: AXIS_W, right: 0, top: py(t), height: 1, backgroundColor: theme.colors.border, opacity: 0.6 }} />
                <Text style={{ position: "absolute", left: 0, width: AXIS_W - 6, top: py(t) - 7, textAlign: "right", color: theme.colors.mutedForeground, fontSize: TEXT.xxs }}>
                  {shortNumber(t)}
                </Text>
              </React.Fragment>
            ))}
            {xScale.ticks.map((t) => (
              <Text key={`x${t}`} style={{ position: "absolute", left: px(t) - 30, width: 60, bottom: 0, textAlign: "center", color: theme.colors.mutedForeground, fontSize: TEXT.xxs }}>
                {shortNumber(t)}
              </Text>
            ))}
            {points.map((p, i) => (
              <Pressable
                key={i}
                onPress={() => setActive(active === i ? null : i)}
                onHoverIn={() => setActive(i)}
                onHoverOut={() => setActive(null)}
                hitSlop={6}
                style={{
                  position: "absolute",
                  left: px(p.x) - 5,
                  top: py(p.y) - 5,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: colors[p.series],
                  opacity: active === null || active === i ? 0.9 : 0.4,
                  borderWidth: active === i ? 2 : 0,
                  borderColor: theme.colors.card,
                }}
              />
            ))}
          </>
        ) : null}
      </View>
    </View>
  );
}

function RadarChart({
  labels,
  series,
  colors,
  fmt,
}: {
  labels: readonly string[];
  series: readonly ChartSeries[];
  colors: readonly string[];
  fmt: (v: number) => string;
}) {
  const { theme } = useUiRuntime();
  const [width, onLayout] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  if (n < 3) return <ErrorLine message="Radar needs at least 3 labels" />;
  const size = Math.min(width, 280);
  const r = size / 2 - 28;
  const cx = width / 2;
  const cy = size / 2;
  const max = niceScale(0, Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null))), 4, true).max;
  const ring = (ratio: number) =>
    Array.from({ length: n }, (_, i) => {
      const [x1, y1] = radarPoint(cx, cy, r, i, n, ratio);
      const [x2, y2] = radarPoint(cx, cy, r, (i + 1) % n, n, ratio);
      return <Segment key={`r${ratio}:${i}`} x1={x1} y1={y1} x2={x2} y2={y2} color={theme.colors.border} width={1} />;
    });

  return (
    <View style={{ gap: 8 }}>
      {active !== null ? (
        <Readout
          label={labels[active] ?? ""}
          rows={series.map((s, si) => ({ name: s.name, value: s.values[active] == null ? "—" : fmt(s.values[active]!), color: colors[si]! }))}
        />
      ) : null}
      <View onLayout={onLayout} style={{ height: size || 240 }}>
        {width > 0 ? (
          <>
            {[0.25, 0.5, 0.75, 1].flatMap(ring)}
            {labels.map((_, i) => {
              const [x, y] = radarPoint(cx, cy, r, i, n, 1);
              return <Segment key={`s${i}`} x1={cx} y1={cy} x2={x} y2={y} color={theme.colors.border} width={1} />;
            })}
            {series.flatMap((s, si) =>
              labels.flatMap((_, i) => {
                const a = s.values[i] ?? 0;
                const b = s.values[(i + 1) % n] ?? 0;
                const [x1, y1] = radarPoint(cx, cy, r, i, n, a / max);
                const [x2, y2] = radarPoint(cx, cy, r, (i + 1) % n, n, b / max);
                return [
                  <Segment key={`p${si}:${i}`} x1={x1} y1={y1} x2={x2} y2={y2} color={colors[si]!} />,
                  <Dot key={`q${si}:${i}`} x={x1} y={y1} color={colors[si]!} size={active === i ? 8 : 5} />,
                ];
              }),
            )}
            {labels.map((label, i) => {
              const [x, y] = radarPoint(cx, cy, r, i, n, 1.18);
              return (
                <Pressable
                  key={`L${i}`}
                  onPress={() => setActive(active === i ? null : i)}
                  onHoverIn={() => setActive(i)}
                  onHoverOut={() => setActive(null)}
                  style={{ position: "absolute", left: x - 40, top: y - 8, width: 80, alignItems: "center" }}
                >
                  <Text numberOfLines={1} style={{ color: active === i ? theme.colors.foreground : theme.colors.mutedForeground, fontSize: TEXT.xxs }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </>
        ) : null}
      </View>
    </View>
  );
}

function PieChart({ labels, values, fmt }: { labels: readonly string[]; values: readonly (number | null)[]; fmt: (v: number) => string }) {
  const { theme } = useUiRuntime();
  const palette = chartPalette(theme);
  const slices = pieSlices(labels, values, 8);
  const shares = percentages(slices.map((s) => s.value));
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (slices.length === 0) return <ErrorLine message="Pie needs positive values" />;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", height: 14, borderRadius: RADIUS.sm, overflow: "hidden", gap: 2 }}>
        {slices.map((s, i) => (
          <View key={i} style={{ flex: Math.max(0.5, shares[i] ?? 0), backgroundColor: palette[i % palette.length] }} />
        ))}
      </View>
      <View style={{ gap: 6 }}>
        {slices.map((s, i) => (
          <View key={`${s.label}:${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: palette[i % palette.length] }} />
            <Text style={{ flex: 1, color: theme.colors.foreground, fontSize: TEXT.xs }}>{s.label}</Text>
            <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs, fontVariant: ["tabular-nums"] }}>
              {fmt(s.value)} · {formatShare(total > 0 ? s.value / total : 0)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function FunnelChart({ labels, values, color, fmt }: { labels: readonly string[]; values: readonly (number | null)[]; color: string; fmt: (v: number) => string }) {
  const { theme } = useUiRuntime();
  const stages = funnelStages(labels, values);
  if (stages.length === 0) return <ErrorLine message="Funnel needs values" />;
  return (
    <View style={{ gap: 6 }}>
      {stages.map((s, i) => (
        <View key={`${s.label}:${i}`} style={{ gap: 3 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: theme.colors.foreground, fontSize: TEXT.xs }}>{s.label}</Text>
            <Text style={{ color: theme.colors.mutedForeground, fontSize: TEXT.xs, fontVariant: ["tabular-nums"] }}>
              {fmt(s.value)}
              {s.ofPrevious !== null ? ` · ${formatShare(s.ofPrevious)} of previous` : ""}
            </Text>
          </View>
          <View style={{ alignItems: "center" }}>
            <View style={{ width: `${Math.max(2, s.width * 100)}%`, height: 22, borderRadius: RADIUS.sm, backgroundColor: color, opacity: 1 - i * (0.5 / stages.length) }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function HeatmapChart({ labels, series, fmt }: { labels: readonly string[]; series: readonly ChartSeries[]; fmt: (v: number) => string }) {
  const { theme } = useUiRuntime();
  const nums = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const min = Math.min(0, ...nums);
  const max = Math.max(1, ...nums);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ gap: 3 }}>
        <View style={{ flexDirection: "row", gap: 3, paddingLeft: 83 }}>
          {labels.map((l, i) => (
            <Text key={i} numberOfLines={1} style={{ width: 48, textAlign: "center", color: theme.colors.mutedForeground, fontSize: TEXT.xxs }}>
              {l}
            </Text>
          ))}
        </View>
        {series.map((row, ri) => (
          <View key={ri} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <Text numberOfLines={1} style={{ width: 80, color: theme.colors.mutedForeground, fontSize: TEXT.xxs }}>
              {row.name}
            </Text>
            {labels.map((_, ci) => {
              const v = row.values[ci] ?? null;
              const k = v === null ? 0 : intensity(v, min, max);
              return (
                <View key={ci} style={{ width: 48, height: 28, borderRadius: RADIUS.sm, backgroundColor: theme.colors.muted, overflow: "hidden" }}>
                  <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: theme.colors.primary, opacity: v === null ? 0 : 0.12 + k * 0.88 }} />
                  <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ color: k > 0.55 ? theme.colors.primaryForeground : theme.colors.foreground, fontSize: TEXT.xxs, fontVariant: ["tabular-nums"] }}>
                      {v === null ? "" : fmt(v)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export function Chart({ props }: { props: Props }) {
  const { theme } = useUiRuntime();
  const type = (text(props.type) || "bar").toLowerCase();
  const labels = list(props.labels).map((l) => text(l));
  const series = useMemo(() => parseChartSeries(props.series), [props.series]);
  const colors = useMemo(() => seriesColors(theme, series), [theme, series]);
  const unit = optionalText(props.unit) ?? "";
  const stacked = props.stacked === true;
  const fmt = (v: number) => (unit ? `${formatNumber(v)} ${unit}`.trim() : formatNumber(v));

  if (series.length === 0) return <ErrorLine message="Chart series is empty" />;
  const summary = series.length === 1 ? trendLabel(series[0]!.values.filter((v): v is number => v !== null)) : `${type} chart of ${series.length} series`;

  let body: React.ReactNode;
  switch (type) {
    case "pie":
      body = <PieChart labels={labels} values={series[0]!.values} fmt={fmt} />;
      break;
    case "funnel":
      body = <FunnelChart labels={labels} values={series[0]!.values} color={colors[0]!} fmt={fmt} />;
      break;
    case "heatmap":
      body = <HeatmapChart labels={labels} series={series} fmt={fmt} />;
      break;
    case "scatter":
      body = <ScatterChart labels={labels} series={series} colors={colors} fmt={fmt} />;
      break;
    case "radar":
      body = <RadarChart labels={labels} series={series} colors={colors} fmt={fmt} />;
      break;
    case "line":
    case "area":
      body = <CartesianChart kind={type} labels={labels} series={series} colors={colors} stacked={stacked} fmt={fmt} />;
      break;
    default:
      body = <CartesianChart kind="bar" labels={labels} series={series} colors={colors} stacked={stacked} fmt={fmt} />;
  }

  const legend = type === "pie" || type === "funnel" || type === "heatmap" ? null : (
    <Legend names={series.map((s) => s.name)} colors={colors} />
  );
  return (
    <View accessible accessibilityLabel={summary} style={{ gap: 10 }}>
      {body}
      {legend}
    </View>
  );
}
