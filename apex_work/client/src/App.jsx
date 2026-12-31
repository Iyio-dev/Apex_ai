import {useRevisionReminders} from "./features/profile/RevisionReminders";
import { ToastHost, toast } from "./components/ui/ToastHost";
import React, { createContext, useContext, useEffect, useState } from "react";
import { BrowserRouter, NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { LayoutDashboard, BookOpen, CalendarDays, ClipboardCheck, ChartNoAxesCombined, UserRound, BrainCircuit, LogOut, Menu, Plus, ArrowRight, CheckCircle2, Clock3, Target, Trash2, RefreshCw } from "lucide-react";
import { api, errorText } from "./api";
import { Auth, useAuth } from "./context/AuthContext";
import { Login } from "./features/auth/Login";
import { Landing } from "./features/Landing";
import { Shell } from "./layouts/Shell";
import { ApexLoader } from "./components/ui/ApexLoader";
function PwaStatusNotice() {
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    const handleUpdateReady = () => setUpdateReady(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("apex:pwa-update-ready", handleUpdateReady);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("apex:pwa-update-ready", handleUpdateReady);
    };
  }, []);

  if (!offline && !updateReady) return null;

  return (
    <div
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl items-center justify-between gap-4 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl"
      role="status"
      aria-live="polite"
    >
      <span>
        {offline
          ? "You’re offline. Reconnect to sign in or access your study materials."
          : "Reload to use the latest version of APEX."}
      </span>
      {updateReady && (
        <button
          type="button"
          className="shrink-0 rounded-lg bg-white/15 px-3 py-2 font-semibold hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={() => window.dispatchEvent(new Event("apex:pwa-apply-update"))}
        >
          Reload
        </button>
      )}
    </div>
  );
}

// Count a visible document once, including reloads. No cookies, visit ID or referrer.
function countLoad(){
  if(document.visibilityState!=='visible')return;
  document.removeEventListener('visibilitychange',countLoad);
  fetch((import.meta.env.VITE_API_URL||'')+'/api/v1/usage/load',{
    method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
    headers:{'Content-Type':'application/json'},body:'{}'
  }).catch(()=>{});
}
let checkedLoad=false;
function reportInitialLoad(role){
  if(checkedLoad)return;
  checkedLoad=true;
  if(role && role!=='student')return;
  document.addEventListener('visibilitychange',countLoad);
  countLoad();
}

export function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    api("/auth/me")
      .then((r) => {
        setUser(r.user);
        reportInitialLoad(r.user.role);
      })
      .catch((error) => {
        if(error.status===401)reportInitialLoad();
      })
      .finally(() => setLoading(false));
  }, []);
  useRevisionReminders(loading?undefined:user?.id,loading,user?.learningEnabled);
  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
    } catch (error) {
      if (error.status === 401) setUser(null);
      else toast("Sign-out failed. Please try again.", "error");
    }
  };
  if (loading) return <ApexLoader fullscreen message="Opening APEX…" />;
  return (
    <Auth.Provider value={{ user, setUser, logout }}>
      <PwaStatusNotice />
      <BrowserRouter>
        <ToastHost />
        <Routes>
          <Route path="/welcome" element={<Landing />} />
          <Route path="/" element={user ? <Shell /> : <Landing />} />
          <Route
            path="/login"
            element={user ? <Navigate to="/" /> : <Login />}
          />
          <Route
            path="/register"
            element={user ? <Navigate to="/profile" replace /> : <Login register />}
          />
          <Route
            path="/*"
            element={user ? <Shell /> : <Navigate to="/login" />}
          />
        </Routes>
      </BrowserRouter>
    </Auth.Provider>
  );
}
const links = [
  ["/", "Overview", LayoutDashboard],
  ["/profile", "Academic profile", UserRound],
  ["/syllabus", "Syllabus", BookOpen],
  ["/plans", "Study plans", CalendarDays],
  ["/assessment", "Daily assessment", ClipboardCheck],
  ["/progress", "Progress", ChartNoAxesCombined],
  ["/analysis", "AI analysis", BrainCircuit],
];
