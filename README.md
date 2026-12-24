# Tech With Ibrahim Tools

A **100% Free, English-UI, Offline-First Hybrid PWA & Cloudflare Workers** utility platform featuring **71 tools across 8 suites** — built for everyday users, freelancers, and computer/photocopy/photo-studio shopkeepers. No credit limits, no daily caps, and no ads.

## Live Website

- **GitHub Pages (Live):** https://itnafi1000-del.github.io/tech-with-ibrahim-tools/
- **Source Code:** https://github.com/itnafi1000-del/tech-with-ibrahim-tools

> All 64+ offline and Shop Studio tools run directly inside your browser after first load or PWA installation. The 7 network-dependent tools (`/api/*` proxy endpoints such as WHOIS, Courier Fraud Check, URL Shortener/Expander, Screenshot, and YouTube Thumbnail Proxy) are implemented in `worker/` for Cloudflare Workers deployment.

## Highlights

- **71 Complete Tools Across 8 Suites:**
  - **Studio & Shopkeeper Suite (8 tools):** Multi-Copy Photo Print Sheet (4R/A4/5R + formal dress overlays), ID & Smart Card A4 Studio, BD Govt Job & Admission Pack, Toner-Saver Document Enhancer, Editable Application & Form Templates, Bangla Compose & Voice Pad, Shop Cash Memo / 80mm Thermal POS & Due Ledger, Payment & Wi-Fi QR Standee Maker.
  - **Bangla & Text Suite (8 tools):** Avro Phonetic (`Banglish → Bangla`), Reverse Transliterator (`Bangla → Banglish`), Unicode ↔ Bijoy ANSI Converter, Text Analyzer, Myers Diff Viewer, Lorem Ipsum, Text to ASCII, Typing Test.
  - **PDF Suite (12 tools):** Merger, Splitter, Compressor, Page Organizer, Page Extractor, Page Remover, Image to PDF, PDF to Image, PDF Image Extractor, PDF to Word (`.docx`), Word to PDF, NID to PDF.
  - **Image & Scanner Suite (14 tools):** BD Govt Job Photo Resizer, Passport Photo Maker (8 countries), Background Remover, Compressor, Upscaler, Gemini Watermark Remover, Blur Faces, OCR Text Extractor, Photo Filter, Logo Maker, Image to ASCII, Image to Emoji, Image to Base64, Document Scanner.
  - **Document & Career Suite (5 tools):** CV Maker (4 templates + ATS check), Resume ATS Checker, Invoice Generator, Certificate Maker, Visiting Card Maker.
  - **Social & Greeting Cards (5 tools):** Birthday, Facebook, Instagram, TikTok, and YouTube cards.
  - **Bangladesh Local Utilities (4 tools):** BD NID Reader (Offline OCR), BD Train Info (offline schedule DB), BDIX Tester, Courier Fraud Checker.
  - **Developer, QR, Media, Security, Network & Calculators (15 tools):** QR Maker & Scanner, Color Converter, CSV/XLS Viewer, URL Parser, Password Generator, Age/BMI/GPA-CGPA Calculators, YouTube Thumbnail Downloader, Speedtest, WHOIS, URL Shortener & Expander, Web Screenshot.
- **Shop Mode (`/shop`):**
  - `F1`–`F8` pinned Quick Counter Dock for instant tool switching.
  - `Alt+W` **1-Click Customer Privacy Wipe** (clears customer photos/NIDs/CVs/session data while keeping Shop Profile, templates, and Cash Memo Ledger intact).
  - IndexedDB **Shop Branding Profile** auto-injected into cash memos, invoices, certificates, and standees.
- **Global Productivity:** `Ctrl+K` / `Cmd+K` / `/` search overlay, Dark/Light/System theme manager, `UniversalUploader` (Browse, Drag & Drop, `Ctrl+V` paste, Live Camera), exact-mm `PrintPortal` (`A4`, `4R`, `5R`, `80mm`, `58mm`), Offline Studio Pack manager, and AI Assistant Drawer with offline fallback.

## Local Development

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run typecheck
npm test
npm run build
```

## Deployment

### GitHub Pages
The live static offline-first PWA is published from the `gh-pages` branch at:
https://itnafi1000-del.github.io/tech-with-ibrahim-tools/

To redeploy an updated build to GitHub Pages:

```powershell
$env:GITHUB_PAGES = "true"
$env:VITE_BASE_PATH = "/tech-with-ibrahim-tools/"
npm run build
Copy-Item "dist\index.html" "dist\404.html" -Force
New-Item -ItemType File -Path "dist\.nojekyll" -Force | Out-Null
```

### Cloudflare Workers (Full Hybrid API + Static Assets)
To enable the live Hono `/api/*` and `/s/*` edge endpoints alongside static assets:

```bash
npx wrangler login
npx wrangler types
npm run build
npx wrangler deploy
```

## License

Free personal project by **MD Ibrahim Talukder** (Tech With Ibrahim).
