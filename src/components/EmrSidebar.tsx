"use client";

import React, { useState } from "react";
import {
  Baby,
  BedDouble,
  Pill,
  BookOpen,
  ShieldCheck,
  UserPlus,
  FileText,
  Users,
  Printer,
  ClipboardList,
  ChevronDown,
  ChevronRight,
  Database,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Activity,
  BarChart3,
  X,
} from "lucide-react";

export type NavSectionId =
  | "setup-beds"
  | "setup-medicines"
  | "setup-advices"
  | "setup-users"
  | "tx-admission"
  | "tx-discharge"
  | "tx-registry"
  | "rpt-discharge"
  | "rpt-register";

export interface SidebarCounts {
  beds: number;
  medicines: number;
  advices: number;
  users: number;
  admissions: number;
  discharges: number;
}

interface EmrSidebarProps {
  activeNav: NavSectionId;
  onSelectNav: (id: NavSectionId) => void;
  counts: SidebarCounts;
  dbStatus: "checking" | "online" | "offline";
  dbProviderLabel: string;
  currentUser: { username: string; role: string } | null;
  onLogout: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  key: "setup" | "transactional" | "reports";
  label: string;
  accent: string;
  icon: React.ReactNode;
  items: {
    id: NavSectionId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    badge?: number | string;
  }[];
}

