import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import credentialsData from './data/credentials.json';
import projectsData from './data/projects.json';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
gsap.registerPlugin(ScrollTrigger);

// 1. Smooth Scrolling with Lenis + GSAP Sync
const lenis = new Lenis({
  duration: 1.25,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true
});

lenis.on('scroll', ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const targetId = anchor.getAttribute('href');
    if (!targetId || targetId === '#') return;
    const targetEl = document.querySelector(targetId);
    if (targetEl) {
      e.preventDefault();
      if (typeof closeMobileDrawer === 'function') closeMobileDrawer();
      lenis.scrollTo(targetEl, { offset: -12 });
    }
  });
});

// 1b. Mobile Editorial Menu Drawer
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileDrawer = document.getElementById('mobile-drawer');

function closeMobileDrawer() {
  if (!mobileDrawer || !mobileMenuBtn) return;
  mobileDrawer.classList.remove('open');
  mobileMenuBtn.classList.remove('open');
  mobileMenuBtn.setAttribute('aria-expanded', 'false');
  mobileDrawer.setAttribute('aria-hidden', 'true');
  lenis.start();
}

if (mobileMenuBtn && mobileDrawer) {
  mobileMenuBtn.addEventListener('click', () => {
    const isOpen = mobileDrawer.classList.toggle('open');
    mobileMenuBtn.classList.toggle('open', isOpen);
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    mobileDrawer.setAttribute('aria-hidden', String(!isOpen));
    if (isOpen) {
      lenis.stop();
    } else {
      lenis.start();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileDrawer.classList.contains('open')) {
      closeMobileDrawer();
    }
  });
}

// 2. Custom Editorial Cursor & Magnetic Buttons (Desktop fine pointers only)
const cursorDot = document.querySelector('.cursor-dot');
const cursorRing = document.querySelector('.cursor-ring');

if (cursorDot && cursorRing && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    cursorDot.style.left = `${mouseX}px`;
    cursorDot.style.top = `${mouseY}px`;
  });

  const renderCursor = () => {
    ringX += (mouseX - ringX) * 0.16;
    ringY += (mouseY - ringY) * 0.16;
    cursorRing.style.left = `${ringX}px`;
    cursorRing.style.top = `${ringY}px`;
    requestAnimationFrame(renderCursor);
  };
  renderCursor();

  document.querySelectorAll('a, button, label, .work-row-trigger, .archival-plate').forEach((el) => {
    el.addEventListener('mouseenter', () => cursorRing.classList.add('hovered'));
    el.addEventListener('mouseleave', () => cursorRing.classList.remove('hovered'));
  });

  // Subtle magnetic pull on CTA buttons
  document.querySelectorAll('.magnetic').forEach((btn) => {
    btn.addEventListener('mousemove', (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - rect.left - rect.width / 2) * 0.22;
      const dy = (e.clientY - rect.top - rect.height / 2) * 0.22;
      gsap.to(btn, { x: dx, y: dy, duration: 0.25, ease: 'power2.out' });
    });
    btn.addEventListener('mouseleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' });
    });
  });

  // Subtle 3D tilt on cards
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -5;
      const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 5;
      gsap.to(card, {
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 900,
        duration: 0.3,
        ease: 'power2.out'
      });
    });
    card.addEventListener('mouseleave', () => {
      gsap.to(card, { rotateX: 0, rotateY: 0, duration: 0.45, ease: 'power2.out' });
    });
  });
}

// 3. Smooth Scroll-Triggered Hero Frame Sequence Canvas (48 PNG frames, zero overlap)
const heroCanvas = document.getElementById('hero-canvas');
const heroCtx = heroCanvas ? heroCanvas.getContext('2d', { alpha: false }) : null;
const TOTAL_HERO_FRAMES = 48;
const heroFrames = [];
const frameState = { index: 0, target: 0, lastDrawn: -1 };
let heroScrubTrigger = null;

function drawImageCover(ctx, img, canvasWidth, canvasHeight, bgFill = '#000000') {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = canvasWidth / canvasHeight;
  let drawWidth, drawHeight, offsetX, offsetY;

  if (canvasRatio > imgRatio) {
    drawWidth = canvasWidth;
    drawHeight = canvasWidth / imgRatio;
    offsetX = 0;
    offsetY = (canvasHeight - drawHeight) / 2;
  } else {
    drawHeight = canvasHeight;
    drawWidth = canvasHeight * imgRatio;
    offsetX = (canvasWidth - drawWidth) / 2;
    offsetY = 0;
  }

  // Solid fill + single discrete frame draw prevents any ghosting or overlap
  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
}

function sizeCanvas(canvas) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const targetW = Math.max(1, Math.round(rect.width * dpr));
  const targetH = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

function renderHeroFrame(idx, force = false) {
  if (!heroCanvas || !heroCtx) return;
  const clamped = Math.max(0, Math.min(TOTAL_HERO_FRAMES - 1, Math.round(idx)));
  if (!force && clamped === frameState.lastDrawn) return;

  const img = heroFrames[clamped];
  if (!img || !img.complete || img.naturalWidth === 0) return;

  drawImageCover(heroCtx, img, heroCanvas.width, heroCanvas.height, '#0d0d0d');
  frameState.lastDrawn = clamped;
}

function preloadSequence(dir, count, store, onFirstLoad) {
  store.length = 0;
  for (let i = 1; i <= count; i++) {
    const img = new Image();
    img.decoding = 'async';
    const num = String(i).padStart(3, '0');
    img.src = `${dir}/frame_${num}.png`;
    if (i === 1 && onFirstLoad) {
      img.onload = () => {
        onFirstLoad();
        if (img.decode) img.decode().catch(() => {});
      };
    } else if (img.decode) {
      img.onload = () => img.decode().catch(() => {});
    }
    store.push(img);
  }
}

function setupHeroVideoScrub() {
  if (!heroCanvas) return;

  sizeCanvas(heroCanvas);
  preloadSequence('/media/hero_video_frames', TOTAL_HERO_FRAMES, heroFrames, () => {
    sizeCanvas(heroCanvas);
    renderHeroFrame(0, true);
  });

  if (heroScrubTrigger) heroScrubTrigger.kill();

  const isPhone = window.innerWidth <= 760;
  heroScrubTrigger = ScrollTrigger.create({
    trigger: '#hero',
    start: 'top top',
    end: () => (window.innerWidth <= 760 ? '+=145%' : '+=220%'),
    pin: true,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      frameState.target = self.progress * (TOTAL_HERO_FRAMES - 1);
    },
    onRefresh: () => {
      sizeCanvas(heroCanvas);
      renderHeroFrame(frameState.index, true);
      setupRedString();
    }
  });
  void isPhone;
}

// 4. Continuous Scroll-Triggered Red String Path Builder
const wrapper = document.getElementById('smooth-wrapper');
const svgOverlay = document.getElementById('red-string-svg');
const trackPath = document.getElementById('red-string-track');
const activePath = document.getElementById('red-string-path');
const topTrackPath = document.getElementById('red-string-top-track');
const topActivePath = document.getElementById('red-string-top');
const tipCircle = document.getElementById('red-string-tip');

let stringScrollTrigger = null;

function getAnchorPoint(name) {
  const el = document.querySelector(`[data-thread-anchor="${name}"]`);
  if (!el || !wrapper) return null;
  const wrapRect = wrapper.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  return {
    x: elRect.left - wrapRect.left + elRect.width / 2,
    y: elRect.top - wrapRect.top + elRect.height / 2
  };
}

