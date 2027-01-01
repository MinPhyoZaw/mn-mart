"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "../context/AuthContext";

function subscribeToHash(callback) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export default function VerifyEmailPage() {
  const { user, refresh } = useAuth();
  const router = useRouter();
  const token = useSyncExternalStore(subscribeToHash, () => window.location.hash.slice(1), () => "");

  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const needsVerification = user?.role === "customer" && user.emailVerificationRequired === true && !user.emailVerifiedAt;
  const existingAccount = user?.role === "customer" && user.emailVerificationRequired !== true;

  async function submit(action) {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "resend" ? { action } : { token }),
      });
      const result = await response.json();
      setStatus(result.message);
      if (response.ok && action === "verify") {
        setVerified(true);
        window.history.replaceState(null, "", window.location.pathname);
        void refresh();
        router.replace("/login?emailVerified=1");
      }
    } catch {
      setStatus("Unable to verify your email right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (verified) {
    return (
      <section className="mx-auto my-10 max-w-md space-y-4 rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-emerald-950">Email verified</h1>
        <p>Your email is verified. Sign in to continue to Manaw Mart.</p>
        <Link href="/login?emailVerified=1" className="inline-flex rounded-lg bg-emerald-800 px-4 py-2 font-bold text-white">Go to sign in</Link>
      </section>
    );
  }

  return (
    <section className="mx-auto my-10 max-w-md space-y-4 rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-emerald-950">Verify your email</h1>
      <p>Use the link sent to your inbox to confirm your email address.</p>
      {!verified && (token || needsVerification) && (
        <div className="flex flex-wrap gap-3">
          {token && <button disabled={busy} onClick={() => submit("verify")} className="rounded-lg bg-emerald-800 px-4 py-2 font-bold text-white disabled:opacity-50">Verify email</button>}
          {needsVerification && (
            <button disabled={busy} onClick={() => submit("resend")} className="rounded-lg border border-emerald-200 px-4 py-2 font-semibold text-emerald-900 disabled:opacity-50">Resend verification email</button>
          )}
        </div>
      )}
      <p role="status">{busy ? "Working…" : status || ((verified || user?.emailVerifiedAt) ? "Your email is verified." : existingAccount ? "Your existing account does not need email verification." : "")}</p>
      <Link href={user ? "/" : "/login"} className="font-semibold text-emerald-800 underline">{user ? "Back to Manaw Mart" : "Go to sign in"}</Link>
    </section>
  );
}
