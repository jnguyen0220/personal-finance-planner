import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { MainNav } from "@/components/MainNav";
import Notifications from "@/components/Notifications";
import QueryProvider from "@/components/QueryProvider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Property Ledger",
  description: "Track income, expenses, tenants and insurance across your properties.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} min-h-screen font-sans`}>
        <QueryProvider>
          <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md print:hidden">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6">
              <Link
                href="/"
                className="group flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-deep)] text-[var(--accent)] shadow-sm ring-1 ring-inset ring-white/10">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m3.5 10 8.5-7 8.5 7" />
                    <path d="M5.5 9v11h13V9" />
                    <path d="M9 20v-6h6v6" />
                  </svg>
                </span>
                <span className="text-[15px] font-semibold tracking-tight transition group-hover:text-[var(--brand-contrast)]">
                  Property Ledger
                </span>
              </Link>
              <div className="order-3 w-full border-t border-[var(--border)] pt-2 sm:order-none sm:ml-auto sm:w-auto sm:border-0 sm:pt-0">
                <MainNav />
              </div>
              <div className="order-2 ml-auto sm:order-none sm:ml-0">
                <Notifications />
              </div>
            </div>
          </header>
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}
