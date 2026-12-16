import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Flag } from "@/components/Flag";
import { NewTaskButton } from "@/components/NewTaskButton";
import { PageTransitions } from "@/components/PageTransitions";
import { UserMenu } from "@/components/UserMenu";
import { getCurrentUser } from "@/lib/auth/current-user";
import { store } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = { title: "Singapore Baseball Tasks", description: "Internal task tracker for Singapore Baseball staff" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d01c2f" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en">
      <body>
        <PageTransitions />
        <header className="top">
          <div className="top-in">
            <Link href="/" className="brand" aria-label="Singapore Baseball tasks home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Singapore Baseball" />
              <span className="sub">Tasks</span>
            </Link>
            <Flag />
            <span className="spacer" />
            {user && !user.must_change_password && <NewTaskButton />}
            {user && <UserMenu user={user} />}
          </div>
        </header>
        <main className="wrap">
          {store.mode === "demo" && (
            <div className="banner">Demo mode: no database is connected, so data is only saved on this computer and may be lost. See SETUP-GUIDE.md to connect one.</div>
          )}
          {children}
          <p className="foot">Internal use only. You need an account to see or change tasks.</p>
        </main>
      </body>
    </html>
  );
}
