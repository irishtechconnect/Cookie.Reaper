'use strict';

const $ = (selector) => document.querySelector(selector);
const killButton = $('#killSwitch');
const switchDescription = $('#switchDescription');
const reapButton = $('#reapButton');
const scanButton = $('#scanButton');
const resultBox = $('#result');

const STATE_VERSION = 5;
let automationStopped = false;
let storageReady = false;

function message(text) {
  resultBox.replaceChildren();
  const p = document.createElement('p');
  p.className = 'status';
  p.textContent = text;
  resultBox.append(p);
}
function report(title, lines, note = '') {
  resultBox.replaceChildren();
  const h = document.createElement('p');
  h.className = 'report-title';
  h.textContent = title;
  const ul = document.createElement('ul');
  ul.className = 'report-list';
  for (const line of lines) {
    const li = document.createElement('li');
    li.textContent = line;
    ul.append(li);
  }
  resultBox.append(h, ul);
  if (note) {
    const p = document.createElement('p');
    p.className = 'report-note';
    p.textContent = note;
    resultBox.append(p);
  }
}
function storageGet(keys) {
  return new Promise((resolve) => {
    try {
      if (!chrome?.storage?.local) return resolve({ok:false, data:{}});
      chrome.storage.local.get(keys, (data) => {
        const error = chrome.runtime.lastError;
        resolve(error ? {ok:false, data:{}, error:error.message} : {ok:true, data:data || {}});
      });
    } catch (error) {
      resolve({ok:false, data:{}, error:error.message});
    }
  });
}
function storageSet(values) {
  return new Promise((resolve) => {
    try {
      if (!chrome?.storage?.local) return resolve(false);
      chrome.storage.local.set(values, () => resolve(!chrome.runtime.lastError));
    } catch (_) {
      resolve(false);
    }
  });
}
async function loadSwitch() {
  const saved = await storageGet(['crSwitchSchema','automationStopped']);
  if (saved.ok) {
    storageReady = true;
    // Reset the legacy 0.2.x switch once. Build 0.3.2 starts armed (KILL: OFF).
    if (saved.data.crSwitchSchema !== STATE_VERSION) {
      automationStopped = false;
      await storageSet({crSwitchSchema:STATE_VERSION, automationStopped:false});
    } else {
      automationStopped = saved.data.automationStopped === true;
    }
  } else {
    // A storage failure must never silently engage the kill switch.
    automationStopped = false;
  }
  paintSwitch();
}
function paintSwitch() {
  killButton.textContent = automationStopped ? 'KILL: ON' : 'KILL: OFF';
  killButton.setAttribute('aria-pressed', String(automationStopped));
  killButton.classList.toggle('stop', automationStopped);
  killButton.classList.toggle('armed', !automationStopped);
  switchDescription.textContent = automationStopped
    ? 'KILL SWITCH ENGAGED. Consent actions are halted.'
    : 'KILL SWITCH RELEASED. Reap this tab.';
  reapButton.disabled = automationStopped;
  reapButton.textContent = automationStopped ? 'REAPER LOCKED' : 'REAP THE CONSENT WALL';
}
killButton.addEventListener('click', async () => {
  automationStopped = !automationStopped;
  paintSwitch();
  let saved = false;
  if (storageReady) saved = await storageSet({automationStopped});
  if (!saved) {
    try { localStorage.setItem('cr-kill-switch', automationStopped ? 'on' : 'off'); } catch (_) {}
  }
  message(automationStopped
    ? 'KILL SWITCH ENGAGED. New consent actions are halted.'
    : 'KILL SWITCH RELEASED. Reaper is armed.');
});

