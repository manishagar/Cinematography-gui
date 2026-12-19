export const token = () => sessionStorage.getItem("svAdminToken");
export function sessionId(t=token()){try{return JSON.parse(atob(t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).sid;}catch{return null;}}
export function clearSession(){sessionStorage.removeItem("svAdminToken");sessionStorage.removeItem("svAdminUsername");}
export function exitSession(){clearSession();window.location.replace("/shree-vani/admin/login");}
