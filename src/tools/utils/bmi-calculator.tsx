import { useMemo, useState } from 'react';
import { Activity, Scale } from 'lucide-react';

interface BmiCategory {
  label: string;
  range: string;
  colorClass: string;
  badgeClass: string;
}

function classifyWho(bmi: number): BmiCategory {
  if (bmi < 18.5) {
    return {
      label: 'Underweight',
      range: '< 18.5',
      colorClass: 'text-sky-600 dark:text-sky-400',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    };
  }
  if (bmi < 25) {
    return {
      label: 'Normal Weight',
      range: '18.5 – 24.9',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    };
  }
  if (bmi < 30) {
    return {
      label: 'Overweight',
      range: '25.0 – 29.9',
      colorClass: 'text-amber-600 dark:text-amber-400',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    };
  }
  return {
    label: 'Obese',
    range: '>= 30.0',
    colorClass: 'text-rose-600 dark:text-rose-400',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  };
}

function classifyAsian(bmi: number): BmiCategory {
  if (bmi < 18.5) {
    return {
      label: 'Underweight',
      range: '< 18.5',
      colorClass: 'text-sky-600 dark:text-sky-400',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    };
  }
  if (bmi < 23) {
    return {
      label: 'Normal Weight',
      range: '18.5 – 22.9',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    };
  }
  if (bmi < 25) {
    return {
      label: 'Overweight (At Risk)',
      range: '23.0 – 24.9',
      colorClass: 'text-amber-600 dark:text-amber-400',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    };
  }
  return {
    label: 'Obese (Asian Cutoff)',
    range: '>= 25.0',
    colorClass: 'text-rose-600 dark:text-rose-400',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  };
}

export default function BmiCalculatorTool() {
  const [unitMode, setUnitMode] = useState<'metric' | 'imperial'>('metric');
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(66);

  const [heightFt, setHeightFt] = useState(5);
  const [heightIn, setHeightIn] = useState(7);
  const [weightUnitImp, setWeightUnitImp] = useState<'kg' | 'lbs'>('kg');
  const [weightImpVal, setWeightImpVal] = useState(66);

  const metrics = useMemo(() => {
    const cm =
      unitMode === 'metric'
        ? heightCm
        : (heightFt * 12 + heightIn) * 2.54;
    const kg =
      unitMode === 'metric'
        ? weightKg
        : weightUnitImp === 'kg'
          ? weightImpVal
          : weightImpVal * 0.45359237;

    if (cm <= 0 || kg <= 0) return null;

    const meters = cm / 100;
    const bmi = kg / (meters * meters);
    const who = classifyWho(bmi);
    const asian = classifyAsian(bmi);

    const healthyMinWho = 18.5 * meters * meters;
    const healthyMaxWho = 24.9 * meters * meters;
    const healthyMaxAsian = 22.9 * meters * meters;
    const gaugePct = Math.min(100, Math.max(0, ((bmi - 12) / (40 - 12)) * 100));

    return {
      bmi: Number(bmi.toFixed(1)),
      cm: Number(cm.toFixed(1)),
      kg: Number(kg.toFixed(1)),
      who,
      asian,
      healthyMinWho: Number(healthyMinWho.toFixed(1)),
      healthyMaxWho: Number(healthyMaxWho.toFixed(1)),
      healthyMaxAsian: Number(healthyMaxAsian.toFixed(1)),
      gaugePct,
    };
  }, [unitMode, heightCm, weightKg, heightFt, heightIn, weightUnitImp, weightImpVal]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setUnitMode('metric')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              unitMode === 'metric'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Metric (cm + kg)
          </button>
          <button
            type="button"
            onClick={() => setUnitMode('imperial')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              unitMode === 'imperial'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Feet / Inches + kg/lbs
          </button>
        </div>

        {unitMode === 'metric' ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="bmi-cm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Height (cm)
              </label>
              <input
                id="bmi-cm"
                type="number"
                min={50}
                max={260}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="bmi-kg" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Weight (kg)
              </label>
              <input
                id="bmi-kg"
                type="number"
                min={10}
                max={350}
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bmi-ft" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Feet
                </label>
                <input
                  id="bmi-ft"
                  type="number"
                  min={1}
                  max={8}
                  value={heightFt}
                  onChange={(e) => setHeightFt(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="bmi-in" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Inches
                </label>
                <input
                  id="bmi-in"
                  type="number"
                  min={0}
                  max={11}
                  value={heightIn}
                  onChange={(e) => setHeightIn(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="bmi-imp-weight" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Weight ({weightUnitImp})
                </label>
                <div className="flex gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setWeightUnitImp('kg')}
                    className={`rounded px-2 py-0.5 font-semibold ${
                      weightUnitImp === 'kg' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    kg
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeightUnitImp('lbs')}
                    className={`rounded px-2 py-0.5 font-semibold ${
                      weightUnitImp === 'lbs' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    lbs
                  </button>
                </div>
              </div>
              <input
                id="bmi-imp-weight"
                type="number"
                min={10}
                max={750}
                step="0.5"
                value={weightImpVal}
                onChange={(e) => setWeightImpVal(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-4 lg:col-span-7">
        {metrics ? (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Scale className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Body Mass Index (BMI)</span>
                  </p>
                  <p className={`mt-2 text-4xl font-extrabold ${metrics.who.colorClass}`}>
                    {metrics.bmi}
                  </p>
                </div>

                <div className="space-y-2 text-right">
                  <div className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${metrics.who.badgeClass}`}>
                    WHO: {metrics.who.label}
                  </div>
                  <br />
                  <div className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${metrics.asian.badgeClass}`}>
                    South Asian: {metrics.asian.label}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-gradient-to-r from-sky-400 via-emerald-500 via-60% to-rose-500">
                  <div
                    className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 rounded-full bg-slate-950 ring-2 ring-white dark:bg-white dark:ring-slate-900"
                    style={{ left: `${metrics.gaugePct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
                  <span>12</span>
                  <span>18.5</span>
                  <span>23 / 25</span>
                  <span>30</span>
                  <span>40</span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-slate-500">WHO Healthy Weight Range</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {metrics.healthyMinWho} – {metrics.healthyMaxWho} kg
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <p className="text-slate-500">South Asian Healthy Range</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                    {metrics.healthyMinWho} – {metrics.healthyMaxAsian} kg
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>WHO vs South Asian Classification Chart</span>
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2">Category</th>
                    <th className="py-2">WHO Global</th>
                    <th className="py-2">South Asian Cutoff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  <tr><td className="py-2 font-medium">Underweight</td><td>&lt; 18.5</td><td>&lt; 18.5</td></tr>
                  <tr><td className="py-2 font-medium">Normal</td><td>18.5 – 24.9</td><td>18.5 – 22.9</td></tr>
                  <tr><td className="py-2 font-medium">Overweight</td><td>25.0 – 29.9</td><td>23.0 – 24.9</td></tr>
                  <tr><td className="py-2 font-medium">Obese</td><td>&gt;= 30.0</td><td>&gt;= 25.0</td></tr>
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
