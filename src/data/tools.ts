import type { ToolMeta, ToolSuiteId, ToolSuiteMeta } from '../types/tool';

export const TOOL_SUITES: ToolSuiteMeta[] = [
  {
    id: 'studio',
    title: 'Shopkeeper & Studio Suite',
    description:
      'High-speed print shop & photo studio utilities: 4R/A4 photo sheets, CR80 ID printing, job photo packs, toner saver, Bangla templates, cash memo & QR standees.',
    icon: 'Store',
    accentColor: 'indigo',
  },
  {
    id: 'text',
    title: 'Bangla & Text Suite',
    description:
      'Client-side Avro phonetic Banglish-to-Bangla, Bijoy ANSI/Unicode conversion, text diffing, word analysis, ASCII art & typing speed tests.',
    icon: 'Languages',
    accentColor: 'emerald',
  },
  {
    id: 'pdf',
    title: 'PDF Suite',
    description:
      'Merge, split, compress, organize, extract, convert Word/Image to PDF & back, plus instant front-and-back NID A4 PDF layout — 100% offline.',
    icon: 'FileText',
    accentColor: 'rose',
  },
  {
    id: 'image',
    title: 'Image & Scanner Suite',
    description:
      'Perspective document scanner, passport & BD govt job photo makers, background removal, OCR text extraction, Lanczos upscaler, filters & watermark cleaner.',
    icon: 'Image',
    accentColor: 'sky',
  },
  {
    id: 'documents',
    title: 'Document & Career Suite',
    description:
      'ATS-friendly CV maker, resume compatibility checker, branded invoices, printable certificates, and double-sided visiting cards.',
    icon: 'Briefcase',
    accentColor: 'amber',
  },
  {
    id: 'cards',
    title: 'Social & Greeting Card Suite',
    description:
      'Ready-to-export birthday greetings and social showcase cards for Facebook, Instagram, TikTok, and YouTube.',
    icon: 'Sparkles',
    accentColor: 'fuchsia',
  },
  {
    id: 'bd',
    title: 'Bangladesh Local Utility Suite',
    description:
      'Bangladesh NID field reader, intercity railway schedule lookup, BDIX mirror speed tester, and courier parcel fraud checker.',
    icon: 'MapPin',
    accentColor: 'teal',
  },
  {
    id: 'utils',
    title: 'Developer, QR, Media & Calculators',
    description:
      'QR maker & scanner, spreadsheet viewer, CSPRNG password generator, color & URL tools, BD GPA/BMI/Age calculators, WHOIS, speedtest & link tools.',
    icon: 'Wrench',
    accentColor: 'violet',
  },
];

