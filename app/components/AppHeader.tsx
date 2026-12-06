"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "./ThemeProvider";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // REPLACE THIS WITH THE TREASURER'S ACTUAL EMAIL
  const TREASURER_EMAIL = "treasurer@classroom.space"; 

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserEmail(data.user.email || null);
        
        // If the Treasurer tries to go to the home page, redirect them to Finance
        if (data.user.email === TREASURER_EMAIL && pathname === "/") {
          router.replace("/finance");
        }
      }
      setLoading(false);
    });
  }, [pathname, router]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  const isTreasurer = userEmail === TREASURER_EMAIL;

  // Build the links array dynamically
  let visibleLinks = [];

  if (isTreasurer) {
    // Treasurer ONLY sees Finance
    visibleLinks = [
      { href: "/finance", label: "Finance" }
    ];
  } else {
    // Admin sees everything
    visibleLinks = [
      { href: "/", label: "Overview" },
      { href: "/attendance", label: "Attendance" },
      { href: "/recitation", label: "Recitation" },
      { href: "/manage/students", label: "Seating" },
      { href: "/manage/subjects", label: "Subjects" },
      { href: "/finance", label: "Finance" },
    ];
  }

  if (loading) return <header className="app-header"><div className="app-header-inner" style={{ minHeight: 70 }}></div></header>;

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link href={isTreasurer ? "/finance" : "/"} className="app-brand" aria-label="Classroom home">
          <span className="app-brand-mark">C</span>
          <span>Classroom<span className="app-brand-muted">.space</span></span>
        </Link>
        
        <nav className="app-nav" aria-label="Main navigation">
          {visibleLinks.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className="app-nav-link">{link.label}</Link>;
          })}
        </nav>

        {/* RIGHT SIDE BUTTONS */}
        <div className="flex items-center gap-2">
          <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
            <span aria-hidden="true">{theme === "light" ? "◐" : "☀"}</span>
            <span className="hidden sm:inline">{theme === "light" ? "Dark" : "Light"}</span>
          </button>
          
          <button 
            onClick={handleSignOut} 
            className="theme-toggle text-[var(--danger)] hover:border-[var(--danger)]"
            title="Sign out"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}