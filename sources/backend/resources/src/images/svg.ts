/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Imagens SVG geradas (nada de fotos nem imagens de terceiros): retrato do pet por espécie e
 * pelagem, embalagem do produto por categoria, avatar por iniciais, banner de campanha e logo da
 * unidade. Mesmo id, mesma imagem.
 */
import { hashText } from 'petshop-backend-domain/util/random';
import { escapeXml } from 'petshop-backend-domain/util/text';

const svg = (w: number, h: number, body: string, title: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escapeXml(title)}"><title>${escapeXml(title)}</title>${body}</svg>`;

/** Escurece (fator < 1) ou clareia (> 1) uma cor `#rrggbb`. */
export function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(factor > 1 ? v + (255 - v) * (factor - 1) : v * factor)));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${s}% ${l}%)`;

const eyes = (cx: number, cy: number, gap: number, r = 7) =>
  `<circle cx="${cx - gap}" cy="${cy}" r="${r}" fill="#222"/><circle cx="${cx + gap}" cy="${cy}" r="${r}" fill="#222"/>` +
  `<circle cx="${cx - gap + 2}" cy="${cy - 2}" r="${r / 3}" fill="#fff"/><circle cx="${cx + gap + 2}" cy="${cy - 2}" r="${r / 3}" fill="#fff"/>`;

/** Dados do retrato de um pet. */
export interface PetPortrait {
  id: number;
  name: string;
  speciesId: string;
  /** Cor da pelagem. */
  color: string;
  /** Grupo da raça (orelhas de coelho, casco de quelônio...). */
  group: string;
  variant: number;
}

/** Retrato do pet (240 × 240). */
export function petSvg(pet: PetPortrait): string {
  const seed = hashText(`${pet.id}:${pet.variant}`);
  const bg = hsl(seed % 360, 55, 88);
  const fur = pet.color;
  const dark = shade(fur, 0.6);
  const light = shade(fur, 1.35);
  const tilt = ((seed >> 9) % 21) - 10;
  let body: string;
  switch (pet.speciesId) {
    case 'dog': {
      const floppy = seed % 3 !== 0;
      const ears = floppy
        ? `<ellipse cx="72" cy="112" rx="24" ry="44" fill="${dark}" transform="rotate(18 72 112)"/><ellipse cx="168" cy="112" rx="24" ry="44" fill="${dark}" transform="rotate(-18 168 112)"/>`
        : `<path d="M70 92 L84 34 L112 80Z" fill="${dark}"/><path d="M170 92 L156 34 L128 80Z" fill="${dark}"/>`;
      body =
        `${ears}<circle cx="120" cy="118" r="62" fill="${fur}"/><ellipse cx="120" cy="146" rx="34" ry="26" fill="${light}"/>` +
        `${eyes(120, 108, 22)}<ellipse cx="120" cy="136" rx="12" ry="9" fill="#2a1d17"/><path d="M120 145 q-10 12 -20 4 M120 145 q10 12 20 4" stroke="#2a1d17" stroke-width="3" fill="none"/>` +
        (seed % 4 === 0 ? `<path d="M112 156 q8 20 16 0" fill="#e86a7a"/>` : '');
      break;
    }
    case 'cat':
      body =
        `<path d="M66 96 L74 30 L114 70Z" fill="${fur}"/><path d="M174 96 L166 30 L126 70Z" fill="${fur}"/>` +
        `<path d="M76 84 L80 46 L104 70Z" fill="#f2a7b5"/><path d="M164 84 L160 46 L136 70Z" fill="#f2a7b5"/>` +
        `<circle cx="120" cy="122" r="60" fill="${fur}"/><ellipse cx="120" cy="146" rx="26" ry="18" fill="${light}"/>` +
        `<ellipse cx="98" cy="112" rx="9" ry="12" fill="#3c8f3c"/><ellipse cx="142" cy="112" rx="9" ry="12" fill="#3c8f3c"/>` +
        `<ellipse cx="98" cy="112" rx="3" ry="10" fill="#111"/><ellipse cx="142" cy="112" rx="3" ry="10" fill="#111"/>` +
        `<path d="M114 136 h12 l-6 7z" fill="#e07a8a"/><path d="M84 140 h-34 M84 148 h-30 M156 140 h34 M156 148 h30" stroke="${dark}" stroke-width="2"/>`;
      break;
    case 'bird':
      body =
        `<ellipse cx="120" cy="140" rx="54" ry="64" fill="${fur}"/><ellipse cx="150" cy="150" rx="26" ry="40" fill="${dark}" transform="rotate(-20 150 150)"/>` +
        `<circle cx="112" cy="92" r="40" fill="${fur}"/><path d="M76 92 L50 102 L78 108Z" fill="#f0b43c"/>` +
        `<circle cx="104" cy="86" r="7" fill="#222"/><circle cx="106" cy="84" r="2" fill="#fff"/>` +
        (pet.group === 'Psitacídeos'
          ? `<path d="M112 52 q-6 -26 8 -34 q-2 18 6 30z" fill="${light}"/><circle cx="128" cy="100" r="9" fill="#f08a4b" opacity=".8"/>`
          : '');
      break;
    case 'rodent': {
      const rabbit = pet.group === 'Lagomorfos';
      const ears = rabbit
        ? `<ellipse cx="96" cy="58" rx="14" ry="44" fill="${fur}"/><ellipse cx="144" cy="58" rx="14" ry="44" fill="${fur}"/><ellipse cx="96" cy="60" rx="6" ry="32" fill="#f2a7b5"/><ellipse cx="144" cy="60" rx="6" ry="32" fill="#f2a7b5"/>`
        : `<circle cx="80" cy="84" r="20" fill="${dark}"/><circle cx="160" cy="84" r="20" fill="${dark}"/><circle cx="80" cy="84" r="10" fill="#f2a7b5"/><circle cx="160" cy="84" r="10" fill="#f2a7b5"/>`;
      body =
        `${ears}<ellipse cx="120" cy="138" rx="66" ry="58" fill="${fur}"/><ellipse cx="120" cy="156" rx="30" ry="22" fill="${light}"/>${eyes(120, 124, 26, 6)}` +
        `<circle cx="120" cy="146" r="6" fill="#e07a8a"/><rect x="114" y="154" width="5" height="9" fill="#fff"/><rect x="121" y="154" width="5" height="9" fill="#fff"/>`;
      break;
    }
    case 'reptile':
      body =
        pet.group === 'Quelônios'
          ? `<ellipse cx="120" cy="140" rx="70" ry="46" fill="${dark}"/><path d="M80 130 l20 -24 h40 l20 24 l-20 24 h-40z" fill="${fur}" stroke="${shade(fur, 0.5)}" stroke-width="3"/>` +
            `<ellipse cx="200" cy="130" rx="22" ry="16" fill="${light}"/><circle cx="206" cy="126" r="4" fill="#222"/><ellipse cx="80" cy="182" rx="14" ry="9" fill="${light}"/><ellipse cx="160" cy="182" rx="14" ry="9" fill="${light}"/>`
          : `<path d="M30 150 q60 -60 140 -20 q30 10 46 0 q-10 30 -46 30 q-60 10 -140 -10z" fill="${fur}"/><circle cx="188" cy="132" r="5" fill="#222"/>` +
            `<path d="M70 140 l-10 30 M110 136 l-6 34 M140 140 l8 30" stroke="${dark}" stroke-width="8" stroke-linecap="round"/><circle cx="90" cy="134" r="5" fill="${dark}"/><circle cx="124" cy="128" r="5" fill="${dark}"/>`;
      break;
    default:
      body =
        `<path d="M170 120 L214 84 L214 156Z" fill="${dark}"/><ellipse cx="116" cy="120" rx="66" ry="44" fill="${fur}"/>` +
        `<path d="M100 78 q20 -26 40 2" fill="${dark}"/><circle cx="80" cy="110" r="8" fill="#222"/><circle cx="82" cy="108" r="3" fill="#fff"/>` +
        `<path d="M120 90 q-14 30 0 60" stroke="${light}" stroke-width="4" fill="none"/><circle cx="40" cy="70" r="6" fill="#fff" opacity=".7"/><circle cx="30" cy="50" r="4" fill="#fff" opacity=".7"/>`;
  }
  return svg(240, 240, `<rect width="240" height="240" rx="24" fill="${bg}"/><g transform="rotate(${tilt} 120 120)">${body}</g>`, pet.name);
}

/** Dados da embalagem de um produto. */
export interface ProductArt {
  id: number;
  name: string;
  /** Categoria raiz (decide o desenho). */
  root: string;
  brand: string;
}

/** Embalagem do produto (200 × 200). */
export function productSvg(product: ProductArt): string {
  const hue = hashText(product.brand) % 360;
  const main = hsl(hue, 60, 48);
  const soft = hsl(hue, 70, 92);
  const label = escapeXml(product.brand.length > 14 ? `${product.brand.slice(0, 13)}…` : product.brand);
  // corpo da letra pela largura disponível (Arial negrito ≈ 0,62 em por caractere)
  const chars = Math.min(product.brand.length, 14);
  const text = (y: number, width = 110, color = '#fff') =>
    `<text x="100" y="${y}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="${Math.min(15, Math.floor(width / (chars * 0.62)))}" fill="${color}">${label}</text>`;
  let art: string;
  switch (product.root) {
    case 'Alimentação':
      art =
        `<path d="M52 40 h96 l10 140 h-116z" fill="${main}"/><path d="M52 40 h96 l-6 -14 h-84z" fill="${shade('#888888', 1.2)}"/>` +
        `<circle cx="100" cy="120" r="26" fill="#fff" opacity=".9"/><path d="M88 116 a5 6 0 1 0 1 0 M112 116 a5 6 0 1 0 1 0 M100 106 a5 6 0 1 0 1 0" fill="${main}"/><ellipse cx="100" cy="128" rx="9" ry="7" fill="${main}"/>${text(74, 92)}`;
      break;
    case 'Higiene e beleza':
      art =
        `<rect x="82" y="22" width="36" height="22" rx="4" fill="${shade('#666666', 1)}"/><rect x="60" y="44" width="80" height="136" rx="22" fill="${main}"/>` +
        `<rect x="70" y="92" width="60" height="44" rx="6" fill="#fff" opacity=".9"/><circle cx="84" cy="64" r="8" fill="#fff" opacity=".5"/>${text(119, 56, main)}`;
      break;
    case 'Saúde':
      art = `<rect x="38" y="60" width="124" height="100" rx="10" fill="#fff" stroke="${main}" stroke-width="6"/><rect x="88" y="78" width="24" height="64" fill="${main}"/><rect x="68" y="98" width="64" height="24" fill="${main}"/>${text(188, 150, main)}`;
      break;
    case 'Acessórios':
      art = `<circle cx="100" cy="100" r="56" fill="none" stroke="${main}" stroke-width="22"/><rect x="88" y="140" width="24" height="18" rx="3" fill="#d4b13c"/><circle cx="100" cy="176" r="12" fill="#d4b13c"/>${text(105, 64, main)}`;
      break;
    case 'Brinquedos':
      art = `<circle cx="100" cy="100" r="62" fill="${main}"/><path d="M42 80 q58 40 116 0 M42 120 q58 -40 116 0" stroke="#fff" stroke-width="8" fill="none"/>${text(188, 150, main)}`;
      break;
    default:
      art =
        `<rect x="30" y="54" width="140" height="100" rx="6" fill="${shade('#9fd3ea', 1)}" stroke="${main}" stroke-width="6"/><path d="M30 120 q35 -14 70 0 t70 0 v34 h-140z" fill="#5aa0c8"/>` +
        `<path d="M90 96 q14 -12 28 0 q-14 12 -28 0z M118 96 l10 -8 v16z" fill="#f08a2b"/>${text(188, 150, main)}`;
  }
  return svg(200, 200, `<rect width="200" height="200" rx="16" fill="${soft}"/>${art}`, product.name);
}

