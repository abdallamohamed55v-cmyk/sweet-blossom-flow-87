// Premium HTML template renderer with FULL CREATIVE FREEDOM.
//
// Strategy:
//   - Inherit the template's <head> (fonts, base CSS, three.js scripts, canvas setup).
//   - Preserve any background <canvas> element (so 3D / fluid backgrounds keep working).
//   - REPLACE the <body> content entirely with sections we compose from deck.slides.
//     This means the AI is not constrained by the original template's section count
//     or text shape — it can generate any number of slides with any content, and
//     we render them in the template's visual style (fonts, colors, background).
//   - Inject giant slide-grade typography + scrub any leftover nav/buttons/forms.
//
// The result reads like a presentation, not a marketing landing page.

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Maximize2, X, Download, FileCode2, ExternalLink, ArrowLeft, Share2, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import type { SlideDeck, SlideData } from "./SlidesDeckCard";

interface Props {
  deck: SlideDeck & { htmlSlug: string };
}

/** 8-point Pegtop star (our brand) — small spinner used in inline buttons. */
const SpinningStar = ({ size = 14 }: { size?: number }) => (
  <motion.svg
    width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"
    className="text-fuchsia-500 shrink-0"
    animate={{ rotate: [0, 180, 360], scale: [1, 1.12, 1] }}
    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
  >
    <path d="M50 5 L60 40 L95 50 L60 60 L50 95 L40 60 L5 50 L40 40 Z" fill="currentColor" />
  </motion.svg>
);

/* ------------------------------------------------------------------ */
/* Slide → HTML                                                        */
/* ------------------------------------------------------------------ */

