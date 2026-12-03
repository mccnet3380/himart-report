/* SF오프라인 운영 도구 - 공용 로그인/권한 (Supabase Auth, 이메일+비번) */
(function(){
  var URL='https://ptzvdrwltjedayjigaei.supabase.co';
  var KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB0enZkcndsdGplZGF5amlnYWVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1NjUwMzEsImV4cCI6MjEwODE0MTAzMX0.9kvvSaD09e3x__V_ngYrGIV7IaXSFrA5UMCQXtBKT7o';
  var LS='hm_sess';
  // 계정 정의 (이메일 소문자 기준)
  //  scope: 'mcc'=MCC 내부(전체) / 'himart'=하이마트 센터
  //  role : 하이마트 'manager'=관리자 / 'worker'=근무자 · MCC 'admin'
  //  목록에 없는 이메일은 도메인으로 자동판별: @sf.mcc→MCC / 그 외→하이마트 근무자(최소권한)
  var ROLES={
    'admin@sf.mcc'    :{name:'김광섭',role:'admin',  title:'운영관리',scope:'mcc'},
    'seonmi@sf.himart':{name:'이선미',role:'manager',title:'센터장', scope:'himart'},
    'boram@sf.himart' :{name:'김보람',role:'manager',title:'실장',   scope:'himart'}
  };
  function esc(s){return (s||'').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function sess(){ try{return JSON.parse(localStorage.getItem(LS)||'null');}catch(e){return null;} }
  function setS(s){ try{localStorage.setItem(LS,JSON.stringify(s));}catch(e){} }
  function clr(){ try{localStorage.removeItem(LS);}catch(e){} }
  function norm(id){ id=(id||'').trim().toLowerCase(); if(!id)return''; if(id.indexOf('@')<0)id=id+'@sf.himart'; return id; }

  function login(id,pw){
    var email=norm(id);
    return fetch(URL+'/auth/v1/token?grant_type=password',{method:'POST',
      headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({email:email,password:pw})})
    .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
    .then(function(x){
      if(x.ok && x.j.access_token){ setS({at:x.j.access_token,rt:x.j.refresh_token,email:email}); return me(); }
      var m=x.j.error_description||x.j.msg||x.j.error||'로그인 실패';
      if(/invalid/i.test(m)) m='아이디 또는 비밀번호가 올바르지 않습니다.';
      throw new Error(m);
    });
  }
  function refresh(){
    var s=sess(); if(!s||!s.rt) return Promise.reject(new Error('no session'));
    return fetch(URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',
      headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({refresh_token:s.rt})})
    .then(function(r){return r.json();})
    .then(function(j){ if(j.access_token){ s.at=j.access_token; s.rt=j.refresh_token||s.rt; setS(s); return s.at; } clr(); throw new Error('refresh failed'); });
  }
  function me(){
    var s=sess(); if(!s)return null;
    var r=ROLES[s.email];
    if(!r){ var dom=(s.email||'').split('@')[1]||''; var mcc=(dom==='sf.mcc');
            r={name:(s.email||'').split('@')[0],role:mcc?'admin':'worker',title:'',scope:mcc?'mcc':'himart'}; }
    var scope=r.scope||'himart';
    var isMCC=scope==='mcc';
    var isHimartMgr=!isMCC && (r.role==='manager'||r.role==='admin');
    var isWorker=!isMCC && !isHimartMgr;
    return {email:s.email,name:r.name,role:r.role,title:r.title,scope:scope,
      isMCC:isMCC, isHimartMgr:isHimartMgr, isWorker:isWorker,
      isAdmin:(r.role==='admin'),            // MCC 삭제권한
      canInterview:(isMCC||isHimartMgr)};    // 면접평가서: MCC+하이마트 관리자
  }
  function hdr(extra){ var s=sess(); var h={apikey:KEY,'Content-Type':'application/json'}; if(s&&s.at)h['Authorization']='Bearer '+s.at; if(extra)for(var k in extra)h[k]=extra[k]; return h; }
  function _do(path,o){ return fetch(URL+'/rest/v1'+path,{method:o.method||'GET',headers:hdr(o.prefer?{'Prefer':o.prefer}:null),body:o.body}); }
  function afetch(path,o){ o=o||{}; return _do(path,o).then(function(r){ if(r.status!==401)return r; return refresh().then(function(){return _do(path,o);}).catch(function(){ return r; }); }); }
  function logout(){ clr(); }
  function toLogin(){ var next=encodeURIComponent(location.pathname+location.search+location.hash); location.replace('../login/?next='+next); }
  function gate(){ if(!sess()){ toLogin(); return false; } return true; }
  function deny(title,sub){
    var m=me();
    document.body.innerHTML='<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f1420;color:#e8edf5;font-family:-apple-system,\'Apple SD Gothic Neo\',sans-serif;text-align:center"><div style="max-width:320px;padding:24px"><div style="font-size:44px">🔒</div><h2 style="font-size:17px;margin:10px 0 6px">'+esc(title)+'</h2><p style="color:#8591a8;font-size:13px;line-height:1.6">'+sub+'<br><span style="color:#5f6b80">('+esc(m?m.name:'')+(m&&m.title?' '+esc(m.title):'')+')</span></p><p style="margin-top:14px"><a href="../hub/" style="color:#60a5fa;font-size:13px;text-decoration:none">← 허브로 돌아가기</a> &nbsp; <a href="#" id="hmre" style="color:#8591a8;font-size:13px;text-decoration:none">다른 계정으로 로그인</a></p></div></div>';
    var re=document.getElementById('hmre'); if(re)re.onclick=function(ev){ev.preventDefault();logout();toLogin();};
    return false;
  }
  // MCC 내부 전용(면담): 미로그인→로그인 / MCC 아님→차단
  function requireMCC(){ if(!sess()){ toLogin(); return false; } return me().isMCC ? true : deny('MCC 내부 전용','면담 자료는 MCC 내부 계정만 열람할 수 있습니다.'); }
  // 면접평가서: MCC + 하이마트 관리자 / 근무자 차단
  function requireInterview(){ if(!sess()){ toLogin(); return false; } return me().canInterview ? true : deny('관리자 전용','면접평가서는 MCC·관리자만 이용할 수 있습니다.'); }
  function bar(){
    var m=me(); if(!m||document.getElementById('hmbar'))return;
    var st=document.createElement('style');
    st.textContent='#hmbar{position:fixed;top:8px;right:8px;z-index:99999;display:flex;align-items:center;gap:8px;background:rgba(18,24,38,.94);color:#e8edf5;border:1px solid #2a3447;border-radius:999px;padding:5px 7px 5px 12px;font:600 12px/1 -apple-system,"Apple SD Gothic Neo",sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.28)}#hmbar b{font-weight:800}#hmbar button{font:inherit;font-weight:700;border:0;background:#2b3550;color:#fff;border-radius:999px;padding:5px 11px;cursor:pointer}#hmbar button:active{transform:scale(.96)}@media print{#hmbar{display:none!important}}';
    document.head.appendChild(st);
    var d=document.createElement('div'); d.id='hmbar';
    d.innerHTML='<span>👤 <b>'+esc(m.name)+'</b>'+(m.title?' '+esc(m.title):'')+(m.isAdmin?' · 관리자':'')+'</span><button id="hmout">로그아웃</button>';
    document.body.appendChild(d);
    document.getElementById('hmout').onclick=function(){ logout(); toLogin(); };
  }
  window.HM={login:login,logout:logout,me:me,afetch:afetch,gate:gate,requireMCC:requireMCC,requireInterview:requireInterview,toLogin:toLogin,refresh:refresh,bar:bar,esc:esc,URL:URL,KEY:KEY};
})();
