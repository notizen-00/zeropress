export const kampusCss = `
.zp-site { --zp-on-surface:var(--zp-color-foreground); --zp-surface-container:var(--zp-color-background); --zp-surface-container-low:var(--zp-color-background); --zp-surface-container-high:var(--zp-color-muted); --zp-outline:var(--zp-color-secondary); --zp-secondary-container:var(--zp-color-muted); --zp-on-secondary-container:var(--zp-color-primary); --zp-primary:var(--zp-color-primary); --zp-on-primary:var(--zp-button-text); --zp-kampus-gold:#dec481; line-height:1.6; }
.zp-site ::selection { background:var(--zp-kampus-gold); color:#192e29; }
.zp-site input { caret-color:var(--zp-color-primary); }
.zp-site h1 { font-size:clamp(2.5rem,5vw,var(--zp-font-size-h1)); font-weight:400; line-height:1.1; letter-spacing:-.025em; text-wrap:balance; }
.zp-site h2 { font-size:clamp(1.75rem,3vw,var(--zp-font-size-h2)); font-weight:400; line-height:1.2; letter-spacing:-.02em; }
.zp-site h3 { font-size:var(--zp-font-size-h3); font-weight:500; }
.zp-site p { line-height:1.65; }
.zp-site .zp-node:empty { display:none; }
.zp-site .container { padding:48px 32px; }
.zp-site .zp-action { padding:12px 22px; min-height:48px; font-weight:600; }
.zp-site a:focus-visible, .zp-site button:focus-visible, .zp-site summary:focus-visible, .zp-site input:focus-visible, .zp-site select:focus-visible { outline:3px solid var(--zp-color-secondary); outline-offset:4px; }
.zp-site [data-zp-block="kp-utility"] { background:var(--zp-color-muted); }
.zp-site [data-zp-block="kp-utility"] > .row { max-width:var(--zp-wide-width); margin:auto; padding:8px 32px; justify-content:space-between; gap:8px 24px; }
.zp-site [data-zp-block="kp-utility-links"] { margin-inline-end:auto; }
.zp-site [data-zp-block="kp-utility"] nav a { font-size:13px; color:var(--zp-color-foreground); }
.zp-site [data-zp-block="kp-search"] .zp-search { margin:0; gap:8px; }
.zp-site [data-zp-block="kp-search"] label { font-size:13px; display:block; }
.zp-site [data-zp-block="kp-search"] input { margin-inline-start:8px; width:220px; min-height:44px; }
.zp-site [data-zp-block="kp-search"] .zp-action { min-height:44px; padding:8px 16px; }
.zp-site [data-zp-block="kp-masthead"] { border-bottom:1px solid var(--zp-color-border); }
.zp-site [data-zp-block="kp-masthead"] > .header { padding:24px 32px; border:0; gap:16px 32px; }
.zp-site [data-zp-block="kp-brand"] { flex:1; min-width:200px; max-width:460px; }
.zp-site [data-zp-block="kp-brand"] > .row { flex-wrap:nowrap; gap:16px; }
.zp-site .zp-site-title { font-family:var(--zp-font-heading); font-size:24px; font-weight:400; line-height:1.2; color:var(--zp-color-primary); }
.zp-site .zp-logo { width:auto; max-width:64px; max-height:72px; border-radius:0; }
.zp-site .zp-navigation summary { font-size:14px; }
.zp-site [data-zp-block="kp-primary"] details { border:0; padding:0; }
.zp-site [data-zp-block="kp-main"] > main { max-width:var(--zp-wide-width); padding-top:32px; }
.zp-site [data-zp-block="kp-hero"] > .group { background:var(--zp-color-primary); color:var(--zp-button-text); padding:56px; border-radius:var(--zp-radius-small); gap:0; }
.zp-site [data-zp-block="kp-hero-copy"] > .group { gap:0; }
.zp-site [data-zp-block="kp-hero"] h1 { max-width:19ch; margin:0 0 24px; }
.zp-site [data-zp-block="kp-hero"] p { max-width:55ch; font-size:18px; margin-bottom:24px; }
.zp-site [data-zp-block="kp-hero"]:has(img) > .group { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.05fr); align-items:center; gap:48px; padding:48px; }
.zp-site [data-zp-block="kp-hero-photo"] img { width:100%; height:auto; aspect-ratio:5/4; object-fit:cover; border-radius:var(--zp-radius-small); }
.zp-site [data-zp-block="kp-hero-admissions"] nav ul { gap:12px; }
.zp-site [data-zp-block="kp-hero-admissions"] a { background:var(--zp-kampus-gold); color:#192e29; padding:12px 20px; min-height:48px; border-radius:var(--zp-radius-small); font-weight:600; text-decoration:none; }
.zp-site [data-zp-block="kp-hero"] a:focus-visible { outline-color:var(--zp-kampus-gold); }
.zp-site [data-zp-block="kp-services"] { padding:24px 0; border-bottom:2px solid var(--zp-kampus-gold); }
.zp-site [data-zp-block="kp-services"] ul { gap:8px 24px; }
.zp-site [data-zp-block="kp-services"] a { padding:10px 0; color:var(--zp-color-primary); font-weight:600; text-decoration:none; min-height:48px; }
.zp-site [data-zp-block="kp-services"] a:hover { text-decoration:underline; }
.zp-site [data-zp-block="kp-home-content"] { max-width:72ch; margin-top:40px; }
.zp-site [data-zp-block="kp-newsroom"], .zp-site [data-zp-block="kp-programs"], .zp-site [data-zp-block="kp-research"], .zp-site [data-zp-block="kp-bottom"] { margin-top:64px; }
.zp-site [data-zp-block="kp-newsroom"] > .columns { grid-template-columns:minmax(0,1.8fr) minmax(0,1fr); gap:56px; }
.zp-site [data-zp-block="kp-news-posts"] .zp-post-list { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); gap:24px; }
.zp-site [data-zp-block="kp-news-posts"] article { background:transparent; padding:0; border:0; }
.zp-site [data-zp-block="kp-news-posts"] article:first-child { grid-row:span 3; }
.zp-site [data-zp-block="kp-news-posts"] article h2 { font-size:22px; line-height:1.3; margin-bottom:12px; }
.zp-site [data-zp-block="kp-news-posts"] article:first-child h2 { font-size:30px; }
.zp-site [data-zp-block="kp-news-posts"] article:not(:first-child) { border-top:1px solid var(--zp-color-border); padding-top:16px; }
.zp-site [data-zp-block="kp-news-posts"] article:not(:first-child) img, .zp-site [data-zp-block="kp-news-posts"] article:not(:first-child) a > p:not(.zp-meta) { display:none; }
.zp-site [data-zp-block="kp-news-posts"] img { width:100%; aspect-ratio:4/3; object-fit:cover; border-radius:var(--zp-radius-small); margin-bottom:20px; }
.zp-site [data-zp-block="kp-notices"] > .group { background:var(--zp-color-muted); padding:32px; gap:0; border-radius:var(--zp-radius-small); }
.zp-site [data-zp-block="kp-notices-posts"] .zp-posts, .zp-site [data-zp-block="kp-events-posts"] .zp-posts { display:block; }
.zp-site [data-zp-block="kp-notices-posts"] article, .zp-site [data-zp-block="kp-events-posts"] article { padding:20px 0; border:0; border-bottom:1px solid var(--zp-color-border); background:transparent; }
.zp-site [data-zp-block="kp-notices-posts"] article h2, .zp-site [data-zp-block="kp-events-posts"] article h2 { font-family:var(--zp-font-body); font-size:18px; line-height:1.5; font-weight:600; margin:8px 0; }
.zp-site [data-zp-block="kp-notices-posts"] article img, .zp-site [data-zp-block="kp-events-posts"] article img, .zp-site [data-zp-block="kp-notices-posts"] a > p:not(.zp-meta), .zp-site [data-zp-block="kp-events-posts"] a > p:not(.zp-meta) { display:none; }
.zp-site .zp-meta { font-size:13px; color:var(--zp-color-secondary); font-variant-numeric:tabular-nums; }
.zp-site [data-zp-block="kp-programs"] { padding:40px; border:1px solid var(--zp-color-border); border-radius:var(--zp-radius-medium); }
.zp-site [data-zp-block="kp-programs-list"] .zp-posts { grid-template-columns:repeat(3,minmax(0,1fr)); gap:0 32px; }
.zp-site [data-zp-block="kp-programs-list"] article { padding:24px 0; border:0; border-top:2px solid var(--zp-kampus-gold); border-radius:0; background:transparent; }
.zp-site [data-zp-block="kp-programs-list"] article h2 { font-size:26px; }
.zp-site [data-zp-block="kp-programs-list"] img { width:100%; aspect-ratio:4/3; object-fit:cover; margin-bottom:16px; }
.zp-site [data-zp-block="kp-research"] { padding:48px; background:var(--zp-color-muted); border-radius:var(--zp-radius-small); }
.zp-site [data-zp-block="kp-research-posts"] article { background:transparent; padding:0; border:0; }
.zp-site [data-zp-block="kp-research-posts"] article h2 { font-size:28px; }
.zp-site [data-zp-block="kp-research-posts"] img { width:100%; aspect-ratio:16/9; object-fit:cover; margin-bottom:20px; }
.zp-site [data-zp-block="kp-bottom"] > .columns { grid-template-columns:minmax(0,1.35fr) minmax(0,1fr); gap:64px; }
.zp-site [data-zp-block="kp-admissions"] > .group { padding:32px; border:1px solid var(--zp-color-secondary); border-radius:var(--zp-radius-small); }
.zp-site [data-zp-block="kp-admissions-links"] nav ul { display:grid; gap:8px; }
.zp-site [data-zp-block="kp-admissions-links"] a { font-weight:600; color:var(--zp-color-primary); }
.zp-site [data-zp-block="kp-footer"] { background:var(--zp-color-primary); color:var(--zp-button-text); margin-top:40px; }
.zp-site [data-zp-block="kp-footer"] > .footer { border:0; margin:0 auto; padding:48px 32px 24px; gap:32px 56px; align-items:start; }
.zp-site [data-zp-block="kp-footer-identity"] { flex:1 1 45%; }
.zp-site [data-zp-block="kp-footer-identity"] > .group { max-width:48ch; gap:12px; }
.zp-site [data-zp-block="kp-footer"] .zp-site-title { font-size:30px; color:inherit; }
.zp-site [data-zp-block="kp-footer"] a { color:inherit; }
.zp-site [data-zp-block="kp-footer"] nav ul { display:grid; gap:0; }
.zp-site [data-zp-block="kp-footer"] nav a { min-height:48px; }
.zp-site [data-zp-block="kp-footer"] small { flex-basis:100%; border-top:1px solid var(--zp-kampus-gold); padding-top:20px; }
.zp-site [data-zp-block="kp-footer"] a:focus-visible { outline-color:var(--zp-kampus-gold); }
.zp-site [data-zp-block="kp-breadcrumb"] { margin:16px 0 32px; }
.zp-site [data-zp-block="kp-breadcrumb"] .zp-action { padding:0; background:transparent; color:var(--zp-color-primary); text-decoration:underline; }
.zp-site [data-zp-block="kp-page-title"] { max-width:20ch; margin:0 auto 24px; }
.zp-site [data-zp-block="kp-page-meta"] { max-width:72ch; margin:0 auto 24px; }
.zp-site [data-zp-block="kp-page-cover"] img { width:100%; max-height:560px; object-fit:cover; margin:32px 0; }
.zp-site [data-zp-block="kp-body"] { max-width:72ch; margin:40px auto 64px; }
.zp-site [data-zp-block="kp-wide-body"] { width:100%; margin:40px auto 64px; }
.zp-site [data-zp-block="kp-archive-posts"] img { width:100%; aspect-ratio:16/10; object-fit:cover; }
.zp-site [data-zp-block="kp-archive-posts"] article h2 { font-size:28px; }
.zp-site .zp-pagination a { min-height:48px; padding:12px 16px; }
.zp-site input, .zp-site select { border-color:var(--zp-color-secondary); }
.zp-site .zp-search { align-items:end; }
@media(min-width:601px) and (max-width:1023px) {
.zp-site [data-zp-block="kp-newsroom"] > .columns { grid-template-columns:minmax(0,1.4fr) minmax(0,1fr); gap:32px; }
.zp-site [data-zp-block="kp-news-posts"] .zp-post-list { grid-template-columns:1fr; }
.zp-site [data-zp-block="kp-news-posts"] article:first-child { grid-row:auto; }
.zp-site [data-zp-block="kp-programs-list"] .zp-posts { grid-template-columns:repeat(2,minmax(0,1fr)); }
.zp-site [data-zp-block="kp-hero"]:has(img) > .group { gap:24px; padding:32px; }
}
@media(max-width:767px) {
.zp-site [data-zp-block="kp-hero"]:has(img) > .group { grid-template-columns:1fr; }
.zp-site [data-zp-block="kp-hero-photo"] img { aspect-ratio:16/9; max-height:360px; }
.zp-site [data-zp-block="kp-bottom"] > .columns { grid-template-columns:1fr; gap:32px; }
}
@media(max-width:600px) {
.zp-site .container { padding:24px 16px; }
.zp-site [data-zp-block="kp-main"] > main { padding-top:16px; }
.zp-site [data-zp-block="kp-utility"] > .row { padding:8px 16px; }
.zp-site [data-zp-block="kp-search"] { width:100%; }
.zp-site [data-zp-block="kp-search"] label { flex:1; }
.zp-site [data-zp-block="kp-search"] input { display:block; margin:4px 0 0; width:100%; }
.zp-site [data-zp-block="kp-masthead"] > .header { flex-direction:row; align-items:center; padding:20px 16px; }
.zp-site [data-zp-block="kp-brand"] { min-width:0; max-width:calc(100% - 96px); }
.zp-site .zp-site-title { font-size:20px; }
.zp-site .zp-logo { max-width:40px; max-height:56px; }
.zp-site [data-zp-block="kp-hero"] > .group, .zp-site [data-zp-block="kp-hero"]:has(img) > .group { padding:32px 24px; }
.zp-site [data-zp-block="kp-hero"] h1 { font-size:clamp(2.25rem,9vw,3rem); }
.zp-site [data-zp-block="kp-hero"] p { font-size:16px; }
.zp-site [data-zp-block="kp-newsroom"], .zp-site [data-zp-block="kp-programs"], .zp-site [data-zp-block="kp-research"], .zp-site [data-zp-block="kp-bottom"] { margin-top:40px; }
.zp-site [data-zp-block="kp-newsroom"] > .columns, .zp-site [data-zp-block="kp-news-posts"] .zp-post-list, .zp-site [data-zp-block="kp-programs-list"] .zp-posts { grid-template-columns:1fr; gap:24px; }
.zp-site [data-zp-block="kp-news-posts"] article:first-child { grid-row:auto; }
.zp-site [data-zp-block="kp-notices"] > .group, .zp-site [data-zp-block="kp-programs"], .zp-site [data-zp-block="kp-research"], .zp-site [data-zp-block="kp-admissions"] > .group { padding:24px; }
.zp-site [data-zp-block="kp-services"] ul { gap:0 24px; }
.zp-site [data-zp-block="kp-footer"] > .footer { padding:40px 16px 24px; }
}
`.replaceAll('.zp-site', '.zp-site:has([data-zp-block="kp-main"])');
