'use client';
import Link from "next/link";
import { useState, type FormEvent } from 'react';
import { browserClient } from '../../lib/supabase/client';
import { useRouter } from 'next/navigation';
import { Brand } from '../components';
export default function AuthForm({ready,next='/',callbackError=false,recovery=false}:{ready:boolean;next?:string;callbackError?:boolean;recovery?:boolean}) {
 const router=useRouter();
 const [mode,setMode]=useState<'login'|'signup'|'forgot'|'recovery'>(recovery?'recovery':'login');const [busy,setBusy]=useState(false);const [message,setMessage]=useState(callbackError?'קישור הכניסה פג או אינו תקין. נסו שוב.':'');
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage('');const f=new FormData(e.currentTarget);const email=String(f.get('email')||'').trim();const password=String(f.get('password')||'');try{const c=browserClient();
 if(mode==='login'){const {error}=await c.auth.signInWithPassword({email,password});if(error)throw error;{router.replace(next);router.refresh();}}
 else if(mode==='signup'){const {data,error}=await c.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+'/auth/callback?next='+encodeURIComponent(next)}});if(error)throw error;if(data.session){router.replace(next);router.refresh();}else setMessage('בדקו את הדוא״ל לאישור החשבון. לאחר האישור אפשר להתחבר.');}
 else if(mode==='forgot'){const {error}=await c.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/auth/callback?next=%2Freset-password'});if(error)throw error;setMessage('אם קיים חשבון מתאים, יישלח אליו קישור לאיפוס הסיסמה.');}
 else{const {error}=await c.auth.updateUser({password});if(error)throw error;{router.replace('/');router.refresh();}}
 }catch{setMessage('הפעולה לא הושלמה. בדקו את הפרטים ואת אישור כתובת הדוא״ל ונסו שוב.');}finally{setBusy(false);}}
 return <main className="public-page"><header className="public-header"><Link href="/"><Brand/></Link><Link href="/">בחזרה למערכת</Link></header><section className="public-form-card" style={{maxWidth:480,margin:'40px auto'}}><h1>{mode==='signup'?'יצירת חשבון':mode==='forgot'?'איפוס סיסמה':mode==='recovery'?'בחירת סיסמה חדשה':'כניסה לחשבון'}</h1><p>חשבון אישי במערכת מאי פיננסים</p>{!ready?<div role="status" className="callout">המערכת ממתינה להשלמת חיבור מסד הנתונים. ההדגמה זמינה בעמוד הראשי.</div>:<><form className="form-stack" onSubmit={submit}>{mode!=='recovery'&&<label className="form-field">דוא״ל<input name="email" type="email" dir="ltr" required autoComplete="email" maxLength={160}/></label>}{mode!=='forgot'&&<label className="form-field">סיסמה<input name="password" type="password" dir="ltr" required minLength={10} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'}/></label>}{message&&<p role="status">{message}</p>}<button className="btn btn-primary" disabled={busy}>{busy?'רגע...':mode==='login'?'כניסה':mode==='signup'?'יצירת חשבון':mode==='forgot'?'שליחת קישור':'שמירת סיסמה'}</button></form>{mode!=='recovery'&&<div style={{display:'flex',gap:20,marginTop:20}}><button onClick={()=>{setMode(mode==='signup'?'login':'signup');setMessage('');}}>{mode==='signup'?'כבר יש לי חשבון':'יצירת חשבון'}</button><button onClick={()=>{setMode(mode==='forgot'?'login':'forgot');setMessage('');}}>{mode==='forgot'?'בחזרה לכניסה':'שכחתי סיסמה'}</button></div>}</>}</section></main>;
}
