(function(){
  var KEY='hm_theme';
  function sys(){ try{ return matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'; }catch(e){ return 'dark'; } }
  function cur(){ try{ return localStorage.getItem(KEY)||sys(); }catch(e){ return 'dark'; } }
  function apply(t){ document.documentElement.setAttribute('data-theme',t);
    var mc=document.querySelector('meta[name="theme-color"]'); if(mc) mc.setAttribute('content', t==='light'?'#eef1f6':'#0f1420'); }
  apply(cur()); // 깜빡임 방지: 즉시 적용
  var btn;
  function paint(){ if(btn) btn.textContent = cur()==='light'?'🌙':'☀️'; }
  function toggle(){ var t=cur()==='light'?'dark':'light'; try{localStorage.setItem(KEY,t);}catch(e){} apply(t); paint(); }
  function mount(){
    if(document.getElementById('themeBtn'))return;
    var st=document.createElement('style');
    st.textContent='#themeBtn{position:fixed;left:62px;bottom:12px;z-index:99999;width:42px;height:42px;border-radius:999px;border:1px solid var(--line,#2a3447);background:var(--panel,#171d2b);color:var(--ink,#e8edf5);font-size:19px;line-height:1;cursor:pointer;box-shadow:0 2px 12px rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center}#themeBtn:active{transform:scale(.94)}@media print{#themeBtn{display:none!important}}';
    document.head.appendChild(st);
    btn=document.createElement('button'); btn.id='themeBtn'; btn.type='button'; btn.setAttribute('aria-label','라이트/다크 전환'); btn.onclick=toggle;
    document.body.appendChild(btn); paint();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount); else mount();
})();
