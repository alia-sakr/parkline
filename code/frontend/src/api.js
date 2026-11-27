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
      clearUser();
      if (!window.location.pathname.startsWith("/login")) window.location.assign("/login");
    }
    return Promise.reject(error);
  }
);

const STORAGE_KEY = "parklinkUser";
const AUTH_EVENT = "parkline-auth";

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

// Save the logged-in user and tell the app (sidebar, demo banner) to refresh.
export function saveUser(user, token) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...user, token }));
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearUser() {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function onAuthChange(callback) {
  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export default api;
