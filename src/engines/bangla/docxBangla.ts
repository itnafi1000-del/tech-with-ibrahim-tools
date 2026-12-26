import JSZip from 'jszip';
import {
  bijoyToUnicode,
  convertMixedUnicodeToBijoy,
  hasUnicodeBangla,
  isBijoyFontName,
  looksLikeBijoyText,
} from './bijoy';

export type DocxRunScript = 'bijoy' | 'unicode_bangla' | 'english';

export interface DocxTextRun {
  rawText: string;
  displayUnicodeText: string;
  fontFamily: string;
  script: DocxRunScript;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fontSizePt: number;
  colorHex: string;
}

export interface DocxParagraphBlock {
  kind: 'h1' | 'h2' | 'h3' | 'li' | 'p';
  align: 'left' | 'center' | 'right' | 'justify';
  runs: DocxTextRun[];
}

export interface DocxTableBlock {
  kind: 'table';
  rows: DocxParagraphBlock[][][];
}

export type DocxBlock = DocxParagraphBlock | DocxTableBlock;

export interface DocxBanglaStats {
  bijoyRuns: number;
  unicodeBanglaRuns: number;
  englishRuns: number;
  detectedFonts: string[];
  totalParagraphs: number;
  totalTables: number;
}

export interface ParsedDocxDocument {
  blocks: DocxBlock[];
  stats: DocxBanglaStats;
}

interface StyleMeta {
  fontFamily?: string;
  fontSizePt?: number;
  bold?: boolean;
  italic?: boolean;
  basedOn?: string;
}

interface StyleMapInfo {
  defaultFont: string;
  defaultSizePt: number;
  styles: Map<string, StyleMeta>;
}

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function attrW(el: Element | null | undefined, name: string): string | null {
  if (!el) return null;
  return (
    el.getAttribute(`w:${name}`) ||
    el.getAttributeNS(W_NS, name) ||
    el.getAttribute(name) ||
    null
  );
}

function firstChildByLocalName(el: Element | null | undefined, localName: string): Element | null {
  if (!el) return null;
  for (const child of Array.from(el.children)) {
    if (child.localName === localName || child.tagName === `w:${localName}`) {
      return child;
    }
  }
  return null;
}

function childrenByLocalName(el: Element | null | undefined, localName: string): Element[] {
  if (!el) return [];
  const out: Element[] = [];
  for (const child of Array.from(el.children)) {
    if (child.localName === localName || child.tagName === `w:${localName}`) {
      out.push(child);
    }
  }
  return out;
}

function extractFontFromRFonts(rFonts: Element | null): string | undefined {
  if (!rFonts) return undefined;
  return (
    attrW(rFonts, 'ascii') ||
    attrW(rFonts, 'hAnsi') ||
    attrW(rFonts, 'cs') ||
    attrW(rFonts, 'eastAsia') ||
    undefined
  );
}

function parseBoolToggle(el: Element | null): boolean | undefined {
  if (!el) return undefined;
  const v = attrW(el, 'val');
  if (!v) return true;
  return v !== '0' && v.toLowerCase() !== 'false';
}

function parseSizePt(rPr: Element | null): number | undefined {
  const sz = firstChildByLocalName(rPr, 'sz') || firstChildByLocalName(rPr, 'szCs');
  const val = attrW(sz, 'val');
  if (!val) return undefined;
  const halfPts = Number(val);
  if (!Number.isFinite(halfPts) || halfPts <= 0) return undefined;
  return Math.round((halfPts / 2) * 10) / 10;
}

