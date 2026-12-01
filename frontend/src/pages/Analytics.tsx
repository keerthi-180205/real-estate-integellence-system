import { format } from "echarts";
import { Activity, BarChart3, BoxSelect, Cloud, Map as MapIcon, PieChart, ScatterChart } from "lucide-react";
import { useMemo, useState } from "react";
import {
  useApi,
  type AreaPricePoint,
  type BhkCount,
  type BhkPrice,
  type PriceDistribution,
  type Sector,
  type WordCloudData,
} from "../api";
import Combobox from "../components/Combobox";
import EChart from "../components/EChart";
import SectorMap from "../components/SectorMap";
import { Async, Card, DataTable, PageHeader, Reveal, Select } from "../components/ui";
import { crore, titleCase, whole } from "../format";
import { axis, CHART_HEIGHT, chartBase, GOLD, grid, MUTED, NAVY, NAVY_RAMP, px, tooltip } from "../theme";

const OVERALL = "Overall";

export default function Analytics() {
  const sectors = useApi<Sector[]>("/api/analytics/sectors");
  const [mapSector, setMapSector] = useState<string | null>(null);

  return (
    <>
      <PageHeader icon={BarChart3} title="Real Estate Analytics">
        Explore property patterns and market insights across Gurgaon.
      </PageHeader>
      <Async state={sectors} height={620}>
        {(data) => {
          const names = data.map((item) => item.sector);
          return (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
                <Reveal className="grid">
                  <Card title="Gurgaon price map" eyebrow="Select a sector to filter features" icon={MapIcon}>
                    <SectorMap sectors={data} selected={mapSector} onSelect={setMapSector} />
                    <DataTable
                      columns={["Sector", "Avg price (Cr)", "Per sqft (₹)", "Area (sqft)", "Listings"]}
                      rows={data.map((item) => [
                        titleCase(item.sector),
                        item.price.toFixed(2),
                        whole(item.price_per_sqft),
                        whole(item.built_up_area),
                        item.listings,
                      ])}
                    />
                  </Card>
                </Reveal>
                <Reveal className="grid" delay={90}>
                  <WordCloudCard names={names} selected={mapSector} onSelect={setMapSector} />
                </Reveal>
              </div>

              <Reveal>
                <AreaPriceCard />
              </Reveal>

              <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
                <Reveal>
                  <BhkCard names={names} />
                </Reveal>
                <Reveal delay={90}>
                  <BhkPriceCard names={names} />
                </Reveal>
              </div>

              <Reveal>
                <DistributionCard />
              </Reveal>
            </div>
          );
        }}
      </Async>
    </>
  );
}

function SectorPicker({
  id,
  names,
  value,
  onChange,
}: {
  id: string;
  names: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-full sm:w-48">
      <label htmlFor={id} className="sr-only">
        Sector
      </label>
      <Combobox id={id} value={value} options={[OVERALL, ...names]} format={titleCase} onChange={onChange} />
    </div>
  );
}

function WordCloudCard({
  names,
  selected,
  onSelect,
}: {
  names: string[];
  selected: string | null;
  onSelect: (sector: string | null) => void;
}) {
  const query = selected ? `?sector=${encodeURIComponent(selected)}` : "";
  const cloud = useApi<WordCloudData>(`/api/analytics/wordcloud${query}`);

  let title = "Top features: all sectors";
  if (selected) {
    const fallback = !cloud.loading && cloud.data && !cloud.data.sector;
    title = `Top features: ${titleCase(selected)}${fallback ? " (showing all sectors)" : ""}`;
  }

  return (
    <Card title={title} eyebrow="Feature word cloud" icon={Cloud}>
      <div className="mb-4 [&>div]:!w-full">
        <SectorPicker
          id="cloud-sector"
          names={names}
          value={selected ?? OVERALL}
          onChange={(value) => onSelect(value === OVERALL ? null : value)}
        />
      </div>
      <Async state={cloud} height={px(460)}>
        {(data) => <WordCloudChart data={data} />}
      </Async>
    </Card>
  );
}