function getTab() {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({active:true,currentWindow:true}, (tabs) => {
      const error = chrome.runtime.lastError;
      if (error) return reject(new Error(error.message));
      if (!tabs?.[0]?.id) return reject(new Error('No active browser tab.'));
      resolve(tabs[0]);
    });
  });
}
function injectEngine(tabId) {
  return new Promise((resolve) => {
    try {
      chrome.scripting.executeScript({
        target:{tabId,allFrames:true},
        files:['extension/content/reaper-engine.js']
      }, (results) => {
        const error = chrome.runtime.lastError;
        // The manifest content script is also installed in matching frames.
        // A restricted frame must not prevent messages to the remaining frames.
        resolve({results:results || [], warning:error?.message || ''});
      });
    } catch (error) {
      resolve({results:[], warning:error?.message || 'Frame injection unavailable'});
    }
  });
}
function getFrames(tabId, tabUrl='') {
  return new Promise((resolve) => {
    chrome.webNavigation.getAllFrames({tabId}, (frames) => {
      const error = chrome.runtime.lastError;
      // Preserve top-frame scanning if frame enumeration is restricted.
      resolve(error ? [{frameId:0,url:tabUrl,frameError:error.message}] : (frames || [{frameId:0,url:tabUrl}]));
    });
  });
}
function messageFrame(tabId, frame, action) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, {type:'COOKIE_REAPER_FRAME_ACTION',action}, {frameId:frame.frameId}, (response) => {
      const error = chrome.runtime.lastError;
      const frameMeta={frameId:frame.frameId,frameUrl:frame.url||'',frameHost:frame.url?new URL(frame.url).hostname:'top frame'};
      resolve(error ? {ok:false,...frameMeta,error:error.message} : {...frameMeta,...(response || {ok:false,error:'No frame response'})});
    });
  });
}
async function runAcrossFrames(action) {
  const tab = await getTab();
  if (!/^https?:/.test(tab.url || '')) throw new Error('This browser page cannot be inspected. Open a normal website tab.');
  const injection = await injectEngine(tab.id);
  const frames = await getFrames(tab.id,tab.url);
  const responses = await Promise.all(frames.map(frame => messageFrame(tab.id,frame,action)));
  return {tab,frames,responses,injection};
}
function summarize(responses, action, injection = {}) {
  const reached = responses.filter(r => r.ok);
  const consentFrames = reached.filter(r => r.consentFound);
  const explicit = reached.filter(r => r.rejectClicked);
  const toggles = reached.reduce((sum,r)=>sum+(r.togglesChanged||0),0);
  const saves = reached.filter(r=>r.saveClicked);
  const wallZapped = reached.reduce((sum,r)=>sum+((r.wallNodesRemoved||0)+(r.wallNodesHidden||0)),0);
  const wallsRemaining = reached.filter(r=>r.wallStillDetected===true).length;
  const errors = responses.filter(r=>!r.ok);
  const labels = [...new Set(consentFrames.map(r=>`${r.cmp} · ${r.frameHost||'frame'}`))];
  const frameEvidence = reached.map(r => {
    const host = r.frameHost || (r.frameUrl ? new URL(r.frameUrl).hostname : `frame ${r.frameId}`);
    const state = r.consentFound ? `CONSENT FOUND: ${r.cmp}` : 'no consent text';
    const target = r.rejectTargetFound ? ` · reject target: ${r.rejectLabel||'identified'}` : '';
    return `${host}: ${state}${target}`;
  });
  const lines = [
    `Frames reached: ${reached.length}/${responses.length}`,
    `Consent interface detected: ${consentFrames.length}`,
    `CMP: ${labels.length ? labels.join('; ') : 'Not identified'}`,
    `Explicit rejection clicked: ${explicit.length ? 'yes' : 'no'}`,
    `Optional switches turned OFF: ${toggles}`,
    `Save/confirm clicked: ${saves.length ? 'yes' : 'no'}`,
    `Consent wall nodes removed/hidden: ${wallZapped}`,
    `Consent frames still reporting wall elements: ${wallsRemaining}`
  ];
  if (errors.length) lines.push(`Frames unavailable: ${errors.length}`);
  if (injection?.warning) lines.push(`Frame injection warning: ${injection.warning.slice(0,160)}`);
  lines.push(...frameEvidence.slice(0,5));
  if (frameEvidence.length>5) lines.push(`Additional frame results: ${frameEvidence.length-5}`);
  if (explicit.length) {
    const clicked=explicit.map(r=>`${r.rejectLabel||'rejection control'} (${r.frameHost||'frame'})`);
    lines.push(`Clicked rejection control: ${clicked.join('; ')}`);
    const stillVisible=explicit.filter(r=>r.wallRemains===true).length;
    lines.push(`Consent wall still visible after click: ${stillVisible}`);
  }
  if (action==='reap' && reached.some(r=>r.cmp==='Sourcepoint') && !explicit.length)
    lines.push('Sourcepoint frame reached, but its explicit necessary-only action was not clicked.');
  const attempted = explicit.length > 0 || toggles > 0 || wallZapped > 0;
  const note = action === 'scan'
    ? (consentFrames.length ? consentFrames.map(r=>r.summary).filter(Boolean).join(' | ') : 'No visible consent interface was detected in the frames reached.')
    : attempted
      ? 'Reap sequence completed locally. Wall removal affects this page view; a consent click/control change is not proof of server-side consent storage.'
      : 'No safe rejection target was found. The report names the frames and CMPs reached; unsupported controls remain untouched.';
  return {title:action==='scan'?(consentFrames.length?'Consent interface found':'Scan complete'):(wallZapped?'Consent wall ZAPPED':attempted?'Reaper action executed':'No clear rejection target'),lines,note};
}
async function perform(action) {
  if (automationStopped && action === 'reap') {
    message('KILL SWITCH ON. Release the blade before reaping.');
    return;
  }
  const button = action === 'scan' ? scanButton : reapButton;
  button.disabled = true;
  message(action === 'scan' ? 'Scanning this tab and its consent frames…' : 'Reaping optional consent across accessible frames…');
  try {
    const run = await runAcrossFrames(action);
    const out = summarize(run.responses,action,run.injection);
    report(out.title,out.lines,out.note);
  } catch (error) {
    message(error?.message || 'Cookie Reaper could not inspect this tab.');
  } finally {
    button.disabled = action === 'reap' ? automationStopped : false;
  }
}
scanButton.addEventListener('click',()=>perform('scan'));
reapButton.addEventListener('click',()=>perform('reap'));
loadSwitch();