function parseStylesXml(xmlText: string | undefined): StyleMapInfo {
  const info: StyleMapInfo = {
    defaultFont: 'Calibri',
    defaultSizePt: 11,
    styles: new Map(),
  };
  if (!xmlText) return info;

  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const docDefaults = Array.from(doc.getElementsByTagName('*')).find(
    (n) => n.localName === 'docDefaults',
  );
  if (docDefaults) {
    const rPrDef = firstChildByLocalName(
      firstChildByLocalName(docDefaults, 'rPrDefault'),
      'rPr',
    );
    const defFont = extractFontFromRFonts(firstChildByLocalName(rPrDef, 'rFonts'));
    if (defFont) info.defaultFont = defFont;
    const defSize = parseSizePt(rPrDef);
    if (defSize) info.defaultSizePt = defSize;
  }

  for (const styleEl of Array.from(doc.getElementsByTagName('*'))) {
    if (styleEl.localName !== 'style') continue;
    const styleId = attrW(styleEl, 'styleId');
    if (!styleId) continue;
    const rPr = firstChildByLocalName(styleEl, 'rPr');
    const basedOnEl = firstChildByLocalName(styleEl, 'basedOn');
    info.styles.set(styleId, {
      fontFamily: extractFontFromRFonts(firstChildByLocalName(rPr, 'rFonts')),
      fontSizePt: parseSizePt(rPr),
      bold: parseBoolToggle(firstChildByLocalName(rPr, 'b')),
      italic: parseBoolToggle(firstChildByLocalName(rPr, 'i')),
      basedOn: attrW(basedOnEl, 'val') ?? undefined,
    });
  }

  return info;
}

function resolveStyleMeta(styleId: string | undefined, map: StyleMapInfo): StyleMeta {
  const resolved: StyleMeta = {
    fontFamily: map.defaultFont,
    fontSizePt: map.defaultSizePt,
    bold: false,
    italic: false,
  };
  if (!styleId) return resolved;

  const chain: StyleMeta[] = [];
  let cur: string | undefined = styleId;
  const visited = new Set<string>();
  while (cur && !visited.has(cur)) {
    visited.add(cur);
    const meta = map.styles.get(cur);
    if (!meta) break;
    chain.unshift(meta);
    cur = meta.basedOn;
  }

  for (const meta of chain) {
    if (meta.fontFamily) resolved.fontFamily = meta.fontFamily;
    if (meta.fontSizePt) resolved.fontSizePt = meta.fontSizePt;
    if (meta.bold !== undefined) resolved.bold = meta.bold;
    if (meta.italic !== undefined) resolved.italic = meta.italic;
  }
  return resolved;
}

function classifyRun(rawText: string, fontFamily: string): DocxRunScript {
  if (hasUnicodeBangla(rawText)) {
    return 'unicode_bangla';
  }
  if (isBijoyFontName(fontFamily)) {
    return 'bijoy';
  }
  if (looksLikeBijoyText(rawText)) {
    return 'bijoy';
  }
  return 'english';
}

function extractRunText(rEl: Element): string {
  let text = '';
  for (const child of Array.from(rEl.children)) {
    if (child.localName === 't') {
      text += child.textContent ?? '';
    } else if (child.localName === 'tab') {
      text += '    ';
    } else if (child.localName === 'br' || child.localName === 'cr') {
      text += '\n';
    }
  }
  return text;
}

