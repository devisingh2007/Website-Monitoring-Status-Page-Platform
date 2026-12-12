import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/login", "/register"],
        disallow: [
          "/admin",
          "/dashboard",
          "/analytics",
          "/projects",
          "/monitors",
          "/incidents",
          "/history",
          "/profile",
          "/settings",
          "/setup-admin",
          "/api/",
        ],
      },
    ],
  };
}
