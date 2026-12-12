import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maa Mava Paata — AI Telugu songs",
  description: "Original, catchy Telugu film-style songs written and sung with AI.",
};

async function NavLinks() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return <Link className="rounded-md bg-saffron px-3 py-1.5 font-semibold text-ink" href="/login">Sign in</Link>;
  }
  return (
    <>
      <Link className="rounded-md px-3 py-1.5 hover:bg-white/10" href="/create">Create</Link>
      <Link className="rounded-md px-3 py-1.5 hover:bg-white/10" href="/songs">My songs</Link>
      <Link className="rounded-md px-3 py-1.5 hover:bg-white/10" href="/literature">Literature</Link>
      <form action="/auth/signout" method="post">
        <button className="rounded-md px-3 py-1.5 text-cream/70 hover:bg-white/10">Sign out</button>
      </form>
    </>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="te">
      <body className="min-h-screen antialiased">
        <header className="sticky top-0 z-20 border-b border-maroon/10 bg-maroon text-cream">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="font-telugu text-xl font-extrabold text-gold">మా మావ పాట</span>
              <span className="hidden text-xs uppercase tracking-widest text-cream/70 sm:inline">Maa Mava Paata</span>
            </Link>
            <div className="flex items-center gap-1 text-sm">
              <Suspense fallback={<span className="h-8 w-20" />}>
                <NavLinks />
              </Suspense>
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs text-maroon/60">
          Every song is newly written by AI. No film lyrics or recordings are stored or copied.
        </footer>
      </body>
    </html>
  );
}
