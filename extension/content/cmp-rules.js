'use strict';
/*
 * Cookie Reaper - CMP rule table.
 * Loaded before reaper-engine.js. Pure data: add a rule here to support a new CMP.
 *
 *  detect         selectors proving this CMP is present in this frame/document
 *  reject         selectors of an explicit "reject / necessary only" control
 *  rejectByLabel  true = a matched control is only clicked if its text looks like a rejection
 *  manage         selectors that open the preferences panel
 *  save           selectors that confirm the preferences panel
 *  hide           selectors of the banner/backdrop to hide if clicking is not possible
 *  verified       true only if checked against a real captured page
 *
 * Only Sourcepoint (Sky News HAR/DOM) is verified. The others come from public CMP
 * markup conventions and MUST be checked on live sites. See docs/rule-authoring.md.
 */
globalThis.__CR_CMP_RULES__ = [
  { id: 'sourcepoint', name: 'Sourcepoint', verified: true,
    detect: ['.sp_choice_type_SE', '[class*="sp_choice_type_"]', 'iframe[src*="privacy-mgmt.com"]', 'div[id^="sp_message_container_"]'],
    reject: ['button.sp_choice_type_SE', '[title="Essential cookies only" i]', '[aria-label="Essential cookies only" i]', '.sp_choice_type_REJECT_ALL'],
    hide: ['div[id^="sp_message_container_"]', 'iframe[id^="sp_message_iframe_"]', 'iframe[src*="privacy-mgmt.com"]', '.sp_veil'] },
  { id: 'onetrust', name: 'OneTrust', verified: false,
    detect: ['#onetrust-banner-sdk', '#onetrust-consent-sdk', '#onetrust-pc-sdk'],
    reject: ['#onetrust-reject-all-handler', '.ot-pc-refuse-all-handler'],
    manage: ['#onetrust-pc-btn-handler'],
    save: ['.save-preference-btn-handler'],
    hide: ['#onetrust-consent-sdk', '.onetrust-pc-dark-filter'] },
  { id: 'cookiebot', name: 'Cookiebot', verified: false,
    detect: ['#CybotCookiebotDialog'],
    reject: ['#CybotCookiebotDialogBodyButtonDecline', '#CybotCookiebotDialogBodyLevelButtonDecline'],
    hide: ['#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay'] },
  { id: 'didomi', name: 'Didomi', verified: false,
    detect: ['#didomi-host', '#didomi-notice', '.didomi-popup-container'],
    reject: ['#didomi-notice-disagree-button', '.didomi-continue-without-agreeing'],
    hide: ['#didomi-host'] },
  { id: 'usercentrics', name: 'Usercentrics', verified: false,
    detect: ['#usercentrics-root', '#usercentrics-cmp'],
    reject: ['[data-testid="uc-deny-all-button"]'],
    hide: ['#usercentrics-root'] },
  { id: 'quantcast', name: 'Quantcast Choice', verified: false,
    detect: ['#qc-cmp2-container', '#qc-cmp2-ui'],
    reject: ['.qc-cmp2-summary-buttons button[mode="secondary"]', '#qc-cmp2-ui button[mode="secondary"]'],
    rejectByLabel: true,
    hide: ['#qc-cmp2-container'] },
  { id: 'funding-choices', name: 'Google Funding Choices', verified: false,
    detect: ['.fc-consent-root', '.fc-dialog-container'],
    reject: ['.fc-cta-do-not-consent'],
    manage: ['.fc-cta-manage-options'],
    hide: ['.fc-consent-root'] },
  { id: 'cookieyes', name: 'CookieYes', verified: false,
    detect: ['.cky-consent-container', '.cky-consent-bar'],
    reject: ['.cky-btn-reject'],
    hide: ['.cky-consent-container', '.cky-overlay', '.cky-modal'] },
  { id: 'complianz', name: 'Complianz', verified: false,
    detect: ['#cmplz-cookiebanner-container', '.cmplz-cookiebanner'],
    reject: ['.cmplz-deny'],
    hide: ['#cmplz-cookiebanner-container'] },
  { id: 'cookie-notice', name: 'Cookie Notice (WordPress)', verified: false,
    detect: ['#cookie-notice'],
    reject: ['#cn-refuse-cookie'],
    hide: ['#cookie-notice'] },
  { id: 'iubenda', name: 'iubenda', verified: false,
    detect: ['#iubenda-cs-banner'],
    reject: ['.iubenda-cs-reject-btn'],
    hide: ['#iubenda-cs-banner'] },
  { id: 'termly', name: 'Termly', verified: false,
    detect: ['[data-tid="banner-decline"]', '#termly-code-snippet-support'],
    reject: ['[data-tid="banner-decline"]'],
    hide: [] },
  { id: 'klaro', name: 'Klaro', verified: false,
    detect: ['.klaro'],
    reject: ['.klaro .cn-decline'],
    hide: ['.klaro .cookie-notice', '.klaro .cookie-modal'] },
  { id: 'osano', name: 'Osano', verified: false,
    detect: ['.osano-cm-window', '.osano-cm-dialog'],
    reject: ['.osano-cm-denyAll'],
    hide: ['.osano-cm-window'] },
  { id: 'trustarc', name: 'TrustArc', verified: false,
    detect: ['#truste-consent-track', '#consent_blackbar', '.truste_box_overlay'],
    reject: ['#truste-consent-required'],
    hide: ['#consent_blackbar', '.truste_overlay', '.truste_box_overlay'] },
  { id: 'axeptio', name: 'Axeptio', verified: false,
    detect: ['#axeptio_overlay', '#axeptio_main_button'],
    reject: ['#axeptio_btn_dismiss'],
    hide: ['#axeptio_overlay'] }
];
