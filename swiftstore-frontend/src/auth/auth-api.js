
const BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function authFetch(path, options = {}) {
    const response = await fetch(`${BASE}${path}`, {
        ...options,
        credentials: "include"
    });

    const data = response.status === 204
        ? null
        : await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(
            data?.message || "Request failed"
        );
        error.status = response.status;
        throw error;
    }

    return data;
}

const post = (path, body) =>
    authFetch(path, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

export const register = (name, email, password) =>
    post("/api/auth/register", { name, email, password });

export const login = (email, password) =>
    post("/api/auth/login", { email, password });

export const me = () =>
    authFetch("/api/auth/me");

export const logout = () =>
    post("/api/auth/logout", {});
