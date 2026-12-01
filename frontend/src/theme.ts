export const NAVY = "#172b4d";
export const NAVY_DEEP = "#102039";
export const GOLD = "#c6a15b";
export const INK = "#1e293b";
export const MUTED = "#64748b";
export const LINE = "#e2e8f0";

/** One hue from light to dark, for anything ordered: price, bedrooms, word weight. */
export const NAVY_RAMP = ["#8ca3c9", "#6f87b2", "#546c99", "#3d5480", "#283e66", "#102039"];

export const CHART_HEIGHT = 380;

/** Settings every chart shares. */
export const chartBase = {
  textStyle: { fontFamily: "Inter Variable, system-ui, sans-serif", color: INK },
  animationDuration: 800,
  animationDurationUpdate: 500,
  animationEasing: "cubicOut" as const,
};

export const tooltip = {
  backgroundColor: NAVY_DEEP,
  borderWidth: 0,
  padding: [10, 12],
  textStyle: { color: "#ffffff", fontSize: 12 },
  extraCssText: "border-radius:8px;box-shadow:0 12px 28px rgb(16 32 57 / .25);",
};

export const axis = (name: string, extra: object = {}) => ({
  name,
  nameLocation: "middle",
  nameGap: 34,
  nameTextStyle: { color: MUTED, fontSize: 12, fontWeight: 600 },
  axisLabel: { color: MUTED, fontSize: 12 },
  axisLine: { lineStyle: { color: "#cbd5e1" } },
  axisTick: { show: false },
  splitLine: { lineStyle: { color: "#eef2f6" } },
  ...extra,
});

export const grid = { left: 58, right: 24, top: 40, bottom: 56 };
