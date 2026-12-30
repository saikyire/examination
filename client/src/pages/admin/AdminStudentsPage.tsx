import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

interface StudentRow {
  _id: string;
  fullName: string;
  rollNumber: string;
  email?: string;
  isActive: boolean;
}

export const AdminStudentsPage: React.FC = () => {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [exams, setExams] = useState<Array<{ _id: string; title: string }>>([]);
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [accessCode, setAccessCode] = useState('VVIT2026');
  const [examId, setExamId] = useState('');
  const [csvText, setCsvText] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = () => {
    api.get('/admin/students').then((res) => setStudents(res.data.students));
  };

  useEffect(() => {
    load();
    api.get('/admin/exams').then((res) => {
      setExams(res.data.exams);
      if (res.data.exams.length > 0) setExamId(res.data.exams[0]._id);
    });
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/students', {
      fullName,
      rollNumber,
      examinationId: examId || undefined,
      accessCode,
    });
    setFullName('');
    setRollNumber('');
    setMessage('Student saved and assigned.');
    load();
  };

  const handleCsvImport = async () => {
    if (!csvText.trim()) return;
    const res = await api.post('/admin/students/import', {
      csvContent: csvText,
      examinationId: examId || undefined,
      defaultAccessCode: accessCode,
    });
    setCsvText('');
    setMessage(`Imported ${res.data.importedCount} students.`);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-[#14336B]">Students</h1>

      {message && (
        <div className="p-3 rounded bg-emerald-50 border border-[#1D7A46]/30 text-[#1D7A46] text-sm">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleAdd}
          className="bg-white border border-[#D5DAE2] rounded-lg p-4 space-y-3"
        >
          <h2 className="font-semibold text-sm text-[#14336B]">Add / Assign Student</h2>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="w-full px-3 py-1.5 text-sm border border-[#D5DAE2] rounded"
          />
          <input
            type="text"
            required
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="Roll Number"
            className="w-full px-3 py-1.5 text-sm border border-[#D5DAE2] rounded uppercase"
          />
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="w-full px-3 py-1.5 text-sm border border-[#D5DAE2] rounded bg-white"
          >
            {exams.map((ex) => (
              <option key={ex._id} value={ex._id}>
                {ex.title}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Access Code"
            className="w-full px-3 py-1.5 text-sm border border-[#D5DAE2] rounded"
          />
          <button
            type="submit"
            className="bg-[#14336B] text-white text-sm px-4 py-2 rounded font-medium"
          >
            Save Student
          </button>
        </form>

        <div className="bg-white border border-[#D5DAE2] rounded-lg p-4 space-y-3">
          <h2 className="font-semibold text-sm text-[#14336B]">Bulk CSV Import</h2>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'fullName,rollNumber,accessCode\nRavi Kumar,24BQ1A0501,VVIT2026'}
            className="w-full px-3 py-1.5 text-xs font-mono border border-[#D5DAE2] rounded"
          />
          <button
            type="button"
            onClick={handleCsvImport}
            className="bg-[#1D7A46] text-white text-sm px-4 py-2 rounded font-medium"
          >
            Import CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#D5DAE2] rounded-lg overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#F6F7F9] border-b border-[#D5DAE2]">
            <tr>
              <th className="p-3">Roll Number</th>
              <th className="p-3">Full Name</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s._id} className="border-b border-[#D5DAE2]">
                <td className="p-3 font-medium">{s.rollNumber}</td>
                <td className="p-3">{s.fullName}</td>
                <td className="p-3">{s.isActive ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
