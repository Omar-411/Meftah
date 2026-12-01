/** Where the login page really lives in the app. */
export const LOGIN_ROUTE = "/connexion";

/**
 * The address staff type to reach the login page. Set STAFF_LOGIN_PATH (e.g. "/nb-acces-7f3k") to keep it private:
 * the proxy then serves the login page there and answers 404 on /connexion, and nothing on the site links to it.
 * Unset (local development), the login page stays at /connexion.
 */
export function staffLoginPath(): string {
  const raw = process.env.STAFF_LOGIN_PATH?.trim() ?? "";
  const valid = /^\/[A-Za-z0-9._~-]{6,}$/.test(raw);
  return valid ? raw : LOGIN_ROUTE;
}

export const isLoginHidden = () => staffLoginPath() !== LOGIN_ROUTE;
