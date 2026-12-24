import { useMemo, useState } from 'react';
import { Award, GraduationCap, Plus, RotateCcw, Trash2 } from 'lucide-react';

export interface SubjectInput {
  id?: string;
  name: string;
  gradePoint: number;
  isOptional?: boolean;
}

export interface SscHscResult {
  gpa: number;
  letterGrade: string;
  passed: boolean;
  compulsoryCount: number;
  bonusPoints: number;
  rawAverage: number;
}

export interface UniversityCourseInput {
  id?: string;
  name?: string;
  credits: number;
  gradePoint: number;
}

export interface SemesterInput {
  id?: string;
  name?: string;
  courses: UniversityCourseInput[];
}

export interface CgpaResult {
  cgpa: number;
  totalCredits: number;
  totalQualityPoints: number;
  semesterGpas: Array<{ name: string; credits: number; gpa: number }>;
}

export const BD_GRADE_SCALE = [
  { grade: 'A+', point: 5.0, marks: '80 - 100%' },
  { grade: 'A', point: 4.0, marks: '70 - 79%' },
  { grade: 'A-', point: 3.5, marks: '60 - 69%' },
  { grade: 'B', point: 3.0, marks: '50 - 59%' },
  { grade: 'C', point: 2.0, marks: '40 - 49%' },
  { grade: 'D', point: 1.0, marks: '33 - 39%' },
  { grade: 'F', point: 0.0, marks: '0 - 32%' },
];

export const UNI_GRADE_SCALE = [
  { grade: 'A+', point: 4.0 },
  { grade: 'A', point: 3.75 },
  { grade: 'A-', point: 3.5 },
  { grade: 'B+', point: 3.25 },
  { grade: 'B', point: 3.0 },
  { grade: 'B-', point: 2.75 },
  { grade: 'C+', point: 2.5 },
  { grade: 'C', point: 2.25 },
  { grade: 'D', point: 2.0 },
  { grade: 'F', point: 0.0 },
];

function pointToBdLetter(gpa: number, passed: boolean): string {
  if (!passed || gpa <= 0) return 'F';
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
}

export function calculateSscHscGpa(subjects: SubjectInput[]): SscHscResult {
  const compulsory = subjects.filter((s) => !s.isOptional);
  const optionals = subjects.filter((s) => Boolean(s.isOptional));

  if (compulsory.length === 0) {
    return {
      gpa: 0,
      letterGrade: 'F',
      passed: false,
      compulsoryCount: 0,
      bonusPoints: 0,
      rawAverage: 0,
    };
  }

  const anyCompulsoryFailed = compulsory.some(
    (s) => !Number.isFinite(s.gradePoint) || s.gradePoint <= 0,
  );
  if (anyCompulsoryFailed) {
    return {
      gpa: 0,
      letterGrade: 'F',
      passed: false,
      compulsoryCount: compulsory.length,
      bonusPoints: 0,
      rawAverage: 0,
    };
  }

  const compulsorySum = compulsory.reduce(
    (acc, s) => acc + Math.min(5, Math.max(0, s.gradePoint)),
    0,
  );

  // BD SSC/HSC 4th subject rule: only points above 2.00 are added as bonus
  const bonusPoints = optionals.reduce((acc, s) => {
    const gp = Number.isFinite(s.gradePoint) ? Math.min(5, Math.max(0, s.gradePoint)) : 0;
    return acc + (gp > 2.0 ? gp - 2.0 : 0);
  }, 0);

  const rawAverage = (compulsorySum + bonusPoints) / compulsory.length;
  const gpa = Math.min(5.0, Number(rawAverage.toFixed(2)));

  return {
    gpa,
    letterGrade: pointToBdLetter(gpa, true),
    passed: true,
    compulsoryCount: compulsory.length,
    bonusPoints: Number(bonusPoints.toFixed(2)),
    rawAverage: Number(rawAverage.toFixed(4)),
  };
}