export const TOOLS: ToolMeta[] = [
  // =========================================================================
  // Suite A: Shopkeeper & Studio Suite (8 Tools)
  // =========================================================================
  {
    id: 'photo-print-sheet',
    slug: 'photo-print-sheet',
    title: 'Photo Print Sheet Maker',
    description:
      'Build 4R, 5R, or A4 mixed Passport & Stamp photo grids with formal suit/tie overlays, brightness/contrast tuning, cut guides, and 300-DPI direct print.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['passport', 'stamp', '4r', 'a4', '5r', 'photo', 'sheet', 'suit', 'tie', 'print', 'studio'],
    icon: 'Grid',
    pinDefault: true,
    requiresWasmPack: false,
  },
  {
    id: 'id-print-studio',
    slug: 'id-print-studio',
    title: 'ID Card Print Studio',
    description:
      'Align front and back ID/NID cards on a single A4 sheet at exact CR80 (85.6x54mm) or 115% zoom with multi-card batching and Toner-Saver filter.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['id', 'nid', 'cr80', 'smart card', 'front', 'back', 'a4', 'print', 'batch', 'toner'],
    icon: 'CreditCard',
    pinDefault: true,
    requiresWasmPack: false,
  },
  {
    id: 'govt-job-pack',
    slug: 'govt-job-pack',
    title: 'Govt Job Application Pack',
    description:
      'Generate Teletalk-compliant 300x300px (<=100KB) photo, 300x80px (<=60KB) signature with white cleaner, and resized PDF in one zip bundle.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['teletalk', 'govt job', '300x300', '300x80', 'signature', 'bcs', 'zip', 'kb', 'resize'],
    icon: 'FolderArchive',
    pinDefault: true,
    requiresWasmPack: false,
  },
  {
    id: 'toner-saver-enhancer',
    slug: 'toner-saver-enhancer',
    title: 'Toner-Saver Document Enhancer',
    description:
      'Convert shadowed phone photos of documents into crisp pure-white backgrounds with sharp black text using Web Worker Sauvola/Otsu thresholding.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['toner', 'sauvola', 'otsu', 'threshold', 'black and white', 'photocopy', 'scan', 'clean'],
    icon: 'Contrast',
    pinDefault: true,
    requiresWasmPack: false,
  },
  {
    id: 'bangla-form-templates',
    slug: 'bangla-form-templates',
    title: 'Bangla Form & Letter Templates',
    description:
      'Editable and printable A4 templates for job applications, leave letters, character/income/citizenship certificates, rental agreements, affidavits & posters.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['bangla', 'form', 'application', 'certificate', 'affidavit', 'rental', 'template', 'print'],
    icon: 'FileSpreadsheet',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'bangla-compose-pad',
    slug: 'bangla-compose-pad',
    title: 'Bangla Compose & Voice Pad',
    description:
      'Type Bangla effortlessly with Avro Phonetic or Bijoy keyboard mapping plus Web Speech voice typing, instant Unicode/Bijoy export & A4 printing.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['bangla', 'compose', 'avro', 'bijoy', 'voice', 'typing', 'editor', 'a4', 'print'],
    icon: 'Keyboard',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'shop-cash-memo',
    slug: 'shop-cash-memo',
    title: 'Shop Cash Memo & Due Ledger',
    description:
      'One-click service presets, A4 & 80mm thermal POS receipts, bKash/Nagad payment QR, and persistent IndexedDB daily income & due ledger with XLSX/JSON export.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['cash memo', 'receipt', 'pos', 'thermal', '80mm', 'due', 'ledger', 'bkash', 'nagad', 'income'],
    icon: 'Receipt',
    pinDefault: true,
    requiresWasmPack: false,
  },
  {
    id: 'shop-qr-standee',
    slug: 'shop-qr-standee',
    title: 'Shop Payment & Wi-Fi QR Standee',
    description:
      'Create printable counter standee posters for bKash, Nagad, Rocket payments or one-scan Customer Wi-Fi auto-connect QR codes.',
    suite: 'studio',
    executionMode: 'offline',
    keywords: ['qr', 'standee', 'poster', 'bkash', 'nagad', 'rocket', 'wifi', 'counter', 'shop'],
    icon: 'QrCode',
    pinDefault: false,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite B: Bangla & Text Suite (8 Tools)
  // =========================================================================
  {
    id: 'banglish-to-bangla',
    slug: 'banglish-to-bangla',
    title: 'Banglish to Bangla (Avro Phonetic)',
    description:
      'Offline phonetic engine converting Romanized Banglish text into accurate Unicode Bangla in real time with keyboard-free convenience.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['avro', 'banglish', 'bangla', 'phonetic', 'unicode', 'transliterate'],
    icon: 'Type',
    pinDefault: true,
    requiresWasmPack: false,
  },
  {
    id: 'bangla-to-banglish',
    slug: 'bangla-to-banglish',
    title: 'Bangla to Banglish Transliterator',
    description:
      'Reverse phonetic transliterator converting Unicode Bangla scripts into clean, readable Romanized Banglish text offline.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['bangla', 'banglish', 'roman', 'transliterate', 'reverse'],
    icon: 'ArrowLeftRight',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'unicode-bijoy',
    slug: 'unicode-bijoy',
    title: 'Unicode ↔ Bijoy ANSI Converter',
    description:
      'Bidirectional converter between Unicode Bangla and Bijoy ANSI (SutonnyMJ) with complete conjunct ligature and kar-reordering support.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['unicode', 'bijoy', 'sutonnymj', 'ansi', 'converter', 'bangla'],
    icon: 'RefreshCw',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'text-analyzer',
    slug: 'text-analyzer',
    title: 'Text & Word Frequency Analyzer',
    description:
      'Count words, characters, sentences, paragraphs, estimated reading/speaking time, and top keyword frequency offline.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['word count', 'character', 'reading time', 'frequency', 'analyzer', 'seo'],
    icon: 'BarChart3',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'text-diff',
    slug: 'text-diff',
    title: 'Side-by-Side & Inline Text Diff',
    description:
      'Compare two text snippets or code blocks line-by-line and word-by-word using a Myers diff viewer with highlighted additions and deletions.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['diff', 'compare', 'merge', 'changes', 'myers', 'text'],
    icon: 'GitCompare',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'lorem-ipsum',
    slug: 'lorem-ipsum',
    title: 'Placeholder Text Generator',
    description:
      'Generate configurable paragraphs, sentences, words, or HTML lists of clean Lorem Ipsum placeholder text for mockups and layouts.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['lorem', 'ipsum', 'placeholder', 'dummy', 'text', 'generator'],
    icon: 'AlignLeft',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'text-to-ascii',
    slug: 'text-to-ascii',
    title: 'Text to ASCII Banner Art',
    description:
      'Render bold multi-font ASCII banner text for terminal headers, README files, and code comments with one-click copy.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['ascii', 'banner', 'figlet', 'font', 'art', 'text'],
    icon: 'Terminal',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'typing-test',
    slug: 'typing-test',
    title: 'Typing Speed & Accuracy Test',
    description:
      'Measure real-time WPM, CPM, accuracy percentage, and per-second speed chart across 30s, 60s, and 120s practice modes.',
    suite: 'text',
    executionMode: 'offline',
    keywords: ['typing', 'wpm', 'cpm', 'speed', 'accuracy', 'practice', 'test'],
    icon: 'Gauge',
    pinDefault: false,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite C: PDF Suite (12 Tools)
  // =========================================================================
  {
    id: 'pdf-merger',
    slug: 'pdf-merger',
    title: 'PDF Merger',
    description:
      'Combine multiple PDF documents in custom order directly in your browser without uploading private files anywhere.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'merge', 'combine', 'join', 'offline'],
    icon: 'Files',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-splitter',
    slug: 'pdf-splitter',
    title: 'PDF Splitter',
    description:
      'Split a PDF into individual pages or custom page-range chunks and download them cleanly.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'split', 'range', 'divide', 'pages'],
    icon: 'Scissors',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-compressor',
    slug: 'pdf-compressor',
    title: 'PDF Compressor',
    description:
      'Shrink oversized PDF files by optimizing structure or rasterizing pages at configurable DPI & JPEG quality levels.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'compress', 'reduce', 'size', 'kb', 'mb', 'optimize'],
    icon: 'Minimize2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-page-organizer',
    slug: 'pdf-page-organizer',
    title: 'PDF Page Organizer',
    description:
      'Visually inspect PDF page thumbnails to reorder, rotate 90/180/270 degrees, duplicate, or delete pages before saving.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'organize', 'reorder', 'rotate', 'duplicate', 'delete', 'thumbnail'],
    icon: 'LayoutGrid',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-page-extractor',
    slug: 'pdf-page-extractor',
    title: 'PDF Page Extractor',
    description:
      'Pick exact pages or ranges (e.g., 1-3, 5, 8) and export them as a clean standalone PDF document.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'extract', 'pages', 'subset', 'export'],
    icon: 'FileOutput',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-page-remover',
    slug: 'pdf-page-remover',
    title: 'PDF Page Remover',
    description:
      'Select unwanted blank or extra pages from any PDF and export a clean document with those pages removed.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'remove', 'delete', 'pages', 'clean'],
    icon: 'FileMinus',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'image-to-pdf',
    slug: 'image-to-pdf',
    title: 'Image to PDF Converter',
    description:
      'Convert JPG, PNG, and WebP photos into A4, Letter, or Fit-to-Image multi-page PDF documents with margin and orientation controls.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['image', 'jpg', 'png', 'pdf', 'convert', 'a4'],
    icon: 'FileImage',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-to-image',
    slug: 'pdf-to-image',
    title: 'PDF to Image Converter',
    description:
      'Render PDF pages to crisp JPG, PNG, or WebP images at selectable scale/DPI with individual or batch zip download.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'image', 'jpg', 'png', 'webp', 'render', 'export'],
    icon: 'Images',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-image-extractor',
    slug: 'pdf-image-extractor',
    title: 'PDF Embedded Image Extractor',
    description:
      'Inspect PDF pages and extract embedded raster images or high-res page snapshots directly in the browser.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'extract', 'images', 'embedded', 'assets'],
    icon: 'ImageDown',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'pdf-to-word',
    slug: 'pdf-to-word',
    title: 'PDF to Word (.docx)',
    description:
      'Extract structured paragraphs and pages from PDF files into an editable Microsoft Word (.docx) document offline.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['pdf', 'word', 'docx', 'convert', 'editable'],
    icon: 'FileType2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'word-to-pdf',
    slug: 'word-to-pdf',
    title: 'Word (.docx) to PDF',
    description:
      'Convert .docx Word documents into clean formatted A4 previews, printable layouts, and downloadable PDF files offline.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['word', 'docx', 'pdf', 'convert', 'mammoth', 'print'],
    icon: 'FileCheck2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'nid-to-pdf',
    slug: 'nid-to-pdf',
    title: 'NID Front & Back to A4 PDF',
    description:
      'Place National ID front and back scans neatly onto a single A4 PDF page with optional Toner-Saver contrast and CR80 sizing.',
    suite: 'pdf',
    executionMode: 'offline',
    keywords: ['nid', 'pdf', 'front', 'back', 'a4', 'id card', 'smart card'],
    icon: 'IdCard',
    pinDefault: true,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite D: Image & Scanner Suite (14 Tools)
  // =========================================================================
  {
    id: 'bd-govt-job-photo-resizer',
    slug: 'bd-govt-job-photo-resizer',
    title: 'BD Govt Job Photo & Signature Resizer',
    description:
      'Exact 300x300px (<=100KB) photo and 300x80px (<=60KB) signature creator with binary-search JPEG KB compression and crop alignment.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['bd', 'govt job', '300x300', '300x80', '100kb', '60kb', 'teletalk', 'signature'],
    icon: 'Maximize2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'passport-photo-maker',
    slug: 'passport-photo-maker',
    title: 'Global Passport Photo Maker',
    description:
      '8 country size presets (BD, EU, US, India, Pakistan, Japan, China, General) with background replacement, formal attire overlays & printable sheet.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['passport', 'visa', 'photo', 'bd', 'us', 'eu', 'india', 'background', 'suit'],
    icon: 'UserSquare2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'img-bg-remover',
    slug: 'img-bg-remover',
    title: 'Image Background Remover',
    description:
      'Remove backgrounds offline with smart chroma/edge segmentation or optional cached AI WASM model, plus solid/blur/gradient/custom backdrops.',
    suite: 'image',
    executionMode: 'hybrid',
    keywords: ['background', 'remove', 'transparent', 'png', 'cutout', 'ai', 'wasm'],
    icon: 'Eraser',
    pinDefault: false,
    requiresWasmPack: true,
  },
  {
    id: 'img-compressor',
    slug: 'img-compressor',
    title: 'Image Compressor (KB Target)',
    description:
      'Compress JPG, PNG, and WebP images by quality percentage or exact target KB limit with instant before/after size comparison.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['compress', 'kb', 'jpg', 'png', 'webp', 'optimize', 'shrink'],
    icon: 'Shrink',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'img-upscaler',
    slug: 'img-upscaler',
    title: 'Image Upscaler (Lanczos + Sharp)',
    description:
      'Upscale low-resolution photos 1.5x, 2x, 3x, or 4x in a Web Worker using multi-tap Lanczos resampling and adaptive unsharp masking.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['upscale', 'hd', 'enhance', 'lanczos', 'sharpen', '2x', '4x'],
    icon: 'ZoomIn',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'gemini-watermark-remover',
    slug: 'gemini-watermark-remover',
    title: 'Corner Watermark Cleaner',
    description:
      'Client-side reverse alpha blending & smart corner texture inpainting to clean translucent corner marks cleanly without server uploads.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['watermark', 'gemini', 'corner', 'inpaint', 'clean', 'alpha'],
    icon: 'Wand2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'blur-faces',
    slug: 'blur-faces',
    title: 'Privacy Face & Region Blur',
    description:
      'Protect privacy by drawing or auto-detecting regions to apply Gaussian blur or mosaic pixelation before sharing photos.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['blur', 'pixelate', 'face', 'censor', 'privacy', 'redact'],
    icon: 'EyeOff',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'img-text-extractor',
    slug: 'img-text-extractor',
    title: 'Image Text Extractor (OCR)',
    description:
      'Extract editable English and Bangla text from screenshots, scanned pages, and photos using offline-cacheable Tesseract OCR.',
    suite: 'image',
    executionMode: 'hybrid',
    keywords: ['ocr', 'tesseract', 'bangla', 'english', 'extract', 'text', 'image'],
    icon: 'ScanText',
    pinDefault: false,
    requiresWasmPack: true,
  },
  {
    id: 'photo-filter',
    slug: 'photo-filter',
    title: 'Photo Color & Filter Studio',
    description:
      'Apply cinematic presets or fine-tune exposure, contrast, saturation, warmth, and vignette with instant live canvas preview.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['filter', 'exposure', 'contrast', 'saturation', 'warmth', 'vignette', 'edit'],
    icon: 'SlidersHorizontal',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'logo-maker',
    slug: 'logo-maker',
    title: 'Vector Logo & Monogram Maker',
    description:
      'Design crisp brand logos using vector icons, typography, layouts, and color palettes with transparent SVG and high-DPI PNG export.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['logo', 'svg', 'brand', 'icon', 'typography', 'png'],
    icon: 'Shapes',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'img-to-ascii',
    slug: 'img-to-ascii',
    title: 'Image to ASCII Art',
    description:
      'Transform photos into detailed monochrome or ANSI character ASCII art with adjustable width, charset, and contrast.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['ascii', 'image', 'text art', 'monospace', 'convert'],
    icon: 'Code2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'img-to-emoji',
    slug: 'img-to-emoji',
    title: 'Image to Emoji Mosaic',
    description:
      'Convert any picture into a colorful emoji mosaic grid you can copy as text or download as a crisp PNG poster.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['emoji', 'mosaic', 'art', 'photo', 'pixel'],
    icon: 'Smile',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'img-to-base64',
    slug: 'img-to-base64',
    title: 'Image to Base64 & Data URI',
    description:
      'Encode images into Base64 strings, Data URIs, ready-to-paste HTML <img> tags, and CSS background-image snippets.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['base64', 'data uri', 'html', 'css', 'encode', 'image'],
    icon: 'Binary',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'document-scanner',
    slug: 'document-scanner',
    title: 'CamScanner Perspective Document Scanner',
    description:
      'Interactive 4-corner perspective homography cropper with Magic Color, Grayscale & B&W filters and target-KB PDF/JPG export.',
    suite: 'image',
    executionMode: 'offline',
    keywords: ['scanner', 'camscanner', 'perspective', 'homography', 'crop', 'pdf', 'document'],
    icon: 'ScanLine',
    pinDefault: true,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite E: Document & Career Suite (5 Tools)
  // =========================================================================
  {
    id: 'cv-maker',
    slug: 'cv-maker',
    title: 'ATS CV & Resume Builder',
    description:
      '4 professional templates (Classic ATS, Compact, Executive, Modern), PDF/DOCX import, photo crop/zoom, built-in ATS check & A4 PDF print.',
    suite: 'documents',
    executionMode: 'offline',
    keywords: ['cv', 'resume', 'ats', 'job', 'a4', 'pdf', 'template', 'career'],
    icon: 'UserCheck',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'resume-ats-checker',
    slug: 'resume-ats-checker',
    title: 'Resume ATS Compatibility Checker',
    description:
      'Upload a PDF or DOCX resume for a 5-category ATS score breakdown plus optional Job Description keyword matching analysis.',
    suite: 'documents',
    executionMode: 'offline',
    keywords: ['ats', 'resume', 'cv', 'score', 'keywords', 'job description', 'pdf', 'docx'],
    icon: 'ClipboardCheck',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'invoice-generator',
    slug: 'invoice-generator',
    title: 'Branded Invoice Generator',
    description:
      'Create itemized business invoices with auto-filled Shop Branding, tax/discount calculation, multi-currency & A4 print/PDF export.',
    suite: 'documents',
    executionMode: 'offline',
    keywords: ['invoice', 'billing', 'tax', 'discount', 'bdt', 'usd', 'pdf', 'print'],
    icon: 'FileSpreadsheet',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'certificate-maker',
    slug: 'certificate-maker',
    title: 'Certificate Designer',
    description:
      'Design award, completion, or training certificates with custom borders, seals, signatures, shop branding & A4 landscape PDF/print.',
    suite: 'documents',
    executionMode: 'offline',
    keywords: ['certificate', 'award', 'diploma', 'landscape', 'a4', 'print'],
    icon: 'Award',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'visiting-card',
    slug: 'visiting-card',
    title: 'Visiting & Business Card Maker',
    description:
      'Design front and back business cards with QR contact/vCard codes, shop details, and 10-up A4 print sheet export.',
    suite: 'documents',
    executionMode: 'offline',
    keywords: ['visiting card', 'business card', 'vcard', 'qr', 'print', 'a4'],
    icon: 'Contact2',
    pinDefault: false,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite F: Social & Greeting Card Suite (5 Tools)
  // =========================================================================
  {
    id: 'birthday-card',
    slug: 'birthday-card',
    title: 'Birthday Greeting Card Maker',
    description:
      'Create personalized birthday greeting cards with photo frames, festive themes, custom messages, and high-res PNG/print export.',
    suite: 'cards',
    executionMode: 'offline',
    keywords: ['birthday', 'greeting', 'card', 'wish', 'celebration', 'png'],
    icon: 'Cake',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'facebook-card',
    slug: 'facebook-card',
    title: 'Facebook Post & Cover Card Maker',
    description:
      'Design crisp Facebook status, quote, and cover graphics (1200x630 / 820x312) with branded badges and instant PNG download.',
    suite: 'cards',
    executionMode: 'offline',
    keywords: ['facebook', 'post', 'cover', 'social', 'quote', 'card'],
    icon: 'Share2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'instagram-card',
    slug: 'instagram-card',
    title: 'Instagram Square & Story Card Maker',
    description:
      'Build 1080x1080 square and 1080x1920 story visual cards with gradients, device frames, and high-resolution export.',
    suite: 'cards',
    executionMode: 'offline',
    keywords: ['instagram', 'story', 'square', '1080', 'social', 'card'],
    icon: 'Camera',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'tiktok-card',
    slug: 'tiktok-card',
    title: 'TikTok Vertical Promo Card Maker',
    description:
      'Design 9:16 TikTok cover thumbnails and creator promo cards with bold hook typography and clean PNG export.',
    suite: 'cards',
    executionMode: 'offline',
    keywords: ['tiktok', 'vertical', '9:16', 'reels', 'shorts', 'card'],
    icon: 'Clapperboard',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'youtube-card',
    slug: 'youtube-card',
    title: 'YouTube Thumbnail & Channel Card',
    description:
      'Craft high-CTR 1280x720 YouTube thumbnails with bold titles, contrast badges, cutout portraits, and safe-zone guides.',
    suite: 'cards',
    executionMode: 'offline',
    keywords: ['youtube', 'thumbnail', '1280x720', 'channel', 'creator', 'card'],
    icon: 'Youtube',
    pinDefault: false,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite G: Bangladesh Local Utility Suite (4 Tools)
  // =========================================================================
  {
    id: 'bd-nid-reader',
    slug: 'bd-nid-reader',
    title: 'Bangladesh NID Field Reader',
    description:
      'Extract Name, Parents, Date of Birth, and NID Number from Old & Smart Bangladesh NID cards via offline OCR with one-click field copy.',
    suite: 'bd',
    executionMode: 'hybrid',
    keywords: ['bangladesh', 'nid', 'smart card', 'ocr', 'extract', 'dob', 'national id'],
    icon: 'ScanFace',
    pinDefault: false,
    requiresWasmPack: true,
  },
  {
    id: 'bd-train-info',
    slug: 'bd-train-info',
    title: 'Bangladesh Railway Schedule & Routes',
    description:
      'Search Bangladesh Railway intercity trains by train name, number, origin, destination, departure time, and weekly off-day offline.',
    suite: 'bd',
    executionMode: 'hybrid',
    keywords: ['bangladesh', 'train', 'railway', 'schedule', 'intercity', 'off day', 'route'],
    icon: 'TrainFront',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'bdix-tester',
    slug: 'bdix-tester',
    title: 'BDIX Server & Mirror Tester',
    description:
      'Test live reachability and response latency across popular Bangladesh BDIX FTP, TV, and media mirror endpoints from your connection.',
    suite: 'bd',
    executionMode: 'online',
    keywords: ['bdix', 'ftp', 'tv', 'latency', 'ping', 'bangladesh', 'isp'],
    icon: 'Server',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'courier-fraud-checker',
    slug: 'courier-fraud-checker',
    title: 'BD Courier Fraud & Parcel Checker',
    description:
      'Check 11-digit BD mobile operator and parcel delivery/cancellation history across Pathao, Steadfast, and RedX with printable risk report.',
    suite: 'bd',
    executionMode: 'online',
    keywords: ['courier', 'fraud', 'pathao', 'steadfast', 'redx', 'parcel', 'cod', 'bangladesh'],
    icon: 'ShieldAlert',
    pinDefault: false,
    requiresWasmPack: false,
  },

  // =========================================================================
  // Suite H: Developer, QR, Media, Security, Network & Calculator Suite (15 Tools)
  // =========================================================================
  {
    id: 'qr-maker',
    slug: 'qr-maker',
    title: 'Custom QR Code Maker',
    description:
      'Generate custom-colored QR codes for URLs, Wi-Fi, vCard, or text with error-correction levels, center logo overlay, PNG & SVG export.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['qr', 'barcode', 'svg', 'png', 'logo', 'wifi', 'vcard'],
    icon: 'QrCode',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'qr-scanner',
    slug: 'qr-scanner',
    title: 'QR & Code Scanner (Image + Camera)',
    description:
      'Decode QR codes offline from uploaded images, pasted screenshots (Ctrl+V), or your live webcam feed.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['qr', 'scan', 'decode', 'camera', 'webcam', 'jsqr'],
    icon: 'Scan',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'color-converter',
    slug: 'color-converter',
    title: 'Color Converter & Contrast Studio',
    description:
      'Convert between HEX, RGB, HSL, and CMYK while checking WCAG AA/AAA contrast ratios and generating complementary color harmonies.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['color', 'hex', 'rgb', 'hsl', 'cmyk', 'contrast', 'wcag', 'palette'],
    icon: 'Palette',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'csv-xls-viewer',
    slug: 'csv-xls-viewer',
    title: 'CSV & Excel (.xlsx) Viewer',
    description:
      'Open, search, sort, and inspect multi-sheet CSV, XLS, and XLSX spreadsheets in your browser and export filtered CSV or JSON.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['csv', 'xlsx', 'xls', 'excel', 'spreadsheet', 'table', 'json'],
    icon: 'Table',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'url-parser',
    slug: 'url-parser',
    title: 'URL Anatomy Parser & Builder',
    description:
      'Break down any URL into protocol, host, port, pathname, hash, and editable query parameters with instant live reconstruction.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['url', 'query', 'params', 'parser', 'builder', 'encode', 'decode'],
    icon: 'Link2',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'password-generator',
    slug: 'password-generator',
    title: 'CSPRNG Password Generator',
    description:
      'Generate cryptographically secure passwords and passphrases using Web Crypto API with real-time bit-entropy strength meter.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['password', 'security', 'crypto', 'entropy', 'passphrase', 'generator'],
    icon: 'KeyRound',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'age-calculator',
    slug: 'age-calculator',
    title: 'Exact Age & Date Calculator',
    description:
      'Calculate exact age in years, months, days, total hours, and next birthday countdown — ideal for job eligibility checks.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['age', 'dob', 'birthday', 'date', 'eligibility', 'calculator'],
    icon: 'CalendarDays',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'bmi-calculator',
    slug: 'bmi-calculator',
    title: 'BMI & Healthy Weight Calculator',
    description:
      'Compute Body Mass Index using Metric (cm/kg) or Imperial (ft/in + kg/lbs) inputs with WHO & Asian-Pacific health category charts.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['bmi', 'weight', 'height', 'health', 'fitness', 'calculator'],
    icon: 'Activity',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'gpa-cgpa-calculator',
    slug: 'gpa-cgpa-calculator',
    title: 'BD SSC/HSC GPA & CGPA Calculator',
    description:
      'Calculate Bangladesh SSC/HSC 5.00 GPA (with 4th optional subject bonus rule) and University 4.00 semester CGPA offline.',
    suite: 'utils',
    executionMode: 'offline',
    keywords: ['gpa', 'cgpa', 'ssc', 'hsc', 'bangladesh', 'university', '4th subject', 'calculator'],
    icon: 'GraduationCap',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'yt-thumb-dl',
    slug: 'yt-thumb-dl',
    title: 'YouTube Thumbnail Downloader',
    description:
      'Extract YouTube video IDs offline and preview or directly download MaxRes, SD, HQ, and MQ thumbnails via our CORS download proxy.',
    suite: 'utils',
    executionMode: 'hybrid',
    keywords: ['youtube', 'thumbnail', 'download', 'maxres', 'hd', 'video'],
    icon: 'ImageDown',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'speedtest',
    slug: 'speedtest',
    title: 'Internet Speed & Jitter Test',
    description:
      'Measure live download speed, upload throughput, ping latency, and jitter using Cloudflare edge speed endpoints.',
    suite: 'utils',
    executionMode: 'online',
    keywords: ['speedtest', 'internet', 'bandwidth', 'download', 'upload', 'ping', 'jitter'],
    icon: 'Zap',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'whois',
    slug: 'whois',
    title: 'WHOIS / RDAP Domain Lookup',
    description:
      'Query domain registrar, registration/expiry dates, statuses, DNSSEC, and nameservers using live public RDAP records.',
    suite: 'utils',
    executionMode: 'online',
    keywords: ['whois', 'rdap', 'domain', 'dns', 'registrar', 'expiry'],
    icon: 'Globe',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'url-shortener',
    slug: 'url-shortener',
    title: 'Instant URL Shortener & QR',
    description:
      'Create clean short links under /s/ with instant copyable URLs and matching QR codes powered by Cloudflare Workers.',
    suite: 'utils',
    executionMode: 'online',
    keywords: ['shorten', 'short link', 'url', 'qr', 'redirect'],
    icon: 'ScissorsLineDashed',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'url-expander',
    slug: 'url-expander',
    title: 'Safe URL Expander & Redirect Tracer',
    description:
      'Trace shortened or masked links safely through up to 10 HTTP redirect hops with SSRF protection to inspect the final destination.',
    suite: 'utils',
    executionMode: 'online',
    keywords: ['expand', 'unshorten', 'redirect', 'trace', 'safety', 'url'],
    icon: 'Unlink',
    pinDefault: false,
    requiresWasmPack: false,
  },
  {
    id: 'web-screenshot',
    slug: 'web-screenshot',
    title: 'Website Capture & Metadata Preview',
    description:
      'Fetch live webpage screenshots or rich OpenGraph/SVG metadata previews safely through the SSRF-hardened Worker proxy.',
    suite: 'utils',
    executionMode: 'online',
    keywords: ['screenshot', 'webpage', 'preview', 'capture', 'og', 'url'],
    icon: 'Monitor',
    pinDefault: false,
    requiresWasmPack: false,
  },
];

export const TOOL_BY_ID: Record<string, ToolMeta> = Object.fromEntries(
  TOOLS.map((tool) => [tool.id, tool]),
);

export const SUITE_BY_ID: Record<ToolSuiteId, ToolSuiteMeta> = Object.fromEntries(
  TOOL_SUITES.map((suite) => [suite.id, suite]),
) as Record<ToolSuiteId, ToolSuiteMeta>;

export const DEFAULT_PINNED_TOOL_IDS: string[] = TOOLS.filter((t) => t.pinDefault).map(
  (t) => t.id,
);

export function getToolsBySuite(suiteId: ToolSuiteId): ToolMeta[] {
  return TOOLS.filter((t) => t.suite === suiteId);
}
