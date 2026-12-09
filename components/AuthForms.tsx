"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck, Sparkles, UserPlus } from "lucide-react";

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas px-4 py-10 text-ink sm:px-6">
      <div className="mx-auto max-w-md space-y-6">
        <a
          href="#auth-main"
          className="sr-only z-50 focus:fixed focus:left-4 focus:top-4 focus:not-sr-only focus:rounded-lg focus:bg-brand focus:px-4 focus:py-3 focus:font-semibold focus:text-white"
        >
          Skip to sign in form
        </a>
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white">
              <Sparkles size={19} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-semibold text-ink">
                NOVA Campus
              </span>
              <span className="block text-xs text-muted">
                Student Management Portal
              </span>
            </span>
          </Link>
          <Link
            href="/"
            className="text-xs font-medium text-brand hover:underline"
          >
            Back to Home
          </Link>
        </div>

        <main id="auth-main" tabIndex={-1} className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold text-ink">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Sign in failed.");
        return;
      }

      const role = payload?.user?.role as string | undefined;
      const target =
        nextPath && nextPath.startsWith("/")
          ? nextPath
          : role === "admin"
            ? "/admin"
            : "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Sign in to NOVA Portal"
      subtitle="Access your subjects, timetable, attendance, complaints, and voice assistant."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold text-ink"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@nova.edu"
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-ink"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-notice-soft px-3 py-2 text-xs font-medium text-notice">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
        >
          <span>{isSubmitting ? "Signing in…" : "Sign in"}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </form>

      <div className="mt-6 border-t border-line pt-4 text-center text-xs text-muted">
        New student?{" "}
        <Link href="/register" className="font-semibold text-brand hover:underline">
          Create a student account
        </Link>
      </div>
    </AuthShell>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [program, setProgram] = useState("B.Tech Computer Science & Engineering");
  const [semester, setSemester] = useState(4);
  const [section, setSection] = useState("CSE-A");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          program,
          semester,
          section,
          phone: phone || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Registration failed.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating account.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Student Registration"
      subtitle="Register your student account to enroll in Semester 4 subjects and track attendance."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div>
          <label
            htmlFor="reg-name"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Priya Nair"
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Student email
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="priya.nair@nova.edu"
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Password (8+ chars, letters &amp; numbers)
          </label>
          <input
            id="reg-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="reg-program"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Program
          </label>
          <input
            id="reg-program"
            type="text"
            required
            value={program}
            onChange={(e) => setProgram(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="reg-semester"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Semester
            </label>
            <input
              id="reg-semester"
              type="number"
              min={1}
              max={8}
              required
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label
              htmlFor="reg-section"
              className="mb-1 block text-xs font-semibold text-ink"
            >
              Section
            </label>
            <input
              id="reg-section"
              type="text"
              required
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-phone"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Phone (optional)
          </label>
          <input
            id="reg-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98..."
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-notice-soft px-3 py-2 text-xs font-medium text-notice">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
        >
          <UserPlus size={16} aria-hidden="true" />
          <span>{isSubmitting ? "Creating account…" : "Register Student"}</span>
        </button>
      </form>

      <div className="mt-5 border-t border-line pt-4 text-center text-xs text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </div>
    </AuthShell>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [resetPreviewUrl, setResetPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setResetPreviewUrl(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Request failed.");
        return;
      }
      setMessage(payload.message);
      if (payload.resetPreviewUrl) {
        setResetPreviewUrl(payload.resetPreviewUrl);
      }
    } catch {
      setError("Network error while requesting reset.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Forgot Password"
      subtitle="Enter your registered NOVA Campus email to generate a 30-minute reset link."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label
            htmlFor="fp-email"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Email address
          </label>
          <input
            id="fp-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-notice-soft px-3 py-2 text-xs font-medium text-notice">
            {error}
          </p>
        )}

        {message && (
          <div role="status" aria-live="polite" className="space-y-2 rounded-xl border border-brand/20 bg-brand-soft p-3 text-xs text-ink">
            <p className="font-medium">{message}</p>
            {resetPreviewUrl && (
              <p>
                Local dev reset link:{" "}
                <Link
                  href={resetPreviewUrl}
                  className="font-semibold text-brand underline"
                >
                  Open Reset Password Page
                </Link>
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
        >
          <KeyRound size={16} aria-hidden="true" />
          <span>{isSubmitting ? "Generating link…" : "Request reset link"}</span>
        </button>
      </form>

      <div className="mt-5 border-t border-line pt-4 text-center text-xs text-muted">
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}

export function ResetPasswordForm({ initialToken }: { initialToken: string }) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload?.error?.message ?? "Could not reset password.");
        return;
      }
      setMessage(payload.message);
      setTimeout(() => {
        router.push("/login");
      }, 1200);
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Set a new password for your NOVA Campus account."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label
            htmlFor="rp-token"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            Reset token
          </label>
          <input
            id="rp-token"
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="rp-password"
            className="mb-1 block text-xs font-semibold text-ink"
          >
            New password (8+ chars, letters &amp; numbers)
          </label>
          <input
            id="rp-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-notice-soft px-3 py-2 text-xs font-medium text-notice">
            {error}
          </p>
        )}

        {message && (
          <p role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl bg-brand-soft px-3 py-2 text-xs font-medium text-brand">
            <ShieldCheck size={16} aria-hidden="true" />
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-60"
        >
          {isSubmitting ? "Updating password…" : "Update password"}
        </button>
      </form>
    </AuthShell>
  );
}
