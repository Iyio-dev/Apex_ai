import React, { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { BookOpen, ClipboardList, Plus, Save, Trash2, RefreshCw, ShieldCheck, ChevronRight, Pencil, X, Search, Layers3, CircleHelp, CheckCircle2, Database } from "lucide-react";
import { api, errorText } from "../../api";
import { cx } from "./adminUI";
import {useAuth} from "../../context/AuthContext";
export function AdminNav() {
  const {user}=useAuth();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    api("/academic/admin/access").then(() => active && setAllowed(true)).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!allowed) return null;
  return <><NavLink end to="/admin" className={({isActive}) =>
    cx("workspace-nav-link",
      isActive ? "active" : "")
  }><ShieldCheck size={18}/> Content admin</NavLink>{user?.role==="admin"&&<NavLink to="/admin/data" className={({isActive})=>cx("workspace-nav-link",isActive?"active":"")}><Database size={18}/> Learning data</NavLink>}</>;
}

