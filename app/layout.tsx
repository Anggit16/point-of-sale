import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AuthHydrator from "@/components/AuthHydrator";
import DataSync from "@/components/DataSync";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Vendly — Point of Sale",
  description: "Modern cashier / POS terminal interface",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        <AuthHydrator />
        <DataSync />
        {children}
      </body>
    </html>
  );
}
