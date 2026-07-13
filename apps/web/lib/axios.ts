import axios from "axios";

export const getBaseUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    // Dynamically use the current hostname (useful for LAN access like 192.168.x.x)
    return `http://${window.location.hostname}:6002`;
  }
  return "http://localhost:6002";
};

export const getSocketUrl = () => {
  const baseUrl = getBaseUrl();
  if (baseUrl.startsWith("/") && typeof window !== "undefined")
    return window.location.origin;
  return baseUrl;
};

export const api = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== "undefined") {
        // Clear zustand store
        const { useAuthStore } = await import("./auth-store");
        useAuthStore.getState().clearAuth();

        // Clear http-only cookie via API
        await axios
          .post(`${getBaseUrl()}/auth/logout`, {}, { withCredentials: true })
          .catch(() => {});

        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  },
);
