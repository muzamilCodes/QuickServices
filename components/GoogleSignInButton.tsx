"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";
import { getApiBaseUrl } from "@/lib/apiBase";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityAccounts {
  id: {
    initialize: (config: {
      client_id: string;
      callback: (response: GoogleCredentialResponse) => void;
    }) => void;
    renderButton: (
      parent: HTMLElement,
      options: {
        theme?: "outline" | "filled_blue" | "filled_black";
        size?: "large" | "medium" | "small";
        text?: "signin_with" | "signup_with" | "continue_with" | "signin";
        shape?: "rectangular" | "pill" | "circle" | "square";
        width?: number;
        logo_alignment?: "left" | "center";
      }
    ) => void;
  };
}

interface GoogleWindow extends Window {
  google?: {
    accounts?: GoogleIdentityAccounts;
  };
}

interface GoogleSignInButtonProps {
  role?: "customer" | "provider";
  onPendingApproval?: (message: string) => void;
  text?: "continue_with" | "signin_with" | "signup_with";
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
const GSI_SCRIPT_ID = "google-identity-services";

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function GoogleSignInButton({
  role = "customer",
  onPendingApproval,
  text = "continue_with",
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const buttonContainerRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef(role);
  const onPendingRef = useRef(onPendingApproval);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    onPendingRef.current = onPendingApproval;
  }, [onPendingApproval]);

  const handleCredentialResponse = useCallback(
    async (response: GoogleCredentialResponse) => {
      if (!response.credential) {
        toast.error("Google sign-in did not return a credential.");
        return;
      }

      setSubmitting(true);
      try {
        const apiUrl = getApiBaseUrl();
        const res = await fetch(`${apiUrl}/user/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            credential: response.credential,
            role: roleRef.current,
          }),
        });

        const result = (await res.json()) as {
          success?: boolean;
          message?: string;
          token?: string;
          isPendingApproval?: boolean;
          user?: {
            id?: string;
            username?: string;
            email?: string;
            mobile?: string;
            profilePic?: string;
            isAdmin?: boolean;
            role?: "customer" | "provider" | "admin";
          };
        };

        if (res.status === 403 && result.isPendingApproval) {
          const msg = result.message || "Your Service Provider account is pending Admin approval.";
          onPendingRef.current?.(msg);
          toast.error("Account pending Admin approval");
          return;
        }

        if (res.ok && result.success && result.token && result.user) {
          localStorage.setItem("token", result.token);
          localStorage.setItem("user", JSON.stringify(result.user));
          checkAuth();
          toast.success(`Welcome, ${result.user.username || "User"}!`);

          if (result.user.isAdmin || result.user.role === "admin") {
            router.push("/admin");
          } else if (result.user.role === "provider") {
            router.push("/dashboard/provider");
          } else {
            router.push("/dashboard");
          }
        } else {
          toast.error(result.message || "Google sign-in failed.");
        }
      } catch {
        toast.error(`Network error. Cannot reach the server at ${getApiBaseUrl()}.`);
      } finally {
        setSubmitting(false);
      }
    },
    [checkAuth, router]
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initButton = () => {
      const g = (window as GoogleWindow).google;
      if (!g?.accounts?.id || !buttonContainerRef.current) return;

      g.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (res) => {
          void handleCredentialResponse(res);
        },
      });

      buttonContainerRef.current.innerHTML = "";
      g.accounts.id.renderButton(buttonContainerRef.current, {
        theme: "outline",
        size: "large",
        text,
        shape: "rectangular",
        width: Math.min(buttonContainerRef.current.offsetWidth || 360, 400),
        logo_alignment: "center",
      });
    };

    const existingScript = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (existingScript) {
      if ((window as GoogleWindow).google?.accounts?.id) {
        initButton();
      } else {
        existingScript.addEventListener("load", initButton, { once: true });
      }
      return;
    }

    const script = document.createElement("script");
    script.id = GSI_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initButton;
    document.head.appendChild(script);
  }, [handleCredentialResponse, text]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <button
        type="button"
        onClick={() =>
          toast.error("Google Sign-In setup incomplete: add NEXT_PUBLIC_GOOGLE_CLIENT_ID to .env.local")
        }
        className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
      >
        <GoogleGlyph />
        <span>Continue with Google</span>
      </button>
    );
  }

  return (
    <div className="relative w-full">
      <div
        ref={buttonContainerRef}
        className={`flex min-h-[44px] w-full items-center justify-center ${submitting ? "pointer-events-none opacity-60" : ""}`}
      />
      {submitting && (
        <p className="mt-1.5 text-center text-xs font-medium text-blue-600">
          Signing in with Google...
        </p>
      )}
    </div>
  );
}
