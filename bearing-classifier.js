/**
 * International Bearing & Oil Seal Auto-Classifier
 * Standards: ISO 15 / DIN 625 / JIS B 1513 / ABMA / SKF / FAG / NSK / NTN / KOYO / Timken
 *
 * Detects:
 * - Bearing Type (Ball Bearing, Angular Contact, Self-Aligning, Thrust Ball,
 *   Spherical Roller, Tapered Roller, Cylindrical Roller, Needle Roller,
 *   Cam Follower, Pillow Block / Housing Unit, Spherical Plain / Rod End,
 *   Linear Bearing, One-Way Clutch, Crossed Roller, CARB Toroidal, etc.)
 * - Estimated Bore Diameter (d) in mm from standard ISO 2-digit bore code
 * - Common Seal/Shield/Clearance Suffixes (2RS, ZZ, 2Z, DDU, LLU, C3, K, W33, NR, etc.)
 * - Oil Seal Type & Dimensions (ID x OD x Thickness)
 */

export const BEARING_TYPES = [
  {
    id: 'deep-groove-ball',
    name: 'Ball Bearing (Deep Groove)',
    shortName: 'Ball Bearing',
    idName: 'Deep Groove Ball Bearing (Alur Dalam)',
    color: '#ea580c',
    bg: '#fff7ed',
    border: '#fed7aa',
    series: ['60xx', '62xx', '63xx', '64xx', '67xx', '68xx', '69xx', '618xx', '619xx', '160xx', '161xx', '42xx', '43xx', '608/609', 'BL2/BL3', 'R-series'],
    usage: 'Motor listrik, pompa, kipas/blower, gearbox ringan, roda, pulley (beban radial & aksial sedang, putaran tinggi).',
    standard: 'ISO 15 / DIN 625 / JIS B 1521'
  },
  {
    id: 'angular-contact-ball',
    name: 'Angular Contact Ball Bearing',
    shortName: 'Angular Contact',
    idName: 'Bearing Kontak Sudut (Single & Double Row)',
    color: '#d97706',
    bg: '#fffbeb',
    border: '#fde68a',
    series: ['70xx', '72xx', '73xx', '74xx', '78xx', '79xx', '718xx', '719xx', '32xx (4-digit)', '33xx (4-digit)', '52xx', '53xx', 'QJxxx'],
    usage: 'Pompa sentrifugal, spindle CNC, kompresor, gearbox presisi dengan beban kombinasi radial & aksial tinggi.',
    standard: 'ISO 15 / DIN 628 / JIS B 1522'
  },
  {
    id: 'self-aligning-ball',
    name: 'Self-Aligning Ball Bearing',
    shortName: 'Self-Aligning Ball',
    idName: 'Bearing Bola Penyetel Sendiri',
    color: '#ca8a04',
    bg: '#fefce8',
    border: '#fef08a',
    series: ['12xx', '13xx', '22xx (4-digit)', '23xx (4-digit)', '112xx', '113xx'],
    usage: 'Poros panjang, blower, mesin pertanian & konveyor yang rentan defleksi/misalignment.',
    standard: 'ISO 15 / DIN 630 / JIS B 1523'
  },
  {
    id: 'thrust-ball',
    name: 'Thrust Ball Bearing',
    shortName: 'Thrust Ball',
    idName: 'Bearing Bola Aksial (Tekan)',
    color: '#db2777',
    bg: '#fdf2f8',
    border: '#fbcfe8',
    series: ['511xx', '512xx', '513xx', '514xx', '522xx', '523xx', '524xx', '532xx', '533xx', '534xx', '542xx'],
    usage: 'Hook crane, meja putar, dongkrak, katup industri, kopling yang menahan beban aksial murni.',
    standard: 'ISO 104 / DIN 711 / JIS B 1532'
  },
  {
    id: 'spherical-roller',
    name: 'Spherical Roller Bearing',
    shortName: 'Spherical Roller',
    idName: 'Bearing Rol Bulat (Beban Berat & Misalignment)',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    series: ['213xx', '222xx', '223xx', '230xx', '231xx', '232xx', '238xx', '239xx', '240xx', '241xx', '292xx', '293xx', '294xx'],
    usage: 'Crusher, vibrating screen, conveyor berat, pulp & paper, gearbox industri berat, turbin.',
    standard: 'ISO 15 / DIN 635 / JIS B 1535'
  },
  {
    id: 'tapered-roller',
    name: 'Tapered Roller Bearing',
    shortName: 'Tapered Roller',
    idName: 'Bearing Rol Tirus (Kerucut)',
    color: '#4f46e5',
    bg: '#eef2ff',
    border: '#c7d2fe',
    series: ['302xx', '303xx', '313xx', '320xx', '322xx', '323xx', '329xx', '330xx', '331xx', '332xx', 'LM/HM/JM/M (Inch)'],
    usage: 'As roda kendaraan berat, forklift, gardan, gearbox beban kejut radial & aksial besar.',
    standard: 'ISO 355 / DIN 720 / ABMA (Timken)'
  },
  {
    id: 'cylindrical-roller',
    name: 'Cylindrical Roller Bearing',
    shortName: 'Cylindrical Roller',
    idName: 'Bearing Rol Silinder',
    color: '#0891b2',
    bg: '#ecfeff',
    border: '#a5f3fc',
    series: ['NUxxx', 'NJxxx', 'NUPxxx', 'NFxxx', 'Nxxx', 'NHxxx', 'NNxxx', 'NNUxxx', 'SLxxx', '811xx', '812xx'],
    usage: 'Motor besar, gearbox torsi tinggi, rolling mill, pompa besar, kompresor industri.',
    standard: 'ISO 15 / DIN 5412 / JIS B 1533'
  },
  {
    id: 'needle-roller',
    name: 'Needle Roller Bearing',
    shortName: 'Needle Roller',
    idName: 'Bearing Rol Jarum',
    color: '#0d9488',
    bg: '#f0fdfa',
    border: '#99f6e4',
    series: ['NK', 'NKI', 'NA', 'RNA', 'HK', 'BK', 'HN', 'K', 'KT', 'AXK', 'AXW', 'TA', 'TLA', 'NATR', 'NUTR'],
    usage: 'Transmisi, universal joint, mesin cetak, ruang radial sempit dengan beban tinggi.',
    standard: 'ISO 1206 / DIN 617 / DIN 618'
  },
  {
    id: 'cam-follower',
    name: 'Cam Follower / Track Roller',
    shortName: 'Cam Follower',
    idName: 'Bearing Pengikut Nok / Roda Jalur',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    series: ['KR', 'KRE', 'KRV', 'CF', 'CFS', 'NUKR', 'PWKR', 'RSTO', 'STO', 'CYR'],
    usage: 'Sistem konveyor, mesin pengemasan, cam mechanism, rel pemandu otomatis.',
    standard: 'ISO 7063 / DIN 617 / IKO / INA'
  },
  {
    id: 'pillow-block',
    name: 'Pillow Block / Bearing Unit',
    shortName: 'Pillow Block / Unit',
    idName: 'Unit Bearing Dudukan (Housing Unit)',
    color: '#16a34a',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    series: ['UCP', 'UCF', 'UCFL', 'UCT', 'UCPA', 'UCFC', 'UKP', 'UKF', 'UC', 'UK', 'SB', 'P2xx', 'F2xx', 'FL2xx', 'SNL'],
    usage: 'Conveyor belt, kipas exhaust, crusher, agrikultur, mesin produksi dengan mounting baut.',
    standard: 'ISO 3228 / JIS B 1557'
  },
  {
    id: 'spherical-plain',
    name: 'Spherical Plain / Rod End',
    shortName: 'Plain / Rod End',
    idName: 'Joint Bearing / Bearing Mata Ayam',
    color: '#0284c7',
    bg: '#f0f9ff',
    border: '#bae6fd',
    series: ['GE', 'GEEW', 'GX', 'SI', 'SA', 'POS', 'PHS', 'SIL', 'SAL', 'SQ'],
    usage: 'Silinder hidrolik, tie-rod, linkage alat berat, gerakan ayun & osilasi sudut.',
    standard: 'ISO 12240 / DIN 648'
  },
  {
    id: 'linear-bearing',
    name: 'Linear Motion Bearing',
    shortName: 'Linear Bearing',
    idName: 'Bearing Luncur Linear & Guide Block',
    color: '#65a30d',
    bg: '#f7fee7',
    border: '#d9f99d',
    series: ['LMxxUU', 'LME', 'LMF', 'LMK', 'LMH', 'LMB', 'KH', 'SCS', 'SBR', 'MGN', 'HGH', 'HGW', 'EGH'],
    usage: 'Mesin CNC, printer industri, otomasi linear actuator, robotika & sliding shaft.',
    standard: 'ISO 10285 / JIS B 1581'
  },
  {
    id: 'one-way-clutch',
    name: 'One-Way Clutch Bearing',
    shortName: 'One-Way Clutch',
    idName: 'Bearing Kopling Satu Arah',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fcd34d',
    series: ['CSK', 'HF', 'HFL', 'EWC', 'ASNU', 'RC', 'DC'],
    usage: 'Backstop conveyor, indexing mechanism, starter mesin, mesin cetak & packaging.',
    standard: 'DIN / Tsubaki / Stieber'
  },
  {
    id: 'toroidal-crossed',
    name: 'CARB / Crossed Roller Bearing',
    shortName: 'CARB / Crossed Roller',
    idName: 'Bearing Rol Toroidal & Silang Presisi',
    color: '#475569',
    bg: '#f8fafc',
    border: '#cbd5e1',
    series: ['C22xx', 'C23xx', 'C30xx', 'C31xx', 'C32xx', 'RB', 'RU', 'RE', 'CRB', 'YRT', 'XSU'],
    usage: 'Non-locating bearing mill/dryer (CARB), robot arm & rotary table CNC (Crossed Roller).',
    standard: 'SKF CARB / THK / IKO'
  },
  {
    id: 'other-bearing',
    name: 'Other / Special Bearing',
    shortName: 'Lainnya / Khusus',
    idName: 'Bearing Khusus / Standar Non-ISO',
    color: '#64748b',
    bg: '#f1f5f9',
    border: '#cbd5e1',
    series: ['Custom', 'OEM', 'Special'],
    usage: 'Kode spare part khusus mesin/OEM yang belum masuk seri standar ISO utama.',
    standard: 'Custom / OEM'
  }
];

