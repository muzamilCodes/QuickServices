"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Mail, AlertCircle, RefreshCw, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";
import { getApiBaseUrl } from "@/lib/apiBase";

const emptySubscribe = () => () => {};

interface VerifyOtpUser {
  _id?: string;
  id?: string;
  username: string;
  email: string;
  mobile: string;
  profilePic?: string;
  isAdmin: boolean;
  role?: "customer" | "provider" | "admin";
  isVerified?: boolean;
}

export default function OTPPage() {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const [email, setEmail] = useState("");
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [countdown, setCountdown] = useState(30);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    let resolvedEmail = "";
    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      resolvedEmail = (searchParams.get("email") || localStorage.getItem("verifyEmail") || localStorage.getItem("pendingEmail") || "").trim();
      if (resolvedEmail) {
        localStorage.setItem("verifyEmail", resolvedEmail);
      }
    }
    const timer = setTimeout(() => {
      setEmail(resolvedEmail);
    }, 0);
    if (!resolvedEmail) {
      toast.error("Session expired. Please register or log in again.");
      router.push("/login");
    } else {
      // Prefetch destination dashboards in background while user types OTP
      router.prefetch("/dashboard");
      router.prefetch("/dashboard/provider");
      router.prefetch("/admin");
    }
    return () => clearTimeout(timer);
  }, [router]);

  const handleVerify = async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.error("You are offline. Reconnect to verify your OTP.");
      return;
    }
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      toast.error("Enter 6-digit OTP");
      return;
    }
    setLoading(true);
    try {
      const apiUrl = getApiBaseUrl();
      const res = await fetch(`${apiUrl}/user/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: cleanOtp }),
      });
      let data: { success?: boolean; message?: string; token?: string; user?: VerifyOtpUser } | null = null;
      try {
        data = await res.json();
      } catch {
        // ignore
      }

      if (data?.success && data.token && data.user) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        localStorage.removeItem("verifyEmail");
        localStorage.removeItem("pendingEmail");
        
        // Update auth state immediately in memory so dashboard doesn't delay
        useAuthStore.setState({
          user: data.user,
          isAuthenticated: true,
          isLoading: false,
        });

        toast.success("Verified successfully!");
        
        const target = (data.user.isAdmin || data.user.role === "admin")
          ? "/admin"
          : (data.user.role === "provider")
          ? "/dashboard/provider"
          : "/dashboard";

        router.replace(target);
      } else {
        toast.error(data?.message || "Invalid OTP");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || !email) return;
    setResending(true);
    try {
      const apiUrl = getApiBaseUrl();
      const res = await fetch(`${apiUrl}/user/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("New OTP sent to your email! Please check your inbox.");
        setCountdown(60);
      } else {
        toast.error(data?.message || "Failed to resend OTP");
      }
    } catch {
      toast.error("Failed to resend OTP");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 to-red-500 px-8 py-6 text-white">
            <div className="flex items-center justify-center gap-3">
              <Mail className="w-8 h-8" />
              <h1 className="text-3xl font-bold">Verify OTP</h1>
            </div>
            <p className="text-center text-orange-100 mt-2">
              Enter the 6-digit code sent to {email || "your email"}. Not there? Check Spam or Promotions.
            </p>
          </div>

          {/* Body */}
          <div className="p-8">
            {/* Email display */}
            <div className="text-center mb-6">
              <p className="text-gray-600">We&apos;ve sent a verification code to</p>
              <p className="font-semibold text-gray-800 text-lg mt-1 min-h-[1.75rem]">
                {mounted ? email : ""}
              </p>
            </div>

            {/* Spam Warning */}
            <div className="mb-6 p-4 bg-yellow-50 border-l-4 border-yellow-500 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-yellow-800">
                <p className="font-semibold">Email not received?</p>
                <p className="mt-1">
                  Please check your <strong>Email Spam / Junk folder</strong>. Sometimes emails land there.
                </p>
              </div>
            </div>

            {/* OTP Input */}
            <div className="mb-8">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Enter OTP
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="• • • • • •"
                className="w-full text-center text-3xl tracking-[0.5em] p-4 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-200 outline-none transition"
                autoFocus
              />
            </div>

            {/* Verify Button */}
            <button
              onClick={handleVerify}
              disabled={loading}
              className="w-full bg-gradient-to-r from-orange-500 to-red-500 text-white py-3 rounded-xl font-semibold text-lg hover:shadow-lg transition-all duration-300 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  Verify OTP
                </>
              )}
            </button>

            {/* Resend */}
            <div className="text-center mt-6">
              <button
                onClick={handleResend}
                disabled={resending || countdown > 0}
                className="text-blue-600 hover:text-blue-800 text-sm font-medium transition disabled:opacity-50"
              >
                {resending
                  ? "Sending new OTP..."
                  : countdown > 0
                  ? `Resend OTP in ${countdown}s`
                  : "Didn't receive OTP? Click here to resend"}
              </button>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-gray-500 text-xs mt-6">
          The OTP is valid for 10 minutes. For security, never share it with anyone.
        </p>
      </div>
    </div>
  );
}
