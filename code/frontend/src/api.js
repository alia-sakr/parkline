import axios from "axios";

// Backend address: set VITE_API_URL when deploying; falls back to local development.
export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

const api = axios.create({ baseURL: API_URL });

// Send the login token with every request.
api.interceptors.request.use((config) => {
  try {
    const user = JSON.parse(localStorage.getItem("parklinkUser") || "null");
    if (user?.token) config.headers.Authorization = `Bearer ${user.token}`;
  } catch {
    /* ignore unreadable storage */
  }
  return config;
});

// If the token is missing or expired, log out and go to the login page.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = String(error.config?.url || "");
    if (error.response?.status === 401 && !url.includes("/api/auth/")) {
      localStorage.removeItem("parklinkUser");
      if (!window.location.pathname.startsWith("/login")) window.location.assign("/login");
    }
    return Promise.reject(error);
  }
);

export default api;