function buildSmoothBezierPath(points) {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midY = (p0.y + p1.y) / 2;
    d += ` C ${p0.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function setupRedString() {
  if (!wrapper || !svgOverlay || !activePath || !trackPath) return;

  const totalHeight = wrapper.scrollHeight;
  const totalWidth = wrapper.clientWidth;
  svgOverlay.setAttribute('viewBox', `0 0 ${totalWidth} ${totalHeight}`);
  svgOverlay.style.height = `${totalHeight}px`;

  const isMobile = window.innerWidth <= 960;
  // Anchor cleanly at the top of #about (right where the pinned hero exits)
  const aboutSection = document.getElementById('about');
  const portraitFrame = document.getElementById('profile-portrait-frame');
  const wrapRect = wrapper.getBoundingClientRect();
  let start = getAnchorPoint('start');
  if (aboutSection) {
    const aRect = aboutSection.getBoundingClientRect();
    start = {
      x: totalWidth / 2,
      y: aRect.top - wrapRect.top
    };
  }
  const about = getAnchorPoint('about');
  const stack = getAnchorPoint('stack');
  const finale = getAnchorPoint('finale');

  if (!start || !finale) return;

  // Compute remaining page points after #about (single continuous main string flows through #work pin-spacer on BOTH desktop & phone!)
  const tailPoints = [];
  const workSection = document.getElementById('work');
  if (workSection) {
    const workContainer = workSection.parentElement?.classList.contains('pin-spacer')
      ? workSection.parentElement
      : workSection;
    const wRect = workContainer.getBoundingClientRect();
    const wTop = wRect.top - wrapRect.top;
    const wH = wRect.height;

    const slideCount = Math.max(1, Array.isArray(projectsData) ? projectsData.length : 4);
    const steps = slideCount * 2;
    const amp = isMobile ? 0.28 : 0.34;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = wTop + 110 + t * Math.max(200, wH - 220);
      // Sweeping realistic S-curves with subtle asymmetric tension across the viewport
      const sway = Math.sin(t * slideCount * Math.PI * 1.15);
      const x = totalWidth * (0.5 + sway * amp);
      tailPoints.push({ x, y });
    }
  }
  if (stack) tailPoints.push(stack);

  const handsFrame = document.getElementById('hands-photo-frame');
  let endPoint = finale;
  if (handsFrame) {
    const hRect = handsFrame.getBoundingClientRect();
    endPoint = {
      x: hRect.left - wrapRect.left + hRect.width / 2,
      y: hRect.top - wrapRect.top + hRect.height * 0.28
    };
  }
  tailPoints.push({ x: endPoint.x, y: endPoint.y - (isMobile ? 48 : 75) });
  tailPoints.push(endPoint);

  let topD = '';
  let mainD = '';

  if (portraitFrame) {
    const pRect = portraitFrame.getBoundingClientRect();
    const pLeft = pRect.left - wrapRect.left;
    const pRight = pRect.right - wrapRect.left;
    const pTop = pRect.top - wrapRect.top;
    const pW = pRect.width;
    const pH = pRect.height;

    if (!isMobile) {
      // Desktop: drops from hero center, drapes organically past headline, tucks BEHIND right edge of photo
      const entryX = pRight + 1;
      const entryY = pTop + pH * 0.67;
      const s1x = start.x + 28;
      const s1y = pTop + pH * 0.22;
      const s2x = pRight + 92;
      const s2y = pTop + pH * 0.56;
      topD = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${s1x.toFixed(1)} ${s1y.toFixed(1)}, ${s2x.toFixed(1)} ${s2y.toFixed(1)}, ${entryX.toFixed(1)} ${entryY.toFixed(1)}`;

      // Emerges from behind LEFT edge, loops silk-like left, crosses IN FRONT across lower photo
      const exitX = pLeft - 1;
      const exitY = pTop + pH * 0.7;
      const loopCtrl1X = pLeft - 74;
      const loopCtrl1Y = pTop + pH * 0.71;
      const loopCtrl2X = pLeft - 72;
      const loopCtrl2Y = pTop + pH * 0.81;
      const loopEndX = pLeft - 6;
      const loopEndY = pTop + pH * 0.815;

      const frontEndX = pRight + 150;
      const frontEndY = pTop + pH * 0.92;
      const frontCtrl1X = pLeft + pW * 0.45;
      const frontCtrl1Y = pTop + pH * 0.82;
      const frontCtrl2X = pRight + 62;
      const frontCtrl2Y = pTop + pH * 0.855;

      const dropDownX = pRight + 185;
      const dropDownY = pTop + pH + 140;

      mainD =
        `M ${exitX.toFixed(1)} ${exitY.toFixed(1)} ` +
        `C ${loopCtrl1X.toFixed(1)} ${loopCtrl1Y.toFixed(1)}, ${loopCtrl2X.toFixed(1)} ${loopCtrl2Y.toFixed(1)}, ${loopEndX.toFixed(1)} ${loopEndY.toFixed(1)} ` +
        `C ${frontCtrl1X.toFixed(1)} ${frontCtrl1Y.toFixed(1)}, ${frontCtrl2X.toFixed(1)} ${frontCtrl2Y.toFixed(1)}, ${frontEndX.toFixed(1)} ${frontEndY.toFixed(1)} ` +
        `C ${(frontEndX + 28).toFixed(1)} ${(frontEndY + 55).toFixed(1)}, ${(dropDownX - 10).toFixed(1)} ${(dropDownY - 55).toFixed(1)}, ${dropDownX.toFixed(1)} ${dropDownY.toFixed(1)}`;

      const restPoints = [{ x: dropDownX, y: dropDownY }, ...tailPoints];
      for (let i = 0; i < restPoints.length - 1; i++) {
        const p0 = restPoints[i];
        const p1 = restPoints[i + 1];
        const midY = (p0.y + p1.y) / 2;
        mainD += ` C ${p0.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
    } else {
      // Mobile: tight organic wrap around the stacked portrait photo, staying cleanly inside phone width
      const edgePad = 14;
      const rightEdge = Math.min(totalWidth - edgePad, pRight + 18);
      const leftCurlX = Math.max(edgePad, pLeft - 24);
      const entryX = pRight + 1;
      const entryY = pTop + pH * 0.64;

      topD =
        `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} ` +
        `C ${(start.x + 26).toFixed(1)} ${(pTop - 10).toFixed(1)}, ${rightEdge.toFixed(1)} ${(pTop + pH * 0.42).toFixed(1)}, ${entryX.toFixed(1)} ${entryY.toFixed(1)}`;

      const exitX = pLeft - 1;
      const exitY = pTop + pH * 0.68;
      const dropX = totalWidth * 0.72;
      const dropY = pTop + pH + 120;

      mainD =
        `M ${exitX.toFixed(1)} ${exitY.toFixed(1)} ` +
        `C ${leftCurlX.toFixed(1)} ${(pTop + pH * 0.69).toFixed(1)}, ${leftCurlX.toFixed(1)} ${(pTop + pH * 0.8).toFixed(1)}, ${(pLeft + 2).toFixed(1)} ${(pTop + pH * 0.81).toFixed(1)} ` +
        `C ${(pLeft + pW * 0.45).toFixed(1)} ${(pTop + pH * 0.82).toFixed(1)}, ${rightEdge.toFixed(1)} ${(pTop + pH * 0.86).toFixed(1)}, ${rightEdge.toFixed(1)} ${(pTop + pH * 0.94).toFixed(1)} ` +
        `C ${rightEdge.toFixed(1)} ${(pTop + pH + 40).toFixed(1)}, ${(dropX + 12).toFixed(1)} ${(dropY - 45).toFixed(1)}, ${dropX.toFixed(1)} ${dropY.toFixed(1)}`;

      const restPoints = [{ x: dropX, y: dropY }, ...(about ? [about] : []), ...tailPoints];
      for (let i = 0; i < restPoints.length - 1; i++) {
        const p0 = restPoints[i];
        const p1 = restPoints[i + 1];
        const midY = (p0.y + p1.y) / 2;
        mainD += ` C ${p0.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
    }
  } else {
    const points = [start, { x: start.x, y: start.y + 90 }];
    if (about) points.push(about);
    points.push(...tailPoints);
    mainD = buildSmoothBezierPath(points);
  }

  if (topTrackPath && topActivePath) {
    topTrackPath.setAttribute('d', topD);
    topActivePath.setAttribute('d', topD);
  }
  trackPath.setAttribute('d', mainD);
  activePath.setAttribute('d', mainD);

  const topLength = topActivePath && topD ? topActivePath.getTotalLength() : 0;
  const mainLength = activePath.getTotalLength();
  const gapLength = topLength > 0 ? 110 : 0; // Brief beat as thread wraps behind photo
  const combinedLength = topLength + gapLength + mainLength;

  if (topActivePath) {
    topActivePath.style.strokeDasharray = `${topLength}`;
    topActivePath.style.strokeDashoffset = `${topLength}`;
  }
  activePath.style.strokeDasharray = `${mainLength}`;
  activePath.style.strokeDashoffset = `${mainLength}`;

  if (stringScrollTrigger) stringScrollTrigger.kill();

  // Precompute arc-length → Y lookup tables so the red string tip stays Y-locked inside the visible viewport!
  function buildYLookup(pathEl, len, samples = 320) {
    if (!pathEl || len <= 0) return [];
    const table = [];
    for (let i = 0; i <= samples; i++) {
      const s = (i / samples) * len;
      const pt = pathEl.getPointAtLength(s);
      table.push({ s, y: pt.y });
    }
    return table;
  }

  function findLengthForY(table, targetY) {
    if (table.length === 0) return 0;
    if (targetY <= table[0].y) return 0;
    const last = table[table.length - 1];
    if (targetY >= last.y) return last.s;
    // Scan forward for first segment crossing targetY (handles small local dips cleanly)
    for (let i = 1; i < table.length; i++) {
      const prev = table[i - 1];
      const curr = table[i];
      if (curr.y >= targetY) {
        const span = Math.max(0.001, curr.y - prev.y);
        const t = Math.max(0, Math.min(1, (targetY - prev.y) / span));
        return prev.s + t * (curr.s - prev.s);
      }
    }
    return last.s;
  }

  const topTable = buildYLookup(topActivePath, topLength, 140);
  const mainTable = buildYLookup(activePath, mainLength, 520);
  const topEndY = topTable.length > 0 ? topTable[topTable.length - 1].y : 0;
  const mainStartY = mainTable.length > 0 ? mainTable[0].y : 0;
  const mainEndY = mainTable.length > 0 ? mainTable[mainTable.length - 1].y : 0;

  const updateRedStringToViewport = () => {
    const wrapDocTop = wrapper.getBoundingClientRect().top + window.scrollY;
    // Keep the glowing red thread tip anchored right at ~62% down the visible screen
    const targetY = window.scrollY - wrapDocTop + window.innerHeight * 0.62;

    let tipPt = null;

    if (topActivePath && topLength > 0) {
      if (targetY < topEndY) {
        const sTop = findLengthForY(topTable, targetY);
        topActivePath.style.strokeDashoffset = `${topLength - sTop}`;
        if (sTop > 4) tipPt = topActivePath.getPointAtLength(sTop);
      } else {
        topActivePath.style.strokeDashoffset = '0';
      }
    }

    if (mainLength > 0) {
      if (targetY <= mainStartY) {
        activePath.style.strokeDashoffset = `${mainLength}`;
      } else if (targetY >= mainEndY) {
        activePath.style.strokeDashoffset = '0';
      } else {
        const sMain = findLengthForY(mainTable, targetY);
        activePath.style.strokeDashoffset = `${mainLength - sMain}`;
        tipPt = activePath.getPointAtLength(sMain);
      }
    }

    if (tipCircle) {
      if (tipPt) {
        tipCircle.setAttribute('cx', tipPt.x);
        tipCircle.setAttribute('cy', tipPt.y);
        tipCircle.setAttribute('opacity', '1');
      } else {
        tipCircle.setAttribute('opacity', '0');
      }
    }
  };

  stringScrollTrigger = ScrollTrigger.create({
    trigger: '#smooth-wrapper',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: updateRedStringToViewport,
    onRefresh: updateRedStringToViewport
  });
  updateRedStringToViewport();
}

