import { useCallback, useMemo, useState } from 'react';
import mammoth from 'mammoth';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Sparkles,
} from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { extractPdfTextPages } from '../../engines/pdf';
import { usePrivacyWipe } from '../../lib/storage';

export interface AtsCategoryScore {
  name:
    | 'Formatting'
    | 'Contact & Links'
    | 'Sections & Structure'
    | 'Action Verbs & Metrics'
    | 'Readability';
  score: number;
  maxScore: number;
  feedback: string;
}

export interface AtsAnalysisResult {
  totalScore: number;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Needs Improvement';
  categories: AtsCategoryScore[];
  wordCount: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  keywordMatchRate: number | null;
  tips: string[];
}

const ACTION_VERBS = [
  'achieved',
  'architected',
  'automated',
  'built',
  'collaborated',
  'coordinated',
  'created',
  'decreased',
  'delivered',
  'designed',
  'developed',
  'directed',
  'drove',
  'engineered',
  'established',
  'executed',
  'expanded',
  'generated',
  'grew',
  'implemented',
  'improved',
  'increased',
  'initiated',
  'launched',
  'led',
  'managed',
  'mentored',
  'migrated',
  'negotiated',
  'optimized',
  'orchestrated',
  'organized',
  'oversaw',
  'pioneered',
  'planned',
  'produced',
  'reduced',
  'resolved',
  'scaled',
  'spearheaded',
  'streamlined',
  'supervised',
  'trained',
  'transformed',
];

const STOP_WORDS = new Set([
  'about',
  'above',
  'across',
  'after',
  'again',
  'against',
  'all',
  'also',
  'among',
  'and',
  'any',
  'are',
  'been',
  'before',
  'being',
  'between',
  'both',
  'but',
  'can',
  'could',
  'each',
  'for',
  'from',
  'have',
  'having',
  'here',
  'how',
  'into',
  'its',
  'job',
  'more',
  'most',
  'must',
  'need',
  'not',
  'only',
  'other',
  'our',
  'out',
  'over',
  'role',
  'should',
  'some',
  'such',
  'team',
  'than',
  'that',
  'the',
  'their',
  'them',
  'then',
  'there',
  'these',
  'they',
  'this',
  'those',
  'through',
  'under',
  'using',
  'very',
  'was',
  'were',
  'what',
  'when',
  'where',
  'which',
  'while',
  'who',
  'will',
  'with',
  'work',
  'working',
  'would',
  'you',
  'your',
]);

