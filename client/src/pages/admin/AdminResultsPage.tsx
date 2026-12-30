import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
  type VisibilityState,
} from '@tanstack/react-table';
import { Download, Search, Eye, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../../services/api';
import { formatKolkataDateTime } from '../../utils/time';

interface ResultRow {
  _id: string;
  studentName: string;
  rollNumber: string;
  mathematicsScore: number;
  physicsScore: number;
  chemistryScore: number;
  totalScore: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  deletedCount: number;
  accuracy: number;
  timeTakenSeconds: number;
  mockTestRank: number;
  attemptStatus: string;
  submittedAt: string;
}

const columnHelper = createColumnHelper<ResultRow>();

export const AdminResultsPage: React.FC = () => {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('totalScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(true);
  const [showColMenu, setShowColMenu] = useState(false);
  const [selectedRow, setSelectedRow] = useState<ResultRow | null>(null);

  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({
    sno: false,
    correctCount: false,
    wrongCount: false,
    unansweredCount: false,
    deletedCount: false,
    timeTakenSeconds: false,
    mockTestRank: false,
    submittedAt: false,
  });

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/results', {
        params: {
          page,
          pageSize: 20,
          search: search || undefined,
          status: statusFilter || undefined,
          sortBy,
          sortDir,
        },
      });
      setRows(res.data.rows);
      setTotalPages(res.data.pagination.totalPages);
      setTotal(res.data.pagination.total);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, sortBy, sortDir]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'sno',
        header: 'S.No',
        cell: (info) => (page - 1) * 20 + info.row.index + 1,
      }),
      columnHelper.accessor('rollNumber', { header: 'Roll Number' }),
      columnHelper.accessor('studentName', { header: 'Student Name' }),
      columnHelper.accessor('mathematicsScore', {
        header: 'Mathematics / 100',
        cell: (i) => i.getValue(),
      }),
      columnHelper.accessor('physicsScore', {
        header: 'Physics / 100',
        cell: (i) => i.getValue(),
      }),
      columnHelper.accessor('chemistryScore', {
        header: 'Chemistry / 100',
        cell: (i) => i.getValue(),
      }),
      columnHelper.accessor('totalScore', {
        header: 'Total / 300',
        cell: (i) => <span className="font-semibold text-[#14336B]">{i.getValue()}</span>,
      }),
      columnHelper.accessor('correctCount', { header: 'Correct' }),
      columnHelper.accessor('wrongCount', { header: 'Wrong' }),
      columnHelper.accessor('unansweredCount', { header: 'Unanswered' }),
      columnHelper.accessor('deletedCount', { header: 'Deleted' }),
      columnHelper.accessor('accuracy', {
        header: 'Accuracy %',
        cell: (i) => `${i.getValue()}%`,
      }),
      columnHelper.accessor('timeTakenSeconds', {
        header: 'Time Taken',
        cell: (i) => `${Math.round(i.getValue() / 60)} min`,
      }),
      columnHelper.accessor('mockTestRank', { header: 'Mock Rank' }),
      columnHelper.accessor('attemptStatus', {
        header: 'Status',
        cell: (i) => (
          <span className="px-2 py-0.5 rounded text-xs bg-slate-100 border border-[#D5DAE2]">
            {i.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('submittedAt', {
        header: 'Submitted At',
        cell: (i) => formatKolkataDateTime(i.getValue()),
      }),
      columnHelper.display({
        id: 'actions',
        header: 'View Report',
        cell: (info) => (
          <button
            type="button"
            onClick={() => setSelectedRow(info.row.original)}
            className="text-[#14336B] hover:underline text-xs flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View</span>
          </button>
        ),
      }),
    ],
    [page]
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { columnVisibility },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleExport = async (format: 'csv' | 'xlsx') => {
    try {
      const res = await api.get('/admin/results/export', {
        params: {
          format,
          search: search || undefined,
          status: statusFilter || undefined,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `vvit-jee-results.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Export failed. Please ensure you are signed in as an Admin.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[#14336B]">Mini Table View Report</h1>
          <p className="text-xs text-slate-500">{total} total student results</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="px-3 py-1.5 rounded border border-[#D5DAE2] bg-white text-xs font-medium flex items-center gap-1.5 hover:bg-[#F6F7F9]"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            className="px-3 py-1.5 rounded bg-[#14336B] text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#D5DAE2] rounded-lg p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by student name or roll number..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D5DAE2] rounded focus:outline-none focus:ring-2 focus:ring-[#14336B]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="px-3 py-1.5 text-sm border border-[#D5DAE2] rounded bg-white"
        >
          <option value="">All Statuses</option>
          <option value="SUBMITTED">SUBMITTED</option>
          <option value="AUTO_SUBMITTED">AUTO_SUBMITTED</option>
        </select>

        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [f, d] = e.target.value.split(':');
            setSortBy(f);
            setSortDir(d as 'asc' | 'desc');
          }}
          className="px-3 py-1.5 text-sm border border-[#D5DAE2] rounded bg-white"
        >
          <option value="totalScore:desc">Total Score (High → Low)</option>
          <option value="totalScore:asc">Total Score (Low → High)</option>
          <option value="mathematicsScore:desc">Mathematics (High → Low)</option>
          <option value="physicsScore:desc">Physics (High → Low)</option>
          <option value="chemistryScore:desc">Chemistry (High → Low)</option>
        </select>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowColMenu((v) => !v)}
            className="px-3 py-1.5 text-sm border border-[#D5DAE2] rounded bg-white flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Columns</span>
          </button>
          {showColMenu && (
            <div className="absolute right-0 mt-1 w-52 bg-white border border-[#D5DAE2] rounded shadow-lg p-2 z-20 max-h-72 overflow-y-auto">
              {table.getAllLeafColumns().map((col) => (
                <label key={col.id} className="flex items-center gap-2 text-xs py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={col.getIsVisible()}
                    onChange={col.getToggleVisibilityHandler()}
                  />
                  <span>{String(col.columnDef.header)}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#D5DAE2] rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#F6F7F9] sticky top-0 z-10 border-b border-[#D5DAE2]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} className="p-2.5 font-semibold text-[#17202E] whitespace-nowrap">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="p-6 text-center text-slate-500">
                    Loading results...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="p-6 text-center text-slate-500">
                    No matching results found.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="border-b border-[#D5DAE2] hover:bg-[#F6F7F9]">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="p-2.5 whitespace-nowrap">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-2.5 border-t border-[#D5DAE2] flex items-center justify-between text-xs">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded border border-[#D5DAE2] disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded border border-[#D5DAE2] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Side Drawer */}
      {selectedRow && (
        <div className="fixed inset-0 bg-black/40 z-50 flex justify-end">
          <div className="w-full max-w-md bg-white h-full p-6 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between border-b border-[#D5DAE2] pb-3 mb-4">
              <div>
                <h2 className="font-semibold text-[#14336B]">{selectedRow.studentName}</h2>
                <p className="text-xs text-slate-500">{selectedRow.rollNumber}</p>
              </div>
              <button type="button" onClick={() => setSelectedRow(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Total Score:</span>
                <strong>{selectedRow.totalScore} / 300</strong>
              </div>
              <div className="flex justify-between">
                <span>Mathematics:</span>
                <strong>{selectedRow.mathematicsScore} / 100</strong>
              </div>
              <div className="flex justify-between">
                <span>Physics:</span>
                <strong>{selectedRow.physicsScore} / 100</strong>
              </div>
              <div className="flex justify-between">
                <span>Chemistry:</span>
                <strong>{selectedRow.chemistryScore} / 100</strong>
              </div>
              <div className="flex justify-between">
                <span>Correct / Wrong / Unanswered:</span>
                <strong>
                  {selectedRow.correctCount} / {selectedRow.wrongCount} /{' '}
                  {selectedRow.unansweredCount}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Deleted Questions:</span>
                <strong>{selectedRow.deletedCount}</strong>
              </div>
              <div className="flex justify-between">
                <span>Accuracy:</span>
                <strong>{selectedRow.accuracy}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Mock Test Rank:</span>
                <strong>#{selectedRow.mockTestRank}</strong>
              </div>
              <div className="flex justify-between">
                <span>Submitted At (IST):</span>
                <strong>{formatKolkataDateTime(selectedRow.submittedAt)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
