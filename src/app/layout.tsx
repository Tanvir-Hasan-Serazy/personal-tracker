import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Toaster } from "@/components/ui/sonner";
import Footer from "@/components/layout/Footer";

const jetBrains_Mono = JetBrains_Mono({
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Personal Tracker",
    template: "%s | Personal Tracker",
  },
  description:
    "A private personal tracker for activities, time goals, streaks, and daily check-ins.",
  applicationName: "Personal Tracker",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jetBrains_Mono.className} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Header />
        {children}
        <Toaster />
        <Footer />
      </body>
    </html>
  );
}
