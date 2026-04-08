import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Hash, FileText, Settings, Twitter, Menu, X } from "lucide-react";
import { useState } from "react";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/keywords",  icon: Hash,            label: "Keywords" },
  { to: "/reports",   icon: FileText,         label: "Reports" },
  { to: "/settings",  icon: Settings,         label: "Settings" },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-white">
      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-56 bg-[#0A0F1A] flex flex-col border-r border-[#1e293b]
          transform transition-transform duration-200
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          lg:relative lg:translate-x-0 lg:flex
        `}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 px-6 py-5 border-b border-[#1e293b]">
          <div className="w-7 h-7 bg-[#002FA7] flex items-center justify-center">
            <Twitter size={14} className="text-white" />
          </div>
          <span className="font-black text-white tracking-tight" style={{ fontFamily: 'Chivo' }}>
            X Monitor
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-6 space-y-1">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              data-testid={`nav-${label.toLowerCase()}`}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 text-sm font-medium transition-colors duration-150
                 ${isActive
                   ? "bg-[#002FA7] text-white"
                   : "text-[#9CA3AF] hover:text-white hover:bg-[#1e293b]"
                 }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="px-6 py-4 border-t border-[#1e293b]">
          <p className="text-[10px] uppercase tracking-widest text-[#4B5563]">Personal Tool</p>
        </div>
      </aside>

      {/* Overlay (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-14 bg-white border-b border-[#E5E7EB] flex items-center px-4 md:px-8 gap-4 sticky top-0 z-20">
          <button
            className="lg:hidden text-[#4B5563] hover:text-[#0A0F1A]"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            data-testid="mobile-menu-toggle"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-xs text-[#4B5563]">Live</span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 bg-[#F9FAFB]">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
