"use client";
import { useEffect, useState, Suspense } from "react";
import { supabase } from "@/lib/supabase";
import GuestHeader from "@/app/components/GuestHeader";

function FinanceGuestContent() {
  const [payments, setPayments] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [topups, setTopups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // For the "Who's Paid" tracker
  const [activeFeeId, setActiveFeeId] = useState<string>("");

  // State for expanding the accordion in the ledger
  const [expandedFee, setExpandedFee] = useState<string | null>(null);

  useEffect(() => {
    const fetchFinanceData = async () => {
      const [{ data: p }, { data: e }, { data: f }, { data: s }, { data: t }] = await Promise.all([
        supabase.from("payments").select("*").eq("status", "Paid"),
        supabase.from("expenses").select("*").order("created_at", { ascending: false }),
        supabase.from("fees").select("*").order("created_at", { ascending: false }),
        supabase.from("students").select("*").eq("archived", false).order("name"),
        supabase.from("topups").select("*").order("created_at", { ascending: false })
      ]);

      if (p) setPayments(p);
      if (e) setExpenses(e);
      if (f) {
        setFees(f);
        // Automatically set the first fee as active in the tracker
        if (f.length > 0) setActiveFeeId(f[0].id);
      }
      if (s) setStudents(s);
      if (t) setTopups(t);
      setLoading(false);
    };

    fetchFinanceData();
  }, []);

  // Math
  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount_paid), 0);
  const totalTopups = topups.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const currentBalance = totalCollected + totalTopups - totalExpenses;

  // Group Payments by Fee ID for the Ledger
  const groupedCollections = fees.map(fee => {
    const feePayments = payments.filter(p => p.fee_id === fee.id);
    const totalAmount = feePayments.reduce((sum, p) => sum + Number(p.amount_paid), 0);
    
    const studentNames = feePayments.map(p => {
      const student = students.find(s => s.id === p.student_id);
      return student ? student.name : "Unknown Student";
    }).sort();

    return {
      ...fee,
      count: feePayments.length,
      totalAmount,
      studentNames,
      date: new Date(fee.created_at)
    };
  }).filter(f => f.count > 0);

  // Logic for the Active Fee Tracker (Who's Paid / Unpaid)
  const activeFeeData = fees.find(f => f.id === activeFeeId);
  const activeFeePayments = payments.filter(p => p.fee_id === activeFeeId);
  
  const paidStudentsList = students.filter(s => 
    activeFeePayments.some(p => p.student_id === s.id)
  );
  
  const unpaidStudentsList = students.filter(s => 
    !activeFeePayments.some(p => p.student_id === s.id)
  );


  return (
    <div className="min-h-screen">
      <GuestHeader />
      <div className="page-container narrow">
        <div className="mx-auto max-w-4xl space-y-5">
          
          {/* GUEST HEADER */}
          <header className="hero-panel">
            <div className="relative z-10">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-blue-200">Classroom • Public Ledger</p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Class Funds</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-200">Full transparency of all class collections and expenses.</p>
              
              <div className="mt-6 flex flex-wrap gap-4 relative z-10">
                <div className="rounded-2xl bg-white/10 border border-white/20 p-5 backdrop-blur-md min-w-[200px]">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-200 mb-1">Current Balance</p>
                  <p className="text-3xl font-extrabold text-white">₱{currentBalance.toFixed(2)}</p>
                </div>
                
                <div className="flex flex-col justify-center gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-400/20">↓</span>
                    Total Collected: ₱{totalCollected.toFixed(2)}
                  </div>
                  {totalTopups > 0 && (
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-400/20">+</span>
                      Manual Income: ₱{totalTopups.toFixed(2)}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-rose-400/20">↑</span>
                    Total Spent: ₱{totalExpenses.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          </header>

          {loading ? (
            <div className="panel panel-pad min-h-[50vh] flex items-center justify-center">
              <div className="empty-state">Loading ledger...</div>
            </div>
          ) : (
            <>
              {/* NEW SECTION: PAYMENT TRACKER */}
              <section className="panel panel-pad border-t-4 border-t-[var(--accent)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                  <div>
                    <h2 className="panel-title">Who has paid?</h2>
                    <p className="panel-subtitle">Check the status of a specific collection.</p>
                  </div>
                  <select 
                    value={activeFeeId} 
                    onChange={(e) => setActiveFeeId(e.target.value)}
                    className="field max-w-xs font-bold"
                  >
                    {fees.length === 0 && <option value="">No sessions yet</option>}
                    {fees.map(f => (
                      <option key={f.id} value={f.id}>{f.title} (₱{f.amount})</option>
                    ))}
                  </select>
                </div>

                {activeFeeData && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* UNPAID LIST */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] overflow-hidden">
                      <div className="bg-[var(--danger-soft)] px-4 py-3 border-b border-[var(--border)] flex justify-between items-center">
                        <h3 className="font-bold text-[var(--danger)]">Unpaid</h3>
                        <span className="text-xs font-bold bg-white/50 px-2 py-0.5 rounded-full">{unpaidStudentsList.length}</span>
                      </div>
                      <ul className="p-4 max-h-60 overflow-y-auto space-y-1 text-sm">
                        {unpaidStudentsList.length === 0 ? (
                          <li className="text-[var(--success)] font-bold text-center py-4">Everyone has paid! 🎉</li>
                        ) : (
                          unpaidStudentsList.map(s => <li key={s.id} className="text-[var(--foreground)]">{s.name}</li>)
                        )}
                      </ul>
                    </div>

                    {/* PAID LIST */}
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] overflow-hidden">
                      <div className="bg-[var(--success-soft)] px-4 py-3 border-b border-[var(--border)] flex justify-between items-center">
                        <h3 className="font-bold text-[var(--success)]">Paid</h3>
                        <span className="text-xs font-bold bg-white/50 px-2 py-0.5 rounded-full">{paidStudentsList.length}</span>
                      </div>
                      <ul className="p-4 max-h-60 overflow-y-auto space-y-1 text-sm">
                        {paidStudentsList.length === 0 ? (
                          <li className="text-[var(--muted)] italic text-center py-4">No one has paid yet.</li>
                        ) : (
                          paidStudentsList.map(s => <li key={s.id} className="text-[var(--foreground)]">{s.name}</li>)
                        )}
                      </ul>
                    </div>
                  </div>
                )}
              </section>

              {/* LEDGER SECTION */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                
                {/* LEFT COLUMN: MONEY IN */}
                <section className="panel panel-pad">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--success-soft)] text-[var(--success)] font-bold">↓</div>
                    <h2 className="panel-title">Collections (In)</h2>
                  </div>
                  
                  {groupedCollections.length === 0 ? (
                    <div className="empty-state py-8">No collections logged yet.</div>
                  ) : (
                    <ul className="space-y-3">
                      {groupedCollections.map(fee => {
                        const isExpanded = expandedFee === fee.id;
                        return (
                          <li key={fee.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] overflow-hidden transition-all">
                            <button 
                              onClick={() => setExpandedFee(isExpanded ? null : fee.id)}
                              className="w-full flex items-center justify-between p-4 text-left hover:bg-[var(--surface)] transition-colors"
                            >
                              <div>
                                <p className="font-bold text-[var(--foreground)]">{fee.title}</p>
                                <p className="text-xs text-[var(--muted)] mt-0.5">
                                  {fee.count} {fee.count === 1 ? 'student' : 'students'} paid • {fee.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="font-extrabold text-[var(--success)] block">+₱{fee.totalAmount.toFixed(2)}</span>
                                <span className="text-[10px] text-[var(--muted)] font-bold uppercase tracking-wider">
                                  {isExpanded ? 'Hide List' : 'View List'}
                                </span>
                              </div>
                            </button>
                            
                            {isExpanded && (
                              <div className="bg-[var(--surface)] border-t border-[var(--border)] p-4 text-sm">
                                <p className="font-bold text-xs text-[var(--muted)] uppercase tracking-wider mb-2">Paid Students:</p>
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 list-disc list-inside">
                                  {fee.studentNames.map((name: string, i: number) => (
                                    <li key={i} className="text-[var(--foreground)]">{name}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {/* RIGHT COLUMN: MONEY OUT */}
                <section className="panel panel-pad">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)] font-bold">↑</div>
                    <h2 className="panel-title">Expenses (Out)</h2>
                  </div>

                  {expenses.length === 0 ? (
                    <div className="empty-state py-8">No expenses logged yet.</div>
                  ) : (
                    <ul className="space-y-3">
                      {expenses.map(ex => (
                        <li key={ex.id} className="flex justify-between items-center p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                          <div>
                            <p className="font-bold text-[var(--foreground)]">{ex.description}</p>
                            <p className="text-xs text-[var(--muted)] mt-0.5">
                              {new Date(ex.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} 
                              {ex.reference_no && ` • Ref: ${ex.reference_no}`}
                            </p>
                          </div>
                          <span className="font-extrabold text-[var(--danger)]">-₱{Number(ex.amount).toFixed(2)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

              </div>

              {/* MANUAL INCOME SECTION */}
              {topups.length > 0 && (
                <section className="panel panel-pad">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--success-soft)] text-[var(--success)] font-bold">+</div>
                    <h2 className="panel-title">Manual Income</h2>
                  </div>
                  <ul className="space-y-3">
                    {topups.map(tp => (
                      <li key={tp.id} className="flex justify-between items-center p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
                        <div>
                          <p className="font-bold text-[var(--foreground)]">{tp.description}</p>
                          <p className="text-xs text-[var(--muted)] mt-0.5">
                            {new Date(tp.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            {tp.reference_no && ` • Ref: ${tp.reference_no}`}
                          </p>
                        </div>
                        <span className="font-extrabold text-[var(--success)]">+₱{Number(tp.amount).toFixed(2)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
          
          <div className="text-center pb-8">
            <p className="text-xs text-[var(--muted)]">Generated by Classroom.space</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FinanceGuestPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50 text-gray-500">Loading...</div>}>
      <FinanceGuestContent />
    </Suspense>
  );
}