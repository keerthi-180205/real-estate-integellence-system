import { Calculator, CheckCircle2, ClipboardList, Loader2, SlidersHorizontal, Sparkles } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { request, useApi, type Options, type Prediction } from "../api";
import Combobox from "../components/Combobox";
import { Async, ErrorNote, Field, PageHeader, Select } from "../components/ui";
import { crore, titleCase, whole } from "../format";
import { useCountUp } from "../hooks";

// Above this price the range contains the actual price noticeably less often.
const LUXURY_CR = 5;

export default function Predict() {
  const options = useApi<Options>("/api/options");

  return (
    <>
      <PageHeader icon={Calculator} title="House Price Prediction">
        Estimate property values in Gurgaon using machine learning.
      </PageHeader>
      <Async state={options} height={560}>
        {(data) => <PredictionForm options={data} />}
      </Async>
    </>
  );
}

type SelectField =
  | "bedrooms"
  | "bathrooms"
  | "balconies"
  | "property_age"
  | "furnishing"
  | "luxury_category"
  | "floor_category";

function FormSection({ icon: Icon, title, children }: { icon: typeof ClipboardList; title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 p-5 sm:p-6">
      <legend className="float-left mb-5 flex w-full items-center gap-3">
        <span className="bg-page text-navy grid size-9 place-items-center rounded-lg">
          <Icon className="size-4.5" aria-hidden />
        </span>
        <span className="text-navy text-base font-semibold">{title}</span>
        <span className="bg-line h-px flex-1" aria-hidden />
      </legend>
      <div className="clear-both grid gap-x-4 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </fieldset>
  );
}

