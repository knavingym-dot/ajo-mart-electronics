import type { SeedProductInput } from '../data/catalogHelpers.ts';

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  if (a.length !== 6 || b.length !== 6) return hexA;
  const r = Math.round(parseInt(a.slice(0, 2), 16) * (1 - t) + parseInt(b.slice(0, 2), 16) * t);
  const g = Math.round(parseInt(a.slice(2, 4), 16) * (1 - t) + parseInt(b.slice(2, 4), 16) * t);
  const bl = Math.round(parseInt(a.slice(4, 6), 16) * (1 - t) + parseInt(b.slice(4, 6), 16) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function renderWallpaper(
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  c1: string,
  c2: string,
  seed: number,
  clipId: string,
): string {
  const variant = seed % 4;
  const waveOffset = (seed % 26) - 13;
  const warmTint = mixHex(c2, '#FFFFFF', 0.35);
  const deepTint = shadeHex(c1, 0.45);
  const cx1 = x + w * (0.28 + ((seed % 30) / 100));
  const cy1 = y + h * (0.32 + (((seed >> 4) % 25) / 100));
  const cx2 = x + w * (0.72 - (((seed >> 8) % 25) / 100));
  const cy2 = y + h * (0.68 - (((seed >> 12) % 20) / 100));

  let art = '';
  if (variant === 0) {
    art = `
      <ellipse cx="${cx1}" cy="${cy1}" rx="${w * 0.55}" ry="${h * 0.42}" fill="${c2}" opacity="0.58"/>
      <ellipse cx="${cx2}" cy="${cy2}" rx="${w * 0.45}" ry="${h * 0.35}" fill="${warmTint}" opacity="0.34"/>
      <path d="M${x - 10} ${y + h * 0.62 + waveOffset} C${x + w * 0.3} ${y + h * 0.38}, ${x + w * 0.7} ${y + h * 0.82}, ${x + w + 10} ${y + h * 0.48}" fill="none" stroke="${warmTint}" stroke-width="${Math.max(4, w * 0.06)}" stroke-opacity="0.35"/>
      <path d="M${x - 10} ${y + h * 0.72 + waveOffset} C${x + w * 0.35} ${y + h * 0.52}, ${x + w * 0.65} ${y + h * 0.9}, ${x + w + 10} ${y + h * 0.58}" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-opacity="0.45"/>
    `;
  } else if (variant === 1) {
    art = `
      <circle cx="${cx1}" cy="${cy1}" r="${Math.min(w, h) * 0.42}" fill="${c2}" opacity="0.45"/>
      <circle cx="${cx1}" cy="${cy1}" r="${Math.min(w, h) * 0.28}" fill="${warmTint}" opacity="0.38"/>
      <circle cx="${cx2}" cy="${cy2}" r="${Math.min(w, h) * 0.24}" fill="#38BDF8" opacity="0.28"/>
      <path d="M${x} ${y + h * 0.8} Q${x + w * 0.5} ${y + h * 0.38 + waveOffset} ${x + w} ${y + h * 0.72} L${x + w} ${y + h} L${x} ${y + h} Z" fill="${deepTint}" opacity="0.55"/>
    `;
  } else if (variant === 2) {
    art = `
      <polygon points="${x},${y + h} ${x + w * 0.48},${y + h * 0.28} ${x + w},${y + h * 0.65} ${x + w},${y + h}" fill="${c2}" opacity="0.42"/>
      <polygon points="${x},${y + h * 0.55} ${x + w * 0.7},${y + h * 0.18} ${x + w},${y + h * 0.5}" fill="${warmTint}" opacity="0.22"/>
      <ellipse cx="${x + w * 0.5}" cy="${y + h * 0.42}" rx="${w * 0.36}" ry="${h * 0.24}" fill="#FFFFFF" opacity="0.16"/>
    `;
  } else {
    art = `
      <ellipse cx="${x + w * 0.5}" cy="${y + h * 0.48}" rx="${w * 0.46}" ry="${h * 0.34}" fill="${c2}" opacity="0.46"/>
      <path d="M${x} ${y + h * 0.35} Q${x + w * 0.5} ${y + h * 0.68} ${x + w} ${y + h * 0.28}" fill="none" stroke="#FFFFFF" stroke-width="${Math.max(2, w * 0.03)}" stroke-opacity="0.26"/>
      <path d="M${x} ${y + h * 0.44} Q${x + w * 0.5} ${y + h * 0.78} ${x + w} ${y + h * 0.38}" fill="none" stroke="${warmTint}" stroke-width="${Math.max(3, w * 0.04)}" stroke-opacity="0.34"/>
    `;
  }

  return `
    <defs>
      <clipPath id="${clipId}">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>
      </clipPath>
    </defs>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#screenGrad)"/>
    <g clip-path="url(#${clipId})">
      ${art}
    </g>
  `;
}

function renderSpeakerMesh(x: number, y: number, w: number, h: number, cols: number, rows: number): string {
  const dots: string[] = [];
  const dx = w / (cols + 1);
  const dy = h / (rows + 1);
  for (let r = 1; r <= rows; r += 1) {
    for (let c = 1; c <= cols; c += 1) {
      dots.push(`<circle cx="${(x + c * dx).toFixed(1)}" cy="${(y + r * dy).toFixed(1)}" r="1.2" fill="rgba(255,255,255,0.14)"/>`);
    }
  }
  return dots.join('');
}

function renderKeyRows(x: number, y: number, w: number, h: number, rows: number, cols: number, accentHex: string): string {
  const rects: string[] = [];
  const padX = 2.5;
  const padY = 2.5;
  const keyW = (w - padX * (cols + 1)) / cols;
  const keyH = (h - padY * (rows + 1)) / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const kx = x + padX + c * (keyW + padX);
      const ky = y + padY + r * (keyH + padY);
      const isHighlight = (r === 0 && c === 0) || (r === rows - 1 && c === cols - 1);
      const fill = isHighlight ? accentHex : r === rows - 1 && c >= 3 && c <= cols - 4 ? '#334155' : '#1E293B';
      if (r === rows - 1 && c > 3 && c <= cols - 4) continue;
      const actualW = r === rows - 1 && c === 3 ? keyW * (cols - 7) + padX * (cols - 8) : keyW;
      rects.push(`<rect x="${kx.toFixed(1)}" y="${ky.toFixed(1)}" width="${actualW.toFixed(1)}" height="${keyH.toFixed(1)}" rx="1.6" fill="${fill}" stroke="rgba(255,255,255,0.09)" stroke-width="0.5"/>`);
    }
  }
  return rects.join('');
}

