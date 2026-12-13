import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { KeepScroll } from "@/components/KeepScroll";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Spot Finder Admin",
  description: "Admin area for Spot Finder NYC: stats, users, AI media and votes.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        {children}
        <Suspense fallback={null}>
          <KeepScroll />
        </Suspense>
      </body>
    </html>
  );
}
