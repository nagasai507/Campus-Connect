'use strict';
document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('.counter').forEach(e=>{e.textContent='—';e.title='Live figures are available only after signing in';});
  const btn=document.getElementById('themeToggle');const apply=()=>document.body.classList.toggle('light-theme',localStorage.getItem('siteTheme')==='light');
  btn?.addEventListener('click',()=>{localStorage.setItem('siteTheme',document.body.classList.contains('light-theme')?'dark':'light');apply();});apply();
  if(window.AOS)window.AOS.init({once:true,duration:650});
});
