import type { Metadata } from "next";
import { AdminAuthProvider } from "@/components/AdminAuthProvider";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "CropDoctor AI — Super Admin Panel",
  description: "Production Super Admin Panel for CropDoctor AI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AdminAuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AdminAuthProvider>
      </body>
    </html>
  );
}