// Local persistent photo helpers (projects, certificates & profile)
function readStoredPhoto(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function saveStoredPhoto(key, file, onDone) {
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || '');
    try {
      localStorage.setItem(key, dataUrl);
    } catch {
      // If image exceeds localStorage quota, still preview for this session
    }
    onDone(dataUrl);
  };
  reader.readAsDataURL(file);
}

function removeStoredPhoto(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

// 6. Horizontal Scroll Editorial Projects Gallery (src/data/projects.json)
const WORK_LAYOUTS = ['magazine', 'panorama', 'split-poster', 'centered-plate'];
let hWorkTrigger = null;

function createPhotoMarkup(item, num) {
  const caption = item.imageCaption || `FIG. ${num} — ${item.title}`;
  const storageKey = `portfolio_photo_project_${num}`;
  const src = readStoredPhoto(storageKey) || item.image || '';
  const inputId = `project-photo-input-${num}`;
  const hasPhoto = Boolean(src);

  return `
    <div class="slide-photo-frame" data-photo-key="${storageKey}">
      ${hasPhoto ? `<img class="slide-photo-img" src="${src}" alt="${item.title}" loading="lazy" />` : `
        <div class="slide-photo-placeholder">
          <span class="mono ph-code">${caption}</span>
          <span class="mono ph-hint">Click + Photo below or set "image" in projects.json</span>
        </div>
      `}
      <div class="slide-photo-controls">
        <label class="photo-upload-chip mono" for="${inputId}">${hasPhoto ? 'Change' : '+ Photo'}</label>
        <input type="file" id="${inputId}" class="project-photo-input" data-project-id="${num}" accept="image/*" hidden />
        <button class="photo-remove-chip mono project-photo-remove" type="button" data-project-id="${num}"${hasPhoto ? '' : ' hidden'}>&times;</button>
      </div>
    </div>
  `;
}

function createRotatingBadge(url, idx) {
  const id = `badge-circle-${idx}`;
  return `
    <a href="${url || 'https://github.com'}" target="_blank" rel="noreferrer" class="rotating-badge-link" aria-label="View project source">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <path id="${id}" d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0" />
        </defs>
        <text fill="currentColor" font-family="JetBrains Mono, monospace" font-size="8.2" letter-spacing="2.4">
          <textPath href="#${id}">VIEW SOURCE &bull; EXPLORE PROJECT &bull; </textPath>
        </text>
      </svg>
      <span class="badge-plus" aria-hidden="true">+</span>
    </a>
  `;
}

function buildSlideInnerHTML(item, idx, num, layout) {
  const photo = createPhotoMarkup(item, num);
  const badge = createRotatingBadge(item.sourceUrl, idx);
  const href = item.sourceUrl || 'https://github.com';

  if (layout === 'magazine') {
    return `
      <div class="slide-magazine">
        <div class="mag-halo" aria-hidden="true"></div>
        ${photo}
        <div class="mag-badge-pos">${badge}</div>
        <div class="mag-content">
          <div>
            <span class="mono slide-kicker">${item.category} &middot; ${item.year}</span>
            <h3 class="mag-title">${item.title}</h3>
          </div>
          <div class="mag-cols">
            <p class="slide-copy">${item.description || ''}</p>
            <p class="slide-copy-muted">${item.secondary || ''}</p>
          </div>
          <div class="mag-foot">
            <div>
              <span class="mono spec-label">Outcome</span>
              <span class="spec-val">${item.outcome || ''}</span>
              ${item.liveUrl ? `<div class="slide-live-links" style="margin-top:0.45rem"><a href="${item.liveUrl}" target="_blank" rel="noreferrer" class="text-link mono">Live Demo &nearr;</a><a href="${href}" target="_blank" rel="noreferrer" class="text-link mono">Source &nearr;</a></div>` : ''}
            </div>
            <div class="slide-big-num"><span>*</span>${num}</div>
          </div>
        </div>
      </div>
    `;
  }

  if (layout === 'panorama') {
    return `
      <div class="slide-panorama">
        ${photo}
        <div class="pano-bottom">
          <div>
            <span class="mono slide-kicker">${item.category} &middot; ${item.year}</span>
            <h3 class="pano-title">${item.title}</h3>
            <p class="slide-copy-muted" style="margin-top:0.55rem">${item.subtitle || ''}</p>
          </div>
          <div class="pano-specs">
            <p class="slide-copy">${item.description || ''}</p>
            <div>
              <span class="mono spec-label">Stack &amp; Outcome</span>
              <span class="spec-val">${item.stack || ''} &mdash; ${item.outcome || ''}</span>
            </div>
            <div class="slide-live-links">
              ${item.liveUrl ? `<a href="${item.liveUrl}" target="_blank" rel="noreferrer" class="text-link mono">Live Demo &nearr;</a>` : ''}
              <a href="${href}" target="_blank" rel="noreferrer" class="text-link mono">Source &nearr;</a>
            </div>
          </div>
          <div class="slide-big-num"><span>*</span>${num}</div>
        </div>
      </div>
    `;
  }

  if (layout === 'split-poster') {
    return `
      <div class="slide-split-poster">
        <div class="split-left">
          <div>
            <span class="mono slide-kicker">${item.category} &middot; ${item.year}</span>
            <h3 class="split-title">${item.title}</h3>
            <p class="slide-copy">${item.description || ''}</p>
            <div class="split-ledger">
              <div class="split-ledger-row">
                <span class="mono" style="color:var(--ink-muted)">Outcome</span>
                <span>${item.outcome || ''}</span>
              </div>
              <div class="split-ledger-row">
                <span class="mono" style="color:var(--ink-muted)">Stack</span>
                <span>${item.stack || ''}</span>
              </div>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:1rem">
            <div class="slide-big-num"><span>*</span>${num}</div>
            <div class="slide-live-links">
              ${item.liveUrl ? `<a href="${item.liveUrl}" target="_blank" rel="noreferrer" class="text-link mono">Live Demo &nearr;</a>` : ''}
              <a href="${href}" target="_blank" rel="noreferrer" class="text-link mono">View Source &nearr;</a>
            </div>
          </div>
        </div>
        ${photo}
      </div>
    `;
  }

  // 'centered-plate'
  return `
    <div class="slide-centered-plate">
      <div>
        <span class="mono slide-kicker">${item.category} &middot; ${item.year}</span>
        <h3 class="plate-top-title">${item.title}</h3>
      </div>
      ${photo}
      <div class="plate-bottom-bar">
        <div>
          <p class="slide-copy" style="max-width:46ch">${item.description || ''}</p>
          ${item.liveUrl ? `<div class="slide-live-links" style="margin-top:0.55rem"><a href="${item.liveUrl}" target="_blank" rel="noreferrer" class="text-link mono">Live Demo &nearr;</a><a href="${href}" target="_blank" rel="noreferrer" class="text-link mono">Source &nearr;</a></div>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:1.5rem;flex-shrink:0">
          ${badge}
          <div class="slide-big-num"><span>*</span>${num}</div>
        </div>
      </div>
    </div>
  `;
}

function setupHorizontalWork() {
  const section = document.getElementById('work');
  const track = document.getElementById('h-work-track');
  const counterEl = document.getElementById('h-work-counter');
  const progressFill = document.getElementById('h-work-progress-fill');
  const prevBtn = document.getElementById('h-work-prev');
  const nextBtn = document.getElementById('h-work-next');
  if (!section || !track || !Array.isArray(projectsData) || projectsData.length === 0) return;

  track.querySelectorAll('.h-slide').forEach((el) => el.remove());

  const totalSlides = projectsData.length;
  projectsData.forEach((item, idx) => {
    const layout = item.layout || WORK_LAYOUTS[idx % WORK_LAYOUTS.length];
    const num = item.id || String(idx + 1).padStart(2, '0');
    const slide = document.createElement('article');
    slide.className = `h-slide h-layout-${layout}`;
    slide.dataset.slideIndex = String(idx);
    slide.innerHTML = buildSlideInnerHTML(item, idx, num, layout);
    track.appendChild(slide);

    if (cursorRing) {
      slide.querySelectorAll('a, button').forEach((el) => {
        el.addEventListener('mouseenter', () => cursorRing.classList.add('hovered'));
        el.addEventListener('mouseleave', () => cursorRing.classList.remove('hovered'));
      });
    }
  });

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxScrollX = Math.max(0, (totalSlides - 1) * vw);

  if (hWorkTrigger) hWorkTrigger.kill();

  gsap.set(track, { x: 0 });
  if (counterEl) counterEl.textContent = `*01 / ${String(totalSlides).padStart(2, '0')}`;

  hWorkTrigger = ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: () => `+=${Math.max(vh, maxScrollX)}`,
    pin: true,
    scrub: 0.45,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      const p = self.progress;
      gsap.set(track, { x: -p * maxScrollX });

      if (progressFill) progressFill.style.width = `${(p * 100).toFixed(2)}%`;

      const currentSlide = Math.min(totalSlides, Math.round(p * (totalSlides - 1)) + 1);
      if (counterEl) {
        counterEl.textContent = `*${String(currentSlide).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`;
      }
    }
  });

  const jumpToSlide = (targetIdx) => {
    if (!hWorkTrigger) return;
    const clamped = Math.max(0, Math.min(totalSlides - 1, targetIdx));
    const ratio = totalSlides > 1 ? clamped / (totalSlides - 1) : 0;
    const scrollTarget = hWorkTrigger.start + ratio * (hWorkTrigger.end - hWorkTrigger.start);
    lenis.scrollTo(scrollTarget, { duration: 1.0 });
  };

  if (prevBtn) {
    prevBtn.onclick = () => {
      const curr = Math.round((hWorkTrigger?.progress || 0) * (totalSlides - 1));
      jumpToSlide(curr - 1);
    };
  }
  if (nextBtn) {
    nextBtn.onclick = () => {
      const curr = Math.round((hWorkTrigger?.progress || 0) * (totalSlides - 1));
      jumpToSlide(curr + 1);
    };
  }
}

// 7. JSON-Driven Scattered Tabletop Credentials + Pop-Up Detail Modal
const DECK_THEMES = ['dark', 'light', 'accent'];
// Organic tabletop scatter pattern (repeats gracefully for any number of cards)
const SCATTER_SLOTS = [
  { left: '4%',  rowOffset: 10,  tilt: -6.5, z: 2 },
  { left: '50%', rowOffset: 38,  tilt: 5.2,  z: 3 },
  { left: '16%', rowOffset: 245, tilt: 4.1,  z: 4 },
  { left: '54%', rowOffset: 270, tilt: -5.4, z: 2 }
];

let activeCredentialIndex = 0;

const MOBILE_TILT_PATTERN = [-2.2, 1.8, -1.5, 2.1];
const MOBILE_SHIFT_PATTERN = [-6, 6, -4, 5];

function layoutTabletopCards() {
  const deck = document.getElementById('credentials-deck');
  if (!deck) return;
  const visibleCards = Array.from(deck.querySelectorAll('.deck-card:not(.is-hidden)'));
  deck.classList.add('is-tabletop');

  if (window.innerWidth <= 760) {
    deck.style.minHeight = 'auto';
    visibleCards.forEach((card, i) => {
      card.style.setProperty('--tilt', `${MOBILE_TILT_PATTERN[i % MOBILE_TILT_PATTERN.length]}deg`);
      card.style.setProperty('--mob-x', `${MOBILE_SHIFT_PATTERN[i % MOBILE_SHIFT_PATTERN.length]}px`);
      card.style.setProperty('--z', String(i + 2));
    });
    return;
  }

  let maxBottom = 560;
  visibleCards.forEach((card, i) => {
    const slot = SCATTER_SLOTS[i % SCATTER_SLOTS.length];
    const block = Math.floor(i / SCATTER_SLOTS.length);
    const baseY = block * 520 + slot.rowOffset;
    const jitterTilt = slot.tilt + (block % 2 === 1 ? -1.4 : 0);

    card.style.setProperty('--tx', slot.left);
    card.style.setProperty('--ty', `${baseY}px`);
    card.style.setProperty('--tilt', `${jitterTilt.toFixed(1)}deg`);
    card.style.setProperty('--z', String(slot.z + block));

    const bottom = baseY + 300;
    if (bottom > maxBottom) maxBottom = bottom;
  });

  deck.style.minHeight = `${maxBottom}px`;
}

function openCredentialModal(idx) {
  const modal = document.getElementById('cred-modal');
  if (!modal || !credentialsData[idx]) return;

  activeCredentialIndex = idx;
  const item = credentialsData[idx];
  const num = item.id || String(idx + 1).padStart(2, '0');
  const verifyHref = item.verifyUrl || '#finale';
  const isExternal = /^https?:\/\//i.test(verifyHref);

  document.getElementById('cred-modal-kicker').textContent = item.category || 'Credential';
  document.getElementById('cred-modal-year').textContent = item.year || '';
  document.getElementById('cred-modal-num').textContent = `No. ${num}`;
  document.getElementById('cred-modal-title').textContent = item.title || '';
  document.getElementById('cred-modal-highlight').textContent = item.highlight || '';
  document.getElementById('cred-modal-details').textContent = item.details || item.note || '';
  document.getElementById('cred-modal-issuer').textContent = item.issuer || '';
  document.getElementById('cred-modal-id').textContent = item.credentialId ? `ID: ${item.credentialId}` : '';

  const skillsWrap = document.getElementById('cred-modal-skills');
  if (skillsWrap) {
    skillsWrap.innerHTML = '';
    if (Array.isArray(item.skills)) {
      item.skills.forEach((s) => {
        const tag = document.createElement('span');
        tag.className = 'modal-skill-tag';
        tag.textContent = s;
        skillsWrap.appendChild(tag);
      });
    }
  }

  const verifyBtn = document.getElementById('cred-modal-verify');
  if (verifyBtn) {
    verifyBtn.href = verifyHref;
    verifyBtn.innerHTML = `${item.verifyLabel || 'Verify'} &nearr;`;
    if (isExternal) {
      verifyBtn.setAttribute('target', '_blank');
      verifyBtn.setAttribute('rel', 'noreferrer');
    } else {
      verifyBtn.removeAttribute('target');
      verifyBtn.removeAttribute('rel');
    }
  }

  // Sync certificate photo showcase inside modal
  const credPhotoKey = `portfolio_photo_cred_${num}`;
  const credPhotoSrc = readStoredPhoto(credPhotoKey) || item.image || '';
  const credPhotoImg = document.getElementById('cred-modal-photo');
  const credPhotoEmpty = document.getElementById('cred-modal-photo-empty');
  const credPhotoRemove = document.getElementById('cred-modal-photo-remove');
  const credPhotoLabel = document.querySelector('label[for="cred-modal-photo-input"]');

  if (credPhotoImg && credPhotoEmpty && credPhotoRemove) {
    if (credPhotoSrc) {
      credPhotoImg.src = credPhotoSrc;
      credPhotoImg.hidden = false;
      credPhotoEmpty.hidden = true;
      credPhotoRemove.hidden = false;
      if (credPhotoLabel) credPhotoLabel.textContent = 'Change Photo';
    } else {
      credPhotoImg.removeAttribute('src');
      credPhotoImg.hidden = true;
      credPhotoEmpty.hidden = false;
      credPhotoRemove.hidden = true;
      if (credPhotoLabel) credPhotoLabel.textContent = '+ Upload Photo';
    }
  }

  modal.hidden = false;
  lenis.stop();
}

function closeCredentialModal() {
  const modal = document.getElementById('cred-modal');
  if (!modal) return;
  modal.hidden = true;
  lenis.start();
}

function renderCredentialsDeck() {
  const deck = document.getElementById('credentials-deck');
  if (!deck || !Array.isArray(credentialsData)) return;

  deck.innerHTML = '';
  credentialsData.forEach((item, idx) => {
    const theme = item.theme || DECK_THEMES[idx % DECK_THEMES.length];
    const num = item.id || String(idx + 1).padStart(2, '0');
    const type = item.type || 'cert';

    const card = document.createElement('article');
    card.className = `deck-card theme-${theme}`;
    card.dataset.credType = type;
    card.dataset.credIndex = String(idx);
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Inspect ${item.title || 'credential'}`);

    card.innerHTML = `
      <div class="deck-top">
        <div class="deck-top-left">
          <span class="deck-dot" aria-hidden="true"></span>
          <span class="mono deck-kicker">${item.category || 'Credential'}</span>
        </div>
        <span class="mono deck-year">${item.year || ''}</span>
      </div>
      <div class="deck-main">
        <div>
          <span class="mono deck-num">No. ${num}</span>
          <h3 class="deck-title">${item.title || ''}</h3>
          <p class="deck-note">${item.note || ''}</p>
        </div>
        ${item.highlight ? `<div class="deck-highlight">${item.highlight}</div>` : ''}
      </div>
      <div class="deck-footer">
        <span class="mono deck-issuer">${item.issuer || ''}</span>
        <span class="mono deck-tap-cue">Inspect &nearr;</span>
      </div>
    `;

    card.addEventListener('click', () => openCredentialModal(idx));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openCredentialModal(idx);
      }
    });

    deck.appendChild(card);

    if (cursorRing) {
      card.addEventListener('mouseenter', () => cursorRing.classList.add('hovered'));
      card.addEventListener('mouseleave', () => cursorRing.classList.remove('hovered'));
    }
  });

  layoutTabletopCards();
}