/** Avatar por iniciais (128 × 128). */
export function avatarSvg(initials: string, hue: number, name: string): string {
  return svg(
    128,
    128,
    `<circle cx="64" cy="64" r="64" fill="${hsl(hue, 52, 46)}"/><text x="64" y="80" text-anchor="middle" font-family="Arial, sans-serif" font-size="46" font-weight="bold" fill="#fff">${escapeXml(initials)}</text>`,
    name,
  );
}

const paw = (x: number, y: number, s: number, fill: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><ellipse cx="0" cy="10" rx="14" ry="11"/><circle cx="-14" cy="-6" r="6"/><circle cx="-5" cy="-14" r="6"/><circle cx="6" cy="-14" r="6"/><circle cx="15" cy="-6" r="6"/></g>`;

/** Banner de campanha (800 × 240). */
export function bannerSvg(id: number, title: string): string {
  const hue = (id * 47 + 20) % 360;
  const words = title.split(' ');
  const lines: string[] = [''];
  for (const word of words) {
    const line = lines[lines.length - 1]!;
    if ((line + word).length > 30 && line) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  const text = lines
    .slice(0, 2)
    .map(
      (line, i) => `<text x="48" y="${110 + i * 52}" font-family="Arial, sans-serif" font-size="44" font-weight="bold" fill="#fff">${escapeXml(line)}</text>`,
    )
    .join('');
  return svg(
    800,
    240,
    `<defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hsl(hue, 70, 45)}"/><stop offset="1" stop-color="${hsl(hue + 40, 70, 60)}"/></linearGradient></defs>` +
      `<rect width="800" height="240" fill="url(#g${id})"/>${paw(660, 80, 2.2, 'rgba(255,255,255,.25)')}${paw(730, 170, 1.4, 'rgba(255,255,255,.2)')}${paw(590, 180, 1, 'rgba(255,255,255,.18)')}` +
      `${text}<text x="48" y="212" font-family="Arial, sans-serif" font-size="20" fill="rgba(255,255,255,.85)">Patas &amp; Cia</text>`,
    title,
  );
}

/** Logo da unidade (160 × 160). */
export function unitLogoSvg(id: number, name: string): string {
  const hue = (id * 83 + 15) % 360;
  return svg(
    160,
    160,
    `<rect width="160" height="160" rx="32" fill="${hsl(hue, 55, 40)}"/>${paw(80, 64, 2, '#fff')}` +
      `<text x="80" y="136" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#fff">${escapeXml(name)}</text>`,
    `Patas & Cia ${name}`,
  );
}
