import { AlertTriangle, ChevronDown, Table2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type SelectHTMLAttributes } from "react";

export function PageHeader({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <header className="mb-6 flex items-start gap-4">
      <span className="bg-navy text-gold shadow-card hidden size-12 shrink-0 place-items-center rounded-xl sm:grid">
        <Icon className="size-6" aria-hidden />
      </span>
      <div>
        <h1 className="text-2xl font-bold sm:text-[1.75rem]">{title}</h1>
        <p className="text-muted mt-1 text-sm sm:text-base">{children}</p>
      </div>
    </header>
  );
}

interface CardProps {
  title?: string;
  eyebrow?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({ title, eyebrow, icon: Icon, actions, className = "", children }: CardProps) {
  return (
    <section className={`card flex flex-col ${className}`}>
      {title && (
        <div className="border-line flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <span className="bg-page text-navy grid size-9 shrink-0 place-items-center rounded-lg">
                <Icon className="size-4.5" aria-hidden />
              </span>
            )}
            <div className="min-w-0">
              {eyebrow && <p className="eyebrow">{eyebrow}</p>}
              <h2 className="text-base font-semibold">{title}</h2>
            </div>
          </div>
          {actions}
        </div>
      )}
      <div className="flex-1 p-5">{children}</div>
    </section>
  );
}

/** Fades its content in the first time it scrolls into view. */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const element = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -40px 0px" },
    );
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={element}
      className={`reveal relative focus-within:z-20 ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

export function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="text-ink mb-1.5 block text-[0.8125rem] font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={`relative ${className}`}>
      <select {...props} className="control cursor-pointer appearance-none pr-9" />
      <ChevronDown className="text-muted pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" aria-hidden />
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="pop flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

export function Skeleton({ height }: { height: number }) {
  return (
    <div role="status" aria-label="Loading">
      <div className="skeleton" style={{ height }} />
    </div>
  );
}

/** Handles the loading and error states of a request, dimming old data during a refresh. */
export function Async<T>({
  state,
  height = 240,
  children,
}: {
  state: { data?: T; error?: string; loading: boolean };
  height?: number;
  children: (data: T) => ReactNode;
}) {
  if (state.error) return <ErrorNote message={state.error} />;
  if (state.data === undefined) return <Skeleton height={height} />;
  return (
    <div className={`transition-opacity duration-300 ${state.loading ? "opacity-40" : ""}`}>{children(state.data)}</div>
  );
}

export function DataTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <details className="group mt-3 text-sm">
      <summary className="text-muted hover:text-navy inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium transition-colors">
        <Table2 className="size-3.5" aria-hidden />
        View as table
        <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pop border-line mt-2 max-h-64 overflow-auto rounded-lg border">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="bg-page text-navy sticky top-0">
            <tr>
              {columns.map((column) => (
                <th key={column} className="px-3 py-2 font-semibold">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-line hover:bg-page/60 border-t">
                {row.map((cell, position) => (
                  <td key={position} className="px-3 py-1.5">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