renderCredentialsDeck();

// Modal controls
document.getElementById('cred-modal-close')?.addEventListener('click', closeCredentialModal);
document.getElementById('cred-modal-backdrop')?.addEventListener('click', closeCredentialModal);
document.getElementById('cred-modal-verify')?.addEventListener('click', () => {
  const href = document.getElementById('cred-modal-verify')?.getAttribute('href') || '';
  if (href.startsWith('#')) closeCredentialModal();
});
document.getElementById('cred-modal-prev')?.addEventListener('click', () => {
  const nextIdx = (activeCredentialIndex - 1 + credentialsData.length) % credentialsData.length;
  openCredentialModal(nextIdx);
});
document.getElementById('cred-modal-next')?.addEventListener('click', () => {
  const nextIdx = (activeCredentialIndex + 1) % credentialsData.length;
  openCredentialModal(nextIdx);
});
window.addEventListener('keydown', (e) => {
  const modal = document.getElementById('cred-modal');
  if (!modal || modal.hidden) return;
  if (e.key === 'Escape') closeCredentialModal();
  if (e.key === 'ArrowLeft') openCredentialModal((activeCredentialIndex - 1 + credentialsData.length) % credentialsData.length);
  if (e.key === 'ArrowRight') openCredentialModal((activeCredentialIndex + 1) % credentialsData.length);
});

