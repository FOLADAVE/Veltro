import type { MetadataRoute } from "next";

const BASE_URL = "https://www.getveltro.com.ng";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard/", "/api/", "/auth/", "/reset-password"],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
