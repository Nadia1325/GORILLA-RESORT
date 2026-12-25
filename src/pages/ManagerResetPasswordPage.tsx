import { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { api } from "../api";

const MIN_LENGTH = 8;

function EyeIcon({ slash = false }: { slash?: boolean }) {
  return slash ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83M9.88 4.24A10.94 10.94 0 0 1 12 4c5 0 8.5 5 8.5 5a15.5 15.5 0 0 1-3.02 3.42M6.61 6.62C4.62 8.08 3.5 10 3.5 10S7 15 12 15c.73 0 1.43-.1 2.09-.27" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8"/>
    </svg>
  );
}

type LinkState = "checking" | "valid" | "invalid" | "done";

export default function ManagerResetPasswordPage(){
  const [params]=useSearchParams(); const navigate=useNavigate(); const token=params.get("token")||"";
  const [linkState,setLinkState]=useState<LinkState>(token ? "checking" : "invalid");
  const [password,setPassword]=useState(""); const [confirm,setConfirm]=useState(""); const [showPassword,setShowPassword]=useState(false); const [showConfirm,setShowConfirm]=useState(false);
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);

  // Check the link as soon as the page opens, so an expired link says so up front.
  useEffect(()=>{
    if(!token) return;
    let cancelled=false;
    api.checkResetToken(token)
      .then(r=>{ if(!cancelled) setLinkState(r.valid ? "valid" : "invalid"); })
      .catch(()=>{ if(!cancelled) setLinkState("valid"); }); // network hiccup: let the submit decide
    return ()=>{ cancelled=true; };
  },[token]);

  // After success, take the manager back to the login screen.
  useEffect(()=>{
    if(linkState!=="done") return;
    const timer=window.setTimeout(()=>navigate("/manager"),4000);
    return ()=>window.clearTimeout(timer);
  },[linkState,navigate]);

  const tooShort=password.length>0 && password.length<MIN_LENGTH;
  const mismatch=confirm.length>0 && password!==confirm;

  const submit=async(e:FormEvent)=>{
    e.preventDefault(); setError("");
    if(password.length<MIN_LENGTH){setError(`Use at least ${MIN_LENGTH} characters.`);return;}
    if(password!==confirm){setError("The two passwords do not match.");return;}
    setBusy(true);
    try{ await api.resetPassword(token,password); setLinkState("done"); }
    catch(err){
      const message=err instanceof Error?err.message:"Could not reset password.";
      if(/invalid|expired|used/i.test(message)) setLinkState("invalid"); else setError(message);
    }
    finally{setBusy(false);}
  };

  return <main className="min-h-screen bg-sand-50 px-4 py-16 dark:bg-tide-950 sm:px-6"><div className="mx-auto max-w-md"><Link to="/manager" className="text-sm font-semibold text-tide-700 dark:text-gold-300">← Manager login</Link><div className="card-surface mt-8 rounded-3xl p-7 shadow-card sm:p-10"><span className="eyebrow">Account recovery</span><h1 className="mt-3 font-display text-4xl text-tide-900 dark:text-sand-50">Reset manager password</h1>

    {linkState==="checking" && <p className="mt-7 flex items-center gap-2 text-sm text-ink/70 dark:text-sand-100/70"><Loader2 className="h-4 w-4 animate-spin"/>Checking your reset link…</p>}

    {linkState==="invalid" && <div className="mt-7 space-y-4">
      <div className="flex gap-3 rounded-xl bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"><XCircle className="mt-0.5 h-5 w-5 shrink-0"/><p>This reset link is invalid, has already been used, or has expired (links work for 30 minutes). Request a new one from the manager login page using <b>“Forgot password?”</b>.</p></div>
      <button onClick={()=>navigate("/manager")} className="btn-primary w-full">Go to manager login</button>
    </div>}

    {linkState==="done" && <div className="mt-7 space-y-4">
      <div className="flex gap-3 rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0"/><p>Password changed successfully. For safety, every device was signed out. Taking you to the login page…</p></div>
      <button onClick={()=>navigate("/manager")} className="btn-primary w-full">Sign in now</button>
    </div>}

    {linkState==="valid" && <form onSubmit={submit} className="mt-7 space-y-4">
      <p className="text-sm text-ink/60 dark:text-sand-100/60">Choose a new password with at least {MIN_LENGTH} characters. A mix of letters, numbers and symbols is strongest.</p>
      <div className="relative"><input required minLength={MIN_LENGTH} type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={`New password (${MIN_LENGTH}+ characters)`} className="w-full rounded-xl border p-3 pr-12 dark:bg-tide-950" autoComplete="new-password" autoFocus/><button type="button" onClick={()=>setShowPassword(v=>!v)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-gold-500 transition hover:text-gold-300" aria-label={showPassword?"Hide new password":"Show new password"} title={showPassword?"Hide new password":"Show new password"}><EyeIcon slash={showPassword}/></button></div>
      {tooShort && <p className="-mt-2 text-xs text-red-700 dark:text-red-300">{MIN_LENGTH - password.length} more character{MIN_LENGTH - password.length===1?"":"s"} needed.</p>}
      <div className="relative"><input required minLength={MIN_LENGTH} type={showConfirm?"text":"password"} value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Confirm new password" className="w-full rounded-xl border p-3 pr-12 dark:bg-tide-950" autoComplete="new-password"/><button type="button" onClick={()=>setShowConfirm(v=>!v)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-gold-500 transition hover:text-gold-300" aria-label={showConfirm?"Hide confirmed password":"Show confirmed password"} title={showConfirm?"Hide confirmed password":"Show confirmed password"}><EyeIcon slash={showConfirm}/></button></div>
      {mismatch && <p className="-mt-2 text-xs text-red-700 dark:text-red-300">The passwords do not match yet.</p>}
      <button disabled={busy} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60">{busy&&<Loader2 className="h-4 w-4 animate-spin"/>}{busy?"Saving…":"Save new password"}</button>
      {error&&<div role="alert" className="rounded-xl bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">{error}</div>}
    </form>}
  </div></div></main>
}
