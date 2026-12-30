import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useUser } from "@clerk/clerk-react";
import {
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { assets } from "../../assets/assets";
import { useAppContext } from "../../context/useAppContext";
import { getVisibleGroups } from "./navConfig";

const LINK_BASE =
  "group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";
const LINK_IDLE =
  "text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]";
const LINK_ACTIVE =
  "bg-[var(--accent-soft)] font-semibold text-[var(--accent)] ring-1 ring-[var(--accent)]/25";

const formatRoleLabel = (role) => {
  const normalized = String(role || "").toLowerCase().trim();
  if (!normalized || normalized === "owner" || normalized === "hotel_owner" || normalized === "super_admin" || normalized === "admin") {
    return "Super Admin";
  }
  return String(role).replace(/_/g, " ");
};

const SidebarContent = ({ collapsed, onToggleCollapse, onNavigate }) => {
  const { user } = useUser();
  const {
    userRole,
    dashboardData,
    selectedHotelId,
    setSelectedHotelId,
    selectedCurrency,
    setSelectedCurrency,
    currencyOptions,
    selectedLanguage,
    setSelectedLanguage,
    languageOptions,
  } = useAppContext();
  const role = userRole || user?.publicMetadata?.role || "owner";
  const groups = getVisibleGroups(role);
  const displayName = user?.fullName || user?.firstName || user?.username || "Super Admin";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-full flex-col bg-[var(--surface-panel)]">
      <div className={`flex h-16 shrink-0 items-center border-b border-line ${collapsed ? "justify-center px-2" : "justify-between px-4"}`}>
        <Link
          to="/Owner"
          className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
          aria-label="SmartStayX dashboard"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-raised)] shadow-[var(--shadow-sm)]">
            <img src={assets.logoMarkDark} alt="" className="block h-5 w-5 object-contain dark:hidden" aria-hidden="true" />
            <img src={assets.logoMarkLight} alt="" className="hidden h-5 w-5 object-contain dark:block" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="min-w-0 truncate">
              <span className="block text-[14px] font-semibold leading-4 tracking-[0.04em] text-adaptive">
                SMARTSTAY<span className="text-[var(--accent)]">X</span>
              </span>
              <span className="mt-0.5 block text-[11px] leading-3.5 text-muted">Hotel operations</span>
            </span>
          )}
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-md p-1.5 text-muted hover:bg-sunken hover:text-adaptive lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4" aria-label="Owner navigation">
        {groups.map((group) => (
          <div key={group.label} className="mb-5 last:mb-2">
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.links.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.end}
                    onClick={onNavigate}
                    title={collapsed ? item.name : undefined}
                    className={({ isActive }) =>
                      `${LINK_BASE} ${isActive ? LINK_ACTIVE : LINK_IDLE} ${collapsed ? "justify-center px-0" : ""}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-gold" : "text-muted group-hover:text-adaptive"}`}
                          aria-hidden="true"
                        />
                        {!collapsed && <span className="truncate">{item.name}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-line p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
        {onNavigate && (
          <div className="space-y-2 border-b border-line pb-2.5 lg:hidden">
            {dashboardData?.allHotels?.length > 0 && (
              <select
                value={selectedHotelId}
                onChange={(e) => setSelectedHotelId(e.target.value)}
                aria-label="Mobile property selector"
                className="w-full rounded-lg border border-line bg-sunken px-2.5 py-2 text-xs font-medium text-adaptive outline-none"
              >
                <option value="all">All properties</option>
                {dashboardData.allHotels.map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.name}
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="Mobile currency"
                className="w-full rounded-lg border border-line bg-sunken px-2 py-2 text-xs font-medium text-adaptive outline-none"
              >
                {currencyOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} · {c.code}
                  </option>
                ))}
              </select>
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                aria-label="Mobile language"
                className="w-full rounded-lg border border-line bg-sunken px-2 py-2 text-xs font-medium text-adaptive outline-none"
              >
                {languageOptions.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        <div className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 ${collapsed ? "justify-center px-0" : ""}`}>
          {user?.imageUrl ? (
            <img
              src={user.imageUrl}
              alt={displayName}
              className="h-7 w-7 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold/20 text-[11px] font-semibold text-gold">
              {initials}
            </span>
          )}
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-adaptive">{displayName}</p>
              <p className="truncate text-[10px] uppercase tracking-wider text-muted">{formatRoleLabel(role)}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className={`hidden w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-muted transition-colors hover:bg-sunken hover:text-adaptive lg:flex ${collapsed ? "justify-center px-0" : ""}`}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          title={collapsed ? "Expand navigation" : "Collapse navigation"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// Sidebar — grouped owner navigation; persistent rail on desktop, drawer on mobile.
const Sidebar = ({ mobileOpen, onMobileClose }) => {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("smartstayx-owner-sidebar") === "collapsed"
  );

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      localStorage.setItem("smartstayx-owner-sidebar", value ? "expanded" : "collapsed");
      return !value;
    });
  };

  useEffect(() => {
    onMobileClose?.();
    // Route changes close the mobile drawer, not the desktop rail.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onMobileClose?.();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onMobileClose]);

  return (
    <>
      <motion.aside
        animate={{ width: collapsed ? 76 : 264 }}
        transition={{ duration: 0.2, ease: [0.22, 0.61, 0.36, 1] }}
        className="hidden sticky top-0 h-dvh shrink-0 overflow-hidden border-r border-line bg-[var(--surface-panel)] lg:flex lg:flex-col"
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </motion.aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onMobileClose}
              className="absolute inset-0 bg-[var(--overlay)]"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: [0.22, 0.61, 0.36, 1] }}
              className="absolute inset-y-0 left-0 w-[min(288px,86vw)] border-r border-line shadow-[var(--shadow-lg)]"
            >
              <SidebarContent
                collapsed={false}
                onToggleCollapse={() => {}}
                onNavigate={onMobileClose}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
