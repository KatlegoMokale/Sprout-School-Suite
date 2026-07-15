import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";
import { ReduxProvider } from "./(root)/StoreProvider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import AppShell from "@/components/layout/app-shell";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "Sprouts School Suite",
  description: "Daycare Dashboard is a modern school management system.",
  icons: { icon: "/assets/logoSSS.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${manrope.variable} ${fraunces.variable} font-sans`}>
        <ThemeProvider>
          <ReduxProvider>
            <AppShell>{children}</AppShell>
          </ReduxProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
