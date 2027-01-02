import api from "../utils/axiosConfig";
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Image, Folder, FileText, ChartNoAxesColumn, Settings, ChevronDown, ChevronRight, LogOut, X } from "lucide-react";
import "../css/AdminSidebar.css";
const base = "/shree-vani/admin";
const main = [["Dashboard","/dashboard",LayoutDashboard,true],["Banner Management","/banner",Image,true],["Folder Management","/folders",Folder,false],["File Management","/files",FileText,false],["Reports","/reports",ChartNoAxesColumn,false]];
const settings = [["User Settings","/settings/profile",false],["Change Password","/settings/change-password",true],["Security Settings","/settings/security",true],["Session Management","/settings/session-management",true],["Login History","/settings/login-history",true]];
export default function AdminSidebar({sidebarOpen=false,onClose,onLogout,loggingOut=false,disabled=false}) {
 const {pathname}=useLocation(); const navigate=useNavigate();
 const [open,setOpen]=useState(true);
 const [canManage,setCanManage]=useState(false);
 useEffect(()=>{let live=true;api.get("/admin/users/admin/authentication/settings").then(()=>{if(live)setCanManage(true);}).catch(()=>{if(live)setCanManage(false);});return()=>{live=false;};},[]);
 useEffect(()=>{if(pathname.startsWith(base+"/settings/"))setOpen(true);},[pathname]);
 useEffect(()=>{if(!sidebarOpen)return; const close=e=>{if(e.key==="Escape")onClose?.();}; window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[sidebarOpen,onClose]);
 const go=path=>{if(disabled||loggingOut)return;onClose?.();navigate(base+path);};
 const selected=path=>pathname===base+path;
 return <>{sidebarOpen&&<button type="button" className="sva-overlay" aria-label="Close menu" onClick={onClose}/>}
 <aside id="common-admin-sidebar" className={`sva-sidebar ${sidebarOpen?"sva-open":""}`} aria-label="Admin sidebar">
 <div className="sva-brand"><img src="/images/Logo.png" alt="Shree Vani logo"/><div><strong>Shree Vani</strong><small>Admin Portal</small></div><button type="button" className="sva-close" aria-label="Close menu" onClick={onClose}><X size={20}/></button></div>
 <nav className="sva-nav" aria-label="Admin navigation">
 {main.map(([label,path,Icon,available])=><button key={path} type="button" className={`sva-item ${selected(path)?"sva-active":""}`} aria-current={selected(path)?"page":undefined} disabled={!available||disabled||loggingOut} title={!available?"Not yet available":undefined} onClick={()=>go(path)}><Icon size={23}/><span>{label}{!available&&<small className="sva-planned"> · Planned</small>}</span></button>)}
 <button type="button" className="sva-item" aria-expanded={open} aria-controls="sva-settings" onClick={()=>setOpen(v=>!v)}><Settings size={23}/><span>Settings</span>{open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
 {open&&<div className="sva-submenu" id="sva-settings">{(canManage?[...settings,["Security Center","/settings/security-center",true],["Authentication Audit Logs","/settings/audit",true],["Notification Management","/settings/notifications",true]]:settings).map(([label,path,available])=><button key={path} type="button" className={`sva-subitem ${selected(path)?"sva-active":""}`} aria-current={selected(path)?"page":undefined} disabled={!available||disabled||loggingOut} title={!available?"Not yet available":undefined} onClick={()=>go(path)}>{label}{!available&&<small className="sva-planned"> · Planned</small>}</button>)}</div>}
 </nav><button type="button" className="sva-item sva-logout" onClick={onLogout} disabled={disabled||loggingOut}><LogOut size={23}/><span>{loggingOut?"Logging out...":"Logout"}</span></button></aside></>;
}
