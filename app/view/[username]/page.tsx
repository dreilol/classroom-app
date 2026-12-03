'use client'
import { useEffect, useState, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useParams } from 'next/navigation'
import { downloadMultipleDaysDocx } from '@/lib/generateDocx' // Updated import

function GuestViewContent() {
  const params = useParams()
  
  const [date, setDate] = useState('')
  const [availableDates, setAvailableDates] = useState<string[]>([])
  const [subjects, setSubjects] = useState<any[]>([])
  const [records, setRecords] = useState<any[]>([])
  const [notes, setNotes] = useState<any[]>([])
  const [students, setStudents] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null)
  
  const [isDownloading, setIsDownloading] = useState(false) // New state for the master button

  const [filterSubject, setFilterSubject] = useState('all')
  const [filterLogType, setFilterLogType] = useState('all')

  const [currentMonth, setCurrentMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })

  useEffect(() => {
    const fetchDates = async () => {
      const { data: attDates } = await supabase.from('attendance').select('date')
      const { data: recDates } = await supabase.from('recitation').select('date')
      
      const allDates = [
        ...(attDates?.map(a => a.date) || []),
        ...(recDates?.map(r => r.date) || [])
      ]
      const uniqueDates = Array.from(new Set(allDates)).sort((a, b) => b.localeCompare(a)) 
      
      setAvailableDates(uniqueDates)
      if (uniqueDates.length > 0) {
        setDate(uniqueDates[0])
        const latestDate = new Date(uniqueDates[0])
        setCurrentMonth(new Date(latestDate.getFullYear(), latestDate.getMonth(), 1))
      } else {
        setLoading(false)
      }
    }
    fetchDates()
  }, [])

  useEffect(() => {
    if (!date) return
    setLoading(true)

    const fetchGuestData = async () => {
      const { data: subs } = await supabase.from('subjects').select('*').eq('archived', false)
      const { data: stds } = await supabase.from('students').select('*').eq('archived', false)
      
      if (subs) setSubjects(subs)
      if (stds) setStudents(stds)

      const { data: att } = await supabase.from('attendance').select('*').eq('date', date)
      let allRecords: any[] = []
      if (att) allRecords = [...allRecords, ...att]

      const { data: rec } = await supabase.from('recitation').select('*').eq('date', date)
      if (rec) allRecords = [...allRecords, ...rec]
      
      setRecords(allRecords)

      const { data: nts } = await supabase.from('daily_notes').select('*').eq('date', date)
      if (nts) setNotes(nts)

      setLoading(false)
    }

    fetchGuestData()
  }, [date])

  useEffect(() => {
    setFilterSubject('all')
    setFilterLogType('all')
    setExpandedSubject(null)
  }, [date])

  // NEW MASTER DOWNLOAD HANDLER
  const handleDownloadMonth = async () => {
    if (filterSubject === 'all') {
      alert("Please select a specific subject from the 'Filter by Subject' dropdown to download its full log.");
      return;
    }

    setIsDownloading(true);
    const selectedSub = subjects.find(s => s.id === filterSubject);
    if (!selectedSub) return;

    // 1. Fetch ALL records for this subject (ignoring the current selected date)
    const { data: att } = await supabase.from('attendance').select('*').eq('subject_id', filterSubject);
    const { data: rec } = await supabase.from('recitation').select('*').eq('subject_id', filterSubject);
    const { data: nts } = await supabase.from('daily_notes').select('*').eq('subject_id', filterSubject);

    // 2. Find all unique dates that have data for this subject
    const allDatesWithData = Array.from(new Set([
      ...(att?.map(a => a.date) || []),
      ...(rec?.map(r => r.date) || []),
      ...(nts?.map(n => n.date) || [])
    ])).sort((a, b) => a.localeCompare(b)); // Sort oldest to newest for the document

    if (allDatesWithData.length === 0) {
      alert("No records found for this subject.");
      setIsDownloading(false);
      return;
    }

    // 3. Generate Document
    await downloadMultipleDaysDocx({
      subjectName: selectedSub.name,
      dates: allDatesWithData,
      allAttendance: att || [],
      allRecitation: rec || [],
      allNotes: nts || [],
      students: students
    });

    setIsDownloading(false);
  };

  // Calendar Generation Logic
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const daysInMonth = getDaysInMonth(currentMonth.getFullYear(), currentMonth.getMonth());
  const firstDay = getFirstDayOfMonth(currentMonth.getFullYear(), currentMonth.getMonth());
  
  const blanks = Array.from({ length: firstDay }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));

  return (
    <div className="min-h-screen">
      <div className="page-container narrow">
        <div className="mx-auto max-w-4xl space-y-5">
          
          <header className="hero-panel">
            <div className="relative z-10">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-blue-200">Classroom • Guest access</p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Class Daily Digest</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200">A clear overview of attendance, recitation, and class notes for the selected day.</p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                <span className="h-2 w-2 rounded-full bg-emerald-300"></span>
                Shared class overview
              </div>
            </div>
          </header>

          <section className="panel panel-pad">
            <div className="flex flex-col gap-5">
              
              {/* MINI CALENDAR */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-[var(--foreground)]">Choose a date</h2>
                  <div className="flex items-center gap-3">
                    <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--muted)] transition-colors">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <span className="text-sm font-bold text-[var(--foreground)] min-w-[120px] text-center">
                      {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </span>
                    <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--muted)] transition-colors">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center mb-2">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                    <div key={d} className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)] py-1">{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 sm:gap-2">
                  {blanks.map(b => <div key={`blank-${b}`} />)}
                  {days.map(d => {
                    const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    const hasLog = availableDates.includes(dateStr);
                    const isSelected = date === dateStr;
                    
                    return (
                      <button
                        key={d}
                        disabled={!hasLog}
                        onClick={() => setDate(dateStr)}
                        className={`aspect-square flex items-center justify-center rounded-xl text-sm font-bold transition-all duration-200 ${
                          isSelected 
                            ? 'bg-[var(--accent)] text-white shadow-md scale-105' 
                            : hasLog
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white cursor-pointer'
                              : 'text-[var(--muted)] opacity-30 cursor-not-allowed'
                        }`}
                      >
                        {d}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Filters & MASTER DOWNLOAD BUTTON */}
              {availableDates.length > 0 && (
                <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="field-label mb-1">Filter by Subject</label>
                    <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)} className="field py-2 text-sm">
                      <option value="all">All Subjects</option>
                      {subjects.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="field-label mb-1">Filter by Log Type</label>
                    <select value={filterLogType} onChange={e => setFilterLogType(e.target.value)} className="field py-2 text-sm">
                      <option value="all">All Logs</option>
                      <option value="with_recitation">With Recitation</option>
                      <option value="without_recitation">Without Recitation</option>
                    </select>
                  </div>
                  
                  {/* NEW MASTER BUTTON */}
                  <button 
                    onClick={handleDownloadMonth}
                    disabled={isDownloading}
                    className="btn btn-primary shrink-0 py-2.5"
                  >
                    {isDownloading ? "Generating..." : "Download Subject Log"}
                  </button>
                </div>
              )}
            </div>
          </section>

          <section className="panel panel-pad min-h-[50vh]">
          {loading ? (
            <div className="empty-state mt-8"><strong>Loading class records</strong><span className="text-sm">Please wait while the selected day is prepared.</span></div>
          ) : availableDates.length === 0 ? (
            <div className="empty-state mt-8">
              <><strong>No records for this day</strong><p>The teacher hasn't logged any attendance or recitation yet.</p></>
            </div>
          ) : (
            <div className="space-y-6">
              {(() => {
                let hasVisibleSubjects = false;

                const renderedSubjects = subjects.map(subject => {
                  const subAtt = records.filter(r => r.subject_id === subject.id && r.status)
                  const subRec = records.filter(r => r.subject_id === subject.id && r.times_called)
                  const subNote = notes.find(n => n.subject_id === subject.id)

                  if (filterSubject !== 'all' && subject.id !== filterSubject) return null
                  if (filterLogType === 'with_recitation' && subRec.length === 0) return null
                  if (filterLogType === 'without_recitation' && subRec.length > 0) return null
                  if (subAtt.length === 0 && subRec.length === 0 && !subNote) return null

                  hasVisibleSubjects = true;

                  const present = subAtt.filter(a => a.status === 'P').length
                  const absent = subAtt.filter(a => a.status === 'A').length
                  const late = subAtt.filter(a => a.status === 'L').length

                  const recDetails = subRec.map(r => {
                    const student = students.find(s => s.id === r.student_id)
                    return { name: student?.name, count: r.times_called }
                  }).sort((a, b) => b.count - a.count)

                  return (
                    <article key={subject.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
                      <div className="mb-5 flex items-start justify-between gap-3">
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted)]">Subject</p>
                          <h2 className="text-lg font-extrabold tracking-tight text-[var(--foreground)]">{subject.name}</h2>
                        </div>
                        <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold text-[var(--accent)]">Daily record</span>
                      </div>
                      
                      {subAtt.length > 0 && (
                        <div className="mb-6">
                          <div className="flex justify-between items-center mb-2">
                            <h3 className="field-label">Attendance</h3>
                            <button 
                              onClick={() => setExpandedSubject(expandedSubject === subject.id ? null : subject.id)}
                              aria-expanded={expandedSubject === subject.id}
                              aria-controls={`attendance-details-${subject.id}`}
                              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--accent)] transition hover:border-[var(--accent)]"
                            >
                              {expandedSubject === subject.id ? 'Hide student list' : 'View student list'}
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-3 mb-3">
                            <div className="status-pill status-present">Present: {present}</div>
                            <div className="status-pill status-absent">Absent: {absent}</div>
                            <div className="status-pill status-late">Late: {late}</div>
                          </div>

                          {expandedSubject === subject.id && (
                            <div id={`attendance-details-${subject.id}`} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm">
                              {absent > 0 && (
                                <div className="mb-3">
                                  <span className="mb-1 block font-bold text-[var(--danger)]">Absent:</span>
                                  <ul className="grid grid-cols-1 gap-1 list-inside list-disc text-[var(--foreground)] sm:grid-cols-2">
                                    {subAtt.filter(a => a.status === 'A').map(a => {
                                      const student = students.find(s => s.id === a.student_id);
                                      return <li key={a.id}>{student?.name}</li>
                                    })}
                                  </ul>
                                </div>
                              )}
                              {late > 0 && (
                                <div className="mb-3">
                                  <span className="mb-1 block font-bold text-[var(--warning)]">Late:</span>
                                  <ul className="list-disc list-inside text-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-1">
                                    {subAtt.filter(a => a.status === 'L').map(a => {
                                      const student = students.find(s => s.id === a.student_id);
                                      return <li key={a.id}>{student?.name}</li>
                                    })}
                                  </ul>
                                </div>
                              )}
                              {present > 0 && (
                                <div>
                                  <span className="mb-1 block font-bold text-[var(--success)]">Present:</span>
                                  <ul className="list-disc list-inside text-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-1">
                                    {subAtt.filter(a => a.status === 'P').map(a => {
                                      const student = students.find(s => s.id === a.student_id);
                                      return <li key={a.id}>{student?.name}</li>
                                    })}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {recDetails.length > 0 && (
                        <div className="mb-4">
                          <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Recitation Tally</h3>
                          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            {recDetails.map((r, i) => (
                              <li key={i} className="list-row">
                                <span>{r.name}</span>
                                <span className="font-bold">{r.count} times</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {subNote && subNote.notes && (
                        <div className="notice mt-4">
                          <strong>Notes:</strong> {subNote.notes}
                        </div>
                      )}
                    </article>
                  )
                })

                if (!hasVisibleSubjects) {
                  return (
                    <div className="empty-state mt-8">
                      <strong>No logs found</strong>
                      <p>There are no records matching your selected filters for this day.</p>
                    </div>
                  )
                }

                return renderedSubjects;
              })()}
            </div>
          )}
          </section>
        </div>
      </div>
    </div>
  )
}

export default function GuestViewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50 text-gray-500">Loading...</div>}>
      <GuestViewContent />
    </Suspense>
  )
}