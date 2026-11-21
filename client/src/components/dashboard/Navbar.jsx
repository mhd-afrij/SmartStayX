import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Bell,
  User,
  Settings,
  LogOut,
  Hotel,
  ChevronDown,
  CalendarDays,
  CheckCheck,
  Loader2,
  Globe,
  DollarSign,
  Moon,
  Sun,
} from "lucide-react";
import { UserButton, useUser, useClerk } from "@clerk/clerk-react";
import { useAppContext } from "../../context/AppContext";
import toast from "react-hot-toast";

// Color mapping for notification types
const TYPE_COLORS = {
  new_booking: "var(--color-success)",
  payment_received: "var(--color-info)",
  check_in: "var(--color-success)",
  check_out: "var(--color-warning)",
  maintenance: "var(--color-danger)",
  cancellation: "var(--color-danger)",
  review: "var(--color-info)",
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

// DashboardNavbar — Owner dashboard top navigation bar with user menu and alerts
const Navbar = () => {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { axios, getToken, selectedHotelId, setSelectedHotelId, dashboardData, selectedCurrency, setSelectedCurrency, currencyOptions, selectedLanguage, setSelectedLanguage, languageOptions, theme, toggleTheme } = useAppContext();
  const [scrolled, setScrolled] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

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
      // silently fail
    } finally {
      setLoadingNotifs(false);
    }
  }, [axios, getToken]);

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
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user, fetchNotifications]);

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-ink/80 backdrop-blur-xl border-b border-adaptive/[0.06] shadow-[0_4px_30px_rgba(0,0,0,0.3)]"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      {/* Top bar summary and selectors */}
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex items-center gap-4">
          {/* Current date */}
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-adaptive/40" />
            <span className="text-sm text-adaptive/50 font-space">
              {new Date().toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>

          {/* Property selector */}
          {dashboardData?.allHotels?.length > 0 && (
            <div className="hidden sm:flex items-center gap-2 ml-4 pl-4 border-l border-adaptive/[0.06]">
              <Hotel className="w-4 h-4 text-adaptive/40" />
              <select
                value={selectedHotelId}
                onChange={(e) => setSelectedHotelId(e.target.value)}
                className="bg-transparent text-sm text-adaptive/70 border-none outline-none appearance-none cursor-pointer hover:text-adaptive/90 transition-colors"
              >
                <option value="all" className="bg-ink">All Properties</option>
                {dashboardData.allHotels.map((h) => (
                  <option key={h._id} value={h._id} className="bg-ink">
                    {h.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-adaptive/30" />
            </div>
          )}

          {/* Currency selector */}
          <div className="hidden sm:flex items-center gap-2 ml-4 pl-4 border-l border-adaptive/[0.06]">
            <DollarSign className="w-4 h-4 text-adaptive/40" />
            <select
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="bg-transparent text-sm text-adaptive/70 border-none outline-none appearance-none cursor-pointer hover:text-adaptive/90 transition-colors"
            >
              {currencyOptions.map((c) => (
                <option key={c.code} value={c.code} className="bg-ink">
                  {c.symbol} — {c.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-adaptive/30" />
          </div>

          {/* Language selector */}
          <div className="hidden sm:flex items-center gap-2 ml-4 pl-4 border-l border-adaptive/[0.06]">
            <Globe className="w-4 h-4 text-adaptive/40" />
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="bg-transparent text-sm text-adaptive/70 border-none outline-none appearance-none cursor-pointer hover:text-adaptive/90 transition-colors"
            >
              {languageOptions.map((l) => (
                <option key={l.code} value={l.code} className="bg-ink">
                  {l.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3 h-3 text-adaptive/30" />
          </div>
        </div>

        {/* Action buttons and menus */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="w-9 h-9 rounded-lg border border-adaptive/[0.06] bg-adaptive/[0.04] flex items-center justify-center hover:border-gold hover:text-gold transition-colors"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowSearch(!showSearch)}
            aria-label="Search"
            className="relative w-9 h-9 rounded-lg border border-adaptive/[0.06] bg-adaptive/[0.04] flex items-center justify-center hover:bg-adaptive/[0.08] transition-colors"
          >
            <Search className="w-4 h-4 text-adaptive/50" />
          </button>

          {/* Notifications dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-lg border border-adaptive/[0.06] bg-adaptive/[0.04] flex items-center justify-center hover:bg-adaptive/[0.08] transition-colors"
            >
              <Bell className="w-4 h-4 text-adaptive/50" />
              {unreadCount > 0 && (
                <>
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-alert text-[9px] font-bold text-adaptive flex items-center justify-center shadow-lg shadow-alert/30">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-alert animate-ping opacity-40" />
                </>
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-12 w-80 rounded-xl border border-adaptive/[0.08] bg-ink/95 backdrop-blur-xl shadow-2xl overflow-hidden"
                >
                  <div className="flex items-center justify-between p-3 border-b border-adaptive/[0.06]">
                    <p className="text-sm font-medium text-adaptive">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllAsRead}
                        className="flex items-center gap-1 text-xs text-gold/70 hover:text-gold transition-colors"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {loadingNotifs && notifications.length === 0 ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-5 h-5 text-adaptive/30 animate-spin" />
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="py-8 text-center">
                        <Bell className="w-8 h-8 mx-auto mb-2 text-adaptive/20" />
                        <p className="text-sm text-adaptive/40">No notifications yet</p>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => !n.isRead && handleMarkAsRead(n._id)}
                          className={`flex items-center gap-3 px-4 py-3 hover:bg-adaptive/[0.04] transition-colors cursor-pointer ${
                            !n.isRead ? "bg-adaptive/[0.02]" : ""
                          }`}
                        >
                          <div
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: TYPE_COLORS[n.type] || "var(--color-success)" }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-adaptive/80 truncate">{n.title}</p>
                            <p className="text-xs text-adaptive/40">{n.message}</p>
                            <p className="text-[10px] text-adaptive/30 mt-0.5">{timeAgo(n.createdAt)}</p>
                          </div>
                          {!n.isRead && (
                            <div className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg border border-adaptive/[0.06] bg-adaptive/[0.04] hover:bg-adaptive/[0.08] transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-gold flex items-center justify-center">
                <User className="w-3.5 h-3.5 text-on-accent" />
              </div>
              <span className="text-sm text-adaptive/70 hidden sm:block">
                {user?.username || user?.fullName || "Admin"}
              </span>
            </button>

            <AnimatePresence>
              {showProfile && (
                <motion.div
                  initial={false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-12 w-48 rounded-xl border border-adaptive/[0.08] bg-ink/95 backdrop-blur-xl shadow-2xl overflow-hidden"
                >
                  <div className="p-3 border-b border-adaptive/[0.06]">
                    <p className="text-sm text-adaptive/80">{user?.username || "Admin"}</p>
                    <p className="text-xs text-adaptive/40">{user?.primaryEmailAddress?.emailAddress || ""}</p>
                  </div>
                  <div className="p-1">
                    {[
                      { icon: User, label: "Profile" },
                      { icon: Settings, label: "Settings" },
                    ].map((item) => (
                      <button
                        key={item.label}
                        className="flex items-center gap-2 w-full px-3 py-2 text-sm text-adaptive/60 hover:text-adaptive hover:bg-adaptive/[0.06] rounded-lg transition-colors"
                      >
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </button>
                    ))}
                    <button
                      onClick={() => signOut()}
                      className="flex items-center gap-2 w-full px-3 py-2 text-sm text-alert/70 hover:text-alert hover:bg-alert/10 rounded-lg transition-colors mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.header>
  );
};

export default Navbar;
