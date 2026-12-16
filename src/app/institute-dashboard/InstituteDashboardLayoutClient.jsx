"use client";

import { useState, useEffect, useRef } from "react";
import LogoutModal from "@/app/components/molecules/LogoutModal";
import InstituteSidebar from "@/app/components/organisms/InstituteSidebar";
import InstituteNavbar from "@/app/components/organisms/InstituteNavbar";
import Cookies from "js-cookie";
import { useRouter } from "next/navigation";
import { logoutUser } from "@/services/auth/logoutApi";
import { useAuth } from "@/context/AuthContext";
import { profileApi } from "@/services/institute/profileApi";
import { secureCookieOptions } from "@/utils/cookie";

export default function InstituteDashboardLayoutClient({
  children,
  initialRole,
  initialUser,
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const isLoggingOutRef = useRef(false);

  const router = useRouter();
  const { user, setUser, role: authRole, setRole, logout } = useAuth();

  useEffect(() => {
    const token = Cookies.get("token");
    if (isLoggingOutRef.current || !token) {
      router.replace("/login");
      return;
    }

    const role = Cookies.get("role") || initialRole;

    if (role !== "institute" && role !== "faculty") {
      router.replace("/login");
      return;
    }

    if (setRole && role && authRole !== role) {
      setRole(role);
    }

    // AuthContext lives only in memory, so a refresh (or opening a new
    // tab) loses the logged-in institute/faculty name/logo even though the
    // token cookie is still valid. Rehydrate it.
    if (!user) {
      // 1. Instant optimistic rehydration from cookie cache
      try {
        const raw = Cookies.get("userData");
        if (raw) {
          const parsed = JSON.parse(raw);
          const cachedUser =
            role === "faculty"
              ? parsed.faculty || parsed.user || parsed
              : parsed.institute || parsed.user || parsed;
          if (cachedUser) {
            setUser(cachedUser);
          }
        } else if (initialUser) {
          setUser(initialUser);
        }
      } catch (e) {
        console.error("Failed to parse cached userData:", e);
        if (initialUser) {
          setUser(initialUser);
        }
      }

      // 2. Fresh profile re-fetch from API for both institute and faculty
      profileApi
        .getProfile()
        .then((res) => {
          if (res?.data?.success && res.data.data) {
            const freshData = res.data.data;
            setUser(freshData);
            Cookies.set(
              "userData",
              JSON.stringify({ [role]: freshData, user: freshData, role }),
              secureCookieOptions(),
            );
          }
        })
        .catch((error) => {
          console.error("Failed to refresh profile:", error);
        });
    }
  }, [user, router, setUser, authRole, setRole, initialRole, initialUser]);

  const handleLogout = async () => {
    isLoggingOutRef.current = true;
    try {
      await logoutUser();
    } catch (error) {
      console.error("Logout API Error:", error);
    } finally {
      Cookies.remove("token");
      Cookies.remove("role");
      Cookies.remove("userData");
      if (logout) logout();

      router.replace("/login");
    }
  };

  return (
    <div className="h-screen flex overflow-hidden bg-slate-50 relative">
      {/* Fixed Sidebar */}
      <div className="h-screen shrink-0 z-20">
        <InstituteSidebar
          isOpen={isSidebarOpen}
          setShowLogoutModal={setShowLogoutModal}
          initialRole={initialRole}
          initialUser={initialUser}
        />
      </div>


      {/* Right Side */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Fixed Navbar */}
        {!showLogoutModal && (
          <div className="z-20">
            <InstituteNavbar
              isSidebarOpen={isSidebarOpen}
              setIsOpen={setIsSidebarOpen}
              setShowLogoutModal={setShowLogoutModal}
              initialRole={initialRole}
              initialUser={initialUser}
            />
          </div>
        )}

        {/* Scrollable Content with Background */}
        <main className="flex-1 overflow-y-auto relative">
          {/* Background Grid Layer */}
          <div className="absolute inset-0 z-0 pointer-events-none">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#f1f5f9_1px,transparent_1px),linear-gradient(to_bottom,#f1f5f9_1px,transparent_1px)] bg-[size:32px_32px] opacity-80" />
          </div>

          {/* Children Content Layer */}
          <div className="relative z-10 px-6 md:px-8 pt-2 pb-6">
            {children}
          </div>
        </main>
      </div>
      <LogoutModal
        open={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}