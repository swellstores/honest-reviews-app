import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Honest Reviews",
  description: "Manage your store's product reviews",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