function parseParagraphElement(
  pEl: Element,
  styleMap: StyleMapInfo,
  stats: DocxBanglaStats,
  fontSet: Set<string>,
): DocxParagraphBlock | null {
  const pPr = firstChildByLocalName(pEl, 'pPr');
  const pStyleId = attrW(firstChildByLocalName(pPr, 'pStyle'), 'val') ?? undefined;
  const pMeta = resolveStyleMeta(pStyleId, styleMap);

  let kind: DocxParagraphBlock['kind'] = 'p';
  const styleLc = (pStyleId ?? '').toLowerCase();
  if (styleLc.includes('heading1') || styleLc === 'title') kind = 'h1';
  else if (styleLc.includes('heading2') || styleLc === 'subtitle') kind = 'h2';
  else if (styleLc.includes('heading3')) kind = 'h3';
  else if (firstChildByLocalName(pPr, 'numPr')) kind = 'li';

  const jcVal = (attrW(firstChildByLocalName(pPr, 'jc'), 'val') ?? '').toLowerCase();
  let align: DocxParagraphBlock['align'] = 'left';
  if (jcVal === 'center') align = 'center';
  else if (jcVal === 'right' || jcVal === 'end') align = 'right';
  else if (jcVal === 'both' || jcVal === 'distribute') align = 'justify';

  const rawRuns: DocxTextRun[] = [];
  const collectRuns = (container: Element) => {
    for (const child of Array.from(container.children)) {
      if (child.localName === 'hyperlink' || child.localName === 'sdtContent' || child.localName === 'sdt') {
        collectRuns(child);
        continue;
      }
      if (child.localName !== 'r') continue;

      const rawText = extractRunText(child);
      if (!rawText) continue;

      const rPr = firstChildByLocalName(child, 'rPr');
      const rStyleId = attrW(firstChildByLocalName(rPr, 'rStyle'), 'val') ?? undefined;
      const rStyleMeta = rStyleId ? resolveStyleMeta(rStyleId, styleMap) : undefined;
      const runFont =
        extractFontFromRFonts(firstChildByLocalName(rPr, 'rFonts')) ||
        rStyleMeta?.fontFamily ||
        pMeta.fontFamily ||
        styleMap.defaultFont;
      const fontSizePt = parseSizePt(rPr) || rStyleMeta?.fontSizePt || pMeta.fontSizePt || 11;
      const bold = parseBoolToggle(firstChildByLocalName(rPr, 'b')) ?? rStyleMeta?.bold ?? pMeta.bold ?? false;
      const italic = parseBoolToggle(firstChildByLocalName(rPr, 'i')) ?? rStyleMeta?.italic ?? pMeta.italic ?? false;
      const underline = Boolean(firstChildByLocalName(rPr, 'u'));
      const colorRaw = attrW(firstChildByLocalName(rPr, 'color'), 'val');
      const colorHex =
        colorRaw && /^[0-9A-Fa-f]{6}$/.test(colorRaw) ? `#${colorRaw}` : '#0f172a';

      const script = classifyRun(rawText, runFont);
      rawRuns.push({
        rawText,
        displayUnicodeText: rawText,
        fontFamily: runFont,
        script,
        bold,
        italic,
        underline,
        fontSizePt,
        colorHex,
      });
    }
  };

  collectRuns(pEl);
  if (rawRuns.length === 0) return null;

  // Merge adjacent runs with identical formatting & font (handles MS Word split runs
  // such as <w:r><w:t>w</w:t></w:r><w:proofErr/><w:r><w:t>K</w:t></w:r> -> "wK")
  // BEFORE decoding Bijoy ANSI so pre-kars and conjuncts never split across run boundaries.
  const runs: DocxTextRun[] = [];
  for (const r of rawRuns) {
    const prev = runs[runs.length - 1];
    const canMerge =
      prev &&
      prev.script === r.script &&
      prev.fontFamily.toLowerCase() === r.fontFamily.toLowerCase() &&
      prev.bold === r.bold &&
      prev.italic === r.italic &&
      prev.underline === r.underline &&
      prev.fontSizePt === r.fontSizePt &&
      prev.colorHex === r.colorHex;
    if (canMerge) {
      prev.rawText += r.rawText;
    } else {
      runs.push({ ...r });
    }
  }

  // Decode merged Bijoy runs and record stats once per final run
  for (const r of runs) {
    r.displayUnicodeText = r.script === 'bijoy' ? bijoyToUnicode(r.rawText) : r.rawText;
    if (r.rawText.trim().length > 0) {
      fontSet.add(r.fontFamily);
      if (r.script === 'bijoy') stats.bijoyRuns += 1;
      else if (r.script === 'unicode_bangla') stats.unicodeBanglaRuns += 1;
      else stats.englishRuns += 1;
    }
  }

  stats.totalParagraphs += 1;
  return { kind, align, runs };
}

function parseTableElement(
  tblEl: Element,
  styleMap: StyleMapInfo,
  stats: DocxBanglaStats,
  fontSet: Set<string>,
): DocxTableBlock {
  const rows: DocxParagraphBlock[][][] = [];
  for (const trEl of childrenByLocalName(tblEl, 'tr')) {
    const rowCells: DocxParagraphBlock[][] = [];
    for (const tcEl of childrenByLocalName(trEl, 'tc')) {
      const cellParas: DocxParagraphBlock[] = [];
      for (const pEl of childrenByLocalName(tcEl, 'p')) {
        const parsed = parseParagraphElement(pEl, styleMap, stats, fontSet);
        if (parsed) cellParas.push(parsed);
      }
      rowCells.push(cellParas);
    }
    if (rowCells.length > 0) rows.push(rowCells);
  }
  stats.totalTables += 1;
  return { kind: 'table', rows };
}

