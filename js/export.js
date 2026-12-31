import * as S from './state.js';
import { deselectVisual, select } from './interaction.js';
import { trackExportClicked, trackExportCompleted } from './analytics.js';
import { canAccess } from './subscription.js';
import { t } from './i18n.js?v=47';   // same ?v everywhere — i18n is stateful
import { arrowWidthOf } from './arrow-style.js';
// The pitch's own size and orientation, taken from the board rather than
// restated here, so the exporter cannot drift from what it is copying.
import { naturalPitchSize, PITCH_IS_VERTICAL } from './pitch.js';
// Focus geometry is imported, never restated: the veil in the export has to
// land exactly where the veil on screen does, and the only way to guarantee
// that is for both to read the same constants.
import { isFocusOn as focusIsOn, holeFor as focusHoleFor, focusedMarkers,
         VEIL_OPACITY as FOCUS_VEIL_OPACITY,
         HOLE_SOLID_STOP as FOCUS_HOLE_SOLID_STOP } from './features/focus-mode.js?v=4';

// Helper: word-wrap text for canvas rendering
function wrapCanvasText(ctx, content, maxW) {
  const paragraphs = content.split('\n');
  const lines = [];
  for (const para of paragraphs) {
    if (para.trim() === '') { lines.push(''); continue; }
    const words = para.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    if (cur) lines.push(cur);
  }
  return lines.length ? lines : [''];
}

// ─── Watermark ───────────────────────────────────────────────────────────────
// Matches the on-board .shared-watermark style: uppercase Manrope at weight 700,
// tracked letter-spacing, soft black pill background. Exported so GIF/video
// exports in app.js can draw the same watermark on each frame.
export function drawWatermark(ctx, W, H, logoImg) {
  ctx.save();

  const padH = 14;       // horizontal padding (matches CSS padding: 6px 14px)
  const padV = 6;        // vertical padding
  const text = 'TACTICA.FOOTBALL';
  const fontSize = 10;
  const letterSpacing = 0.8;

  ctx.font = `700 ${fontSize}px Manrope, Inter, system-ui, sans-serif`;
  // Native letter-spacing (Chrome/Safari/Firefox 2024+). Falls back to 0 if unsupported.
  // We use a flag because measureText() already accounts for ctx.letterSpacing when
  // it's supported — adding it again would over-pad the pill on the right side.
  let nativeLetterSpacing = false;
  try {
    ctx.letterSpacing = letterSpacing + 'px';
    nativeLetterSpacing = (ctx.letterSpacing === letterSpacing + 'px');
  } catch (e) { /* older browsers */ }
  const baseTextW = ctx.measureText(text).width;
  const textW = nativeLetterSpacing ? baseTextW : baseTextW + letterSpacing * (text.length - 1);

  const blockW = textW + padH * 2;
  const blockH = fontSize + padV * 2 + 4; // a touch more vertical breathing room
  const x = W - blockW - 10;
  const y = H - blockH - 10;

  // Pill background (matches CSS background: rgba(0,0,0,0.35))
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const r = 6;
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + blockW - r, y);
  ctx.arcTo(x + blockW, y, x + blockW, y + r, r);
  ctx.lineTo(x + blockW, y + blockH - r);
  ctx.arcTo(x + blockW, y + blockH, x + blockW - r, y + blockH, r);
  ctx.lineTo(x + r, y + blockH);
  ctx.arcTo(x, y + blockH, x, y + blockH - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.fill();

  // Optional logo (kept for future use; currently called with null)
  let textX = x + padH;
  if (logoImg) {
    const logoSize = 14;
    const ly = y + (blockH - logoSize) / 2;
    ctx.drawImage(logoImg, textX, ly, logoSize, logoSize);
    textX += logoSize + 6;
  }

  // Text (matches CSS color rgba(255,255,255,0.55) but slightly brighter for contrast)
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, textX, y + blockH / 2);

  ctx.restore();
}

// ─── Post-export toast ───────────────────────────────────────────────────────
// Exporting used to end in a silent download. Show a small card with the
// rendered image + one-click "Copy image" / "Share…" so posting the analysis
// (social media, WhatsApp, team chat) doesn't require digging through the
// Downloads folder. Share only appears where the Web Share API supports files.
async function _dataUrlToPngBlob(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  if (blob.type === 'image/png') return blob;
  // Clipboard requires PNG — re-encode JPG exports
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = dataUrl; });
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  return await new Promise(res => c.toBlob(res, 'image/png'));
}

function showExportToast(dataUrl, filename, mode = 'downloaded') {
  const copied = mode === 'copied';
  document.getElementById('export-toast')?.remove();
  const t = document.createElement('div');
  t.id = 'export-toast';
  // WhatsApp-first paste hint, platform-aware (mobile users long-press → paste)
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const pasteKey = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘V' : 'Ctrl+V';
  const copiedSub = isTouch
    ? 'Open WhatsApp and paste it into a chat'
    : `Open WhatsApp and press ${pasteKey} to share it`;
  const primaryBtn = copied
    ? `<button class="et-btn" data-act="download">
         <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><path d="M8 2v8M5 7l3 3 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 12v1a1 1 0 001 1h8a1 1 0 001-1v-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
         Save file too
       </button>`
    : `<button class="et-btn" data-act="copy">
         <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" stroke-width="1.4"/><path d="M11 5V3.5A1.5 1.5 0 009.5 2h-6A1.5 1.5 0 002 3.5v6A1.5 1.5 0 003.5 11H5" stroke="currentColor" stroke-width="1.4"/></svg>
         Copy image
       </button>`;
  t.innerHTML = `
    <img class="et-thumb" src="${dataUrl}" alt="Exported image">
    <div class="et-body">
      <div class="et-title">${copied ? 'Copied to clipboard ✓' : 'Exported ✓'}</div>
      <div class="et-sub">${copied ? copiedSub : 'Saved to your downloads'}</div>
      <div class="et-actions">
        ${primaryBtn}
      </div>
    </div>
    <button class="et-close" aria-label="Close">&times;</button>`;
  document.body.appendChild(t);

  let gone = false;
  const dismiss = () => {
    if (gone) return; gone = true;
    t.classList.add('out');
    setTimeout(() => t.remove(), 300);
  };
  t.querySelector('.et-close').addEventListener('click', dismiss);
  // Auto-dismiss, paused while the coach is hovering the card
  let timer = setTimeout(dismiss, 15000);
  t.addEventListener('mouseenter', () => clearTimeout(timer));
  t.addEventListener('mouseleave', () => { timer = setTimeout(dismiss, 8000); });

  // Copy image → clipboard (as PNG; falls back to a helpful label on failure)
  const copyBtn = t.querySelector('[data-act="copy"]');
  if (copyBtn) copyBtn.addEventListener('click', async () => {
    try {
      const blob = await _dataUrlToPngBlob(dataUrl);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copyBtn.innerHTML = '✓ Copied!';
      copyBtn.classList.add('done');
      if (typeof window.gtag === 'function') window.gtag('event', 'export_copy_image', { tool_name: 'tactica', source: 'toast' });
      if (typeof window._trackExportEvent === 'function') window._trackExportEvent('export_copy', { source: 'toast' });
      setTimeout(dismiss, 2200);
    } catch (e) {
      copyBtn.textContent = 'Copy not supported here';
      copyBtn.disabled = true;
    }
  });

  // "Save file too" (copied mode) → trigger the download after the fact
  const dlBtn = t.querySelector('[data-act="download"]');
  if (dlBtn) dlBtn.addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    dlBtn.innerHTML = '✓ Saved!';
    dlBtn.classList.add('done');
    setTimeout(dismiss, 2000);
  });

}

