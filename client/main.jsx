import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Droplet, LogOut, ArrowRight } from "lucide-react";
import { api } from "./api";
import { Journal } from "./Journal";
import "./style.css";

function Brand() {
  return (
    <strong className="brand">
      <i>
        <Droplet fill="white" size={22} />
      </i>
      Sweety
    </strong>
  );
}
function Login({ onLogin }) {
  const [signup, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    warn("");
    try {
      if (signup) await api("register", "POST", fields);
      onLogin(await api("login", "POST", fields));
    } catch (err) {
      warn(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section>
        <Brand />
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Start your personal glucose journal."
            : "Sign in to your glucose journal."}
        </p>
        <form onSubmit={submit}>
          {signup && (
            <label>
              Name
              <input name="name" autoComplete="name" required maxLength={80} />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {signup ? "Create account" : "Sign in"}
            <ArrowRight />
          </button>
        </form>
        <button
          className="link"
          disabled={busy}
          onClick={() => {
            toggle(!signup);
            warn("");
          }}
        >
          {signup
            ? "Already registered? Sign in"
            : "New to Sweety? Create account"}
        </button>
      </section>
    </main>
  );
}
function App() {
  const [user, setUser] = useState();
  useEffect(() => {
    api("me")
      .then(setUser)
      .catch(() => setUser(null));
  }, []);
  if (user === undefined) return <p>Loading journal…</p>;
  if (!user) return <Login onLogin={setUser} />;
  return (
    <>
      <header>
        <div className="wrap">
          <Brand />
          <span className="avatar">{user.name[0].toUpperCase()}</span>
          <b>{user.name}</b>
          <button
            title="Sign out"
            onClick={async () => {
              try {
                await api("logout", "POST", {});
                setUser(null);
              } catch (e) {
                alert(e.message);
              }
            }}
          >
            <LogOut />
            Sign out
          </button>
        </div>
      </header>
      <Journal />
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
