import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Sparkles,
  Plus,
  LogOut,
  Send,
  CalendarClock,
  CheckCircle2,
  Trash2,
  Receipt,
  PiggyBank,
  BarChart3,
  Pencil,
  Check,
  Home,
  ListOrdered,
  X,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

interface Snapshot {
  giorni_rimanenti_nel_mese: number;
  entrate_mese: number;
  spese_effettuate: number;
  bollette_ancora_da_pagare: number;
  risparmi_totali_accantonati: number;
  disponibilita_reale_sicura: number;
  budget_giornaliero_consigliato: number;
}

interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  color: string | null;
  monthly_budget: number | null;
}

interface Transaction {
  id: string;
  category_id: string | null;
  amount: number;
  type: 'income' | 'expense';
  description: string;
  transaction_date: string;
  categories?: { name: string };
}

interface RecurringBill {
  id: string;
  name: string | null;
  title: string | null;
  estimated_amount: number;
  due_day: number | null;
  frequency: string | null;
  is_paid_current_month: boolean;
  category_id: string | null;
}

interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
}

type MobileTab = 'home' | 'movimenti' | 'pianifica' | 'coach';

const FALLBACK_COLORS = [
  '#059669',
  '#f59e0b',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
];

function FormattedAIMessage({ text }: { text: string }) {
  const lines = text.split('\n');

  const renderInline = (line: string) => {
    // Rimuove asterischi singoli (*parola*) lasciando il testo pulito e gestisce **grassetto**
    const withoutSingleItalic = line.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1');
    const cleaned = withoutSingleItalic.replace(/\*\*(?!.*?\*\*)/g, '');
    const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);

    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={i} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part.replace(/\*/g, '')}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        if (trimmed.startsWith('* ') || trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          const content = trimmed.replace(/^(\*|-|•)\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="text-emerald-600 font-bold mt-0.5">•</span>
              <span>{renderInline(content)}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

// Grafico ad anello SVG leggero e nitido su mobile e desktop
function ExpenseDonutChart({
  items,
  totalSpent,
}: {
  items: { id: string; name: string; color: string; spent: number }[];
  totalSpent: number;
}) {
  const active = items.filter((i) => i.spent > 0);
  if (active.length === 0 || totalSpent <= 0) return null;

  const size = 148;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="flex items-center gap-5 py-2">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />
          {active.map((item) => {
            const pct = item.spent / totalSpent;
            const dashArray = `${pct * circumference} ${circumference}`;
            const dashOffset = -cumulativePercent * circumference;
            cumulativePercent += pct;
            return (
              <circle
                key={item.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">
            Totale Spese
          </span>
          <span className="text-sm font-bold text-slate-900">€ {totalSpent.toFixed(0)}</span>
        </div>
      </div>

      <div className="flex-1 space-y-2 min-w-0">
        {active.slice(0, 4).map((item) => {
          const share = Math.round((item.spent / totalSpent) * 100);
          return (
            <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-slate-700 font-medium">{item.name}</span>
              </div>
              <span className="text-slate-500 font-semibold shrink-0">{share}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authMsg, setAuthMsg] = useState('');

  // Navigazione mobile & modale rapido
  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [quickModalOpen, setQuickModalOpen] = useState(false);

  // Dati app
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bills, setBills] = useState<RecurringBill[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');

  // Form nuova transazione
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txCategoryId, setTxCategoryId] = useState('');
  const [savingTx, setSavingTx] = useState(false);
  const [txError, setTxError] = useState('');

  // Form nuova bolletta / scadenza
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState<string>(() =>
    String(Math.min(new Date().getDate() + 5, 28))
  );
  const [savingBill, setSavingBill] = useState(false);
  const [billError, setBillError] = useState('');

  // Modifica budget categoria
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingBudgetValue, setEditingBudgetValue] = useState('');

  // Form nuovo obiettivo di risparmio
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalInitial, setGoalInitial] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState('');

  // Chat Assistente AI
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    {
      role: 'ai',
      text: 'Ciao! Sono l’assistente di Casa & Soldi. Chiedimi pure quanto puoi spendere oggi, dove risparmiare o se puoi affrontare una spesa imprevista.',
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) {
      loadFamilyData();
    } else {
      setFamilyId(null);
      setSnapshot(null);
      setCategories([]);
      setTransactions([]);
      setBills([]);
      setGoals([]);
    }
  }, [session]);

  useEffect(() => {
    if (categories.length === 0) return;
    const validForType = categories.filter((c) => c.type === txType);
    if (!validForType.some((c) => c.id === txCategoryId)) {
      setTxCategoryId(validForType[0]?.id ?? '');
    }
  }, [txType, categories, txCategoryId]);

  async function loadFamilyData() {
    if (!session?.user) return;

    const { data: memberData, error: memberError } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (memberError || !memberData?.family_id) return;
    const fId = memberData.family_id;
    setFamilyId(fId);

    const { data: snapData } = await supabase.rpc('get_family_financial_snapshot', {
      p_family_id: fId,
    });
    if (snapData) setSnapshot(snapData);

    const { data: catData } = await supabase
      .from('categories')
      .select('id, name, type, color, monthly_budget')
      .eq('family_id', fId);
    if (catData) setCategories(catData);

    const { data: txData } = await supabase
      .from('transactions')
      .select('id, category_id, amount, type, description, transaction_date, categories(name)')
      .eq('family_id', fId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);
    if (txData) setTransactions(txData as any);

    const { data: billsData, error: billsError } = await supabase
      .from('recurring_bills')
      .select('id, name, title, estimated_amount, due_day, frequency, is_paid_current_month, category_id')
      .eq('family_id', fId)
      .eq('is_paid_current_month', false)
      .order('due_day', { ascending: true });

    if (billsError) {
      setBillError(`Errore lettura bollette: ${billsError.message}`);
    } else if (billsData) {
      setBillError('');
      setBills(billsData);
    }

    const { data: goalsData, error: goalsError } = await supabase
      .from('savings_goals')
      .select('id, name, target_amount, current_amount, target_date')
      .eq('family_id', fId)
      .order('created_at', { ascending: false });

    if (goalsError) {
      setGoalError(`Errore lettura obiettivi: ${goalsError.message}`);
    } else if (goalsData) {
      setGoalError('');
      setGoals(goalsData);
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMsg('');

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) setAuthMsg(error.message);
      else setAuthMsg('Account creato! Controlla la tua email o accedi subito.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthMsg(error.message);
    }
    setAuthLoading(false);
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    setTxError('');
    if (!familyId || !txAmount || !session?.user) return;
    setSavingTx(true);

    const parsedAmount = parseFloat(txAmount.replace(',', '.'));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setTxError('Inserisci un importo maggiore di zero.');
      setSavingTx(false);
      return;
    }

    const { error } = await supabase.from('transactions').insert({
      family_id: familyId,
      user_id: session.user.id,
      category_id: txCategoryId || null,
      amount: parsedAmount,
      type: txType,
      description: txDesc.trim() || (txType === 'income' ? 'Entrata' : 'Spesa'),
    });

    setSavingTx(false);
    if (error) {
      setTxError(`Errore salvataggio: ${error.message}`);
      return;
    }

    setTxAmount('');
    setTxDesc('');
    setQuickModalOpen(false);
    await loadFamilyData();
  }

  async function handleDeleteTransaction(id: string) {
    setTxError('');
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) {
      setTxError(`Errore eliminazione: ${error.message}`);
      return;
    }
    await loadFamilyData();
  }

  async function handleAddBill(e: React.FormEvent) {
    e.preventDefault();
    setBillError('');
    if (!familyId || !billTitle.trim() || !billAmount) return;
    setSavingBill(true);

    const parsedAmount = parseFloat(billAmount.replace(',', '.'));
    const parsedDay = Math.min(Math.max(parseInt(billDueDay, 10) || 1, 1), 31);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setBillError('Inserisci un importo maggiore di zero.');
      setSavingBill(false);
      return;
    }

    const billCat =
      categories.find((c) => c.name.toLowerCase().includes('bollette')) ||
      categories.find((c) => c.type === 'expense');

    const cleanTitle = billTitle.trim();

    const { error } = await supabase.from('recurring_bills').insert({
      family_id: familyId,
      category_id: billCat?.id || null,
      name: cleanTitle,
      title: cleanTitle,
      estimated_amount: parsedAmount,
      due_day: parsedDay,
      frequency: 'monthly',
      is_paid_current_month: false,
    });

    setSavingBill(false);
    if (error) {
      setBillError(`Errore salvataggio bolletta: ${error.message}`);
      return;
    }

    setBillTitle('');
    setBillAmount('');
    await loadFamilyData();
  }

  async function handlePayBill(bill: RecurringBill) {
    if (!familyId || !session?.user) return;
    setBillError('');

    const label = bill.title || bill.name || 'Bolletta';
    const amount = Number(bill.estimated_amount || 0);

    const { error: updateErr } = await supabase
      .from('recurring_bills')
      .update({ is_paid_current_month: true })
      .eq('id', bill.id);

    if (updateErr) {
      setBillError(`Errore aggiornamento bolletta: ${updateErr.message}`);
      return;
    }

    const { error: insertErr } = await supabase.from('transactions').insert({
      family_id: familyId,
      user_id: session.user.id,
      category_id: bill.category_id,
      amount,
      type: 'expense',
      description: label,
    });

    if (insertErr) {
      setBillError(`Bolletta segnata pagata, ma errore movimento: ${insertErr.message}`);
    }

    await loadFamilyData();
  }

  async function handleDeleteBill(id: string) {
    setBillError('');
    const { error } = await supabase.from('recurring_bills').delete().eq('id', id);
    if (error) {
      setBillError(`Errore eliminazione scadenza: ${error.message}`);
      return;
    }
    await loadFamilyData();
  }

  async function handleSaveCategoryBudget(categoryId: string) {
    const parsed = parseFloat(editingBudgetValue.replace(',', '.'));
    const nextBudget = isNaN(parsed) || parsed <= 0 ? null : parsed;

    await supabase
      .from('categories')
      .update({ monthly_budget: nextBudget })
      .eq('id', categoryId);

    setEditingCatId(null);
    setEditingBudgetValue('');
    await loadFamilyData();
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    setGoalError('');
    if (!familyId || !goalName.trim() || !goalTarget) return;
    setSavingGoal(true);

    const target = parseFloat(goalTarget.replace(',', '.'));
    const initial = goalInitial ? parseFloat(goalInitial.replace(',', '.')) : 0;

    if (isNaN(target) || target <= 0) {
      setGoalError('Inserisci un obiettivo in euro maggiore di zero.');
      setSavingGoal(false);
      return;
    }

    const { error } = await supabase.from('savings_goals').insert({
      family_id: familyId,
      name: goalName.trim(),
      target_amount: target,
      current_amount: isNaN(initial) || initial < 0 ? 0 : initial,
    });

    setSavingGoal(false);
    if (error) {
      setGoalError(`Errore salvataggio obiettivo: ${error.message}`);
      return;
    }

    setGoalName('');
    setGoalTarget('');
    setGoalInitial('');
    await loadFamilyData();
  }

  async function handleContributeGoal(goal: SavingsGoal, addAmount: number) {
    setGoalError('');
    const nextAmount = Math.max(0, Number(goal.current_amount || 0) + addAmount);
    const { error } = await supabase
      .from('savings_goals')
      .update({ current_amount: nextAmount })
      .eq('id', goal.id);

    if (error) {
      setGoalError(`Errore aggiornamento salvadanaio: ${error.message}`);
      return;
    }
    await loadFamilyData();
  }

  async function handleDeleteGoal(id: string) {
    setGoalError('');
    const { error } = await supabase.from('savings_goals').delete().eq('id', id);
    if (error) {
      setGoalError(`Errore eliminazione obiettivo: ${error.message}`);
      return;
    }
    await loadFamilyData();
  }

  async function handleAskAI(customPrompt?: string) {
    const question = customPrompt ?? chatInput;
    if (!question.trim() || !familyId || aiLoading) return;

    const currentHistory = [...messages];
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    if (!customPrompt) setChatInput('');
    setAiLoading(true);

    const { data, error } = await supabase.functions.invoke('casa-soldi-assistant', {
      body: { message: question, familyId, history: currentHistory },
    });

    if (error) {
      let detail = error.message;
      try {
        if (error.context && typeof error.context.json === 'function') {
          const body = await error.context.json();
          if (body?.error) detail = body.error;
        }
      } catch {
        // mantiene il messaggio standard
      }
      setMessages((prev) => [...prev, { role: 'ai', text: `Errore: ${detail}` }]);
    } else if (data?.error) {
      setMessages((prev) => [...prev, { role: 'ai', text: `Errore: ${data.error}` }]);
    } else {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: data?.reply || 'Nessuna risposta ricevuta.' },
      ]);
    }

    setAiLoading(false);
  }

  // SCHERMATA DI LOGIN / REGISTRAZIONE MOBILE-FIRST
  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-800 via-emerald-700 to-slate-900 flex flex-col justify-between p-5 text-white">
        <div className="max-w-md w-full mx-auto pt-8">
          <div className="inline-flex items-center gap-2.5 bg-white/15 backdrop-blur-xs px-3.5 py-2 rounded-2xl mb-6">
            <Wallet className="w-6 h-6 text-emerald-200" />
            <span className="font-bold text-lg tracking-tight">Casa & Soldi</span>
          </div>
          <h1 className="text-3xl font-bold leading-tight mb-2">
            Il bilancio della famiglia, sempre sotto controllo.
          </h1>
          <p className="text-emerald-100 text-sm">
            Scopri subito quanto puoi spendere oggi senza pensieri, accantona le bollette e fatti
            guidare dal tuo Coach AI.
          </p>
        </div>

        <div className="max-w-md w-full mx-auto bg-white text-slate-800 rounded-3xl shadow-xl p-6 sm:p-8 my-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">
            {isSignUp ? 'Crea il tuo spazio famiglia' : 'Bentornato'}
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            {isSignUp
              ? 'Registrati gratis in 30 secondi'
              : 'Accedi per gestire spese, bollette e obiettivi'}
          </p>

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="nome@esempio.it"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Minimo 6 caratteri"
              />
            </div>

            {authMsg && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl">
                {authMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-semibold py-3 rounded-xl transition cursor-pointer shadow-sm"
            >
              {authLoading ? 'Attendere...' : isSignUp ? 'Inizia Ora Gratis' : 'Accedi'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="w-full text-center text-xs font-medium text-slate-600 hover:text-emerald-700 mt-5 cursor-pointer"
          >
            {isSignUp ? 'Hai già un account? Accedi' : 'Non hai ancora un account? Registrati gratis'}
          </button>
        </div>

        <p className="text-center text-[11px] text-emerald-200/80 pb-2">
          Casa & Soldi • Gestione Bilancio Familiare Sicura
        </p>
      </div>
    );
  }

  const filteredCategories = categories.filter((c) => c.type === txType);
  const totalUpcomingBills = bills.reduce((acc, b) => acc + Number(b.estimated_amount || 0), 0);
  const totalGoalsSaved = goals.reduce((acc, g) => acc + Number(g.current_amount || 0), 0);
  const totalSpentMonth = Number(snapshot?.spese_effettuate ?? 0);

  const expenseByCategory = categories
    .filter((c) => c.type === 'expense')
    .map((cat, index) => {
      const spent = transactions
        .filter((t) => t.type === 'expense' && t.category_id === cat.id)
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      return {
        id: cat.id,
        name: cat.name,
        color: cat.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length],
        budget: Number(cat.monthly_budget || 0),
        spent,
      };
    })
    .filter((item) => item.spent > 0 || item.budget > 0)
    .sort((a, b) => b.spent - a.spent);

  const maxCategoryValue = Math.max(
    1,
    ...expenseByCategory.map((item) => Math.max(item.spent, item.budget))
  );

  const visibleTransactions = transactions.filter((t) =>
    txFilter === 'all' ? true : t.type === txFilter
  );

  const renderTransactionForm = (compact = false) => (
    <form onSubmit={handleAddTransaction} className="space-y-3">
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setTxType('expense')}
          className={`py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center justify-center gap-1 ${
            txType === 'expense'
              ? 'bg-white text-rose-600 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowDownRight className="w-4 h-4" />
          Uscita / Spesa
        </button>
        <button
          type="button"
          onClick={() => setTxType('income')}
          className={`py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center justify-center gap-1 ${
            txType === 'income'
              ? 'bg-white text-emerald-700 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowUpRight className="w-4 h-4" />
          Entrata
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-500 mb-1">Importo (€)</label>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          required
          autoFocus={compact}
          value={txAmount}
          onChange={(e) => setTxAmount(e.target.value)}
          placeholder="0.00"
          className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Categoria</label>
          <select
            value={txCategoryId}
            onChange={(e) => setTxCategoryId(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Descrizione</label>
          <input
            type="text"
            value={txDesc}
            onChange={(e) => setTxDesc(e.target.value)}
            placeholder="es. Supermercato"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {txError && (
        <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-100">
          {txError}
        </p>
      )}

      <button
        type="submit"
        disabled={savingTx}
        className="w-full bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white py-3 rounded-xl text-sm font-semibold transition cursor-pointer"
      >
        {savingTx ? 'Salvataggio...' : 'Salva Movimento'}
      </button>
    </form>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-24 lg:pb-10">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-emerald-700 font-bold text-lg sm:text-xl">
          <div className="bg-emerald-600 text-white p-1.5 rounded-xl">
            <Wallet className="w-5 h-5" />
          </div>
          <span>Casa & Soldi</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 hidden md:inline">{session.user.email}</span>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 px-3 py-1.5 rounded-xl transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Esci</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
        {/* HERO CARD + 3 KPI (Sempre visibili su Desktop, su Mobile nella tab Home) */}
        <section
          className={`${
            activeTab === 'home' ? 'block' : 'hidden lg:block'
          } space-y-4`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Hero Card Disponibilità Reale Sicura */}
            <div className="lg:col-span-5 bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 text-white p-5 sm:p-6 rounded-2xl shadow-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-emerald-100 text-xs font-medium mb-2">
                  <span className="uppercase tracking-wider">Disponibilità Reale Sicura</span>
                  <ShieldCheck className="w-5 h-5 text-emerald-200" />
                </div>
                <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                  € {(snapshot?.disponibilita_reale_sicura ?? 0).toFixed(2)}
                </p>
              </div>

              <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center justify-between text-xs">
                <div>
                  <span className="text-emerald-200 block">Budget consigliato oggi</span>
                  <strong className="text-base font-bold text-white">
                    € {(snapshot?.budget_giornaliero_consigliato ?? 0).toFixed(2)}/giorno
                  </strong>
                </div>
                <span className="bg-white/15 px-3 py-1.5 rounded-xl font-semibold">
                  {snapshot?.giorni_rimanenti_nel_mese ?? 0} gg rimasti
                </span>
              </div>
            </div>

            {/* 3 Card Secondarie */}
            <div className="lg:col-span-7 grid grid-cols-3 gap-2.5 sm:gap-4">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                  <span>Entrate</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
                </div>
                <div>
                  <p className="text-base sm:text-2xl font-bold text-slate-900 truncate">
                    € {(snapshot?.entrate_mese ?? 0).toFixed(2)}
                  </p>
                  <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Mese corrente</p>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                  <span>Spese</span>
                  <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />
                </div>
                <div>
                  <p className="text-base sm:text-2xl font-bold text-slate-900 truncate">
                    € {(snapshot?.spese_effettuate ?? 0).toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Già uscite</p>
                </div>
              </div>

              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                  <span>Bollette</span>
                  <CalendarClock className="w-4 h-4 text-amber-500 shrink-0" />
                </div>
                <div>
                  <p className="text-base sm:text-2xl font-bold text-amber-600 truncate">
                    € {(snapshot?.bollette_ancora_da_pagare ?? totalUpcomingBills).toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {bills.length} {bills.length === 1 ? 'scadenza' : 'scadenze'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Azioni Rapide su Mobile nella Home */}
          <div className="grid grid-cols-2 gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                setQuickModalOpen(true);
              }}
              className="bg-slate-900 text-white py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4 text-rose-400" />
              Registra Spesa
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('coach')}
              className="bg-emerald-50 text-emerald-800 border border-emerald-200 py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Chiedi al Coach AI
            </button>
          </div>
        </section>

        {/* GRIGLIA CONTENUTI PRINCIPALI */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* COLONNA SINISTRA */}
          <div className="lg:col-span-5 space-y-6">
            {/* Form Registra Movimento (Desktop sempre visibile, Mobile nella tab Movimenti) */}
            <div
              className={`${
                activeTab === 'movimenti' ? 'block' : 'hidden lg:block'
              } bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs`}
            >
              <h2 className="font-bold text-slate-800 mb-4 flex items-center gap-2 text-sm sm:text-base">
                <Plus className="w-5 h-5 text-emerald-600" />
                Registra Movimento
              </h2>
              {renderTransactionForm(false)}
            </div>

            {/* Bollette & Scadenze in Arrivo (Desktop sempre visibile, Mobile nella tab Pianifica) */}
            <div
              className={`${
                activeTab === 'pianifica' ? 'block' : 'hidden lg:block'
              } bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-500" />
                  Bollette & Scadenze in Arrivo
                </h3>
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                  € {totalUpcomingBills.toFixed(2)}
                </span>
              </div>

              <form onSubmit={handleAddBill} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={billTitle}
                  onChange={(e) => setBillTitle(e.target.value)}
                  placeholder="es. Affitto / Luce"
                  className="col-span-5 px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  required
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  placeholder="€"
                  className="col-span-4 px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  required
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  title="Giorno del mese (1-31)"
                  placeholder="Giorno"
                  className="col-span-3 px-2.5 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <button
                  type="submit"
                  disabled={savingBill}
                  className="col-span-12 bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {savingBill ? 'Aggiunta...' : '+ Accantona Bolletta / Scadenza'}
                </button>
              </form>

              {billError && (
                <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl">{billError}</p>
              )}

              {bills.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Nessuna bolletta in arrivo. Aggiungile qui per proteggere il budget giornaliero.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {bills.map((b) => (
                    <li key={b.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{b.title || b.name}</p>
                        <p className="text-slate-400">Scade il giorno {b.due_day ?? '-'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-700">
                          € {Number(b.estimated_amount || 0).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePayBill(b)}
                          className="flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Paga</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBill(b.id)}
                          title="Elimina scadenza"
                          className="text-slate-400 hover:text-rose-600 p-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Ultimi Movimenti (Desktop sempre visibile, Mobile su Home e Movimenti) */}
            <div
              className={`${
                activeTab === 'home' || activeTab === 'movimenti' ? 'block' : 'hidden lg:block'
              } bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm">Ultimi Movimenti</h3>
                <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px]">
                  {[
                    { id: 'all', label: 'Tutti' },
                    { id: 'expense', label: 'Uscite' },
                    { id: 'income', label: 'Entrate' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTxFilter(f.id as any)}
                      className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                        txFilter === f.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {visibleTransactions.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  Nessun movimento trovato per questo filtro.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {(activeTab === 'home' ? visibleTransactions.slice(0, 6) : visibleTransactions).map(
                    (t) => (
                      <li
                        key={t.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 truncate">{t.description}</p>
                          <p className="text-xs text-slate-400">
                            {t.categories?.name || 'Generale'} • {t.transaction_date}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-bold ${
                              t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {t.type === 'income' ? '+' : '-'}€ {Number(t.amount).toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteTransaction(t.id)}
                            title="Elimina movimento"
                            className="text-slate-300 hover:text-rose-600 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    )
                  )}
                </ul>
              )}
            </div>
          </div>

          {/* COLONNA DESTRA */}
          <div className="lg:col-span-7 space-y-6">
            {/* Casa & Soldi Assistant (Desktop sempre visibile, Mobile nella tab Coach) */}
            <div
              className={`${
                activeTab === 'coach' ? 'flex' : 'hidden lg:flex'
              } bg-white rounded-2xl border border-slate-200 shadow-2xs flex-col h-[calc(100vh-11rem)] min-h-[460px] lg:h-[500px]`}
            >
              <div className="p-4 border-b border-slate-200 flex items-center gap-2.5 bg-slate-900 text-white rounded-t-2xl">
                <div className="bg-emerald-500/20 p-2 rounded-xl">
                  <Sparkles className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h2 className="font-bold text-sm">Casa & Soldi Assistant</h2>
                  <p className="text-xs text-slate-300">Coach finanziario in tempo reale</p>
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/60">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                        m.role === 'user'
                          ? 'bg-emerald-600 text-white whitespace-pre-line shadow-2xs'
                          : 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                      }`}
                    >
                      {m.role === 'ai' ? <FormattedAIMessage text={m.text} /> : m.text}
                    </div>
                  </div>
                ))}
                {aiLoading && (
                  <div className="text-xs text-slate-400 italic px-1">
                    Sto analizzando il tuo bilancio...
                  </div>
                )}
              </div>

              <div className="px-3.5 py-2.5 border-t border-slate-100 flex gap-2 overflow-x-auto bg-white">
                {[
                  'Quanto posso spendere ancora?',
                  'Posso permettermi 200 € imprevisti?',
                  'Dove sto spendendo di più?',
                ].map((q) => (
                  <button
                    type="button"
                    key={q}
                    onClick={() => handleAskAI(q)}
                    disabled={aiLoading}
                    className="text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 font-medium px-3 py-1.5 rounded-full whitespace-nowrap transition cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAskAI();
                }}
                className="p-3 border-t border-slate-200 flex gap-2 bg-white rounded-b-2xl"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Scrivi al tuo assistente..."
                  className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl flex items-center justify-center text-sm font-medium cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Grafico + Ripartizione Spese & Budget Categorie (Desktop sempre, Mobile su Home & Pianifica) */}
            <div
              className={`${
                activeTab === 'home' || activeTab === 'pianifica' ? 'block' : 'hidden lg:block'
              } bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-600" />
                  Analisi Spese & Budget Categorie
                </h3>
                <span className="text-[11px] text-slate-400">Tocca la matita per il budget</span>
              </div>

              <ExpenseDonutChart items={expenseByCategory} totalSpent={totalSpentMonth} />

              {expenseByCategory.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Registra una spesa per visualizzare il grafico e impostare i budget mensili.
                </p>
              ) : (
                <div className="space-y-3 pt-1">
                  {expenseByCategory.map((item) => {
                    const overBudget = item.budget > 0 && item.spent > item.budget;
                    const pct = Math.min(100, Math.round((item.spent / maxCategoryValue) * 100));
                    return (
                      <div key={item.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-700">{item.name}</span>
                          <div className="flex items-center gap-2">
                            {editingCatId === item.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  step="1"
                                  value={editingBudgetValue}
                                  onChange={(e) => setEditingBudgetValue(e.target.value)}
                                  placeholder="Budget €"
                                  className="w-20 px-2 py-1 border border-slate-300 rounded-lg text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveCategoryBudget(item.id)}
                                  className="text-emerald-700 bg-emerald-50 p-1 rounded-lg cursor-pointer"
                                  title="Salva budget"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <span
                                  className={`font-bold ${
                                    overBudget ? 'text-rose-600' : 'text-slate-700'
                                  }`}
                                >
                                  € {item.spent.toFixed(2)}
                                  {item.budget > 0 ? ` / € ${item.budget.toFixed(2)}` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(item.id);
                                    setEditingBudgetValue(item.budget > 0 ? String(item.budget) : '');
                                  }}
                                  className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                                  title="Imposta budget mensile"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: overBudget ? '#e11d48' : item.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Obiettivi di Risparmio (Desktop sempre visibile, Mobile nella tab Pianifica) */}
            <div
              className={`${
                activeTab === 'pianifica' ? 'block' : 'hidden lg:block'
              } bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                  <PiggyBank className="w-4 h-4 text-emerald-600" />
                  Obiettivi di Risparmio
                </h3>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Accantonati: € {totalGoalsSaved.toFixed(2)}
                </span>
              </div>

              <form onSubmit={handleAddGoal} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="es. Fondo Emergenze"
                  className="col-span-12 sm:col-span-5 px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  required
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  placeholder="Target €"
                  className="col-span-6 sm:col-span-3 px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={goalInitial}
                  onChange={(e) => setGoalInitial(e.target.value)}
                  placeholder="Già da parte €"
                  className="col-span-6 sm:col-span-4 px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="col-span-12 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {savingGoal ? 'Salvataggio...' : '+ Crea Nuovo Obiettivo'}
                </button>
              </form>

              {goalError && (
                <p className="text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl">{goalError}</p>
              )}

              {goals.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Nessun obiettivo attivo. Crea un salvadanaio per monitorare i tuoi traguardi.
                </p>
              ) : (
                <div className="space-y-3">
                  {goals.map((g) => {
                    const target = Math.max(Number(g.target_amount || 1), 1);
                    const current = Number(g.current_amount || 0);
                    const progress = Math.min(100, Math.round((current / target) * 100));
                    return (
                      <div
                        key={g.id}
                        className="border border-slate-100 bg-slate-50/50 rounded-xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-800 text-sm">{g.name}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteGoal(g.id)}
                            title="Elimina obiettivo"
                            className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span>
                            <strong>€ {current.toFixed(2)}</strong> / € {Number(g.target_amount).toFixed(2)}
                          </span>
                          <span className="font-bold text-emerald-700">{progress}%</span>
                        </div>

                        <div className="w-full h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                            style={{ width: `${progress}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          {[20, 50, 100].map((step) => (
                            <button
                              key={step}
                              type="button"
                              onClick={() => handleContributeGoal(g, step)}
                              className="bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              +{step} €
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* MODALE RAPIDO AGGIUNGI MOVIMENTO (Su Mobile e Desktop) */}
      {quickModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Nuovo Movimento Rapido</h3>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderTransactionForm(true)}
          </div>
        </div>
      )}

      {/* BOTTOM NAVIGATION BAR MOBILE-FIRST (Nascosta su Desktop lg+) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-[11px] font-semibold cursor-pointer ${
            activeTab === 'home' ? 'text-emerald-700' : 'text-slate-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('movimenti')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-[11px] font-semibold cursor-pointer ${
            activeTab === 'movimenti' ? 'text-emerald-700' : 'text-slate-400'
          }`}
        >
          <ListOrdered className="w-5 h-5" />
          <span>Movimenti</span>
        </button>

        {/* Pulsante centrale rapido "+" */}
        <button
          type="button"
          onClick={() => setQuickModalOpen(true)}
          aria-label="Aggiungi movimento"
          className="-mt-6 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white p-3.5 rounded-2xl shadow-lg shadow-emerald-600/30 transition cursor-pointer"
        >
          <Plus className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pianifica')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-[11px] font-semibold cursor-pointer ${
            activeTab === 'pianifica' ? 'text-emerald-700' : 'text-slate-400'
          }`}
        >
          <PiggyBank className="w-5 h-5" />
          <span>Pianifica</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('coach')}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl text-[11px] font-semibold cursor-pointer ${
            activeTab === 'coach' ? 'text-emerald-700' : 'text-slate-400'
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span>Coach AI</span>
        </button>
      </nav>
    </div>
  );
}