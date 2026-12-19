import React from "react";
import {Navigate} from "react-router-dom";
import SessionManager from "./SessionManager";
export default function ProtectedRoute({children}){if(!sessionStorage.getItem("svAdminToken"))return <Navigate to="/shree-vani/admin/login" replace/>;return import.meta.env.VITE_SESSION_ENABLED==="true"?<SessionManager>{children}</SessionManager>:children;}