// Paint the Focus veil onto an exported photo: the dark wash, then the holes
// taken back out of it over the marked players.
//
// Geometry comes from focus-mode.js rather than being restated here. The
// codebase has been bitten before by "the same number" living in nine files
// and agreeing only until someone edited one of them — and a veil whose holes
// land in a different place in the export than on screen is the kind of bug a
// coach discovers only after they have sent the picture.
//
// destination-out is the canvas equivalent of the SVG mask: paint with it and
// you remove what is already there, which is exactly what a hole is. It runs
// between the photo and the overlays so, as on screen, only the photograph is
// darkened and every annotation stays at full strength.
function drawFocusVeil(ctx, W, H) {
  if (!focusIsOn()) return;
  const markers = focusedMarkers();

  const bg = document.getElementById('image-bg');
  const natW = parseFloat(bg?.getAttribute('width')) || W;
  const natH = parseFloat(bg?.getAttribute('height')) || H;
  // The export canvas is not the photo's natural size, and marker coordinates
  // are in the photo's space. Scale once, here.
  const sx = W / natW, sy = H / natH;

  // The veil is built on its OWN transparent surface and only then laid over
  // the photo. That indirection is the whole fix for a bug that was caught by
  // measuring the exported pixels: punching the holes straight onto the main
  // canvas meant destination-out erased the PHOTO, not the veil, and an
  // exported PNG came out with see-through holes where the players should be
  // (alpha 107 at a hole against 255 everywhere else). On a dark background
  // that is nearly invisible on screen and obvious the moment it is shared.
  //
  // destination-out is still the right operator — it just has to be pointed
  // at a layer that contains nothing but the veil, which is exactly what the
  // SVG mask does on screen.
  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const o = off.getContext('2d');
  o.fillStyle = '#000';
  o.fillRect(0, 0, W, H);

  o.globalCompositeOperation = 'destination-out';
  markers.forEach(m => {
    const hole = focusHoleFor(m);
    if (!hole) return;
    const cx = hole.cx * sx, cy = hole.cy * sy;
    const rx = hole.rx * sx, ry = hole.ry * sy;
    if (!(rx > 0)) return;
    // Matches the SVG gradient: a clear centre out to HOLE_SOLID_STOP, then a
    // falloff to nothing. Radial gradients are circular, so the ellipse is
    // made by scaling the space the circle is drawn in.
    o.save();
    o.translate(cx, cy);
    o.scale(1, ry / rx);
    const grad = o.createRadialGradient(0, 0, 0, 0, 0, rx);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(FOCUS_HOLE_SOLID_STOP, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = grad;
    o.beginPath();
    o.arc(0, 0, rx, 0, Math.PI * 2);
    o.fill();
    o.restore();
  });

  // Opacity is applied when the finished veil is laid down, so it matches the
  // SVG's <rect opacity> rather than being baked into the holes' falloff.
  ctx.save();
  ctx.globalAlpha = FOCUS_VEIL_OPACITY;
  ctx.drawImage(off, 0, 0);
  ctx.restore();
}

export function exportImage() {
  trackExportClicked();
  // Show/hide mini-pitch toggle depending on whether it's visible in image mode
  const mpOpt = document.getElementById('export-minipitch-opt');
  if (mpOpt) {
    const mpSvg = document.getElementById('mini-pitch-wrap')?.querySelector('svg');
    mpOpt.style.display = (S.appMode === 'image' && mpSvg) ? 'flex' : 'none';
  }
  document.getElementById('export-modal').style.display = 'flex';
}

export function selectFmt(fmt) {
  S.setExportFmt(fmt);
  document.getElementById('fmt-png').classList.toggle('active', fmt === 'png');
  document.getElementById('fmt-jpg').classList.toggle('active', fmt === 'jpg');
}

export function closeExport() {
  document.getElementById('export-modal').style.display = 'none';
}

// 'download' (default) saves a file; 'copy' puts the rendered image straight
// on the clipboard — no file touches the Downloads folder. Module-level because
// finalizeExport lives inside renderOverlays, not inside doExport's closure.
let _exportAction = 'download';

export function doExport(action) {
  _exportAction = action === 'copy' ? 'copy' : 'download';
  // Cleared per export. Image mode returns before the pitch branch sets it,
  // and a value left over from a previous framed pitch export would shift
  // that export's watermark.
  _frameOffset = null;
  trackExportCompleted(S.exportFmt || 'png');
  closeExport();
  const prevSelected = S.selectedEl;
  if (S.selectedEl) deselectVisual(S.selectedEl);
  // The squad list rings the player whose row has focus. That ring belongs to
  // the panel, not the board: deselectVisual won't take it (the list edits
  // players it never selects), so strip it by name.
  S.playersLayer?.querySelectorAll('.squad-focus-ring').forEach(r => r.remove());

  const svgExport = S.svg;
  const W = svgExport.viewBox.baseVal.width || 700;
  const H = svgExport.viewBox.baseVal.height || 480;
  const S1 = S.pitchColors.s1;
  const S2 = S.pitchColors.s2;
  const PL = S.pitchColors.line;
  // Shared with the board. The old regex here listed only full-v and half-v,
  // so middle-v, 3q-v and plain-v exported with their stripes running the
  // wrong way and their markings drawn on the horizontal branch.
  const isV = PITCH_IS_VERTICAL.test(S.currentPitchLayout);
  const isHalf = S.currentPitchLayout.startsWith('half');
  const hasGoals = !S.currentPitchLayout.includes('-ng');
  const hasGridBoth = S.currentPitchLayout.includes('-grid') && !S.currentPitchLayout.includes('-gridh') && !S.currentPitchLayout.includes('-gridv');
  const hasGridH = hasGridBoth || S.currentPitchLayout.includes('-gridh');
  const hasGridV = hasGridBoth || S.currentPitchLayout.includes('-gridv');
  const pbHW = 130;  // penalty box half-width (~59% of pitch width, realistic proportions)
  const gaHW = 60;   // goal area half-width

  // Image mode uses natural dimensions in viewBox — 1x is already full-res.
  // Pitch mode uses smaller viewBox so 3x gives crisp exports.
  const SCALE = (S.appMode === 'image') ? 1 : 3;
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE; canvas.height = H * SCALE;
  canvas.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);

  // Image mode: draw uploaded image as background, then render overlays
  if (S.appMode === 'image' && S.imageData) {
    const includeMP = document.getElementById('export-minipitch-cb')?.checked;
    const mpSvgEl = document.getElementById('mini-pitch-wrap')?.querySelector('svg');

    if (includeMP && mpSvgEl) {
      // ── Export with mini-pitch side-by-side ──
      // The mini-pitch SVG dimensions are in screen pixels (e.g. 240×340).
      // The main image uses viewBox (natural) dimensions which are much larger
      // (e.g. 1920×1080).  Scale the mini-pitch up so it keeps the same
      // visual proportion to the main image as it has on screen.
      const mpRawW = parseFloat(mpSvgEl.getAttribute('width'));
      const mpRawH = parseFloat(mpSvgEl.getAttribute('height'));
      // Use actual rendered width (accounts for CSS flex-shrink) not the attribute
      const displayW = svgExport.getBoundingClientRect().width || parseFloat(svgExport.getAttribute('width'));
      const mpScale = displayW > 0 ? (W / displayW) : 1;
      const mpW = Math.round(mpRawW * mpScale);
      const mpH = Math.round(mpRawH * mpScale);
      const gap = Math.round(12 * mpScale);
      const totalW = W + gap + mpW;
      const totalH = Math.max(H, mpH);

      // Resize canvas to fit both
      canvas.width = totalW * SCALE;
      canvas.height = totalH * SCALE;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(SCALE, SCALE);

      // Dark background for the gap and any height mismatch
      ctx.fillStyle = '#1a1f2e';
      ctx.fillRect(0, 0, totalW, totalH);

      const bgImg = new Image();
      bgImg.onload = () => {
        // Draw main image centered vertically
        const mainY = (totalH - H) / 2;
        ctx.drawImage(bgImg, 0, mainY, W, H);
        ctx.save(); ctx.translate(0, mainY); drawFocusVeil(ctx, W, H); ctx.restore();
        _exportBgImg = bgImg;      // renderZoom magnifies this same bitmap

        // Render main canvas element overlays (players, arrows, etc.)
        // We shift ctx so renderOverlays draws at the correct Y offset
        ctx.save();
        ctx.translate(0, mainY);
        // Use renderOverlays with onDone callback — it renders all #objects-layer
        // and #players-layer elements, then calls our callback before finalizing.
        // Pass totalW/totalH so finalizeExport creates the right-sized JPG canvas.
        renderOverlays(ctx, totalW, totalH, SCALE, canvas, prevSelected, (finalize) => {
          ctx.restore();

          // Serialize mini-pitch SVG (pitch lines + elements) as an image
          const mpClone = mpSvgEl.cloneNode(true);
          // Remove selection outlines from clone
          mpClone.querySelectorAll('.selection-outline, .sel-handle, .resize-handle').forEach(el => el.remove());
          // Ensure xmlns is set for standalone SVG serialization
          mpClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          mpClone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
          const svgData = new XMLSerializer().serializeToString(mpClone);
          const mpImg = new Image();
          mpImg.onload = () => {
            const mpY = (totalH - mpH) / 2;
            ctx.drawImage(mpImg, W + gap, mpY, mpW, mpH);
            finalize();
          };
          mpImg.onerror = () => {
            // Fallback: finalize without mini-pitch image if serialization fails
            finalize();
          };
          mpImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);
        });
      };
      bgImg.src = S.imageData;
    } else {
      // ── Export image only (no mini-pitch) ──
      const bgImg = new Image();
      bgImg.onload = () => {
        ctx.drawImage(bgImg, 0, 0, W, H);
        drawFocusVeil(ctx, W, H);
        _exportBgImg = bgImg;      // renderZoom magnifies this same bitmap
        renderOverlays(ctx, W, H, SCALE, canvas, prevSelected);
      };
      bgImg.src = S.imageData;
    }
    return;
  }

  // ── Crop and frame ──────────────────────────────────────────────────────
  // W and H above come from the viewBox, which is the WINDOW onto the pitch:
  // a crop narrows it, a 16:9 / 9:16 frame widens it. The markings below are
  // drawn in the pitch's own coordinates and need its natural size. This used
  // to feed the window size straight into that geometry, so the pitch was
  // stretched to fill the frame and a tall frame drew a horizontal pitch down
  // a portrait canvas.
  //
  // The canvas keeps the window's size. Moving the origin to the window's
  // top-left puts every later natural-coordinate draw in the right place —
  // the markings here and the players and arrows in renderOverlays alike.
  const _vb = svgExport.viewBox.baseVal;
  const VX = _vb.x, VY = _vb.y, VW = _vb.width, VH = _vb.height;
  const _nat = naturalPitchSize(S.currentPitchLayout);
  const PW = _nat.w, PH = _nat.h;
  _frameOffset = (VX || VY) ? { x: VX, y: VY } : null;
  ctx.translate(-VX, -VY);

  // Pitch stripes — 9 per half within the boundary lines (18 on a full pitch).
  // Width based on full-pitch interior (640px) so it's consistent across layouts.
  const fullFieldLen = isV ? (680 - 40) : (700 - 60);  // = 640
  const stripeW = Math.round(fullFieldLen / 18);         // ~36px
  // Painted across the window rather than the pitch: a 16:9 or 9:16 frame
  // opens up grass beyond the drawing, and a crop can start part-way in. The
  // loop is anchored to multiples of the stripe pair from origin 0, so the
  // phase matches the SVG pattern on the board exactly.
  const _pair = stripeW * 2;
  const _x0 = Math.floor(VX / _pair) * _pair, _x1 = VX + VW;
  const _y0 = Math.floor(VY / _pair) * _pair, _y1 = VY + VH;
  if (isV) {
    for (let y = _y0; y < _y1; y += _pair) {
      ctx.fillStyle = S1; ctx.fillRect(VX, y, VW, stripeW);
      ctx.fillStyle = S2; ctx.fillRect(VX, y + stripeW, VW, stripeW);
    }
  } else {
    for (let x = _x0; x < _x1; x += _pair) {
      ctx.fillStyle = S1; ctx.fillRect(x, VY, stripeW, VH);
      ctx.fillStyle = S2; ctx.fillRect(x + stripeW, VY, stripeW, VH);
    }
  }

  function pl(fn) { ctx.save(); ctx.strokeStyle = PL; ctx.lineWidth = 1.5; fn(); ctx.restore(); }

  if (isHalf && !isV) {
    // ── Horizontal half pitch (goal on right) ──
    const pad=20, py=20, pw=PW-pad*2, ph=PH-py*2, cy=PH/2;
    const right = pad + pw;
    pl(() => { ctx.strokeRect(pad,py,pw,ph); });
    pl(() => { ctx.strokeRect(right-105,cy-pbHW,105,pbHW*2); });
    pl(() => { ctx.strokeRect(right-40,cy-gaHW,40,gaHW*2); });
    ctx.beginPath(); ctx.arc(right-67,cy,2.5,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    const arcA = Math.acos(38/55);
    pl(() => { ctx.beginPath(); ctx.arc(right-67,cy,55,-arcA,arcA); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.moveTo(pad,py); ctx.lineTo(pad,py+ph); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad,cy,55,-Math.PI/2,Math.PI/2); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(right,py,8,Math.PI/2,Math.PI); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(right,py+ph,8,Math.PI,Math.PI*1.5); ctx.stroke(); });
    if (hasGoals) {
      ctx.save(); ctx.fillStyle='rgba(0,0,0,0)'; ctx.strokeStyle=PL; ctx.lineWidth=1.5;
      ctx.strokeRect(right,cy-35,14,70); ctx.restore();
    }
  } else if (isHalf && isV) {
    // ── Vertical half pitch (goal at bottom) ──
    const pad=20, py=20, pw=PW-pad*2, ph=PH-py*2, cx=PW/2;
    const bot = py + ph;
    pl(() => { ctx.strokeRect(pad,py,pw,ph); });
    pl(() => { ctx.strokeRect(cx-pbHW,bot-105,pbHW*2,105); });
    pl(() => { ctx.strokeRect(cx-gaHW,bot-40,gaHW*2,40); });
    ctx.beginPath(); ctx.arc(cx,bot-67,2.5,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    const arcA = Math.acos(38/55);
    pl(() => { ctx.beginPath(); ctx.arc(cx,bot-67,55,Math.PI*1.5-arcA,Math.PI*1.5+arcA); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.moveTo(pad,py); ctx.lineTo(pad+pw,py); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(cx,py,55,0,Math.PI); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad,bot,8,Math.PI*1.5,Math.PI*2); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad+pw,bot,8,Math.PI,Math.PI*1.5); ctx.stroke(); });
    if (hasGoals) {
      ctx.save(); ctx.fillStyle='rgba(0,0,0,0)'; ctx.strokeStyle=PL; ctx.lineWidth=1.5;
      ctx.strokeRect(cx-35,bot,70,14); ctx.restore();
    }
  } else if (!isV) {
    // ── Full horizontal pitch ──
    const pad=30, py=20, pw=PW-pad*2, ph=PH-py*2, cx=PW/2, cy=PH/2;
    pl(() => { ctx.strokeRect(pad,py,pw,ph); });
    pl(() => { ctx.beginPath(); ctx.moveTo(cx,py); ctx.lineTo(cx,py+ph); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(cx,cy,55,0,Math.PI*2); ctx.stroke(); });
    ctx.beginPath(); ctx.arc(cx,cy,3,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    pl(() => { ctx.strokeRect(pad,cy-pbHW,105,pbHW*2); });
    pl(() => { ctx.strokeRect(pad,cy-gaHW,40,gaHW*2); });
    ctx.beginPath(); ctx.arc(pad+67,cy,2.5,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    const arcA = Math.acos(38/55);
    pl(() => { ctx.beginPath(); ctx.arc(pad+67,cy,55,-arcA,arcA); ctx.stroke(); });
    pl(() => { ctx.strokeRect(pad+pw-105,cy-pbHW,105,pbHW*2); });
    pl(() => { ctx.strokeRect(pad+pw-40,cy-gaHW,40,gaHW*2); });
    ctx.beginPath(); ctx.arc(pad+pw-67,cy,2.5,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    pl(() => { ctx.beginPath(); ctx.arc(pad+pw-67,cy,55,Math.PI-arcA,Math.PI+arcA); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad,py,8,Math.PI/2,0,true); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad+pw,py,8,Math.PI/2,Math.PI); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad,py+ph,8,0,Math.PI*1.5,true); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(pad+pw,py+ph,8,Math.PI,Math.PI*1.5); ctx.stroke(); });
    if (hasGoals) {
      ctx.save(); ctx.fillStyle='rgba(0,0,0,0)'; ctx.strokeStyle=PL; ctx.lineWidth=1.5;
      ctx.strokeRect(pad-14,cy-35,14,70); ctx.strokeRect(pad+pw,cy-35,14,70);
      ctx.restore();
    }
  } else {
    // ── Full vertical pitch ──
    const pad=20, px=20, pw=PW-pad*2, ph=PH-px*2, cx=PW/2, cy=PH/2;
    pl(() => { ctx.strokeRect(pad,px,pw,ph); });
    pl(() => { ctx.beginPath(); ctx.moveTo(pad,cy); ctx.lineTo(pad+pw,cy); ctx.stroke(); });
    pl(() => { ctx.beginPath(); ctx.arc(cx,cy,55,0,Math.PI*2); ctx.stroke(); });
    ctx.beginPath(); ctx.arc(cx,cy,3,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    pl(() => { ctx.strokeRect(cx-pbHW,px,pbHW*2,105); });
    pl(() => { ctx.strokeRect(cx-gaHW,px,gaHW*2,40); });
    ctx.beginPath(); ctx.arc(cx,px+67,2.5,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    const vArcA = Math.acos(38/55);
    pl(() => { ctx.beginPath(); ctx.arc(cx,px+67,55,Math.PI/2-vArcA,Math.PI/2+vArcA); ctx.stroke(); });
    pl(() => { ctx.strokeRect(cx-pbHW,px+ph-105,pbHW*2,105); });
    pl(() => { ctx.strokeRect(cx-gaHW,px+ph-40,gaHW*2,40); });
    ctx.beginPath(); ctx.arc(cx,px+ph-67,2.5,0,Math.PI*2); ctx.fillStyle=PL; ctx.fill();
    pl(() => { ctx.beginPath(); ctx.arc(cx,px+ph-67,55,Math.PI*1.5-vArcA,Math.PI*1.5+vArcA); ctx.stroke(); });
    if (hasGoals) {
      ctx.save(); ctx.fillStyle='rgba(0,0,0,0)'; ctx.strokeStyle=PL; ctx.lineWidth=1.5;
      ctx.fillRect(cx-35,px-14,70,14); ctx.strokeRect(cx-35,px-14,70,14);
      ctx.fillRect(cx-35,px+ph,70,14); ctx.strokeRect(cx-35,px+ph,70,14);
      ctx.restore();
    }
  }

  // ── Grid lines (horizontal and/or vertical) for export ──
  if (hasGridH || hasGridV) {
    const gridColor = PL.replace(/[\d.]+\)$/, m => `${parseFloat(m)*0.55})`);
    ctx.save();
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);

    function gl(x1,y1,x2,y2) { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); }

    // Grid labels are pitch-relative: on horizontal pitches we swap screen directions
    const gH = isV ? hasGridH : hasGridV;  // horizontal screen lines
    const gV = isV ? hasGridV : hasGridH;  // vertical screen lines

    if (isHalf && !isV) {
      const pad=20, py=20, pw=PW-pad*2, ph=PH-py*2, cy=PH/2;
      if (gH) [cy-pbHW, cy-gaHW, cy+gaHW, cy+pbHW].forEach(y => gl(pad, y, pad+pw, y));
      if (gV) for (let i=1; i<=2; i++) gl(pad+pw*i/3, py, pad+pw*i/3, py+ph);
    } else if (isHalf && isV) {
      const pad=20, py=20, pw=PW-pad*2, ph=PH-py*2, cx=PW/2;
      if (gH) for (let i=1; i<=2; i++) gl(pad, py+ph*i/3, pad+pw, py+ph*i/3);
      if (gV) [cx-pbHW, cx-gaHW, cx+gaHW, cx+pbHW].forEach(x => gl(x, py, x, py+ph));
    } else if (isV) {
      const pad=20, px=20, pw=PW-pad*2, ph=PH-px*2, cx=PW/2;
      if (gH) for (let i=1; i<=2; i++) gl(pad, px+ph*i/3, pad+pw, px+ph*i/3);
      if (gV) [cx-pbHW, cx-gaHW, cx+gaHW, cx+pbHW].forEach(x => gl(x, px, x, px+ph));
    } else {
      const pad=30, py=20, pw=PW-pad*2, ph=PH-py*2, cy=PH/2;
      if (gH) [cy-pbHW, cy-gaHW, cy+gaHW, cy+pbHW].forEach(y => gl(pad, y, pad+pw, y));
      if (gV) for (let i=1; i<=2; i++) gl(pad+pw*i/3, py, pad+pw*i/3, py+ph);
    }

    ctx.setLineDash([]);
    ctx.restore();
  }

  renderOverlays(ctx, W, H, SCALE, canvas, prevSelected);
}

