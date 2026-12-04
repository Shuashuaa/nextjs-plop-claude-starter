import wretch from "wretch";
import QueryStringAddon from "wretch/addons/queryString";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export const api = wretch(API_URL)
  .addon(QueryStringAddon)
  .middlewares([
    // Config guard: fail fast with an actionable message when the API base URL
    // is missing. Without it, requests resolve to relative paths (e.g. /users)
    // and hit the Next.js dev server, which returns a 404 HTML page instead of
    // JSON — surfacing as an unreadable HTML dump in the UI.
    (next) => async (url, opts) => {
      if (!/^https?:\/\//.test(API_URL)) {
        throw new Error(
          `NEXT_PUBLIC_API_URL is not a valid base URL (got "${API_URL}"). ` +
            "Set it in .env.local to an absolute http(s) URL " +
            "(e.g. NEXT_PUBLIC_API_URL=https://your-backend.com) and restart the dev server."
        );
      }
      const res = await next(url, opts);
      // URL is set but the endpoint returned an HTML page, not JSON — usually a
      // wrong base URL or a path that doesn't exist on the backend.
      if (!res.ok && res.headers.get("content-type")?.includes("text/html")) {
        throw new Error(
          `API returned an HTML page (status ${res.status}) from "${url}". ` +
            "Check NEXT_PUBLIC_API_URL points to a JSON API, not a web page."
        );
      }
      return res;
    },

    // Auth: attach token from localStorage to every request
    (next) => (url, opts) => {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      return next(url, {
        ...opts,
        headers: {
          ...opts.headers,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    },

    // Reactive 401 logout: clear auth state and redirect to /login
    (next) => (url, opts) =>
      next(url, opts).catch((error: { status?: number }) => {
        if (error?.status === 401 && typeof window !== "undefined") {
          const hadToken = !!localStorage.getItem("token");
          localStorage.removeItem("token");
          if (hadToken) {
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Wretch middleware runs outside React (no router); a full reload is intended so cached query data from the expired session is dropped.
            window.location.href = "/login";
          }
        }
        throw error;
      }),
  ]);
