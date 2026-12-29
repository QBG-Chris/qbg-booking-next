import type { Metadata } from "next";
import { lookFonts } from "./fonts";
import "./globals.css";
import "./looks.css";

export const metadata: Metadata = {
  title: { default: "BlendIQ Booking", template: "%s · BlendIQ Booking" },
  description: "Find your stylist, choose your service, and make time for a fresh look!",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={lookFonts}>
      <body>{children}</body>
    </html>
  );
}
