/* SF오프라인 운영 도구 - 로그인/가입/승인/권한 (Supabase Auth + app_members) */
(function(){
  var URL='https://ptzvdrwltjedayjigaei.supabase.co';
  var KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB0enZkcndsdGplZGF5amlnYWVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1NjUwMzEsImV4cCI6MjEwODE0MTAzMX0.9kvvSaD09e3x__V_ngYrGIV7IaXSFrA5UMCQXtBKT7o';
  var LS='hm_sess';
  var DOM='@sf.app'; // 아이디에 @가 없으면 붙이는 내부 도메인(메일 발송용 아님)

  function esc(s){return (s||'').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function sess(){ try{return JSON.parse(localStorage.getItem(LS)||'null');}catch(e){return null;} }
  function setS(s){ try{localStorage.setItem(LS,JSON.stringify(s));}catch(e){} }
  function clr(){ try{localStorage.removeItem(LS);}catch(e){} }
  function norm(id){ id=(id||'').trim().toLowerCase(); if(!id)return''; if(id.indexOf('@')<0)id=id+DOM; return id; }
  function jwtPayload(t){ try{ var p=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'); return JSON.parse(decodeURIComponent(escape(atob(p)))); }catch(e){ return {}; } }

  function tokenReq(grant,body){
    return fetch(URL+'/auth/v1/token?grant_type='+grant,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body)})
      .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); });
  }
  function hdr(extra){ var s=sess(); var h={apikey:KEY,'Content-Type':'application/json'}; if(s&&s.at)h['Authorization']='Bearer '+s.at; if(extra)for(var k in extra)h[k]=extra[k]; return h; }
  function _do(path,o){ return fetch(URL+'/rest/v1'+path,{method:o.method||'GET',headers:hdr(o.prefer?{'Prefer':o.prefer}:null),body:o.body}); }
  function afetch(path,o){ o=o||{}; return _do(path,o).then(function(r){ if(r.status!==401)return r; return refresh().then(function(){return _do(path,o);}).catch(function(){return r;}); }); }

  function refresh(){
    var s=sess(); if(!s||!s.rt) return Promise.reject(new Error('no session'));
    return tokenReq('refresh_token',{refresh_token:s.rt}).then(function(x){
      if(x.ok&&x.j.access_token){ s.at=x.j.access_token; s.rt=x.j.refresh_token||s.rt; setS(s); return s.at; }
      clr(); throw new Error('refresh failed');
    });
  }
  function loadProfile(){
    var s=sess(); if(!s)return Promise.reject(new Error('no session'));
    return afetch('/app_members?user_id=eq.'+s.uid+'&select=scope,role,approved,name,channel').then(function(r){return r.json();})
      .then(function(j){ s.profile=(j&&j[0])?j[0]:null; setS(s); return s.profile; })
      .catch(function(){ return (sess()||{}).profile||null; });
  }

  function login(id,pw){
    var email=norm(id);
    return tokenReq('password',{email:email,password:pw}).then(function(x){
      if(!(x.ok&&x.j.access_token)){ var m=x.j.error_description||x.j.msg||x.j.error||'로그인 실패'; if(/invalid/i.test(m))m='아이디 또는 비밀번호가 올바르지 않습니다.'; throw new Error(m); }
      var pl=jwtPayload(x.j.access_token);
      setS({at:x.j.access_token,rt:x.j.refresh_token,email:email,uid:pl.sub||'',profile:null});
      return loadProfile().then(function(){ return me(); });
    });
  }
  // 가입: GoTrue signup → (세션 반환 시) 본인 pending 행 생성
  function signup(id,pw,name){
    var email=norm(id);
    if((pw||'').length<6) return Promise.reject(new Error('비밀번호는 6자 이상이어야 합니다.'));
    return fetch(URL+'/auth/v1/signup',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({email:email,password:pw,data:{name:name||''}})})
      .then(function(r){ return r.json().then(function(j){ return {ok:r.ok,j:j}; }); })
      .then(function(x){
        if(!x.ok){ var m=x.j.error_description||x.j.msg||x.j.error||'가입 실패'; if(/already|registered|exist/i.test(m))m='이미 가입된 아이디입니다.'; throw new Error(m); }
        var tok=x.j.access_token||(x.j.session&&x.j.session.access_token);
        if(!tok){ // 이메일 확인 설정이 켜져 있는 경우
          throw new Error('가입은 접수됐지만 로그인 세션이 없습니다. 관리자에게 "이메일 확인" 해제를 요청하세요.');
        }
        var pl=jwtPayload(tok); var rt=x.j.refresh_token||(x.j.session&&x.j.session.refresh_token)||'';
        setS({at:tok,rt:rt,email:email,uid:pl.sub||'',profile:null});
        return afetch('/app_members',{method:'POST',prefer:'return=minimal',body:JSON.stringify([{user_id:pl.sub,email:email,name:name||''}])})
          .then(function(){ return loadProfile(); }).then(function(){ return {pending:true,email:email}; });
      });
  }

  function me(){
    var s=sess(); if(!s)return null;
    var p=s.profile||null;
    var approved=!!(p&&p.approved);
    var scope=p?p.scope:null, role=p?p.role:null;
    var isMCC=approved&&scope==='mcc';
    var isHimartMgr=approved&&scope==='himart'&&(role==='manager'||role==='admin');
    var isWorker=approved&&scope==='himart'&&role==='worker';
    return {email:s.email,uid:s.uid,name:(p&&p.name)||s.email.split('@')[0],
      scope:scope,role:role,approved:approved,channel:((p&&p.channel)||localCh(s.uid)),
      isMCC:isMCC,isHimartMgr:isHimartMgr,isWorker:isWorker,
      isOwner:approved&&role==='owner',
      isAdmin:approved&&(role==='admin'||role==='owner'),
      canInterview:isMCC||isHimartMgr,
      tallyMgr:isMCC||isHimartMgr||(approved&&role==='owner')};
  }
  // 담당 채널: 서버(set_my_channel RPC) 저장 → 안 되면(함수 없음/권한) 이 기기에 저장.
  // (app_members는 본인 UPDATE 정책이 없어 PATCH가 0행으로 조용히 실패하던 문제 대응)
  function chKey(uid){ return 'hm_ch_'+(uid||''); }
  function localCh(uid){ try{ return localStorage.getItem(chKey(uid))||null; }catch(e){ return null; } }
  function setChannel(ch){ var s=sess(); if(!s)return Promise.reject(new Error('no session'));
    function keep(){ var s2=sess()||s; if(s2.profile) s2.profile.channel=ch; setS(s2); return true; }
    function local(){ try{ localStorage.setItem(chKey(s.uid),ch); }catch(e){ return false; } return keep(); }
    return afetch('/rpc/set_my_channel',{method:'POST',body:JSON.stringify({ch:ch})})
      .then(function(r){ return r.ok ? r.json().then(function(v){ return v===true; }) : false; })
      .catch(function(){ return false; })
      .then(function(okServer){
        if(okServer){ try{ localStorage.removeItem(chKey(s.uid)); }catch(e){} return keep(); }
        // 소유자는 PATCH 권한이 있음 → 저장 후 실제 반영 여부 다시 읽어 확인
        return afetch('/app_members?user_id=eq.'+s.uid,{method:'PATCH',prefer:'return=representation',body:JSON.stringify({channel:ch})})
          .then(function(r){ return r.ok ? r.json() : []; }).catch(function(){ return []; })
          .then(function(rows){ return (rows&&rows.length&&rows[0].channel===ch) ? keep() : local(); });
      }); }
  function refreshProfile(){ return loadProfile().then(function(){ return me(); }); }

  function logout(){ clr(); }
  function toLogin(){ var next=encodeURIComponent(location.pathname+location.search+location.hash); location.replace('../login/?next='+next); }

  function screen(title,sub,extra){
    document.body.innerHTML='<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f1420;color:#e8edf5;font-family:-apple-system,\'Apple SD Gothic Neo\',sans-serif;text-align:center"><div style="max-width:320px;padding:24px"><div style="font-size:44px">'+(extra||'🔒')+'</div><h2 style="font-size:17px;margin:10px 0 6px">'+esc(title)+'</h2><p style="color:#8591a8;font-size:13px;line-height:1.6">'+sub+'</p><p style="margin-top:14px"><a href="../hub/" style="color:#60a5fa;font-size:13px;text-decoration:none">← 허브로</a> &nbsp; <a href="#" id="hmre" style="color:#8591a8;font-size:13px;text-decoration:none">다른 계정으로 로그인</a></p></div></div>';
    var re=document.getElementById('hmre'); if(re)re.onclick=function(ev){ev.preventDefault();logout();toLogin();};
    return false;
  }
  // 공통 가드. need: 'login' | 'approved' | 'mcc' | 'interview' | 'admin'
  function guard(need){
    if(!sess()){ toLogin(); return false; }
    var m=me();
    if(!m.approved) return screen('가입 승인 대기','관리자 승인 후 이용할 수 있습니다.<br><span style="color:#5f6b80">('+esc(m.name)+')</span>','⏳');
    if(need==='mcc' && !m.isMCC) return screen('접근 권한 없음','이 자료는 운영 계정만 열람할 수 있습니다.');
    if(need==='interview' && !m.canInterview) return screen('관리자 전용','면접평가서는 관리자만 이용할 수 있습니다.');
    if(need==='admin' && !m.isOwner) return screen('접근 권한 없음','회원 승인은 운영 총괄 계정만 가능합니다.');
    return true;
  }
  function requireMCC(){ return guard('mcc'); }
  function requireInterview(){ return guard('interview'); }
  function requireAdmin(){ return guard('admin'); }
  function requireApproved(){ return guard('approved'); }

  function bar(){
    var m=me(); if(!m||document.getElementById('hmbar'))return;
    var onHub=location.pathname.indexOf('/hub')>=0;
    var st=document.createElement('style');
    st.textContent=
      '#hmhome{position:fixed;left:12px;bottom:12px;z-index:99999;width:42px;height:42px;border-radius:999px;border:1px solid var(--line,#2a3447);background:var(--panel,#171d2b);color:var(--ink,#e8edf5);font-size:19px;line-height:1;display:flex;align-items:center;justify-content:center;text-decoration:none;box-shadow:0 2px 12px rgba(0,0,0,.22)}#hmhome:active{transform:scale(.94)}'+
      '#hmbar{position:fixed;right:12px;bottom:12px;z-index:99999;display:flex;align-items:center;gap:7px;background:var(--panel,#171d2b);color:var(--ink,#e8edf5);border:1px solid var(--line,#2a3447);border-radius:999px;padding:5px 7px 5px 13px;font:600 12px/1 -apple-system,"Apple SD Gothic Neo",sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.22);max-width:calc(100vw - 24px)}#hmbar b{font-weight:800}#hmbar .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#hmbar a.adm,#hmbar button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:6px 11px;cursor:pointer;text-decoration:none;white-space:nowrap}#hmbar a.adm{background:#2b2b55;color:#c7d2fe}#hmbar button{background:#2b3550;color:#fff}'+
      '@media print{#hmhome,#hmbar{display:none!important}}';
    document.head.appendChild(st);
    var tag=m.isMCC?'운영':(m.isHimartMgr?'하이마트 관리자':'하이마트 근무자');
    var adm=m.isOwner?'<a href="../admin/" class="adm" title="회원 승인">👥 승인</a>':'';
    var d=document.createElement('div'); d.id='hmbar';
    d.innerHTML='<span class="nm">👤 <b>'+esc(m.name)+'</b> · '+tag+'</span>'+adm+'<button id="hmout">로그아웃</button>';
    document.body.appendChild(d);
    if(!onHub){ var home=document.createElement('a'); home.id='hmhome'; home.href='../hub/'; home.title='허브'; home.setAttribute('aria-label','허브'); home.textContent='🏠'; document.body.appendChild(home); }
    document.getElementById('hmout').onclick=function(){ logout(); toLogin(); };
  }

  // 관리자용 회원 관리
  function listMembers(){ return afetch('/app_members?select=user_id,email,name,scope,role,approved,created_at&order=created_at.asc').then(function(r){return r.json();}); }
  function setMember(uid,fields){ return afetch('/app_members?user_id=eq.'+uid,{method:'PATCH',prefer:'return=minimal',body:JSON.stringify(fields)}).then(function(r){return r.ok;}); }
  function delMember(uid){ return afetch('/app_members?user_id=eq.'+uid,{method:'DELETE',prefer:'return=minimal'}).then(function(r){return r.ok;}); }

  // 오류·사용 로그 (메타데이터만 — 일련번호/금액 등 민감 값은 저장하지 않음)
  function logEvent(ev,detail,page){
    try{
      var m=me(); if(!m)return Promise.resolve(false);
      var id='_log_'+Date.now()+'_'+Math.random().toString(36).slice(2,7);
      var row={ id:id, title:'로그', data:{
        t:new Date().toISOString(), uid:m.uid, name:m.name, scope:m.scope||'', role:m.role||'',
        ev:(ev||'').toString().slice(0,40), detail:(detail||'').toString().slice(0,500),
        page:page||location.pathname.replace(/^.*\/([^/]*)\/$/,'$1') }};
      return afetch('/mindmap_docs',{method:'POST',prefer:'return=minimal',body:JSON.stringify([row])})
        .then(function(r){return r.ok;}).catch(function(){return false;});
    }catch(e){ return Promise.resolve(false); }
  }
  function listLogs(limit){ limit=limit||300;
    return afetch('/mindmap_docs?id=like._log_*&select=id,data,updated_at&order=updated_at.desc&limit='+limit)
      .then(function(r){return r.ok?r.json():[];}).catch(function(){return [];}); }
  function delLog(id){ return afetch('/mindmap_docs?id=eq.'+encodeURIComponent(id),{method:'DELETE',prefer:'return=minimal'}).then(function(r){return r.ok;}); }

  // 뒤로가기(bfcache)로 이전 사용자 화면이 남는 것 방지: 복원 시 새로고침
  try{ window.addEventListener('pageshow',function(ev){ if(ev.persisted) location.reload(); }); }catch(e){}
  window.HM={login:login,signup:signup,logout:logout,me:me,refreshProfile:refreshProfile,
    afetch:afetch,gate:requireApproved,requireMCC:requireMCC,requireInterview:requireInterview,requireAdmin:requireAdmin,
    toLogin:toLogin,refresh:refresh,bar:bar,esc:esc,
    listMembers:listMembers,setMember:setMember,delMember:delMember,
    log:logEvent,listLogs:listLogs,delLog:delLog,setChannel:setChannel,URL:URL,KEY:KEY};
})();
