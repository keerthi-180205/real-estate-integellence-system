import * as echarts from "echarts";
import "echarts-wordcloud";
import { useEffect, useRef } from "react";

interface Props {
  option: echarts.EChartsCoreOption;
  label: string;
  height?: number;
}

export default function EChart({ option, label, height = 360 }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts>(null);

  useEffect(() => {
    const instance = echarts.init(element.current);
    chart.current = instance;

    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(element.current!);

    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    chart.current?.setOption(option, true);
  }, [option]);

  return <div ref={element} role="img" aria-label={label} style={{ height }} />;
}
