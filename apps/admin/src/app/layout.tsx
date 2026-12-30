import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CropDoctor AI — Super Admin Panel",
  description: "Secure Super Admin foundation for CropDoctor AI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