window.addEventListener('resize', () => {
  layoutTabletopCards();
});

document.querySelectorAll('#cred-filters .filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#cred-filters .filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const type = btn.dataset.cred;
    document.querySelectorAll('.deck-card').forEach((card) => {
      const match = type === 'all' || card.dataset.credType === type;
      card.classList.toggle('is-hidden', !match);
    });
    layoutTabletopCards();
    setupRedString();
    ScrollTrigger.refresh();
  });
});

// 7b. Delegated Project Photo Upload & Remove (saved in localStorage)
document.addEventListener('change', (e) => {
  const input = e.target;
  if (!(input instanceof HTMLInputElement)) return;
  if (!input.classList.contains('project-photo-input')) return;
  const file = input.files?.[0];
  const projId = input.dataset.projectId;
  if (!file || !projId) return;

  const key = `portfolio_photo_project_${projId}`;
  saveStoredPhoto(key, file, (dataUrl) => {
    const frame = input.closest('.slide-photo-frame');
    if (!frame) return;
    frame.querySelector('.slide-photo-placeholder')?.remove();
    let img = frame.querySelector('.slide-photo-img');
    if (!img) {
      img = document.createElement('img');
      img.className = 'slide-photo-img';
      img.alt = `Project ${projId}`;
      frame.prepend(img);
    }
    img.src = dataUrl;
    const lbl = frame.querySelector(`label[for="project-photo-input-${projId}"]`);
    if (lbl) lbl.textContent = 'Change';
    const rm = frame.querySelector('.project-photo-remove');
    if (rm) rm.hidden = false;
  });
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest?.('.project-photo-remove');
  if (!btn) return;
  const projId = btn.dataset.projectId;
  if (!projId) return;
  removeStoredPhoto(`portfolio_photo_project_${projId}`);
  const item = projectsData.find((p, i) => (p.id || String(i + 1).padStart(2, '0')) === projId);
  const frame = btn.closest('.slide-photo-frame');
  if (!frame) return;
  frame.querySelector('.slide-photo-img')?.remove();
  if (!frame.querySelector('.slide-photo-placeholder')) {
    const ph = document.createElement('div');
    ph.className = 'slide-photo-placeholder';
    ph.innerHTML = `<span class="mono ph-code">${item?.imageCaption || `FIG. ${projId}`}</span><span class="mono ph-hint">Click + Photo below or set "image" in projects.json</span>`;
    frame.prepend(ph);
  }
  const lbl = frame.querySelector(`label[for="project-photo-input-${projId}"]`);
  if (lbl) lbl.textContent = '+ Photo';
  btn.hidden = true;
});

