import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  CreditCard,
  PlusCircle,
  List,
  Star,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Hotel,
  Users,
  ConciergeBell,
  MessageSquare,
  Award,
  Globe,
  FileText,
  Percent,
  Sparkles,
  BedDouble,
  X,
} from "lucide-react";

// Navigation grouped by the job the hotelier is doing, not by data model.
const GROUPS = [
  {
    label: "Today",
    links: [
      { name: "Dashboard", path: "/Owner", icon: LayoutDashboard, end: true },
      { name: "Front Desk", path: "/Owner/front-desk", icon: CalendarCheck },
      { name: "Housekeeping", path: "/Owner/housekeeping", icon: Sparkles },
    ],
  },
  {
    label: "Rooms",
    links: [
      { name: "Room List", path: "/Owner/list-room", icon: BedDouble },
      { name: "Add Room", path: "/Owner/add-room", icon: PlusCircle },
    ],
  },
  {
    label: "Property",
    links: [
      { name: "Hotels", path: "/Owner/hotel-management", icon: Building2 },
      { name: "Destinations", path: "/Owner/destinations", icon: Globe },
      { name: "Offers", path: "/Owner/offers", icon: Star },
      { name: "Pricing", path: "/Owner/pricing", icon: Percent },
    ],
  },
  {
    label: "Money",
    links: [
      { name: "Payments", path: "/Owner/payments", icon: CreditCard },
      { name: "Reports", path: "/Owner/reports", icon: FileText },
      { name: "Analytics", path: "/Owner/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "People",
    links: [
      { name: "Staff", path: "/Owner/staff-management", icon: Users },
      { name: "Services", path: "/Owner/service-management", icon: ConciergeBell },
      { name: "Guest Reviews", path: "/Owner/reviews", icon: MessageSquare },
      { name: "Testimonials", path: "/Owner/testimonials", icon: Award },
    ],
  },
];

const LINK_BASE =
  "group flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors";
const LINK_IDLE =
  "text-muted hover:bg-sunken hover:text-adaptive";
const LINK_ACTIVE = "bg-[var(--gold-soft)] text-adaptive";

const SidebarContent = ({ collapsed, onToggleCollapse, onNavigate }) => {
  return (
    <div className="flex h-full flex-col bg-[var(--surface-panel)]">
      <div className={`flex h-16 shrink-0 items-center border-b border-line ${collapsed ? "justify-center px-2" : "justify-between px-4"}`}>
        <Link
          to="/Owner"
          className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
          aria-label="SmartStayX dashboard"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--action)] text-[var(--action-text)]">
            <Hotel className="h-4 w-4" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="truncate">
              <span className="block text-[15px] font-semibold leading-5 tracking-tight text-adaptive">
                SmartStayX
              </span>
              <span className="block text-[11px] leading-4 text-muted">Hotel operations</span>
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
        {GROUPS.map((group) => (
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

      <div className="shrink-0 border-t border-line p-2.5">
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
        className="hidden shrink-0 overflow-hidden border-r border-line lg:block"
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