export async function parseDocxWithFontAwareness(
  arrayBuffer: ArrayBuffer,
): Promise<ParsedDocxDocument> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) {
    throw new Error('Invalid .docx archive: missing word/document.xml.');
  }
  const stylesXml = await zip.file('word/styles.xml')?.async('string');
  const styleMap = parseStylesXml(stylesXml);

  const xmlDoc = new DOMParser().parseFromString(docXml, 'application/xml');
  const body = Array.from(xmlDoc.getElementsByTagName('*')).find((n) => n.localName === 'body');
  if (!body) {
    throw new Error('Invalid .docx structure: missing document body.');
  }

  const fontSet = new Set<string>();
  const stats: DocxBanglaStats = {
    bijoyRuns: 0,
    unicodeBanglaRuns: 0,
    englishRuns: 0,
    detectedFonts: [],
    totalParagraphs: 0,
    totalTables: 0,
  };
  const blocks: DocxBlock[] = [];

  for (const child of Array.from(body.children)) {
    if (child.localName === 'p') {
      const p = parseParagraphElement(child, styleMap, stats, fontSet);
      if (p) blocks.push(p);
    } else if (child.localName === 'tbl') {
      const t = parseTableElement(child, styleMap, stats, fontSet);
      if (t.rows.length > 0) blocks.push(t);
    }
  }

  stats.detectedFonts = Array.from(fontSet);
  return { blocks, stats };
}

function setRunFont(doc: Document, rEl: Element, fontName: string): void {
  let rPr = firstChildByLocalName(rEl, 'rPr');
  if (!rPr) {
    rPr = doc.createElementNS(W_NS, 'w:rPr');
    rEl.insertBefore(rPr, rEl.firstChild);
  }
  let rFonts = firstChildByLocalName(rPr, 'rFonts');
  if (!rFonts) {
    rFonts = doc.createElementNS(W_NS, 'w:rFonts');
    rPr.insertBefore(rFonts, rPr.firstChild);
  }
  rFonts.setAttribute('w:ascii', fontName);
  rFonts.setAttribute('w:hAnsi', fontName);
  rFonts.setAttribute('w:cs', fontName);
  rFonts.setAttribute('w:eastAsia', fontName);
}