// 7c. Certificate Modal Photo Upload & Remove
document.getElementById('cred-modal-photo-input')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  const item = credentialsData[activeCredentialIndex];
  if (!file || !item) return;
  const num = item.id || String(activeCredentialIndex + 1).padStart(2, '0');
  const key = `portfolio_photo_cred_${num}`;
  saveStoredPhoto(key, file, (dataUrl) => {
    const img = document.getElementById('cred-modal-photo');
    const empty = document.getElementById('cred-modal-photo-empty');
    const rm = document.getElementById('cred-modal-photo-remove');
    const lbl = document.querySelector('label[for="cred-modal-photo-input"]');
    if (img) {
      img.src = dataUrl;
      img.hidden = false;
    }
    if (empty) empty.hidden = true;
    if (rm) rm.hidden = false;
    if (lbl) lbl.textContent = 'Change Photo';
  });
});

document.getElementById('cred-modal-photo-remove')?.addEventListener('click', () => {
  const item = credentialsData[activeCredentialIndex];
  if (!item) return;
  const num = item.id || String(activeCredentialIndex + 1).padStart(2, '0');
  removeStoredPhoto(`portfolio_photo_cred_${num}`);
  const img = document.getElementById('cred-modal-photo');
  const empty = document.getElementById('cred-modal-photo-empty');
  const rm = document.getElementById('cred-modal-photo-remove');
  const lbl = document.querySelector('label[for="cred-modal-photo-input"]');
  if (img) {
    img.removeAttribute('src');
    img.hidden = true;
  }
  if (empty) empty.hidden = false;
  if (rm) rm.hidden = true;
  if (lbl) lbl.textContent = '+ Upload Photo';
});

// 7d. Profile Portrait Photo Detection & Persistent Live Upload
const profileFrame = document.getElementById('profile-portrait-frame');
const profileImg = document.getElementById('profile-photo-img');
const profileInput = document.getElementById('profile-photo-input');

if (profileImg && profileFrame) {
  const storedProfile = readStoredPhoto('portfolio_photo_profile');
  if (storedProfile) profileImg.src = storedProfile;

  const markLoaded = () => profileFrame.classList.add('has-photo');
  const markMissing = () => profileFrame.classList.remove('has-photo');

  profileImg.addEventListener('load', markLoaded);
  profileImg.addEventListener('error', markMissing);
  if (profileImg.complete && profileImg.naturalWidth > 0) markLoaded();
}

if (profileInput && profileImg && profileFrame) {
  profileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    saveStoredPhoto('portfolio_photo_profile', file, (dataUrl) => {
      profileImg.src = dataUrl;
      profileFrame.classList.add('has-photo');
    });
  });
}