// Set by the pitch branch of doExport when a crop or frame moves the origin;
// read by the watermark, which has to draw in window coordinates.
let _frameOffset = null;
let _exportBgImg = null;   // decoded photo, set by the image-mode export paths

function renderOverlays(ctx, W, H, SCALE, canvas, prevSelected, onDone) {

  // Logo/image bitmaps are decoded async up-front (see the preload gate at the
  // bottom) and stashed here so renderImage can draw them synchronously in
  // correct z-order.
  const _imgCache = new Map();

  // ── Per-element render functions ──────────────────────────────────────────

  function renderShadow(g, type) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const hw = parseFloat(g.dataset.hw || '30') * sc;
    const hh = parseFloat(g.dataset.hh || '20') * sc;
    const shape = g.querySelector('rect,ellipse');
    const sFill = shape?.getAttribute('fill') || 'rgba(79,156,249,0.18)';
    const sStroke = g.dataset.savedStroke || shape?.getAttribute('stroke') || 'rgba(255,255,255,0.5)';
    const sDash = shape?.getAttribute('stroke-dasharray') || '';

    const skewX = parseFloat(g.dataset.zoneSkewX || '0') * Math.PI / 180;
    const skewY = parseFloat(g.dataset.zoneSkewY || '0') * Math.PI / 180;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(rot);
    if (skewX || skewY) ctx.transform(1, Math.tan(skewY), Math.tan(skewX), 1, 0, 0);
    if (type === 'shadow-circle') {
      ctx.beginPath(); ctx.ellipse(0,0,hw,hh,0,0,Math.PI*2);
    } else {
      const bx=-hw, by=-hh, bw=hw*2, bh=hh*2, br=4;
      ctx.beginPath();
      ctx.moveTo(bx+br,by); ctx.lineTo(bx+bw-br,by); ctx.arcTo(bx+bw,by,bx+bw,by+br,br);
      ctx.lineTo(bx+bw,by+bh-br); ctx.arcTo(bx+bw,by+bh,bx+bw-br,by+bh,br);
      ctx.lineTo(bx+br,by+bh); ctx.arcTo(bx,by+bh,bx,by+bh-br,br);
      ctx.lineTo(bx,by+br); ctx.arcTo(bx,by,bx+br,by,br); ctx.closePath();
    }
    ctx.fillStyle=sFill; ctx.fill();
    ctx.strokeStyle=sStroke; ctx.lineWidth=1.5;
    if (sDash) { ctx.setLineDash(sDash.split(',').map(Number)); } else { ctx.setLineDash([]); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  function renderSpotlight(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const rx = parseFloat(g.dataset.rx || '28') * sc;
    // Include the Height multiplier so exports match the on-screen highlight.
    const ry = parseFloat(g.dataset.ry || '5') * sc * parseFloat(g.dataset.spotScaleY || '1');
    const beamW = rx * 2;
    const sourceW = 6;

    ctx.save();
    ctx.filter = 'blur(6px)';
    ctx.beginPath();
    ctx.moveTo(cx - sourceW, 0);
    ctx.lineTo(cx - beamW / 2, cy);
    ctx.lineTo(cx + beamW / 2, cy);
    ctx.lineTo(cx + sourceW, 0);
    ctx.closePath();
    const beamGrad = ctx.createLinearGradient(cx, 0, cx, cy);
    beamGrad.addColorStop(0, 'rgba(255,255,255,1)');
    beamGrad.addColorStop(0.2, 'rgba(255,255,255,0.7)');
    beamGrad.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    beamGrad.addColorStop(0.8, 'rgba(255,255,255,0.08)');
    beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beamGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.filter = 'blur(5px)';
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.5, ry * 3, 0, 0, Math.PI * 2);
    const glowGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx * 1.5);
    glowGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
    glowGrad.addColorStop(0.4, 'rgba(255,255,255,0.4)');
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    const rgbMatch = (g.dataset.spotColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    const [cr, cg, cb] = rgbMatch ? [rgbMatch[1], rgbMatch[2], rgbMatch[3]] : [255, 255, 255];
    const ringGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    ringGrad.addColorStop(0, `rgba(${cr},${cg},${cb},0.4)`);
    ringGrad.addColorStop(1, `rgba(${cr},${cg},${cb},0.15)`);
    ctx.fillStyle = ringGrad;
    ctx.fill();
    // Perspective rim — marker circle style, thickness scaled to ring size.
    // Geometry MUST MATCH rimGeom/spotlightRimPath in elements.js.
    const f = rx / 17;
    let rT = 0.3 * f, rB = 3.0 * f;
    const rMaxHalf = ry * 0.75;
    if ((rT + rB) / 2 > rMaxHalf) { const k = rMaxHalf / ((rT + rB) / 2); rT *= k; rB *= k; }
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(cx, cy - (rB - rT) / 2, rx - 1.2 * f, ry - (rT + rB) / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${cr},${cg},${cb},0.85)`;
    ctx.fill('evenodd');
    ctx.restore();

    const spotName = g.dataset.spotName;
    if (spotName) {
      const snSize = parseFloat(g.dataset.spotNameSize || '11');
      const snColor = g.dataset.spotNameColor || 'rgba(255,255,255,0.9)';
      ctx.font = `600 ${snSize}px Arial,sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const snY = cy + ry + 10;
      const tw = ctx.measureText(spotName).width;
      const snBg = g.dataset.spotNameBg || 'rgba(0,0,0,0.5)';
      if (snBg !== 'none') {
        ctx.fillStyle = snBg;
        const bx = cx - tw/2 - 5, by = snY - 2, bw = tw + 10, bh = snSize + 6, br = 4;
        ctx.beginPath(); ctx.moveTo(bx+br,by); ctx.lineTo(bx+bw-br,by); ctx.arcTo(bx+bw,by,bx+bw,by+br,br);
        ctx.lineTo(bx+bw,by+bh-br); ctx.arcTo(bx+bw,by+bh,bx+bw-br,by+bh,br);
        ctx.lineTo(bx+br,by+bh); ctx.arcTo(bx,by+bh,bx,by+bh-br,br);
        ctx.lineTo(bx,by+br); ctx.arcTo(bx,by,bx+br,by,br); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = snColor;
      ctx.fillText(spotName, cx, snY);
    }
  }

  function renderArrow(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const dx1=parseFloat(g.dataset.dx1), dy1=parseFloat(g.dataset.dy1);
    const dx2=parseFloat(g.dataset.dx2), dy2=parseFloat(g.dataset.dy2);
    const tfm = (dx,dy) => ({
      x: cx+(dx*sc)*Math.cos(rot)-(dy*sc)*Math.sin(rot),
      y: cy+(dx*sc)*Math.sin(rot)+(dy*sc)*Math.cos(rot)
    });
    const p1=tfm(dx1,dy1), p2=tfm(dx2,dy2);
    const k = parseFloat(g.dataset.curve || '0');
    const ddx=p2.x-p1.x, ddy=p2.y-p1.y, len=Math.sqrt(ddx*ddx+ddy*ddy);
    if (len < 2) return;
    const aType = g.dataset.arrowType || 'run';
    const line = g.querySelector('.arrow-line');
    const col = line?.getAttribute('stroke') || S.ARROW_STYLES[aType]?.color || '#f9a84f';
    const lineDash = line?.getAttribute('stroke-dasharray') || '';
    const lineW = arrowWidthOf(g);
    const headScale = parseFloat(g.dataset.arrowHeadScale || '1') || 1;
    const hasMarker = aType !== 'line' && line?.getAttribute('marker-end') !== '';

    const midX = (p1.x+p2.x)/2, midY = (p1.y+p2.y)/2;
    let perpX = -(p2.y-p1.y), perpY = p2.x-p1.x;
    const pLen = Math.sqrt(perpX*perpX+perpY*perpY);
    if (pLen > 1) { perpX /= pLen; perpY /= pLen; }
    const cpX = midX + k*perpX, cpY = midY + k*perpY;

    const tanX = p2.x - cpX, tanY = p2.y - cpY;
    const tanLen = Math.sqrt(tanX*tanX+tanY*tanY);
    const ux = tanLen > 0 ? tanX/tanLen : ddx/len;
    const uy = tanLen > 0 ? tanY/tanLen : ddy/len;
    const aSize = 11 * headScale;

    // The export twin of .arrow-cased. Canvas shadows apply to each stroke and
    // fill as it is drawn, so one setting covers the line AND the arrowhead,
    // the same way the CSS filter covers the whole rendered shape.
    //
    // INSIDE the save/restore, deliberately. Canvas shadow state is global and
    // sticky: set above this line it survives the restore at the end of this
    // function and every later element — players, zones, labels — comes out
    // wearing an arrow's casing.
    //
    // Without any of this an exported photo loses the casing and the arrows
    // sink back into the grass, which is the one place it matters most: the
    // export is the thing the coach actually sends.
    ctx.save();
    if (g.dataset.arrowCased === '1' || g.classList.contains('arrow-cased')) {
      ctx.shadowColor = 'rgba(0,0,0,0.92)';
      ctx.shadowBlur = 3.2 * SCALE;
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    }
    ctx.strokeStyle=col; ctx.lineWidth=lineW; ctx.lineCap='round';
    if (lineDash) { ctx.setLineDash(lineDash.split(',').map(Number)); }
    ctx.beginPath(); ctx.moveTo(p1.x,p1.y);
    if (Math.abs(k) < 1) {
      if (hasMarker) { ctx.lineTo(p2.x-ux*aSize*0.8,p2.y-uy*aSize*0.8); }
      else { ctx.lineTo(p2.x,p2.y); }
    } else {
      if (hasMarker) {
        ctx.quadraticCurveTo(cpX,cpY, p2.x-ux*aSize*0.8,p2.y-uy*aSize*0.8);
      } else {
        ctx.quadraticCurveTo(cpX,cpY, p2.x,p2.y);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (hasMarker) {
      ctx.translate(p2.x,p2.y); ctx.rotate(Math.atan2(tanY,tanX));
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(-aSize,-aSize*0.45); ctx.lineTo(-aSize,aSize*0.45);
      ctx.closePath(); ctx.fillStyle=col; ctx.fill();
    }
    ctx.restore();
  }

  function renderVision(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const vLen = parseFloat(g.dataset.visionLength || '80');
    const spread = parseFloat(g.dataset.visionSpread || '35');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const sc = parseFloat(g.dataset.scale || '1');
    const color = g.dataset.visionColor || 'rgba(147,197,253,0.55)';
    const style = g.dataset.visionStyle || 'pointed';

    const cosR = Math.cos(rot), sinR = Math.sin(rot);
    const sLen = vLen * sc, sSpread = spread * sc;

    // Apex
    const ax = cx, ay = cy;
    // Top-right vertex
    const tx = cx + (sLen * cosR - (-sSpread) * sinR);
    const ty = cy + (sLen * sinR + (-sSpread) * cosR);
    // Bottom-right vertex
    const bx = cx + (sLen * cosR - sSpread * sinR);
    const by = cy + (sLen * sinR + sSpread * cosR);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(tx, ty);
    if (style === 'rounded') {
      // Quadratic bezier for rounded base
      const cpLocalX = sLen * 1.25, cpLocalY = 0;
      const cpx = cx + (cpLocalX * cosR - cpLocalY * sinR);
      const cpy = cy + (cpLocalX * sinR + cpLocalY * cosR);
      ctx.quadraticCurveTo(cpx, cpy, bx, by);
    } else {
      ctx.lineTo(bx, by);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Border — derive from fill color at lower opacity
    const tri = g.querySelector('.vision-shape');
    const strokeColor = tri?.getAttribute('stroke') || color.replace(/[\d.]+\)$/, '0.4)');
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function renderFreeform(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const deltas = JSON.parse(g.dataset.freeformPts || '[]');
    if (deltas.length < 3) return;

    const cosR = Math.cos(rot), sinR = Math.sin(rot);
    const pts = deltas.map(d => ({
      x: cx + (d.dx * sc * cosR - d.dy * sc * sinR),
      y: cy + (d.dx * sc * sinR + d.dy * sc * cosR)
    }));

    const shape = g.querySelector('.freeform-shape');
    const sFill = shape?.getAttribute('fill') || 'rgba(79,156,249,0.18)';
    const sStroke = g.dataset.savedStroke || shape?.getAttribute('stroke') || 'rgba(255,255,255,0.5)';
    const sDash = shape?.getAttribute('stroke-dasharray') || '';

    // Outline through the vertices — straight polygon by default, rounded when
    // the zone is set to curved. MUST MATCH freeformPathD in elements.js.
    const n = pts.length;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (g.dataset.freeformCurve !== 'curved') {
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    } else {
      const tension = 0.35;
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        const cp1x = p1.x + (p2.x - p0.x) * tension;
        const cp1y = p1.y + (p2.y - p0.y) * tension;
        const cp2x = p2.x - (p3.x - p1.x) * tension;
        const cp2y = p2.y - (p3.y - p1.y) * tension;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
      }
    }
    ctx.closePath();
    ctx.fillStyle = sFill; ctx.fill();
    ctx.strokeStyle = sStroke; ctx.lineWidth = 1.5;
    if (sDash) { ctx.setLineDash(sDash.split(',').map(Number)); } else { ctx.setLineDash([]); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  function renderMotion(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const dx1 = parseFloat(g.dataset.dx1), dy1 = parseFloat(g.dataset.dy1);
    const dx2 = parseFloat(g.dataset.dx2), dy2 = parseFloat(g.dataset.dy2);
    const color = g.dataset.motionColor || 'rgba(255,255,255,0.5)';
    const cosR = Math.cos(rot), sinR = Math.sin(rot);

    const p1x = cx + (dx1*sc)*cosR - (dy1*sc)*sinR;
    const p1y = cy + (dx1*sc)*sinR + (dy1*sc)*cosR;
    const p2x = cx + (dx2*sc)*cosR - (dy2*sc)*sinR;
    const p2y = cy + (dx2*sc)*sinR + (dy2*sc)*cosR;

    // Trail line
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Chevron at midpoint
    const mx = (p1x + p2x) / 2, my = (p1y + p2y) / 2;
    const angle = Math.atan2(p2y - p1y, p2x - p1x);
    const sz = 5;
    const tipX = mx + sz * Math.cos(angle);
    const tipY = my + sz * Math.sin(angle);
    const lx = mx - sz * Math.cos(angle - 0.5);
    const ly = my - sz * Math.sin(angle - 0.5);
    const rx = mx - sz * Math.cos(angle + 0.5);
    const ry = my - sz * Math.sin(angle + 0.5);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(lx, ly); ctx.lineTo(rx, ry); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;

    // Ghost circle at destination
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(p2x, p2y, 10, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.arc(p2x, p2y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // ── Link (player-to-player connecting line) ─────────────────────────────────
  function renderLink(g) {
    const line = g.querySelector('.link-line');
    if (!line) return;
    const x1 = parseFloat(line.getAttribute('x1'));
    const y1 = parseFloat(line.getAttribute('y1'));
    const x2 = parseFloat(line.getAttribute('x2'));
    const y2 = parseFloat(line.getAttribute('y2'));
    const color = g.dataset.linkColor || 'rgba(255,255,255,0.4)';
    const style = g.dataset.linkStyle || 'dashed';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;   // keep in step with .link-line in elements.js
    ctx.lineCap = 'butt';
    if (style === 'dashed') ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // ── Marker (ground radar ellipse with optional label) ──────────────────────
  function renderMarker(g) {
    const t = g.getAttribute('transform') || '';
    const m = t.match(/translate\(\s*([\d.e+-]+)[\s,]+([\d.e+-]+)\s*\)/);
    const cx = m ? parseFloat(m[1]) : parseFloat(g.dataset.cx);
    const cy = m ? parseFloat(m[2]) : parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const borderColor = g.dataset.borderColor || 'rgba(255,255,255,0.85)';
    const bgColor = g.dataset.bgColor || 'rgba(255,255,255,0.10)';
    const opacity = parseFloat(g.dataset.markerOpacity || '1');
    const sy = parseFloat(g.dataset.markerScaleY || '1');

    ctx.save();
    ctx.globalAlpha = opacity;

    // Highlight beam (if visible)
    const hl = g.querySelector('.marker-highlight');
    if (hl && hl.style.display !== 'none') {
      const beamW = 17 * sc * 2;
      const sourceW = 6;
      ctx.save();
      ctx.filter = 'blur(6px)';
      ctx.beginPath();
      ctx.moveTo(cx - sourceW, 0);
      ctx.lineTo(cx - beamW / 2, cy);
      ctx.lineTo(cx + beamW / 2, cy);
      ctx.lineTo(cx + sourceW, 0);
      ctx.closePath();
      const beamGrad = ctx.createLinearGradient(cx, 0, cx, cy);
      beamGrad.addColorStop(0, 'rgba(255,255,255,1)');
      beamGrad.addColorStop(0.2, 'rgba(255,255,255,0.7)');
      beamGrad.addColorStop(0.5, 'rgba(255,255,255,0.3)');
      beamGrad.addColorStop(0.8, 'rgba(255,255,255,0.08)');
      beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beamGrad;
      ctx.fill();
      ctx.restore();
    }

    // Ground glow
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1.2 * sy, 24 * sc, 7.8 * sc * sy, 0, 0, Math.PI * 2);
    const glowGrad = ctx.createRadialGradient(cx, cy + 1.2 * sy, 0, cx, cy + 1.2 * sy, 24 * sc);
    glowGrad.addColorStop(0, 'rgba(255,255,255,0.18)');
    glowGrad.addColorStop(0.7, 'rgba(255,255,255,0.05)');
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.fill();
    ctx.restore();

    // Main ellipse fill
    ctx.beginPath();
    ctx.ellipse(cx, cy, 17 * sc, 5.4 * sc * sy, 0, 0, Math.PI * 2);
    ctx.fillStyle = bgColor;
    ctx.fill();

    // Perspective rim: evenodd fill between outer and offset inner ellipse —
    // thick at the bottom, thin at the top. Geometry MUST MATCH markerRimGeom
    // in elements.js (1:10 ratio, shrunk when the ellipse is too flat).
    {
      const ryL = 5.4 * sy;
      let T = 0.3, B = 3.0;
      const maxHalf = ryL * 0.75;
      if ((T + B) / 2 > maxHalf) { const k = maxHalf / ((T + B) / 2); T *= k; B *= k; }
      const off = (B - T) / 2, iry = ryL - (T + B) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 17 * sc, ryL * sc, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, cy - off * sc, 15.8 * sc, iry * sc, 0, 0, Math.PI * 2);
      ctx.fillStyle = borderColor;
      ctx.fill('evenodd');
    }

    // Inner shine
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1.2 * sc * sy, 10 * sc, 2.4 * sc * sy, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();

    // Name label — Highlight style: plain white 11px, no halo, constant size
    // regardless of circle scale (matches applyTransform's counter-scaling)
    const label = g.querySelector('.marker-label');
    const name = label ? label.textContent : (g.dataset.markerName || '');
    if (name) {
      ctx.font = '400 11px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(name, cx, cy + 5.4 * sc * sy + 4);
    }

    ctx.restore();
  }

  // ── Pair (dashed ellipse between two players) ──────────────────────────────
  function renderPair(g) {
    const ellipse = g.querySelector('.pair-ellipse');
    if (!ellipse) return;
    const ecx = parseFloat(ellipse.getAttribute('cx'));
    const ecy = parseFloat(ellipse.getAttribute('cy'));
    const rx = parseFloat(ellipse.getAttribute('rx'));
    const ry = parseFloat(ellipse.getAttribute('ry'));
    const color = g.dataset.pairColor || 'rgba(234,179,8,0.4)';
    const angle = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;

    ctx.save();
    ctx.translate(ecx, ecy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // ── Net-Zone (filled polygon connecting 3+ players) ────────────────────────
  function renderNetZone(g) {
    const fill = g.querySelector('.nz-fill');
    if (!fill) return;
    const points = fill.getAttribute('points');
    if (!points) return;
    const color = g.dataset.zoneColor || 'rgba(79,156,249,0.15)';
    const border = g.dataset.zoneBorder || 'rgba(255,255,255,0.35)';
    const borderStyle = g.dataset.zoneBorderStyle || 'dashed';

    const pts = points.trim().split(/\s+/).map(p => {
      const [x, y] = p.split(',').map(Number);
      return { x, y };
    });
    if (pts.length < 3) return;

    ctx.save();
    ctx.save();   // inner scope: the hole-clip must not affect the vertex circles below
    // Punch holes at the anchor circles (mirrors the live nz-mask): clip to
    // everything EXCEPT the anchors' ellipses so neither fill nor border
    // renders inside the circles.
    const anchors = (g.dataset.players || '').split(',').filter(Boolean);
    if (anchors.length && g.dataset.freeZone !== 'true') {
      const clip = new Path2D();
      clip.rect(-5000, -5000, 20000, 20000);
      for (const pid of anchors) {
        const p = document.getElementById(pid);
        if (!p) continue;
        const acx = parseFloat(p.dataset.cx), acy = parseFloat(p.dataset.cy);
        const s = parseFloat(p.dataset.scale || '1');
        let hrx, hry;
        if (p.dataset.type === 'marker') {
          const msy = parseFloat(p.dataset.markerScaleY || '1');
          hrx = 17 * s + 1.5; hry = 5.4 * msy * s + 1.5;
        } else {
          hrx = hry = 18 * s;
        }
        clip.moveTo(acx + hrx, acy);   // fresh subpath — no connecting line from the rect
        clip.ellipse(acx, acy, hrx, hry, 0, 0, Math.PI * 2);
      }
      ctx.clip(clip, 'evenodd');
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    if (borderStyle === 'dashed') ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();   // lift the hole-clip

    // Vertex glow circles
    g.querySelectorAll('.nz-vertex').forEach(vc => {
      const pid = vc.dataset.pid;
      const player = document.getElementById(pid);
      if (!player) return;
      const px = parseFloat(player.dataset.cx);
      const py = parseFloat(player.dataset.cy);
      ctx.beginPath();
      ctx.arc(px, py, 20, 0, Math.PI * 2);
      ctx.fillStyle = vc.getAttribute('fill') || 'rgba(79,156,249,0.25)';
      ctx.fill();
      ctx.strokeStyle = vc.getAttribute('stroke') || 'rgba(79,156,249,0.6)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });

    ctx.restore();
  }

  // ── Tag (data label with dashed line and anchor dot) ───────────────────────
  function renderTag(g) {
    const cx = parseFloat(g.dataset.cx);
    const cy = parseFloat(g.dataset.cy);
    const lineColor = g.dataset.tagLineColor || 'rgba(255,255,255,0.7)';
    const lineDash = (g.dataset.tagLineDash || '6,4').split(',').map(Number);
    const labelColor = g.dataset.tagLabelColor || 'rgba(255,255,255,0.9)';
    const valueColor = g.dataset.tagValueColor || '#39FF14';
    const label = g.dataset.tagLabel || '';
    const value = g.dataset.tagValue || '';

    // Read line endpoints from the SVG line element
    const lineEl = g.querySelector('.tag-line');
    const dotEl = g.querySelector('.tag-dot');
    const labelEl = g.querySelector('.tag-label');
    const valueEl = g.querySelector('.tag-value');

    if (lineEl) {
      const x1 = parseFloat(lineEl.getAttribute('x1'));
      const y1 = parseFloat(lineEl.getAttribute('y1'));
      const x2 = parseFloat(lineEl.getAttribute('x2'));
      const y2 = parseFloat(lineEl.getAttribute('y2'));

      // Dashed line
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash(lineDash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Anchor dot
    if (dotEl) {
      const dcx = parseFloat(dotEl.getAttribute('cx'));
      const dcy = parseFloat(dotEl.getAttribute('cy'));
      ctx.save();
      ctx.beginPath();
      ctx.arc(dcx, dcy, 5, 0, Math.PI * 2);
      ctx.fillStyle = dotEl.getAttribute('fill') || 'rgba(255,255,255,0.9)';
      ctx.fill();
      ctx.restore();
    }

    // Label text
    if (labelEl) {
      const lx = parseFloat(labelEl.getAttribute('x'));
      const ly = parseFloat(labelEl.getAttribute('y'));
      const anchor = labelEl.getAttribute('text-anchor') || 'start';
      ctx.save();
      ctx.font = '600 12px Poppins, sans-serif';
      ctx.fillStyle = labelEl.getAttribute('fill') || labelColor;
      ctx.textAlign = anchor === 'end' ? 'right' : anchor === 'middle' ? 'center' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly);
      ctx.restore();
    }

    // Value text
    if (valueEl) {
      const vx = parseFloat(valueEl.getAttribute('x'));
      const vy = parseFloat(valueEl.getAttribute('y'));
      const anchor = valueEl.getAttribute('text-anchor') || 'start';
      ctx.save();
      ctx.font = '700 12px Poppins, sans-serif';
      ctx.fillStyle = valueEl.getAttribute('fill') || valueColor;
      ctx.textAlign = anchor === 'end' ? 'right' : anchor === 'middle' ? 'center' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, vx, vy);
      ctx.restore();
    }
  }

  function renderTextbox(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const hw = parseFloat(g.dataset.hw || '60');
    const hh = parseFloat(g.dataset.hh || '20');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const fontSize = parseFloat(g.dataset.textSize || '14');
    const textColor = g.dataset.textColor || 'rgba(255,255,255,0.9)';
    const textBg = g.dataset.textBg || 'rgba(0,0,0,0.5)';
    const content = g.dataset.textContent || '';
    if (!content) return;

    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);

    if (textBg && textBg !== 'none') {
      ctx.fillStyle = textBg;
      const br = 4;
      const bx = -hw, by = -hh, bw = hw*2, bh = hh*2;
      ctx.beginPath();
      ctx.moveTo(bx+br,by); ctx.lineTo(bx+bw-br,by); ctx.arcTo(bx+bw,by,bx+bw,by+br,br);
      ctx.lineTo(bx+bw,by+bh-br); ctx.arcTo(bx+bw,by+bh,bx+bw-br,by+bh,br);
      ctx.lineTo(bx+br,by+bh); ctx.arcTo(bx,by+bh,bx,by+bh-br,br);
      ctx.lineTo(bx,by+br); ctx.arcTo(bx,by,bx+br,by,br); ctx.closePath();
      ctx.fill();
    }

    const align = g.dataset.textAlign || 'center';
    ctx.font = `600 ${fontSize}px Manrope, sans-serif`;
    ctx.textAlign = align === 'left' ? 'left' : align === 'right' ? 'right' : 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = textColor;
    const pad = 8;
    const boxInnerW = hw * 2 - pad * 2;

    const paragraphs = content.split('\n');
    const lines = [];
    for (const para of paragraphs) {
      if (para.trim() === '') { lines.push(''); continue; }
      const words = para.split(/\s+/);
      let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (ctx.measureText(test).width > boxInnerW && cur) { lines.push(cur); cur = w; }
        else cur = test;
      }
      if (cur) lines.push(cur);
    }
    if (!lines.length) lines.push('');

    const textX = align === 'left' ? (-hw + pad)
                : align === 'right' ? (hw - pad)
                : 0;
    const lineH = fontSize * 1.35;
    const startY = -(lines.length - 1) * lineH / 2 + fontSize * 0.35;
    lines.forEach((line, i) => {
      ctx.fillText(line || '', textX, startY + i * lineH);
    });

    ctx.restore();
  }

  function renderHeadline(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const hw = parseFloat(g.dataset.hw || '130');
    const hh = parseFloat(g.dataset.hh || '40');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const titleSize = parseFloat(g.dataset.hlTitleSize || '16');
    const bodySize = parseFloat(g.dataset.hlBodySize || '12');
    const textColor = g.dataset.hlTextColor || 'rgba(255,255,255,0.9)';
    const bgColor = g.dataset.hlBg || 'none';
    const barColor = g.dataset.hlBarColor || '#4FC3F7';
    const title = g.dataset.hlTitle || '';
    const body = g.dataset.hlBody || '';

    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);

    if (bgColor && bgColor !== 'none') {
      ctx.fillStyle = bgColor;
      const br = 4, bx = -hw, by = -hh, bw = hw*2, bh = hh*2;
      ctx.beginPath();
      ctx.moveTo(bx+br,by); ctx.lineTo(bx+bw-br,by); ctx.arcTo(bx+bw,by,bx+bw,by+br,br);
      ctx.lineTo(bx+bw,by+bh-br); ctx.arcTo(bx+bw,by+bh,bx+bw-br,by+bh,br);
      ctx.lineTo(bx+br,by+bh); ctx.arcTo(bx,by+bh,bx,by+bh-br,br);
      ctx.lineTo(bx,by+br); ctx.arcTo(bx,by,bx+br,by,br); ctx.closePath();
      ctx.fill();
    }

    const barW = 4, padY = 10;
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -hh + padY, barW, hh*2 - padY*2, 2);
    ctx.fill();

    const padL = 14, padR = 10;
    const textAreaW = hw*2 - barW - padL - padR;
    const textStartX = -hw + barW + padL;

    ctx.font = `700 ${titleSize}px Poppins, sans-serif`;
    const titleLines = wrapCanvasText(ctx, title, textAreaW);
    const titleLineH = titleSize * 1.3;

    ctx.font = `400 ${bodySize}px Poppins, sans-serif`;
    const bodyLines = wrapCanvasText(ctx, body, textAreaW);
    const bodyLineH = bodySize * 1.4;

    const totalTitleH = titleLines.length * titleLineH;
    const gapBetween = 3;
    const totalBodyH = bodyLines.length * bodyLineH;
    const totalContentH = totalTitleH + gapBetween + totalBodyH;
    const startY = -totalContentH / 2;

    ctx.font = `700 ${titleSize}px Poppins, sans-serif`;
    ctx.fillStyle = textColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    titleLines.forEach((line, i) => {
      ctx.fillText(line, textStartX, startY + i * titleLineH + titleSize * 0.85);
    });

    ctx.font = `400 ${bodySize}px Poppins, sans-serif`;
    ctx.globalAlpha = 0.7;
    bodyLines.forEach((line, i) => {
      ctx.fillText(line, textStartX, startY + totalTitleH + gapBetween + i * bodyLineH + bodySize * 0.85);
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  // ── Kit pattern renderers ────────────────────────────────────────────────
  // Canvas 2D can't use SVG pattern URLs as fillStyle. When a player's circle
  // has `fill="url(#kit-xyz)"`, we draw the equivalent pattern by hand, clipped
  // to the player's 32px-diameter circle.
  function _drawVerticalStripesKit(ctx, r, c1, c2) {
    const stripeW = 6;
    for (let x = -r; x < r; x += stripeW) {
      const i = Math.floor((x + r) / stripeW);
      ctx.fillStyle = (i % 2 === 0) ? c1 : c2;
      ctx.fillRect(x, -r, stripeW, r * 2);
    }
  }
  const _kitRenderers = {
    'kit-arg': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#75aadb', '#ffffff'),
    'kit-atm': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#cb3524', '#ffffff'),
    'kit-juv': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#000000', '#ffffff'),
    'kit-rso': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#003da5', '#ffffff'),
    'kit-rac': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#75aadb', '#ffffff'),
    'kit-cen': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#003da5', '#ffd700'),
    'kit-nob': (ctx, r) => {
      const d = r * 2;
      ctx.fillStyle = '#cc0000'; ctx.fillRect(-r, -r, d * 0.5, d);
      ctx.fillStyle = '#000000'; ctx.fillRect(-r + d * 0.5, -r, d * 0.5, d);
    },
    'kit-gim': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#003da5', '#ffffff'),
    'kit-pen': (ctx, r) => _drawVerticalStripesKit(ctx, r, '#FFD200', '#000000'),
    'kit-ars': (ctx, r) => {
      const d = r * 2;
      ctx.fillStyle = '#EF0107'; ctx.fillRect(-r, -r, d, d);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-r, -r, d * 0.16, d);
      ctx.fillRect(-r + d * 0.84, -r, d * 0.16, d);
    },
    'kit-psg': (ctx, r) => {
      const d = r * 2;
      ctx.fillStyle = '#004170'; ctx.fillRect(-r, -r, d, d);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-r + d * 0.40, -r, d * 0.04, d);
      ctx.fillStyle = '#DA291C'; ctx.fillRect(-r + d * 0.44, -r, d * 0.12, d);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-r + d * 0.56, -r, d * 0.04, d);
    },
    'kit-riv': (ctx, r) => {
      const d = r * 2;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-r, -r, d, d);
      ctx.fillStyle = '#cd1e2b';
      ctx.beginPath();
      ctx.moveTo(-r + d * 0.58, -r);
      ctx.lineTo(-r + d * 0.95, -r);
      ctx.lineTo(-r + d * 0.42,  r);
      ctx.lineTo(-r + d * 0.05,  r);
      ctx.closePath(); ctx.fill();
    },
    'kit-boc': (ctx, r) => {
      const d = r * 2;
      ctx.fillStyle = '#003da5'; ctx.fillRect(-r, -r, d, d);
      ctx.fillStyle = '#fde100'; ctx.fillRect(-r, -r + d * 0.33, d, d * 0.34);
    },
  };
  function _extractPatternId(fillValue) {
    const m = /^url\(#([^)]+)\)$/.exec(fillValue || '');
    return m ? m[1] : null;
  }

  function renderPlayer(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    if (isNaN(cx) || isNaN(cy)) return;
    ctx.save(); ctx.translate(cx,cy); ctx.scale(sc,sc);

    const hasArms = g.dataset.arms === '1';
    const circleEl = g.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
    const color = circleEl ? circleEl.getAttribute('fill') : '#e8f0ff';
    const patternId = _extractPatternId(color);
    const isPattern = !!patternId;
    // For patterns, fall back to "dark" treatment (white number with shadow)
    const dark = isPattern ? true : S.isDarkColor(color);
    const borderColor = g.dataset.borderColor;

    if (hasArms) {
      const r = 16;
      const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
      const armStartY = r * 0.45;
      const armLen = r * 0.85;
      const armDrop = r * 0.7;
      const cosR = Math.cos(rot), sinR = Math.sin(rot);
      const rp = (x, y) => [x*cosR - y*sinR, x*sinR + y*cosR];
      ctx.save();
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const [sx, sy] = rp(side * r * 0.55, armStartY);
        const [ex, ey] = rp(side * (r * 0.55 + armLen), armStartY + armDrop);
        const [cpx, cpy] = rp(side * (r * 0.55 + armLen * 0.5), armStartY + armDrop * 0.15);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cpx, cpy, ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    const r = 16;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.43)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    ctx.shadowBlur = 10;
    if (isPattern && _kitRenderers[patternId]) {
      // Pattern-based kit: first fill a solid base circle so the drop shadow
      // lands correctly (a clipped pattern fill casts shadows that get masked).
      // Then disable shadow and overlay the pattern within a circular clip.
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI*2);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI*2);
      ctx.clip();
      _kitRenderers[patternId](ctx, r);
      ctx.restore();
      // Re-draw the arc path for the border stroke
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI*2);
    } else {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI*2);
      ctx.fillStyle = color; ctx.fill();
    }
    if (borderColor === 'none') {
      // no border
    } else if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
    const texts = g.querySelectorAll('text');
    const numEl = texts[0];
    if (numEl && numEl.textContent.trim()) {
      ctx.font = '700 10px Arial,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const num = numEl.textContent.trim();
      if (isPattern) {
        // Pattern kits: white text with a dark stroke halo (matches SVG behavior)
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.strokeText(num, 0, 0);
        ctx.fillStyle = '#fff';
      } else {
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)';
      }
      ctx.fillText(num, 0, 0);
    }
    const nameEl = texts[1];
    if (nameEl && nameEl.style.display !== 'none' && nameEl.textContent.trim()) {
      const nm = nameEl.textContent.trim();
      const nSize = parseFloat(g.dataset.nameSize || '11');
      const nColor = g.dataset.nameColor || 'rgba(255,255,255,0.9)';
      ctx.font=`600 ${nSize}px Arial,sans-serif`;
      ctx.textAlign='center'; ctx.textBaseline='top';
      const tw = ctx.measureText(nm).width;
      const nameBg = g.dataset.nameBg || 'none';
      if (nameBg !== 'none') {
        ctx.fillStyle=nameBg;
        const bx=-tw/2-3, by=23, bw=tw+6, bh=nSize+3, br=3;
        ctx.beginPath(); ctx.moveTo(bx+br,by); ctx.lineTo(bx+bw-br,by); ctx.arcTo(bx+bw,by,bx+bw,by+br,br);
        ctx.lineTo(bx+bw,by+bh-br); ctx.arcTo(bx+bw,by+bh,bx+bw-br,by+bh,br);
        ctx.lineTo(bx+br,by+bh); ctx.arcTo(bx,by+bh,bx,by+bh-br,br);
        ctx.lineTo(bx,by+br); ctx.arcTo(bx,by,bx+br,by,br); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle=nColor; ctx.fillText(nm, 0, 24);
    }
    ctx.restore();
  }

  function renderReferee(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '0.9');
    if (isNaN(cx) || isNaN(cy)) return;
    ctx.save(); ctx.translate(cx,cy); ctx.scale(sc,sc);

    const fillColor = g.dataset.fillColor || '#1a1a1a';
    const borderColor = g.dataset.borderColor || '#facc15';
    const circleEl = g.querySelector('circle:not(.hit-area):not(.player-shadow)');
    const dark = S.isDarkColor(fillColor);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.43)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI*2);
    ctx.fillStyle = fillColor; ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();

    const texts = g.querySelectorAll('text');
    const numEl = texts[0];
    if (numEl && numEl.textContent.trim()) {
      ctx.font='700 10px Arial,sans-serif';
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(numEl.textContent.trim(), 0, 0);
    }
    const nameEl = texts[1];
    if (nameEl && nameEl.style.display !== 'none' && nameEl.textContent.trim()) {
      const nm = nameEl.textContent.trim();
      const nSize = parseFloat(g.dataset.nameSize || '11');
      const nColor = g.dataset.nameColor || 'rgba(255,255,255,0.9)';
      ctx.font=`600 ${nSize}px Arial,sans-serif`;
      ctx.textAlign='center'; ctx.textBaseline='top';
      ctx.fillStyle=nColor; ctx.fillText(nm, 0, 24);
    }
    ctx.restore();
  }

  function renderBall(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    if (isNaN(cx) || isNaN(cy)) return;
    // Mirrors ballArt() in elements.js. The two have to be read side by side:
    // this canvas path is what the coach gets in the PNG, and it was already
    // drifting before the styles existed — it drew panels and five dots while
    // the board drew a plain white circle, so an exported ball never quite
    // matched the one on screen.
    const style = g.dataset.ballStyle || 'plain';
    ctx.save(); ctx.translate(cx,cy); ctx.scale(sc,sc);

    if (style === 'ghost') {
      ctx.beginPath(); ctx.arc(0,0,10,0,Math.PI*2);
      ctx.fillStyle='rgba(255,255,255,0.22)'; ctx.fill();
      ctx.setLineDash([3,2.5]);
      ctx.strokeStyle='#333'; ctx.lineWidth=2.6; ctx.stroke();
      ctx.strokeStyle='#fff'; ctx.lineWidth=1.3; ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore(); return;
    }

    ctx.beginPath(); ctx.arc(0,0,10,0,Math.PI*2); ctx.fillStyle='white'; ctx.fill();
    ctx.strokeStyle='#333'; ctx.lineWidth=1.5; ctx.stroke();

    if (style === 'classic') {
      // Same five vertices as the SVG, at r=4.3 and r=9.2.
      const pent = [[0,-4.3],[4.09,-1.33],[2.53,3.48],[-2.53,3.48],[-4.09,-1.33]];
      const seam = [[0,-9.2],[8.75,-2.84],[5.41,7.44],[-5.41,7.44],[-8.75,-2.84]];
      ctx.beginPath();
      pent.forEach(([x,y],i) => i === 0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y));
      ctx.closePath(); ctx.fillStyle='#222'; ctx.fill();
      ctx.strokeStyle='#222'; ctx.lineWidth=1.4; ctx.lineCap='round';
      pent.forEach(([px,py],i) => {
        ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(seam[i][0],seam[i][1]); ctx.stroke();
      });
    }
    ctx.restore();
  }

  function renderCone(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    if (isNaN(cx) || isNaN(cy)) return;
    ctx.save(); ctx.translate(cx,cy); ctx.scale(sc,sc);
    ctx.beginPath(); ctx.moveTo(0,-10); ctx.lineTo(8,8); ctx.lineTo(-8,8); ctx.closePath();
    ctx.fillStyle='#ff8c00'; ctx.fill(); ctx.strokeStyle='#cc6600'; ctx.lineWidth=1; ctx.stroke();
    ctx.restore();
  }

  // Training equipment. These three had no export renderer at all, so a drill
  // exported without its ladders, small goals or disc cones — renderOverlays
  // silently skips any type it doesn't know.
  function renderLadder(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    if (isNaN(cx) || isNaN(cy)) return;
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const rungs = parseInt(g.dataset.rungs || '6', 10);
    const color = g.dataset.ladderColor || '#FBBF24';
    const halfH = 8, halfW = (rungs * 8) / 2;

    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, halfH + 1.5, halfW, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineCap = 'round';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-halfW, -halfH); ctx.lineTo(halfW, -halfH);
    ctx.moveTo(-halfW,  halfH); ctx.lineTo(halfW,  halfH);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= rungs; i++) {
      const rx = -halfW + i * 8;
      ctx.moveTo(rx, -halfH); ctx.lineTo(rx, halfH);
    }
    ctx.stroke();
    ctx.restore();
  }

  function renderSmallGoal(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    if (isNaN(cx) || isNaN(cy)) return;
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 7, 14, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-13, -6, 26, 12);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
    ctx.strokeRect(-13, -6, 26, 12);
    ctx.lineWidth = 0.55; ctx.globalAlpha = 0.85;
    ctx.beginPath();
    [-9, -4.5, 0, 4.5, 9].forEach(vx => { ctx.moveTo(vx, -6); ctx.lineTo(vx, 6); });
    ctx.moveTo(-13, 0); ctx.lineTo(13, 0);
    ctx.stroke(); ctx.globalAlpha = 1;
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(-13, 6);
    ctx.moveTo(13, -6);  ctx.lineTo(13, 6);
    ctx.stroke();
    ctx.restore();
  }

  function renderDiscCone(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    if (isNaN(cx) || isNaN(cy)) return;
    const sc = parseFloat(g.dataset.scale || '1');
    // Three ellipses: shadow (cy=3), disc body (cy=0), cap (cy=-1.2). Match the
    // body by its cy — picking the first ellipse grabs the shadow and paints a
    // translucent black disc instead of the coach's colour.
    const ellipses = [...g.querySelectorAll('ellipse')];
    const shadow = ellipses.find(e => e.getAttribute('cy') === '3');
    const disc = ellipses.find(e => e.getAttribute('cy') === '0') || ellipses[1];
    const fill = disc?.getAttribute('fill') || '#FBBF24';
    const stroke = disc?.getAttribute('stroke') || 'rgba(0,0,0,0.25)';
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
    ctx.fillStyle = shadow?.getAttribute('fill') || 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 3, 9, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, -1.2, 2.6, 0.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function renderPole(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    if (isNaN(cx) || isNaN(cy)) return;
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const bar = g.querySelector('.pole-bar');
    const color = bar?.getAttribute('fill') || '#E63946';
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 9, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath(); ctx.ellipse(0, 8, 4.5, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.6;
    const bx = -2, by = -15, bw = 4, bh = 23, br = 2;
    ctx.beginPath();
    ctx.moveTo(bx+br,by); ctx.arcTo(bx+bw,by,bx+bw,by+br,br);
    ctx.lineTo(bx+bw,by+bh-br); ctx.arcTo(bx+bw,by+bh,bx+bw-br,by+bh,br);
    ctx.lineTo(bx+br,by+bh); ctx.arcTo(bx,by+bh,bx,by+bh-br,br);
    ctx.lineTo(bx,by+br); ctx.arcTo(bx,by,bx+br,by,br); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-1.2, -14, 1.1, 20);
    ctx.restore();
  }

  function renderMannequin(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    if (isNaN(cx) || isNaN(cy)) return;
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const body = g.querySelector('.mannequin-body');
    const color = body?.getAttribute('fill') || '#E63946';
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 9, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath(); ctx.ellipse(0, 8, 5.4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-4.6, -9.4);
    ctx.quadraticCurveTo(-4.6, -11, -3, -11.3);
    ctx.lineTo(3, -11.3);
    ctx.quadraticCurveTo(4.6, -11, 4.6, -9.4);
    ctx.lineTo(3.5, 0); ctx.lineTo(2.3, 7.4);
    ctx.lineTo(-2.3, 7.4); ctx.lineTo(-3.5, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -14, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.beginPath();
    ctx.moveTo(-2.4, -9.6); ctx.lineTo(-1.5, -9.6);
    ctx.lineTo(-0.9, 6.6); ctx.lineTo(-1.9, 6.6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function renderHoop(g) {
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    if (isNaN(cx) || isNaN(cy)) return;
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const ring = g.querySelector('.hoop-ring');
    const color = ring?.getAttribute('stroke') || '#FFD43B';
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(0, 3, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 5, 0, 0, Math.PI, false); ctx.stroke();
    ctx.restore();
  }

  // Zoom lens: magnify the photo about the lens centre, clipped to the circle.
  // Mirrors the on-screen element, which references #image-bg via <use> — so it
  // magnifies the photo only, not the annotations sitting under it.
  function renderZoom(g) {
    if (!_exportBgImg) return;
    const bgEl = document.getElementById('image-bg');
    if (!bgEl) return;
    const bw = parseFloat(bgEl.getAttribute('width'));
    const bh = parseFloat(bgEl.getAttribute('height'));
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const r = parseFloat(g.dataset.r || '70') * sc;
    const k = parseFloat(g.dataset.zoomFactor || '2');
    const ringEl = g.querySelector('.zoom-ring');
    const stroke = g.dataset.ringColor || ringEl?.getAttribute('stroke') || '#d8ff3c';
    const sw = parseFloat(ringEl?.getAttribute('stroke-width') || '3') * sc;

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
    ctx.drawImage(_exportBgImg, 0, 0, bw, bh);
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.stroke();
    ctx.restore();
  }

  // Logo / uploaded image. Bitmap comes from _imgCache (preloaded below).
  // Matches the on-screen transform in interaction.js applyTransform('image'):
  // centred at cx/cy, half-size hw/hh × scale, rotated, optional elliptical crop.
  function renderImage(g) {
    const im = _imgCache.get(g);
    if (!im || !im.naturalWidth) return;   // decode failed → skip, never block export
    const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
    const sc = parseFloat(g.dataset.scale || '1');
    const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
    const hw = parseFloat(g.dataset.hw || '60') * sc;
    const hh = parseFloat(g.dataset.hh || '60') * sc;
    const op = parseFloat(g.dataset.imgOpacity || '1');
    // Replicate the on-screen SVG preserveAspectRatio="xMidYMid meet": fit the
    // source inside the hw×hh box WITHOUT distortion (letterboxed + centred),
    // rather than stretching it to fill — otherwise a non-matching box (e.g.
    // after a free resize) skews the logo only in the export.
    const bw = hw * 2, bh = hh * 2;
    const ia = im.naturalWidth / im.naturalHeight;
    const ba = bw / bh;
    let dw, dh;
    if (ia > ba) { dw = bw; dh = bw / ia; } else { dh = bh; dw = bh * ia; }
    ctx.save();
    ctx.globalAlpha = Number.isFinite(op) ? op : 1;
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    if (g.dataset.imgCrop === '1') { ctx.beginPath(); ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2); ctx.clip(); }
    ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  function _startPaint() {
  // ── Render objects layer in DOM order (preserves layer stacking) ──────────
  document.querySelectorAll('#objects-layer > g').forEach(g => {
    const type = g.dataset.type;
    if (!type) return;
    if (type === 'image') renderImage(g);
    else if (type === 'shadow-circle' || type === 'shadow-rect') renderShadow(g, type);
    else if (type === 'net-zone') renderNetZone(g);
    else if (type === 'pair') renderPair(g);
    else if (type === 'spotlight') renderSpotlight(g);
    else if (type === 'link') renderLink(g);
    else if (type === 'marker') renderMarker(g);
    else if (type === 'arrow') renderArrow(g);
    else if (type === 'vision') renderVision(g);
    else if (type === 'freeform') renderFreeform(g);
    else if (type === 'motion') renderMotion(g);
    else if (type === 'zoom') renderZoom(g);
  });

  // ── Render players layer in DOM order (preserves layer stacking) ──────────
  document.querySelectorAll('#players-layer > g').forEach(g => {
    const type = g.dataset.type;
    if (!type) return;
    if (type === 'textbox') renderTextbox(g);
    else if (type === 'headline') renderHeadline(g);
    else if (type === 'player') renderPlayer(g);
    else if (type === 'referee') renderReferee(g);
    else if (type === 'ball') renderBall(g);
    else if (type === 'cone') renderCone(g);
    else if (type === 'ladder') renderLadder(g);
    else if (type === 'small-goal') renderSmallGoal(g);
    else if (type === 'disc-cone') renderDiscCone(g);
    else if (type === 'pole') renderPole(g);
    else if (type === 'mannequin') renderMannequin(g);
    else if (type === 'hoop') renderHoop(g);
    else if (type === 'tag') renderTag(g);
  });

  // ── Draw watermark ──────────────────────────────────────────────────────────
  // Controlled by the Pitch panel toggle. Free for everyone for now — to gate
  // it to a paid tier later, also check `!canAccess('export:no-watermark')`.
  // The ctx is already scaled by SCALE (see doExport), so pass logical W/H —
  // passing W*SCALE put the watermark off the visible canvas.
  if (S.watermarkVisible) {
    // Undo the frame shift first: the mark sits in the exported image's
    // corner, not the pitch's, so on a framed export it belongs to the window.
    ctx.save();
    if (_frameOffset) ctx.translate(_frameOffset.x, _frameOffset.y);
    drawWatermark(ctx, W, H, null);
    ctx.restore();
  }

  function finalizeExport() {
    try {
      let dataUrl;
      if (S.exportFmt === 'jpg') {
        const flat = document.createElement('canvas');
        flat.width = W * SCALE; flat.height = H * SCALE;
        flat.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;';
        document.body.appendChild(flat);
        const fc = flat.getContext('2d');
        fc.fillStyle = '#1a1f2e'; fc.fillRect(0,0,W*SCALE,H*SCALE);
        fc.drawImage(canvas, 0, 0);
        dataUrl = flat.toDataURL('image/jpeg', 0.93);
        document.body.removeChild(flat);
      } else {
        dataUrl = canvas.toDataURL('image/png');
      }
      document.body.removeChild(canvas);
      const prefix = S.appMode === 'image' ? 'tactica-analysis' : 'tactica-pitch';
      const filename = prefix + '.' + S.exportFmt;
      const triggerDownload = () => {
        const a = document.createElement('a');
        a.href = dataUrl; a.download = filename;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      };
      if (_exportAction === 'copy' && navigator.clipboard && window.ClipboardItem) {
        // Blob passed as a promise so Safari keeps the user-activation alive
        const item = new ClipboardItem({ 'image/png': _dataUrlToPngBlob(dataUrl) });
        navigator.clipboard.write([item]).then(() => {
          showExportToast(dataUrl, filename, 'copied');
          if (typeof window.gtag === 'function') window.gtag('event', 'export_copy_image', { tool_name: 'tactica', source: 'modal' });
          if (typeof window._trackExportEvent === 'function') window._trackExportEvent('export_copy', { source: 'modal' });
        }).catch(() => {
          // Never leave the coach empty-handed — fall back to a download
          triggerDownload();
          showExportToast(dataUrl, filename, 'downloaded');
          if (typeof showNotification === 'function') showNotification(t('msg.copyUnavailable'), 'info', 4500);
        });
      } else {
        triggerDownload();
        showExportToast(dataUrl, filename, 'downloaded');
        if (_exportAction === 'copy' && typeof showNotification === 'function') {
          showNotification("Copying isn't available in this browser — downloaded the image instead.", 'info', 4500);
        }
      }
    } catch(err) {
      if (document.body.contains(canvas)) document.body.removeChild(canvas);
      if (typeof showNotification === 'function') showNotification(t('msg.exportError') + err.message, 'error', 5000);
      else console.error('Export error:', err.message);
    }
    if (prevSelected) select(prevSelected);
  }

  setTimeout(() => {
    if (onDone) onDone(finalizeExport);
    else finalizeExport();
  }, 50);
  } // end _startPaint

  // ── Preload gate ──────────────────────────────────────────────────────────
  // Decode every logo/image bitmap first, then paint. Images draw with
  // ctx.drawImage, which needs a decoded HTMLImageElement — so we can't paint
  // until they're ready. The data URLs are already in memory, so this is quick.
  const _imgGs = Array.from(document.querySelectorAll('#objects-layer > g'))
    .filter(g => g.dataset.type === 'image' && g.dataset.imgHref);
  if (_imgGs.length === 0) { _startPaint(); }
  else {
    let _pending = _imgGs.length;
    const _done = () => { if (--_pending === 0) _startPaint(); };
    _imgGs.forEach(g => {
      const im = new Image();
      im.onload = () => { _imgCache.set(g, im); _done(); };
      im.onerror = () => { _imgCache.set(g, null); _done(); };
      im.src = g.dataset.imgHref;
    });
  }
}