export const SEAL_TYPES = [
  { id: 'tc-seal', name: 'TC - Double Lip Oil Seal (NBR)', shortName: 'TC Double Lip', color: '#0891b2', bg: '#ecfeff', border: '#a5f3fc', desc: 'Lapisan luar karet + 2 bibir (oli & debu) + per (garter spring).' },
  { id: 'sc-seal', name: 'SC - Single Lip Oil Seal', shortName: 'SC Single Lip', color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd', desc: 'Lapisan luar karet + 1 bibir penyekat oli + per.' },
  { id: 'tb-sb-seal', name: 'TB / SB - Metal Case Oil Seal', shortName: 'TB/SB Metal Case', color: '#0f766e', bg: '#f0fdfa', border: '#99f6e4', desc: 'Casing luar logam baja untuk press-fit rumah bearing ketat.' },
  { id: 'ta-sa-seal', name: 'TA / SA - Inner Metal Case Seal', shortName: 'TA/SA Inner Case', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', desc: 'Double metal case penguat untuk tekanan/kecepatan lebih tinggi.' },
  { id: 'viton-seal', name: 'Viton / FKM High-Temp Oil Seal', shortName: 'Viton / FKM', color: '#b45309', bg: '#fffbeb', border: '#fde68a', desc: 'Seal warna cokelat tahan suhu tinggi (hingga ~200°C) & kimia.' },
  { id: 'hydraulic-seal', name: 'Hydraulic / Wiper / Piston Seal', shortName: 'Hydraulic Seal', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0', desc: 'Seal hidrolik U-Cup, Rod Seal, Piston Seal, Dust Wiper (UN, DHS, IDI).' },
  { id: 'oring-seal', name: 'O-Ring & V-Ring Seal', shortName: 'O-Ring / V-Ring', color: '#4f46e5', bg: '#eef2ff', border: '#c7d2fe', desc: 'Penyekat statis/dinamis cincin elastomer (P/G/AS568/VA/VS).' },
  { id: 'mechanical-seal', name: 'Mechanical Seal', shortName: 'Mechanical Seal', color: '#dc2626', bg: '#fef2f2', border: '#fecaca', desc: 'Penyekat poros pompa sentrifugal (SIC/Carbon/Ceramic).' },
  { id: 'other-seal', name: 'Oil Seal Lainnya', shortName: 'Seal Lainnya', color: '#64748b', bg: '#f1f5f9', border: '#cbd5e1', desc: 'Tipe oil seal khusus atau kode non-standar.' }
];

export function getBearingTypeMeta(typeId) {
  return BEARING_TYPES.find(t => t.id === typeId) || BEARING_TYPES[BEARING_TYPES.length - 1];
}

export function getSealTypeMeta(typeId) {
  return SEAL_TYPES.find(t => t.id === typeId) || SEAL_TYPES[SEAL_TYPES.length - 1];
}

export function getTypeMeta(category, typeId) {
  return category === 'seal' ? getSealTypeMeta(typeId) : getBearingTypeMeta(typeId);
}

/**
 * Decode standard ISO bore code (last 2 digits of standard metric bearing number)
 */
function decodeBoreMm(twoDigits) {
  const map = { '00': 10, '01': 12, '02': 15, '03': 17 };
  if (map[twoDigits] !== undefined) return map[twoDigits];
  const n = parseInt(twoDigits, 10);
  if (!Number.isNaN(n) && n >= 4 && n <= 96) return n * 5;
  return null;
}

/**
 * Decode common international bearing suffixes (SKF, FAG, NSK, NTN, KOYO)
 */
function decodeSuffixes(suffixStr) {
  const upper = (suffixStr || '').toUpperCase();
  const notes = [];
  if (/\b2RS[12H]?|\bRS2|\bDDU|\bLLU|\bLLH|\bLUU|\b2NSE/.test(upper)) notes.push('Rubber Seal 2 sisi (2RS/DDU)');
  else if (/\bRS[1]?|\bDU|\bLU|\bNSE/.test(upper)) notes.push('Rubber Seal 1 sisi');
  if (/\bZZ|\b2Z|\b2ZR/.test(upper)) notes.push('Metal Shield 2 sisi (ZZ/2Z)');
  else if (/(?:^|[-\s/])Z(?:$|[-\s/])|\bZR/.test(upper)) notes.push('Metal Shield 1 sisi');
  if (/\b2RZ|\bVV|\bLLB/.test(upper)) notes.push('Non-contact Seal 2 sisi');
  if (/\bC2\b/.test(upper)) notes.push('Clearance C2 (rapat)');
  if (/\bC3\b/.test(upper)) notes.push('Clearance C3 (longgar / panas)');
  if (/\bC4\b/.test(upper)) notes.push('Clearance C4 (ekstra longgar)');
  if (/\bW33\b/.test(upper)) notes.push('Alur & lubang pelumas (W33)');
  if (/\bNR\b/.test(upper)) notes.push('Snap ring groove (NR)');
  if (/\bTN9?\b|\bTVH?\b|\bTNG\b/.test(upper)) notes.push('Cage polyamide');
  if (/\b(?:CA|MB|M)\b/.test(upper)) notes.push('Cage kuningan (brass)');
  if (/(?:^|[0-9-\s])K(?:$|[-\s/3])/.test(upper)) notes.push('Lubang tirus (Tapered bore K)');
  return notes;
}

/**
 * Classify a bearing code according to international ISO/DIN/JIS/ABMA standards.
 */
export function classifyBearingCode(rawCode) {
  const original = String(rawCode || '').trim();
  const clean = original.toUpperCase().replace(/\s+/g, ' ');
  // Strip common brand/heat-treatment prefixes before numeric series
  const compact = clean.replace(/^((?:HR|4T|SS|S|W|EC|F|B|T)\s*[- ]?\s*)(?=\d)/, '');
  const noDash = clean.replace(/[\s-]/g, '');

  let typeId = 'other-bearing';
  let seriesLabel = '-';
  let boreMm = null;
  let confidence = 'manual';
  let reason = 'Kode tidak cocok pola ISO standar — silakan pilih tipe manual bila perlu.';
  const suffixNotes = decodeSuffixes(clean);

  // Extract trailing suffix after main designation digits
  const coreNumMatch = compact.match(/^(\d{3,5})(?=[A-Z\s/-]|$)/);
  const coreNum = coreNumMatch ? coreNumMatch[1] : null;

  // 1. One-Way Clutch prefixes
  if (/^(CSK|HFL|HF|EWC|ASNU|RC\d|DC\d)/.test(noDash)) {
    typeId = 'one-way-clutch';
    seriesLabel = noDash.match(/^(CSK|HFL|HF|EWC|ASNU|RC|DC)/)[1];
    confidence = 'auto';
    reason = `Prefix ${seriesLabel} termasuk One-Way Clutch / Freewheel Bearing`;
  }
  // 2. Pillow Block / Insert Bearing Units (check BEFORE generic SA/P/F)
  else if (/^(UCP|UCF|UCFL|UCT|UCPA|UCFC|UCFB|UCFA|UKP|UKF|UKFL|UKT|UFL|UP\d|UC\d|UK\d|SB\d{3}|SA\d{3}|FY\d|SY\d|SNL\d|SN\d{3}|SNG\d|FL\d{3}|P\d{3}|F\d{3})/.test(noDash)) {
    typeId = 'pillow-block';
    const m = noDash.match(/^(UCFL|UCPA|UCFC|UCFB|UCFA|UKFL|UCP|UCF|UCT|UKP|UKF|UKT|UFL|SNL|SNG|UC|UK|UP|SB|SA|FY|SY|SN|FL|P|F)(\d{2,3})?/);
    seriesLabel = m ? m[1] + (m[2] ? m[2].slice(0, 1) + 'xx' : '') : 'UNIT';
    if (m && m[2] && m[2].length === 3) {
      boreMm = decodeBoreMm(m[2].slice(1));
    }
    confidence = 'auto';
    reason = `Prefix unit dudukan ${m ? m[1] : ''} (ISO 3228 / JIS B 1557)`;
  }
  // 3. Linear Motion Bearings (check LM + UU/AJ/OP/LUU before Timken LM tapered!)
  else if (/^(LME|LMF|LMK|LMH|LMB|LMU|SCS|SBR|MGN|HGH|HGW|EGH|LBBR|KH\d{2,4})/.test(noDash) || /^LM\d{1,3}(?:UU|LUU|AJ|OP|P|G|A)/.test(noDash)) {
    typeId = 'linear-bearing';
    const m = noDash.match(/^(LBBR|LME|LMF|LMK|LMH|LMB|LMU|SCS|SBR|MGN|HGH|HGW|EGH|LM|KH)(\d{1,3})?/);
    seriesLabel = m ? m[1] : 'LM';
    if (m && m[2] && parseInt(m[2], 10) > 0 && parseInt(m[2], 10) <= 150) {
      boreMm = parseInt(m[2], 10);
    }
    confidence = 'auto';
    reason = `Prefix ${seriesLabel} termasuk Linear Motion Bearing / Rail Block`;
  }
  // 4. Cam Follower / Track Roller
  else if (/^(NUKR|PWKR|RSTO|CYR|KRE|KRV|CFS|KR\d|CF\d|STO\d)/.test(noDash)) {
    typeId = 'cam-follower';
    const m = noDash.match(/^(NUKR|PWKR|RSTO|CYR|KRE|KRV|CFS|KR|CF|STO)/);
    seriesLabel = m ? m[1] : 'KR';
    confidence = 'auto';
    reason = `Prefix ${seriesLabel} adalah Cam Follower / Track Roller Bearing`;
  }
  // 5. Spherical Plain / Rod End Bearings
  else if (/^(GEEW|GEG|GEH|GEZ|GE\d|GX\d|POS\d|PHS\d|PHSB|SIL\d|SAL\d|SI\d{1,3}|SA\d{1,2}[A-Z]|SQ\d)/.test(noDash)) {
    typeId = 'spherical-plain';
    const m = noDash.match(/^(GEEW|PHSB|GEG|GEH|GEZ|POS|PHS|SIL|SAL|GE|GX|SI|SA|SQ)(\d{1,3})?/);
    seriesLabel = m ? m[1] : 'GE';
    if (m && m[2]) boreMm = parseInt(m[2], 10);
    confidence = 'auto';
    reason = `Prefix ${seriesLabel} adalah Spherical Plain / Rod End Bearing (ISO 12240)`;
  }
  // 6. Needle Roller Bearings
  else if (/^(NKIS|NKIA|NAST|NATR|NUTR|NKI|NKS|RNA|AXK|AXW|TLA|TAM|NK\d|NA\d|HK\d|BK\d|HN\d|BH\d|SCE\d|TA\d{3,4}|K\d{2,3}[X×/]\d)/.test(noDash)) {
    typeId = 'needle-roller';
    const m = noDash.match(/^(NKIS|NKIA|NAST|NATR|NUTR|NKI|NKS|RNA|AXK|AXW|TLA|TAM|SCE|NK|NA|HK|BK|HN|BH|TA|K)/);
    seriesLabel = m ? m[1] : 'NK';
    confidence = 'auto';
    reason = `Prefix ${seriesLabel} adalah Needle Roller Bearing (DIN 617/618 / ISO 1206)`;
  }
  // 7. Cylindrical Roller Bearings
  else if (/^(NUP|NJG|NNU|RNU|NU\d|NJ\d|NF\d|NH\d|NN\d|N\d{3,4}|SL\d{2}|RN\d{2})/.test(noDash)) {
    typeId = 'cylindrical-roller';
    const m = noDash.match(/^(NUP|NJG|NNU|RNU|NU|NJ|NF|NH|NN|SL|RN|N)(\d{3,4})?/);
    seriesLabel = m ? m[1] + (m[2] ? m[2].slice(0, m[2].length - 2) + 'xx' : '') : 'NU';
    if (m && m[2] && m[2].length >= 3) {
      boreMm = decodeBoreMm(m[2].slice(-2));
    }
    confidence = 'auto';
    reason = `Prefix ${m ? m[1] : 'N'} adalah Cylindrical Roller Bearing (ISO 15 / DIN 5412)`;
  }
  // 8. Angular Contact 4-point QJ / Crossed Roller / CARB
  else if (/^(QJF|QJ)\d{3,4}/.test(noDash)) {
    typeId = 'angular-contact-ball';
    seriesLabel = 'QJxxx';
    const m = noDash.match(/^(?:QJF|QJ)(\d{3,4})/);
    if (m) boreMm = decodeBoreMm(m[1].slice(-2));
    confidence = 'auto';
    reason = 'Prefix QJ adalah Four-Point Contact Angular Ball Bearing';
  }
  else if (/^(CRB|XSU|YRT|RB\d{2,4}|RU\d{2,4}|RE\d{2,4})/.test(noDash) || /^C(22|23|30|31|32|39|40|41)\d{2}/.test(noDash)) {
    typeId = 'toroidal-crossed';
    seriesLabel = noDash.startsWith('C') && !noDash.startsWith('CRB') ? 'CARB ' + noDash.slice(0, 3) + 'xx' : noDash.match(/^(CRB|XSU|YRT|RB|RU|RE)/)[1];
    confidence = 'auto';
    reason = noDash.startsWith('CARB') || /^C\d{4}/.test(noDash) ? 'Seri CARB Toroidal Roller Bearing' : 'Crossed Roller / Slewing Precision Bearing';
  }
  // 9. Inch Tapered Roller Bearings (Timken / NTN / Koyo inch series)
  else if (/^(LM|LL|HM|HH|JM|JH)\d{4,6}/.test(noDash) || /^[LMHJ]\d{5,6}/.test(noDash) || /^EE\d{5,6}/.test(noDash) || /^T\d[A-Z]{2}\d/.test(noDash)) {
    typeId = 'tapered-roller';
    seriesLabel = noDash.match(/^([A-Z]{1,2})/)[1] + ' (Inch)';
    confidence = 'auto';
    reason = `Seri inci ${seriesLabel} termasuk Tapered Roller Bearing (ABMA / Timken)`;
  }
  // 10. Metric numeric ISO designations (6207, 6310, 7205, 22212, 30205, 51105, 1205, etc.)
  else if (coreNum) {
    const len = coreNum.length;
    const p2 = coreNum.slice(0, 2);
    const p3 = coreNum.slice(0, 3);
    const last2 = coreNum.slice(-2);

    // 5-digit ISO series
    if (len === 5) {
      if (/^(511|512|513|514|522|523|524|532|533|534|542|543|544)/.test(p3)) {
        typeId = 'thrust-ball';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p3} adalah Thrust Ball Bearing (ISO 104)`;
      } else if (/^(213|222|223|230|231|232|238|239|240|241|248|249|292|293|294)/.test(p3)) {
        typeId = 'spherical-roller';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = p3.startsWith('29')
          ? `Seri ${p3} adalah Spherical Roller Thrust Bearing (ISO 104)`
          : `Seri ${p3} adalah Spherical Roller Bearing (ISO 15 / DIN 635)`;
      } else if (/^(302|303|313|320|322|323|329|330|331|332)/.test(p3)) {
        typeId = 'tapered-roller';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p3} adalah Metric Tapered Roller Bearing (ISO 355)`;
      } else if (/^(811|812|874|893|894)/.test(p3)) {
        typeId = 'cylindrical-roller';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p3} adalah Cylindrical Roller Thrust Bearing`;
      } else if (/^(618|619|622|623|630|632|633|160|161)/.test(p3)) {
        typeId = 'deep-groove-ball';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p3} adalah Deep Groove Ball Bearing (ISO 15)`;
      } else if (/^(718|719)/.test(p3)) {
        typeId = 'angular-contact-ball';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p3} adalah Angular Contact Ball Bearing (ISO 15)`;
      } else if (/^(112|113)/.test(p3)) {
        typeId = 'self-aligning-ball';
        seriesLabel = p3 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p3} adalah Self-Aligning Ball Bearing (Extended Inner Ring)`;
      }
    }
    // 4-digit ISO series
    else if (len === 4) {
      if (/^(60|62|63|64|67|68|69)/.test(p2)) {
        typeId = 'deep-groove-ball';
        seriesLabel = p2 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p2} adalah Single-Row Deep Groove Ball Bearing (ISO 15 / DIN 625)`;
      } else if (/^(42|43)/.test(p2)) {
        typeId = 'deep-groove-ball';
        seriesLabel = p2 + 'xx (Double Row)';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p2} adalah Double-Row Deep Groove Ball Bearing`;
      } else if (/^(70|72|73|74|78|79)/.test(p2)) {
        typeId = 'angular-contact-ball';
        seriesLabel = p2 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p2} adalah Single-Row Angular Contact Ball Bearing (ISO 15)`;
      } else if (/^(32|33|52|53)/.test(p2)) {
        typeId = 'angular-contact-ball';
        seriesLabel = p2 + 'xx (Double Row)';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p2} (4 digit) adalah Double-Row Angular Contact Ball Bearing`;
      } else if (/^(12|13|22|23)/.test(p2)) {
        typeId = 'self-aligning-ball';
        seriesLabel = p2 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p2} (4 digit) adalah Self-Aligning Ball Bearing (ISO 15)`;
      } else if (/^(10|16|18|19)/.test(p2)) {
        typeId = 'deep-groove-ball';
        seriesLabel = p2 + 'xx';
        boreMm = decodeBoreMm(last2);
        confidence = 'auto';
        reason = `Seri ${p2} adalah Thin-Section Deep Groove Ball Bearing`;
      }
    }
    // 3-digit miniature Deep Groove Ball Bearing (e.g. 608, 609, 625, 626, 629, 635, 688, 695)
    else if (len === 3 && /^6[023789]\d$/.test(coreNum)) {
      typeId = 'deep-groove-ball';
      seriesLabel = p2 + 'x (Miniature)';
      boreMm = parseInt(coreNum[2], 10);
      confidence = 'auto';
      reason = `Seri 3-digit ${coreNum} adalah Miniature Deep Groove Ball Bearing (bore ${boreMm} mm)`;
    }
  }
  // 11. BL max-capacity ball bearing or R-series inch ball bearing
  else if (/^(BL[23]\d{2}|R\d{1,2}(?:-\d{2})?(?:ZZ|2RS|$))/.test(noDash)) {
    typeId = 'deep-groove-ball';
    seriesLabel = noDash.startsWith('BL') ? noDash.slice(0, 3) + 'xx' : 'R-series';
    confidence = 'auto';
    reason = noDash.startsWith('BL')
      ? 'Seri BL adalah Maximum Capacity Deep Groove Ball Bearing'
      : 'Seri R adalah Inch Deep Groove Ball Bearing';
  }

  const meta = getBearingTypeMeta(typeId);
  return {
    typeId,
    typeName: meta.name,
    shortName: meta.shortName,
    idName: meta.idName,
    seriesLabel,
    boreMm,
    suffixNotes,
    confidence,
    reason,
    meta
  };
}

/**
 * Classify an oil seal code & parse dimensions (ID-OD-Width mm).
 */
export function classifySealCode(rawCode, brand = '') {
  const combined = `${brand} ${rawCode}`.toUpperCase().trim();
  const dimMatch = combined.match(/(\d+(?:\.\d+)?)\s*[X×*/\-]\s*(\d+(?:\.\d+)?)\s*[X×*/\-]\s*(\d+(?:\.\d+)?)/);
  const dimensions = dimMatch ? `${dimMatch[1]} × ${dimMatch[2]} × ${dimMatch[3]} mm` : null;

  let typeId = 'tc-seal';
  let reason = 'Default kategori seal double lip NBR — silakan ubah jika tipe berbeda.';
  let confidence = 'manual';

  if (/\b(VITON|FKM|FPM|V-?TC)\b/.test(combined)) {
    typeId = 'viton-seal';
    reason = 'Terdeteksi material Viton / FKM tahan suhu tinggi';
    confidence = 'auto';
  } else if (/\b(O[- ]?RING|ORING|AS568|V[- ]?RING|\bVA\d|\bVS\d|\bVL\d)\b/.test(combined)) {
    typeId = 'oring-seal';
    reason = 'Terdeteksi tipe O-Ring / V-Ring';
    confidence = 'auto';
  } else if (/\b(MECH|MECHANICAL|MG1|MG12|109-|2100|EA560|H7N|HJ)\b/.test(combined)) {
    typeId = 'mechanical-seal';
    reason = 'Terdeteksi Mechanical Seal pompa';
    confidence = 'auto';
  } else if (/\b(HYD|HYDRAULIC|U[- ]?CUP|WIPER|DHS|DKB|IDI|ISI|UN\d|UHS|LBH|DAS|SPG|PISTON|ROD)\b/.test(combined)) {
    typeId = 'hydraulic-seal';
    reason = 'Terdeteksi Seal Hidrolik / Wiper / Piston';
    confidence = 'auto';
  } else if (/\b(TB|SB|TCK|VC|KC|VB)\b/.test(combined)) {
    typeId = 'tb-sb-seal';
    reason = 'Terdeteksi tipe TB/SB Metal Outer Case Oil Seal';
    confidence = 'auto';
  } else if (/\b(TA|SA|TBY|SBY)\b/.test(combined)) {
    typeId = 'ta-sa-seal';
    reason = 'Terdeteksi tipe TA/SA Inner Metal Case Oil Seal';
    confidence = 'auto';
  } else if (/\b(SC|OSL|AS|B1)\b/.test(combined)) {
    typeId = 'sc-seal';
    reason = 'Terdeteksi tipe SC Single Lip Oil Seal';
    confidence = 'auto';
  } else if (/\b(TC|TCN|TCV|TCY|TC4|WST|BASL|HMSA|R23|DC)\b/.test(combined) || dimMatch) {
    typeId = 'tc-seal';
    reason = dimMatch
      ? `Terdeteksi ukuran Oil Seal ${dimensions} (standar TC Double Lip)`
      : 'Terdeteksi kode TC Double Lip Oil Seal';
    confidence = 'auto';
  }

  const meta = getSealTypeMeta(typeId);
  return {
    typeId,
    typeName: meta.name,
    shortName: meta.shortName,
    dimensions,
    confidence,
    reason,
    meta
  };
}
