import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  title: "Antariksh OS | Aether-SAR Cloud Removal",
  description: "Radar-guided optical cloud removal, epistemic uncertainty mapping, and NASA SRTM 3D terrain reconstruction on edge hardware",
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