function PredictionForm({ options }: { options: Options }) {
  const pick = <T,>(values: T[], preferred: T) => (values.includes(preferred) ? preferred : values[0]);

  const [form, setForm] = useState({
    property_type: pick(options.property_type, "flat"),
    sector: options.sector[0],
    bedrooms: pick(options.bedrooms, 2),
    bathrooms: pick(options.bathrooms, 2),
    balconies: pick(options.balconies, "2"),
    property_age: pick(options.property_age, "New Property"),
    built_up_area: "",
    servant_room: false,
    store_room: false,
    furnishing: pick(options.furnishing, "unfurnished"),
    luxury_category: pick(options.luxury_category, "Low"),
    floor_category: pick(options.floor_category, "Low Floor"),
  });
  const [result, setResult] = useState<Prediction>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    // An estimate only applies to the inputs that produced it.
    setResult(undefined);
    setError(undefined);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    // On narrow screens the result sits below the form, so bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      panel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    try {
      setResult(
        await request<Prediction>("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, built_up_area: Number(form.built_up_area) }),
        }),
      );
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const select = (key: SelectField, label: string) => (
    <Field label={label} htmlFor={key}>
      <Select
        id={key}
        value={String(form[key])}
        onChange={(event) => {
          // Map the string from the DOM back to the original number or text option.
          const chosen = options[key].find((option) => String(option) === event.target.value)!;
          update(key, chosen);
        }}
      >
        {options[key].map((option) => (
          <option key={String(option)} value={String(option)}>
            {titleCase(String(option))}
          </option>
        ))}
      </Select>
    </Field>
  );

  const toggle = (key: "servant_room" | "store_room", label: string) => (
    <div>
      <span className="text-ink mb-1.5 block text-[0.8125rem] font-medium">{label}</span>
      <label className="control has-focus-visible:ring-navy/10 flex cursor-pointer items-center justify-between has-focus-visible:ring-4">
        <span className={form[key] ? "text-ink font-medium" : "text-muted"}>{form[key] ? "Yes" : "No"}</span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          className="peer sr-only"
          checked={form[key]}
          onChange={(event) => update(key, event.target.checked)}
        />
        <span
          aria-hidden
          className="bg-line peer-checked:bg-success relative h-6 w-11 rounded-full transition-colors duration-200 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:duration-200 peer-checked:after:translate-x-5"
        />
      </label>
    </div>
  );

  const area = Number(form.built_up_area);
  const { min, max } = options.built_up_area;
  const unusualArea = form.built_up_area !== "" && (area < min || area > max);

  const summary = [
    ["Property type", titleCase(form.property_type)],
    ["Sector", titleCase(form.sector)],
    ["Bedrooms / Bathrooms", `${form.bedrooms} / ${form.bathrooms}`],
    ["Balconies", form.balconies],
    ["Built-up area", form.built_up_area ? `${whole(area)} sqft` : "Not entered"],
    ["Property age", titleCase(form.property_age)],
    ["Furnishing", titleCase(form.furnishing)],
    ["Luxury / Floor", `${form.luxury_category} / ${form.floor_category}`],
    ["Servant / Store room", `${form.servant_room ? "Yes" : "No"} / ${form.store_room ? "Yes" : "No"}`],
  ];

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <form onSubmit={submit} onChange={() => setError(undefined)} className="card divide-line divide-y">
        <FormSection icon={ClipboardList} title="Property Details">
          <div>
            <span id="type-label" className="text-ink mb-1.5 block text-[0.8125rem] font-medium">
              Property type
            </span>
            <div role="radiogroup" aria-labelledby="type-label" className="bg-page border-line relative flex h-11 rounded-lg border p-1">
              <span
                aria-hidden
                className="bg-navy absolute inset-y-1 left-1 rounded-md shadow-sm transition-transform duration-300 ease-out"
                style={{
                  width: `calc((100% - 0.5rem) / ${options.property_type.length})`,
                  transform: `translateX(${options.property_type.indexOf(form.property_type) * 100}%)`,
                }}
              />
              {options.property_type.map((type) => (
                <label
                  key={type}
                  className={`relative grid flex-1 cursor-pointer place-items-center rounded-md text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-gold ${
                    form.property_type === type ? "text-white" : "text-muted hover:text-navy"
                  }`}
                >
                  <input
                    type="radio"
                    name="property_type"
                    className="sr-only"
                    checked={form.property_type === type}
                    onChange={() => update("property_type", type)}
                  />
                  {titleCase(type)}
                </label>
              ))}
            </div>
          </div>

          <Field label="Sector" htmlFor="sector">
            <Combobox
              id="sector"
              value={form.sector}
              options={options.sector}
              format={titleCase}
              onChange={(sector) => update("sector", sector)}
            />
          </Field>

          {select("bedrooms", "Bedrooms")}
          {select("bathrooms", "Bathrooms")}
          {select("balconies", "Balconies")}

          <Field label="Built-up area" htmlFor="built_up_area">
            <div className="relative">
              <input
                id="built_up_area"
                type="number"
                inputMode="decimal"
                className="control pr-14"
                required
                min={1}
                max={100000}
                step="any"
                placeholder="e.g. 1500"
                value={form.built_up_area}
                onChange={(event) => update("built_up_area", event.target.value)}
              />
              <span className="text-muted pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium">
                sqft
              </span>
            </div>
            {unusualArea && (
              <p className="pop mt-1.5 text-xs text-amber-700">
                The model has only seen {whole(min)} to {whole(max)} sqft, so this estimate is less reliable.
              </p>
            )}
          </Field>
        </FormSection>

        <FormSection icon={SlidersHorizontal} title="Additional Features">
          {select("property_age", "Property age")}
          {select("furnishing", "Furnishing type")}
          {select("luxury_category", "Luxury category")}
          {select("floor_category", "Floor category")}
          {toggle("servant_room", "Servant room")}
          {toggle("store_room", "Store room")}
        </FormSection>

        <div className="p-5 sm:px-6">
          <button type="submit" className="btn-primary h-12 w-full" disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="text-gold size-4" aria-hidden />
            )}
            {busy ? "Predicting…" : "Predict price"}
          </button>
        </div>
      </form>

      <div ref={panel} className="scroll-mt-32 lg:sticky lg:top-21" aria-live="polite">
        <section className="bg-navy-deep shadow-lift relative overflow-hidden rounded-xl text-white">
          <div className="grid-lines absolute inset-0" aria-hidden />
          <div className="relative">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <h2 className="text-base font-semibold !text-white">Prediction result</h2>
              <span
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  result ? "bg-success text-white" : "bg-white/10 text-slate-300"
                }`}
              >
                {result && <CheckCircle2 className="size-3.5" aria-hidden />}
                {result ? "Estimate ready" : busy ? "Calculating" : "Awaiting input"}
              </span>
            </div>

            <div className="min-h-56 px-6 py-6">
              {error && <ErrorNote message={error} />}
              {busy && (
                <div role="status" aria-label="Calculating the estimate" className="grid gap-4">
                  <div className="h-3 w-32 animate-pulse rounded bg-white/15" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-white/15" />
                  <div className="h-2 w-full animate-pulse rounded-full bg-white/15" />
                  <div className="h-16 w-full animate-pulse rounded-lg bg-white/10" />
                </div>
              )}
              {!busy && result && <Result key={result.price_cr} result={result} />}
              {!busy && !result && !error && (
                <div className="pop grid place-items-center gap-3 py-6 text-center">
                  <span className="text-gold border-gold/40 grid size-14 place-items-center rounded-xl border bg-white/5">
                    <Calculator className="size-6" aria-hidden />
                  </span>
                  <p className="font-semibold">Your estimate will appear here</p>
                  <p className="max-w-60 text-sm text-slate-400">
                    Complete the property details and select “Predict price”.
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 px-6 py-5">
              <p className="eyebrow !text-slate-400">Your selection</p>
              <dl className="mt-3 grid gap-2 text-[0.8125rem]">
                {summary.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-slate-400">{label}</dt>
                    <dd className="text-right font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Result({ result }: { result: Prediction }) {
  const low = useCountUp(result.low_cr);
  const high = useCountUp(result.high_cr);
  const estimate = useCountUp(result.price_cr);
  const position = ((result.price_cr - result.low_cr) / (result.high_cr - result.low_cr || 1)) * 100;

  return (
    <div className="enter">
      <p className="eyebrow !text-slate-400">Estimated price range</p>
      <p className="sr-only">
        {crore(result.low_cr)} to {crore(result.high_cr)}
      </p>
      <p aria-hidden className="mt-2 flex flex-wrap items-baseline gap-x-2 text-3xl font-bold tracking-tight tabular-nums">
        <span className="whitespace-nowrap">{crore(low)}</span>
        <span className="text-slate-500">–</span>
        <span className="whitespace-nowrap">{crore(high)}</span>
      </p>

      {/* The estimate's position inside the range. */}
      <div className="mt-7" aria-hidden>
        <div className="relative h-2 rounded-full bg-white/10">
          <div className="bg-gold/45 absolute inset-0 origin-left rounded-full" />
          <span
            className="border-navy-deep bg-gold absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 shadow-lg transition-[left] duration-700 ease-out"
            style={{ left: `${(position * estimate) / (result.price_cr || 1)}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between text-xs text-slate-400 tabular-nums">
          <span>Low {crore(result.low_cr)}</span>
          <span>High {crore(result.high_cr)}</span>
        </div>
      </div>

      <div className="border-gold/35 mt-6 flex items-center justify-between gap-4 rounded-lg border bg-white/5 px-4 py-3.5">
        <div>
          <p className="text-sm font-medium">Model estimate</p>
          <p className="text-xs text-slate-400">Most likely single price</p>
        </div>
        <p className="sr-only">{crore(result.price_cr)}</p>
        <p aria-hidden className="text-gold text-2xl font-bold whitespace-nowrap tabular-nums">
          {crore(estimate)}
        </p>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-400">
        The range aims to contain the actual price {Math.round(result.range_level * 100)}% of the time, and did so for{" "}
        {Math.round(result.test_coverage * 100)}% of test listings.
        {result.price_cr >= LUXURY_CR && " It is less reliable for homes this expensive."}
      </p>
    </div>
  );
}