function renderLensAssembly(cx: number, cy: number, radius: number, accentHex: string): string {
  return `
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#lensRing)" stroke="rgba(255,255,255,0.22)" stroke-width="0.9"/>
    <circle cx="${cx}" cy="${cy}" r="${(radius * 0.78).toFixed(1)}" fill="#070B14" stroke="${accentHex}" stroke-width="0.7" stroke-opacity="0.5"/>
    <circle cx="${cx}" cy="${cy}" r="${(radius * 0.56).toFixed(1)}" fill="url(#lensGlass)"/>
    <circle cx="${(cx - radius * 0.22).toFixed(1)}" cy="${(cy - radius * 0.22).toFixed(1)}" r="${(radius * 0.16).toFixed(1)}" fill="rgba(255,255,255,0.62)"/>
    <circle cx="${(cx + radius * 0.18).toFixed(1)}" cy="${(cy + radius * 0.18).toFixed(1)}" r="${(radius * 0.08).toFixed(1)}" fill="#38BDF8" opacity="0.55"/>
  `;
}

function renderShapeArtwork(p: SeedProductInput, seed: number): string {
  const c1 = p.primaryHex;
  const c2 = p.accentHex;
  const cLight = shadeHex(c1, 1.32);
  const cDark = shadeHex(c1, 0.7);
  const clipId = `clip_${seed}`;

  switch (p.svgShape) {
    case 'phone': {
      const camLayout = seed % 3;
      const rearModules =
        camLayout === 0
          ? `
            <rect x="262" y="72" width="44" height="58" rx="11" fill="#0B1120" stroke="rgba(255,255,255,0.2)" stroke-width="0.9"/>
            ${renderLensAssembly(275, 88, 9, c2)}
            ${renderLensAssembly(275, 113, 9, c2)}
            ${renderLensAssembly(294, 100, 7.5, c2)}
            <circle cx="294" cy="83" r="2.8" fill="#FEF3C7"/>
          `
          : camLayout === 1
            ? `
              <rect x="255" y="74" width="60" height="28" rx="9" fill="#0B1120" stroke="rgba(255,255,255,0.22)" stroke-width="0.9"/>
              ${renderLensAssembly(269, 88, 8, c2)}
              ${renderLensAssembly(288, 88, 8, c2)}
              ${renderLensAssembly(304, 88, 6, c2)}
            `
            : `
              <circle cx="285" cy="98" r="24" fill="#070B14" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
              ${renderLensAssembly(276, 91, 7.5, c2)}
              ${renderLensAssembly(294, 91, 7.5, c2)}
              ${renderLensAssembly(285, 108, 7.5, c2)}
            `;
      return `
        <g filter="url(#studioShadow)">
          <rect x="249" y="60" width="72" height="178" rx="16" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1"/>
          <rect x="253" y="64" width="64" height="170" rx="13" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="1"/>
          ${rearModules}
        </g>
        <g filter="url(#studioShadow)">
          <rect x="122" y="32" width="128" height="232" rx="22" fill="url(#metalRim)"/>
          <rect x="124" y="34" width="124" height="228" rx="20" fill="#05080F"/>
          ${renderWallpaper(129, 39, 114, 218, 16, c1, c2, seed, clipId)}
          <path d="M129 39 L243 39 L243 116 Q186 142 129 170 Z" fill="url(#glassGlare)"/>
          <rect x="167" y="45" width="38" height="9" rx="4.5" fill="#05080F"/>
          <circle cx="195" cy="49.5" r="2.2" fill="#1D4ED8"/>
          <rect x="166" y="246" width="40" height="3.2" rx="1.6" fill="rgba(255,255,255,0.72)"/>
        </g>
      `;
    }
    case 'laptop':
      return `
        <g filter="url(#studioShadow)">
          <rect x="76" y="42" width="248" height="154" rx="12" fill="url(#metalRim)"/>
          <rect x="78" y="44" width="244" height="150" rx="10" fill="url(#bodyGrad)"/>
          <rect x="85" y="50" width="230" height="138" rx="5" fill="#05080F"/>
          ${renderWallpaper(89, 54, 222, 130, 3, c1, c2, seed, clipId)}
          <path d="M89 54 L311 54 L311 118 Q200 140 89 166 Z" fill="url(#glassGlare)"/>
          <circle cx="200" cy="49.5" r="2.1" fill="#334155"/>
          <path d="M52 197 L348 197 L368 230 Q370 237 358 237 L42 237 Q30 237 32 230 Z" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.22)" stroke-width="0.9"/>
          <path d="M34 231 L366 231 L364 236 Q360 239 354 239 L46 239 Q40 239 36 236 Z" fill="${cDark}"/>
          <rect x="92" y="201" width="216" height="22" rx="2.5" fill="#090D16"/>
          ${renderKeyRows(93, 202, 214, 20, 3, 14, c2)}
          <rect x="160" y="225" width="80" height="9" rx="2.5" fill="rgba(15,23,42,0.16)" stroke="rgba(255,255,255,0.35)" stroke-width="0.7"/>
          <rect x="182" y="197" width="36" height="3" rx="1.5" fill="#475569"/>
        </g>
      `;
    case 'desktop':
      return `
        <g filter="url(#studioShadow)">
          <path d="M180 198 L220 198 L228 242 L172 242 Z" fill="url(#metalDeck)"/>
          <rect x="148" y="240" width="104" height="6" rx="3" fill="${cDark}"/>
          <rect x="68" y="34" width="264" height="168" rx="10" fill="url(#bodyGrad)"/>
          <rect x="74" y="40" width="252" height="136" rx="4" fill="#05080F"/>
          ${renderWallpaper(75, 41, 250, 134, 3, c1, c2, seed, clipId)}
          <rect x="74" y="176" width="252" height="20" fill="${cLight}"/>
          <path d="M75 41 L325 41 L325 112 Q190 126 75 152 Z" fill="url(#glassGlare)"/>
          <rect x="162" y="164" width="76" height="7" rx="3.5" fill="rgba(255,255,255,0.28)"/>
        </g>
      `;
    case 'tv':
      return `
        <g filter="url(#studioShadow)">
          <rect x="186" y="218" width="28" height="24" fill="#1E293B"/>
          <rect x="128" y="240" width="144" height="6" rx="3" fill="url(#metalDeck)"/>
          <rect x="38" y="40" width="324" height="182" rx="4" fill="url(#metalRim)"/>
          <rect x="41" y="43" width="318" height="176" rx="2.5" fill="#05080F"/>
          ${renderWallpaper(45, 47, 310, 168, 1.5, c1, c2, seed, clipId)}
          <path d="M45 47 L355 47 L355 115 Q195 142 45 168 Z" fill="url(#glassGlare)"/>
          <rect x="193" y="219" width="14" height="2.8" rx="1.4" fill="${c2}"/>
        </g>
      `;
    case 'projector':
      return `
        <g filter="url(#studioShadow)">
          <rect x="68" y="92" width="264" height="118" rx="18" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
          <rect x="74" y="98" width="252" height="10" rx="5" fill="rgba(255,255,255,0.14)"/>
          <circle cx="148" cy="152" r="44" fill="#0F172A" stroke="url(#metalDeck)" stroke-width="5"/>
          ${renderLensAssembly(148, 152, 33, c2)}
          ${renderSpeakerMesh(214, 118, 94, 68, 11, 7)}
        </g>
      `;
    case 'headphones':
      return `
        <g filter="url(#studioShadow)">
          <path d="M112 162 C112 62, 288 62, 288 162" fill="none" stroke="url(#bodyGrad)" stroke-width="18" stroke-linecap="round"/>
          <path d="M112 162 C112 62, 288 62, 288 162" fill="none" stroke="rgba(255,255,255,0.26)" stroke-width="4" stroke-linecap="round"/>
          <rect x="84" y="138" width="48" height="92" rx="22" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
          <rect x="118" y="146" width="16" height="76" rx="8" fill="#090D16"/>
          <rect x="268" y="138" width="48" height="92" rx="22" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
          <rect x="266" y="146" width="16" height="76" rx="8" fill="#090D16"/>
          <ellipse cx="104" cy="184" rx="14" ry="24" fill="${cDark}" stroke="${c2}" stroke-width="1.5"/>
          <ellipse cx="296" cy="184" rx="14" ry="24" fill="${cDark}" stroke="${c2}" stroke-width="1.5"/>
          <rect x="103" y="132" width="10" height="12" rx="2" fill="url(#metalDeck)"/>
          <rect x="287" y="132" width="10" height="12" rx="2" fill="url(#metalDeck)"/>
        </g>
      `;
    case 'earbuds':
      return `
        <g filter="url(#studioShadow)">
          <rect x="122" y="82" width="156" height="140" rx="38" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.34)" stroke-width="1.4"/>
          <line x1="122" y1="142" x2="278" y2="142" stroke="rgba(15,23,42,0.26)" stroke-width="2"/>
          <circle cx="170" cy="116" r="19" fill="#090D16"/>
          <circle cx="230" cy="116" r="19" fill="#090D16"/>
          <circle cx="170" cy="116" r="9" fill="${c2}" opacity="0.35"/>
          <circle cx="230" cy="116" r="9" fill="${c2}" opacity="0.35"/>
          <rect x="164" y="128" width="12" height="34" rx="6" fill="url(#metalDeck)"/>
          <rect x="224" y="128" width="12" height="34" rx="6" fill="url(#metalDeck)"/>
          <circle cx="200" cy="178" r="3.8" fill="#22C55E"/>
        </g>
      `;
    case 'speaker':
      return `
        <g filter="url(#studioShadow)">
          <rect x="78" y="76" width="244" height="148" rx="24" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.4"/>
          <rect x="92" y="90" width="216" height="120" rx="16" fill="#080D17"/>
          ${renderSpeakerMesh(94, 92, 212, 116, 18, 9)}
          <circle cx="152" cy="150" r="40" fill="url(#lensRing)" stroke="${c2}" stroke-width="2"/>
          <circle cx="152" cy="150" r="16" fill="${cDark}"/>
          <circle cx="248" cy="150" r="40" fill="url(#lensRing)" stroke="${c2}" stroke-width="2"/>
          <circle cx="248" cy="150" r="16" fill="${cDark}"/>
          <rect x="176" y="74" width="48" height="8" rx="4" fill="url(#metalDeck)"/>
        </g>
      `;
    case 'soundbar':
      return `
        <g filter="url(#studioShadow)">
          <rect x="34" y="114" width="332" height="68" rx="16" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <rect x="48" y="126" width="304" height="44" rx="8" fill="#070B14"/>
          ${renderSpeakerMesh(52, 128, 296, 40, 26, 4)}
          <circle cx="200" cy="120" r="2.8" fill="${c2}"/>
        </g>
      `;
    case 'watch':
      return `
        <g filter="url(#studioShadow)">
          <path d="M168 30 L232 30 L226 84 L174 84 Z" fill="url(#darkStrap)"/>
          <path d="M174 216 L226 216 L232 270 L168 270 Z" fill="url(#darkStrap)"/>
          <rect x="257" y="120" width="10" height="24" rx="4" fill="url(#metalDeck)"/>
          <rect x="257" y="156" width="7" height="18" rx="3" fill="url(#metalDeck)"/>
          <rect x="138" y="74" width="124" height="152" rx="34" fill="url(#metalDeck)" stroke="rgba(255,255,255,0.38)" stroke-width="1.4"/>
          <rect x="148" y="84" width="104" height="132" rx="26" fill="#05080F"/>
          ${renderWallpaper(154, 90, 92, 120, 22, c1, c2, seed, clipId)}
          <circle cx="200" cy="150" r="34" fill="none" stroke="${c2}" stroke-width="5" stroke-dasharray="155 40" stroke-linecap="round"/>
          <circle cx="200" cy="150" r="24" fill="none" stroke="#10B981" stroke-width="4" stroke-dasharray="110 40" stroke-linecap="round"/>
          <path d="M200 150 L200 132 M200 150 L214 158" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M154 90 L246 90 L246 135 Q195 148 154 162 Z" fill="url(#glassGlare)"/>
        </g>
      `;
    case 'band':
      return `
        <g filter="url(#studioShadow)">
          <rect x="174" y="28" width="52" height="244" rx="22" fill="url(#darkStrap)"/>
          <rect x="164" y="72" width="72" height="156" rx="24" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.3)" stroke-width="1.2"/>
          <rect x="172" y="84" width="56" height="132" rx="16" fill="#05080F"/>
          ${renderWallpaper(174, 86, 52, 128, 14, c1, c2, seed, clipId)}
          <path d="M184 152 L194 136 L204 162 L214 128" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M172 84 L228 84 L228 134 Q200 144 172 154 Z" fill="url(#glassGlare)"/>
        </g>
      `;
    case 'camera':
      return `
        <g filter="url(#studioShadow)">
          <rect x="78" y="80" width="244" height="154" rx="16" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <path d="M144 80 L162 54 L238 54 L256 80 Z" fill="url(#bodyGrad)"/>
          <rect x="86" y="96" width="38" height="122" rx="8" fill="#0B1120"/>
          <circle cx="212" cy="158" r="58" fill="url(#metalDeck)"/>
          ${renderLensAssembly(212, 158, 50, c2)}
          <circle cx="114" cy="108" r="6" fill="${c2}"/>
          <rect x="276" y="72" width="24" height="8" rx="3" fill="url(#metalDeck)"/>
        </g>
      `;
    case 'lens':
      return `
        <g filter="url(#studioShadow)">
          <rect x="128" y="42" width="144" height="214" rx="18" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <rect x="128" y="72" width="144" height="44" fill="#090D16" opacity="0.72"/>
          <line x1="128" y1="68" x2="272" y2="68" stroke="${c2}" stroke-width="3"/>
          <rect x="136" y="134" width="128" height="24" rx="4" fill="rgba(255,255,255,0.08)"/>
          <ellipse cx="200" cy="48" rx="68" ry="12" fill="url(#lensGlass)" stroke="url(#metalDeck)" stroke-width="4"/>
          <ellipse cx="182" cy="46" rx="18" ry="4" fill="rgba(255,255,255,0.5)"/>
          <rect x="142" y="246" width="116" height="12" rx="4" fill="url(#metalDeck)"/>
        </g>
      `;
    case 'actioncam':
      return `
        <g filter="url(#studioShadow)">
          <rect x="108" y="70" width="184" height="158" rx="22" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.3"/>
          ${renderLensAssembly(162, 134, 40, c2)}
          ${renderWallpaper(218, 96, 52, 52, 8, c1, c2, seed, clipId)}
          <circle cx="244" cy="188" r="10.5" fill="${c2}" stroke="#FFFFFF" stroke-width="1.2"/>
        </g>
      `;
    case 'drone':
      return `
        <g filter="url(#studioShadow)">
          <line x1="84" y1="84" x2="316" y2="216" stroke="url(#metalDeck)" stroke-width="11" stroke-linecap="round"/>
          <line x1="316" y1="84" x2="84" y2="216" stroke="url(#metalDeck)" stroke-width="11" stroke-linecap="round"/>
          <circle cx="84" cy="84" r="36" fill="rgba(148,163,184,0.14)" stroke="${c2}" stroke-width="2" stroke-dasharray="9 4"/>
          <circle cx="316" cy="84" r="36" fill="rgba(148,163,184,0.14)" stroke="${c2}" stroke-width="2" stroke-dasharray="9 4"/>
          <circle cx="84" cy="216" r="36" fill="rgba(148,163,184,0.14)" stroke="${c2}" stroke-width="2" stroke-dasharray="9 4"/>
          <circle cx="316" cy="216" r="36" fill="rgba(148,163,184,0.14)" stroke="${c2}" stroke-width="2" stroke-dasharray="9 4"/>
          <rect x="164" y="98" width="72" height="104" rx="26" fill="url(#metalDeck)" stroke="rgba(255,255,255,0.4)" stroke-width="1.2"/>
          ${renderLensAssembly(200, 186, 17, c2)}
        </g>
      `;
    case 'tablet':
      return `
        <g filter="url(#studioShadow)">
          <rect x="70" y="44" width="252" height="208" rx="16" fill="url(#metalRim)"/>
          <rect x="72" y="46" width="248" height="204" rx="14" fill="url(#bodyGrad)"/>
          <rect x="80" y="54" width="232" height="188" rx="8" fill="#05080F"/>
          ${renderWallpaper(84, 58, 224, 180, 5, c1, c2, seed, clipId)}
          <path d="M84 58 L308 58 L308 135 Q196 155 84 178 Z" fill="url(#glassGlare)"/>
          <rect x="334" y="62" width="11" height="172" rx="5.5" fill="url(#metalDeck)"/>
        </g>
      `;
    case 'ereader':
      return `
        <g filter="url(#studioShadow)">
          <rect x="112" y="38" width="176" height="222" rx="14" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
          <rect x="126" y="54" width="148" height="184" rx="5" fill="#F8FAFC"/>
          <line x1="144" y1="82" x2="256" y2="82" stroke="#1E293B" stroke-width="3.5"/>
          <line x1="144" y1="104" x2="246" y2="104" stroke="#64748B" stroke-width="2.2"/>
          <line x1="144" y1="120" x2="252" y2="120" stroke="#64748B" stroke-width="2.2"/>
          <line x1="144" y1="136" x2="232" y2="136" stroke="#64748B" stroke-width="2.2"/>
          <line x1="144" y1="152" x2="248" y2="152" stroke="#64748B" stroke-width="2.2"/>
          <line x1="144" y1="168" x2="238" y2="168" stroke="#64748B" stroke-width="2.2"/>
        </g>
      `;
    case 'console':
      return `
        <g filter="url(#studioShadow)">
          <rect x="124" y="38" width="152" height="222" rx="12" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <rect x="148" y="54" width="104" height="190" rx="5" fill="#070B14"/>
          <line x1="200" y1="54" x2="200" y2="244" stroke="${c2}" stroke-width="3.5"/>
          <circle cx="200" cy="224" r="6" fill="${c2}"/>
        </g>
      `;
    case 'handheld':
      return `
        <g filter="url(#studioShadow)">
          <rect x="60" y="84" width="280" height="130" rx="30" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.4"/>
          ${renderWallpaper(110, 96, 180, 106, 8, c1, c2, seed, clipId)}
          <path d="M110 96 L290 96 L290 144 Q200 156 110 172 Z" fill="url(#glassGlare)"/>
          <circle cx="85" cy="130" r="11" fill="#0F172A" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
          <circle cx="315" cy="166" r="11" fill="#0F172A" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
          <circle cx="315" cy="126" r="5" fill="${c2}"/>
        </g>
      `;
    case 'controller':
      return `
        <g filter="url(#studioShadow)">
          <path d="M104 106 Q116 86 154 96 L246 96 Q284 86 296 106 L316 196 Q320 226 294 232 Q274 234 256 194 L144 194 Q126 234 106 232 Q80 226 84 196 Z" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
          <rect x="174" y="102" width="52" height="32" rx="6" fill="#090D16" stroke="${c2}" stroke-width="1.5"/>
          <circle cx="158" cy="164" r="16" fill="#0F172A" stroke="rgba(255,255,255,0.2)" stroke-width="1.2"/>
          <circle cx="242" cy="164" r="16" fill="#0F172A" stroke="rgba(255,255,255,0.2)" stroke-width="1.2"/>
          <circle cx="272" cy="122" r="4.5" fill="${c2}"/>
          <circle cx="284" cy="132" r="4.5" fill="#10B981"/>
          <circle cx="260" cy="132" r="4.5" fill="#F59E0B"/>
          <circle cx="272" cy="142" r="4.5" fill="#3B82F6"/>
          <rect x="122" y="118" width="12" height="30" rx="2.5" fill="#090D16"/>
          <rect x="113" y="127" width="30" height="12" rx="2.5" fill="#090D16"/>
        </g>
      `;
    case 'vrheadset':
      return `
        <g filter="url(#studioShadow)">
          <path d="M88 122 Q200 72 312 122 L312 172 Q200 184 88 172 Z" fill="none" stroke="url(#darkStrap)" stroke-width="14"/>
          <rect x="102" y="96" width="196" height="106" rx="34" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.34)" stroke-width="1.5"/>
          <rect x="114" y="110" width="172" height="78" rx="24" fill="#05080F"/>
          <path d="M114 110 L286 110 L286 144 Q200 160 114 176 Z" fill="url(#glassGlare)"/>
          <circle cx="144" cy="149" r="9" fill="url(#lensGlass)" stroke="${c2}" stroke-width="1.4"/>
          <circle cx="256" cy="149" r="9" fill="url(#lensGlass)" stroke="${c2}" stroke-width="1.4"/>
        </g>
      `;
    case 'peripherals':
      return `
        <g filter="url(#studioShadow)">
          <rect x="58" y="84" width="194" height="118" rx="12" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <rect x="70" y="96" width="170" height="94" rx="6" fill="#090D16"/>
          ${renderKeyRows(72, 98, 166, 90, 5, 11, c2)}
          <rect x="274" y="92" width="64" height="108" rx="30" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.2"/>
          <line x1="306" y1="104" x2="306" y2="128" stroke="${c2}" stroke-width="4" stroke-linecap="round"/>
        </g>
      `;
    case 'ac':
      return `
        <g filter="url(#studioShadow)">
          <rect x="46" y="82" width="308" height="112" rx="18" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.18)" stroke-width="1.2"/>
          <line x1="60" y1="148" x2="340" y2="148" stroke="#CBD5E1" stroke-width="1.5"/>
          <rect x="66" y="158" width="268" height="18" rx="5" fill="#0F172A"/>
          <rect x="266" y="112" width="58" height="24" rx="5" fill="#0F172A"/>
          <text x="295" y="128" font-size="12" font-weight="700" fill="${c2}" text-anchor="middle" font-family="monospace">18°C</text>
        </g>
      `;
    case 'fridge':
      return `
        <g filter="url(#studioShadow)">
          <rect x="116" y="30" width="168" height="238" rx="10" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.4"/>
          <line x1="200" y1="30" x2="200" y2="268" stroke="#05080F" stroke-width="3"/>
          <line x1="116" y1="156" x2="284" y2="156" stroke="#05080F" stroke-width="2"/>
          <rect x="136" y="76" width="46" height="66" rx="6" fill="#05080F"/>
          <circle cx="159" cy="108" r="8" fill="${c2}"/>
        </g>
      `;
    case 'washer':
      return `
        <g filter="url(#studioShadow)">
          <rect x="112" y="38" width="176" height="222" rx="12" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.2)" stroke-width="1.4"/>
          <rect x="122" y="50" width="156" height="36" rx="6" fill="#0F172A"/>
          <circle cx="200" cy="168" r="60" fill="url(#lensRing)" stroke="#94A3B8" stroke-width="5"/>
          <circle cx="200" cy="168" r="42" fill="url(#screenGrad)"/>
          <path d="M164 148 Q200 132 236 148" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>
          <circle cx="246" cy="68" r="9" fill="${c2}"/>
        </g>
      `;
    case 'dishwasher':
      return `
        <g filter="url(#studioShadow)">
          <rect x="112" y="38" width="176" height="222" rx="10" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.4"/>
          <rect x="120" y="46" width="160" height="34" rx="5" fill="#090D16"/>
          <rect x="136" y="58" width="64" height="10" rx="3" fill="${c2}" opacity="0.85"/>
          <rect x="148" y="92" width="104" height="10" rx="5" fill="url(#metalDeck)"/>
          <line x1="120" y1="116" x2="280" y2="116" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        </g>
      `;
    case 'purifier':
      return `
        <g filter="url(#studioShadow)">
          <rect x="138" y="42" width="124" height="216" rx="28" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.18)" stroke-width="1.3"/>
          <rect x="148" y="138" width="104" height="104" rx="18" fill="#090D16"/>
          ${renderSpeakerMesh(152, 142, 96, 96, 10, 9)}
          <circle cx="200" cy="84" r="24" fill="#05080F" stroke="${c2}" stroke-width="3.5"/>
          <text x="200" y="88" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle" font-family="monospace">PM 04</text>
        </g>
      `;
    case 'vacuum':
      return `
        <g filter="url(#studioShadow)">
          <line x1="146" y1="52" x2="234" y2="232" stroke="url(#metalDeck)" stroke-width="11" stroke-linecap="round"/>
          <rect x="110" y="42" width="70" height="96" rx="16" fill="url(#bodyGrad)"/>
          <circle cx="145" cy="84" r="20" fill="${c2}"/>
          <rect x="196" y="218" width="96" height="28" rx="9" fill="url(#bodyGrad)"/>
          <line x1="196" y1="246" x2="148" y2="246" stroke="#22C55E" stroke-width="3.5"/>
        </g>
      `;
    case 'microwave':
      return `
        <g filter="url(#studioShadow)">
          <rect x="58" y="72" width="284" height="154" rx="12" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.4"/>
          <rect x="76" y="90" width="182" height="118" rx="8" fill="#070B14" stroke="#475569" stroke-width="2"/>
          <path d="M78 92 L256 92 L256 146 Q165 160 78 178 Z" fill="url(#glassGlare)"/>
          <rect x="274" y="90" width="48" height="118" rx="6" fill="#070B14"/>
          <rect x="282" y="102" width="32" height="20" rx="3" fill="${c2}"/>
        </g>
      `;
    case 'airfryer':
      return `
        <g filter="url(#studioShadow)">
          <rect x="122" y="46" width="156" height="208" rx="30" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.4"/>
          <rect x="148" y="68" width="104" height="46" rx="10" fill="#05080F"/>
          <text x="200" y="97" font-size="15" font-weight="700" fill="${c2}" text-anchor="middle" font-family="monospace">200°C</text>
          <rect x="134" y="150" width="132" height="86" rx="18" fill="#0A0F1A" stroke="#475569" stroke-width="1.5"/>
          <rect x="184" y="170" width="32" height="46" rx="8" fill="url(#metalDeck)"/>
        </g>
      `;
    case 'espresso':
      return `
        <g filter="url(#studioShadow)">
          <rect x="104" y="42" width="192" height="214" rx="14" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.2)" stroke-width="1.4"/>
          <rect x="122" y="58" width="156" height="46" rx="8" fill="#0F172A"/>
          <rect x="136" y="126" width="128" height="90" rx="6" fill="#070B14"/>
          <rect x="172" y="168" width="56" height="44" rx="7" fill="#FFFFFF"/>
          <circle cx="200" cy="81" r="11" fill="${c2}"/>
        </g>
      `;
    case 'mixer':
      return `
        <g filter="url(#studioShadow)">
          <rect x="140" y="156" width="120" height="96" rx="16" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <path d="M154 156 L140 62 L260 62 L246 156 Z" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.2)" stroke-width="1.4"/>
          <rect x="134" y="48" width="132" height="16" rx="6" fill="#1E293B"/>
          <circle cx="200" cy="204" r="18" fill="${c2}" stroke="#FFFFFF" stroke-width="2.5"/>
        </g>
      `;
    case 'kettle':
      return `
        <g filter="url(#studioShadow)">
          <rect x="126" y="232" width="148" height="18" rx="6" fill="#0F172A"/>
          <path d="M142 230 L152 84 L248 84 L258 230 Z" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.2"/>
          <path d="M250 106 L282 106 L282 194 L256 194" fill="none" stroke="#0F172A" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="150" y="68" width="100" height="16" rx="6" fill="url(#metalDeck)"/>
          <circle cx="200" cy="198" r="6" fill="${c2}"/>
        </g>
      `;
    case 'induction':
      return `
        <g filter="url(#studioShadow)">
          <rect x="76" y="62" width="248" height="176" rx="14" fill="#05080F" stroke="url(#metalRim)" stroke-width="2.5"/>
          <circle cx="200" cy="138" r="56" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.8" stroke-dasharray="6 4"/>
          <circle cx="200" cy="138" r="34" fill="none" stroke="${c2}" stroke-width="2.2"/>
          <rect x="104" y="210" width="192" height="18" rx="4" fill="#0F172A"/>
          <text x="200" y="223" font-size="10" font-weight="700" fill="${c2}" text-anchor="middle" font-family="monospace">1600W</text>
        </g>
      `;
    case 'smartdisplay':
      return `
        <g filter="url(#studioShadow)">
          <path d="M124 220 L276 220 L292 246 L108 246 Z" fill="url(#metalDeck)"/>
          <rect x="82" y="60" width="236" height="162" rx="16" fill="#05080F" stroke="${cLight}" stroke-width="2"/>
          ${renderWallpaper(94, 72, 212, 138, 7, c1, c2, seed, clipId)}
          <path d="M94 72 L306 72 L306 130 Q196 146 94 166 Z" fill="url(#glassGlare)"/>
          <circle cx="200" cy="66" r="3" fill="${c2}"/>
        </g>
      `;
    case 'router':
      return `
        <g filter="url(#studioShadow)">
          <line x1="98" y1="58" x2="110" y2="174" stroke="url(#bodyGrad)" stroke-width="9" stroke-linecap="round"/>
          <line x1="148" y1="44" x2="154" y2="174" stroke="url(#bodyGrad)" stroke-width="9" stroke-linecap="round"/>
          <line x1="252" y1="44" x2="246" y2="174" stroke="url(#bodyGrad)" stroke-width="9" stroke-linecap="round"/>
          <line x1="302" y1="58" x2="290" y2="174" stroke="url(#bodyGrad)" stroke-width="9" stroke-linecap="round"/>
          <rect x="70" y="168" width="260" height="52" rx="12" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.24)" stroke-width="1.2"/>
          <circle cx="114" cy="194" r="4.5" fill="${c2}"/>
          <circle cx="134" cy="194" r="4.5" fill="#22C55E"/>
          <circle cx="154" cy="194" r="4.5" fill="#22C55E"/>
        </g>
      `;
    case 'smartlights':
      return `
        <g filter="url(#studioShadow)">
          <circle cx="132" cy="112" r="36" fill="${c2}" fill-opacity="0.9"/>
          <rect x="118" y="146" width="28" height="24" rx="4" fill="url(#metalDeck)"/>
          <circle cx="268" cy="112" r="36" fill="#3B82F6" fill-opacity="0.9"/>
          <rect x="254" y="146" width="28" height="24" rx="4" fill="url(#metalDeck)"/>
          <rect x="156" y="182" width="88" height="68" rx="14" fill="url(#metalDeck)" stroke="rgba(15,23,42,0.16)" stroke-width="1.2"/>
          <circle cx="200" cy="216" r="13" fill="none" stroke="${c2}" stroke-width="3.5"/>
        </g>
      `;
    case 'monitor':
      return `
        <g filter="url(#studioShadow)">
          <path d="M186 216 L214 216 L220 250 L180 250 Z" fill="#1E293B"/>
          <path d="M136 250 L200 238 L264 250" fill="none" stroke="${c2}" stroke-width="4.5" stroke-linecap="round"/>
          <rect x="54" y="44" width="292" height="174" rx="7" fill="url(#metalRim)"/>
          <rect x="57" y="47" width="286" height="168" rx="4" fill="#05080F"/>
          ${renderWallpaper(62, 52, 276, 158, 2, c1, c2, seed, clipId)}
          <path d="M62 52 L338 52 L338 118 Q200 138 62 162 Z" fill="url(#glassGlare)"/>
        </g>
      `;
    case 'ssd':
      return `
        <g filter="url(#studioShadow)">
          <rect x="130" y="48" width="140" height="202" rx="20" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.4"/>
          <rect x="146" y="68" width="108" height="162" rx="12" fill="rgba(5,8,15,0.62)"/>
          <circle cx="200" cy="212" r="10" fill="none" stroke="${c2}" stroke-width="3.5"/>
          <text x="200" y="148" font-size="14" font-weight="700" fill="#FFFFFF" text-anchor="middle" font-family="sans-serif">2TB NVMe</text>
        </g>
      `;
    case 'powerbank':
      return `
        <g filter="url(#studioShadow)">
          <rect x="124" y="44" width="152" height="212" rx="16" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.4"/>
          <rect x="148" y="70" width="104" height="78" rx="9" fill="#05080F" stroke="${c2}" stroke-width="1.8"/>
          <text x="200" y="108" font-size="19" font-weight="700" fill="${c2}" text-anchor="middle" font-family="monospace">140W</text>
          <text x="200" y="128" font-size="10" fill="#94A3B8" text-anchor="middle" font-family="monospace">25000mAh</text>
        </g>
      `;
    case 'charger':
      return `
        <g filter="url(#studioShadow)">
          <rect x="140" y="60" width="120" height="176" rx="22" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.28)" stroke-width="1.4"/>
          <rect x="172" y="236" width="10" height="24" rx="2" fill="url(#metalDeck)"/>
          <rect x="218" y="236" width="10" height="24" rx="2" fill="url(#metalDeck)"/>
          <rect x="176" y="88" width="48" height="14" rx="5" fill="#05080F" stroke="${c2}" stroke-width="1.2"/>
          <rect x="176" y="114" width="48" height="14" rx="5" fill="#05080F" stroke="${c2}" stroke-width="1.2"/>
          <rect x="176" y="140" width="48" height="14" rx="5" fill="#05080F"/>
        </g>
      `;
    case 'mouse':
      return `
        <g filter="url(#studioShadow)">
          <ellipse cx="200" cy="150" rx="60" ry="102" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.4"/>
          <path d="M140 132 Q200 144 260 132" fill="none" stroke="rgba(0,0,0,0.45)" stroke-width="2"/>
          <line x1="200" y1="48" x2="200" y2="138" stroke="rgba(0,0,0,0.4)" stroke-width="2"/>
          <rect x="193" y="78" width="14" height="34" rx="7" fill="url(#metalDeck)" stroke="${c2}" stroke-width="1.4"/>
        </g>
      `;
    case 'webcam':
      return `
        <g filter="url(#studioShadow)">
          <path d="M144 196 L256 196 L268 232 L132 232 Z" fill="url(#darkStrap)"/>
          <rect x="78" y="92" width="244" height="96" rx="24" fill="url(#bodyGrad)" stroke="rgba(255,255,255,0.26)" stroke-width="1.3"/>
          ${renderLensAssembly(200, 140, 34, c2)}
          <circle cx="118" cy="140" r="3.5" fill="#22C55E"/>
        </g>
      `;
    case 'keyboard':
    default:
      return `
        <g filter="url(#studioShadow)">
          <rect x="46" y="84" width="308" height="130" rx="12" fill="url(#metalRim)"/>
          <rect x="48" y="86" width="304" height="126" rx="10" fill="url(#bodyGrad)"/>
          <rect x="60" y="96" width="280" height="106" rx="5" fill="#070B14"/>
          ${renderKeyRows(62, 98, 276, 102, 5, 15, c2)}
        </g>
      `;
  }
}

