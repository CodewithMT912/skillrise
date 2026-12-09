
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Video,
  Users,
  Settings,
  ArrowLeft,
  GraduationCap,
  Layers,
  BarChart3,
  ClipboardList,
  Award,
} from "lucide-react";

import "../../styles/admin/AdminSidebar.css";

const menuItems = [
  {
    name: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    name: "Courses",
    href: "/admin/courses",
    icon: BookOpen,
  },
  {
    name: "Analytics",
    href: "/admin/analytics",
    icon: BarChart3,
  },
  {
    name: "Sections Management",
    href: "/admin/sections",
    icon: Layers,
  },
  {
    name: "Videos",
    href: "/admin/videos",
    icon: Video,
  },
  {
    name: "Final Exam Management",
    href: "/admin/final-exams",
    icon: ClipboardList,
  },
  {
    name: "Exam Results",
    href: "/admin/exam-results",
    icon: Award,
  },
  {
    name: "Students",
    href: "/admin/students",
    icon: Users,
  },
  {
    name: "Settings",
    href: "/admin/settings",
    icon: Settings,
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="admin-sidebar">
      <Link href="/admin" className="admin-sidebar-logo">
        <span className="admin-logo-icon">
          <GraduationCap size={25} />
        </span>

        <span>
          Skill<span className="admin-logo-highlight">Rise</span>
          <small>ADMIN PANEL</small>
        </span>
      </Link>

      <div className="admin-sidebar-label">MAIN MENU</div>

      <nav className="admin-sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;

          const active =
            pathname === item.href ||
            (item.href !== "/admin" &&
              pathname.startsWith(item.href));

          return (
            <Link
              href={item.href}
              key={item.name}
              className={`admin-sidebar-link ${
                active ? "active" : ""
              }`}
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="admin-sidebar-bottom">
        <Link href="/" className="admin-back-home">
          <ArrowLeft size={18} />
          Back to Website
        </Link>

        <div className="admin-sidebar-version">
          SkillRise Admin <span>v1.0</span>
        </div>
      </div>
    </aside>
  );
}