export function calculateUniversityCgpa(semesters: SemesterInput[]): CgpaResult {
  let totalCredits = 0;
  let totalQualityPoints = 0;
  const semesterGpas: CgpaResult['semesterGpas'] = [];

  semesters.forEach((sem, index) => {
    let semCredits = 0;
    let semQualityPoints = 0;

    for (const course of sem.courses) {
      const cr = Number.isFinite(course.credits) && course.credits > 0 ? course.credits : 0;
      const gp = Number.isFinite(course.gradePoint) ? Math.min(4, Math.max(0, course.gradePoint)) : 0;
      semCredits += cr;
      semQualityPoints += cr * gp;
    }

    const semGpa = semCredits > 0 ? Number((semQualityPoints / semCredits).toFixed(2)) : 0;
    semesterGpas.push({
      name: sem.name || `Semester ${index + 1}`,
      credits: Number(semCredits.toFixed(2)),
      gpa: semGpa,
    });

    totalCredits += semCredits;
    totalQualityPoints += semQualityPoints;
  });

  const cgpa = totalCredits > 0 ? Number((totalQualityPoints / totalCredits).toFixed(2)) : 0;

  return {
    cgpa,
    totalCredits: Number(totalCredits.toFixed(2)),
    totalQualityPoints: Number(totalQualityPoints.toFixed(2)),
    semesterGpas,
  };
}

const PRESET_HSC_SCIENCE: SubjectInput[] = [
  { id: '1', name: 'Bangla', gradePoint: 5.0 },
  { id: '2', name: 'English', gradePoint: 5.0 },
  { id: '3', name: 'ICT', gradePoint: 5.0 },
  { id: '4', name: 'Physics', gradePoint: 4.0 },
  { id: '5', name: 'Chemistry', gradePoint: 5.0 },
  { id: '6', name: 'Higher Math', gradePoint: 4.0 },
  { id: '7', name: 'Biology (4th Subject)', gradePoint: 5.0, isOptional: true },
];

const INITIAL_SEMESTERS: SemesterInput[] = [
  {
    id: 'sem-1',
    name: 'Semester 1',
    courses: [
      { id: 'c1', name: 'Structured Programming', credits: 3, gradePoint: 4.0 },
      { id: 'c2', name: 'Calculus I', credits: 3, gradePoint: 3.75 },
      { id: 'c3', name: 'Physics Lab', credits: 1.5, gradePoint: 3.5 },
    ],
  },
  {
    id: 'sem-2',
    name: 'Semester 2',
    courses: [
      { id: 'c4', name: 'Data Structures', credits: 3, gradePoint: 3.75 },
      { id: 'c5', name: 'Discrete Math', credits: 3, gradePoint: 3.5 },
    ],
  },
];

