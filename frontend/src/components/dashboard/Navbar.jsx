import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Bell,
  LogOut,
  Hotel,
  ChevronDown,
  Search,
  CheckCheck,
  Loader2,
  Globe,
  Menu,
  ExternalLink,
  UserRound,
  RefreshCw,
} from "lucide-react";
import { useUser, useClerk } from "@clerk/clerk-react";
import { useAppContext } from "../../context/useAppContext";
import toast from "react-hot-toast";
import ThemeToggle from "./ThemeToggle";
import CommandMenu from "../ui/CommandMenu";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../ui/Breadcrumb";
import { getBreadcrumbTitle, getCommandItems } from "./navConfig";

// Notification dot colour by type; semantic tokens only.
const TYPE_COLORS = {
  new_booking: "var(--success)",
  payment_received: "var(--info)",
  check_in: "var(--success)",
  check_out: "var(--warning)",
  maintenance: "var(--danger)",
  cancellation: "var(--danger)",
  review: "var(--info)",
};

// Format a date string as a relative time (e.g., "5m ago")
const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
};

const SELECT_CLASS =
  "cursor-pointer appearance-none border-none bg-transparent pr-5 text-[12px] font-medium text-adaptive outline-none [&>option]:bg-[var(--surface-panel)] [&>option]:text-[var(--text)]";

const PILL_WRAP_CLASS =
  "relative hidden h-8 items-center gap-1.5 rounded-lg border border-line bg-sunken/70 px-2.5 transition-colors hover:border-[var(--border-strong)] hover:bg-sunken";