export function renderPrimaryProductSvg(p: SeedProductInput): string {
  const c1 = p.primaryHex;
  const cLight = shadeHex(c1, 1.38);
  const cDark = shadeHex(c1, 0.66);
  const seed = hashSeed(`${p.slug}-${p.modelNumber}`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <defs>
    <radialGradient id="studioBg" cx="50%" cy="42%" r="70%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="68%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </radialGradient>
    <linearGradient id="bodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${cLight}"/>
      <stop offset="50%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${cDark}"/>
    </linearGradient>
    <linearGradient id="metalRim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0"/>
      <stop offset="50%" stop-color="#94A3B8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
    <linearGradient id="metalDeck" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="50%" stop-color="#CBD5E1"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
    <linearGradient id="darkStrap" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="50%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <linearGradient id="screenGrad" x1="10%" y1="0%" x2="90%" y2="100%">
      <stop offset="0%" stop-color="#060B14"/>
      <stop offset="55%" stop-color="${p.accentHex}"/>
      <stop offset="100%" stop-color="#090D16"/>
    </linearGradient>
    <linearGradient id="glassGlare" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="lensRing" cx="50%" cy="50%" r="50%">
      <stop offset="60%" stop-color="#0F172A"/>
      <stop offset="88%" stop-color="#475569"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </radialGradient>
    <radialGradient id="lensGlass" cx="40%" cy="35%" r="60%">
      <stop offset="0%" stop-color="#60A5FA" stop-opacity="0.85"/>
      <stop offset="50%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#020617"/>
    </radialGradient>
    <filter id="studioShadow" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#0F172A" flood-opacity="0.22"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#studioBg)"/>
  <ellipse cx="200" cy="260" rx="122" ry="12" fill="#94A3B8" opacity="0.28"/>
  ${renderShapeArtwork(p, seed)}
</svg>`;
}

export function renderSpecPlateSvg(p: SeedProductInput, mode: 'hardware' | 'blueprint'): string {
  const specs = Object.entries(p.keySpecs).slice(0, 4);
  if (mode === 'hardware') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="400" height="300" fill="#0F172A"/>
  <rect x="20" y="20" width="360" height="260" rx="8" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
  <text x="38" y="52" font-family="monospace" font-size="11" fill="#F97316">HARDWARE HIGHLIGHTS · ${escapeXml(p.modelNumber)}</text>
  <text x="38" y="76" font-family="sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">${escapeXml(p.brand)} ${escapeXml(p.subCategory)}</text>
  <line x1="38" y1="92" x2="362" y2="92" stroke="#334155" stroke-width="1"/>
  ${specs
    .map(
      ([k, v], i) => `
    <text x="38" y="${122 + i * 38}" font-family="monospace" font-size="10" fill="#94A3B8">${escapeXml(k.toUpperCase())}</text>
    <text x="38" y="${138 + i * 38}" font-family="sans-serif" font-size="12" font-weight="600" fill="#F8FAFC">${escapeXml(v.slice(0, 46))}</text>
  `,
    )
    .join('')}
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="400" height="300" fill="#F8FAFC"/>
  <path d="M0 30 H400 M0 60 H400 M0 90 H400 M0 120 H400 M0 150 H400 M0 180 H400 M0 210 H400 M0 240 H400 M0 270 H400" stroke="#E2E8F0" stroke-width="1"/>
  <path d="M40 0 V300 M80 0 V300 M120 0 V300 M160 0 V300 M200 0 V300 M240 0 V300 M280 0 V300 M320 0 V300 M360 0 V300" stroke="#E2E8F0" stroke-width="1"/>
  <rect x="24" y="24" width="352" height="252" rx="6" fill="#FFFFFF" fill-opacity="0.92" stroke="#2563EB" stroke-width="1.5"/>
  <text x="42" y="54" font-family="monospace" font-size="11" fill="#2563EB">WARRANTY &amp; COMPLIANCE SHEET</text>
  <text x="42" y="80" font-family="sans-serif" font-size="15" font-weight="700" fill="#0F172A">${escapeXml(p.brand)} — ${escapeXml(p.modelNumber)}</text>
  <line x1="42" y1="96" x2="358" y2="96" stroke="#CBD5E1" stroke-width="1"/>
  <text x="42" y="126" font-family="monospace" font-size="10" fill="#64748B">COVERAGE</text>
  <text x="42" y="144" font-family="sans-serif" font-size="13" font-weight="600" fill="#0F172A">${escapeXml(p.warrantyInfo)}</text>
  <text x="42" y="182" font-family="monospace" font-size="10" fill="#64748B">CATEGORY</text>
  <text x="42" y="200" font-family="sans-serif" font-size="13" font-weight="600" fill="#0F172A">${escapeXml(p.category)} / ${escapeXml(p.subCategory)}</text>
  <text x="42" y="244" font-family="monospace" font-size="11" fill="#EA580C">VERIFIED ORIGINAL HARDWARE · AJO MART</text>
</svg>`;
}
