import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import * as api from "./auth-api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {

        let active = true;

        api.me()
            .then(result => {
                if (active) {
                    setUser(result.user);
                }
            })
            .catch(err => {
                if (active && err.status !== 401) {
                    setError(err.message);
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };

    }, []);

    // LOGIN
    async function login(email, password) {

        const result = await api.login(
            email,
            password
        );

        setUser(result.user);
        setError(null);

        return result.user;
    }

    // LOGOUT
    async function logout() {

        await api.logout();
        setUser(null);
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                error,
                login,
                logout,
                register: api.register,
                clearUser: () => setUser(null)
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {

    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("AuthProvider missing");
    }

    return context;
}

// ROLE-BASED PROTECTED COMPONENT
export function RoleGate({ roles, children }) {

    const { user, loading, error } = useAuth();

    if (loading) {
        return <p>Checking session...</p>;
    }

    if (error) {
        return <p role="alert">{error}</p>;
    }

    if (!user) {
        return <p>Please login first.</p>;
    }

    if (!roles.includes(user.role)) {
        return <p>Access Denied</p>;
    }

    return children;
}