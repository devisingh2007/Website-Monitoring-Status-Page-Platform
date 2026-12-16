import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/$",
          "/login",
          "/register",
          "/forgot-password",
          "/privacy",
          "/terms",
          "/status/",
        ],
        disallow: [
          "/reset-password",
          "/admin",
          "/dashboard",
          "/analytics",
          "/projects",
          "/monitors",
          "/incidents",
          "/history",
          "/profile",
          "/setup-admin",
          "/api/",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