function WordCloudChart({ data }: { data: WordCloudData }) {
  const option = useMemo(() => {
    const rank = new Map(data.words.map((word, index) => [word.name, index]));
    return {
      ...chartBase,
      tooltip,
      series: [
        {
          type: "wordCloud",
          width: "100%",
          height: "100%",
          sizeRange: [px(11), px(42)],
          rotationRange: [0, 90],
          rotationStep: 90,
          gridSize: px(7),
          layoutAnimation: true,
          textStyle: {
            fontFamily: "Inter Variable, sans-serif",
            fontWeight: 600,
            // Gold marks the three most frequent; the rest use the darker navy steps.
            color: (item: { name: string }) => {
              const position = rank.get(item.name) ?? 0;
              return position < 3 ? "#a8843f" : NAVY_RAMP[5 - (position % 4)];
            },
          },
          emphasis: { textStyle: { color: GOLD } },
          data: data.words.length ? data.words : [{ name: "No Features Available", value: 1 }],
        },
      ],
    };
  }, [data]);

  return (
    <>
      <EChart option={option} height={px(460)} label="Word cloud of common property features" />
      <DataTable columns={["Word or phrase", "Mentions"]} rows={data.words.map((w) => [w.name, whole(w.value)])} />
    </>
  );
}

function AreaPriceCard() {
  const [type, setType] = useState("flat");
  const points = useApi<AreaPricePoint[]>(`/api/analytics/area-price?property_type=${type}`);

  return (
    <Card
      title="Area vs price"
      eyebrow="Scatter plot by bedrooms"
      icon={ScatterChart}
      actions={
        <Select aria-label="Property type" className="w-full sm:w-48" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="flat">Flat</option>
          <option value="house">House</option>
        </Select>
      }
    >
      <Async state={points} height={CHART_HEIGHT + px(60)}>
        {(data) => <AreaPriceChart points={data} />}
      </Async>
    </Card>
  );
}

function AreaPriceChart({ points }: { points: AreaPricePoint[] }) {
  const option = useMemo(() => {
    const bedrooms = points.map((point) => point.bedRoom);
    return {
      ...chartBase,
      grid: { ...grid, top: px(72) },
      tooltip: {
        ...tooltip,
        formatter: ({ value }: { value: [number, number, number, string] }) =>
          `<strong>${crore(value[1])}</strong><br/>${whole(value[0])} sqft · ${value[2]} BHK<br/>${format.encodeHTML(
            titleCase(value[3]),
          )}`,
      },
      // On its own row below the bedroom scale, so the two never collide on narrow screens.
      toolbox: { feature: { dataZoom: {}, restore: {} }, right: 4, top: px(28), itemSize: px(15), iconStyle: { borderColor: MUTED } },
      dataZoom: [
        { type: "inside", xAxisIndex: 0, filterMode: "empty", zoomOnMouseWheel: "ctrl" },
        { type: "inside", yAxisIndex: 0, filterMode: "empty", zoomOnMouseWheel: "ctrl" },
      ],
      visualMap: {
        dimension: 2,
        min: Math.min(...bedrooms),
        max: Math.max(...bedrooms),
        precision: 0,
        orient: "horizontal",
        left: 0,
        top: 0,
        itemHeight: px(110),
        itemWidth: px(12),
        text: ["More bedrooms", "Fewer"],
        textStyle: { color: MUTED, fontSize: px(12) },
        calculable: true,
        inRange: { color: NAVY_RAMP },
      },
      xAxis: axis("Built-up area (sqft)", { type: "value" }),
      yAxis: axis("Price (₹ Cr)", { type: "value" }),
      series: [
        {
          type: "scatter",
          symbolSize: px(8),
          itemStyle: { opacity: 0.85, borderColor: "#ffffff", borderWidth: 0.5 },
          emphasis: { scale: 1.8, itemStyle: { borderColor: GOLD, borderWidth: 2, opacity: 1 } },
          data: points.map((p) => [p.built_up_area, p.price, p.bedRoom, p.sector]),
        },
      ],
    };
  }, [points]);

  return <EChart option={option} height={CHART_HEIGHT + px(60)} label="Scatter plot of built-up area against price" />;
}

