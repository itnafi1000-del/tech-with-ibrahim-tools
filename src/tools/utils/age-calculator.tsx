import { useMemo, useState } from 'react';
import { Cake, Calendar, Clock } from 'lucide-react';

function daysInMonth(year: number, monthZeroIndexed: number): number {
  return new Date(year, monthZeroIndexed + 1, 0).getDate();
}

function formatDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function AgeCalculatorTool() {
  const today = useMemo(() => new Date(), []);
  const [birthDateStr, setBirthDateStr] = useState('1998-08-15');
  const [targetDateStr, setTargetDateStr] = useState(() => formatDateInput(today));

  const calculation = useMemo(() => {
    if (!birthDateStr || !targetDateStr) return null;
    const birth = new Date(`${birthDateStr}T00:00:00`);
    const target = new Date(`${targetDateStr}T00:00:00`);
    if (Number.isNaN(birth.getTime()) || Number.isNaN(target.getTime())) return null;
    if (birth > target) {
      return { error: 'Birth date cannot be later than the target date.' as const };
    }

    let years = target.getFullYear() - birth.getFullYear();
    let months = target.getMonth() - birth.getMonth();
    let days = target.getDate() - birth.getDate();

    if (days < 0) {
      const prevMonthIdx = (target.getMonth() - 1 + 12) % 12;
      const prevMonthYear = target.getMonth() === 0 ? target.getFullYear() - 1 : target.getFullYear();
      days += daysInMonth(prevMonthYear, prevMonthIdx);
      months -= 1;
    }

    if (months < 0) {
      months += 12;
      years -= 1;
    }

    const diffMs = target.getTime() - birth.getTime();
    const totalDays = Math.floor(diffMs / 86_400_000);
    const totalWeeks = Math.floor(totalDays / 7);
    const remainingDaysInWeek = totalDays % 7;
    const totalMonths = years * 12 + months;
    const totalHours = totalDays * 24;
    const totalMinutes = totalHours * 60;

    // Next birthday relative to target date
    let nextBdayYear = target.getFullYear();
    let nextBday = new Date(nextBdayYear, birth.getMonth(), birth.getDate());
    if (nextBday <= target) {
      nextBdayYear += 1;
      nextBday = new Date(nextBdayYear, birth.getMonth(), birth.getDate());
    }
    const daysToNextBirthday = Math.ceil((nextBday.getTime() - target.getTime()) / 86_400_000);

    const bornWeekday = birth.toLocaleDateString('en-US', { weekday: 'long' });
    const nextBdayWeekday = nextBday.toLocaleDateString('en-US', { weekday: 'long' });

    return {
      error: null,
      years,
      months,
      days,
      totalMonths,
      totalWeeks,
      remainingDaysInWeek,
      totalDays,
      totalHours,
      totalMinutes,
      daysToNextBirthday,
      bornWeekday,
      nextBdayWeekday,
      nextBdayDate: nextBday.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    };
  }, [birthDateStr, targetDateStr]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="age-dob" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Date of Birth
            </label>
            <input
              id="age-dob"
              type="date"
              value={birthDateStr}
              onChange={(e) => setBirthDateStr(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="age-target" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Age at Date (Default: Today)
            </label>
            <input
              id="age-target"
              type="date"
              value={targetDateStr}
              onChange={(e) => setTargetDateStr(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {calculation?.error ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {calculation.error}
        </div>
      ) : calculation ? (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 dark:border-indigo-900 dark:bg-indigo-950/30">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                <Calendar className="h-4 w-4" />
                <span>Exact Age</span>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">
                {calculation.years} <span className="text-lg font-semibold text-slate-600 dark:text-slate-300">years</span>{' '}
                {calculation.months} <span className="text-lg font-semibold text-slate-600 dark:text-slate-300">months</span>{' '}
                {calculation.days} <span className="text-lg font-semibold text-slate-600 dark:text-slate-300">days</span>
              </p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                Born on a <strong className="text-slate-800 dark:text-slate-200">{calculation.bornWeekday}</strong>
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                <Cake className="h-4 w-4" />
                <span>Next Birthday Countdown</span>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">
                {calculation.daysToNextBirthday}{' '}
                <span className="text-lg font-semibold text-slate-600 dark:text-slate-300">
                  {calculation.daysToNextBirthday === 1 ? 'day' : 'days'} remaining
                </span>
              </p>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {calculation.nextBdayDate} ({calculation.nextBdayWeekday})
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>Life Time Breakdown</span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Total Months</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {calculation.totalMonths.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Total Weeks</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {calculation.totalWeeks.toLocaleString()}w {calculation.remainingDaysInWeek}d
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Total Days</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {calculation.totalDays.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-500">Total Hours</p>
                <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {calculation.totalHours.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
