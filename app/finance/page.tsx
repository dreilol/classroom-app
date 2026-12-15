"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import AppHeader from "@/app/components/AppHeader";

export default function FinancePage() {
  const [students, setStudents] = useState<any[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [activeFee, setActiveFee] = useState<any>(null);
  
  const [sessionPayments, setSessionPayments] = useState<any[]>([]);
  const [allPayments, setAllPayments] = useState<any[]>([]);
  
  const [expenses, setExpenses] = useState<any[]>([]);
  const [topups, setTopups] = useState<any[]>([]);
  
  const [isSessionMenuOpen, setIsSessionMenuOpen] = useState(false);

  const [newFeeTitle, setNewFeeTitle] = useState("");
  const [newFeeAmount, setNewFeeAmount] = useState("");
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseRef, setExpenseRef] = useState("");
  
  const [topupDesc, setTopupDesc] = useState("");
  const [topupAmount, setTopupAmount] = useState("");
  const [topupRef, setTopupRef] = useState("");

  // Month filter: "all" or "YYYY-MM"
  const [monthFilter, setMonthFilter] = useState<string>("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const fetchData = async () => {
    setLoading(true);
    const [{ data: stds }, { data: fs }, { data: exps }, { data: allPays }, { data: tps }] = await Promise.all([
      supabase.from("students").select("*").eq("archived", false).order("name"),
      supabase.from("fees").select("*").order("created_at", { ascending: false }),
      supabase.from("expenses").select("*").order("created_at", { ascending: false }),
      supabase.from("payments").select("*").eq("status", "Paid"),
      supabase.from("topups").select("*").order("created_at", { ascending: false })
    ]);

    if (stds) setStudents(stds);
    if (fs && fs.length > 0) {
      setFees(fs);
      if (!activeFee) setActiveFee(fs[0]);
    }
    if (exps) setExpenses(exps);
    if (allPays) setAllPayments(allPays);
    if (tps) setTopups(tps);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    if (!activeFee) return;
    supabase.from("payments").select("*").eq("fee_id", activeFee.id).then(({ data }) => {
      if (data) setSessionPayments(data);
    });
  }, [activeFee]);

  // Build list of months that have any finance activity
  const monthOptions = useMemo(() => {
    const months = new Set<string>();
    const addMonth = (iso?: string) => {
      if (!iso) return;
      const d = new Date(iso);
      if (isNaN(d.getTime())) return;
      months.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    };
    allPayments.forEach(p => addMonth(p.date_paid || p.created_at));
    expenses.forEach(e => addMonth(e.created_at));
    topups.forEach(t => addMonth(t.created_at));
    return Array.from(months).sort().reverse(); // newest first
  }, [allPayments, expenses, topups]);

  // Month label helper (e.g. "September 2024")
  const monthLabel = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  const inMonth = (iso?: string) => {
    if (monthFilter === "all") return true;
    if (!iso) return false;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return false;
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return ym === monthFilter;
  };

  const filteredPayments = allPayments.filter(p => inMonth(p.date_paid || p.created_at));
  const filteredExpenses = expenses.filter(e => inMonth(e.created_at));
  const filteredTopups = topups.filter(t => inMonth(t.created_at));

  const totalCollected = filteredPayments.reduce((sum, p) => sum + Number(p.amount_paid), 0);
  const totalTopups = filteredTopups.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const currentBalance = totalCollected + totalTopups - totalExpenses;

  const handleCreateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeeTitle || !newFeeAmount) return;
    setSaving(true);
    const { data, error } = await supabase.from("fees").insert([{ title: newFeeTitle, amount: Number(newFeeAmount) }]).select();
    if (error) setMessage("Error creating fee: " + error.message);
    else {
      setNewFeeTitle(""); setNewFeeAmount("");
      await fetchData();
      if (data && data.length > 0) setActiveFee(data[0]);
      setMessage("New collection session created!");
    }
    setSaving(false);
  };

  const handleDeleteFee = async (e: React.MouseEvent, feeId: string, feeTitle: string) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete "${feeTitle}"?\n\nWARNING: This will permanently delete all payments recorded for this session.`)) return;

    setSaving(true);
    const { error } = await supabase.from("fees").delete().eq("id", feeId);
    
    if (error) {
      setMessage("Error deleting session: " + error.message);
      setSaving(false);
    } else {
      setMessage("Session deleted successfully.");
      if (activeFee?.id === feeId) {
        const remainingFees = fees.filter(f => f.id !== feeId);
        setActiveFee(remainingFees.length > 0 ? remainingFees[0] : null);
      }
      await fetchData();
      setIsSessionMenuOpen(false);
      setSaving(false);
    }
  };

  const togglePayment = async (studentId: string, currentStatus: string) => {
    if (!activeFee) return;
    const isPaid = currentStatus === "Paid";
    const newStatus = isPaid ? "Unpaid" : "Paid";
    const amount = isPaid ? 0 : Number(activeFee.amount);

    setSessionPayments(prev => {
      const existing = prev.find(p => p.student_id === studentId);
      if (existing) return prev.map(p => p.student_id === studentId ? { ...p, status: newStatus, amount_paid: amount } : p);
      return [...prev, { student_id: studentId, fee_id: activeFee.id, status: newStatus, amount_paid: amount, payment_method: 'Cash' }];
    });

    setAllPayments(prev => {
      if (isPaid) return prev.filter(p => !(p.student_id === studentId && p.fee_id === activeFee.id));
      return [...prev, { student_id: studentId, fee_id: activeFee.id, status: newStatus, amount_paid: amount, date_paid: new Date().toISOString() }];
    });

    await supabase.from("payments").upsert({
      fee_id: activeFee.id,
      student_id: studentId,
      status: newStatus,
      amount_paid: amount,
      payment_method: 'Cash', 
      date_paid: isPaid ? null : new Date().toISOString()
    }, { onConflict: "fee_id, student_id" });
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseDesc || !expenseAmount) return;
    setSaving(true);
    const { error } = await supabase.from("expenses").insert([{ description: expenseDesc, amount: Number(expenseAmount), reference_no: expenseRef }]);
    if (error) setMessage("Error adding expense: " + error.message);
    else {
      setExpenseDesc(""); setExpenseAmount(""); setExpenseRef("");
      await fetchData();
      setMessage("Expense logged successfully!");
    }
    setSaving(false);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!confirm("Are you sure you want to delete this expense? The balance will be updated.")) return;

    setSaving(true);
    const { error } = await supabase.from("expenses").delete().eq("id", expenseId);
    if (error) {
      setMessage("Error deleting expense: " + error.message);
      setSaving(false);
    } else {
      setMessage("Expense deleted.");
      await fetchData();
      setSaving(false);
    }
  };

  const handleAddTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topupDesc || !topupAmount) return;
    setSaving(true);
    const { error } = await supabase.from("topups").insert([{
      description: topupDesc,
      amount: Number(topupAmount),
      reference_no: topupRef
    }]);
    if (error) setMessage("Error adding funds: " + error.message);
    else {
      setTopupDesc(""); setTopupAmount(""); setTopupRef("");
      await fetchData();
      setMessage("Funds added to counter!");
    }
    setSaving(false);
  };

  const handleDeleteTopup = async (topupId: string) => {
    if (!confirm("Are you sure you want to delete this top-up? The balance will be updated.")) return;

    setSaving(true);
    const { error } = await supabase.from("topups").delete().eq("id", topupId);
    if (error) {
      setMessage("Error deleting top-up: " + error.message);
      setSaving(false);
    } else {
      setMessage("Top-up deleted.");
      await fetchData();
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="page-container">
        
        <header className="page-heading">
          <div>
            <p className="eyebrow">Treasury & Audit</p>
            <h1 className="page-title">Class Funds</h1>
            <p className="page-description">Track collections, expenses, and current balance.</p>
          </div>
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <button 
              onClick={() => {
                navigator.clipboard.writeText(window.location.origin + "/view/finance");
                alert("Transparency link copied to clipboard! You can now paste it in your class GC.");
              }} 
              className="btn btn-secondary"
            >
              Copy Public Link
            </button>

            <div className="flex flex-col items-start sm:items-end justify-center px-2 py-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted)] mb-1">
                {monthFilter === "all" ? "Current Balance" : `Balance — ${monthLabel(monthFilter)}`}
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-[var(--muted)]">₱</span>
                <span 
                  className="text-4xl font-extrabold tracking-tight" 
                  style={{ color: currentBalance < 0 ? 'var(--danger)' : 'var(--foreground)' }}
                >
                  {currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* MONTH FILTER */}
        <div className="flex flex-wrap gap-3 items-center mb-5">
          <label className="field-label !mb-0">Filter by month</label>
          <select
            value={monthFilter}
            onChange={e => setMonthFilter(e.target.value)}
            className="field max-w-xs"
          >
            <option value="all">All time</option>
            {monthOptions.map(ym => (
              <option key={ym} value={ym}>{monthLabel(ym)}</option>
            ))}
          </select>
          <span className="text-xs" style={{ color: "var(--muted)" }}>
            {monthFilter === "all"
              ? "Showing all records"
              : `Showing ${monthLabel(monthFilter)} only`}
          </span>
        </div>

        {message && <p role="status" className="notice mb-4">{message}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          
          <div className="lg:col-span-2 space-y-5">
            <section className="panel panel-pad">
              
              <div className="mb-5">
                <h2 className="panel-title mb-1">Collection Tracker</h2>
                <p className="panel-subtitle mb-4">Select a session and tap students to mark as paid.</p>
                
                {fees.length > 0 ? (
                  <div className="relative">
                    <button 
                      onClick={() => setIsSessionMenuOpen(!isSessionMenuOpen)}
                      className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-bold transition-colors"
                    >
                      <span>{activeFee?.title} <span className="opacity-80 ml-1">(₱{activeFee?.amount})</span></span>
                      <span className="text-xs">{isSessionMenuOpen ? '▲ Close' : '▼ Change'}</span>
                    </button>

                    {isSessionMenuOpen && (
                      <div className="absolute top-full left-0 right-0 mt-2 p-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl z-20 max-h-64 overflow-y-auto">
                        <div className="flex flex-col gap-1">
                          {fees.map(f => (
                            <div
                              key={f.id}
                              className={`flex items-center justify-between px-4 py-3 rounded-lg border text-sm font-bold transition-all ${
                                activeFee?.id === f.id 
                                  ? 'bg-[var(--accent)] border-[var(--accent)] text-white' 
                                  : 'bg-[var(--surface-muted)] border-transparent text-[var(--foreground)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]'
                              }`}
                            >
                              <button
                                onClick={() => {
                                  setActiveFee(f);
                                  setIsSessionMenuOpen(false);
                                }}
                                className="flex-1 text-left flex justify-between items-center"
                              >
                                <span className="truncate pr-4">{f.title}</span>
                                <span className={`text-xs shrink-0 ${activeFee?.id === f.id ? 'text-white opacity-80' : 'text-[var(--muted)]'}`}>
                                  ₱{f.amount}
                                </span>
                              </button>
                              
                              <button
                                onClick={(e) => handleDeleteFee(e, f.id, f.title)}
                                className={`ml-3 p-1.5 rounded-md transition-colors shrink-0 ${
                                  activeFee?.id === f.id 
                                    ? 'hover:bg-white/20 text-white' 
                                    : 'hover:bg-[var(--danger-soft)] text-[var(--muted)] hover:text-[var(--danger)]'
                                }`}
                                title="Delete Session"
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="notice">No sessions created yet. Create one on the right.</div>
                )}
              </div>

              {activeFee ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {students.map(s => {
                    const payment = sessionPayments.find(p => p.student_id === s.id);
                    const isPaid = payment?.status === "Paid";
                    return (
                      <button
                        key={s.id}
                        onClick={() => togglePayment(s.id, isPaid ? "Paid" : "Unpaid")}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          isPaid 
                            ? "bg-[var(--success-soft)] border-[var(--success)] text-[var(--success)]" 
                            : "bg-[var(--surface-muted)] border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)]"
                        }`}
                      >
                        <p className="font-bold text-sm leading-tight break-words">{s.name}</p>
                        <p className="text-xs font-semibold mt-1.5 opacity-80">{isPaid ? "✓ Paid" : "Unpaid"}</p>
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </section>

            <section className="panel panel-pad">
              <h2 className="panel-title mb-4">
                Recent Withdrawals / Expenses
                {monthFilter !== "all" && <span className="text-xs font-normal ml-2" style={{ color: "var(--muted)" }}>({monthLabel(monthFilter)})</span>}
              </h2>
              {filteredExpenses.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{monthFilter !== "all" ? "No expenses this month." : "No expenses logged yet."}</p>
              ) : (
                <ul className="space-y-2">
                  {filteredExpenses.map(ex => (
                    <li key={ex.id} className="flex justify-between items-center p-3 rounded-lg bg-[var(--surface-muted)] text-sm">
                      <div>
                        <p className="font-bold">{ex.description}</p>
                        <p className="text-xs text-[var(--muted)]">{new Date(ex.created_at).toLocaleDateString()} {ex.reference_no && `• Ref: ${ex.reference_no}`}</p>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-[var(--danger)]">-₱{Number(ex.amount).toFixed(2)}</span>
                        
                        <button 
                          onClick={() => handleDeleteExpense(ex.id)}
                          className="text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors p-1.5 rounded-md"
                          title="Delete expense"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="panel panel-pad">
              <h2 className="panel-title mb-4">
                Manual Top-ups (Added to Counter)
                {monthFilter !== "all" && <span className="text-xs font-normal ml-2" style={{ color: "var(--muted)" }}>({monthLabel(monthFilter)})</span>}
              </h2>
              {filteredTopups.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">{monthFilter !== "all" ? "No top-ups this month." : "No manual top-ups recorded."}</p>
              ) : (
                <ul className="space-y-2">
                  {filteredTopups.map(tp => (
                    <li key={tp.id} className="flex justify-between items-center p-3 rounded-lg bg-[var(--surface-muted)] text-sm">
                      <div>
                        <p className="font-bold">{tp.description}</p>
                        <p className="text-xs text-[var(--muted)]">{new Date(tp.created_at).toLocaleDateString()} {tp.reference_no && `• Ref: ${tp.reference_no}`}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-[var(--success)]">+₱{Number(tp.amount).toFixed(2)}</span>
                        <button 
                          onClick={() => handleDeleteTopup(tp.id)}
                          className="text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-colors p-1.5 rounded-md"
                          title="Delete top-up"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-5">
            <section className="panel panel-pad">
              <h2 className="panel-title mb-2">New Collection Session</h2>
              <form onSubmit={handleCreateFee} className="space-y-3">
                <div>
                  <label className="field-label">Title (e.g. Week 1 Dues)</label>
                  <input required value={newFeeTitle} onChange={e => setNewFeeTitle(e.target.value)} className="field" placeholder="Week 1 Dues" />
                </div>
                <div>
                  <label className="field-label">Amount per student (₱)</label>
                  <input required type="number" value={newFeeAmount} onChange={e => setNewFeeAmount(e.target.value)} className="field" placeholder="15" />
                </div>
                <button disabled={saving} className="btn btn-primary w-full">Create Session</button>
              </form>
            </section>

            <section className="panel panel-pad">
              <h2 className="panel-title mb-2">Log an Expense</h2>
              <form onSubmit={handleAddExpense} className="space-y-3">
                <div>
                  <label className="field-label">Description</label>
                  <input required value={expenseDesc} onChange={e => setExpenseDesc(e.target.value)} className="field" placeholder="Bought cartolina" />
                </div>
                <div>
                  <label className="field-label">Amount (₱)</label>
                  <input required type="number" value={expenseAmount} onChange={e => setExpenseAmount(e.target.value)} className="field" placeholder="150" />
                </div>
                <div>
                  <label className="field-label">Reference No. (Optional)</label>
                  <input value={expenseRef} onChange={e => setExpenseRef(e.target.value)} className="field" placeholder="OR #1234" />
                </div>
                <button disabled={saving} className="btn btn-danger w-full">Log Withdrawal</button>
              </form>
            </section>

            <section className="panel panel-pad">
              <h2 className="panel-title mb-2">Add Funds to Counter</h2>
              <p className="panel-subtitle mb-3">Manually add money not tied to a collection session (e.g. donations, prior balance).</p>
              <form onSubmit={handleAddTopup} className="space-y-3">
                <div>
                  <label className="field-label">Description</label>
                  <input required value={topupDesc} onChange={e => setTopupDesc(e.target.value)} className="field" placeholder="Donation from PTA" />
                </div>
                <div>
                  <label className="field-label">Amount (₱)</label>
                  <input required type="number" min="0.01" step="0.01" value={topupAmount} onChange={e => setTopupAmount(e.target.value)} className="field" placeholder="500" />
                </div>
                <div>
                  <label className="field-label">Reference No. (Optional)</label>
                  <input value={topupRef} onChange={e => setTopupRef(e.target.value)} className="field" placeholder="OR #5678" />
                </div>
                <button disabled={saving} className="btn btn-primary w-full">Add to Counter</button>
              </form>
            </section>
          </div>

        </div>
      </main>
    </div>
  );
}