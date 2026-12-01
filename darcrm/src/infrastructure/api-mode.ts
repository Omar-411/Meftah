export type ApiMode = "mock" | "http";

let warned = false;

/**
 * "http" talks to the real backend (API_BASE_URL); anything else runs the in-memory demo.
 * Tolerates the usual typos in hosting dashboards: case, spaces, surrounding quotes.
 */
export function apiMode(): ApiMode {
  const raw = (process.env.API_MODE ?? "").trim().replace(/^["']|["']$/g, "").toLowerCase();
  const mode: ApiMode = raw === "http" ? "http" : "mock";
  // A hosted deployment in demo mode is almost always a missing variable: say so in the logs.
  if (mode === "mock" && process.env.VERCEL && !warned) {
    warned = true;
    console.warn(
      `[DarCRM] API_MODE vaut "${process.env.API_MODE ?? ""}" : le site tourne en MODE DÉMO (données fictives, comptes de démonstration). ` +
        "Définissez API_MODE=http et API_BASE_URL dans Vercel (environnement Production), puis redéployez.",
    );
  }
  return mode;
}

export const isDemoMode = () => apiMode() === "mock";