// 8. Animated Counter Metrics
document.querySelectorAll('.metric-num').forEach((el) => {
  const target = Number(el.dataset.count || 0);
  ScrollTrigger.create({
    trigger: el,
    start: 'top 88%',
    once: true,
    onEnter: () => {
      const obj = { val: 0 };
      gsap.to(obj, {
        val: target,
        duration: 1.4,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = Math.round(obj.val);
        }
      });
    }
  });
});

// 9. Ambient Butterfly Parallax
gsap.utils.toArray('.butterfly-ambient').forEach((bf, idx) => {
  gsap.to(bf, {
    y: idx % 2 === 0 ? -70 : 70,
    rotation: idx % 2 === 0 ? 4 : -4,
    ease: 'none',
    scrollTrigger: {
      trigger: bf.parentElement,
      start: 'top bottom',
      end: 'bottom top',
      scrub: true
    }
  });
});

// 11. Reveal Animations
gsap.utils.toArray('.reveal-up').forEach((el) => {
  gsap.from(el, {
    y: 42,
    opacity: 0,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: el,
      start: 'top 88%',
      once: true
    }
  });
});

// 12. Live PDF Resume Parser & Website-Themed Renderer (pdfjs-dist)
const resumeBody = document.getElementById('resume-parsed-body');
const resumeStatus = document.getElementById('resume-source-status');
const resumeUploadInput = document.getElementById('resume-upload-input');
const resumeDownloadBtn = document.getElementById('resume-download-btn');

const SECTION_KEYWORDS = /^(ABOUT|CONTACT|LINKS|TECHNICAL SKILLS|SKILLS|EDUCATION|EXPERIENCE|WORK EXPERIENCE|PROJECTS|POSITIONS OF RESPONSIBILITY|CERTIFICATIONS|ACHIEVEMENTS|AWARDS|SUMMARY|PUBLICATIONS|LEADERSHIP)\s*$/i;

function groupItemsByY(items) {
  const sorted = [...items]
    .filter((item) => 'str' in item && item.str.trim() !== '')
    .sort((a, b) => {
      const dy = b.transform[5] - a.transform[5];
      if (Math.abs(dy) > 4) return dy;
      return a.transform[4] - b.transform[4];
    });

  const lines = [];
  let currentLine = '';
  let lastY = null;

  for (const item of sorted) {
    const y = item.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 4.5) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = item.str;
    } else {
      currentLine += (currentLine && item.str ? ' ' : '') + item.str;
    }
    lastY = y;
  }
  if (currentLine.trim()) lines.push(currentLine.trim());
  return lines;
}

function renderParsedResumeLines(lines) {
  if (!resumeBody) return;
  resumeBody.innerHTML = '';

  const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
  if (cleanLines.length === 0) {
    resumeBody.innerHTML = '<p class="mono muted-note">No selectable text found in this PDF.</p>';
    return;
  }

  // Detect name/header lines before first section heading
  const headerBlock = document.createElement('div');
  headerBlock.className = 'resume-header-block';

  const nameEl = document.createElement('div');
  nameEl.className = 'resume-name-line';
  nameEl.textContent = cleanLines[0];
  headerBlock.appendChild(nameEl);

  let idx = 1;
  if (cleanLines[1] && !SECTION_KEYWORDS.test(cleanLines[1])) {
    const contactEl = document.createElement('div');
    contactEl.className = 'resume-contact-line';
    contactEl.textContent = cleanLines[1];
    headerBlock.appendChild(contactEl);
    idx = 2;
  }
  resumeBody.appendChild(headerBlock);

  let currentHeading = 'OVERVIEW';
  let currentLines = [];

  const flushSection = () => {
    if (currentLines.length === 0) return;
    const sec = document.createElement('div');
    sec.className = 'resume-sec-block';

    const h = document.createElement('div');
    h.className = 'resume-sec-heading';
    h.textContent = currentHeading;

    const list = document.createElement('div');
    list.className = 'resume-sec-lines';

    currentLines.forEach((line) => {
      const p = document.createElement('p');
      const isBullet = /^[-•▸*]/.test(line);
      p.className = `resume-line${isBullet ? ' is-bullet' : ''}`;
      p.textContent = line;
      list.appendChild(p);
    });

    sec.appendChild(h);
    sec.appendChild(list);
    resumeBody.appendChild(sec);
    currentLines = [];
  };

  for (let i = idx; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    if (SECTION_KEYWORDS.test(line) && line.length < 48) {
      flushSection();
      currentHeading = line.toUpperCase();
    } else {
      currentLines.push(line);
    }
  }
  flushSection();
}

