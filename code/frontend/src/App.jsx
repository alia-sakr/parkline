import { Routes, Route, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

import HomePage from "./pages/HomePage.jsx";
import SignupPage from "./pages/SignupPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import SessionsPage from "./pages/Sessionspage.jsx";
import PaymentsPage from "./pages/PaymentsPage.jsx";
import MessagesPage from "./pages/MessagesPage.jsx";
import MyQRPage from "./pages/MyQRPage.jsx";
import PublicScanPage from "./pages/PublicScanPage.jsx";
import PayPage from './pages/PayPage';
import GatePage from "./pages/GatePage.jsx";
import { clearUser, getStoredUser, onAuthChange } from "./api";

const navItems = [
  { to: "/", label: "Home", exact: true },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/sessions", label: "Sessions" },
  { to: "/payments", label: "Payments" },
  { to: "/messages", label: "Messages" },
  { to: "/myqr", label: "My QR" },
];

// Guards and admins work the gate; they have no car of their own.
const staffNavItems = [
  { to: "/", label: "Home", exact: true },
  { to: "/gate", label: "Gate" },
];

const demoGateNavItems = [
  { to: "/", label: "Home", exact: true },
  { to: "/gate", label: "Gate simulator" },
];

function App() {
  const [user, setUser] = useState(getStoredUser);
  const navigate = useNavigate();

  // Update the sidebar and demo banner as soon as someone logs in or out.
  useEffect(() => onAuthChange(() => setUser(getStoredUser())), []);

  const handleLogout = () => {
    clearUser();
    navigate("/login");
  };

  const isStaff = user?.role === "guard" || user?.role === "admin";
  const visibleNav = !isStaff ? navItems : user?.isDemo ? demoGateNavItems : staffNavItems;

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">PL</div>
          <div className="sidebar-text">
            <div className="sidebar-title">ParkLine</div>
            <div className="sidebar-subtitle">Driver Portal</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                "sidebar-link" + (isActive ? " sidebar-link-active" : "")
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* FOOTER SECTION */}
        <div className="sidebar-footer">
          {!user ? (
            <>
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  "sidebar-link sidebar-link-ghost" +
                  (isActive ? " sidebar-link-active" : "")
                }
              >
                Sign in
              </NavLink>

              <NavLink
                to="/signup"
                className={({ isActive }) =>
                  "sidebar-link sidebar-link-primary" +
                  (isActive ? " sidebar-link-active" : "")
                }
              >
                Create account
              </NavLink>
            </>
          ) : (
            <>
              <div className="sidebar-user">
                Welcome, {user.user?.name || user.name}
              </div>

              <button
                className="sidebar-link sidebar-link-ghost"
                onClick={handleLogout}
                style={{
                  border: "none",
                  background: "transparent",
                  textAlign: "left",
                  padding: 0,
                  cursor: "pointer",
                }}
              >
                Logout
              </button>
            </>
          )}
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="main-area">
        {user?.isDemo && (
          <div className="demo-banner" role="status">
            <strong>Demo data</strong> · You&apos;re using a shared sample account. Everything here is
            made up, and it resets every night.
          </div>
        )}
        <header className="topbar">
          <div>
            <div className="topbar-title">ParkLine Driver Dashboard</div>
            <div className="topbar-subtitle">
              Manage your car, parking sessions, payments, and QR messages.
            </div>
          </div>
        </header>

        <main className="content-area">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/sessions" element={<SessionsPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/myqr" element={<MyQRPage />} />
            <Route path="/scan/:qrId" element={<PublicScanPage />} />
            <Route path="/pay/:id" element={<PayPage />} />
            <Route path="/gate" element={<GatePage />} />
          </Routes>
        </main>

        <footer className="app-footer">
          © {new Date().getFullYear()} ParkLine · QR-based smart parking
        </footer>
      </div>
    </div>
  );
}

export default App;
