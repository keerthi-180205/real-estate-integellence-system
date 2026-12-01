import { ArrowRight, BarChart3, Calculator, Check, Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { Reveal } from "../components/ui";

const FEATURES = [
  {
    to: "/predict",
    icon: Calculator,
    title: "Price Prediction",
    text: "Estimate a price range for a property from its location, size and features.",
    points: ["12 property inputs", "Calibrated price range", "Single model estimate"],
    action: "Estimate a price",
    method: "An XGBoost model using target-encoded sectors and their coordinates, with a calibrated price range.",
  },
  {
    to: "/analytics",
    icon: BarChart3,
    title: "Analytics Dashboard",
    text: "Read the market through an interactive sector map and five supporting charts.",
    points: ["Price map with sector selection", "Feature word clouds", "Price, area and BHK comparisons"],
    action: "Open the dashboard",
    method: "Aggregated directly from the Gurgaon listings data that ships with the project.",
  },
  {
    to: "/recommend",
    icon: Compass,
    title: "Apartment Recommender",
    text: "Search around a landmark, then compare the five most similar apartments.",
    points: ["Radius search by landmark", "Top 5 similar apartments", "Distance from your location"],
    action: "Find similar apartments",
    method: "Euclidean distance between each apartment's distances to surrounding landmarks.",
  },
];

const SUMMARY = [
  { value: "12", label: "Inputs to the price model" },
  { value: "6", label: "Analytics views" },
  { value: "Top 5", label: "Similar apartments" },
];

export default function Home() {
  return (
    <div className="grid gap-8">
      <section className="bg-navy-deep relative overflow-hidden rounded-xl text-white">
        <div className="grid-lines absolute inset-0" aria-hidden />
        <div className="relative grid gap-8 px-6 py-10 sm:px-10 lg:grid-cols-[1.5fr_1fr] lg:items-center lg:py-14">
          <div>
            <p className="eyebrow !text-gold">Machine learning · Market analytics</p>
            <h1 className="mt-3 max-w-xl text-3xl leading-tight font-bold !text-white sm:text-4xl">
              Data-driven property intelligence for Gurgaon
            </h1>
            <p className="mt-4 max-w-lg text-slate-300">
              Predict prices, study sector-level patterns and compare similarly located apartments in one workspace.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/predict" className="btn-gold">
                Estimate a price
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link to="/analytics" className="btn border border-white/25 text-white hover:border-white/50 hover:bg-white/5">
                Explore analytics
              </Link>
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {SUMMARY.map((item, index) => (
              <div
                key={item.label}
                className="enter hover:border-gold/60 flex flex-col-reverse justify-end gap-1 rounded-lg border border-white/12 bg-white/5 px-5 py-4 transition-colors duration-300 lg:flex-row-reverse lg:items-center lg:justify-between"
                style={{ animationDelay: `${150 + index * 100}ms` }}
              >
                <dt className="text-sm text-slate-300">{item.label}</dt>
                <dd className="text-gold text-2xl font-bold tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        {FEATURES.map((feature, index) => (
          <Reveal key={feature.to} delay={index * 90} className="h-full">
            <Link
              to={feature.to}
              className="card group hover:border-navy/25 flex h-full flex-col p-6 !transition-all hover:-translate-y-1"
            >
              <span className="bg-page text-navy group-hover:bg-navy group-hover:text-gold grid size-11 place-items-center rounded-lg transition-colors duration-300">
                <feature.icon className="size-5" aria-hidden />
              </span>
              <h2 className="mt-4 text-lg font-semibold">{feature.title}</h2>
              <p className="text-muted mt-2 text-sm">{feature.text}</p>
              <ul className="border-line mt-5 grid gap-2.5 border-t pt-5 text-sm">
                {feature.points.map((point) => (
                  <li key={point} className="flex items-center gap-2.5">
                    <Check className="text-success size-4 shrink-0" aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>
              <span className="text-navy mt-auto flex items-center gap-2 pt-6 text-sm font-semibold">
                {feature.action}
                <ArrowRight className="text-gold size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          </Reveal>
        ))}
      </div>

      <Reveal>
        <section className="card">
          <div className="border-line border-b px-6 py-4">
            <h2 className="text-base font-semibold">How each result is produced</h2>
          </div>
          <div className="divide-line grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
            {FEATURES.map((feature, index) => (
              <div key={feature.to} className="flex gap-4 p-6">
                <span className="text-gold text-sm font-bold tabular-nums">0{index + 1}</span>
                <div>
                  <h3 className="text-sm font-semibold">{feature.title}</h3>
                  <p className="text-muted mt-1.5 text-sm">{feature.method}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </Reveal>
    </div>
  );
}
