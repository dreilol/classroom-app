"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "./ThemeProvider";

export default function GuestHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  // Adjust these paths if your folders are named differently
  const links = [
    { href: "/view/class", label: "Attendance" },
    { href: "/view/finance", label: "Finance" },
  ];

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link href="/view/class" className="app-brand" aria-label="Classroom public view">
          <span className="app-brand-mark">C</span>
          <span>Classroom<span className="app-brand-muted">.space</span></span>
        </Link>
        
        <nav className="app-nav" aria-label="Guest navigation">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link 
                key={link.href} 
                href={link.href} 
                aria-current={active ? "page" : undefined} 
                className="app-nav-link"
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
          <span aria-hidden="true">{theme === "light" ? "◐" : "☀"}</span>
          <span className="hidden sm:inline">{theme === "light" ? "Dark" : "Light"}</span>
        </button>
      </div>
    </header>
  );
}