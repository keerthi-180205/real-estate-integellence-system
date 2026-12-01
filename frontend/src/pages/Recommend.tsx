import { Compass, GitCompareArrows, ListChecks, Loader2, MapPin, Search, SearchX, Target } from "lucide-react";
import { useState, type FormEvent } from "react";
import { request, useApi, type Apartment } from "../api";
import Combobox from "../components/Combobox";
import { Async, Card, ErrorNote, Field, PageHeader } from "../components/ui";

// The dataset stores 54,000 m where an apartment has no recorded distance to a landmark.
const PLACEHOLDER_KM = 54;

export default function Recommend() {
  const locations = useApi<string[]>("/api/recommend/locations");

  return (
    <>
      <PageHeader icon={Compass} title="Apartment Recommender System">
        Discover the five most geographically close and similar properties.
      </PageHeader>
      <Async state={locations} height={480}>
        {(data) => <Recommender locations={data} />}
      </Async>
    </>
  );
}

interface Results {
  id: number;
  location: string;
  apartments: Apartment[];
}

function Recommender({ locations }: { locations: string[] }) {
  const [location, setLocation] = useState(locations[0]);
  const [radius, setRadius] = useState("5");
  const [results, setResults] = useState<Results>();
  const [selected, setSelected] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const search = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const query = new URLSearchParams({ location, radius_km: radius });
      const apartments = await request<Apartment[]>(`/api/recommend/nearby?${query}`);
      setResults({ id: Date.now(), location, apartments });
      setSelected(apartments[0]?.name ?? "");
    } catch (failure) {
      setResults(undefined);
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const found = results && results.apartments.length > 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)]">
      <div className="relative grid grid-cols-[minmax(0,1fr)] gap-5 focus-within:z-20">
        <Card title="Search area" eyebrow="Step 1" icon={Search}>
          <form onSubmit={search} className="grid gap-4">
            <Field label="Location" htmlFor="location">
              <Combobox id="location" value={location} options={locations} onChange={setLocation} />
            </Field>
            <Field label="Radius" htmlFor="radius">
              <div className="relative">
                <input
                  id="radius"
                  type="number"
                  className="control pr-12"
                  required
                  min={0}
                  step="any"
                  value={radius}
                  onChange={(event) => setRadius(event.target.value)}
                />
                <span className="text-muted pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-medium">
                  km
                </span>
              </div>
            </Field>
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
              {busy ? "Searching…" : "Search"}
            </button>
          </form>
        </Card>

        {error && <ErrorNote message={error} />}

        {found && (
          <div key={results.id} className="enter">
            <Card
              title="Nearby apartments"
              eyebrow={`Within range of ${results.location}`}
              icon={MapPin}
              actions={
                <span className="bg-page text-navy rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums">
                  {results.apartments.length} found
                </span>
              }
            >
              <ul className="-m-2 max-h-96 overflow-auto p-0.5">
                {results.apartments.map((apartment) => {
                  const active = apartment.name === selected;
                  return (
                    <li key={apartment.name}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelected(apartment.name)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border-l-3 px-3 py-2.5 text-left text-sm transition-all duration-200 ${
                          active ? "border-gold bg-page text-navy font-semibold" : "hover:bg-page/70 border-transparent hover:pl-4"
                        }`}
                      >
                        <span>{apartment.name}</span>
                        <Distance km={apartment.distance_km} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {results.apartments.some((a) => a.distance_km === PLACEHOLDER_KM) && <PlaceholderNote />}
            </Card>
          </div>
        )}
      </div>

      {found ? (
        // A new key clears the recommendations whenever a new search is made.
        <Similar key={results.id} results={results} selected={selected} onSelect={setSelected} />
      ) : results ? (
        <div role="status" className="card enter grid place-items-center gap-3 px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <SearchX className="size-6" aria-hidden />
          </span>
          <p className="text-navy font-semibold">No apartments found within the selected radius.</p>
          <p className="text-muted text-sm">Try a larger radius or a different location.</p>
        </div>
      ) : (
        <HowItWorks />
      )}
    </div>
  );
}

const STEPS = [
  { icon: Search, title: "Search an area", text: "Choose a location and a radius to list the apartments around it." },
  { icon: Target, title: "Pick an apartment", text: "Select one of the results as the apartment to compare against." },
  { icon: ListChecks, title: "Compare the top five", text: "See the most similar apartments and how far each is from your location." },
];

function HowItWorks() {
  return (
    <section className="card">
      <div className="border-line border-b px-6 py-5">
        <p className="eyebrow">Recommendations</p>
        <h2 className="mt-1 text-lg font-semibold">Your top five will appear here</h2>
        <p className="text-muted mt-1 text-sm">
          Similarity is the Euclidean distance between apartments’ distances to surrounding landmarks.
        </p>
      </div>
      <ol className="grid gap-3 p-6">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="enter border-line hover:border-navy/25 hover:bg-page/50 flex items-center gap-4 rounded-lg border p-4 transition-colors duration-300"
            style={{ animationDelay: `${120 + index * 100}ms` }}
          >
            <span className="bg-navy text-gold grid size-11 shrink-0 place-items-center rounded-lg">
              <step.icon className="size-5" aria-hidden />
            </span>
            <div>
              <h3 className="text-sm font-semibold">{step.title}</h3>
              <p className="text-muted mt-0.5 text-sm">{step.text}</p>
            </div>
            <span className="text-line ml-auto hidden text-3xl font-bold sm:block" aria-hidden>
              {index + 1}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Distance({ km }: { km: number }) {
  return (
    <span className="text-muted shrink-0 text-xs font-medium tabular-nums">
      {km} km{km === PLACEHOLDER_KM && "*"}
    </span>
  );
}

function PlaceholderNote() {
  return (
    <p className="text-muted mt-3 text-xs">
      * {PLACEHOLDER_KM} km is the dataset’s placeholder where no distance was recorded.
    </p>
  );
}

function Similar({ results, selected, onSelect }: { results: Results; selected: string; onSelect: (name: string) => void }) {
  const names = results.apartments.map((apartment) => apartment.name);
  const [similar, setSimilar] = useState<{ to: string; apartments: Apartment[] }>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const rank = names.indexOf(selected);
  const current = results.apartments[rank];

  const find = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const query = new URLSearchParams({ apartment: selected, location: results.location });
      const apartments = await request<Apartment[]>(`/api/recommend/similar?${query}`);
      setSimilar({ to: selected, apartments });
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const measured = similar?.apartments.map((a) => a.distance_km).filter((km) => km !== PLACEHOLDER_KM) ?? [];
  const farthest = Math.max(...measured, 0);

  return (
    <div className="enter grid grid-cols-[minmax(0,1fr)] gap-5">
      <Card title="Find similar apartments" eyebrow="Step 2" icon={Target}>
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Field label="Select an apartment from the results" htmlFor="apartment">
            <Combobox id="apartment" value={selected} options={names} onChange={onSelect} />
          </Field>
          <button type="button" className="btn-primary" onClick={find} disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <GitCompareArrows className="text-gold size-4" aria-hidden />
            )}
            {busy ? "Finding…" : "Find Similar"}
          </button>
        </div>

        {current && (
          <div key={current.name} className="pop bg-navy-deep relative mt-5 overflow-hidden rounded-lg text-white">
            <div className="grid-lines absolute inset-0" aria-hidden />
            <div className="relative flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="eyebrow !text-gold">Selected apartment</p>
                <p className="mt-1.5 text-lg font-semibold">{current.name}</p>
                <p className="mt-0.5 text-sm text-slate-400">
                  Number {rank + 1} of {names.length} by distance from {results.location}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold tabular-nums">
                  {current.distance_km} km{current.distance_km === PLACEHOLDER_KM && "*"}
                </p>
                <p className="text-xs text-slate-400">from {results.location}</p>
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card
        title="Top 5 recommendations"
        eyebrow={similar ? `Most similar to ${similar.to}` : "Most similar apartments"}
        icon={ListChecks}
      >
        <div aria-live="polite">
          {error && <ErrorNote message={error} />}
          {busy ? (
            <div role="status" aria-label="Finding similar apartments" className="grid gap-2">
              {[0, 1, 2, 3, 4].map((row) => (
                <div key={row} className="skeleton h-14" />
              ))}
            </div>
          ) : similar ? (
            <>
              <table className="w-full table-fixed text-left text-sm">
                <thead>
                  <tr className="eyebrow border-line border-b">
                    <th className="w-14 pb-2.5 font-semibold">Rank</th>
                    <th className="pb-2.5 font-semibold">Apartment</th>
                    <th className="w-[42%] pb-2.5 text-right font-semibold sm:w-[45%]">
                      Distance from {results.location}
                    </th>
                  </tr>
                </thead>
                <tbody key={similar.to}>
                  {similar.apartments.map((apartment, index) => {
                    const placeholder = apartment.distance_km === PLACEHOLDER_KM;
                    return (
                      <tr
                        key={apartment.name}
                        className="enter border-line hover:bg-page/70 border-b transition-colors last:border-0"
                        style={{ animationDelay: `${index * 80}ms` }}
                      >
                        <td className="py-3">
                          <span
                            className={`grid size-8 place-items-center rounded-lg text-xs font-bold ${
                              index === 0 ? "bg-gold text-navy-deep" : "bg-page text-navy"
                            }`}
                          >
                            {index + 1}
                          </span>
                        </td>
                        <td className="text-navy py-3 pr-3 font-medium">{apartment.name}</td>
                        <td className="py-3">
                          <div className="flex items-center justify-end gap-3">
                            <div className="bg-page hidden h-1.5 flex-1 overflow-hidden rounded-full sm:block" aria-hidden>
                              {!placeholder && (
                                <div
                                  className="bg-navy h-full rounded-full"
                                  style={{ width: `${Math.max((apartment.distance_km / (farthest || 1)) * 100, 3)}%` }}
                                />
                              )}
                            </div>
                            <span className={`w-16 text-right font-semibold tabular-nums ${placeholder ? "text-muted" : ""}`}>
                              {apartment.distance_km} km{placeholder && "*"}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {similar.apartments.some((a) => a.distance_km === PLACEHOLDER_KM) && <PlaceholderNote />}
            </>
          ) : (
            !error && (
              <div className="text-muted grid place-items-center gap-3 py-10 text-center text-sm">
                <span className="bg-page text-navy grid size-12 place-items-center rounded-xl">
                  <GitCompareArrows className="size-5" aria-hidden />
                </span>
                Select “Find Similar” to compare apartments with {selected}.
              </div>
            )
          )}
        </div>
      </Card>
    </div>
  );
}