export default function GpaCgpaCalculatorTool() {
  const [tab, setTab] = useState<'bd-gpa' | 'uni-cgpa'>('bd-gpa');
  const [subjects, setSubjects] = useState<SubjectInput[]>(PRESET_HSC_SCIENCE);
  const [semesters, setSemesters] = useState<SemesterInput[]>(INITIAL_SEMESTERS);

  const bdResult = useMemo(() => calculateSscHscGpa(subjects), [subjects]);
  const uniResult = useMemo(() => calculateUniversityCgpa(semesters), [semesters]);

  const addSubject = () => {
    setSubjects((prev) => [
      ...prev,
      { id: `sub-${Date.now()}`, name: `Subject ${prev.length + 1}`, gradePoint: 4.0, isOptional: false },
    ]);
  };

  const updateSubject = (idx: number, patch: Partial<SubjectInput>) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const removeSubject = (idx: number) => {
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const addSemester = () => {
    setSemesters((prev) => [
      ...prev,
      {
        id: `sem-${Date.now()}`,
        name: `Semester ${prev.length + 1}`,
        courses: [{ id: `c-${Date.now()}`, name: 'Course 1', credits: 3, gradePoint: 3.5 }],
      },
    ]);
  };

  const addCourse = (semIdx: number) => {
    setSemesters((prev) =>
      prev.map((sem, i) =>
        i === semIdx
          ? {
              ...sem,
              courses: [
                ...sem.courses,
                { id: `c-${Date.now()}`, name: `Course ${sem.courses.length + 1}`, credits: 3, gradePoint: 3.5 },
              ],
            }
          : sem,
      ),
    );
  };

  const updateCourse = (semIdx: number, cIdx: number, patch: Partial<UniversityCourseInput>) => {
    setSemesters((prev) =>
      prev.map((sem, i) =>
        i === semIdx
          ? {
              ...sem,
              courses: sem.courses.map((c, j) => (j === cIdx ? { ...c, ...patch } : c)),
            }
          : sem,
      ),
    );
  };

  const removeCourse = (semIdx: number, cIdx: number) => {
    setSemesters((prev) =>
      prev.map((sem, i) =>
        i === semIdx ? { ...sem, courses: sem.courses.filter((_, j) => j !== cIdx) } : sem,
      ),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('bd-gpa')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'bd-gpa'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            BD SSC / HSC GPA (5.00 Scale)
          </button>
          <button
            type="button"
            onClick={() => setTab('uni-cgpa')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'uni-cgpa'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            University CGPA (4.00 Scale)
          </button>
        </div>
      </div>

      {tab === 'bd-gpa' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Subjects & Grades
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSubjects(PRESET_HSC_SCIENCE)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>HSC Preset</span>
                </button>
                <button
                  type="button"
                  onClick={addSubject}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Subject</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {subjects.map((sub, idx) => (
                <div
                  key={sub.id ?? idx}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  <input
                    type="text"
                    value={sub.name}
                    onChange={(e) => updateSubject(idx, { name: e.target.value })}
                    aria-label="Subject name"
                    className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />

                  <select
                    value={sub.gradePoint}
                    onChange={(e) => updateSubject(idx, { gradePoint: Number(e.target.value) })}
                    aria-label="Subject grade"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {BD_GRADE_SCALE.map((g) => (
                      <option key={g.grade} value={g.point}>
                        {g.grade} ({g.point.toFixed(2)})
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(sub.isOptional)}
                      onChange={(e) => updateSubject(idx, { isOptional: e.target.checked })}
                      className="accent-indigo-600"
                    />
                    <span>4th / Optional</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => removeSubject(idx)}
                    aria-label="Remove subject"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 dark:border-indigo-900 dark:bg-indigo-950/30">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                <Award className="h-4 w-4" />
                <span>BD GPA Result (5.00 Scale)</span>
              </div>
              <p className="mt-3 text-4xl font-extrabold text-slate-900 dark:text-white">
                {bdResult.gpa.toFixed(2)}
                <span className="ml-2 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  ({bdResult.letterGrade})
                </span>
              </p>
              <div className="mt-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p>Status: <strong>{bdResult.passed ? 'Passed' : 'Failed (Compulsory F)'}</strong></p>
                <p>Compulsory Subjects: <strong>{bdResult.compulsoryCount}</strong></p>
                <p>4th Subject Bonus (&gt; 2.00): <strong>+{bdResult.bonusPoints.toFixed(2)}</strong></p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              Formula: Sum of compulsory grade points + (optional grade point − 2.00 if &gt; 2.00), divided by compulsory subjects, capped at 5.00. Any compulsory F yields 0.00.
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={addSemester}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Semester</span>
              </button>
            </div>

            {semesters.map((sem, semIdx) => {
              const summary = uniResult.semesterGpas[semIdx];
              return (
                <div
                  key={sem.id ?? semIdx}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {sem.name || `Semester ${semIdx + 1}`}
                      </h3>
                      <p className="text-xs text-slate-500">
                        SGPA: <strong className="text-indigo-600 dark:text-indigo-400">{summary?.gpa.toFixed(2)}</strong> • {summary?.credits} credits
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addCourse(semIdx)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Course</span>
                    </button>
                  </div>

                  <div className="mt-3 space-y-2">
                    {sem.courses.map((course, cIdx) => (
                      <div key={course.id ?? cIdx} className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={course.name ?? ''}
                          onChange={(e) => updateCourse(semIdx, cIdx, { name: e.target.value })}
                          placeholder="Course Title"
                          className="min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <input
                          type="number"
                          min={0.5}
                          max={10}
                          step={0.5}
                          value={course.credits}
                          onChange={(e) => updateCourse(semIdx, cIdx, { credits: Number(e.target.value) })}
                          aria-label="Credits"
                          className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        />
                        <select
                          value={course.gradePoint}
                          onChange={(e) => updateCourse(semIdx, cIdx, { gradePoint: Number(e.target.value) })}
                          aria-label="Grade"
                          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          {UNI_GRADE_SCALE.map((g) => (
                            <option key={g.grade} value={g.point}>
                              {g.grade} ({g.point.toFixed(2)})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removeCourse(semIdx, cIdx)}
                          aria-label="Remove course"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                <GraduationCap className="h-4 w-4" />
                <span>Cumulative CGPA (4.00 Scale)</span>
              </div>
              <p className="mt-3 text-4xl font-extrabold text-slate-900 dark:text-white">
                {uniResult.cgpa.toFixed(2)}
              </p>
              <div className="mt-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p>Total Credits: <strong>{uniResult.totalCredits}</strong></p>
                <p>Total Quality Points: <strong>{uniResult.totalQualityPoints}</strong></p>
                <p>Semesters: <strong>{semesters.length}</strong></p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
