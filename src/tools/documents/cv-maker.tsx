import { useCallback, useEffect, useMemo, useState } from 'react';
import mammoth from 'mammoth';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileUp,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import {
  embedImageForPdf,
  extractPdfTextPages,
  triggerDownload,
} from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';
import { analyzeResumeAts } from './resume-ats-checker';

type CvTemplateId = 'classic-ats' | 'compact' | 'executive' | 'modern';
type SectionKey = 'summary' | 'experience' | 'education' | 'skills' | 'projects';

interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  bullets: string;
}

interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  year: string;
  grade: string;
}

interface ProjectItem {
  id: string;
  name: string;
  tech: string;
  description: string;
}

interface CvDraft {
  template: CvTemplateId;
  accentColor: string;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
  skills: string;
  sectionOrder: SectionKey[];
  experiences: ExperienceItem[];
  educations: EducationItem[];
  projects: ProjectItem[];
  photoDataUrl: string;
  photoZoom: number;
  photoOffsetX: number;
  photoOffsetY: number;
}

const CV_DRAFT_STORAGE_KEY = 'twi:customer:cv-draft';

const ACCENT_COLORS = [
  '#1e3a8a',
  '#0f766e',
  '#4338ca',
  '#be123c',
  '#1f2937',
  '#0369a1',
];

const SECTION_LABELS: Record<SectionKey, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects & Achievements',
};

function createDefaultDraft(): CvDraft {
  return {
    template: 'classic-ats',
    accentColor: '#1e3a8a',
    fullName: 'Ibrahim Hossain',
    headline: 'Full-Stack Software Engineer',
    email: 'ibrahim@example.com',
    phone: '+880 1700-000000',
    location: 'Dhaka, Bangladesh',
    website: 'linkedin.com/in/ibrahim-dev',
    summary:
      'Results-driven software engineer with 4+ years of experience building scalable web applications, optimizing performance by 40%, and leading cross-functional product launches.',
    skills:
      'TypeScript, React, Node.js, Cloudflare Workers, PostgreSQL, Tailwind CSS, Docker, Git',
    sectionOrder: ['summary', 'experience', 'education', 'skills', 'projects'],
    experiences: [
      {
        id: 'exp-1',
        role: 'Senior Web Developer',
        company: 'Tech Solutions Ltd.',
        period: '2023 – Present',
        bullets:
          '• Architected offline-first PWA workflows serving 50,000+ monthly active users.\n• Reduced API response latency by 42% through edge caching and query optimization.',
      },
      {
        id: 'exp-2',
        role: 'Frontend Engineer',
        company: 'Digital Studio BD',
        period: '2021 – 2023',
        bullets:
          '• Built 15+ responsive client portals in React and TypeScript with 99.9% uptime.\n• Mentored 4 junior developers and standardized component testing.',
      },
    ],
    educations: [
      {
        id: 'edu-1',
        degree: 'B.Sc. in Computer Science & Engineering',
        institution: 'Dhaka University of Engineering & Technology',
        year: '2017 – 2021',
        grade: 'CGPA 3.72 / 4.00',
      },
    ],
    projects: [
      {
        id: 'proj-1',
        name: 'Offline Utility Suite PWA',
        tech: 'React 19, PDF-lib, Canvas API',
        description:
          'Built a zero-server document and image processing toolkit operating 100% locally in browser.',
      },
    ],
    photoDataUrl: '',
    photoZoom: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
  };
}

function createEmptyDraft(): CvDraft {
  return {
    template: 'classic-ats',
    accentColor: '#1e3a8a',
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    summary: '',
    skills: '',
    sectionOrder: ['summary', 'experience', 'education', 'skills', 'projects'],
    experiences: [],
    educations: [],
    projects: [],
    photoDataUrl: '',
    photoZoom: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
  };
}