function BhkCard({ names }: { names: string[] }) {
  const [sector, setSector] = useState(OVERALL);
  const counts = useApi<BhkCount[]>(`/api/analytics/bhk?sector=${encodeURIComponent(sector)}`);

  return (
    <Card
      title="BHK distribution"
      eyebrow="Share of listings"
      icon={PieChart}
      actions={<SectorPicker id="pie-sector" names={names} value={sector} onChange={setSector} />}
    >
      <Async state={counts} height={CHART_HEIGHT}>
        {(data) => <BhkChart counts={data} />}
      </Async>
    </Card>
  );
}

function BhkChart({ counts }: { counts: BhkCount[] }) {
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  const option = useMemo(() => {
    // Six slices at most: rare large homes are grouped together.
    const slices = new Map<number, number>();
    counts.forEach((item) => {
      const key = Math.min(item.bedrooms, 6);
      slices.set(key, (slices.get(key) ?? 0) + item.count);
    });
    return {
      ...chartBase,
      tooltip: { ...tooltip, formatter: "<strong>{d}%</strong><br/>{b}: {c} listings" },
      legend: { bottom: 0, icon: "circle", itemWidth: px(8), itemHeight: px(8), textStyle: { color: MUTED, fontSize: px(12) } },
      series: [
        {
          type: "pie",
          radius: ["44%", "70%"],
          center: ["50%", "45%"],
          itemStyle: { borderColor: "#ffffff", borderWidth: 2, borderRadius: 4 },
          label: { formatter: "{d}%", color: MUTED, fontSize: px(12) },
          emphasis: { scaleSize: 7 },
          data: [...slices].map(([bedrooms, count]) => ({
            name: bedrooms === 6 ? "6+ BHK" : `${bedrooms} BHK`,
            value: count,
            itemStyle: { color: NAVY_RAMP[bedrooms - 1] },
          })),
        },
      ],
    };
  }, [counts]);

  return (
    <>
      <EChart option={option} height={CHART_HEIGHT} label="Pie chart of listings by number of bedrooms" />
      <DataTable
        columns={["BHK", "Listings", "Share"]}
        rows={counts.map((c) => [c.bedrooms, c.count, `${((c.count / total) * 100).toFixed(1)}%`])}
      />
    </>
  );
}

function BhkPriceCard({ names }: { names: string[] }) {
  const [sector, setSector] = useState(OVERALL);
  const boxes = useApi<BhkPrice[]>(`/api/analytics/bhk-price?sector=${encodeURIComponent(sector)}`);

  return (
    <Card
      title="BHK price comparison"
      eyebrow="Sector-wise price spread"
      icon={BoxSelect}
      actions={<SectorPicker id="box-sector" names={names} value={sector} onChange={setSector} />}
    >
      <Async state={boxes} height={CHART_HEIGHT}>
        {(data) => <BhkPriceChart boxes={data} />}
      </Async>
    </Card>
  );
}