export function analyzeResumeAts(
  resumeText: string,
  jobDescription = '',
): AtsAnalysisResult {
  const clean = resumeText.trim();
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Formatting (0-20)
  let formattingScore = 8;
  const weirdChars = (clean.match(/[^\x20-\x7E\n\r\t\u0980-\u09FF•–—’'“”.,:/()@+&%-]/g) || [])
    .length;
  if (weirdChars < 10) formattingScore += 5;
  if (lines.length >= 10) formattingScore += 4;
  if (wordCount >= 180 && wordCount <= 1100) formattingScore += 3;
  formattingScore = Math.min(20, formattingScore);

  // 2. Contact & Links (0-20)
  let contactScore = 0;
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(clean);
  const hasPhone = /(?:\+?\d[\d\s-]{7,15}\d)/.test(clean);
  const hasLink = /(?:linkedin\.com|github\.com|portfolio|https?:\/\/)/i.test(clean);
  const hasLocation = /(?:dhaka|chattogram|bangladesh|city|street|road|remote|usa|uk|canada|india)/i.test(
    lower,
  );
  if (hasEmail) contactScore += 7;
  if (hasPhone) contactScore += 6;
  if (hasLink) contactScore += 4;
  if (hasLocation) contactScore += 3;

  // 3. Sections & Structure (0-20)
  const expectedSections = [
    /(?:experience|employment|work history)/i,
    /(?:education|academic|degree|university)/i,
    /(?:skills|competencies|technologies|tools)/i,
    /(?:summary|profile|objective|about)/i,
    /(?:projects|certifications|awards|languages)/i,
  ];
  const matchedSections = expectedSections.filter((rx) => rx.test(clean)).length;
  const sectionsScore = Math.min(20, matchedSections * 4);

  // 4. Action Verbs & Metrics (0-20)
  const foundVerbs = ACTION_VERBS.filter((v) =>
    new RegExp(`\\b${v}\\b`, 'i').test(lower),
  );
  const metricsMatches = clean.match(/\b\d+(?:\.\d+)?%|\$\d+|\b\d+\+\b|\b\d{2,}\s*(?:users|clients|projects|hours|days|k|m)\b/gi) || [];
  let impactScore = Math.min(10, foundVerbs.length * 2) + Math.min(10, metricsMatches.length * 2);
  impactScore = Math.min(20, impactScore);

  // 5. Readability (0-20)
  const avgWordsPerLine = lines.length > 0 ? wordCount / lines.length : 0;
  const hasBullets = /[•\-*]\s+\S+/.test(clean);
  let readabilityScore = 6;
  if (hasBullets) readabilityScore += 6;
  if (wordCount >= 220 && wordCount <= 950) readabilityScore += 4;
  if (avgWordsPerLine > 3 && avgWordsPerLine < 26) readabilityScore += 4;
  readabilityScore = Math.min(20, readabilityScore);

  const categories: AtsCategoryScore[] = [
    {
      name: 'Formatting',
      score: formattingScore,
      maxScore: 20,
      feedback:
        formattingScore >= 16
          ? 'Clean plain-text structure with minimal encoding artifacts.'
          : 'Avoid complex multi-column tables or special symbols that scramble ATS parsers.',
    },
    {
      name: 'Contact & Links',
      score: contactScore,
      maxScore: 20,
      feedback: [
        !hasEmail ? 'Missing email address.' : null,
        !hasPhone ? 'Missing phone number.' : null,
        !hasLink ? 'Add a LinkedIn, GitHub, or portfolio URL.' : null,
      ]
        .filter(Boolean)
        .join(' ') || 'Email, phone, and profile links detected.',
    },
    {
      name: 'Sections & Structure',
      score: sectionsScore,
      maxScore: 20,
      feedback:
        matchedSections >= 4
          ? 'Standard ATS headings (Summary, Experience, Education, Skills) present.'
          : 'Use standard headings: Summary, Work Experience, Education, Skills, and Projects.',
    },
    {
      name: 'Action Verbs & Metrics',
      score: impactScore,
      maxScore: 20,
      feedback:
        impactScore >= 14
          ? `Strong impact language (${foundVerbs.length} action verbs, ${metricsMatches.length} quantified metrics).`
          : 'Start bullet points with strong action verbs and add measurable numbers (%, $, counts).',
    },
    {
      name: 'Readability',
      score: readabilityScore,
      maxScore: 20,
      feedback:
        readabilityScore >= 16
          ? `Concise length (${wordCount} words) with scannable bullet points.`
          : 'Use concise bullet points and aim for 300–850 words for 1–2 page ATS clarity.',
    },
  ];

  // Keyword matching against optional JD
  let matchedKeywords: string[] = [];
  let missingKeywords: string[] = [];
  let keywordMatchRate: number | null = null;

  if (jobDescription.trim().length > 10) {
    const jdTokens = (
      jobDescription
        .toLowerCase()
        .match(/\b[a-z][a-z0-9+#.-]{2,}\b/g) || []
    ).filter((w) => !STOP_WORDS.has(w));

    const freq = new Map<string, number>();
    for (const tok of jdTokens) {
      freq.set(tok, (freq.get(tok) ?? 0) + 1);
    }

    const topKeywords = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 24)
      .map(([word]) => word);

    matchedKeywords = topKeywords.filter((kw) => lower.includes(kw));
    missingKeywords = topKeywords.filter((kw) => !lower.includes(kw));
    keywordMatchRate =
      topKeywords.length > 0
        ? Math.round((matchedKeywords.length / topKeywords.length) * 100)
        : 100;
  }

  const totalScore = categories.reduce((sum, c) => sum + c.score, 0);
  const grade: AtsAnalysisResult['grade'] =
    totalScore >= 85
      ? 'Excellent'
      : totalScore >= 70
        ? 'Good'
        : totalScore >= 50
          ? 'Fair'
          : 'Needs Improvement';

  const tips: string[] = [];
  if (!hasEmail || !hasPhone) tips.push('Include both a professional email and active phone number at the top.');
  if (!hasLink) tips.push('Add a LinkedIn or GitHub URL for recruiter verification.');
  if (matchedSections < 4) tips.push('Rename creative section titles to standard ATS headings (Experience, Education, Skills).');
  if (foundVerbs.length < 4) tips.push('Lead experience bullets with action verbs like "Built", "Led", "Optimized", or "Delivered".');
  if (metricsMatches.length < 2) tips.push('Add quantifiable achievements (e.g., "Reduced load time by 35%", "Managed 12+ clients").');
  if (wordCount < 200) tips.push('Your resume appears short; expand key responsibilities and technical skills.');
  if (missingKeywords.length > 0) {
    tips.push(`Incorporate relevant job keywords naturally: ${missingKeywords.slice(0, 6).join(', ')}.`);
  }

  return {
    totalScore,
    grade,
    categories,
    wordCount,
    matchedKeywords,
    missingKeywords,
    keywordMatchRate,
    tips,
  };
}

export default function ResumeAtsCheckerTool() {
  const [fileName, setFileName] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePrivacyWipe(() => {
    setFileName('');
    setResumeText('');
    setJobDescription('');
    setError(null);
  });

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setError(null);
    setParsing(true);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pages = await extractPdfTextPages(bytes);
        setResumeText(pages.map((p) => p.rawText).join('\n\n'));
      } else if (lower.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        setResumeText(result.value);
      } else {
        setResumeText(await file.text());
      }
      setFileName(file.name);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to extract text from file.',
      );
    } finally {
      setParsing(false);
    }
  }, []);

  const analysis = useMemo(() => {
    if (!resumeText.trim()) return null;
    return analyzeResumeAts(resumeText, jobDescription);
  }, [resumeText, jobDescription]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <FileSearch className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>1. Upload Resume (PDF / DOCX / TXT) or Paste Text</span>
          </h2>

          <UniversalUploader
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            multiple={false}
            enableCamera={false}
            label="Drop your CV/Resume (.pdf, .docx, .txt)"
            hint="Parsed 100% locally in your browser"
            onFiles={handleFiles}
          />

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {error}
            </div>
          ) : null}

          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>
                Resume Content {fileName ? `(${fileName})` : ''}
              </span>
              {parsing ? <span className="text-indigo-600">Parsing...</span> : null}
            </div>
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={10}
              placeholder="Paste your resume text here or upload a PDF/DOCX above..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>2. Target Job Description (Optional Keyword Match)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Paste the job posting to see which required skills and keywords are present or missing in your resume.
          </p>
          <textarea
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            rows={14}
            placeholder="Paste job responsibilities, required skills, and qualifications here..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>

      {analysis ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-20 w-20 flex-col items-center justify-center rounded-2xl border-4 ${
                  analysis.totalScore >= 80
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : analysis.totalScore >= 60
                      ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                      : 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                }`}
              >
                <span className="text-2xl font-extrabold">{analysis.totalScore}</span>
                <span className="text-[10px] font-semibold uppercase">/ 100</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    ATS Score: {analysis.grade}
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {analysis.wordCount} words analyzed across 5 ATS compatibility pillars
                </p>
              </div>
            </div>

            {analysis.keywordMatchRate !== null ? (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-right dark:border-indigo-900 dark:bg-indigo-950/40">
                <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                  Job Description Match
                </p>
                <p className="text-xl font-extrabold text-indigo-900 dark:text-indigo-100">
                  {analysis.keywordMatchRate}%
                </p>
              </div>
            ) : null}
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-5">
            {analysis.categories.map((cat) => {
              const pct = Math.round((cat.score / cat.maxScore) * 100);
              return (
                <div
                  key={cat.name}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                    <span>{cat.name}</span>
                    <span>
                      {cat.score}/{cat.maxScore}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 80
                          ? 'bg-emerald-500'
                          : pct >= 55
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                    {cat.feedback}
                  </p>
                </div>
              );
            })}
          </div>

          {analysis.keywordMatchRate !== null ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Matched Keywords ({analysis.matchedKeywords.length})</span>
                </h4>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {analysis.matchedKeywords.length > 0 ? (
                    analysis.matchedKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                      >
                        {kw}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">None detected yet</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900 dark:bg-amber-950/20">
                <h4 className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Missing Keywords ({analysis.missingKeywords.length})</span>
                </h4>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {analysis.missingKeywords.length > 0 ? (
                    analysis.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/60 dark:text-amber-200"
                      >
                        {kw}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-emerald-700 dark:text-emerald-300">
                      All top job keywords matched!
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {analysis.tips.length > 0 ? (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Actionable Recommendations
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
                {analysis.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
