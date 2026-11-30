"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase/client";
import { AgeGate } from "./AgeGate";

type AppNavProps = {
  email?: string | null;
  active?: "analyze" | "properties" | "account" | "alerts" | "team" | "export" | "progress" | "space";
};

export function AppNav({ email, active }: AppNavProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  function closeMenu() {
    setMenuOpen(false);
    setAccountMenuOpen(false);
  }

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAccountMenuOpen(false);
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <>
    <AgeGate />
    <nav ref={navRef} className={"nav nav-has-burger nav-floating nav-glass" + (menuOpen ? " nav-menu-open" : "")}>
      <Link href="/properties" className="brand" onClick={closeMenu}>
        <img src="/mascot-avatar-round.png" alt="" className="brand-avatar" />
        <span>Bricky</span>
      </Link>
      <button
        type="button"
        className={"nav-burger" + (menuOpen ? " nav-burger-open" : "")}
        aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={menuOpen}
        aria-controls="nav-panel-appli"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
      <div className="nav-panel" id="nav-panel-appli">
      <div className="nav-panel-inner">
      <div className={"nav-links" + (menuOpen ? " nav-links-open" : "")}>
        <Link
          className={"navlink" + (active === "properties" ? " navlink-active" : "")}
          href="/properties"
          onClick={closeMenu}
        >
          Mes biens
        </Link>
        <Link
          className={"navlink nav-only-desktop" + (active === "analyze" ? " navlink-active" : "")}
          href="/analyze"
          onClick={closeMenu}
        >
          Nouvelle analyse
        </Link>
        <Link
          className={"navlink" + (active === "space" || active === "progress" || active === "alerts" || active === "team" || active === "export" ? " navlink-active" : "")}
          href="/espace"
          onClick={closeMenu}
        >
          Mon espace
        </Link>
        <Link className="navlink" href="/pricing" onClick={closeMenu}>
          Tarifs
        </Link>
        <div className="navlink-account-wrap nav-only-desktop" ref={accountMenuRef}>
          <button
            type="button"
            className={"navlink navlink-account-trigger" + (active === "account" ? " navlink-active" : "")}
            onClick={() => setAccountMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={accountMenuOpen}
          >
            <span className="navlink-account-label">{email || "Compte"}</span>
            <svg
              className="navlink-account-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          {accountMenuOpen ? (
            <div className="navlink-account-menu" role="menu">
              <Link
                className="navlink-account-menu-item"
                href="/account"
                role="menuitem"
                onClick={closeMenu}
              >
                Mon compte
              </Link>
              <button
                type="button"
                className="navlink-account-menu-item navlink-account-menu-logout"
                role="menuitem"
                onClick={handleLogout}
              >
                Déconnexion
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {/* Langue et thème : SiteTools les range ici. */}
      <div className="nav-tools" />
      <div className="nav-menu-actions">
        {email ? <span className="nav-menu-email">{email}</span> : null}
        <Link
          className={"nav-menu-btn nav-menu-btn-light" + (active === "account" ? " nav-menu-btn-current" : "")}
          href="/account"
          onClick={closeMenu}
        >
          Mon compte
        </Link>
        <Link className="nav-menu-btn nav-menu-btn-accent" href="/analyze" onClick={closeMenu}>
          Nouvelle analyse
        </Link>
        <button type="button" className="nav-menu-logout" onClick={handleLogout}>
          Déconnexion
        </button>
      </div>
      </div>
      </div>
    </nav>
    </>
  );
}
