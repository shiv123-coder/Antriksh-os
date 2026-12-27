import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/register"],
      disallow: ["/dashboard", "/cloud-removal", "/profile", "/settings", "/api/"],
    },
    sitemap: "https://www.antrikshos.xyz/sitemap.xml",
  };
}
