import wretch from "wretch";
import QueryStringAddon from "wretch/addons/queryString";

export const api = wretch(process.env.NEXT_PUBLIC_API_URL ?? "")
  .addon(QueryStringAddon)
  .middlewares([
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
          if (hadToken) window.location.href = "/login";
        }
        throw error;
      }),
  ]);
