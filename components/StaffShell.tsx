"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { api } from "@/lib/api-client";
import type { SessionUser } from "@/lib/api-types";
import { useLanguage } from "@/lib/i18n";
import {
  allowedPages,
  homeForRole,
  navConfig,
  normalizePath,
  pageTitles,
} from "@/lib/staff";

export function StaffShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, t } = useLanguage();
  const path = normalizePath(pathname);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [dateLabel, setDateLabel] = useState("");
  const [orderMode, setOrderMode] = useState<"cashier" | "whatsapp" | null>(null);

  useEffect(() => {
    api
      .settings()
      .then((settings) => setOrderMode(settings.orderMode))
      .catch(() => setOrderMode("whatsapp"));
  }, []);

  useEffect(() => {
    let active = true;
    api
      .session()
      .then(({ user: sessionUser }) => {
        if (!active) return;
        setUser(sessionUser);
        setLoading(false);
        if (!sessionUser) {
          router.replace("/login");
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setLoading(false);
        router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const allowed = allowedPages[path];
    if (allowed && !allowed.includes(user.role)) {
      router.replace(homeForRole(user.role));
    }
  }, [path, router, user]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [path]);

  useEffect(() => {
    document.body.classList.toggle("sidebar-open", sidebarOpen);
    return () => document.body.classList.remove("sidebar-open");
  }, [sidebarOpen]);

  useEffect(() => {
    setDateLabel(
      new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(new Date()),
    );
  }, [lang]);

  const title = pageTitles[path] ? pageTitles[path][lang] : "Kantin Mini";
  const sections = useMemo(
    () =>
      navConfig
        .map((section) => ({
          ...section,
          items: user
            ? section.items.filter((item) => item.roles.includes(user.role))
            : [],
        }))
        .filter((section) => section.items.length > 0),
    [user],
  );

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear the local view even if the request fails.
    }
    router.push("/login");
  };

  if (loading || !user) {
    return (
      <div className="app-loading">
        <span className="app-loading-mark"><Icon name="logo-mark" /></span>
        <span>Kantin Mini</span>
      </div>
    );
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleBrandClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (window.matchMedia("(min-width: 641px) and (max-width: 1079px)").matches) {
      event.preventDefault();
      setTabletExpanded((value) => !value);
    }
  };

  return (
    <div className={`app-shell min-h-screen ${tabletExpanded ? "is-tablet-expanded" : ""}`}>
      <aside className="sidebar" id="sidebar">
        <div className="sidebar-inner">
          <div className="sidebar-brand">
            <Link
              className="brand brand-side"
              href="/"
              aria-label="Kantin Mini"
              title="Kantin Mini"
              onClick={handleBrandClick}
            >
              <span className="brand-mark">
                <Icon name="logo-mark" className="logo" />
              </span>
              <span className="brand-word">
                Kantin <em>Mini</em>
              </span>
            </Link>
          </div>
          <nav className="side-nav" aria-label={t("nav.workspace")}>
            {sections.map((section) => (
              <div className="side-section" key={section.key}>
                <p className="side-section-label">{t(section.key)}</p>
                <div className="side-links">
                  {section.items.map((item) => {
                    const active = path === item.href;
                    return (
                      <Link
                        className={`side-link ${active ? "is-active" : ""}`}
                        href={item.href}
                        key={item.href}
                        title={t(item.label)}
                        aria-label={t(item.label)}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setSidebarOpen(false)}
                      >
                        <Icon name={item.icon} />
                        <span>{t(item.label)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <div className="sidebar-footer">
            {user.role === "admin" ? (
              <Link
                className="side-link side-link-muted"
                href="/"
                title={t("nav.openSite")}
                aria-label={t("nav.openSite")}
              >
                <Icon name="external" />
                <span>{t("nav.openSite")}</span>
              </Link>
            ) : null}
            <button
              className="side-link side-link-muted"
              type="button"
              title={t("nav.logout")}
              aria-label={t("nav.logout")}
              onClick={logout}
            >
              <Icon name="log-out" />
              <span>{t("nav.logout")}</span>
            </button>
          </div>
        </div>
      </aside>

      <div
        className="sidebar-backdrop"
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
      />

      <div className="app-main">
        <header className="topbar flex items-center justify-between gap-5" id="topbar">
          <div className="topbar-left flex items-center gap-3">
            <button
              className="icon-btn sidebar-toggle"
              type="button"
              aria-label={t("nav.workspace")}
              aria-controls="sidebar"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((value) => !value)}
            >
              <Icon name="menu" />
            </button>
            <div className="topbar-heading">
              <p className="topbar-eyebrow">{t(`role.${user.role}`)}</p>
              <h1 className="topbar-title">{title}</h1>
            </div>
          </div>
          <div className="topbar-right flex items-center gap-3">
            {dateLabel ? (
              <span className="topbar-date">
                <Icon name="calendar" />
                <span>{dateLabel}</span>
              </span>
            ) : null}
            <div className="user-chip">
              <span className="avatar">{initials}</span>
              <span className="user-chip-copy">
                <strong>{user.name.split(" ")[0]}</strong>
                <small>{t(`role.${user.role}`)}</small>
              </span>
            </div>
          </div>
        </header>
        <main className="page min-h-[calc(100vh-78px)]" id="main">
          {orderMode === "whatsapp" ? (
            <div className="pos-preview-banner" role="status">
              <Icon name="alert" />
              <span>
                {lang === "id" ? (
                  <>
                    <strong>Mode Preview POS</strong> — Pesanan pelanggan saat ini dialihkan ke WhatsApp Kantin dan tidak masuk ke panel POS ini.
                  </>
                ) : (
                  <>
                    <strong>POS Preview Mode</strong> — Customer orders currently go to Kantin WhatsApp and do not enter this POS panel.
                  </>
                )}
              </span>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