async function parsePdfToResumeUI(source, labelText) {
  try {
    let pdfInput = source;
    if (typeof source === 'string') {
      const resp = await fetch(source, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ${source}`);
      const buffer = await resp.arrayBuffer();
      pdfInput = { data: new Uint8Array(buffer) };
    }

    const loadingTask = pdfjsLib.getDocument(pdfInput);
    const pdf = await loadingTask.promise;

    const leftColLines = [];
    const rightColLines = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      const splitX = viewport.width * 0.31;

      const leftItems = [];
      const rightItems = [];
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        if (item.transform[4] < splitX) {
          leftItems.push(item);
        } else {
          rightItems.push(item);
        }
      }

      // If it's a 2-column resume (like Swapnil's PDF), keep columns cleanly separated
      if (leftItems.length > 0 && rightItems.length > 0) {
        leftColLines.push(...groupItemsByY(leftItems));
        rightColLines.push(...groupItemsByY(rightItems));
      } else {
        rightColLines.push(...groupItemsByY(textContent.items));
      }
    }

    const combinedLines =
      leftColLines.length > 0 ? [...leftColLines, ...rightColLines] : rightColLines;

    renderParsedResumeLines(combinedLines);
    if (resumeStatus) {
      resumeStatus.textContent = `Loaded from ${labelText}`;
    }
    setupRedString();
    ScrollTrigger.refresh();
  } catch (err) {
    console.error('Resume PDF load/parse error:', err);
    if (resumeStatus) {
      resumeStatus.textContent = `Preview unavailable — download ${labelText}`;
    }
    if (resumeBody) {
      resumeBody.innerHTML =
        '<p class="mono muted-note">Could not parse PDF preview in this browser. Click Download PDF &nearr; above to view the real file.</p>';
    }
  }
}

if (resumeUploadInput) {
  resumeUploadInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const arrayBuffer = await file.arrayBuffer();
    const blobUrl = URL.createObjectURL(file);
    if (resumeDownloadBtn) {
      resumeDownloadBtn.href = blobUrl;
      resumeDownloadBtn.download = file.name;
    }
    if (cvOpenBtn) {
      cvOpenBtn.href = blobUrl;
    }
    if (cvGrid) cvGrid.hidden = true;
    if (resumeBody) resumeBody.hidden = false;
    await parsePdfToResumeUI({ data: arrayBuffer }, file.name.toUpperCase());
  });
}

// 13. Smooth Connecting Hands Scroll-Triggered Frame Sequence (68 PNG frames, zero overlap)
const handsCanvasEl = document.getElementById('hands-canvas');
const handsCtx = handsCanvasEl ? handsCanvasEl.getContext('2d', { alpha: false }) : null;
const TOTAL_HANDS_FRAMES = 68;
const handsFrames = [];
const handsState = { index: 0, target: 0, lastDrawn: -1 };

function renderHandsFrame(idx, force = false) {
  if (!handsCanvasEl || !handsCtx) return;
  const clamped = Math.max(0, Math.min(TOTAL_HANDS_FRAMES - 1, Math.round(idx)));
  if (!force && clamped === handsState.lastDrawn) return;

  const img = handsFrames[clamped];
  if (!img || !img.complete || img.naturalWidth === 0) return;

  drawImageCover(handsCtx, img, handsCanvasEl.width, handsCanvasEl.height, '#000000');
  handsState.lastDrawn = clamped;
}

// Unified silky-smooth frame-damping ticker (updates ONLY when integer frame changes)
gsap.ticker.add(() => {
  if (Math.abs(frameState.target - frameState.index) > 0.01) {
    frameState.index += (frameState.target - frameState.index) * 0.14;
    renderHeroFrame(frameState.index);
  }
  if (Math.abs(handsState.target - handsState.index) > 0.01) {
    handsState.index += (handsState.target - handsState.index) * 0.14;
    renderHandsFrame(handsState.index);
  }
});

function setupHandsFinale() {
  const aura = document.getElementById('hands-clasp-aura');
  const claspBadge = document.getElementById('clasp-badge');

  if (!handsCanvasEl) return;

  sizeCanvas(handsCanvasEl);
  preloadSequence('/media/Connecting_Hands', TOTAL_HANDS_FRAMES, handsFrames, () => {
    sizeCanvas(handsCanvasEl);
    renderHandsFrame(0, true);
  });

  ScrollTrigger.create({
    trigger: '#hands-stage',
    start: 'top 90%',
    end: 'center 32%',
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      handsState.target = p * (TOTAL_HANDS_FRAMES - 1);

      if (aura) {
        const glow = p <= 0.45 ? 0 : Math.min(1, (p - 0.45) / 0.45);
        aura.style.opacity = (glow * 0.9).toFixed(3);
      }
      if (claspBadge) {
        claspBadge.classList.toggle('active', p > 0.85);
      }
    },
    onRefresh: () => {
      sizeCanvas(handsCanvasEl);
      renderHandsFrame(handsState.index, true);
    }
  });
}

// 12b. Executive Resume Sheet Tabs + Live Custom PDF Upload Preview
const cvGrid = document.getElementById('cv-grid');
const cvOpenBtn = document.getElementById('resume-open-btn');

document.querySelectorAll('#cv-tabs .filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#cv-tabs .filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const mode = btn.dataset.cvTab;
    if (!cvGrid) return;
    cvGrid.hidden = false;
    if (resumeBody) resumeBody.hidden = true;
    cvGrid.classList.remove('mode-work', 'mode-profile');
    if (mode === 'work') cvGrid.classList.add('mode-work');
    if (mode === 'profile') cvGrid.classList.add('mode-profile');
    setupRedString();
    ScrollTrigger.refresh();
  });
});

function setupResumeBookAnimation() {
  // Executive CV sheet is now immediately visible with subtle entrance reveal
  const sheet = document.getElementById('cv-sheet');
  if (!sheet) return;
  gsap.fromTo(
    sheet,
    { opacity: 0.85, y: 24 },
    {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: sheet,
        start: 'top 90%',
        once: true
      }
    }
  );
}

// 14. Ambient 'Your Name' (Kimi no Na wa) Starfield & Tiamat Comet Streak Canvas
function setupCometSky() {
  const canvas = document.getElementById('comet-sky-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 0;
  let h = 0;
  const stars = [];
  const comets = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stars.length = 0;
    const count = Math.min(95, Math.floor((w * h) / 14500));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.02,
        tint: i % 9 === 0 ? '212, 82, 86' : '230, 228, 223'
      });
    }
  };

  const spawnComet = () => {
    const isSplit = Math.random() > 0.35;
    comets.push({
      x: Math.random() * w * 0.45 - 60,
      y: Math.random() * h * 0.35 - 40,
      vx: 3.4 + Math.random() * 2.2,
      vy: 1.55 + Math.random() * 1.1,
      len: 170 + Math.random() * 150,
      life: 0,
      maxLife: 115 + Math.random() * 65,
      split: isSplit
    });
  };

  resize();
  window.addEventListener('resize', resize);
  spawnComet();

  let tick = 0;
  const render = () => {
    tick++;
    ctx.clearRect(0, 0, w, h);

    // Subtle twinkling starlight
    for (const s of stars) {
      const twinkle = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(tick * s.speed + s.phase));
      ctx.fillStyle = `rgba(${s.tint}, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spawn a gentle Tiamat-style shooting comet every few seconds
    if (tick % 320 === 0 && comets.length < 2) spawnComet();

    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.x += c.vx;
      c.y += c.vy;
      c.life++;

      const alpha =
        c.life < 18 ? c.life / 18 : Math.max(0, 1 - (c.life - 18) / (c.maxLife - 18));

      const tailX = c.x - (c.vx / Math.hypot(c.vx, c.vy)) * c.len;
      const tailY = c.y - (c.vy / Math.hypot(c.vx, c.vy)) * c.len;

      // Primary paper-white → crimson comet tail (strictly hero frame palette)
      const grad = ctx.createLinearGradient(c.x, c.y, tailX, tailY);
      grad.addColorStop(0, `rgba(235, 233, 228, ${(alpha * 0.65).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(196, 194, 188, ${(alpha * 0.34).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(196, 30, 36, ${(alpha * 0.16).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(196, 30, 36, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      // Secondary delicate crimson fragment
      if (c.split) {
        const fragGrad = ctx.createLinearGradient(c.x - 16, c.y + 12, tailX - 24, tailY + 26);
        fragGrad.addColorStop(0, `rgba(220, 96, 98, ${(alpha * 0.42).toFixed(3)})`);
        fragGrad.addColorStop(0.55, `rgba(196, 30, 36, ${(alpha * 0.18).toFixed(3)})`);
        fragGrad.addColorStop(1, 'rgba(196, 30, 36, 0)');
        ctx.strokeStyle = fragGrad;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(c.x - 16, c.y + 12);
        ctx.lineTo(tailX - 24, tailY + 26);
        ctx.stroke();
      }

      if (c.life >= c.maxLife || c.x > w + 200 || c.y > h + 200) {
        comets.splice(i, 1);
      }
    }

    requestAnimationFrame(render);
  };
  render();
}

// Initialize everything on load
window.addEventListener('load', () => {
  setupCometSky();
  setupHeroVideoScrub();
  setupHorizontalWork();
  setupHandsFinale();
  setupResumeBookAnimation();
  setupRedString();
  ScrollTrigger.refresh();
});

let resizeTimer;
let lastResizeWidth = window.innerWidth;
window.addEventListener('resize', () => {
  const widthChanged = Math.abs(window.innerWidth - lastResizeWidth) > 12;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    // Ignore mobile browser URL-bar height-only changes to avoid mid-scroll jumps
    if (!widthChanged && window.innerWidth <= 900) return;
    lastResizeWidth = window.innerWidth;
    sizeCanvas(heroCanvas);
    sizeCanvas(handsCanvasEl);
    renderHeroFrame(frameState.index, true);
    renderHandsFrame(handsState.index, true);
    setupHorizontalWork();
    setupResumeBookAnimation();
    setupRedString();
    ScrollTrigger.refresh();
  }, 180);
});
