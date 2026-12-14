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
  Crown,
  Users,
  Copy,
  KeyRound,
  CreditCard,
  Lock,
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

interface SubscriptionInfo {
  plan: 'free' | 'pro';
  status: string;
  current_period_end: string | null;
  stripe_customer_id: string | null;
}

type MobileTab = 'home' | 'movimenti' | 'pianifica' | 'coach';
type AuthMode = 'login' | 'signup' | 'forgot' | 'reset_password';

const FREE_LIMITS = {
  maxBills: 1,
  maxGoals: 1,
  maxAiMessagesPerMonth: 3,
};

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
  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authMsg, setAuthMsg] = useState('');
  const [authMsgType, setAuthMsgType] = useState<'info' | 'error'>('info');

  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [quickModalOpen, setQuickModalOpen] = useState(false);

  // Modali SaaS, Famiglia e Legali
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const [familyModalOpen, setFamilyModalOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<'success' | 'cancel' | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);

  // Dati app & SaaS
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [familyMsg, setFamilyMsg] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [aiUsedThisMonth, setAiUsedThisMonth] = useState<number>(0);

  const [subscription, setSubscription] = useState<SubscriptionInfo>({
    plan: 'free',
    status: 'active',
    current_period_end: null,
    stripe_customer_id: null,
  });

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

  // Form nuova bolletta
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

  // Form nuovo obiettivo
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

  const isPro =
    subscription.plan === 'pro' &&
    (subscription.status === 'active' || subscription.status === 'trialing');

  function openPricingWithReason(reason: string) {
    setLimitNotice(reason);
    setPricingModalOpen(true);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutResult = params.get('checkout');
    if (checkoutResult === 'success' || checkoutResult === 'cancel') {
      setCheckoutBanner(checkoutResult);
      window.history.replaceState({}, '', window.location.pathname);
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('reset_password');
      }
    });

    return () => authSub.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user && authMode !== 'reset_password') {
      ensureFamilyAndLoadData();
    } else if (!session) {
      setFamilyId(null);
      setAiUsedThisMonth(0);
      setSnapshot(null);
      setCategories([]);
      setTransactions([]);
      setBills([]);
      setGoals([]);
    }
  }, [session, authMode]);

  useEffect(() => {
    if (categories.length === 0) return;
    const validForType = categories.filter((c) => c.type === txType);
    if (!validForType.some((c) => c.id === txCategoryId)) {
      setTxCategoryId(validForType[0]?.id ?? '');
    }
  }, [txType, categories, txCategoryId]);

  async function ensureFamilyAndLoadData() {
    if (!session?.user) return;

    let { data: memberData } = await supabase
      .from('family_members')
      .select('family_id')
      .eq('user_id', session.user.id)
      .maybeSingle();

    let fId = memberData?.family_id ?? null;

    if (!fId) {
      const { data: newFam, error: famErr } = await supabase
        .from('families')
        .insert({ name: 'La Mia Famiglia' })
        .select('id')
        .single();

      if (!famErr && newFam?.id) {
        fId = newFam.id;
        await supabase.from('family_members').insert({
          family_id: fId,
          user_id: session.user.id,
          role: 'owner',
        });

        await supabase.from('categories').insert([
          { family_id: fId, name: 'Stipendio / Entrate', type: 'income', color: '#059669' },
          { family_id: fId, name: 'Affitto o Mutuo', type: 'expense', color: '#e11d48' },
          { family_id: fId, name: 'Spesa Alimentare', type: 'expense', color: '#3b82f6' },
          { family_id: fId, name: 'Bollette e Utenze', type: 'expense', color: '#f59e0b' },
          { family_id: fId, name: 'Trasporti e Auto', type: 'expense', color: '#8b5cf6' },
          { family_id: fId, name: 'Svago e Ristoranti', type: 'expense', color: '#ec4899' },
        ]);
      }
    }

    if (!fId) return;
    setFamilyId(fId);

    const currentMonthKey = new Date().toISOString().slice(0, 7);
    const { data: famRow } = await supabase
      .from('families')
      .select('invite_code, ai_usage_month, ai_usage_count')
      .eq('id', fId)
      .maybeSingle();

    if (famRow?.invite_code) setInviteCode(famRow.invite_code);
    setAiUsedThisMonth(
      famRow?.ai_usage_month === currentMonthKey ? Number(famRow?.ai_usage_count || 0) : 0
    );

    const { data: subRow } = await supabase
      .from('subscriptions')
      .select('plan, status, current_period_end, stripe_customer_id')
      .eq('family_id', fId)
      .maybeSingle();

    if (subRow) {
      setSubscription({
        plan: subRow.plan === 'pro' ? 'pro' : 'free',
        status: subRow.status || 'active',
        current_period_end: subRow.current_period_end,
        stripe_customer_id: subRow.stripe_customer_id,
      });
    } else {
      setSubscription({
        plan: 'free',
        status: 'active',
        current_period_end: null,
        stripe_customer_id: null,
      });
    }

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
    setAuthMsgType('info');

    if (authMode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        setAuthMsgType('error');
        setAuthMsg(error.message);
      } else {
        setAuthMsg('Account creato! Controlla la tua email o accedi subito.');
      }
    } else if (authMode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) {
        setAuthMsgType('error');
        setAuthMsg(error.message);
      } else {
        setAuthMsg(
          'Ti abbiamo inviato un’email con il link per impostare una nuova password. Controlla anche la cartella Spam.'
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthMsgType('error');
        setAuthMsg(error.message);
      }
    }
    setAuthLoading(false);
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMsg('');

    if (newPassword.length < 6) {
      setAuthMsgType('error');
      setAuthMsg('La nuova password deve avere almeno 6 caratteri.');
      setAuthLoading(false);
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setAuthLoading(false);

    if (error) {
      setAuthMsgType('error');
      setAuthMsg(error.message);
    } else {
      setNewPassword('');
      setAuthMode('login');
      await ensureFamilyAndLoadData();
    }
  }

  async function handleStartUpgrade() {
    if (!familyId || !session?.user) return;
    setBillingLoading(true);

    const { data, error } = await supabase.functions.invoke('create-checkout-session', {
      body: {
        familyId,
        email: session.user.email,
        returnUrl: window.location.origin,
      },
    });

    setBillingLoading(false);

    if (error || !data?.url) {
      alert(
        data?.error ||
          error?.message ||
          'Impossibile avviare il pagamento Stripe. Verifica la configurazione delle chiavi.'
      );
      return;
    }

    window.location.href = data.url;
  }

  async function handleOpenBillingPortal() {
    if (!familyId) return;
    setBillingLoading(true);

    const { data, error } = await supabase.functions.invoke('create-portal-session', {
      body: {
        familyId,
        returnUrl: window.location.origin,
      },
    });

    setBillingLoading(false);

    if (error || !data?.url) {
      alert(data?.error || error?.message || 'Impossibile aprire il portale fatturazione.');
      return;
    }

    window.location.href = data.url;
  }

  async function handleJoinFamily(e: React.FormEvent) {
    e.preventDefault();
    setFamilyMsg('');
    if (!joinCodeInput.trim()) return;

    if (!isPro) {
      setFamilyModalOpen(false);
      openPricingWithReason(
        'La condivisione del bilancio in famiglia è inclusa in Casa & Soldi Pro (4,99 €/mese).'
      );
      return;
    }

    const { error } = await supabase.rpc('join_family_by_code', {
      p_invite_code: joinCodeInput.trim(),
    });

    if (error) {
      setFamilyMsg(`Errore: ${error.message}`);
      return;
    }

    setJoinCodeInput('');
    setFamilyMsg('Ti sei unito con successo al bilancio condiviso!');
    await ensureFamilyAndLoadData();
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
    await ensureFamilyAndLoadData();
  }

  async function handleDeleteTransaction(id: string) {
    setTxError('');
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) {
      setTxError(`Errore eliminazione: ${error.message}`);
      return;
    }
    await ensureFamilyAndLoadData();
  }

  async function handleAddBill(e: React.FormEvent) {
    e.preventDefault();
    setBillError('');
    if (!familyId || !billTitle.trim() || !billAmount) return;

    if (!isPro && bills.length >= FREE_LIMITS.maxBills) {
      openPricingWithReason(
        `Il Piano Base include ${FREE_LIMITS.maxBills} bolletta accantonata. Passa a Pro per proteggere tutte le scadenze della casa.`
      );
      return;
    }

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
    await ensureFamilyAndLoadData();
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

    await ensureFamilyAndLoadData();
  }

  async function handleDeleteBill(id: string) {
    setBillError('');
    const { error } = await supabase.from('recurring_bills').delete().eq('id', id);
    if (error) {
      setBillError(`Errore eliminazione scadenza: ${error.message}`);
      return;
    }
    await ensureFamilyAndLoadData();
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
    await ensureFamilyAndLoadData();
  }

  async function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    setGoalError('');
    if (!familyId || !goalName.trim() || !goalTarget) return;

    if (!isPro && goals.length >= FREE_LIMITS.maxGoals) {
      openPricingWithReason(
        `Il Piano Base include ${FREE_LIMITS.maxGoals} obiettivo di risparmio. Passa a Pro per creare salvadanai illimitati.`
      );
      return;
    }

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
    await ensureFamilyAndLoadData();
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
    await ensureFamilyAndLoadData();
  }

  async function handleDeleteGoal(id: string) {
    setGoalError('');
    const { error } = await supabase.from('savings_goals').delete().eq('id', id);
    if (error) {
      setGoalError(`Errore eliminazione obiettivo: ${error.message}`);
      return;
    }
    await ensureFamilyAndLoadData();
  }

  async function handleAskAI(customPrompt?: string) {
    const question = customPrompt ?? chatInput;
    if (!question.trim() || !familyId || aiLoading) return;

    if (!isPro && aiUsedThisMonth >= FREE_LIMITS.maxAiMessagesPerMonth) {
      openPricingWithReason(
        `Hai raggiunto le ${FREE_LIMITS.maxAiMessagesPerMonth} domande incluse nel Piano Base. Passa a Pro per domande illimitate al Coach AI.`
      );
      return;
    }

    const currentHistory = [...messages];
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    if (!customPrompt) setChatInput('');
    setAiLoading(true);

    const { data, error } = await supabase.functions.invoke('casa-soldi-assistant', {
      body: { message: question, familyId, history: currentHistory },
    });

    if (error) {
      let detail = error.message;
      let errCode = '';
      try {
        if (error.context && typeof error.context.json === 'function') {
          const body = await error.context.json();
          if (body?.error) detail = body.error;
          if (body?.code) errCode = body.code;
        }
      } catch {
        // mantiene il messaggio standard
      }

      if (errCode === 'FREE_AI_LIMIT_REACHED') {
        setAiUsedThisMonth(FREE_LIMITS.maxAiMessagesPerMonth);
        openPricingWithReason(detail);
      }

      setMessages((prev) => [...prev, { role: 'ai', text: `Errore: ${detail}` }]);
    } else if (data?.error) {
      if (data?.code === 'FREE_AI_LIMIT_REACHED') {
        setAiUsedThisMonth(FREE_LIMITS.maxAiMessagesPerMonth);
        openPricingWithReason(data.error);
      }
      setMessages((prev) => [...prev, { role: 'ai', text: `Errore: ${data.error}` }]);
    } else {
      if (!isPro) {
        if (typeof data?.remaining === 'number') {
          setAiUsedThisMonth(
            Math.max(0, FREE_LIMITS.maxAiMessagesPerMonth - Number(data.remaining))
          );
        } else {
          setAiUsedThisMonth((prev) => Math.min(FREE_LIMITS.maxAiMessagesPerMonth, prev + 1));
        }
      }
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: data?.reply || 'Nessuna risposta ricevuta.' },
      ]);
    }

    setAiLoading(false);
  }

  // SCHERMATA IMPOSTAZIONE NUOVA PASSWORD
  if (session && authMode === 'reset_password') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-800 via-emerald-700 to-slate-900 flex flex-col justify-center p-5 text-white">
        <div className="max-w-md w-full mx-auto bg-white text-slate-800 rounded-3xl shadow-xl p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-xl text-xs font-semibold mb-4">
            <KeyRound className="w-4 h-4" />
            Recupero Account
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Imposta la nuova password</h2>
          <p className="text-xs text-slate-500 mb-5">
            Scegli una nuova password sicura per accedere al tuo spazio Casa & Soldi.
          </p>

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nuova Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Minimo 6 caratteri"
              />
            </div>

            {authMsg && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-xl">
                {authMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 rounded-xl transition cursor-pointer"
            >
              {authLoading ? 'Salvataggio...' : 'Salva Nuova Password e Entra'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // LANDING PAGE DI CONVERSIONE + ACCESSO / REGISTRAZIONE
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
        {/* Top Bar Landing */}
        <header className="bg-emerald-900 text-white border-b border-emerald-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="bg-emerald-500 text-white p-2 rounded-xl">
                <Wallet className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg tracking-tight">Casa & Soldi</span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <a href="#prezzi" className="hidden sm:inline text-emerald-100 hover:text-white">
                Piani e Prezzi
              </a>
              <button
                type="button"
                onClick={() => {
                  setAuthMsg('');
                  setAuthMode('login');
                  document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="bg-white/10 hover:bg-white/20 text-white font-semibold px-3.5 py-2 rounded-xl cursor-pointer transition"
              >
                Accedi
              </button>
            </div>
          </div>
        </header>

        {/* Hero + Form Registrazione */}
        <section className="bg-gradient-to-b from-emerald-900 via-emerald-800 to-slate-900 text-white py-10 sm:py-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/15 px-3.5 py-1.5 rounded-full text-xs font-medium text-emerald-200">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Il bilancio di casa semplice, senza fogli Excel</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
                Sai subito quanto puoi spendere oggi, senza toccare i soldi delle bollette.
              </h1>

              <p className="text-emerald-100/90 text-sm sm:text-base max-w-xl leading-relaxed">
                Registra entrate e spese in 5 secondi, accantona le scadenze in arrivo e chiedi al
                Coach AI se puoi affrontare una spesa imprevista prima di farla.
              </p>

              {/* Anteprima concreta del valore */}
              <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-4 sm:p-5 max-w-lg">
                <div className="flex items-center justify-between text-xs text-emerald-200 mb-1">
                  <span className="uppercase tracking-wider font-semibold">
                    Esempio Disponibilità Reale Sicura
                  </span>
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-2xl sm:text-3xl font-extrabold">€ 640,00</p>
                  <span className="text-xs bg-emerald-500/30 border border-emerald-400/30 px-2.5 py-1 rounded-lg font-semibold">
                    Budget oggi: € 35,50/giorno
                  </span>
                </div>
                <p className="text-[11px] text-emerald-200/80 mt-2">
                  Calcolato automaticamente sottraendo spese già fatte e bollette in scadenza.
                </p>
              </div>
            </div>

            {/* Box Accesso / Registrazione */}
            <div
              id="auth-box"
              className="lg:col-span-5 bg-white text-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8"
            >
              <h2 className="text-xl font-bold text-slate-900 mb-1">
                {authMode === 'signup'
                  ? 'Inizia gratis in 30 secondi'
                  : authMode === 'forgot'
                  ? 'Recupera la password'
                  : 'Bentornato'}
              </h2>
              <p className="text-xs text-slate-500 mb-5">
                {authMode === 'signup'
                  ? 'Nessuna carta richiesta per il Piano Base'
                  : authMode === 'forgot'
                  ? 'Inserisci la tua email per ricevere il link di ripristino'
                  : 'Accedi al tuo spazio famiglia Casa & Soldi'}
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

                {authMode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-600">Password</label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMsg('');
                            setAuthMode('forgot');
                          }}
                          className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                        >
                          Password dimenticata?
                        </button>
                      )}
                    </div>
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
                )}

                {authMsg && (
                  <p
                    className={`text-xs p-3 rounded-xl border ${
                      authMsgType === 'error'
                        ? 'text-rose-800 bg-rose-50 border-rose-200'
                        : 'text-emerald-900 bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    {authMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-semibold py-3.5 rounded-xl transition cursor-pointer shadow-sm text-sm"
                >
                  {authLoading
                    ? 'Attendere...'
                    : authMode === 'signup'
                    ? 'Crea Account Gratuito'
                    : authMode === 'forgot'
                    ? 'Invia Link di Recupero'
                    : 'Accedi'}
                </button>
              </form>

              <div className="mt-5 text-center">
                {authMode === 'forgot' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMsg('');
                      setAuthMode('login');
                    }}
                    className="text-xs font-medium text-slate-600 hover:text-emerald-700 cursor-pointer"
                  >
                    ← Torna al login
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMsg('');
                      setAuthMode(authMode === 'signup' ? 'login' : 'signup');
                    }}
                    className="text-xs font-medium text-slate-600 hover:text-emerald-700 cursor-pointer"
                  >
                    {authMode === 'signup'
                      ? 'Hai già un account? Accedi'
                      : 'Non hai ancora un account? Registrati gratis'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Sezione Come Funziona */}
        <section className="max-w-6xl mx-auto py-12 px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Tutto quello che serve per non arrivare tirati a fine mese
            </h2>
            <p className="text-sm text-slate-500">
              Pensato per chi vuole risposte immediate su spese, scadenze e risparmi di casa.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Disponibilità Reale Sicura</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Non ti mostra solo il saldo attuale, ma quanto puoi davvero spendere ogni giorno
                dopo aver protetto affitto, mutuo e bollette in scadenza.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Coach Finanziario AI</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Chiedi in linguaggio naturale "Posso permettermi 200 € imprevisti?" e ricevi subito
                l'impatto reale sul budget giornaliero del mese.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Bilancio Condiviso in Famiglia</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Con il piano Pro inviti il tuo partner con un codice e gestite insieme spese,
                scadenze e salvadanai con un solo abbonamento.
              </p>
            </div>
          </div>
        </section>

        {/* Sezione Prezzi Trasparente */}
        <section id="prezzi" className="bg-white border-t border-slate-200 py-12 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Inizia gratis, passa a Pro quando vuoi
              </h2>
              <p className="text-sm text-slate-500">
                Un solo abbonamento Pro copre tutta la famiglia. Disdici quando vuoi in 1 clic.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-slate-200 rounded-3xl p-6 space-y-4 bg-slate-50/60">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Piano Base
                  </span>
                  <p className="text-3xl font-extrabold text-slate-900 mt-1">
                    € 0 <span className="text-xs font-normal text-slate-500">/mese</span>
                  </p>
                </div>
                <ul className="text-xs text-slate-600 space-y-2.5">
                  <li>✓ Movimenti entrate e uscite illimitati</li>
                  <li>✓ Calcolo disponibilità reale e budget giornaliero</li>
                  <li>✓ 1 bolletta/scadenza accantonata</li>
                  <li>✓ 1 obiettivo di risparmio</li>
                  <li>✓ 3 domande/mese al Coach AI</li>
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Inizia Gratis
                </button>
              </div>

              <div className="border-2 border-emerald-600 rounded-3xl p-6 space-y-4 bg-emerald-50/30 relative">
                <span className="absolute -top-3 right-5 bg-emerald-600 text-white text-[10px] font-bold px-3 py-1 rounded-full">
                  PIÙ SCELTO
                </span>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Casa & Soldi Pro
                  </span>
                  <p className="text-3xl font-extrabold text-slate-900 mt-1">
                    € 4,99 <span className="text-xs font-normal text-slate-500">/mese</span>
                  </p>
                </div>
                <ul className="text-xs text-slate-700 space-y-2.5 font-medium">
                  <li>✓ Coach Finanziario AI illimitato</li>
                  <li>✓ Bollette e scadenze illimitate</li>
                  <li>✓ Obiettivi di risparmio illimitati</li>
                  <li>✓ Condivisione famiglia inclusa (2+ persone)</li>
                  <li>✓ Gestione abbonamento e fatture con 1 clic</li>
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    document.getElementById('auth-box')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Registrati e Attiva Pro
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Footer Landing */}
        <footer className="mt-auto bg-slate-900 text-slate-400 py-6 px-4 text-center text-xs space-x-3">
          <span>© {new Date().getFullYear()} Casa & Soldi</span>
          <span>•</span>
          <button
            type="button"
            onClick={() => setLegalModal('privacy')}
            className="underline hover:text-white cursor-pointer"
          >
            Privacy Policy
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => setLegalModal('terms')}
            className="underline hover:text-white cursor-pointer"
          >
            Termini di Servizio
          </button>
        </footer>

        {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
      </div>
    );
  }

  const filteredCategories = categories.filter((c) => c.type === txType);
  const totalUpcomingBills = bills.reduce((acc, b) => acc + Number(b.estimated_amount || 0), 0);
  const totalGoalsSaved = goals.reduce((acc, g) => acc + Number(g.current_amount || 0), 0);

  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const fallbackDaysLeft = Math.max(daysInMonth - now.getDate() + 1, 1);

  const monthTransactions = transactions.filter((t) =>
    (t.transaction_date || '').startsWith(currentYearMonth)
  );
  const calcIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const calcExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const displayIncome =
    Number(snapshot?.entrate_mese ?? 0) > 0 ? Number(snapshot?.entrate_mese) : calcIncome;
  const displayExpense =
    Number(snapshot?.spese_effettuate ?? 0) > 0 ? Number(snapshot?.spese_effettuate) : calcExpense;
  const displayBills =
    Number(snapshot?.bollette_ancora_da_pagare ?? 0) > 0
      ? Number(snapshot?.bollette_ancora_da_pagare)
      : totalUpcomingBills;
  const displayDaysLeft =
    Number(snapshot?.giorni_rimanenti_nel_mese ?? 0) > 0
      ? Number(snapshot?.giorni_rimanenti_nel_mese)
      : fallbackDaysLeft;
  const displaySafeAvailable =
    Number(snapshot?.disponibilita_reale_sicura ?? 0) !== 0
      ? Number(snapshot?.disponibilita_reale_sicura)
      : displayIncome - displayExpense - displayBills;
  const displayDailyBudget =
    Number(snapshot?.budget_giornaliero_consigliato ?? 0) !== 0
      ? Number(snapshot?.budget_giornaliero_consigliato)
      : displaySafeAvailable / displayDaysLeft;

  const totalSpentMonth = displayExpense;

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

  const remainingAiQuestions = Math.max(0, FREE_LIMITS.maxAiMessagesPerMonth - aiUsedThisMonth);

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
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-700 font-bold text-base sm:text-xl shrink-0">
          <div className="bg-emerald-600 text-white p-1.5 rounded-xl">
            <Wallet className="w-5 h-5" />
          </div>
          <span>Casa & Soldi</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {isPro ? (
            <button
              type="button"
              onClick={() => {
                setLimitNotice(null);
                setPricingModalOpen(true);
              }}
              className="flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-amber-600" />
              <span>PRO</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLimitNotice(null);
                setPricingModalOpen(true);
              }}
              className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Passa a Pro</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setFamilyMsg('');
              setFamilyModalOpen(true);
            }}
            title="Gestisci Famiglia"
            className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 px-2.5 py-1.5 rounded-xl transition cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline">Famiglia</span>
            {!isPro && (
              <span className="hidden md:inline-flex items-center bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                PRO
              </span>
            )}
          </button>

          <span className="text-xs text-slate-500 hidden lg:inline">{session.user.email}</span>

          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 px-2.5 py-1.5 rounded-xl transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Esci</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
        {checkoutBanner && (
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
              checkoutBanner === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <span className="font-medium">
              {checkoutBanner === 'success'
                ? 'Pagamento completato! Benvenuto in Casa & Soldi Pro: tutte le funzioni sono ora sbloccate.'
                : 'Pagamento annullato. Puoi passare a Casa & Soldi Pro in qualsiasi momento.'}
            </span>
            <button
              type="button"
              onClick={() => setCheckoutBanner(null)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* HERO CARD + 3 KPI */}
        <section className={`${activeTab === 'home' ? 'block' : 'hidden lg:block'} space-y-4`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-gradient-to-br from-emerald-700 via-emerald-700 to-emerald-900 text-white p-5 sm:p-6 rounded-2xl shadow-md flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-emerald-100 text-xs font-medium mb-2">
                  <span className="uppercase tracking-wider">Disponibilità Reale Sicura</span>
                  <ShieldCheck className="w-5 h-5 text-emerald-200" />
                </div>
                <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                  € {displaySafeAvailable.toFixed(2)}
                </p>
              </div>

              <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center justify-between text-xs">
                <div>
                  <span className="text-emerald-200 block">Budget consigliato oggi</span>
                  <strong className="text-base font-bold text-white">
                    € {displayDailyBudget.toFixed(2)}/giorno
                  </strong>
                </div>
                <span className="bg-white/15 px-3 py-1.5 rounded-xl font-semibold">
                  {displayDaysLeft} gg rimasti
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-3 gap-2.5 sm:gap-4">
              <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
                  <span>Entrate</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
                </div>
                <div>
                  <p className="text-base sm:text-2xl font-bold text-slate-900 truncate">
                    € {displayIncome.toFixed(2)}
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
                    € {displayExpense.toFixed(2)}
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
                    € {displayBills.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {bills.length} {bills.length === 1 ? 'scadenza' : 'scadenze'}
                  </p>
                </div>
              </div>
            </div>
          </div>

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* COLONNA SINISTRA */}
          <div className="lg:col-span-5 space-y-6">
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
                <div className="flex items-center gap-2">
                  {!isPro && (
                    <span className="text-[11px] text-slate-400">
                      {bills.length}/{FREE_LIMITS.maxBills} Free
                    </span>
                  )}
                  <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">
                    € {totalUpcomingBills.toFixed(2)}
                  </span>
                </div>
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
                  className="col-span-12 bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {!isPro && bills.length >= FREE_LIMITS.maxBills ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Sblocca Bollette Illimitate (Pro)</span>
                    </>
                  ) : savingBill ? (
                    'Aggiunta...'
                  ) : (
                    '+ Accantona Bolletta / Scadenza'
                  )}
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
            <div
              className={`${
                activeTab === 'coach' ? 'flex' : 'hidden lg:flex'
              } bg-white rounded-2xl border border-slate-200 shadow-2xs flex-col h-[calc(100vh-11rem)] min-h-[460px] lg:h-[500px]`}
            >
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-900 text-white rounded-t-2xl">
                <div className="flex items-center gap-2.5">
                  <div className="bg-emerald-500/20 p-2 rounded-xl">
                    <Sparkles className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm">Casa & Soldi Assistant</h2>
                    <p className="text-xs text-slate-300">Coach finanziario in tempo reale</p>
                  </div>
                </div>
                {!isPro && (
                  <button
                    type="button"
                    onClick={() => {
                      setLimitNotice(null);
                      setPricingModalOpen(true);
                    }}
                    className="text-[11px] bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg text-amber-300 font-semibold cursor-pointer"
                  >
                    {remainingAiQuestions}{' '}
                    {remainingAiQuestions === 1 ? 'domanda rimasta' : 'domande rimaste'}
                  </button>
                )}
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
                <div className="flex items-center gap-2">
                  {!isPro && (
                    <span className="text-[11px] text-slate-400">
                      {goals.length}/{FREE_LIMITS.maxGoals} Free
                    </span>
                  )}
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                    Accantonati: € {totalGoalsSaved.toFixed(2)}
                  </span>
                </div>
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
                  className="col-span-12 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {!isPro && goals.length >= FREE_LIMITS.maxGoals ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Sblocca Obiettivi Illimitati (Pro)</span>
                    </>
                  ) : savingGoal ? (
                    'Salvataggio...'
                  ) : (
                    '+ Crea Nuovo Obiettivo'
                  )}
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

        {/* Footer legale */}
        <footer className="pt-4 pb-2 text-center text-xs text-slate-400 space-x-3">
          <span>Casa & Soldi SaaS</span>
          <span>•</span>
          <button
            type="button"
            onClick={() => setLegalModal('privacy')}
            className="hover:text-slate-600 underline cursor-pointer"
          >
            Privacy Policy
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => setLegalModal('terms')}
            className="hover:text-slate-600 underline cursor-pointer"
          >
            Termini di Servizio
          </button>
        </footer>
      </main>

      {/* MODALE RAPIDO AGGIUNGI MOVIMENTO */}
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

      {/* MODALE ABBONAMENTI SAAS (FREE VS PRO STRIPE) */}
      {pricingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="bg-amber-100 text-amber-700 p-2 rounded-xl">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Casa & Soldi Pro</h3>
                  <p className="text-xs text-slate-500">
                    Un solo abbonamento valido per tutta la famiglia
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPricingModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {limitNotice && !isPro && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 px-3.5 py-2.5 rounded-xl text-xs font-medium flex items-start gap-2">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{limitNotice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Piano Free */}
              <div className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50/50">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Piano Base
                  </span>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    € 0 <span className="text-xs font-normal text-slate-500">/mese</span>
                  </p>
                </div>
                <ul className="text-xs text-slate-600 space-y-2">
                  <li>✓ Movimenti entrate/uscite illimitati</li>
                  <li>✓ Fino a {FREE_LIMITS.maxBills} bolletta accantonata</li>
                  <li>✓ {FREE_LIMITS.maxGoals} obiettivo di risparmio</li>
                  <li>✓ {FREE_LIMITS.maxAiMessagesPerMonth} domande/mese al Coach AI</li>
                </ul>
              </div>

              {/* Piano Pro */}
              <div className="border-2 border-emerald-600 rounded-2xl p-4 space-y-3 bg-emerald-50/30 relative">
                <span className="absolute -top-2.5 right-3 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                  CONSIGLIATO
                </span>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Casa & Soldi Pro
                  </span>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    € 4,99 <span className="text-xs font-normal text-slate-500">/mese</span>
                  </p>
                </div>
                <ul className="text-xs text-slate-700 space-y-2 font-medium">
                  <li>✓ Coach Finanziario AI illimitato</li>
                  <li>✓ Bollette e scadenze illimitate</li>
                  <li>✓ Obiettivi di risparmio illimitati</li>
                  <li>✓ Condivisione famiglia inclusa</li>
                </ul>
              </div>
            </div>

            {isPro ? (
              <div className="space-y-3 pt-1">
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-3.5 rounded-xl text-xs">
                  Il tuo piano <strong>Casa & Soldi Pro</strong> è attivo.
                  {subscription.current_period_end && (
                    <>
                      {' '}
                      Prossimo rinnovo:{' '}
                      <strong>
                        {new Date(subscription.current_period_end).toLocaleDateString('it-IT')}
                      </strong>
                      .
                    </>
                  )}
                </div>
                <button
                  type="button"
                  disabled={billingLoading}
                  onClick={handleOpenBillingPortal}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  {billingLoading ? 'Apertura portale...' : 'Gestisci Abbonamento e Fatture'}
                </button>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={billingLoading}
                  onClick={handleStartUpgrade}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3.5 rounded-xl text-sm font-bold shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  {billingLoading ? 'Reindirizzamento a Stripe...' : 'Attiva Casa & Soldi Pro'}
                </button>
                <p className="text-center text-[11px] text-slate-400">
                  Pagamento sicuro con Stripe • Disdici quando vuoi con 1 clic
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALE CONDIVISIONE FAMIGLIA */}
      {familyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="bg-emerald-100 text-emerald-700 p-2 rounded-xl">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Spazio Famiglia</h3>
                  <p className="text-xs text-slate-500">Condividi il bilancio con il tuo partner</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFamilyModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isPro ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <span className="text-xs font-semibold text-slate-600 block">
                  Il tuo codice invito famiglia
                </span>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-lg font-extrabold tracking-widest text-emerald-700 bg-white px-3.5 py-2 rounded-xl border border-slate-200">
                    {inviteCode || 'ATTIVO'}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      if (!inviteCode) return;
                      navigator.clipboard.writeText(inviteCode);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    className="flex items-center gap-1.5 bg-slate-900 text-white px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedCode ? 'Copiato!' : 'Copia'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Invia questo codice al tuo partner: dopo essersi registrato potrà inserirlo qui
                  sotto per condividere entrate, spese e bollette.
                </p>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-900 text-xs font-bold">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Codice invito famiglia riservato al piano Pro</span>
                </div>
                <p className="text-xs text-amber-800/90 leading-relaxed">
                  Con <strong>Casa & Soldi Pro (4,99 €/mese)</strong> sblocchi il codice invito per
                  collegare il tuo partner allo stesso bilancio familiare.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFamilyModalOpen(false);
                    openPricingWithReason(
                      'La condivisione del bilancio in famiglia è inclusa in Casa & Soldi Pro (4,99 €/mese).'
                    );
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Passa a Pro per invitare il partner
                </button>
              </div>
            )}

            <form onSubmit={handleJoinFamily} className="space-y-2.5 border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                Hai ricevuto un codice invito? Unisciti a una famiglia
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="es. A1B2C3D4"
                  className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm uppercase tracking-wider"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                >
                  {!isPro && <Lock className="w-3.5 h-3.5" />}
                  <span>{isPro ? 'Unisciti' : 'Sblocca Pro'}</span>
                </button>
              </div>
              {familyMsg && <p className="text-xs text-emerald-700 font-medium">{familyMsg}</p>}
            </form>
          </div>
        </div>
      )}

      {/* MODALE PRIVACY / TERMINI */}
      {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}

      {/* BOTTOM NAVIGATION BAR MOBILE-FIRST */}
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

function LegalModal({ type, onClose }: { type: 'privacy' | 'terms'; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white text-slate-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-base">
            {type === 'privacy' ? 'Informativa sulla Privacy (GDPR)' : 'Termini di Servizio'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {type === 'privacy' ? (
          <div className="text-xs text-slate-600 space-y-2.5 leading-relaxed">
            <p>
              <strong>1. Dati raccolti:</strong> Casa & Soldi tratta esclusivamente l’indirizzo email
              per l’autenticazione e i dati finanziari inseriti volontariamente dall’utente (entrate,
              spese, bollette e obiettivi di risparmio).
            </p>
            <p>
              <strong>2. Pagamenti:</strong> I pagamenti degli abbonamenti Pro sono elaborati
              direttamente da Stripe. Casa & Soldi non memorizza numeri di carta di credito sui
              propri server.
            </p>
            <p>
              <strong>3. Sicurezza e cancellazione:</strong> I dati sono protetti tramite
              crittografia e Row-Level Security su Supabase. L’utente può richiedere la cancellazione
              del proprio account e di tutti i dati associati in qualsiasi momento.
            </p>
          </div>
        ) : (
          <div className="text-xs text-slate-600 space-y-2.5 leading-relaxed">
            <p>
              <strong>1. Servizio:</strong> Casa & Soldi è uno strumento digitale di organizzazione e
              pianificazione del bilancio familiare. Le risposte del Coach AI hanno scopo informativo
              e non costituiscono consulenza finanziaria professionale.
            </p>
            <p>
              <strong>2. Abbonamenti Pro:</strong> Il piano Pro prevede un rinnovo mensile
              automatico gestibile o disdicibile in qualsiasi momento dal portale clienti senza
              penali.
            </p>
            <p>
              <strong>3. Responsabilità dell’utente:</strong> L’utente è responsabile della
              custodia delle proprie credenziali e dell’utilizzo corretto del codice invito famiglia.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}