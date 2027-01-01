"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./styles.module.css";
import Image from "next/image";
import { Eye, EyeOff } from "lucide-react";

function SignupForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();

  const isVendorSignup = searchParams.get("vendor") === "true";

 async function handleSubmit(e) {
  e.preventDefault();

  setError("");
  setSuccess("");

  if (password !== confirmPassword) {
    setError("Passwords do not match");
    return;
  }

  setLoading(true);

  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        email,
        password,
        phone,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || "Signup failed");
    }

    setSuccess(
      data.verificationEmailSent
        ? "Account created. Check your inbox for the verification link."
        : "Account created. Sign in to request a verification email from My Account."
    );

    setTimeout(() => {
      router.push("/login");
    }, 3000);
  } catch (err) {
    setError(err?.message || "An error occurred");
  } finally {
    setLoading(false);
  }
}

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.left}>
          <Image
            src="/images/log.jpg"
            alt="MN-Mart Marketplace"
            fill
            priority
            className={styles.image}
          />
        </div>

        <div className={styles.right}>
          <form
            className={styles.form}
            onSubmit={handleSubmit}
          >
            <div className={styles.heading}>
              Create your account
            </div>

            <div className={styles.sub}>
              Sign up and start buying the local taste
            </div>

            {isVendorSignup && (
              <div className={styles.msgSuccess}>
                You need to sign up to become a vendor.
              </div>
            )}

            <input
              className={styles.input}
              type="text"
              placeholder="Full name"
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              required
            />

            <input
              className={styles.input}
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
            />

            <div className={styles.passwordField}>
              <input
                className={`${styles.input} ${styles.passwordInput}`}
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                required
              />
              <button
                className={styles.passwordToggle}
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            <div className={styles.passwordField}>
              <input
                className={`${styles.input} ${styles.passwordInput}`}
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                required
              />
              <button
                className={styles.passwordToggle}
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>

            <button
              className={styles.btn}
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Signing up..."
                : "Create account"}
            </button>

            {error && (
              <div className={styles.msgError}>
                {error}
              </div>
            )}

            <div className={styles.feedbackWrap}>
              {success && (
                <div
                  className={styles.successCard}
                  role="status"
                  aria-live="polite"
                >
                  <div className={styles.successIcon}>
                    ✓
                  </div>

                  <div className={styles.successText}>
                    {success}
                  </div>
                </div>
              )}
            </div>

            <div
              className={styles.muted}
              style={{ marginTop: 14 }}
            >
              Already have an account?{" "}
              <a href="/login">Log in</a>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignupForm />
    </Suspense>
  );
}