export function EmrSidebar({
  activeNav,
  onSelectNav,
  counts,
  dbStatus,
  dbProviderLabel,
  currentUser,
  onLogout,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: EmrSidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    setup: true,
    transactional: true,
    reports: true,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const groups: NavGroup[] = [
    {
      key: "setup",
      label: "SETUP",
      accent: "text-amber-300",
      icon: <Settings className="w-3.5 h-3.5 text-amber-400" />,
      items: [
        {
          id: "setup-beds",
          label: "Bed & Incubator Setup",
          subtitle: "IP_BED Master",
          icon: <BedDouble className="w-4 h-4" />,
          badge: counts.beds,
        },
        {
          id: "setup-medicines",
          label: "Medicine Master",
          subtitle: "Medicine List LOV",
          icon: <Pill className="w-4 h-4" />,
          badge: counts.medicines,
        },
        {
          id: "setup-advices",
          label: "Advice Master",
          subtitle: "IP_NICUADVICE (BN/EN)",
          icon: <BookOpen className="w-4 h-4" />,
          badge: counts.advices,
        },
        {
          id: "setup-users",
          label: "User & Security",
          subtitle: "EMR Accounts",
          icon: <ShieldCheck className="w-4 h-4" />,
          badge: counts.users,
        },
      ],
    },
    {
      key: "transactional",
      label: "TRANSACTIONAL",
      accent: "text-sky-300",
      icon: <Activity className="w-3.5 h-3.5 text-sky-400" />,
      items: [
        {
          id: "tx-admission",
          label: "Patient Registration & Admit",
          subtitle: "Auto PK (prc_build_pk)",
          icon: <UserPlus className="w-4 h-4" />,
        },
        {
          id: "tx-discharge",
          label: "NICU Discharge Summary",
          subtitle: "Step1 & Step2 Clinical Form",
          icon: <FileText className="w-4 h-4" />,
          badge: counts.discharges,
        },
        {
          id: "tx-registry",
          label: "Admitted Patient Registry",
          subtitle: "Live Inpatient Census",
          icon: <Users className="w-4 h-4" />,
          badge: counts.admissions,
        },
      ],
    },
    {
      key: "reports",
      label: "REPORTS",
      accent: "text-emerald-300",
      icon: <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />,
      items: [
        {
          id: "rpt-discharge",
          label: "NICU Discharge Report",
          subtitle: "Official A4 Print / PDF",
          icon: <Printer className="w-4 h-4" />,
        },
        {
          id: "rpt-register",
          label: "Admission & Discharge Register",
          subtitle: "Printable Hospital Log",
          icon: <ClipboardList className="w-4 h-4" />,
        },
      ],
    },
  ];

  const handleSelect = (id: NavSectionId) => {
    onSelectNav(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-slate-100 border-r border-slate-800/80 shadow-2xl select-none">
      {/* Brand Header */}
      <div className="h-16 px-3.5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 via-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/25 shrink-0">
            <Baby className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm tracking-tight text-white truncate">
                  NICU EMR
                </span>
                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase bg-sky-500/20 text-sky-300 rounded border border-sky-400/30">
                  HMS
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">
                Discharge &amp; Inpatient Suite
              </p>
            </div>
          )}
        </div>

        {/* Collapse Button (Desktop) */}
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
          title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        {/* Close Button (Mobile) */}
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Database Pill */}
      {!collapsed && (
        <div className="px-3.5 py-2.5 border-b border-slate-800/70">
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-300 font-medium truncate">
              <Database className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">{dbProviderLabel}</span>
            </span>
            <span
              className={`flex items-center gap-1 font-bold shrink-0 ${
                dbStatus === "online"
                  ? "text-emerald-400"
                  : dbStatus === "offline"
                  ? "text-rose-400"
                  : "text-amber-400"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dbStatus === "online"
                    ? "bg-emerald-400 animate-pulse"
                    : dbStatus === "offline"
                    ? "bg-rose-400"
                    : "bg-amber-400 animate-ping"
                }`}
              />
              {dbStatus === "online" ? "Live" : dbStatus === "offline" ? "Off" : "..."}
            </span>
          </div>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groups.map((group) => {
          const isOpen = openGroups[group.key] !== false;
          return (
            <div key={group.key}>
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  className="w-full px-2.5 py-1.5 mb-1 flex items-center justify-between text-[10px] font-black tracking-widest uppercase rounded-lg hover:bg-slate-800/50 transition-colors"
                >
                  <span className={`flex items-center gap-1.5 ${group.accent}`}>
                    {group.icon}
                    <span>{group.label}</span>
                  </span>
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </button>
              ) : (
                <div className="border-t border-slate-800/80 my-2 pt-2 flex justify-center">
                  {group.icon}
                </div>
              )}

              {(collapsed || isOpen) && (
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const isActive = activeNav === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelect(item.id)}
                          title={collapsed ? `${item.label} (${group.label})` : undefined}
                          className={`w-full flex items-center gap-2.5 rounded-xl transition-all ${
                            collapsed ? "justify-center p-2.5" : "px-2.5 py-2"
                          } ${
                            isActive
                              ? "bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-lg shadow-sky-900/40 ring-1 ring-sky-400/40"
                              : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                          }`}
                        >
                          <span
                            className={`shrink-0 ${
                              isActive ? "text-white" : "text-slate-400"
                            }`}
                          >
                            {item.icon}
                          </span>
                          {!collapsed && (
                            <>
                              <div className="flex-1 text-left min-w-0">
                                <div className="text-xs font-bold leading-tight truncate">
                                  {item.label}
                                </div>
                                <div
                                  className={`text-[10px] truncate mt-0.5 ${
                                    isActive ? "text-sky-100/90" : "text-slate-500"
                                  }`}
                                >
                                  {item.subtitle}
                                </div>
                              </div>
                              {item.badge !== undefined && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                                    isActive
                                      ? "bg-white/20 text-white"
                                      : "bg-slate-800 text-slate-300 border border-slate-700"
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer: Logged-in User & Sign Out */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/60 shrink-0">
        {!collapsed ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-xs font-black text-white uppercase shrink-0">
                {(currentUser?.username || "A").slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {currentUser?.username || "admin"}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {currentUser?.role || "Administrator"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex justify-center p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Left Sidebar */}
      <aside
        className={`no-print hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? "w-[72px]" : "w-[272px]"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[272px] max-w-[82vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