// DashboardNavbar — owner top bar: property, currency, language, alerts, account.
const Navbar = ({ onOpenNav }) => {
  const { user } = useUser();
  const { signOut } = useClerk();
  const location = useLocation();
  const {
    axios,
    getToken,
    refreshRole,
    userRole,
    selectedHotelId,
    setSelectedHotelId,
    dashboardData,
    selectedCurrency,
    setSelectedCurrency,
    currencyOptions,
    selectedLanguage,
    setSelectedLanguage,
    languageOptions,
  } = useAppContext();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showCommand, setShowCommand] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [refreshingRole, setRefreshingRole] = useState(false);
  const menusRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const pageTitle = getBreadcrumbTitle(location.pathname);
  const commandItems = getCommandItems(userRole || user?.publicMetadata?.role || "owner");

  // Fetch latest notifications from the API
  const fetchNotifications = useCallback(async () => {
    try {
      setLoadingNotifs(true);
      const { data } = await axios.get("/api/notifications?limit=20", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // silently fail — the bell is not task-critical
    } finally {
      setLoadingNotifs(false);
    }
  }, [axios, getToken]);

  // Refresh role from backend
  const handleRefreshRole = useCallback(async () => {
    setRefreshingRole(true);
    try {
      const result = await refreshRole();
      if (result.success) {
        toast.success(`Role refreshed: ${result.role}`);
      } else {
        toast.error(result.message || "Failed to refresh role");
      }
    } catch {
      toast.error("Failed to refresh role");
    } finally {
      setRefreshingRole(false);
    }
  }, [refreshRole]);

  // Mark a single notification as read
  const handleMarkAsRead = useCallback(async (notificationId) => {
    try {
      const { data } = await axios.put(`/api/notifications/${notificationId}/read`, {}, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      toast.error("Failed to mark notification as read");
    }
  }, [axios, getToken]);

  // Mark all notifications as read
  const handleMarkAllAsRead = useCallback(async () => {
    try {
      const { data } = await axios.put("/api/notifications/read-all", {}, {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });
      if (data.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        toast.success("All notifications marked as read");
      }
    } catch {
      toast.error("Failed to mark all as read");
    }
  }, [axios, getToken]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) fetchNotifications();
    });
    const interval = setInterval(fetchNotifications, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user, fetchNotifications]);

  // Menus close on outside click and Escape.
  useEffect(() => {
    if (!showNotifications && !showProfile) return undefined;
    const onPointerDown = (event) => {
      if (menusRef.current && !menusRef.current.contains(event.target)) {
        setShowNotifications(false);
        setShowProfile(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showNotifications, showProfile]);

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-line bg-[var(--surface-panel)]">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenNav}
            className="-ml-1 rounded-md p-2 text-muted hover:bg-sunken hover:text-adaptive lg:hidden"
            aria-label="Open navigation"
            aria-controls="owner-main"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Breadcrumb className="hidden sm:flex">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink to="/Owner">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              {pageTitle !== "Dashboard" && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage>{pageTitle}</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>

          {dashboardData?.allHotels?.length > 0 && (
            <div className={`${PILL_WRAP_CLASS} ml-1 md:flex`}>
              <Hotel className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <select
                value={selectedHotelId}
                onChange={(e) => setSelectedHotelId(e.target.value)}
                className={`${SELECT_CLASS} max-w-[11rem] truncate`}
                aria-label="Property"
              >
                <option value="all">All properties</option>
                {dashboardData.allHotels.map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-muted" aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCommand(true)}
            aria-label="Quick navigation search"
            className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-sunken/70 px-2.5 text-xs text-muted transition-colors hover:border-[var(--border-strong)] hover:bg-sunken hover:text-adaptive md:inline-flex"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Search</span>
            <kbd className="rounded border border-line bg-panel px-1 text-[10px] font-mono text-muted">⌘K</kbd>
          </button>

          <ThemeToggle className="h-8 w-8 rounded-lg border border-line bg-sunken/70 hover:border-[var(--border-strong)]" />

          <div className={`${PILL_WRAP_CLASS} lg:flex`}>
            <select
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className={SELECT_CLASS}
              aria-label="Currency"
            >
              {currencyOptions.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} · {c.code}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-muted" aria-hidden="true" />
          </div>

          <div className={`${PILL_WRAP_CLASS} lg:flex`}>
            <Globe className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className={SELECT_CLASS}
              aria-label="Language"
            >
              {languageOptions.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-muted" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-1.5 border-l border-line pl-2" ref={menusRef}>
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setShowProfile(false);
                }}
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                aria-expanded={showNotifications}
                className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-sunken/70 text-muted transition-colors hover:border-[var(--border-strong)] hover:bg-sunken hover:text-adaptive"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-[9px] font-bold leading-none text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence initial={false}>
                {showNotifications && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-11 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-panel shadow-[var(--shadow-lg)]"
                  >
                    <div className="flex items-center justify-between border-b border-line px-4 py-3">
                      <p className="text-sm font-semibold text-adaptive">Notifications</p>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllAsRead}
                          className="press-scale flex items-center gap-1 text-xs font-medium text-gold hover:text-[var(--accent-hover)]"
                        >
                          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto overscroll-contain">
                      {loadingNotifs && notifications.length === 0 ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="h-5 w-5 animate-spin text-muted" aria-hidden="true" />
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center">
                          <Bell className="mx-auto mb-2 h-7 w-7 text-muted" aria-hidden="true" />
                          <p className="text-sm text-muted">No notifications yet</p>
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            type="button"
                            key={n._id}
                            onClick={() => !n.isRead && handleMarkAsRead(n._id)}
                            className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-sunken ${
                              n.isRead ? "" : "bg-[var(--accent-soft)]/40"
                            }`}
                          >
                            <span
                              className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: TYPE_COLORS[n.type] || "var(--success)" }}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-adaptive">
                                {n.title}
                              </span>
                              <span className="block text-xs leading-5 text-muted">{n.message}</span>
                              <span className="mt-0.5 block text-[11px] text-muted">
                                {timeAgo(n.createdAt)}
                              </span>
                            </span>
                            {!n.isRead && (
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-label="Unread" />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfile((v) => !v);
                  setShowNotifications(false);
                }}
                aria-expanded={showProfile}
                aria-haspopup="menu"
                className="flex h-8 items-center gap-2 rounded-lg border border-line bg-sunken/70 pl-1 pr-2 transition-colors hover:border-[var(--border-strong)] hover:bg-sunken"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--action)] text-[11px] font-semibold uppercase text-[var(--action-text)]">
                  {(user?.username || user?.firstName || user?.fullName || "A").slice(0, 1)}
                </span>
                <span className="hidden max-w-[8rem] truncate text-[12px] font-medium text-adaptive sm:block">
                  {user?.username || user?.fullName || "Admin"}
                </span>
                <ChevronDown className="hidden h-3 w-3 text-muted sm:block" aria-hidden="true" />
              </button>

              <AnimatePresence initial={false}>
                {showProfile && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    transition={{ duration: 0.15 }}
                    role="menu"
                    className="absolute right-0 top-11 w-56 overflow-hidden rounded-xl border border-line bg-panel shadow-[var(--shadow-lg)]"
                  >
                    <div className="border-b border-line px-4 py-3">
                      <p className="truncate text-sm font-medium text-adaptive">
                        {user?.username || "Admin"}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {user?.primaryEmailAddress?.emailAddress || ""}
                      </p>
                    </div>
                    <div className="p-1">
                      <Link
                        to="/my-account"
                        role="menuitem"
                        onClick={() => setShowProfile(false)}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-[13px] text-adaptive hover:bg-sunken"
                      >
                        <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
                        My account
                      </Link>
                      <Link
                        to="/"
                        role="menuitem"
                        onClick={() => setShowProfile(false)}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-[13px] text-adaptive hover:bg-sunken"
                      >
                        <ExternalLink className="h-4 w-4 text-muted" aria-hidden="true" />
                        Guest site
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleRefreshRole}
                        disabled={refreshingRole}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-[13px] text-adaptive hover:bg-sunken disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <RefreshCw className={`h-4 w-4 text-muted ${refreshingRole ? "animate-spin" : ""}`} aria-hidden="true" />
                        {refreshingRole ? "Refreshing role…" : "Refresh role"}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => signOut()}
                        className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-[13px] text-alert hover:bg-[var(--danger-bg)]"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      <CommandMenu open={showCommand} onOpenChange={setShowCommand} items={commandItems} />
    </header>
  );
};

export default Navbar;
