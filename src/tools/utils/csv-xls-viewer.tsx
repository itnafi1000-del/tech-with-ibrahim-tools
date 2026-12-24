import { useCallback, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { UniversalUploader } from '../../components/UniversalUploader';
import { usePrivacyWipe } from '../../lib/storage';

type SheetRow = Record<string, string | number | boolean | null>;

export default function CsvXlsViewerTool() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterColumn, setFilterColumn] = useState<string>('ALL');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [error, setError] = useState<string | null>(null);

  const resetAll = useCallback(() => {
    setFileName(null);
    setWorkbook(null);
    setSheetNames([]);
    setActiveSheet('');
    setSearchQuery('');
    setFilterColumn('ALL');
    setSortCol(null);
    setError(null);
  }, []);

  usePrivacyWipe(resetAll);

  const loadWorkbook = (wb: XLSX.WorkBook, name: string) => {
    setWorkbook(wb);
    setFileName(name);
    setSheetNames(wb.SheetNames);
    setActiveSheet(wb.SheetNames[0] ?? '');
    setSearchQuery('');
    setFilterColumn('ALL');
    setSortCol(null);
    setError(null);
  };

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      if (!wb.SheetNames.length) {
        setError('Spreadsheet contains no worksheets.');
        return;
      }
      loadWorkbook(wb, file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse spreadsheet file.');
    }
  };

  const loadSampleData = () => {
    const sampleRows = [
      { ID: 101, Service: 'Passport Photo 4R', Category: 'Studio', PriceBDT: 120, Status: 'Completed' },
      { ID: 102, Service: 'NID Lamination + Print', Category: 'Print', PriceBDT: 50, Status: 'Completed' },
      { ID: 103, Service: 'Govt Job Online Apply', Category: 'Online', PriceBDT: 200, Status: 'Pending' },
      { ID: 104, Service: 'CV Design & Print', Category: 'Career', PriceBDT: 150, Status: 'Completed' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ShopOrders');
    loadWorkbook(wb, 'sample-shop-orders.xlsx');
  };

  const { columns, rows } = useMemo(() => {
    if (!workbook || !activeSheet || !workbook.Sheets[activeSheet]) {
      return { columns: [] as string[], rows: [] as SheetRow[] };
    }
    const sheet = workbook.Sheets[activeSheet];
    const json = XLSX.utils.sheet_to_json<SheetRow>(sheet, { defval: '' });
    const colSet = new Set<string>();
    for (const row of json) {
      for (const key of Object.keys(row)) {
        colSet.add(key);
      }
    }
    return { columns: Array.from(colSet), rows: json };
  }, [workbook, activeSheet]);

  const processedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let filtered = rows;

    if (q) {
      filtered = rows.filter((row) => {
        if (filterColumn !== 'ALL') {
          return String(row[filterColumn] ?? '').toLowerCase().includes(q);
        }
        return columns.some((col) => String(row[col] ?? '').toLowerCase().includes(q));
      });
    }

    if (sortCol) {
      const copy = [...filtered];
      copy.sort((a, b) => {
        const va = a[sortCol] ?? '';
        const vb = b[sortCol] ?? '';
        const na = Number(va);
        const nb = Number(vb);
        let cmp = 0;
        if (va !== '' && vb !== '' && Number.isFinite(na) && Number.isFinite(nb)) {
          cmp = na - nb;
        } else {
          cmp = String(va).localeCompare(String(vb));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
      return copy;
    }

    return filtered;
  }, [rows, columns, searchQuery, filterColumn, sortCol, sortDir]);

  const toggleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  const exportCsv = () => {
    const ws = XLSX.utils.json_to_sheet(processedRows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSheet || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(processedRows, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSheet || 'export'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <UniversalUploader
          accept=".xlsx,.xls,.csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          enableCamera={false}
          label="Drop or browse .XLSX, .XLS, or .CSV spreadsheet"
          hint="Instant offline table viewer, search, sort & JSON/CSV export"
          onFiles={(files) => void handleFiles(files)}
          className="flex-1"
        />
      </div>

      {!workbook ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={loadSampleData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            <span>Load Sample Spreadsheet</span>
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {workbook ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{fileName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {processedRows.length} of {rows.length} rows • {columns.length} columns
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={exportJson}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              {sheetNames.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  {sheetNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setActiveSheet(name);
                        setSortCol(null);
                        setFilterColumn('ALL');
                      }}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        activeSheet === name
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search rows..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <select
                value={filterColumn}
                onChange={(e) => setFilterColumn(e.target.value)}
                aria-label="Filter column"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="ALL">All Columns</option>
                {columns.map((col) => (
                  <option key={col} value={col}>
                    Column: {col}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-h-[540px] overflow-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5 font-semibold text-slate-400">#</th>
                  {columns.map((col) => (
                    <th key={col} className="px-3 py-2.5 font-semibold">
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400"
                      >
                        <span>{col}</span>
                        {sortCol === col ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : (
                            <ArrowDown className="h-3 w-3" />
                          )
                        ) : null}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {processedRows.slice(0, 500).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono text-slate-400">{idx + 1}</td>
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="max-w-[260px] truncate px-3 py-2 text-slate-800 dark:text-slate-200"
                        title={String(row[col] ?? '')}
                      >
                        {String(row[col] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {processedRows.length > 500 ? (
              <p className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                Showing first 500 matching rows in table preview. All {processedRows.length} filtered rows are included in CSV/JSON export.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