const esc = (s: string | undefined) =>
  (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// 8-point Pegtop star (our brand) — used as image fallback while loading or on error.
const STAR_SVG = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="lov-star-svg" aria-hidden="true"><path d="M50 5 L60 40 L95 50 L60 60 L50 95 L40 60 L5 50 L40 40 Z" fill="currentColor"/></svg>`;

function imgWithFallback(url: string | undefined, cls = "lov-media"): string {
  if (!url) return `<div class="${cls} lov-media-empty"><span class="lov-star">${STAR_SVG}</span></div>`;
  // onerror: replace the parent's content with star fallback so we never show a broken image icon.
  const onerr = "this.parentElement.innerHTML='<span class=\\'lov-star\\'>" + STAR_SVG.replace(/'/g, "\\'") + "</span>';this.parentElement.classList.add('lov-media-empty');";
  return `<div class="${cls}"><img src="${esc(url)}" alt="" loading="lazy" decoding="async" onerror="${onerr}" /></div>`;
}

function slideHtml(slide: SlideData, idx: number, palette: SlideDeck["palette"], total: number): string {
  const kicker = slide.kicker ? `<div class="lov-kicker">${esc(slide.kicker)}</div>` : "";
  const idxLabel = `<div class="lov-index">${String(idx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</div>`;
  const img = slide.image ? imgWithFallback(slide.image) : "";

  if (slide.type === "cover") {
    return `
<section class="lov-section lov-cover" data-slide="${idx}">
  ${slide.image ? `<img class="lov-cover-bg" src="${esc(slide.image)}" alt="" onerror="this.style.display='none'" />` : ""}
  <div class="lov-cover-veil"></div>
  <div class="lov-content lov-content-center">
    ${kicker}
    <h1 class="lov-h1">${esc(slide.title)}</h1>
    ${slide.subtitle ? `<p class="lov-subtitle">${esc(slide.subtitle)}</p>` : ""}
  </div>
  ${idxLabel}
</section>`;
  }

  if (slide.type === "quote") {
    return `
<section class="lov-section lov-quote-section" data-slide="${idx}">
  <div class="lov-content lov-content-center">
    <div class="lov-quote-mark">"</div>
    <blockquote class="lov-quote">${esc(slide.quote)}</blockquote>
    ${slide.attribution ? `<cite class="lov-cite">— ${esc(slide.attribution)}</cite>` : ""}
  </div>
  ${idxLabel}
</section>`;
  }

  if (slide.type === "stats" && slide.stats?.length) {
    const items = slide.stats.map((s) => `
      <div class="lov-stat">
        <div class="lov-stat-value">${esc(s.value)}</div>
        <div class="lov-stat-label">${esc(s.label)}</div>
      </div>`).join("");
    return `
<section class="lov-section lov-stats-section" data-slide="${idx}">
  <div class="lov-content">
    ${kicker}
    ${slide.title ? `<h2 class="lov-h2">${esc(slide.title)}</h2>` : ""}
    <div class="lov-stats-grid">${items}</div>
  </div>
  ${idxLabel}
</section>`;
  }

  if (slide.type === "closing") {
    return `
<section class="lov-section lov-closing" data-slide="${idx}">
  <div class="lov-content lov-content-center">
    ${kicker}
    <h1 class="lov-h1">${esc(slide.title)}</h1>
    ${slide.subtitle ? `<p class="lov-subtitle">${esc(slide.subtitle)}</p>` : ""}
    ${slide.body ? `<p class="lov-body">${esc(slide.body)}</p>` : ""}
  </div>
  ${idxLabel}
</section>`;
  }

  // default content slide
  const bullets = slide.bullets?.length
    ? `<ul class="lov-bullets">${slide.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
    : "";

  return `
<section class="lov-section lov-content-slide" data-slide="${idx}">
  <div class="lov-grid">
    <div class="lov-text">
      ${kicker}
      ${slide.title ? `<h2 class="lov-h2">${esc(slide.title)}</h2>` : ""}
      ${slide.subtitle ? `<p class="lov-subtitle">${esc(slide.subtitle)}</p>` : ""}
      ${slide.body ? `<p class="lov-body">${esc(slide.body)}</p>` : ""}
      ${bullets}
    </div>
    ${img}
  </div>
  ${idxLabel}
</section>`;
}

/* ------------------------------------------------------------------ */
/* Build full document                                                 */
/* ------------------------------------------------------------------ */

const SLIDE_BASE_CSS = (p: SlideDeck["palette"]) => `
  :root {
    --lov-bg: ${p.bg};
    --lov-fg: ${p.fg};
    --lov-primary: ${p.primary};
    --lov-accent: ${p.accent};
  }
  /* Reset chrome */
  nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"],
  .nav, .navbar, .header, .footer, .menu, .topbar, .navigation,
  [class*="navigation"], [class*="navbar"], [class*="topbar"],
  [id*="nav-"], [id*="header-"], [id*="footer-"] { display: none !important; }
  button, [role="button"], .btn, .button, .cta, [class*="cta-"], [class*="-cta"],
  a[href^="#contact"], a[href^="mailto:"], form, .social, [class*="social-"] { display: none !important; }
  *[style*="position: fixed"][style*="top: 0"],
  *[style*="position:fixed"][style*="top:0"] { display: none !important; }

  html, body {
    background: var(--lov-bg) !important; color: var(--lov-fg) !important;
    margin: 0 !important; padding: 0 !important;
    width: 100% !important; min-height: 100% !important; height: auto !important;
    overflow-x: hidden !important; overflow-y: auto !important;
    -webkit-overflow-scrolling: touch; touch-action: pan-y;
  }
  body { font-size: 18px; position: static !important; }

  /* Background canvas — let the template's three.js / animated bg keep running */
  body > canvas, body > #bg, body > .bg, body > .background, body > [class*="canvas"] {
    position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important;
    z-index: 0 !important; pointer-events: none !important;
  }

  /* ── Lov slide content ─────────────────────────────────────────── */
  .lov-deck { position: relative; z-index: 1; min-height: 100vh; height: auto !important; overflow: visible !important; }
  .lov-section {
    position: relative; min-height: 100vh; padding: 9vh 6vw;
    display: flex; align-items: center; justify-content: center;
    border-bottom: 1px solid color-mix(in oklab, var(--lov-fg) 8%, transparent);
  }
  .lov-content { width: 100%; max-width: 1680px; position: relative; z-index: 2; }
  .lov-content-center { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 1.2rem; }
  .lov-kicker {
    font-size: clamp(13px, 1vw, 18px); letter-spacing: 0.32em; text-transform: uppercase;
    color: var(--lov-accent); font-weight: 700; margin-bottom: 1.2rem;
  }
  .lov-h1 {
    font-size: clamp(64px, 9vw, 168px); line-height: 0.95; letter-spacing: -0.02em;
    font-weight: 800; margin: 0; color: var(--lov-fg);
  }
  .lov-h2 {
    font-size: clamp(44px, 6.2vw, 112px); line-height: 1.0; letter-spacing: -0.01em;
    font-weight: 800; margin: 0 0 1.5rem; color: var(--lov-fg);
  }
  .lov-subtitle {
    font-size: clamp(22px, 2.2vw, 36px); line-height: 1.4; opacity: 0.85; margin: 0.5rem 0 0; max-width: 1100px;
  }
  .lov-body {
    font-size: clamp(20px, 1.6vw, 28px); line-height: 1.55; margin: 1.5rem 0; max-width: 980px; opacity: 0.92;
  }
  .lov-bullets {
    list-style: none; padding: 0; margin: 1.5rem 0; display: grid; gap: 1rem;
  }
  .lov-bullets li {
    font-size: clamp(20px, 1.6vw, 28px); line-height: 1.5; padding-inline-start: 1.6rem; position: relative;
  }
  .lov-bullets li::before {
    content: ""; position: absolute; inset-inline-start: 0; top: 0.7em; width: 0.7rem; height: 0.7rem;
    background: var(--lov-accent); border-radius: 999px;
  }
  .lov-grid {
    display: grid; grid-template-columns: 1.2fr 1fr; gap: 4vw; align-items: center; width: 100%; max-width: 1680px;
  }
  @media (max-width: 900px) { .lov-grid { grid-template-columns: 1fr; } }
  .lov-text { min-width: 0; }
  .lov-media { position: relative; aspect-ratio: 4/3; border-radius: 24px; overflow: hidden;
    box-shadow: 0 30px 80px -20px rgba(0,0,0,0.55);
  }
  .lov-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }

  /* Cover */
  .lov-cover { min-height: 100vh; }
  .lov-cover-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.42; z-index: 0; }
  .lov-cover-veil {
    position: absolute; inset: 0; z-index: 1;
    background: linear-gradient(180deg, transparent, color-mix(in oklab, var(--lov-bg) 75%, transparent));
  }

  /* Quote */
  .lov-quote-mark {
    font-family: Georgia, "Times New Roman", serif;
    font-size: clamp(120px, 16vw, 280px); line-height: 0.6; color: var(--lov-accent);
    margin-bottom: -1rem;
  }
  .lov-quote {
    font-family: Georgia, "Times New Roman", serif;
    font-size: clamp(36px, 4.2vw, 84px); line-height: 1.18; font-weight: 500; max-width: 1400px; margin: 0;
  }
  .lov-cite {
    margin-top: 1.6rem; font-size: clamp(18px, 1.4vw, 26px); letter-spacing: 0.18em;
    text-transform: uppercase; opacity: 0.7; font-style: normal;
  }

  /* Stats */
  .lov-stats-grid {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 2.4rem; margin-top: 2.5rem;
  }
  .lov-stat { text-align: start; }
  .lov-stat-value {
    font-size: clamp(56px, 8vw, 144px); line-height: 0.95; font-weight: 800;
    color: var(--lov-accent); letter-spacing: -0.02em;
  }
  .lov-stat-label {
    margin-top: 0.6rem; font-size: clamp(15px, 1.1vw, 20px); letter-spacing: 0.18em;
    text-transform: uppercase; opacity: 0.75;
  }

  /* Index */
  .lov-index {
    position: absolute; bottom: 4vh; inset-inline-end: 4vw;
    font-size: clamp(13px, 0.9vw, 16px); letter-spacing: 0.32em; opacity: 0.55; z-index: 3;
  }

  /* ── Star fallback for missing/broken images ──────────────────── */
  .lov-media-empty {
    background: linear-gradient(135deg, color-mix(in oklab, var(--lov-primary) 18%, var(--lov-bg)),
      color-mix(in oklab, var(--lov-accent) 12%, var(--lov-bg)));
    display: flex; align-items: center; justify-content: center;
  }
  .lov-star {
    color: var(--lov-accent); width: 22%; aspect-ratio: 1; display: block;
    filter: drop-shadow(0 8px 24px color-mix(in oklab, var(--lov-accent) 35%, transparent));
    animation: lovSpin 14s linear infinite;
  }
  .lov-star-svg { width: 100%; height: 100%; }
  @keyframes lovSpin { to { transform: rotate(360deg); } }

  /* ── Scroll-in animations on every section ───────────────────── */
  .lov-deck .lov-section > * { will-change: transform, opacity; }
  .lov-section .lov-content,
  .lov-section .lov-grid,
  .lov-section .lov-stats-grid,
  .lov-section .lov-quote,
  .lov-section .lov-cite,
  .lov-section .lov-quote-mark,
  .lov-section .lov-media {
    opacity: 0; transform: translateY(48px);
    transition: opacity 0.9s cubic-bezier(0.22,1,0.36,1), transform 0.9s cubic-bezier(0.22,1,0.36,1);
  }
  .lov-section.lov-in .lov-content,
  .lov-section.lov-in .lov-grid,
  .lov-section.lov-in .lov-stats-grid,
  .lov-section.lov-in .lov-quote,
  .lov-section.lov-in .lov-cite,
  .lov-section.lov-in .lov-quote-mark,
  .lov-section.lov-in .lov-media { opacity: 1; transform: none; }
  /* Stagger headline → body → list/bullets */
  .lov-section.lov-in .lov-kicker { animation: lovUp 0.7s 0.05s cubic-bezier(0.22,1,0.36,1) backwards; }
  .lov-section.lov-in .lov-h1,
  .lov-section.lov-in .lov-h2 { animation: lovUp 0.9s 0.15s cubic-bezier(0.22,1,0.36,1) backwards; }
  .lov-section.lov-in .lov-subtitle { animation: lovUp 0.9s 0.28s cubic-bezier(0.22,1,0.36,1) backwards; }
  .lov-section.lov-in .lov-body { animation: lovUp 0.9s 0.4s cubic-bezier(0.22,1,0.36,1) backwards; }
  .lov-section.lov-in .lov-bullets li {
    animation: lovUp 0.7s cubic-bezier(0.22,1,0.36,1) backwards;
  }
  .lov-section.lov-in .lov-bullets li:nth-child(1) { animation-delay: 0.45s; }
  .lov-section.lov-in .lov-bullets li:nth-child(2) { animation-delay: 0.55s; }
  .lov-section.lov-in .lov-bullets li:nth-child(3) { animation-delay: 0.65s; }
  .lov-section.lov-in .lov-bullets li:nth-child(4) { animation-delay: 0.75s; }
  .lov-section.lov-in .lov-bullets li:nth-child(5) { animation-delay: 0.85s; }
  .lov-section.lov-in .lov-bullets li:nth-child(n+6) { animation-delay: 0.95s; }
  .lov-section.lov-in .lov-stat { animation: lovUp 0.7s cubic-bezier(0.22,1,0.36,1) backwards; }
  .lov-section.lov-in .lov-stat:nth-child(1) { animation-delay: 0.25s; }
  .lov-section.lov-in .lov-stat:nth-child(2) { animation-delay: 0.4s; }
  .lov-section.lov-in .lov-stat:nth-child(3) { animation-delay: 0.55s; }
  .lov-section.lov-in .lov-stat:nth-child(4) { animation-delay: 0.7s; }
  @keyframes lovUp {
    from { opacity: 0; transform: translateY(40px); }
    to   { opacity: 1; transform: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .lov-section .lov-content, .lov-section .lov-grid, .lov-section .lov-stats-grid,
    .lov-section .lov-media, .lov-section .lov-quote, .lov-section .lov-cite,
    .lov-section .lov-quote-mark { opacity: 1 !important; transform: none !important; transition: none !important; }
    .lov-section.lov-in * { animation: none !important; }
  }

  /* RTL */
  [dir="rtl"] .lov-grid { grid-template-columns: 1fr 1.2fr; }
  [dir="rtl"] .lov-bullets li { padding-inline-start: 1.6rem; }

  /* ── Mobile design (custom) ───────────────────────────────────── */
  @media (max-width: 768px) {
    body { font-size: 16px; }
    .lov-section { min-height: auto; padding: 64px 22px; }
    .lov-content { gap: 0.8rem; }
    .lov-h1 { font-size: clamp(40px, 11vw, 64px) !important; line-height: 1.0; }
    .lov-h2 { font-size: clamp(32px, 8.5vw, 52px) !important; line-height: 1.05; margin-bottom: 1rem; }
    .lov-subtitle { font-size: clamp(17px, 4.5vw, 22px) !important; }
    .lov-body { font-size: clamp(15px, 4vw, 18px) !important; line-height: 1.6; margin: 1rem 0; }
    .lov-bullets { gap: 0.6rem; margin: 1rem 0; }
    .lov-bullets li { font-size: clamp(15px, 4vw, 18px) !important; padding-inline-start: 1.2rem; }
    .lov-bullets li::before { width: 0.5rem; height: 0.5rem; top: 0.55em; }
    .lov-grid { grid-template-columns: 1fr !important; gap: 1.5rem; }
    .lov-media { aspect-ratio: 16/10; border-radius: 16px; }
    .lov-quote { font-size: clamp(24px, 6.5vw, 34px) !important; line-height: 1.25; }
    .lov-quote-mark { font-size: clamp(80px, 22vw, 120px) !important; }
    .lov-cite { font-size: 13px !important; }
    .lov-stats-grid { grid-template-columns: repeat(2, 1fr); gap: 1.4rem; margin-top: 1.5rem; }
    .lov-stat-value { font-size: clamp(36px, 12vw, 56px) !important; }
    .lov-stat-label { font-size: 11px !important; letter-spacing: 0.14em; }
    .lov-kicker { font-size: 11px !important; letter-spacing: 0.22em; margin-bottom: 0.6rem; }
    .lov-index { bottom: 16px; inset-inline-end: 18px; font-size: 11px !important; letter-spacing: 0.22em; }
    .lov-cover-bg { opacity: 0.32; }
  }
  @media (max-width: 480px) {
    .lov-section { padding: 56px 18px; }
    .lov-stats-grid { grid-template-columns: 1fr; }
  }
`;

const SCROLL_OBSERVER_SCRIPT = `
(function () {
  function arm() {
    var sections = document.querySelectorAll('.lov-section');
    if (!sections.length) return;
    function unlockScroll() {
      document.documentElement.style.setProperty('overflow-y', 'auto', 'important');
      document.documentElement.style.setProperty('height', 'auto', 'important');
      document.body.style.setProperty('overflow-y', 'auto', 'important');
      document.body.style.setProperty('height', 'auto', 'important');
      document.body.style.setProperty('position', 'static', 'important');
    }
    unlockScroll();
    window.addEventListener('load', unlockScroll);
    setTimeout(unlockScroll, 250);
    setTimeout(unlockScroll, 1000);
    if (!('IntersectionObserver' in window)) {
      sections.forEach(function (s) { s.classList.add('lov-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('lov-in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    sections.forEach(function (s) { io.observe(s); });
    // First section: trigger immediately so cover never waits.
    if (sections[0]) sections[0].classList.add('lov-in');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arm);
  } else { arm(); }
})();
`;

/** Parse the template HTML and return only its <head> innerHTML and any <canvas>/<script> tags from the body. */
function extractTemplateScaffold(rawHtml: string): { headInner: string; bodyAttr: string; bgMarkup: string; bgScripts: string } {
  // <head>...</head>
  const headMatch = rawHtml.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  const headInner = headMatch ? headMatch[1] : "";

  // <body ...>
  const bodyOpen = rawHtml.match(/<body([^>]*)>/i);
  const bodyAttr = bodyOpen ? bodyOpen[1] : "";

  // body inner
  const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyInner = bodyMatch ? bodyMatch[1] : "";

  // Pull only background-flavored canvases + scripts, drop everything else.
  const bgCanvases = (bodyInner.match(/<canvas\b[^>]*><\/canvas>/gi) || []).join("\n");
  const bgScripts = (bodyInner.match(/<script\b[\s\S]*?<\/script>/gi) || []).join("\n");

  return { headInner, bodyAttr, bgMarkup: bgCanvases, bgScripts };
}

function buildDocument(rawTemplateHtml: string, deck: SlideDeck & { htmlSlug: string }): string {
  const { headInner, bodyAttr, bgMarkup, bgScripts } = extractTemplateScaffold(rawTemplateHtml);
  const lang = (deck.language || "en").toLowerCase();
  const isRtl = lang.startsWith("ar") || lang.startsWith("he") || lang.startsWith("fa") || lang.startsWith("ur");
  const dir = isRtl ? "rtl" : "ltr";

  // Re-base relative asset URLs (fonts, images, scripts) to /templates/{slug}/
  const base = `/templates/${deck.htmlSlug}/`;

  const slidesMarkup = deck.slides.map((s, i) => slideHtml(s, i, deck.palette, deck.slides.length)).join("\n");

  // For Arabic / RTL languages, the template's chosen Latin display font almost
  // never has Arabic shaping — letters render disconnected. Inject Cairo +
  // Noto Naskh Arabic and force them everywhere inside .lov-deck so the deck
  // is always readable, regardless of which template was picked.
  const arabicFontLink = isRtl
    ? `<link rel="preconnect" href="https://fonts.googleapis.com" />
       <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
       <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Noto+Naskh+Arabic:wght@400;500;700&display=swap" rel="stylesheet" />`
    : "";
  const arabicFontCss = isRtl
    ? `<style id="lov-arabic-fonts">
      .lov-deck, .lov-deck *,
      .lov-h1, .lov-h2, .lov-subtitle, .lov-body, .lov-bullets li,
      .lov-kicker, .lov-index, .lov-quote, .lov-stats, .lov-cta {
        font-family: "Cairo", "Noto Naskh Arabic", "Tajawal", system-ui, -apple-system, "Segoe UI", sans-serif !important;
        font-feature-settings: "kern", "liga", "calt";
      }
      .lov-deck { direction: rtl; text-align: right; }
      .lov-bullets li { padding-inline-start: 0; padding-inline-end: 1.6rem; }
      .lov-bullets li::before { inset-inline-start: auto; inset-inline-end: 0; }
    </style>`
    : "";

  return `<!doctype html>
<html lang="${esc(lang)}" dir="${dir}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <base href="${base}" />
    <title>${esc(deck.title)}</title>
    ${headInner}
    ${arabicFontLink}
    <style id="lov-overrides">${SLIDE_BASE_CSS(deck.palette)}</style>
    ${arabicFontCss}
  </head>
  <body${bodyAttr}>
    <!-- Preserved animated background (canvas + scripts) from the template -->
    ${bgMarkup}
    <main class="lov-deck">
      ${slidesMarkup}
    </main>
    ${bgScripts}
    <script>${SCROLL_OBSERVER_SCRIPT}</script>
  </body>
</html>`;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

const SlidesHtmlDeckCard = ({ deck }: Props) => {
  const [open, setOpen] = useState(false);
  const [rawHtml, setRawHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloadMenu, setDownloadMenu] = useState(false);
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/templates/${deck.htmlSlug}/index.html`);
        if (!r.ok) throw new Error(`status ${r.status}`);
        const t = await r.text();
        if (!cancelled) setRawHtml(t);
      } catch (e) {
        console.error("Template fetch failed", e);
        if (!cancelled) setRawHtml(""); // fall back to bare doc
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [deck.htmlSlug]);

  const finalHtml = useMemo(() => {
    if (rawHtml === null) return "";
    return buildDocument(rawHtml, deck);
  }, [rawHtml, deck]);

  const portableHtml = useMemo(() => {
    if (!finalHtml) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return finalHtml.replace(`<base href="/templates/`, `<base href="${origin}/templates/`);
  }, [finalHtml]);

  const handleDownloadHtml = async () => {
    if (!portableHtml) return;
    setDownloading(true);
    try {
      const blob = new Blob([portableHtml], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${deck.title.replace(/[^\p{Letter}\p{Number}\-_ ]+/gu, "").slice(0, 60) || "presentation"}.html`;
      document.body.appendChild(a); a.click();
      a.remove(); URL.revokeObjectURL(url);
      toast.success("HTML downloaded");
    } catch (e) {
      console.error(e); toast.error("Download failed");
    } finally { setDownloading(false); }
  };

  const handleOpenTab = () => {
    if (!portableHtml) return;
    const blob = new Blob([portableHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  };

  const safeFileName = (ext: string) =>
    `${(deck.title || "presentation").replace(/[^\p{Letter}\p{Number}\-_ ]+/gu, "").slice(0, 60) || "presentation"}.${ext}`;

  const handleDownloadPptx = async () => {
    setExporting(true);
    setDownloadMenu(false);
    try {
      const PptxGenJS = (await import("pptxgenjs")).default;
      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_WIDE";
      const bg = deck.palette?.bg || "0a0a0a";
      const fg = deck.palette?.fg || "f5f5f5";
      const accent = deck.palette?.accent || "c9a84c";
      const hex = (c: string) => (c || "").replace("#", "").slice(0, 6) || "000000";
      const isRtl = /[\u0600-\u06FF]/.test(deck.title || "") || deck.language === "ar";

      deck.slides.forEach((s, i) => {
        const slide = pptx.addSlide();
        slide.background = { color: hex(bg) };
        if (s.kicker) {
          slide.addText(s.kicker, { x: 0.5, y: 0.4, w: 12, h: 0.4, fontSize: 12, bold: true, color: hex(accent), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" });
        }
        if (s.type === "cover" || s.type === "closing") {
          slide.addText(s.title || "", { x: 0.5, y: 2.5, w: 12, h: 2.5, fontSize: 60, bold: true, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" });
          if (s.subtitle) slide.addText(s.subtitle, { x: 0.5, y: 5.2, w: 12, h: 1, fontSize: 22, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" });
        } else if (s.type === "quote") {
          slide.addText(`"${s.quote || ""}"`, { x: 1, y: 2, w: 11, h: 3.5, fontSize: 36, italic: true, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: "center" });
          if (s.attribution) slide.addText(`— ${s.attribution}`, { x: 1, y: 5.8, w: 11, h: 0.6, fontSize: 18, color: hex(accent), fontFace: "Calibri", align: "center" });
        } else if (s.type === "stats" && s.stats?.length) {
          slide.addText(s.title || "", { x: 0.5, y: 0.9, w: 12, h: 1, fontSize: 36, bold: true, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" });
          const cols = Math.min(s.stats.length, 4);
          const w = 12 / cols;
          s.stats.slice(0, 8).forEach((st, k) => {
            const col = k % cols; const row = Math.floor(k / cols);
            slide.addText(st.value, { x: 0.5 + col * w, y: 2.4 + row * 2.2, w, h: 1.2, fontSize: 54, bold: true, color: hex(accent), fontFace: "Calibri", align: "center" });
            slide.addText(st.label, { x: 0.5 + col * w, y: 3.6 + row * 2.2, w, h: 0.6, fontSize: 14, color: hex(fg), fontFace: "Calibri", align: "center" });
          });
        } else {
          slide.addText(s.title || "", { x: 0.5, y: 0.9, w: 12, h: 1, fontSize: 36, bold: true, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" });
          let y = 2.2;
          if (s.subtitle) { slide.addText(s.subtitle, { x: 0.5, y, w: 12, h: 0.6, fontSize: 18, color: hex(accent), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" }); y += 0.7; }
          if (s.body) { slide.addText(s.body, { x: 0.5, y, w: s.image ? 7.5 : 12, h: 4, fontSize: 14, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left", valign: "top" }); y += 4.1; }
          if (s.bullets?.length) {
            slide.addText(s.bullets.map((b) => ({ text: b, options: { bullet: true } })), { x: 0.5, y: s.body ? 6 : y, w: s.image ? 7.5 : 12, h: 1.5, fontSize: 14, color: hex(fg), fontFace: "Calibri", rtlMode: isRtl, align: isRtl ? "right" : "left" });
          }
        }
        slide.addText(`${String(i + 1).padStart(2, "0")} / ${String(deck.slides.length).padStart(2, "0")}`, { x: 11, y: 7, w: 2, h: 0.3, fontSize: 10, color: hex(accent), fontFace: "Calibri", align: "right" });
      });

      await pptx.writeFile({ fileName: safeFileName("pptx") });
      toast.success("PPTX downloaded");
    } catch (e) {
      console.error(e); toast.error("PPTX export failed");
    } finally { setExporting(false); }
  };

  const handleShare = async () => {
    if (!portableHtml) return;
    try {
      const blob = new Blob([portableHtml], { type: "text/html;charset=utf-8" });
      const file = new File([blob], safeFileName("html"), { type: "text/html" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: deck.title, text: deck.subtitle || deck.title });
        return;
      }
      // Fallback: share link / copy
      const url = URL.createObjectURL(blob);
      if (navigator.share) {
        await navigator.share({ title: deck.title, text: deck.subtitle || deck.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard");
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        console.error(e); toast.error("Share failed");
      }
    }
  };

  const cover = deck.slides[0];

  return (
    <>
      <div className="mt-3 rounded-2xl overflow-hidden border border-border/40 bg-card max-w-xl">
        <button
          onClick={() => setOpen(true)}
          className="relative block w-full aspect-[16/9] overflow-hidden group"
          style={{ background: deck.palette.bg }}
        >
          {cover?.image && <img src={cover.image} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />}
          <div
            className="absolute inset-0 flex flex-col justify-end p-5"
            style={{ background: `linear-gradient(180deg, transparent, ${deck.palette.bg}ee)` }}
          >
            <div className="text-xs font-bold uppercase tracking-[0.3em] mb-1.5" style={{ color: deck.palette.accent }}>
              Premium · {deck.slides.length} slides
            </div>
            <h3 className="text-xl md:text-2xl font-extrabold line-clamp-2" style={{ color: deck.palette.fg }}>{deck.title}</h3>
            {deck.subtitle && <p className="text-sm opacity-80 mt-1 line-clamp-1" style={{ color: deck.palette.fg }}>{deck.subtitle}</p>}
          </div>
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/40 backdrop-blur px-2.5 py-1 text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 transition">
            <Maximize2 className="w-3 h-3" /> Open
          </div>
        </button>

        <div className="flex items-center justify-between px-3 py-2 border-t border-border/40 bg-background/40">
          <div />
          <div className="flex items-center gap-1.5">
            <button onClick={() => setOpen(true)} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-foreground text-background hover:opacity-90 transition">Open in preview</button>
            <button onClick={handleOpenTab} disabled={loading} className="text-xs font-medium px-3 py-1.5 rounded-full border border-border/60 hover:bg-muted/40 transition disabled:opacity-50">Open in web</button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[80] bg-black/95 backdrop-blur flex flex-col"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <header className="flex items-center gap-3 px-4 py-3 shrink-0">
              <button
                onClick={() => setOpen(false)}
                className="h-9 w-9 rounded-full text-white/80 hover:text-white flex items-center justify-center shrink-0 transition"
                aria-label="Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-white truncate">
                {(deck.title || "")
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 3)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase() || "—"}
              </span>
            </header>

            <div className="flex-1 px-3 sm:px-6 min-h-0">
              <div className="w-full h-full rounded-2xl overflow-hidden bg-white shadow-2xl relative overscroll-contain touch-pan-y">
                {loading || !finalHtml ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-background via-background to-muted">
                    <motion.svg
                      width="64" height="64" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"
                      className="text-fuchsia-500 drop-shadow-[0_0_24px_rgba(217,70,239,0.6)]"
                      animate={{ rotate: [0, 180, 360], scale: [1, 1.15, 1] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <path d="M50 5 L60 40 L95 50 L60 60 L50 95 L40 60 L5 50 L40 40 Z" fill="currentColor" />
                    </motion.svg>
                    <span className="text-sm font-semibold text-foreground/80">Preparing your slides…</span>
                  </div>
                ) : (
                  <iframe
                    ref={previewIframeRef}
                    title={deck.title}
                    srcDoc={finalHtml}
                    sandbox="allow-scripts allow-same-origin"
                    scrolling="yes"
                    className="w-full h-full border-0 bg-white touch-pan-y"
                  />
                )}
              </div>
            </div>

            <footer className="shrink-0 px-4 py-4 flex items-center justify-center gap-3" dir="ltr">
              <div className="relative">
                <button
                  onClick={() => setDownloadMenu((v) => !v)}
                  disabled={loading || downloading || exporting}
                  className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-white text-black text-sm font-medium tracking-wide hover:bg-white/90 disabled:opacity-50 transition"
                >
                  {downloading || exporting ? "Preparing…" : "Download"}
                </button>
                <AnimatePresence>
                  {downloadMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                      className="absolute bottom-12 left-1/2 -translate-x-1/2 min-w-[160px] rounded-2xl border border-white/10 bg-zinc-900/95 backdrop-blur shadow-2xl p-1.5 z-10"
                    >
                      <button
                        onClick={() => { setDownloadMenu(false); handleDownloadHtml(); }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm text-white hover:bg-white/10 transition"
                      >
                        <span>HTML</span>
                        <span className="text-[10px] text-white/40">.html</span>
                      </button>
                      <button
                        onClick={() => { setDownloadMenu(false); handleDownloadPptx(); }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm text-white hover:bg-white/10 transition"
                      >
                        <span>PowerPoint</span>
                        <span className="text-[10px] text-white/40">.pptx</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                onClick={handleShare}
                disabled={loading}
                className="inline-flex items-center justify-center h-10 px-6 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium tracking-wide disabled:opacity-50 transition"
              >
                Share
              </button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default SlidesHtmlDeckCard;