function BhkPriceChart({ boxes }: { boxes: BhkPrice[] }) {
  const option = useMemo(
    () => ({
      ...chartBase,
      grid,
      tooltip: {
        ...tooltip,
        formatter: ({ seriesType, dataIndex, value }: { seriesType: string; dataIndex: number; value: number[] }) => {
          if (seriesType === "scatter") return `<strong>${crore(value[1])}</strong><br/>Outlier`;
          const box = boxes[dataIndex];
          return [
            `<strong>${box.bedrooms} BHK</strong> (${box.count} listings)`,
            `Upper whisker: ${crore(box.high)}`,
            `75th percentile: ${crore(box.q3)}`,
            `Median: ${crore(box.median)}`,
            `25th percentile: ${crore(box.q1)}`,
            `Lower whisker: ${crore(box.low)}`,
          ].join("<br/>");
        },
      },
      xAxis: axis("Bedrooms", { type: "category", data: boxes.map((box) => `${box.bedrooms} BHK`) }),
      yAxis: axis("Price (₹ Cr)", { type: "value" }),
      series: [
        {
          type: "boxplot",
          boxWidth: [px(12), px(48)],
          itemStyle: { color: "#dbe3f0", borderColor: NAVY, borderWidth: 1.5 },
          emphasis: { itemStyle: { borderColor: GOLD, borderWidth: 2.5 } },
          data: boxes.map((box) => [box.low, box.q1, box.median, box.q3, box.high]),
        },
        {
          type: "scatter",
          symbolSize: px(6),
          itemStyle: { color: NAVY, opacity: 0.45 },
          data: boxes.flatMap((box, index) => box.outliers.map((price) => [index, price])),
        },
      ],
    }),
    [boxes],
  );

  if (!boxes.length) {
    return (
      <p className="text-muted grid place-items-center text-sm" style={{ height: CHART_HEIGHT }}>
        No homes up to 4 BHK in this sector.
      </p>
    );
  }

  return (
    <>
      <EChart option={option} height={CHART_HEIGHT} label="Box plot of price by number of bedrooms" />
      <DataTable
        columns={["BHK", "Listings", "25th (Cr)", "Median (Cr)", "75th (Cr)"]}
        rows={boxes.map((b) => [b.bedrooms, b.count, b.q1.toFixed(2), b.median.toFixed(2), b.q3.toFixed(2)])}
      />
    </>
  );
}

function DistributionCard() {
  const distribution = useApi<PriceDistribution>("/api/analytics/price-distribution");

  return (
    <Card title="Price distribution: houses vs flats" eyebrow="Histogram and density" icon={Activity}>
      <Async state={distribution} height={CHART_HEIGHT}>
        {(data) => <DistributionChart data={data} />}
      </Async>
    </Card>
  );
}

function DistributionChart({ data }: { data: PriceDistribution }) {
  const option = useMemo(() => {
    const series = (
      [
        ["house", "House", NAVY],
        ["flat", "Flat", GOLD],
      ] as const
    ).flatMap(([key, name, color]) => [
      {
        // Histogram, drawn as steps so the two property types can overlap.
        name,
        type: "line",
        silent: true,
        symbol: "none",
        color,
        lineStyle: { width: 0 },
        areaStyle: { color, opacity: key === "house" ? 0.14 : 0.28 },
        tooltip: { show: false },
        data: data[key].bins.flatMap((bin) => [
          [bin.start, 0],
          [bin.start, bin.density],
          [bin.end, bin.density],
          [bin.end, 0],
        ]),
      },
      {
        name,
        type: "line",
        symbol: "none",
        color,
        lineStyle: { width: 2.5, color },
        triggerLineEvent: true,
        data: data[key].curve,
      },
    ]);

    return {
      ...chartBase,
      grid,
      legend: { top: 0, right: 0, data: ["House", "Flat"], textStyle: { color: MUTED, fontSize: px(12) } },
      tooltip: {
        ...tooltip,
        trigger: "item",
        triggerOn: "mousemove",
        formatter: ({ seriesName, value }: { seriesName: string; value: number[] }) =>
          `<strong>${crore(value[0])}</strong><br/>${seriesName} density ${value[1].toFixed(3)}`,
      },
      xAxis: axis("Price (₹ Cr)", { type: "value", min: 0 }),
      yAxis: axis("Density", { type: "value", nameGap: px(42) }),
      series,
    };
  }, [data]);

  const rows = (["house", "flat"] as const).flatMap((key) =>
    data[key].bins.map((bin) => [
      titleCase(key),
      `${bin.start.toFixed(2)} – ${bin.end.toFixed(2)}`,
      bin.density.toFixed(4),
    ]),
  );

  return (
    <>
      <EChart option={option} height={CHART_HEIGHT} label="Histogram and density curves of house and flat prices" />
      <DataTable columns={["Type", "Price range (Cr)", "Density"]} rows={rows} />
    </>
  );
}