function convertXmlPartInPlace(
  xmlText: string,
  styleMap: StyleMapInfo,
  mode: 'bijoy-to-unicode' | 'unicode-to-bijoy',
): { xml: string; convertedRuns: number } {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  let convertedRuns = 0;

  const paragraphs = Array.from(doc.getElementsByTagName('*')).filter((n) => n.localName === 'p');
  for (const pEl of paragraphs) {
    const pPr = firstChildByLocalName(pEl, 'pPr');
    const pStyleId = attrW(firstChildByLocalName(pPr, 'pStyle'), 'val') ?? undefined;
    const pMeta = resolveStyleMeta(pStyleId, styleMap);

    const runNodes = Array.from(pEl.getElementsByTagName('*')).filter((n) => n.localName === 'r');

    interface RawXmlRunInfo {
      el: Element;
      tNodes: Element[];
      fullText: string;
      font: string;
      styleKey: string;
      script: DocxRunScript;
    }

    const xmlRuns: RawXmlRunInfo[] = [];
    for (const rEl of runNodes) {
      const rPr = firstChildByLocalName(rEl, 'rPr');
      const rStyleId = attrW(firstChildByLocalName(rPr, 'rStyle'), 'val') ?? undefined;
      const rStyleMeta = rStyleId ? resolveStyleMeta(rStyleId, styleMap) : undefined;
      const runFont =
        extractFontFromRFonts(firstChildByLocalName(rPr, 'rFonts')) ||
        rStyleMeta?.fontFamily ||
        pMeta.fontFamily ||
        styleMap.defaultFont;

      const tNodes = childrenByLocalName(rEl, 't');
      if (tNodes.length === 0) continue;

      const fullText = tNodes.map((t) => t.textContent ?? '').join('');
      if (!fullText) continue;

      const bold = parseBoolToggle(firstChildByLocalName(rPr, 'b')) ?? rStyleMeta?.bold ?? pMeta.bold ?? false;
      const italic = parseBoolToggle(firstChildByLocalName(rPr, 'i')) ?? rStyleMeta?.italic ?? pMeta.italic ?? false;
      const sizePt = parseSizePt(rPr) || rStyleMeta?.fontSizePt || pMeta.fontSizePt || 11;
      const colorRaw = attrW(firstChildByLocalName(rPr, 'color'), 'val') ?? '';
      const styleKey = `${runFont.toLowerCase()}|${bold}|${italic}|${sizePt}|${colorRaw}`;
      xmlRuns.push({
        el: rEl,
        tNodes,
        fullText,
        font: runFont,
        styleKey,
        script: classifyRun(fullText, runFont),
      });
    }

    // Group adjacent Bijoy runs sharing identical formatting (ignoring <w:proofErr/> siblings)
    // so split pre-kars/conjuncts decode as one continuous string without breaking glyphs.
    const groups: RawXmlRunInfo[][] = [];
    for (const xr of xmlRuns) {
      const lastGroup = groups[groups.length - 1];
      const prev = lastGroup?.[lastGroup.length - 1];
      const canJoin =
        mode === 'bijoy-to-unicode' &&
        prev &&
        prev.script === 'bijoy' &&
        xr.script === 'bijoy' &&
        prev.styleKey === xr.styleKey &&
        prev.el.parentElement === xr.el.parentElement;
      if (canJoin) {
        lastGroup.push(xr);
      } else {
        groups.push([xr]);
      }
    }

    for (const group of groups) {
      const first = group[0];
      if (mode === 'bijoy-to-unicode' && first.script === 'bijoy') {
        const mergedText = group.map((g) => g.fullText).join('');
        first.tNodes[0].textContent = bijoyToUnicode(mergedText);
        first.tNodes[0].setAttribute('xml:space', 'preserve');
        for (let ti = 1; ti < first.tNodes.length; ti++) {
          first.tNodes[ti].textContent = '';
        }
        setRunFont(doc, first.el, 'Nirmala UI');
        for (let gi = 1; gi < group.length; gi++) {
          for (const t of group[gi].tNodes) {
            t.textContent = '';
          }
          setRunFont(doc, group[gi].el, 'Nirmala UI');
        }
        convertedRuns += group.length;
      } else if (mode === 'unicode-to-bijoy' && first.script === 'unicode_bangla') {
        first.tNodes.forEach((t, idx) => {
          const orig = t.textContent ?? '';
          if (orig) {
            t.textContent = convertMixedUnicodeToBijoy(orig, true);
            if (idx === 0) t.setAttribute('xml:space', 'preserve');
          }
        });
        setRunFont(doc, first.el, 'SutonnyMJ');
        convertedRuns += 1;
      }
    }
  }

  return {
    xml: new XMLSerializer().serializeToString(doc),
    convertedRuns,
  };
}

/**
 * Converts a .docx file between Bijoy (SutonnyMJ) and Unicode Bangla (Avro/Nirmala UI)
 * in-place while preserving tables, layout, images, and untouched English runs.
 */
export async function convertDocxEncoding(
  arrayBuffer: ArrayBuffer,
  mode: 'bijoy-to-unicode' | 'unicode-to-bijoy',
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const stylesXml = await zip.file('word/styles.xml')?.async('string');
  const styleMap = parseStylesXml(stylesXml);

  const partNames = Object.keys(zip.files).filter((name) =>
    /^word\/(document|header\d*|footer\d*)\.xml$/i.test(name),
  );

  for (const partName of partNames) {
    const file = zip.file(partName);
    if (!file) continue;
    const xmlText = await file.async('string');
    const result = convertXmlPartInPlace(xmlText, styleMap, mode);
    if (result.convertedRuns > 0 || partName === 'word/document.xml') {
      zip.file(partName, result.xml);
    }
  }

  return zip.generateAsync({ type: 'uint8array' });
}
