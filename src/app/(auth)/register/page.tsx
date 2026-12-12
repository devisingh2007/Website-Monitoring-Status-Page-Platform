import type { Metadata } from "next";
import RegisterClient from "@/components/auth/RegisterClient";

export const ensureStatic = "prefetch";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create an ArgusSiteSentinel workspace account to start monitoring websites and APIs.",
  alternates: {
    canonical: "/register",
  },
};

export default function RegisterPage() {
  return <RegisterClient />;
}
