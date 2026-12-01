import { BarChart3, Calculator, Compass } from "lucide-react";
import { lazy, StrictMode, Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import Logo from "./components/Logo";
import { Skeleton } from "./components/ui";
import "./index.css";
import Home from "./pages/Home";
import Predict from "./pages/Predict";
import Recommend from "./pages/Recommend";

// The charts and map are large, so they load only when the dashboard is opened.
const Analytics = lazy(() => import("./pages/Analytics"));

const LINKS = [
  { to: "/predict", label: "Price Prediction", icon: Calculator },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/recommend", label: "Recommender", icon: Compass },
];

function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    // Braces matter: newer browsers return a Promise from scrollTo, and React
    // would try to call whatever an effect returns as its cleanup function.
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Above Leaflet's controls, which use z-index 1000 inside their own isolated box. */}
      <header className="border-line sticky top-0 z-40 border-b bg-white/95 backdrop-blur">
        <nav className="shell flex flex-col sm:h-16 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="group flex items-center gap-3 py-3 sm:py-0">
            <Logo className="size-9 transition-transform duration-300 group-hover:scale-105" />
            <span className="text-navy text-[0.95rem] font-bold tracking-tight">Gurgaon Real Estate Hub</span>
          </Link>
          <div className="grid grid-cols-3 gap-1 sm:flex sm:h-full">
            {LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `group relative flex items-center justify-center gap-2 px-1 py-3 text-xs font-medium whitespace-nowrap transition-colors sm:px-4 sm:py-0 sm:text-sm ${
                    isActive ? "text-navy font-semibold" : "text-muted hover:text-navy"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="hidden size-4 min-[420px]:block" aria-hidden />
                    {label}
                    <span
                      aria-hidden
                      className={`bg-gold absolute inset-x-2 bottom-0 h-0.5 origin-center rounded-full transition-transform duration-300 ${
                        isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"
                      }`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main className="shell flex-1 py-6 sm:py-8">
        <div key={pathname} className="enter">
          <Suspense fallback={<Skeleton height={520} />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/predict" element={<Predict />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/recommend" element={<Recommend />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </div>
      </main>

      <footer className="border-line border-t bg-white">
        <div className="shell text-muted flex flex-col gap-2 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2">
            <Logo className="size-5" />
            Gurgaon Real Estate Hub
          </span>
          <span>Prices are model estimates, not formal valuations.</span>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
