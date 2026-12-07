'use strict';
(() => {
  if (globalThis.__COOKIE_REAPER_ENGINE_V5__) return;
  globalThis.__COOKIE_REAPER_ENGINE_V5__ = true;

  const norm = v => String(v || '').toLowerCase().replace(/[\u2018\u2019]/g,"'")
    .replace(/[.!?…]+/g,' ').replace(/\s+/g,' ').trim();
  const consentRx = /cookie|consent|privacy|tracking|personal data|advertising partners|legitimate interest|your choices|data preferences/i;
  const optionalRx = /advert|marketing|analytics|measurement|personaliz|profil|target|social|third.party|performance|functional|vendor|legitimate interest|data sharing|share my data|sale of|optional|non.?essential|audience research|content measurement|store and.?or access|device information/i;
  const essentialRx = /strictly necessary|essential cookies|essential purpose|always active|required for (the )?(site|service)|necessary for (the )?(site|service)|security|fraud prevention|authentication|session management/i;
  const manageRx = /manage (options|preferences|settings|choices)|view options|view preferences|customi[sz]e|privacy settings|cookie settings|manage consent|more options/i;
  const saveRx = /^(save (my )?(choices|preferences|settings)|confirm (my )?(choices|preferences)|apply (choices|settings)|submit preferences|update preferences|continue with selected|confirm selection|save and close|allow only necessary|essential cookies only)$/i;
  const rejectRx = /^(essential cookies only|allow only necessary|allow only strictly necessary|allow only essential|reject all|reject optional|reject non.?essential|decline all|decline optional|deny all|deny optional|i do not agree|i don't agree|do not agree|don't agree|only necessary|necessary cookies only|continue without accepting|refuse optional|no thanks to optional cookies|reject all cookies)$/i;

  const visible = el => {
    if (!(el instanceof Element) || !el.isConnected) return false;
    const s=getComputedStyle(el), r=el.getBoundingClientRect();
    return r.width>0 && r.height>0 && s.display!=='none' && s.visibility!=='hidden' && Number(s.opacity)!==0;
  };
  const label = el => norm(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||el.textContent||el.value||'');
  function cmpName() {
    const h=location.hostname.toLowerCase(), html=document.documentElement?.innerHTML?.slice(0,160000)||'';
    if(h.includes('privacy-mgmt.com')||window._sp_||document.querySelector('.sp_choice_type_SE,[class~="sp_choice_type_SE"],[title*="SP Consent Message" i]')) return 'Sourcepoint';
    if(document.querySelector('#onetrust-banner-sdk,#onetrust-consent-sdk,.ot-sdk-container')||/OneTrust/i.test(html)) return 'OneTrust';
    if(document.querySelector('#didomi-notice,[id*="didomi" i]')) return 'Didomi';
    if(document.querySelector('#qc-cmp2-ui,[id*="quantcast" i]')) return 'Quantcast';
    if(consentRx.test((document.body?.innerText||'').slice(0,12000))) return 'Consent UI (generic)';
    return 'Not identified';
  }
  function consentRoots() {
    const selectors=[
      '#sp_message_iframe_1325650','iframe[src*="privacy-mgmt.com"]','iframe[title*="consent" i]','iframe[title*="privacy" i]',
      '#onetrust-banner-sdk','#onetrust-consent-sdk','#onetrust-pc-sdk',
      '#didomi-notice','#didomi-popup','#qc-cmp2-ui',
      '[role="dialog"]','[role="alertdialog"]',
      '[id*="cookie" i]','[class*="cookie" i]','[id*="consent" i]','[class*="consent" i]',
      '[id*="privacy" i]','[class*="privacy" i]'
    ];
    const found=new Set();
    for(const sel of selectors) try {
      document.querySelectorAll(sel).forEach(el=>{
        if(visible(el) && (consentRx.test(el.innerText||el.getAttribute('title')||'') ||
          /privacy-mgmt\.com|consent|cookie|privacy/i.test(el.getAttribute('src')||''))) found.add(el);
      });
    } catch(_) {}
    // Prefer specific, consent-bearing nodes rather than document.body.
    return [...found].sort((a,b)=>(a.innerText||'').length-(b.innerText||'').length);
  }
  function controls(root=document) {
    return [...root.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]')].filter(visible);
  }
  function explicitReject() {
    const cmp=cmpName();
    if(cmp==='Sourcepoint') {
      const exact=[...document.querySelectorAll(
        '.sp_choice_type_SE,[class~="sp_choice_type_SE"],[title="Essential cookies only" i],[aria-label="Essential cookies only" i]'
      )].filter(visible).find(el=>norm(el.getAttribute('aria-label')||el.getAttribute('title')||el.innerText||el.textContent)==='essential cookies only');
      if(exact) return exact;
    }
    const selectors=['#onetrust-reject-all-handler','#didomi-notice-disagree-button','#qc-cmp2-ui button[mode="secondary"]'];
    for(const sel of selectors) try {
      const found=[...document.querySelectorAll(sel)].filter(visible).find(el=>rejectRx.test(label(el)));
      if(found) return found;
    } catch(_) {}
    return controls().find(el=>rejectRx.test(label(el)) || /^(reject|decline|deny|refuse) (all|optional|non.?essential)( cookies| consent)?$/.test(label(el)))||null;
  }
  function controlLabel(c) {
    const bits=[c.getAttribute('aria-label'),c.getAttribute('title'),c.closest('label')?.innerText];
    if(c.labels) for(const l of c.labels) bits.push(l.innerText||l.textContent);
    const id=c.getAttribute('aria-labelledby'); if(id) id.split(/\s+/).forEach(x=>bits.push(document.getElementById(x)?.innerText));
    const row=c.closest('[class*="purpose" i],[class*="vendor" i],[role="group"],li,tr');
    if(row&&(row.innerText||'').length<350) bits.push(row.innerText);
    if(c.parentElement&&(c.parentElement.innerText||'').length<200) bits.push(c.parentElement.innerText);
    return norm(bits.filter(Boolean).join(' '));
  }
  function isEnabled(c) {
    if(c instanceof HTMLInputElement&&(c.type==='checkbox'||c.type==='radio')) return c.checked;
    const a=c.getAttribute('aria-checked'); if(a!==null)return a==='true';
    const p=c.getAttribute('aria-pressed'); if(p!==null)return p==='true';
    const cls=String(c.className||'').toLowerCase();
    return /(^|[\s_-])(on|active|checked|enabled)([\s_-]|$)/.test(cls);
  }
  function switchOff(c) {
    if(!isEnabled(c)) return false;
    c.click();
    if(c instanceof HTMLInputElement&&c.checked){c.checked=false;c.dispatchEvent(new Event('input',{bubbles:true}));c.dispatchEvent(new Event('change',{bubbles:true}));}
    return true;
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  function wallCandidates() {
    const candidates=new Set(consentRoots());
    // Backdrops are only eligible when they are fixed overlays and are adjacent to a
    // consent-bearing root; never target arbitrary page content or document.body.
    for(const root of [...candidates]) {
      let p=root;
      for(let i=0;i<5&&p&&p!==document.body;i++,p=p.parentElement) {
        if(p===document.documentElement) break;
        const s=getComputedStyle(p),r=p.getBoundingClientRect();
        const large=r.width>=innerWidth*.45&&r.height>=innerHeight*.25;
        const fixed=s.position==='fixed'||s.position==='sticky';
        const identifiedCmpFrame=root.matches('iframe[src*=\"privacy-mgmt.com\"],iframe[title*=\"consent\" i],iframe[title*=\"privacy\" i]');
        if(large&&fixed&&(identifiedCmpFrame||consentRx.test((p.innerText||'').slice(0,5000)))) candidates.add(p);
      }
    }
    return [...candidates].filter(el=>el!==document.body&&el!==document.documentElement);
  }
  function zapWall() {
    const targets=wallCandidates();
    let removed=0,hidden=0;
    for(const el of targets) {
      // Only remove identified consent dialog/CMP nodes or their consent-containing overlay.
      const idcls=((el.id||'')+' '+(typeof el.className==='string'?el.className:'')).toLowerCase();
      const known=/cookie|consent|privacy|onetrust|didomi|quantcast|sourcepoint|sp_message/i.test(idcls) ||
        el.matches('[role="dialog"],[role="alertdialog"],iframe[src*="privacy-mgmt.com"]');
      const text=consentRx.test((el.innerText||el.getAttribute('title')||'').slice(0,6000));
      if(!known&&!text) continue;
      try { el.remove(); removed++; } catch(_) {
        try { el.style.setProperty('display','none','important');el.style.setProperty('visibility','hidden','important');hidden++; } catch(__){}
      }
    }
    // Remove consent-specific fixed backdrops only when they clearly identify themselves.
    for(const el of document.querySelectorAll('[class*="backdrop" i],[class*="overlay" i],[class*="modal" i]')) {
      if(!visible(el)||el===document.body)continue;
      const cl=((el.id||'')+' '+(typeof el.className==='string'?el.className:'')).toLowerCase();
      const s=getComputedStyle(el),r=el.getBoundingClientRect();
      if(/cookie|consent|privacy|onetrust|didomi|sourcepoint|sp_/i.test(cl)&&
         (s.position==='fixed'||r.width>innerWidth*.5)&&r.height>innerHeight*.2) {
        try{el.remove();removed++;}catch(_){el.style.setProperty('display','none','important');hidden++;}
      }
    }
    // Restore scroll only if consent layer had locked it.
    if(document.documentElement.style.overflow==='hidden') document.documentElement.style.setProperty('overflow','auto','important');
    if(document.body?.style.overflow==='hidden') document.body.style.setProperty('overflow','auto','important');
    return {wallNodesRemoved:removed,wallNodesHidden:hidden,wallStillDetected:wallCandidates().length>0};
  }
  function summary(){return (document.body?.innerText||'').replace(/\s+/g,' ').trim().slice(0,220);}
  async function run(action) {
    const cmp=cmpName(),found=consentRoots().length>0||consentRx.test((document.body?.innerText||'').slice(0,10000));
    const base={ok:true,action,cmp,frameHost:location.hostname,frameUrl:location.href,consentFound:found,summaryText:summary()};
    if(action==='scan')return {...base,summary:found?summary():'No consent text detected in this frame.'};
    if(!found)return {...base,rejectClicked:false,rejectLabel:'',togglesChanged:0,saveClicked:false,wallZapped:false,summary:'No consent UI in this frame.'};

    let rejected=false,rejectLabel='',changed=0,ambiguous=0,saved=false;
    const target=explicitReject();
    if(target) {
      rejectLabel=label(target);
      try{target.click();rejected=true;await wait(1050);}catch(_){}
    } else {
      const roots=consentRoots();
      const manage=roots.flatMap(r=>controls(r)).find(c=>manageRx.test(label(c)));
      if(manage){manage.click();await wait(600);}
      const live=consentRoots(),seen=new Set();
      for(const root of live) for(const c of root.querySelectorAll('input[type="checkbox"],[role="switch"],button[aria-pressed],[role="checkbox"]')) {
        if(!visible(c)||seen.has(c))continue;seen.add(c);
        const t=controlLabel(c);
        if(essentialRx.test(t))continue;
        if(optionalRx.test(t)){if(switchOff(c))changed++;}
        else ambiguous++;
      }
      const save=controls().find(c=>saveRx.test(label(c)));
      if(save&&(changed>0||manage)){save.click();saved=true;await wait(800);}
    }
    // Aggressive, user-initiated local wall removal after consent action attempt.
    await wait(250);
    const zapped=zapWall();
    return {...base,rejectTargetFound:!!target,rejectClicked:rejected,rejectLabel,
      togglesChanged:changed,saveClicked:saved,ambiguous, ...zapped,wallZapped:(zapped.wallNodesRemoved+zapped.wallNodesHidden)>0,
      summary:`${rejected?'Explicit necessary-only/reject action clicked. ':''}${changed?`Optional controls switched OFF: ${changed}. `:''}${saved?'Preference save/confirm clicked. ':''}Consent overlay removal: ${zapped.wallNodesRemoved+zapped.wallNodesHidden} node(s). ${zapped.wallStillDetected?'Some wall elements remain.':'No consent wall node remains in this frame.'}`};
  }
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(m?.type!=='COOKIE_REAPER_FRAME_ACTION')return;
    run(m.action==='scan'?'scan':'reap').then(reply).catch(e=>reply({ok:false,frameHost:location.hostname,error:e?.message||'Frame operation failed'}));
    return true;
  });
})();
