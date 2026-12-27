'use strict';
document.addEventListener('DOMContentLoaded',async()=>{
  const form=document.getElementById('loginForm'),email=document.getElementById('email'),password=document.getElementById('password'),msg=document.getElementById('loginMessage'),remember=document.getElementById('remember');
  // Delete stale client-side credentials and personal information from the v1 browser cache.
  for(const k of ['users','isLoggedIn','username','email','role','rollNumber','branch','year'])localStorage.removeItem(k);
  email.value=localStorage.getItem('rememberEmail')||'';remember.checked=!!email.value;
  document.getElementById('togglePassword')?.addEventListener('click',()=>{password.type=password.type==='password'?'text':'password';});
  document.getElementById('forgotPassword')?.addEventListener('click',e=>{e.preventDefault();msg.textContent='Contact your authorized college administrator for a temporary password reset.';});
  try{const c=await(await fetch('/api/public-config')).json();if(c.demo){const info=document.getElementById('demoInfo');info.hidden=false;info.textContent='LOCAL DEMO • All data is synthetic. student / faculty / hod / admin @demo.campus.local • Password: CampusDemo!2027';}}catch{}
  form.addEventListener('submit',async e=>{
    e.preventDefault();msg.textContent='Signing in…';const b=form.querySelector('button[type=submit]');b.disabled=true;
    try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.value.trim(),password:password.value})});const v=await r.json();if(!r.ok)throw Error(v.message||'Login failed');if(remember.checked)localStorage.setItem('rememberEmail',email.value);else localStorage.removeItem('rememberEmail');location.href=v.user.mustChange?'/profile.html':'/dashboard.html';}catch(err){msg.textContent=err.message;b.disabled=false;}
  });
});
