import React, { useState } from "react";
import { api as auth } from "../services/api.js";

export default function PasswordAuthForm({ onLogin }) {



    const [registering, setRegistering] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    async function submit(e) {

        e.preventDefault();

        setBusy(true);
        setMessage("");

        try {

            if (registering) {

                const result = await auth.register(
                    name,
                    email,
                    password
                );

                setMessage(result.message);
                setRegistering(false);

            } else {

                const user = await auth.login(
                    email,
                    password
                );

                onLogin?.(user);
            }

            setPassword("");

        } catch (err) {

            setMessage(err.message);

        } finally {

            setBusy(false);
        }
    }

    return (

        <form onSubmit={submit}>
            <strong className="ss-wordmark">SwiftStore.</strong>

            <h2>
                {registering ? "Create account" : "Sign in"}
            </h2>

            {registering && (

                <label>
                    Name

                    <input
                        type="text"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="Enter your name"
                        required
                        maxLength={100}
                        autoComplete="name"
                    />

                </label>
            )}

            <label>
                Email

                <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    required
                    autoComplete="email"
                />

            </label>

            <label>
                Password

                <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={registering ? "At least 12 characters" : "Enter your password"}
                    required
                    minLength={12}
                    maxLength={72}
                    autoComplete={
                        registering
                            ? "new-password"
                            : "current-password"
                    }
                />

            </label>

            <button
                type="submit"
                disabled={busy}
            >

                {busy
                    ? "Please wait..."
                    : registering
                        ? "Register"
                        : "Login"}

            </button>

            <button
                type="button"
                disabled={busy}
                onClick={() => {
                    setRegistering(!registering);
                    setMessage("");
                    setPassword("");
                }}
            >

                {registering
                    ? "Already registered? Login"
                    : "Create account"}

            </button>

            {message && (
                <p role="status">{message}</p>
            )}

        </form>
    );
}