function parseImportedResumeText(raw: string, base: CvDraft): CvDraft {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return base;

  const emailMatch = raw.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  const phoneMatch = raw.match(/(?:\+?\d[\d\s()-]{7,16}\d)/);
  const linkMatch = raw.match(
    /(?:https?:\/\/[^\s]+|(?:linkedin\.com|github\.com)\/[^\s]+)/i,
  );

  const likelyName =
    lines.find(
      (l) =>
        l.length >= 3 &&
        l.length <= 48 &&
        !l.includes('@') &&
        !/\d{5,}/.test(l) &&
        !/^(resume|curriculum vitae|cv)$/i.test(l),
    ) ?? base.fullName;

  const buckets: Record<SectionKey | 'other', string[]> = {
    other: [],
    summary: [],
    experience: [],
    education: [],
    skills: [],
    projects: [],
  };

  let currentBucket: SectionKey | 'other' = 'other';
  for (const line of lines) {
    const cleanHead = line.replace(/[:\-_]+$/, '').trim().toLowerCase();
    if (/^(summary|profile|objective|about me)$/.test(cleanHead)) {
      currentBucket = 'summary';
      continue;
    }
    if (/^(experience|work experience|employment|career history)$/.test(cleanHead)) {
      currentBucket = 'experience';
      continue;
    }
    if (/^(education|academic|qualifications)$/.test(cleanHead)) {
      currentBucket = 'education';
      continue;
    }
    if (/^(skills|technical skills|core competencies|technologies)$/.test(cleanHead)) {
      currentBucket = 'skills';
      continue;
    }
    if (/^(projects|key projects|certifications|achievements)$/.test(cleanHead)) {
      currentBucket = 'projects';
      continue;
    }
    buckets[currentBucket].push(line);
  }

  const nextSummary =
    buckets.summary.length > 0
      ? buckets.summary.join(' ')
      : base.summary;

  const nextSkills =
    buckets.skills.length > 0
      ? buckets.skills.join(', ').replace(/\s*,\s*,/g, ',')
      : base.skills;

  const nextExp: ExperienceItem[] =
    buckets.experience.length > 0
      ? [
          {
            id: `imp-exp-${Date.now()}`,
            role: buckets.experience[0] || 'Imported Experience',
            company: buckets.experience[1] || '',
            period: '',
            bullets: buckets.experience.slice(2).join('\n') || buckets.experience.join('\n'),
          },
        ]
      : base.experiences;

  const nextEdu: EducationItem[] =
    buckets.education.length > 0
      ? [
          {
            id: `imp-edu-${Date.now()}`,
            degree: buckets.education[0] || 'Imported Education',
            institution: buckets.education.slice(1).join(' — '),
            year: '',
            grade: '',
          },
        ]
      : base.educations;

  const nextProj: ProjectItem[] =
    buckets.projects.length > 0
      ? [
          {
            id: `imp-proj-${Date.now()}`,
            name: buckets.projects[0] || 'Imported Project',
            tech: '',
            description: buckets.projects.slice(1).join(' '),
          },
        ]
      : base.projects;

  return {
    ...base,
    fullName: likelyName,
    email: emailMatch ? emailMatch[0] : base.email,
    phone: phoneMatch ? phoneMatch[0].trim() : base.phone,
    website: linkMatch ? linkMatch[0] : base.website,
    summary: nextSummary,
    skills: nextSkills,
    experiences: nextExp,
    educations: nextEdu,
    projects: nextProj,
  };
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 30;
  const g = parseInt(clean.slice(2, 4), 16) || 58;
  const b = parseInt(clean.slice(4, 6), 16) || 138;
  return rgb(r / 255, g / 255, b / 255);
}

function sanitizePdfText(text: string): string {
  // Standard PDF Helvetica supports WinAnsi; replace unsupported glyphs safely
  return text.replace(/[^\x20-\x7E\xA0-\xFF•–—]/g, ' ');
}

