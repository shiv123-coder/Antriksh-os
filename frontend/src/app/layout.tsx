import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.antrikshos.xyz"),
  title: {
    default: "Antariksh OS — Multi-Sensor Earth Observation & SAR Cloud Removal",
    template: "%s | Antariksh OS",
  },
  description:
    "Antariksh OS (antrikshos.xyz) fuses Sentinel-1 SAR radar with optical satellite imagery for AI cloud removal (AETHER-SAR), AlphaEarth 64-D change detection, NASA DEM 3D terrain, and orbital telemetry.",
  keywords: [
    "Antariksh OS",
    "antrikshos",
    "antrikshos.xyz",
    "AETHER-SAR",
    "SAR cloud removal",
    "Earth observation",
    "Sentinel-1",
    "Sentinel-2",
    "AlphaEarth",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "https://www.antrikshos.xyz",
    siteName: "Antariksh OS",
    title: "Antariksh OS — Multi-Sensor Earth Observation & SAR Cloud Removal",
    description:
      "Live AI satellite cloud removal, uncertainty mapping, AlphaEarth 64-D embeddings, and 3D Earth observation.",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: "pkzHhs9dBS6DgAFR2fc_h_4nX-y43hrTqN0tciCamL0",
  },
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-[#f5f7fa] text-[#111827]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
