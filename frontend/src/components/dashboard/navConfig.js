import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  CreditCard,
  PlusCircle,
  Star,
  BarChart3,
  Users,
  ConciergeBell,
  MessageSquare,
  Award,
  Globe,
  FileText,
  Percent,
  Sparkles,
  BedDouble,
  Layers,
} from "lucide-react";

export const DASHBOARD_GROUPS = [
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
  {
    label: "Platform Admin",
    adminOnly: true,
    links: [
      { name: "Catalog & Types", path: "/Owner/admin-catalog", icon: Layers },
    ],
  },
];

export const isAdminRole = (role) => {
  const normalized = String(role || "").toLowerCase();
  return normalized === "super_admin" || normalized === "admin";
};

export const getVisibleGroups = (role) => {
  const admin = isAdminRole(role);
  return DASHBOARD_GROUPS.filter((g) => !g.adminOnly || admin);
};

export const getCommandItems = (role) =>
  getVisibleGroups(role).flatMap((group) =>
    group.links.map((link) => ({
      label: link.name,
      path: link.path,
      icon: link.icon,
      group: group.label,
    }))
  );

export const getBreadcrumbTitle = (pathname) => {
  const clean = pathname.replace(/\/+$/, "").toLowerCase();
  for (const group of DASHBOARD_GROUPS) {
    for (const link of group.links) {
      if (link.path.toLowerCase() === clean) return link.name;
    }
  }
  return "Overview";
};