export default function CvMakerTool() {
  const [draft, setDraft] = useState<CvDraft>(() => {
    try {
      const saved = window.localStorage.getItem(CV_DRAFT_STORAGE_KEY);
      if (saved) {
        return { ...createDefaultDraft(), ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage errors
    }
    return createDefaultDraft();
  });

  const [importing, setImporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CV_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage quota errors
    }
  }, [draft]);

  usePrivacyWipe(() => {
    setDraft(createEmptyDraft());
    setError(null);
  });

  const plainCvText = useMemo(() => {
    const parts = [
      draft.fullName,
      draft.headline,
      [draft.email, draft.phone, draft.location, draft.website]
        .filter(Boolean)
        .join(' | '),
      'SUMMARY',
      draft.summary,
      'EXPERIENCE',
      ...draft.experiences.map(
        (e) => `${e.role} - ${e.company} (${e.period})\n${e.bullets}`,
      ),
      'EDUCATION',
      ...draft.educations.map(
        (e) => `${e.degree} - ${e.institution} (${e.year}) ${e.grade}`,
      ),
      'SKILLS',
      draft.skills,
      'PROJECTS',
      ...draft.projects.map((p) => `${p.name} (${p.tech})\n${p.description}`),
    ];
    return parts.filter(Boolean).join('\n');
  }, [draft]);

  const atsCheck = useMemo(
    () => analyzeResumeAts(plainCvText),
    [plainCvText],
  );

  const handleImportResume = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setError(null);
      setImporting(true);
      try {
        const lower = file.name.toLowerCase();
        let rawText = '';
        if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const pages = await extractPdfTextPages(bytes);
          rawText = pages.map((p) => p.rawText).join('\n');
        } else if (lower.endsWith('.docx')) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          rawText = result.value;
        } else {
          rawText = await file.text();
        }
        setDraft((prev) => parseImportedResumeText(rawText, prev));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to import resume.',
        );
      } finally {
        setImporting(false);
      }
    },
    [],
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setDraft((prev) => ({
        ...prev,
        photoDataUrl: String(reader.result || ''),
        photoZoom: 1,
        photoOffsetX: 0,
        photoOffsetY: 0,
      }));
    };
    reader.readAsDataURL(file);
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= draft.sectionOrder.length) return;
    setDraft((prev) => {
      const next = [...prev.sectionOrder];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, sectionOrder: next };
    });
  };

  const handleDownloadPdf = async () => {
    setError(null);
    setExportingPdf(true);
    try {
      const doc = await PDFDocument.create();
      const regular = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const accent = hexToRgb(draft.accentColor);
      const dark = rgb(0.08, 0.1, 0.16);
      const muted = rgb(0.36, 0.42, 0.5);

      const [pageW, pageH] = PageSizes.A4;
      let page = doc.addPage([pageW, pageH]);
      const marginX = 44;
      const contentW = pageW - marginX * 2;
      let cursorY = pageH - 46;

      const ensureSpace = (needed: number) => {
        if (cursorY - needed < 42) {
          page = doc.addPage([pageW, pageH]);
          cursorY = pageH - 46;
        }
      };

      const drawWrapped = (
        text: string,
        font: typeof regular,
        size: number,
        color: typeof dark,
        lineHeight: number,
        maxWidth: number,
        x = marginX,
      ) => {
        const safe = sanitizePdfText(text).replace(/•/g, '-');
        const paragraphs = safe.split(/\r?\n/);
        for (const para of paragraphs) {
          const words = para.trim().split(/\s+/).filter(Boolean);
          if (words.length === 0) {
            cursorY -= lineHeight * 0.5;
            continue;
          }
          let line = '';
          for (const w of words) {
            const test = line ? `${line} ${w}` : w;
            if (font.widthOfTextAtSize(test, size) <= maxWidth) {
              line = test;
            } else {
              ensureSpace(lineHeight);
              page.drawText(line, { x, y: cursorY, size, font, color });
              cursorY -= lineHeight;
              line = w;
            }
          }
          if (line) {
            ensureSpace(lineHeight);
            page.drawText(line, { x, y: cursorY, size, font, color });
            cursorY -= lineHeight;
          }
        }
      };

      // Photo if uploaded
      let headerMaxW = contentW;
      if (draft.photoDataUrl) {
        try {
          const res = await fetch(draft.photoDataUrl);
          const blob = await res.blob();
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const img = await embedImageForPdf(doc, bytes, blob.type || 'image/jpeg');
          const box = 66;
          page.drawImage(img, {
            x: pageW - marginX - box,
            y: pageH - 42 - box,
            width: box,
            height: box,
          });
          headerMaxW = contentW - box - 16;
        } catch {
          // skip unreadable photo
        }
      }

      // Header
      drawWrapped(
        draft.fullName || 'Untitled Candidate',
        bold,
        21,
        accent,
        25,
        headerMaxW,
      );
      if (draft.headline) {
        drawWrapped(draft.headline, bold, 11.5, dark, 16, headerMaxW);
      }
      const contactLine = [
        draft.email,
        draft.phone,
        draft.location,
        draft.website,
      ]
        .filter(Boolean)
        .join('  |  ');
      if (contactLine) {
        drawWrapped(contactLine, regular, 9.5, muted, 14, headerMaxW);
      }

      cursorY -= 8;
      page.drawLine({
        start: { x: marginX, y: cursorY },
        end: { x: pageW - marginX, y: cursorY },
        thickness: 1.5,
        color: accent,
      });
      cursorY -= 18;

      const drawSectionTitle = (title: string) => {
        ensureSpace(28);
        page.drawText(sanitizePdfText(title.toUpperCase()), {
          x: marginX,
          y: cursorY,
          size: 10.5,
          font: bold,
          color: accent,
        });
        cursorY -= 5;
        page.drawLine({
          start: { x: marginX, y: cursorY },
          end: { x: pageW - marginX, y: cursorY },
          thickness: 0.6,
          color: rgb(0.82, 0.85, 0.9),
        });
        cursorY -= 14;
      };

      for (const sec of draft.sectionOrder) {
        if (sec === 'summary' && draft.summary.trim()) {
          drawSectionTitle('Professional Summary');
          drawWrapped(draft.summary, regular, 10, dark, 14, contentW);
          cursorY -= 8;
        }
        if (sec === 'experience' && draft.experiences.length > 0) {
          drawSectionTitle('Work Experience');
          for (const exp of draft.experiences) {
            ensureSpace(32);
            const titleLine = [exp.role, exp.company].filter(Boolean).join(' — ');
            drawWrapped(
              `${titleLine}${exp.period ? `  (${exp.period})` : ''}`,
              bold,
              10.5,
              dark,
              14,
              contentW,
            );
            if (exp.bullets.trim()) {
              drawWrapped(exp.bullets, regular, 9.5, dark, 13.5, contentW - 8, marginX + 8);
            }
            cursorY -= 6;
          }
        }
        if (sec === 'education' && draft.educations.length > 0) {
          drawSectionTitle('Education');
          for (const edu of draft.educations) {
            ensureSpace(26);
            drawWrapped(edu.degree, bold, 10.5, dark, 14, contentW);
            drawWrapped(
              [edu.institution, edu.year, edu.grade].filter(Boolean).join('  |  '),
              regular,
              9.5,
              muted,
              13.5,
              contentW,
            );
            cursorY -= 6;
          }
        }
        if (sec === 'skills' && draft.skills.trim()) {
          drawSectionTitle('Skills');
          drawWrapped(draft.skills, regular, 10, dark, 14, contentW);
          cursorY -= 8;
        }
        if (sec === 'projects' && draft.projects.length > 0) {
          drawSectionTitle('Projects & Achievements');
          for (const proj of draft.projects) {
            ensureSpace(26);
            drawWrapped(
              [proj.name, proj.tech].filter(Boolean).join(' — '),
              bold,
              10.5,
              dark,
              14,
              contentW,
            );
            if (proj.description.trim()) {
              drawWrapped(proj.description, regular, 9.5, dark, 13.5, contentW);
            }
            cursorY -= 6;
          }
        }
      }

      const outBytes = await doc.save();
      const slugName = (draft.fullName || 'resume')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      triggerDownload(outBytes, `${slugName}-cv.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export CV PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  const renderCvSheet = (forPrint = false) => {
    const isCompact = draft.template === 'compact';
    const isExec = draft.template === 'executive';
    const isModern = draft.template === 'modern';

    return (
      <div
        className={`bg-white text-slate-900 ${
          forPrint
            ? 'mx-auto min-h-[297mm] w-[210mm] p-[14mm]'
            : 'mx-auto min-h-[297mm] w-full max-w-[210mm] rounded-xl border border-slate-200 p-8 shadow-md'
        }`}
        style={{ fontSize: isCompact ? '12px' : '13px' }}
      >
        {/* Header */}
        <div
          className={`flex items-start justify-between gap-4 pb-4 ${
            isExec ? 'rounded-xl p-5 text-white' : 'border-b-2'
          }`}
          style={{
            borderColor: draft.accentColor,
            backgroundColor: isExec ? draft.accentColor : undefined,
          }}
        >
          <div className="min-w-0 flex-1">
            <h1
              className="text-2xl font-extrabold tracking-tight"
              style={{ color: isExec ? '#ffffff' : draft.accentColor }}
            >
              {draft.fullName || 'Your Full Name'}
            </h1>
            {draft.headline ? (
              <p
                className={`mt-0.5 text-sm font-semibold ${
                  isExec ? 'text-white/90' : 'text-slate-700'
                }`}
              >
                {draft.headline}
              </p>
            ) : null}
            <div
              className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs ${
                isExec ? 'text-white/85' : 'text-slate-600'
              }`}
            >
              {draft.email ? <span>{draft.email}</span> : null}
              {draft.phone ? <span>• {draft.phone}</span> : null}
              {draft.location ? <span>• {draft.location}</span> : null}
              {draft.website ? <span>• {draft.website}</span> : null}
            </div>
          </div>

          {draft.photoDataUrl ? (
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 border-white/80 bg-slate-100 shadow-xs">
              <img
                src={draft.photoDataUrl}
                alt="Candidate Portrait"
                style={{
                  transform: `translate(${draft.photoOffsetX}px, ${draft.photoOffsetY}px) scale(${draft.photoZoom})`,
                }}
                className="h-full w-full object-cover"
              />
            </div>
          ) : null}
        </div>

        {/* Body */}
        <div
          className={`mt-5 ${
            isModern ? 'grid grid-cols-12 gap-6' : 'space-y-4'
          }`}
        >
          {draft.sectionOrder.map((sec) => {
            const isSidebar = isModern && (sec === 'skills' || sec === 'education');
            const wrapperClass = isModern
              ? isSidebar
                ? 'col-span-4 rounded-xl bg-slate-50 p-3.5'
                : 'col-span-8'
              : '';

            if (sec === 'summary' && draft.summary.trim()) {
              return (
                <section key={sec} className={wrapperClass}>
                  <h2
                    className="border-b pb-1 text-xs font-bold uppercase tracking-wider"
                    style={{
                      color: draft.accentColor,
                      borderColor: `${draft.accentColor}40`,
                    }}
                  >
                    Professional Summary
                  </h2>
                  <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">
                    {draft.summary}
                  </p>
                </section>
              );
            }

            if (sec === 'experience' && draft.experiences.length > 0) {
              return (
                <section key={sec} className={wrapperClass}>
                  <h2
                    className="border-b pb-1 text-xs font-bold uppercase tracking-wider"
                    style={{
                      color: draft.accentColor,
                      borderColor: `${draft.accentColor}40`,
                    }}
                  >
                    Work Experience
                  </h2>
                  <div className="mt-2.5 space-y-3">
                    {draft.experiences.map((exp) => (
                      <div key={exp.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-bold text-slate-900">
                            {exp.role}
                            {exp.company ? ` — ${exp.company}` : ''}
                          </p>
                          {exp.period ? (
                            <span className="text-xs font-medium text-slate-500">
                              {exp.period}
                            </span>
                          ) : null}
                        </div>
                        {exp.bullets ? (
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                            {exp.bullets}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec === 'education' && draft.educations.length > 0) {
              return (
                <section key={sec} className={wrapperClass}>
                  <h2
                    className="border-b pb-1 text-xs font-bold uppercase tracking-wider"
                    style={{
                      color: draft.accentColor,
                      borderColor: `${draft.accentColor}40`,
                    }}
                  >
                    Education
                  </h2>
                  <div className="mt-2 space-y-2">
                    {draft.educations.map((edu) => (
                      <div key={edu.id}>
                        <p className="font-bold text-slate-900">{edu.degree}</p>
                        <p className="text-xs text-slate-600">
                          {[edu.institution, edu.year, edu.grade]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            if (sec === 'skills' && draft.skills.trim()) {
              return (
                <section key={sec} className={wrapperClass}>
                  <h2
                    className="border-b pb-1 text-xs font-bold uppercase tracking-wider"
                    style={{
                      color: draft.accentColor,
                      borderColor: `${draft.accentColor}40`,
                    }}
                  >
                    Skills
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {draft.skills
                      .split(/[,;\n]+/)
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((skill, i) => (
                        <span
                          key={`${skill}-${i}`}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-800"
                        >
                          {skill}
                        </span>
                      ))}
                  </div>
                </section>
              );
            }

            if (sec === 'projects' && draft.projects.length > 0) {
              return (
                <section key={sec} className={wrapperClass}>
                  <h2
                    className="border-b pb-1 text-xs font-bold uppercase tracking-wider"
                    style={{
                      color: draft.accentColor,
                      borderColor: `${draft.accentColor}40`,
                    }}
                  >
                    Projects &amp; Achievements
                  </h2>
                  <div className="mt-2 space-y-2">
                    {draft.projects.map((proj) => (
                      <div key={proj.id}>
                        <p className="font-bold text-slate-900">
                          {proj.name}
                          {proj.tech ? (
                            <span className="ml-1.5 text-xs font-normal text-slate-500">
                              ({proj.tech})
                            </span>
                          ) : null}
                        </p>
                        {proj.description ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                            {proj.description}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
              );
            }

            return null;
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <FileUp className="h-3.5 w-3.5" />
            <span>{importing ? 'Importing...' : 'Import PDF / DOCX'}</span>
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleImportResume}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setDraft(createDefaultDraft())}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Load Sample CV</span>
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              Live ATS Score: {atsCheck.totalScore}/100 ({atsCheck.grade})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PrintPortal paperSize="A4" triggerLabel="Print A4 CV">
            {renderCvSheet(true)}
          </PrintPortal>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exportingPdf ? 'Building PDF...' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Editor Column */}
        <div className="space-y-5 xl:col-span-5">
          {/* Style & Template */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Template &amp; Accent Color
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['classic-ats', 'Classic ATS'],
                  ['compact', 'Compact'],
                  ['executive', 'Executive'],
                  ['modern', 'Modern'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, template: id }))}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    draft.template === id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Accent:
              </span>
              {ACCENT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, accentColor: hex }))}
                  aria-label={`Select accent color ${hex}`}
                  className={`h-6 w-6 rounded-full border-2 ${
                    draft.accentColor === hex
                      ? 'border-slate-900 ring-2 ring-indigo-400 dark:border-white'
                      : 'border-white dark:border-slate-800'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={draft.accentColor}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, accentColor: e.target.value }))
                }
                aria-label="Custom accent color"
                className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent"
              />
            </div>
          </div>

          {/* Personal & Photo */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Personal Details &amp; Photo
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={draft.fullName}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, fullName: e.target.value }))
                }
                placeholder="Full Name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={draft.headline}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, headline: e.target.value }))
                }
                placeholder="Job Title / Headline"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="email"
                value={draft.email}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="Email"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={draft.phone}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, phone: e.target.value }))
                }
                placeholder="Phone"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={draft.location}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, location: e.target.value }))
                }
                placeholder="City, Country"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={draft.website}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, website: e.target.value }))
                }
                placeholder="LinkedIn / Portfolio"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" />
                <span>{draft.photoDataUrl ? 'Change Photo' : 'Add Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              {draft.photoDataUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, photoDataUrl: '' }))}
                    className="text-xs font-medium text-rose-600"
                  >
                    Remove Photo
                  </button>
                  <div className="flex w-full flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                    <label className="flex items-center gap-1.5">
                      <span>Zoom</span>
                      <input
                        type="range"
                        min={1}
                        max={2.2}
                        step={0.05}
                        value={draft.photoZoom}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            photoZoom: Number(e.target.value),
                          }))
                        }
                        className="w-20 accent-indigo-600"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span>Pan X</span>
                      <input
                        type="range"
                        min={-24}
                        max={24}
                        value={draft.photoOffsetX}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            photoOffsetX: Number(e.target.value),
                          }))
                        }
                        className="w-16 accent-indigo-600"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span>Pan Y</span>
                      <input
                        type="range"
                        min={-24}
                        max={24}
                        value={draft.photoOffsetY}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            photoOffsetY: Number(e.target.value),
                          }))
                        }
                        className="w-16 accent-indigo-600"
                      />
                    </label>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {/* Section Order */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Section Order
            </h2>
            <div className="mt-2 space-y-1.5">
              {draft.sectionOrder.map((sec, idx) => (
                <div
                  key={sec}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
                >
                  <span>{SECTION_LABELS[sec]}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      aria-label={`Move ${SECTION_LABELS[sec]} up`}
                      className="rounded p-1 hover:bg-slate-200 disabled:opacity-40 dark:hover:bg-slate-700"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.sectionOrder.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      aria-label={`Move ${SECTION_LABELS[sec]} down`}
                      className="rounded p-1 hover:bg-slate-200 disabled:opacity-40 dark:hover:bg-slate-700"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Summary & Skills */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Professional Summary
              </label>
              <textarea
                rows={3}
                value={draft.summary}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, summary: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Skills (comma separated)
              </label>
              <textarea
                rows={2}
                value={draft.skills}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, skills: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Experience */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Work Experience
              </h2>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    experiences: [
                      ...p.experiences,
                      {
                        id: `exp-${Date.now()}`,
                        role: '',
                        company: '',
                        period: '',
                        bullets: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
            {draft.experiences.map((exp) => (
              <div
                key={exp.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        experiences: p.experiences.map((x) =>
                          x.id === exp.id ? { ...x, role: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Role / Title"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        experiences: p.experiences.map((x) =>
                          x.id === exp.id
                            ? { ...x, company: e.target.value }
                            : x,
                        ),
                      }))
                    }
                    placeholder="Company"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={exp.period}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        experiences: p.experiences.map((x) =>
                          x.id === exp.id
                            ? { ...x, period: e.target.value }
                            : x,
                        ),
                      }))
                    }
                    placeholder="Period (e.g. 2022 – Present)"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        experiences: p.experiences.filter(
                          (x) => x.id !== exp.id,
                        ),
                      }))
                    }
                    aria-label="Remove experience"
                    className="rounded-lg border border-slate-200 px-2 text-rose-600 hover:bg-rose-50 dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={exp.bullets}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      experiences: p.experiences.map((x) =>
                        x.id === exp.id ? { ...x, bullets: e.target.value } : x,
                      ),
                    }))
                  }
                  placeholder="• Bullet points with measurable achievements..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>

          {/* Education & Projects */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Education
              </h2>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    educations: [
                      ...p.educations,
                      {
                        id: `edu-${Date.now()}`,
                        degree: '',
                        institution: '',
                        year: '',
                        grade: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
            {draft.educations.map((edu) => (
              <div
                key={edu.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        educations: p.educations.map((x) =>
                          x.id === edu.id ? { ...x, degree: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Degree"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        educations: p.educations.filter((x) => x.id !== edu.id),
                      }))
                    }
                    aria-label="Remove education"
                    className="rounded-lg border border-slate-200 px-2 text-rose-600 hover:bg-rose-50 dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        educations: p.educations.map((x) =>
                          x.id === edu.id
                            ? { ...x, institution: e.target.value }
                            : x,
                        ),
                      }))
                    }
                    placeholder="Institution"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={edu.year}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        educations: p.educations.map((x) =>
                          x.id === edu.id ? { ...x, year: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Years"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={edu.grade}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        educations: p.educations.map((x) =>
                          x.id === edu.id ? { ...x, grade: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="CGPA / Grade"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Projects
              </h2>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    projects: [
                      ...p.projects,
                      {
                        id: `proj-${Date.now()}`,
                        name: '',
                        tech: '',
                        description: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
            {draft.projects.map((proj) => (
              <div
                key={proj.id}
                className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={proj.name}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        projects: p.projects.map((x) =>
                          x.id === proj.id ? { ...x, name: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Project Name"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={proj.tech}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        projects: p.projects.map((x) =>
                          x.id === proj.id ? { ...x, tech: e.target.value } : x,
                        ),
                      }))
                    }
                    placeholder="Tech Stack"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        projects: p.projects.filter((x) => x.id !== proj.id),
                      }))
                    }
                    aria-label="Remove project"
                    className="rounded-lg border border-slate-200 px-2 text-rose-600 hover:bg-rose-50 dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={proj.description}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      projects: p.projects.map((x) =>
                        x.id === proj.id
                          ? { ...x, description: e.target.value }
                          : x,
                      ),
                    }))
                  }
                  placeholder="Project outcome..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Live A4 Preview + ATS Tips */}
        <div className="space-y-4 xl:col-span-7">
          {atsCheck.tips.length > 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-semibold">ATS Improvement Tips:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {atsCheck.tips.slice(0, 3).map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950">
            {renderCvSheet(false)}
          </div>
        </div>
      </div>
    </div>
  );
}
