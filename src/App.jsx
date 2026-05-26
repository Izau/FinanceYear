import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Plus, 
  Download, 
  Upload, 
  Activity, 
  Car, 
  Utensils, 
  Home, 
  Sparkles, 
  BookOpen, 
  TrendingUp, 
  HelpCircle, 
  CreditCard, 
  Wallet, 
  Banknote, 
  Users, 
  Handshake, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Search, 
  Trash2, 
  RefreshCw, 
  FileText, 
  Check, 
  AlertTriangle,
  Wifi,
  WifiOff,
  Pencil,
  Calendar
} from 'lucide-react';
import './App.css';

const API_BASE = 'http://localhost:3001/api';

// Helper to map icon names to Lucide icons
const IconMap = {
  Utensils: Utensils,
  Car: Car,
  Home: Home,
  Activity: Activity,
  Sparkles: Sparkles,
  BookOpen: BookOpen,
  TrendingUp: TrendingUp,
  HelpCircle: HelpCircle,
  CreditCard: CreditCard,
  Wallet: Wallet,
  Banknote: Banknote,
  Users: Users,
  Handshake: Handshake
};

// Formatting utilities
const formatCurrency = (value) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
};

const parseCsvAmount = (valStr) => {
  if (!valStr) return NaN;
  let clean = valStr.toString().replace('R$', '').replace(/\s/g, '');
  
  // Proteção: Se houver um traço (-) no meio do texto, provavelmente é uma data e não um valor monetário.
  if (clean.substring(1).includes('-')) return NaN;

  if (clean.includes(',') && clean.includes('.')) {
    if (clean.lastIndexOf(',') > clean.lastIndexOf('.')) {
      clean = clean.replace(/\./g, '').replace(',', '.');
    } else {
      clean = clean.replace(/,/g, '');
    }
  } else if (clean.includes(',')) {
    clean = clean.replace(',', '.');
  }
  return parseFloat(clean);
};

export default function App() {
  // DB States (fetched from local SQLite)
  const [transacoes, setTransacoes] = useState([]);
  const [contas, setContas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [emprestimos, setEmprestimos] = useState([]);
  
  // App UI States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [syncStatus, setSyncStatus] = useState('local'); // 'local', 'syncing', 'synced'
  const [loading, setLoading] = useState(true);

  // Offline First Simulation State
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState(() => {
    const queue = localStorage.getItem('financeyear_offline_queue');
    return queue ? JSON.parse(queue) : [];
  });

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterAccount, setFilterAccount] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterFatura, setFilterFatura] = useState('');
  const [filterMonth, setFilterMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });

  // Form State for Quick Add
  const [rawAmount, setRawAmount] = useState(''); // Stores typed digits e.g. '12350' (R$ 123,50)
  const [txType, setTxType] = useState('despesa'); // 'despesa' or 'receita'
  const [txDescription, setTxDescription] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [suggestedCategory, setSuggestedCategory] = useState(null);
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [faturaMesAno, setFaturaMesAno] = useState(new Date().toISOString().substring(0, 7));
  const [isInstallment, setIsInstallment] = useState(false);
  const [installmentsCount, setInstallmentsCount] = useState(2);

  // Loan Modal/Form state
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanName, setLoanName] = useState('');
  const [loanType, setLoanType] = useState('a_receber');
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDesc, setLoanDesc] = useState('');
  const [loanAccountId, setLoanAccountId] = useState('');

  const getSubsequentMonthDateStr = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  };

  const [loanFirstDueDate, setLoanFirstDueDate] = useState(getSubsequentMonthDateStr());
  const [advFirstDueDate, setAdvFirstDueDate] = useState(getSubsequentMonthDateStr());

  // Advanced Loan / Contracts state variables
  const [loanSubTab, setLoanSubTab] = useState('contratos');
  const [advAmortType, setAdvAmortType] = useState('price');
  const [advJurosMensal, setAdvJurosMensal] = useState(3.5);
  const [advPrazo, setAdvPrazo] = useState(12);
  const [advIOF, setAdvIOF] = useState(150);
  const [advSeguro, setAdvSeguro] = useState(0);
  const [advPrincipal, setAdvPrincipal] = useState(5000);
  const [advSalario, setAdvSalario] = useState(4500);
  const [advIsConsignado, setAdvIsConsignado] = useState(false);
  const [advHasInsurance, setAdvHasInsurance] = useState(false);
  const [advHasPIC, setAdvHasPIC] = useState(false);
  const [advVigenciaSeguro, setAdvVigenciaSeguro] = useState(12);
  const [advPremioSeguro, setAdvPremioSeguro] = useState(0);
  const [advCapitalSegurado, setAdvCapitalSegurado] = useState(5000);
  const [advActiveScheduleId, setAdvActiveScheduleId] = useState(null);
  
  // Portability
  const [portSelectedId, setPortSelectedId] = useState('');
  const [portNewRate, setPortNewRate] = useState(2.0);

  // Renegotiation
  const [renegSelectedCards, setRenegSelectedCards] = useState([]);
  const [renegJuros, setRenegJuros] = useState(3.2);
  const [renegPrazo, setRenegPrazo] = useState(18);
  const [renegAmortType, setRenegAmortType] = useState('price');

  // Installment Lançamento state variables
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [selectedLoanForInstallment, setSelectedLoanForInstallment] = useState(null);
  const [instAccountId, setInstAccountId] = useState('');
  const [instAmount, setInstAmount] = useState('');
  const [instDate, setInstDate] = useState(new Date().toISOString().split('T')[0]);
  const [instDesc, setInstDesc] = useState('');

  // Account/Card Modal/Form state
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('conta_corrente');
  const [accBalance, setAccBalance] = useState('');
  const [accLimit, setAccLimit] = useState('');
  const [accColor, setAccColor] = useState('#820ad1');
  const [accDiaFechamento, setAccDiaFechamento] = useState('15');
  const [editingAccount, setEditingAccount] = useState(null);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Bulk Edit State
  const [selectedTransactions, setSelectedTransactions] = useState([]);
  const [bulkEditCategoryId, setBulkEditCategoryId] = useState('');

  // Custom Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState({
    show: false,
    title: '',
    message: '',
    onConfirm: null
  });

  const showConfirm = (title, message, onConfirm) => {
    setConfirmModal({
      show: true,
      title,
      message,
      onConfirm
    });
  };

  // CSV Importer State
  const [csvText, setCsvText] = useState('');
  const [parsedCsvRows, setParsedCsvRows] = useState([]);
  const [expectedBalance, setExpectedBalance] = useState('');
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [csvTargetAccountId, setCsvTargetAccountId] = useState('');
  const [mappings, setMappings] = useState({
    valor: 0,
    tipo: 1,
    data: 2,
    descricao: 3,
    conta: 4,
    categoria: 5,
    fatura_referencia: -1
  });
  const [csvFaturaGlobal, setCsvFaturaGlobal] = useState('');
  const [csvImportSuccess, setCsvImportSuccess] = useState(null);

  // Fetch all data from local SQLite backend
  const fetchDashboardData = async () => {
    try {
      const res = await fetch(`${API_BASE}/dashboard`);
      if (!res.ok) throw new Error('Failed to fetch from SQLite server');
      const data = await res.json();
      
      setTransacoes(data.transacoes);
      setContas(data.contas);
      setCategorias(data.categorias);
      setEmprestimos(data.emprestimos);
      setLoading(false);

      // Default account select if empty
      if (data.contas.length > 0 && !selectedAccountId) {
        setSelectedAccountId(data.contas[0].id.toString());
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      showToast('⚠️ Erro ao conectar ao servidor local. Verifique se ele está rodando!');
    }
  };

  // Initial load
  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Save offline queue to localStorage
  useEffect(() => {
    localStorage.setItem('financeyear_offline_queue', JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  // Handle auto-sincronização when toggled back to online
  useEffect(() => {
    if (!simulateOffline && offlineQueue.length > 0) {
      syncOfflineQueue();
    }
  }, [simulateOffline]);

  // Sync queued offline items to the SQLite server
  const syncOfflineQueue = async () => {
    setSyncStatus('syncing');
    showToast(`Sincronizando ${offlineQueue.length} transações salvas localmente...`);
    
    try {
      for (const item of offlineQueue) {
        await fetch(`${API_BASE}/transacoes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item)
        });
      }
      
      setOfflineQueue([]);
      await fetchDashboardData();
      setSyncStatus('synced');
      showToast('✓ Sincronização offline concluída com sucesso!');
      setTimeout(() => setSyncStatus('local'), 2000);
    } catch (err) {
      console.error(err);
      showToast('Erro ao sincronizar dados offline.');
      setSyncStatus('local');
    }
  };

  // Toast auto-clear
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(''), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const showToast = (msg) => {
    setToastMessage(msg);
  };

  const triggerSyncSim = () => {
    setSyncStatus('syncing');
    setTimeout(() => {
      setSyncStatus('synced');
      setTimeout(() => {
        setSyncStatus('local');
      }, 2000);
    }, 1500);
  };

  // Convert raw decimal keystrokes (e.g. '100' -> 1.00)
  const numericValue = useMemo(() => {
    if (!rawAmount) return 0;
    return parseFloat(rawAmount) / 100;
  }, [rawAmount]);

  const handleAmountKeyDown = (e) => {
    if (e.key === 'Backspace') {
      setRawAmount(prev => prev.slice(0, -1));
    } else if (/^\d$/.test(e.key)) {
      if (rawAmount.length < 9) {
        setRawAmount(prev => prev + e.key);
      }
    }
  };

  // Predictive Category Engine
  useEffect(() => {
    if (!txDescription || categorias.length === 0) {
      setSuggestedCategory(null);
      return;
    }

    const lowerDesc = txDescription.toLowerCase();
    
    // Search in SQLite categories' keywords
    const match = categorias.find(cat => {
      if (!cat.keywords) return false;
      return cat.keywords.some(kw => lowerDesc.includes(kw.toLowerCase()));
    });

    if (match) {
      setSuggestedCategory(match);
    } else {
      setSuggestedCategory(null);
    }
  }, [txDescription, categorias]);

  const acceptSuggestion = () => {
    if (suggestedCategory) {
      setSelectedCategoryId(suggestedCategory.id.toString());
      setSuggestedCategory(null);
      showToast(`Categoria '${suggestedCategory.nome}' selecionada automaticamente!`);
    }
  };

  // Reset database back to defaults
  const resetDatabase = async () => {
    if (confirm('Deseja apagar todos os dados e restaurar o estado padrão? Isso apagará suas alterações.')) {
      try {
        const res = await fetch(`${API_BASE}/reset`, { method: 'POST' });
        if (!res.ok) throw new Error();
        showToast('Banco de dados resetado aos valores padrão!');
        fetchDashboardData();
        triggerSyncSim();
      } catch (err) {
        showToast('Erro ao resetar banco de dados.');
      }
    }
  };

  // Add Transaction submit handler
  const handleAddTransactionSubmit = async (e) => {
    e.preventDefault();
    if (numericValue <= 0) {
      showToast('Por favor, digite um valor maior que R$ 0,00');
      return;
    }
    if (!selectedAccountId) {
      showToast('Por favor, selecione uma conta ou cartão');
      return;
    }

    const catId = selectedCategoryId ? parseInt(selectedCategoryId) : 8; // 'Geral'
    const accId = parseInt(selectedAccountId);

    const selectedAccount = contas.find(c => c.id === accId);
    const isCreditCard = selectedAccount && selectedAccount.tipo === 'cartao_credito';

    let tag = 'Geral';
    const words = txDescription.split(' ');
    const potentialTags = words.filter(w => w.startsWith('#') || (w.length > 2 && w[0] === w[0].toUpperCase()));
    if (potentialTags.length > 0) {
      tag = potentialTags[0].replace('#', '');
    }

    const isEditing = !!editingTransaction;
    const isEditingExistingInstallment = isEditing && !!editingTransaction.descricao.match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
    const shouldParcel = isInstallment && !isEditingExistingInstallment;

    // 1. Prepare transactions list
    const txListToCreate = [];

    if (shouldParcel) {
      const N = parseInt(installmentsCount) || 2;
      const baseAmount = Math.floor((numericValue / N) * 100) / 100;
      const residue = Math.round((numericValue - (baseAmount * N)) * 100) / 100;

      for (let i = 1; i <= N; i++) {
        const partValue = i === 1 ? Math.round((baseAmount + residue) * 100) / 100 : baseAmount;

        // Date offset helper using T12:00:00 to prevent local timezone shift issues
        const d = new Date(txDate + 'T12:00:00');
        d.setMonth(d.getMonth() + (i - 1));
        const partDate = d.toISOString().split('T')[0];

        let partFatura = null;
        if (isCreditCard && faturaMesAno) {
          const fParts = faturaMesAno.split('-');
          const fYear = parseInt(fParts[0]);
          const fMonth = parseInt(fParts[1]) - 1;
          const fDate = new Date(fYear, fMonth + (i - 1), 1);
          const fYearStr = fDate.getFullYear();
          const fMonthStr = String(fDate.getMonth() + 1).padStart(2, '0');
          partFatura = `${fYearStr}-${fMonthStr}`;
        }

        txListToCreate.push({
          valor: partValue,
          tipo: txType,
          data: partDate,
          categoria_id: catId,
          descricao: `${txDescription || 'Lançamento Rápido'} (Parcela ${i}/${N})`,
          conta_id: accId,
          tag: tag,
          fatura_mes_ano: partFatura
        });
      }
    } else {
      txListToCreate.push({
        valor: numericValue,
        tipo: txType,
        data: txDate,
        categoria_id: catId,
        descricao: txDescription || 'Lançamento Rápido',
        conta_id: accId,
        tag: tag,
        fatura_mes_ano: isCreditCard ? faturaMesAno : null
      });
    }

    // OFFLINE FIRST SIMULATION FLOW
    if (simulateOffline) {
      if (isEditing) {
        showToast('A edição requer conexão activa com o servidor.');
        return;
      }

      // Add to offline queue
      setOfflineQueue(prev => [...prev, ...txListToCreate]);
      
      // Update UI state locally for instant feeling (optimistic update)
      const fakeTxs = txListToCreate.map((item, idx) => ({ ...item, id: Date.now() + idx }));
      setTransacoes(prev => [...fakeTxs, ...prev]);

      // Optimistic update of local balances
      setContas(prev => prev.map(c => {
        if (c.id === accId) {
          const change = txType === 'receita' ? numericValue : -numericValue;
          return { ...c, saldo: c.saldo + change };
        }
        return c;
      }));

      showToast(shouldParcel ? `Offline: ${txListToCreate.length} parcelas salvas em fila local!` : 'Offline: Gravado localmente em fila offline!');
      setRawAmount('');
      setTxDescription('');
      setSuggestedCategory(null);
      setFaturaMesAno(new Date().toISOString().substring(0, 7));
      setIsInstallment(false);
      setInstallmentsCount(2);
      setEditingTransaction(null);
      setShowAddModal(false);
      return;
    }

    // Standard Online Flow directly to SQLite
    try {
      if (isEditing) {
        if (isInstallment && !isEditingExistingInstallment) {
          // Converting single transaction to installment split
          const firstInstallment = txListToCreate[0];
          const res = await fetch(`${API_BASE}/transacoes/${editingTransaction.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(firstInstallment)
          });

          if (!res.ok) throw new Error();

          // Create remaining installments
          const remaining = txListToCreate.slice(1);
          await Promise.all(remaining.map(item => 
            fetch(`${API_BASE}/transacoes`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(item)
            })
          ));

          showToast(`Lançamento original parcelado em ${txListToCreate.length}x com sucesso!`);
        } else {
          // Update transaction
          const payload = txListToCreate[0];
          const res = await fetch(`${API_BASE}/transacoes/${editingTransaction.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (!res.ok) throw new Error();

          let updatedFutureCount = 0;
          const match = editingTransaction.descricao.match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
          if (match) {
            const originalBaseDesc = match[1];
            const currentIdx = parseInt(match[2], 10);
            const totalIdx = parseInt(match[3], 10);
            
            if (currentIdx < totalIdx) {
               const updateFuture = window.confirm(`Este é um lançamento parcelado. Deseja aplicar as alterações de valor, categoria e conta para as parcelas seguintes (${currentIdx + 1} até ${totalIdx})?`);
               if (updateFuture) {
                 let newBaseDesc = txDescription;
                 const newMatch = txDescription.match(/^(.*?)\s*\(Parcela \d+\/\d+\)$/);
                 if (newMatch) {
                   newBaseDesc = newMatch[1];
                 }

                 const futureTxs = transacoes.filter(t => {
                   if (t.id === editingTransaction.id) return false;
                   const tMatch = t.descricao.match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
                   if (tMatch) {
                     const tBase = tMatch[1];
                     const tIdx = parseInt(tMatch[2], 10);
                     const tTotal = parseInt(tMatch[3], 10);
                     // Verify it's part of the same group and is a future installment
                     return tBase === originalBaseDesc && tTotal === totalIdx && tIdx > currentIdx;
                   }
                   return false;
                 });

                 await Promise.all(futureTxs.map(t => {
                   const tMatch = t.descricao.match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
                   const tIdx = tMatch[2];
                   const tTotal = tMatch[3];
                   
                   const updatedPayload = {
                     ...payload,
                     valor: payload.valor, // Enforce updated installment amount
                     data: t.data,
                     fatura_mes_ano: t.fatura_mes_ano,
                     descricao: `${newBaseDesc} (Parcela ${tIdx}/${tTotal})`
                   };
                   
                   return fetch(`${API_BASE}/transacoes/${t.id}`, {
                     method: 'PUT',
                     headers: { 'Content-Type': 'application/json' },
                     body: JSON.stringify(updatedPayload)
                   });
                 }));
                 updatedFutureCount = futureTxs.length;
               }
            }
          }
          showToast(updatedFutureCount > 0 ? `Transação e ${updatedFutureCount} parcelas futuras atualizadas!` : 'Transação atualizada com sucesso!');
        }
      } else {
        // Save all installments in parallel
        await Promise.all(txListToCreate.map(item => 
          fetch(`${API_BASE}/transacoes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item)
          })
        ));
        
        showToast(shouldParcel ? `Compra parcelada em ${txListToCreate.length}x criada com sucesso!` : 'Transação gravada com sucesso!');
      }

      fetchDashboardData();
      triggerSyncSim();

      setRawAmount('');
      setTxDescription('');
      setSuggestedCategory(null);
      setFaturaMesAno(new Date().toISOString().substring(0, 7));
      setIsInstallment(false);
      setInstallmentsCount(2);
      setEditingTransaction(null);
      setShowAddModal(false);
    } catch (err) {
      showToast(isEditing ? 'Erro ao atualizar no banco de dados.' : 'Erro ao salvar no banco de dados.');
    }
  };

  // Add Loan submit
  const handleAddLoanSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(loanAmount);
    if (!loanName || isNaN(amount) || amount <= 0) {
      showToast('Preencha os campos obrigatórios.');
      return;
    }

    const newLoan = {
      nome: loanName,
      tipo: loanType,
      valor: amount,
      data: loanFirstDueDate,
      status: 'pendente',
      descricao: loanDesc,
      conta_id: loanAccountId ? parseInt(loanAccountId) : null,
      data_contratacao: new Date().toISOString().split('T')[0]
    };

    try {
      const res = await fetch(`${API_BASE}/emprestimos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLoan)
      });

      if (!res.ok) throw new Error();
      showToast('Empréstimo gravado com sucesso!');
      fetchDashboardData();
      triggerSyncSim();

      setLoanName('');
      setLoanAmount('');
      setLoanDesc('');
      setLoanAccountId('');
      setLoanFirstDueDate(getSubsequentMonthDateStr());
      setShowLoanModal(false);
    } catch (err) {
      showToast('Erro ao gravar empréstimo.');
    }
  };

  const handleCreateAdvancedLoan = async (loanPayload) => {
    try {
      const res = await fetch(`${API_BASE}/emprestimos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loanPayload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Erro ao gravar contrato');
      }

      showToast('Contrato / Título gravado com sucesso no sistema!');
      fetchDashboardData();
      triggerSyncSim();
      return true;
    } catch (err) {
      showToast(err.message || 'Erro ao gravar empréstimo.');
      return false;
    }
  };

  const handleRenegotiationSubmit = async (e) => {
    e.preventDefault();
    if (renegSelectedCards.length === 0) {
      showToast('Selecione pelo menos uma dívida para consolidar.');
      return;
    }

    const totalDebt = renegSelectedCards.reduce((sum, cardId) => {
      const card = contas.find(c => c.id === parseInt(cardId));
      return sum + Math.abs(card ? card.saldo : 0);
    }, 0);

    if (totalDebt <= 0) {
      showToast('O saldo total selecionado deve ser maior que R$ 0,00.');
      return;
    }

    const payload = {
      nome: `Refinanciamento Consolidado (${renegSelectedCards.length} dívidas)`,
      tipo: 'a_pagar',
      valor: totalDebt,
      data: new Date().toISOString().split('T')[0],
      status: 'pendente',
      descricao: `Consolidação de dívidas dos cartões/contas: ${renegSelectedCards.map(cid => {
        const card = contas.find(c => c.id === parseInt(cid));
        return card ? card.nome : cid;
      }).join(', ')}`,
      tipo_amortizacao: renegAmortType,
      taxa_juros_mensal: renegJuros,
      taxa_cet_mensal: renegJuros + 0.15,
      prazo_meses: renegPrazo,
      iof_financiado: totalDebt * 0.0038,
      seguro_prestamista: 0,
      valor_principal: totalDebt,
      salario_beneficio: 0,
      is_consignado: 0,
      renegociacao_dividas_origem: renegSelectedCards.map(cid => {
        const card = contas.find(c => c.id === parseInt(cid));
        return { id: cid, nome: card ? card.nome : cid, valor: Math.abs(card ? card.saldo : 0) };
      }),
      data_contratacao: new Date().toISOString().split('T')[0]
    };

    const success = await handleCreateAdvancedLoan(payload);
    if (success) {
      for (const cardId of renegSelectedCards) {
        try {
          await fetch(`${API_BASE}/contas/${cardId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nome: contas.find(c => c.id === parseInt(cardId)).nome,
              tipo: contas.find(c => c.id === parseInt(cardId)).tipo,
              saldo: 0.00,
              limite: contas.find(c => c.id === parseInt(cardId)).limite,
              cor: contas.find(c => c.id === parseInt(cardId)).cor
            })
          });
        } catch (e) {
          console.error(e);
        }
      }
      setRenegSelectedCards([]);
      setLoanSubTab('contratos');
    }
  };

  // Add/Edit Account/Card submit
  const handleAddAccountSubmit = async (e) => {
    e.preventDefault();
    if (!accName.trim()) {
      showToast('Por favor, informe o nome.');
      return;
    }

    const isEditing = !!editingAccount;
    const payload = {
      nome: accName,
      tipo: accType,
      saldo: accType === 'cartao_credito' ? 0.0 : (parseFloat(accBalance) || 0.0),
      limite: accType === 'cartao_credito' ? (parseFloat(accLimit) || 0.0) : 0.0,
      cor: accColor,
      dia_fechamento: accType === 'cartao_credito' ? parseInt(accDiaFechamento) || 15 : null
    };

    try {
      const url = isEditing ? `${API_BASE}/contas/${editingAccount.id}` : `${API_BASE}/contas`;
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error();
      showToast(isEditing ? 'Conta ou Cartão atualizado com sucesso!' : 'Conta ou Cartão cadastrado com sucesso!');
      fetchDashboardData();
      triggerSyncSim();

      setAccName('');
      setAccBalance('');
      setAccLimit('');
      setAccColor('#820ad1');
      setAccDiaFechamento('15');
      setEditingAccount(null);
      setShowAccountModal(false);
    } catch (err) {
      showToast(isEditing ? 'Erro ao atualizar conta.' : 'Erro ao cadastrar conta.');
    }
  };

  const handleAddCategory = () => {
    setShowNewCategoryInput(true);
    setNewCategoryName('');
  };

  const handleSaveNewCategoryInline = async () => {
    if (!newCategoryName || !newCategoryName.trim()) {
      setShowNewCategoryInput(false);
      return;
    }
    
    const nome = newCategoryName.trim();
    const randomColor = '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0');
    
    try {
      const res = await fetch(`${API_BASE}/categorias`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome,
          icone: 'HelpCircle',
          cor: randomColor,
          keywords: ''
        })
      });
      if (!res.ok) throw new Error();
      showToast(`Categoria "${nome}" criada com sucesso!`);
      setShowNewCategoryInput(false);
      setNewCategoryName('');
      
      const dashboardRes = await fetch(`${API_BASE}/dashboard`);
      if (dashboardRes.ok) {
        const data = await dashboardRes.json();
        setTransacoes(data.transacoes);
        setContas(data.contas);
        setCategorias(data.categorias);
        setEmprestimos(data.emprestimos);
        
        const newCatObj = data.categorias.find(c => c.nome.toLowerCase() === nome.toLowerCase());
        if (newCatObj) {
          setSelectedCategoryId(newCatObj.id.toString());
        }
      }
    } catch (err) {
      showToast('Erro ao criar nova categoria.');
    }
  };

  const handleStartEditAccount = (account) => {
    setEditingAccount(account);
    setAccName(account.nome);
    setAccType(account.tipo);
    setAccBalance(account.tipo === 'cartao_credito' ? '' : account.saldo.toString());
    setAccLimit(account.tipo === 'cartao_credito' ? account.limite.toString() : '');
    setAccColor(account.cor);
    setAccDiaFechamento(account.dia_fechamento ? account.dia_fechamento.toString() : '15');
    setShowAccountModal(true);
  };

  const handleCloseAccountModal = () => {
    setAccName('');
    setAccBalance('');
    setAccLimit('');
    setAccColor('#820ad1');
    setAccDiaFechamento('15');
    setEditingAccount(null);
    setShowAccountModal(false);
  };

  const handleStartEditTransaction = (tx) => {
    setEditingTransaction(tx);
    setRawAmount(Math.round(tx.valor * 100).toString());
    setTxType(tx.tipo);
    
    // Check if it is an installment transaction
    const match = (tx.descricao || '').match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
    if (match) {
      setTxDescription(match[1]); // Show base description without suffix during editing
      setIsInstallment(true);
      setInstallmentsCount(parseInt(match[3], 10));
    } else {
      setTxDescription(tx.descricao || '');
      setIsInstallment(false);
      setInstallmentsCount(2);
    }
    
    setSelectedAccountId(tx.conta_id.toString());
    setSelectedCategoryId(tx.categoria_id ? tx.categoria_id.toString() : '8');
    setTxDate(tx.data);
    setFaturaMesAno(tx.fatura_mes_ano || new Date().toISOString().substring(0, 7));
    setShowAddModal(true);
  };

  const handleCloseAddModal = () => {
    setRawAmount('');
    setTxDescription('');
    setSuggestedCategory(null);
    setFaturaMesAno(new Date().toISOString().substring(0, 7));
    setIsInstallment(false);
    setInstallmentsCount(2);
    setEditingTransaction(null);
    setShowNewCategoryInput(false);
    setNewCategoryName('');
    setShowAddModal(false);
  };

  const handleClearAccountTransactions = async (accountId, accountName) => {
    if (confirm(`Deseja realmente apagar todos os lançamentos da conta "${accountName}"? Esta ação removerá o histórico e zerará o saldo desta conta.`)) {
      try {
        const res = await fetch(`${API_BASE}/contas/${accountId}/transacoes`, {
          method: 'DELETE'
        });

        if (!res.ok) throw new Error();
        showToast(`Histórico da conta "${accountName}" limpo com sucesso!`);
        fetchDashboardData();
        triggerSyncSim();
      } catch (err) {
        showToast('Erro ao limpar lançamentos da conta.');
      }
    }
  };

  const handleDeleteAccount = async (accountId, accountName) => {
    if (confirm(`Atenção: Você tem certeza que deseja EXCLUIR DEFINITIVAMENTE a conta "${accountName}" e todos os seus lançamentos? Esta ação não pode ser desfeita.`)) {
      try {
        const res = await fetch(`${API_BASE}/contas/${accountId}`, {
          method: 'DELETE'
        });

        if (!res.ok) throw new Error();
        showToast(`Conta "${accountName}" excluída com sucesso!`);
        fetchDashboardData();
        triggerSyncSim();
      } catch (err) {
        showToast('Erro ao excluir conta.');
      }
    }
  };

  // Settle loan
  const settleLoan = async (loanId) => {
    try {
      const res = await fetch(`${API_BASE}/emprestimos/${loanId}/liquidar`, { method: 'POST' });
      if (!res.ok) throw new Error();
      showToast('Empréstimo liquidado!');
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast('Erro ao liquidar empréstimo.');
    }
  };

  const deleteLoan = (id) => {
    showConfirm(
      'Deseja excluir este empréstimo?',
      'Esta ação excluirá permanentemente o empréstimo/contrato e todo o seu histórico.',
      async () => {
        try {
          const res = await fetch(`${API_BASE}/emprestimos/${id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error();
          showToast('Contrato de Empréstimo excluído com sucesso!');
          fetchDashboardData();
          triggerSyncSim();
        } catch (err) {
          showToast('Erro ao remover empréstimo.');
        }
      }
    );
  };

  const handleInstallmentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLoanForInstallment || !instAccountId || !instAmount || !instDate) {
      showToast('Preencha todos os campos obrigatórios.');
      return;
    }

    const payload = {
      conta_id: parseInt(instAccountId),
      valor: parseFloat(instAmount),
      data: instDate,
      descricao: instDesc || `Pagamento Empréstimo: ${selectedLoanForInstallment.nome}`
    };

    try {
      const res = await fetch(`${API_BASE}/emprestimos/${selectedLoanForInstallment.id}/parcela`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Erro ao lançar parcela');
      }

      showToast('Lançamento da parcela realizado com sucesso!');
      setShowInstallmentModal(false);
      setSelectedLoanForInstallment(null);
      setInstAmount('');
      setInstDesc('');
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast(err.message || 'Erro ao lançar pagamento de parcela.');
    }
  };

  // Advanced Loan mathematical formulas (Central Bank rules)
  const calculateAmortization = useCallback((principal, monthlyRate, months, amortType, iof = 0, seguro = 0) => {
    const PV = principal + iof + seguro;
    const i = monthlyRate / 100;
    const n = months;
    const schedule = [];
    
    if (PV <= 0 || n <= 0) return [];
    
    let outstandingBalance = PV;
    
    if (amortType === 'price') {
      let PMT = 0;
      if (i === 0) {
        PMT = PV / n;
      } else {
        PMT = PV * (i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
      }
      
      for (let month = 1; month <= n; month++) {
        const interest = outstandingBalance * i;
        const amortization = PMT - interest;
        outstandingBalance = outstandingBalance - amortization;
        schedule.push({
          month,
          installment: PMT,
          interest,
          amortization,
          endingBalance: Math.max(0, outstandingBalance)
        });
      }
    } else {
      const amortization = PV / n;
      for (let month = 1; month <= n; month++) {
        const interest = outstandingBalance * i;
        const PMT = amortization + interest;
        outstandingBalance = outstandingBalance - amortization;
        schedule.push({
          month,
          installment: PMT,
          interest,
          amortization,
          endingBalance: Math.max(0, outstandingBalance)
        });
      }
    }
    return schedule;
  }, []);

  const calculateCET = useCallback((principal, nominalRate, months, iof, seguro) => {
    const PV_net = principal;
    const PV_total = principal + iof + seguro;
    const i_nom = nominalRate / 100;
    const n = months;
    
    let PMT = 0;
    if (i_nom === 0) {
      PMT = PV_total / n;
    } else {
      PMT = PV_total * (i_nom * Math.pow(1 + i_nom, n)) / (Math.pow(1 + i_nom, n) - 1);
    }
    
    let cet_mensal = i_nom;
    if (PV_total > PV_net) {
      let low = 0;
      let high = 1.0;
      for (let iteration = 0; iteration < 100; iteration++) {
        let mid = (low + high) / 2;
        let sum = 0;
        for (let t = 1; t <= n; t++) {
          sum += PMT / Math.pow(1 + mid, t);
        }
        if (sum > PV_net) {
          low = mid;
        } else {
          high = mid;
        }
      }
      cet_mensal = (low + high) / 2;
    }
    
    const cet_anual = Math.pow(1 + cet_mensal, 12) - 1;
    return {
      mensal: cet_mensal * 100,
      anual: cet_anual * 100
    };
  }, []);

  const calculateEarlyQuitDiscount = useCallback((installmentAmount, monthlyRate, monthsRemaining) => {
    const i = monthlyRate / 100;
    if (i === 0) return { presentValue: installmentAmount * monthsRemaining, discount: 0 };
    
    let totalPV = 0;
    for (let t = 1; t <= monthsRemaining; t++) {
      totalPV += installmentAmount / Math.pow(1 + i, t);
    }
    const originalTotal = installmentAmount * monthsRemaining;
    return {
      presentValue: totalPV,
      discount: originalTotal - totalPV
    };
  }, []);

  // Bulk Edit
  const handleBulkEditSubmit = async () => {
    if (!bulkEditCategoryId) {
      showToast('Selecione uma categoria para aplicar em lote.');
      return;
    }

    try {
      await Promise.all(selectedTransactions.map(async (id) => {
        const tx = transacoes.find(t => t.id === id);
        if (!tx) return;
        const updatedTx = { ...tx, categoria_id: parseInt(bulkEditCategoryId) };
        await fetch(`${API_BASE}/transacoes/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedTx)
        });
      }));

      showToast(`Categoria de ${selectedTransactions.length} lançamentos alterada com sucesso!`);
      setSelectedTransactions([]);
      setBulkEditCategoryId('');
      fetchDashboardData();
    } catch (err) {
      showToast('Erro ao atualizar lançamentos em lote.');
    }
  };

  const handleSelectAllTransactions = () => {
    if (selectedTransactions.length === filteredTransactions.length && filteredTransactions.length > 0) {
      setSelectedTransactions([]);
    } else {
      setSelectedTransactions(filteredTransactions.map(t => t.id));
    }
  };

  const toggleSelectTransaction = (id) => {
    setSelectedTransactions(prev => 
      prev.includes(id) ? prev.filter(tId => tId !== id) : [...prev, id]
    );
  };

  // Toggle paid status of a single transaction
  const toggleTransactionPaid = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/transacoes/${id}/toggle-paga`, { method: 'POST' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      showToast(data.paga === 1 ? 'Lançamento marcado como PAGO!' : 'Lançamento marcado como PENDENTE!');
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast('Erro ao atualizar status de pagamento.');
    }
  };

  // Mark all transactions of a credit card invoice as paid
  const payFatura = (faturaKey) => {
    const [yr, mn] = faturaKey.split('-');
    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const label = `${months[parseInt(mn, 10) - 1]} de ${yr}`;

    const acc = filterAccount ? contas.find(c => c.id === parseInt(filterAccount)) : null;
    const confirmMessage = acc
      ? `Deseja marcar TODOS os lançamentos da fatura de ${label} da conta "${acc.nome}" como PAGO?`
      : `Deseja marcar TODOS os lançamentos de faturas de ${label} de TODAS as contas como PAGO?`;

    showConfirm(
      'Pagar Fatura',
      confirmMessage,
      async () => {
        try {
          const accountsToPay = acc ? [acc.id] : contas.filter(c => c.tipo === 'cartao_credito').map(c => c.id);
          
          for (const accId of accountsToPay) {
            const res = await fetch(`${API_BASE}/transacoes/fatura/pagar`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ conta_id: accId, fatura_mes_ano: faturaKey })
            });
            if (!res.ok) throw new Error();
          }

          showToast('Fatura marcada como PAGA com sucesso!');
          fetchDashboardData();
          triggerSyncSim();
        } catch (err) {
          showToast('Erro ao realizar pagamento da fatura.');
        }
      }
    );
  };

  // Delete transaction
  const deleteTransaction = (id) => {
    showConfirm(
      'Confirmar Exclusão',
      'Deseja excluir esta transação permanentemente?',
      async () => {
        try {
          const res = await fetch(`${API_BASE}/transacoes/${id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error();
          showToast('Transação excluída e saldo revertido!');
          fetchDashboardData();
          triggerSyncSim();
        } catch (err) {
          showToast('Erro ao remover transação.');
        }
      }
    );
  };

  // Delete all transactions of an invoice
  const deleteFatura = (faturaKey) => {
    const [yr, mn] = faturaKey.split('-');
    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const label = `${months[parseInt(mn, 10) - 1]} de ${yr}`;

    const acc = filterAccount ? contas.find(c => c.id === parseInt(filterAccount)) : null;
    const confirmMessage = acc
      ? `Tem certeza absoluta de que deseja excluir os lançamentos da fatura de ${label} referentes à conta "${acc.nome}"? Esta ação estornará os saldos da conta associada.`
      : `Tem certeza absoluta de que deseja excluir TODOS os lançamentos da fatura de ${label} de TODAS as contas? Esta ação estornará os saldos de todas as contas associadas.`;

    showConfirm(
      'Excluir Fatura',
      confirmMessage,
      async () => {
        try {
          let url = `${API_BASE}/transacoes/fatura/${faturaKey}`;
          if (filterAccount) {
            url += `?conta_id=${filterAccount}`;
          }
          const res = await fetch(url, {
            method: 'DELETE'
          });

          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Erro na exclusão');
          }

          showToast(
            acc
              ? `Lançamentos da fatura de ${label} da conta "${acc.nome}" excluídos!`
              : `Todos os lançamentos da fatura de ${label} excluídos com sucesso!`
          );
          setFilterFatura('');
          fetchDashboardData();
          triggerSyncSim();
        } catch (err) {
          showToast(err.message || 'Erro ao excluir a fatura.');
        }
      }
    );
  };

  // Calculations for dashboard
  const todayStr = new Date().toISOString().split('T')[0];

  const metrics = useMemo(() => {
    let receitaTotal = 0;
    let despesaTotal = 0;
    let saldoDisponivel = 0;
    let dividaCartao = 0;

    transacoes.forEach(t => {
      if (t.data <= todayStr) {
        if (t.tipo === 'receita') receitaTotal += t.valor;
        else receitaTotal -= t.valor; // Wait, let's accumulate expenses separately
      }
    });

    // Let's recalculate accurately based on transaction history
    let recSum = 0;
    let desSum = 0;
    transacoes.forEach(t => {
      // Let's filter accurate baseline
      const todayStr = new Date().toISOString().split('T')[0];
      if (t.data <= todayStr) {
        if (t.tipo === 'receita') recSum += t.valor;
        else desSum += t.valor;
      }
    });

    contas.forEach(c => {
      if (c.tipo === 'cartao_credito') {
        if (c.saldo < 0) dividaCartao += Math.abs(c.saldo);
      } else {
        saldoDisponivel += c.saldo;
      }
    });

    let parcelasAVencer = 0;
    const currentRealMonth = new Date().toISOString().substring(0, 7);
    const creditCardIds = new Set(contas.filter(c => c.tipo === 'cartao_credito').map(c => c.id));

    transacoes.forEach(t => {
      if (creditCardIds.has(t.conta_id)) {
        if (t.tipo === 'despesa') {
          if (t.fatura_mes_ano && t.fatura_mes_ano > currentRealMonth) {
            parcelasAVencer += t.valor;
          }
        } else if (t.tipo === 'receita') {
          if (t.fatura_mes_ano && t.fatura_mes_ano > currentRealMonth) {
            parcelasAVencer -= t.valor;
          }
        }
      }
    });

    const netParcelasAVencer = Math.max(0, parcelasAVencer);

    let aReceber = 0;
    let aPagar = 0;
    emprestimos.forEach(l => {
      if (l.status === 'pendente') {
        if (l.tipo === 'a_receber') aReceber += l.valor;
        else aPagar += l.valor;
      }
    });

    return {
      saldoGeral: recSum - desSum,
      saldoDisponivel,
      dividaCartao,
      parcelasAVencer: netParcelasAVencer + aPagar,
      netParcelasAVencer,
      faturaAtualCartoes: Math.max(0, dividaCartao - netParcelasAVencer),
      saldoEmprestimos: aReceber - aPagar,
      totalAReceber: aReceber,
      totalAPagar: aPagar
    };
  }, [transacoes, contas, emprestimos]);

  // CSV Importer logic
  const handleCsvTextChange = (e) => {
    const text = e.target.value;
    setCsvText(text);
    parseCsv(text);
  };

  const parseCsv = (text) => {
    if (!text.trim()) {
      setParsedCsvRows([]);
      setCsvHeaders([]);
      return;
    }
    const lines = text.split('\n');
    if (lines.length === 0) return;
    const separator = lines[0].includes(';') ? ';' : ',';
    const headers = lines[0].split(separator).map(h => h.trim().replace(/"/g, ''));
    setCsvHeaders(headers);

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const cells = lines[i].split(separator).map(c => c.trim().replace(/"/g, ''));
      rows.push(cells);
    }
    setParsedCsvRows(rows);
    setCsvImportSuccess(null);

    // Auto-map headers
    const newMappings = {
      valor: -1,
      tipo: -1,
      data: -1,
      descricao: -1,
      conta: -1,
      categoria: -1,
      fatura_referencia: -1
    };

    headers.forEach((header, idx) => {
      const h = header.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
      if (h === 'data') newMappings.data = idx;
      else if (h === 'descricao' || h === 'desc' || h === 'detalhe') newMappings.descricao = idx;
      else if (h === 'valor' || h === 'quantia') newMappings.valor = idx;
      else if (h === 'conta' || h === 'cartao' || h === 'origem') newMappings.conta = idx;
      else if (h === 'categoria' || h === 'grupo') newMappings.categoria = idx;
      else if (h === 'tipo' || h === 'operacao') newMappings.tipo = idx;
      else if (h.includes('fatura') || h.includes('referencia')) newMappings.fatura_referencia = idx;
    });

    setMappings(newMappings);
  };

  const prefillSampleCsv = () => {
    const sample = `Data;Descricao;Valor;Conta;Categoria;Tipo
2026-05-20;Feira Organica Novo Prato;-45.80;PicPay (Carteira);Alimentação;despesa
2026-05-21;Salario Estagio;1200.00;PicPay (Carteira);Geral / Outros;receita
2026-05-22;Uber Centro;-34.20;Nubank (Crédito);Transporte;despesa
2026-05-22;Gasolina Ipiranga;-120.00;C6 Bank (Crédito);Transporte;despesa
2026-05-23;Divida Amigo Churrasco;150.00;Mercado Pago;Geral / Outros;receita
2026-05-24;Remedios Drogaria Nova;-50.00;Carrefour (Crédito);Saúde;despesa`;
    
    setCsvText(sample);
    setExpectedBalance('1100.00');
    parseCsv(sample);
    setMappings({
      valor: 2,
      tipo: 5,
      data: 0,
      descricao: 1,
      conta: 3,
      categoria: 4,
      fatura_referencia: -1
    });
    showToast('CSV de exemplo colado com sucesso!');
  };

  const csvValidation = useMemo(() => {
    if (parsedCsvRows.length === 0) return null;
    let totalReceitas = 0;
    let totalDespesas = 0;

    parsedCsvRows.forEach(row => {
      const valStr = row[mappings.valor];
      const rawVal = parseCsvAmount(valStr);
      if (isNaN(rawVal)) return;
      
      const typeStr = row[mappings.tipo]?.toLowerCase();
      const type = (typeStr && typeStr.includes('despesa')) ? 'despesa' :
                   (typeStr && typeStr.includes('receita')) ? 'receita' :
                   (rawVal < 0 ? 'despesa' : 'receita');
                   
      const absVal = Math.abs(rawVal);

      if (type === 'receita') totalReceitas += absVal;
      else totalDespesas += absVal;
    });

    const calculatedBalance = totalReceitas - totalDespesas;
    const expected = parseCsvAmount(expectedBalance);
    const diff = !isNaN(expected) ? Math.abs(calculatedBalance) - Math.abs(expected) : 0;
    const isValid = !isNaN(expected) && Math.abs(diff) < 0.01;

    return { totalReceitas, totalDespesas, calculatedBalance, isValid, diff, hasExpected: !isNaN(expected) };
  }, [parsedCsvRows, mappings, expectedBalance]);

  const handleImportCsvSubmit = async () => {
    if (parsedCsvRows.length === 0) return;
    showToast('Importando registros para o banco de dados...');

    try {
      let count = 0;
      for (const row of parsedCsvRows) {
        const valStr = row[mappings.valor];
        const rawVal = parseCsvAmount(valStr);
        if (isNaN(rawVal)) continue;

        const val = Math.abs(rawVal);
        const typeStr = row[mappings.tipo]?.toLowerCase();
        const type = (typeStr && typeStr.includes('despesa')) ? 'despesa' :
                     (typeStr && typeStr.includes('receita')) ? 'receita' :
                     (rawVal < 0 ? 'despesa' : 'receita');
        const desc = row[mappings.descricao] || 'Importação Planilha';
        const date = row[mappings.data] || new Date().toISOString().split('T')[0];

        const normalizeStr = (s) => {
          if (!s) return '';
          return s
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        };

        let accId;
        let acc = null;
        if (csvTargetAccountId) {
          accId = parseInt(csvTargetAccountId);
          acc = contas.find(c => c.id === accId) || null;
        } else {
          const accountName = row[mappings.conta];
          const accNameClean = normalizeStr(accountName);
          acc = accNameClean ? contas.find(c => {
            const cName = normalizeStr(c.nome);
            return cName === accNameClean || accNameClean.includes(cName) || cName.includes(accNameClean);
          }) : null;
          accId = acc ? acc.id : (contas[0]?.id || 1);
        }

        const isCard = acc ? acc.tipo === 'cartao_credito' : false;
        let faturaRef = null;

        if (mappings.fatura_referencia !== -1 && row[mappings.fatura_referencia]) {
          const cellVal = row[mappings.fatura_referencia].trim();
          if (cellVal.match(/^\d{4}-\d{2}/)) {
            faturaRef = cellVal.substring(0, 7);
          } else {
            faturaRef = cellVal;
          }
        } else if (isCard) {
          if (csvFaturaGlobal) {
            faturaRef = csvFaturaGlobal;
          } else if (date) {
            faturaRef = date.substring(0, 7);
          }
        }

        const categoryName = row[mappings.categoria];
        const catNameClean = normalizeStr(categoryName);
        let cat = catNameClean ? categorias.find(c => {
          const cName = normalizeStr(c.nome);
          return cName === catNameClean || catNameClean.includes(cName) || cName.includes(catNameClean);
        }) : null;
        let catId = cat ? cat.id : 8;

        let tag = 'Importado';
        const words = desc.split(' ');
        const potentialTags = words.filter(w => w.length > 2 && w[0] === w[0].toUpperCase());
        if (potentialTags.length > 0) tag = potentialTags[0];

        await fetch(`${API_BASE}/transacoes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            valor: val,
            tipo: type,
            data: date,
            categoria_id: catId,
            descricao: desc,
            conta_id: accId,
            tag: tag,
            fatura_mes_ano: faturaRef
          })
        });
        count++;
      }

      setCsvImportSuccess(true);
      showToast(`${count} transações importadas com sucesso!`);
      fetchDashboardData();
      triggerSyncSim();
      setCsvText('');
      setParsedCsvRows([]);
      setCsvTargetAccountId('');
    } catch (err) {
      showToast('Erro ao importar CSV.');
    }
  };

  // Monthly Cards & Loans Grid Helpers
  const [selectedGridYear, setSelectedGridYear] = useState(new Date().getFullYear());

  const monthsColumns = useMemo(() => [
    { key: `${selectedGridYear}-01`, label: 'JANEIRO' },
    { key: `${selectedGridYear}-02`, label: 'FEVEREIRO' },
    { key: `${selectedGridYear}-03`, label: 'MARÇO' },
    { key: `${selectedGridYear}-04`, label: 'ABRIL' },
    { key: `${selectedGridYear}-05`, label: 'MAIO' },
    { key: `${selectedGridYear}-06`, label: 'JUNHO' },
    { key: `${selectedGridYear}-07`, label: 'JULHO' },
    { key: `${selectedGridYear}-08`, label: 'AGOSTO' },
    { key: `${selectedGridYear}-09`, label: 'SETEMBRO' },
    { key: `${selectedGridYear}-10`, label: 'OUTUBRO' },
    { key: `${selectedGridYear}-11`, label: 'NOVEMBRO' },
    { key: `${selectedGridYear}-12`, label: 'DEZEMBRO' }
  ], [selectedGridYear]);

  const getLoanSumForMonth = useCallback((monthKey) => {
    return emprestimos.reduce((sum, l) => {
      if (!l.data) return sum;
      
      const startMonthStr = l.data.substring(0, 7);
      const startYear = parseInt(startMonthStr.substring(0, 4));
      const startMonth = parseInt(startMonthStr.substring(5, 7));
      const targetYear = parseInt(monthKey.substring(0, 4));
      const targetMonth = parseInt(monthKey.substring(5, 7));
      
      const monthsDiff = (targetYear - startYear) * 12 + (targetMonth - startMonth);
      
      const isAdvanced = !!l.tipo_amortizacao;
      const term = l.prazo_meses || 1;
      
      if (monthsDiff >= 0 && monthsDiff < term) {
        if (isAdvanced) {
          const schedule = calculateAmortization(
            l.valor_principal || l.valor, 
            l.taxa_juros_mensal || 0, 
            term, 
            l.tipo_amortizacao, 
            l.iof_financiado || 0, 
            l.seguro_prestamista || 0
          );
          
          if (schedule && schedule[monthsDiff]) {
            return sum + schedule[monthsDiff].installment;
          }
        } else {
          if (monthsDiff === 0) {
            return sum + parseFloat(l.valor || 0);
          }
        }
      }
      return sum;
    }, 0);
  }, [emprestimos, calculateAmortization]);

  const getCardSumForMonth = useCallback((cardId, monthKey) => {
    return transacoes
      .filter(t => parseInt(t.conta_id) === parseInt(cardId) && t.fatura_mes_ano === monthKey && t.tipo === 'despesa')
      .reduce((sum, t) => {
        const num = parseFloat(t.valor);
        return sum + (isNaN(num) ? 0 : num);
      }, 0);
  }, [transacoes]);

  const formatGridValue = useCallback((val) => {
    const num = parseFloat(val);
    if (isNaN(num) || num === 0) return '0,00';
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }, []);

  // Search & filtering
  const uniqueFaturas = useMemo(() => {
    const set = new Set();
    transacoes.forEach(t => {
      if (t.fatura_mes_ano) set.add(t.fatura_mes_ano);
    });
    return Array.from(set).sort();
  }, [transacoes]);

  const filteredTransactions = useMemo(() => {
    return transacoes
      .filter(t => {
        const matchesSearch = t.descricao.toLowerCase().includes(searchTerm.toLowerCase()) || 
                              (t.tag && t.tag.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesCategory = filterCategory ? t.categoria_id === parseInt(filterCategory) : true;
        const matchesAccount = filterAccount ? t.conta_id === parseInt(filterAccount) : true;
        const matchesType = filterType ? t.tipo === filterType : true;
        const matchesFatura = filterFatura ? t.fatura_mes_ano === filterFatura : true;
        const matchesMonth = filterMonth 
          ? (t.fatura_mes_ano === filterMonth || (!t.fatura_mes_ano && t.data && t.data.startsWith(filterMonth))) 
          : true;
        return matchesSearch && matchesCategory && matchesAccount && matchesType && matchesFatura && matchesMonth;
      })
      .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  }, [transacoes, searchTerm, filterCategory, filterAccount, filterType, filterFatura, filterMonth]);

  const categoryExpenses = useMemo(() => {
    const map = {};
    categorias.forEach(c => {
      map[c.id] = { nome: c.nome, valor: 0, cor: c.cor };
    });

    transacoes.forEach(t => {
      if (t.tipo === 'despesa') {
        // Verificar se pertence ao ano selecionado no grid do Dashboard
        const anoRef = t.fatura_mes_ano ? t.fatura_mes_ano.substring(0, 4) : (t.data ? t.data.substring(0, 4) : null);
        if (anoRef === selectedGridYear.toString()) {
          const catId = t.categoria_id || 8;
          if (map[catId]) {
            map[catId].valor += t.valor;
          } else {
            map[catId] = { nome: 'Geral', valor: t.valor, cor: '#A6A7AB' };
          }
        }
      }
    });
    return Object.values(map).filter(item => item.valor > 0);
  }, [transacoes, categorias, selectedGridYear]);

  const getCategoryColor = (catId) => {
    const cat = categorias.find(c => c.id === catId);
    return cat ? cat.cor : '#A6A7AB';
  };

  const getCategoryName = (catId) => {
    const cat = categorias.find(c => c.id === catId);
    return cat ? cat.nome : 'Geral';
  };

  const getCategoryIcon = (catId) => {
    const cat = categorias.find(c => c.id === catId);
    if (!cat || !IconMap[cat.icone]) return HelpCircle;
    return IconMap[cat.icone];
  };

  const getAccountName = (accId) => {
    const acc = contas.find(c => c.id === accId);
    return acc ? acc.nome : 'Conta';
  };

  return (
    <div className="app-container">
      {/* Toast */}
      {toastMessage && (
        <div className="toast">
          <Check size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <header className="app-header">
        <div className="brand-section">
          <div className="logo-icon">FI</div>
          <div>
            <h1 className="brand-title">FinanceYear</h1>
            <p className="brand-subtitle">GESTOR DE PROPÓSITOS FINANCEIROS</p>
          </div>
        </div>

        {/* Dynamic Controls: SQLite status & offline toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Offline simulator switch */}
          <button 
            onClick={() => setSimulateOffline(!simulateOffline)}
            className="panel-action"
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px',
              border: simulateOffline ? '1px solid var(--danger)' : '1px solid var(--success)',
              background: simulateOffline ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)'
            }}
          >
            {simulateOffline ? <WifiOff size={14} style={{ color: 'var(--danger)' }} /> : <Wifi size={14} style={{ color: 'var(--success)' }} />}
            <span>{simulateOffline ? 'Simulando Offline' : 'Rede Conectada'}</span>
          </button>

          {/* Sync indicator */}
          <div className="sync-indicator">
            <span className={`sync-dot ${syncStatus === 'syncing' ? 'syncing' : ''}`} />
            {syncStatus === 'local' && (simulateOffline ? 'Salvo Localmente (Fila)' : 'Sincronizado')}
            {syncStatus === 'syncing' && 'Gravando...'}
            {syncStatus === 'synced' && '✓ Sincronização concluída!'}
          </div>
        </div>
      </header>

      {/* Nav */}
      <nav className="app-nav">
        <button onClick={() => setActiveTab('dashboard')} className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}>Painel Geral</button>
        <button onClick={() => setActiveTab('transacoes')} className={`nav-tab ${activeTab === 'transacoes' ? 'active' : ''}`}>Transações</button>
        <button onClick={() => setActiveTab('contas')} className={`nav-tab ${activeTab === 'contas' ? 'active' : ''}`}>Contas & Cartões</button>
        <button onClick={() => setActiveTab('emprestimos')} className={`nav-tab ${activeTab === 'emprestimos' ? 'active' : ''}`}>Empréstimos</button>
        <button onClick={() => setActiveTab('csv')} className={`nav-tab ${activeTab === 'csv' ? 'active' : ''}`}>Importar Planilha</button>
      </nav>

      {/* Metrics Grid */}
      <section className="summary-grid">
        <div className="summary-card balance">
          <div className="card-icon-container"><Activity size={20} /></div>
          <p className="card-title">Saldo Geral</p>
          <h2 className="card-value">{formatCurrency(metrics.saldoGeral)}</h2>
          <p className="card-subtext">Histórico total acumulado</p>
        </div>

        <div className="summary-card available">
          <div className="card-icon-container"><Wallet size={20} /></div>
          <p className="card-title">Disponível Contas</p>
          <h2 className="card-value">{formatCurrency(metrics.saldoDisponivel)}</h2>
          <p className="card-subtext">Saldos de contas correntes</p>
        </div>

        <div className="summary-card pending-installments" style={{ background: 'linear-gradient(135deg, rgba(230, 126, 34, 0.1) 0%, rgba(230, 126, 34, 0.02) 100%)', border: '1px solid rgba(230, 126, 34, 0.2)' }}>
          <div className="card-icon-container" style={{ background: 'rgba(230, 126, 34, 0.15)', color: '#e67e22' }}><Calendar size={20} /></div>
          <p className="card-title">Parcelas a Vencer</p>
          <h2 className="card-value" style={{ color: '#e67e22' }}>{formatCurrency(metrics.parcelasAVencer)}</h2>
          <p className="card-subtext">Cartões: {formatCurrency(metrics.netParcelasAVencer)} • Empréstimos: {formatCurrency(metrics.totalAPagar)}</p>
        </div>

        <div className="summary-card loans">
          <div className="card-icon-container"><Users size={20} /></div>
          <p className="card-title">Saldo Empréstimos</p>
          <h2 className="card-value" style={{ color: metrics.saldoEmprestimos >= 0 ? 'var(--success)' : 'var(--danger)' }}>
            {formatCurrency(metrics.saldoEmprestimos)}
          </h2>
          <p className="card-subtext">Receber: {formatCurrency(metrics.totalAReceber)}</p>
        </div>
      </section>

      {loading ? (
        <div className="panel" style={{ textAlign: 'center', padding: '60px' }}>
          <RefreshCw size={32} className="sync-dot syncing" style={{ margin: '0 auto 12px' }} />
          <p>Conectando ao banco de dados local...</p>
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (() => {
            const creditCardsList = contas.filter(c => c.tipo === 'cartao_credito');
            const monthlyTotalsList = monthsColumns.map(m => {
              const loanVal = getLoanSumForMonth(m.key);
              const cardVal = creditCardsList.reduce((sum, card) => sum + getCardSumForMonth(card.id, m.key), 0);
              return loanVal + cardVal;
            });
            const maxMonthlyVal = Math.max(...monthlyTotalsList, 100);
            const xStepVal = (400 - 45 - 20) / 11;
            
            const linePoints = monthlyTotalsList.map((val, i) => ({
              x: 45 + i * xStepVal,
              y: 200 - (val / maxMonthlyVal) * 160
            }));

            let pathD = '';
            if (linePoints.length > 0) {
              pathD = `M ${linePoints[0].x} ${linePoints[0].y}`;
              for (let i = 0; i < linePoints.length - 1; i++) {
                const p0 = linePoints[i];
                const p1 = linePoints[i + 1];
                const cpX1 = p0.x + (p1.x - p0.x) / 2;
                const cpY1 = p0.y;
                const cpX2 = p0.x + (p1.x - p0.x) / 2;
                const cpY2 = p1.y;
                pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
              }
            }
            const areaD = linePoints.length > 0 ? `${pathD} L ${linePoints[linePoints.length - 1].x} 200 L ${linePoints[0].x} 200 Z` : '';

            const monthlyRevenues = monthsColumns.map(m => {
              return transacoes
                .filter(t => t.data && typeof t.data === 'string' && t.data.substring(0, 7) === m.key && t.tipo === 'receita')
                .reduce((sum, t) => sum + parseFloat(t.valor || 0), 0);
            });
            const monthlyExpenses = monthlyTotalsList;
            const maxComboVal = Math.max(...monthlyRevenues, ...monthlyExpenses, 100);

            return (
              <div className="dashboard-layout">
                {/* 1. Evolução Mensal de Cartões & Empréstimos (Line Chart - 1.7fr slot) */}
                <div className="panel">
                  <div className="panel-header">
                    <h3 className="panel-title"><TrendingUp size={18} /> Evolução de Cartões & Empréstimos</h3>
                  </div>
                  <div className="chart-box">
                    <svg viewBox="0 0 400 240" className="chart-svg">
                      <defs>
                        <linearGradient id="area-gradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.25" />
                          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                        </linearGradient>
                        <linearGradient id="line-gradient" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="var(--accent)" />
                          <stop offset="100%" stopColor="var(--info)" />
                        </linearGradient>
                        <filter id="shadow-glow" x="-10%" y="-10%" width="120%" height="120%">
                          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="var(--accent)" floodOpacity="0.2" />
                        </filter>
                      </defs>

                      {/* Grid Lines */}
                      <line x1="45" y1="40" x2="380" y2="40" stroke="var(--glass-border)" strokeWidth="0.5" strokeDasharray="4 4" />
                      <line x1="45" y1="120" x2="380" y2="120" stroke="var(--glass-border)" strokeWidth="0.5" strokeDasharray="4 4" />
                      <line x1="45" y1="200" x2="380" y2="200" stroke="var(--glass-border)" strokeWidth="1" />

                      {/* Axis Labels (Y) */}
                      <text x="38" y="44" fill="var(--text-secondary)" fontSize="8" fontWeight="600" textAnchor="end">{formatCurrency(maxMonthlyVal).replace('R$', '').trim().split(',')[0]}</text>
                      <text x="38" y="124" fill="var(--text-secondary)" fontSize="8" fontWeight="600" textAnchor="end">{formatCurrency(maxMonthlyVal / 2).replace('R$', '').trim().split(',')[0]}</text>
                      <text x="38" y="204" fill="var(--text-secondary)" fontSize="8" fontWeight="600" textAnchor="end">0</text>

                      {/* Path & Area */}
                      {monthlyTotalsList.some(v => v > 0) ? (
                        <>
                          <path d={areaD} fill="url(#area-gradient)" />
                          <path d={pathD} fill="none" stroke="url(#line-gradient)" strokeWidth="3" filter="url(#shadow-glow)" />
                        </>
                      ) : (
                        <text x="210" y="110" fill="var(--text-secondary)" fontSize="10" fontWeight="600" textAnchor="middle">Nenhum gasto registrado no ano</text>
                      )}

                      {/* Circles & Tooltips */}
                      {monthlyTotalsList.map((val, i) => {
                        const cx = 45 + i * xStepVal;
                        const cy = 200 - (val / maxMonthlyVal) * 160;
                        const label = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][i];
                        
                        return (
                          <g key={i}>
                            {val > 0 && (
                              <>
                                <circle cx={cx} cy={cy} r="4" fill="var(--accent)" stroke="white" strokeWidth="1.5" />
                                <g>
                                  <rect 
                                    x={cx - 16} 
                                    y={cy - 16} 
                                    width="32" 
                                    height="9" 
                                    rx="2.5" 
                                    fill="rgba(0, 0, 0, 0.65)" 
                                  />
                                  <text x={cx} y={cy - 9} fill="white" fontSize="6.5" fontWeight="900" textAnchor="middle">
                                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val)}
                                  </text>
                                </g>
                              </>
                            )}
                            <text x={cx} y="220" fill="var(--text-secondary)" fontSize="8" fontWeight="700" textAnchor="middle">{label}</text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                {/* 2. Gastos por Categoria (Refactored into premium Horizontal Bar List to solve overlap) */}
                <div className="panel">
                  <div className="panel-header">
                    <h3 className="panel-title"><TrendingUp size={18} /> Gastos por Categoria</h3>
                  </div>
                  <div className="chart-box" style={{ width: '100%', minHeight: '200px', justifyContent: 'flex-start', alignItems: 'stretch', padding: '10px 16px', overflowY: 'auto', maxHeight: '250px' }}>
                    {categoryExpenses.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
                        {categoryExpenses
                          .sort((a, b) => b.valor - a.valor)
                          .map((c, i) => {
                            const maxVal = Math.max(...categoryExpenses.map(x => x.valor), 1);
                            const percent = Math.round((c.valor / maxVal) * 100);
                            
                            return (
                              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                                  <span style={{ fontWeight: '600', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', backgroundColor: c.cor }} />
                                    {c.nome}
                                  </span>
                                  <span style={{ fontWeight: '700', color: 'white' }}>
                                    {formatCurrency(c.valor)} <span style={{ fontSize: '10px', fontWeight: '500', color: 'var(--text-muted)' }}>({percent}%)</span>
                                  </span>
                                </div>
                                <div style={{ width: '100%', height: '8px', background: 'rgba(255,255,255,0.03)', borderRadius: '4px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.04)' }}>
                                  <div 
                                    style={{ 
                                      width: `${percent}%`, 
                                      height: '100%', 
                                      borderRadius: '4px', 
                                      background: `linear-gradient(90deg, ${c.cor} 0%, ${c.cor}aa 100%)`,
                                      boxShadow: `0 0 8px ${c.cor}66`,
                                      transition: 'width 0.3s ease'
                                    }} 
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <p className="empty-state" style={{ margin: 'auto', color: 'var(--text-secondary)' }}>Lance despesas para gerar o gráfico.</p>
                    )}
                  </div>
                </div>

                {/* 2.5. Comparativo Receitas vs Despesas (Combo/Combination spline chart - Full Width) */}
                {(() => {
                  const comboPoints = monthsColumns.map((m, i) => {
                    const xComboStep = (800 - 60 - 30) / 11;
                    const cx = 60 + i * xComboStep;
                    const revVal = monthlyRevenues[i];
                    const expVal = monthlyExpenses[i];
                    
                    const revH = (revVal / maxComboVal) * 150;
                    const expY = 200 - (expVal / maxComboVal) * 150;
                    
                    return {
                      x: cx,
                      revH,
                      expY,
                      revVal,
                      expVal
                    };
                  });

                  // Generate Bezier curve path for Despesas
                  let despesaCurvePath = '';
                  if (comboPoints.length > 0) {
                    despesaCurvePath = `M ${comboPoints[0].x} ${comboPoints[0].expY}`;
                    for (let i = 0; i < comboPoints.length - 1; i++) {
                      const p0 = comboPoints[i];
                      const p1 = comboPoints[i + 1];
                      const cpX1 = p0.x + (p1.x - p0.x) / 2;
                      const cpY1 = p0.expY;
                      const cpX2 = p0.x + (p1.x - p0.x) / 2;
                      const cpY2 = p1.expY;
                      despesaCurvePath += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.expY}`;
                    }
                  }

                  return (
                    <div className="panel" style={{ gridColumn: '1 / -1' }}>
                      <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3 className="panel-title"><TrendingUp size={18} /> Comparativo Receita vs Despesa (Mensal)</h3>
                        <div style={{ display: 'flex', gap: '16px', fontSize: '12px', fontWeight: '700' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#2ecc71' }}>
                            <span style={{ display: 'inline-block', width: '10px', height: '10px', background: 'rgba(46, 204, 113, 0.15)', border: '1.5px solid #2ecc71', borderRadius: '2px' }} />
                            Receitas
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ff6b6b' }}>
                            <span style={{ display: 'inline-block', width: '12px', height: '2px', background: '#ff6b6b', borderRadius: '1px' }} />
                            Despesas
                          </span>
                        </div>
                      </div>
                      <div className="chart-box" style={{ padding: '10px 0' }}>
                        <svg viewBox="0 0 800 240" className="chart-svg">
                          <defs>
                            <filter id="combo-shadow" x="-5%" y="-5%" width="110%" height="110%">
                              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.1" />
                            </filter>
                          </defs>

                          {/* Thin grid lines */}
                          <line x1="60" y1="40" x2="770" y2="40" stroke="var(--glass-border)" strokeWidth="0.5" strokeDasharray="4 4" />
                          <line x1="60" y1="120" x2="770" y2="120" stroke="var(--glass-border)" strokeWidth="0.5" strokeDasharray="4 4" />
                          <line x1="60" y1="200" x2="770" y2="200" stroke="var(--glass-border)" strokeWidth="1" />

                          {/* Y-axis Labels */}
                          <text x="52" y="44" fill="var(--text-secondary)" fontSize="9" fontWeight="600" textAnchor="end">{formatCurrency(maxComboVal).replace('R$', '').trim().split(',')[0]}</text>
                          <text x="52" y="124" fill="var(--text-secondary)" fontSize="9" fontWeight="600" textAnchor="end">{formatCurrency(maxComboVal / 2).replace('R$', '').trim().split(',')[0]}</text>
                          <text x="52" y="204" fill="var(--text-secondary)" fontSize="9" fontWeight="600" textAnchor="end">0</text>

                          {/* 1. Receitas (Columns/Bars) */}
                          {comboPoints.map((p, i) => {
                            const label = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][i];
                            return (
                              <g key={i}>
                                {p.revVal > 0 && (
                                  <>
                                    <rect 
                                      x={p.x - 12} 
                                      y={200 - p.revH} 
                                      width="24" 
                                      height={p.revH} 
                                      rx="4" 
                                      fill="rgba(46, 204, 113, 0.12)" 
                                      stroke="#2ecc71" 
                                      strokeWidth="1.5" 
                                      filter="url(#combo-shadow)" 
                                    />
                                    <text x={p.x} y="192" fill="#2ecc71" fontSize="8" fontWeight="900" textAnchor="middle">
                                      {p.revVal >= 1000 ? `${(p.revVal / 1000).toFixed(1)}k` : Math.round(p.revVal)}
                                    </text>
                                  </>
                                )}
                                <text x={p.x} y="222" fill="var(--text-secondary)" fontSize="9" fontWeight="700" textAnchor="middle">{label}</text>
                              </g>
                            );
                          })}

                          {/* 2. Despesas (Smooth Bezier Line Spline) */}
                          {monthlyExpenses.some(v => v > 0) && (
                            <>
                              <path 
                                d={despesaCurvePath} 
                                fill="none" 
                                stroke="#ff6b6b" 
                                strokeWidth="3.5" 
                                strokeLinecap="round"
                                filter="url(#combo-shadow)" 
                              />
                              {/* Circle Markers & Text Labels for Despesas */}
                              {comboPoints.map((p, i) => {
                                if (p.expVal <= 0) return null;
                                return (
                                  <g key={`marker-${i}`}>
                                    <circle cx={p.x} cy={p.expY} r="4.5" fill="#ff6b6b" stroke="white" strokeWidth="2" />
                                    <g>
                                      <rect 
                                        x={p.x - 16} 
                                        y={p.expY - 17} 
                                        width="32" 
                                        height="9" 
                                        rx="2.5" 
                                        fill="rgba(0, 0, 0, 0.65)" 
                                      />
                                      <text x={p.x} y={p.expY - 10} fill="white" fontSize="6.5" fontWeight="900" textAnchor="middle">
                                        {p.expVal >= 1000 ? `${(p.expVal / 1000).toFixed(1)}k` : Math.round(p.expVal)}
                                      </text>
                                    </g>
                                  </g>
                                );
                              })}
                            </>
                          )}
                        </svg>
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Visão Mensal de Cartões & Empréstimos (Full Width) */}
                <div className="panel monthly-invoice-panel" style={{ gridColumn: '1 / -1' }}>
                  <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                      <CreditCard size={18} /> Visão Mensal de Cartões & Empréstimos
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', opacity: 0.7, fontWeight: '600', color: 'white' }}>Ano de Referência:</span>
                      <select 
                        value={selectedGridYear} 
                        onChange={e => setSelectedGridYear(parseInt(e.target.value))} 
                        style={{ 
                          padding: '4px 12px', 
                          fontSize: '13px', 
                          borderRadius: '6px', 
                          background: 'rgba(255,255,255,0.08)', 
                          border: '1px solid rgba(255,255,255,0.1)', 
                          color: 'white',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          outline: 'none'
                        }}
                      >
                        {[2025, 2026, 2027, 2028, 2029, 2030].map(yr => (
                          <option key={yr} value={yr} style={{ background: '#1c1c1e', color: 'white' }}>{yr}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  
                  <div className="monthly-invoice-table-wrapper">
                    <table className="monthly-invoice-table">
                      <thead>
                        <tr>
                          <th>CARTÕES / OBRIGAÇÕES</th>
                          {monthsColumns.map(m => (
                            <th key={m.key} style={{ textAlign: 'right' }}>{m.label}</th>
                          ))}
                          <th style={{ textAlign: 'right' }} className="total-column">TOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Row 1: Empréstimos */}
                        <tr>
                          <td style={{ fontWeight: '700' }}>Empréstimos</td>
                          {monthsColumns.map(m => {
                            const val = getLoanSumForMonth(m.key);
                            return (
                              <td key={m.key} className={`cell-value ${val > 0 ? 'val-nonzero' : ''}`}>
                                {formatGridValue(val)}
                              </td>
                            );
                          })}
                          {/* Empréstimos Row Total */}
                          <td className="total-column">
                            {formatGridValue(monthsColumns.reduce((sum, m) => sum + getLoanSumForMonth(m.key), 0))}
                          </td>
                        </tr>

                        {/* Dynamic Rows: Credit Cards */}
                        {creditCardsList.map(card => {
                          const displayName = (card.nome || '').replace(/\s*\(Crédito\)\s*/i, '').replace(/\s*\(Cartão\)\s*/i, '');
                          const cardRowTotal = monthsColumns.reduce((sum, m) => sum + getCardSumForMonth(card.id, m.key), 0);
                          
                          return (
                            <tr key={card.id}>
                              <td style={{ fontWeight: '700' }}>{displayName}</td>
                              {monthsColumns.map(m => {
                                const val = getCardSumForMonth(card.id, m.key);
                                return (
                                  <td key={m.key} className={`cell-value ${val > 0 ? 'val-nonzero' : ''}`}>
                                    {formatGridValue(val)}
                                  </td>
                                );
                              })}
                              {/* Card Row Total */}
                              <td className="total-column">
                                {formatGridValue(cardRowTotal)}
                              </td>
                            </tr>
                          );
                        })}

                        {/* Row: TOTAL MENSAL (Col totals) */}
                        <tr className="total-row">
                          <td style={{ fontWeight: '800' }}>TOTAL MENSAL</td>
                          {monthsColumns.map(m => {
                            const colTotal = getLoanSumForMonth(m.key) + creditCardsList.reduce((sum, card) => sum + getCardSumForMonth(card.id, m.key), 0);
                            return (
                              <td key={m.key} className={`cell-value ${colTotal > 0 ? 'val-nonzero' : ''}`}>
                                {formatGridValue(colTotal)}
                              </td>
                            );
                          })}
                          {/* Grand Total */}
                          <td className="grand-total">
                            {formatGridValue(
                              monthsColumns.reduce((sum, m) => {
                                return sum + getLoanSumForMonth(m.key) + creditCardsList.reduce((cSum, card) => cSum + getCardSumForMonth(card.id, m.key), 0);
                              }, 0)
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. Limites de Cartões (Full Width bottom row) */}
                <div className="panel" style={{ gridColumn: '1 / -1' }}>
                  <div className="panel-header">
                    <h3 className="panel-title"><CreditCard size={18} /> Limites de Cartões</h3>
                  </div>
                  
                  <div className="cards-progress-container" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                    {creditCardsList.map(card => {
                      const currentRealMonth = new Date().toISOString().substring(0, 7);
                      let cardParcelasAVencer = 0;

                      transacoes.forEach(t => {
                        if (t.conta_id === card.id) {
                          const isFuture = t.fatura_mes_ano && t.fatura_mes_ano > currentRealMonth;
                          const tVal = t.tipo === 'despesa' ? t.valor : -t.valor;
                          if (isFuture) {
                            cardParcelasAVencer += tVal;
                          }
                        }
                      });

                      cardParcelasAVencer = Math.max(0, cardParcelasAVencer);
                      const totalConsumido = Math.abs(card.saldo);
                      const cardFaturaAtual = Math.max(0, totalConsumido - cardParcelasAVencer);
                      
                      const percentAtual = Math.min(100, Math.round((cardFaturaAtual / card.limite) * 100)) || 0;
                      const percentFuturo = Math.min(100 - percentAtual, Math.round((cardParcelasAVencer / card.limite) * 100)) || 0;
                      const percentTotal = Math.min(100, Math.round((totalConsumido / card.limite) * 100)) || 0;
                      const disponivel = Math.max(0, card.limite - totalConsumido);
                      
                      return (
                        <div key={card.id} className="card-progress-item" style={{ background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: '16px', border: '1px solid var(--glass-border)' }}>
                          <div className="card-progress-header">
                            <span className="card-badge">
                              <span className="card-dot" style={{ backgroundColor: card.cor }} />
                              {card.nome}
                            </span>
                            <span className="card-limit-info">Limite: {formatCurrency(card.limite)}</span>
                          </div>

                          <div className="card-progress-bar-bg" style={{ display: 'flex', overflow: 'hidden', height: '8px', borderRadius: '4px', background: 'rgba(255,255,255,0.04)', marginBottom: '12px' }}>
                            <div 
                              title={`Fatura Atual: ${percentAtual}%`}
                              style={{ 
                                width: `${percentAtual}%`, 
                                backgroundColor: card.cor,
                                height: '100%',
                                transition: 'width 0.3s ease'
                              }} 
                            />
                            <div 
                              title={`A Vencer: ${percentFuturo}%`}
                              style={{ 
                                width: `${percentFuturo}%`, 
                                backgroundColor: '#e67e22',
                                height: '100%',
                                transition: 'width 0.3s ease'
                              }} 
                            />
                          </div>

                          <div className="card-progress-details" style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                              <span style={{ color: 'var(--text-secondary)' }}>Fatura Atual ({percentAtual}%):</span>
                              <span style={{ fontWeight: 'bold', color: 'white' }}>{formatCurrency(cardFaturaAtual)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                              <span style={{ color: 'var(--text-secondary)' }}>Futuro a Vencer ({percentFuturo}%):</span>
                              <span style={{ fontWeight: 'bold', color: '#e67e22' }}>{formatCurrency(cardParcelasAVencer)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '5px', marginTop: '3px', fontWeight: 'bold' }}>
                              <span>Total Consumido ({percentTotal}%):</span>
                              <span style={{ color: percentTotal > 85 ? 'var(--danger)' : 'white' }}>{formatCurrency(totalConsumido)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--success)', marginTop: '2px' }}>
                              <span>Limite Disponível:</span>
                              <span style={{ fontWeight: 'bold' }}>{formatCurrency(disponivel)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'transacoes' && (
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title"><FileText size={18} /> Transações Registradas</h3>
                <button onClick={() => setShowAddModal(true)} className="panel-action">+ Lançar Transação</button>
              </div>

              {/* Filters */}
              <div className="search-bar-container">
                <div className="search-input text-input" style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                  <Search size={16} className="text-muted" />
                  <input 
                    type="text" 
                    placeholder="Buscar por descrição ou tag..." 
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: 'white', outline: 'none', width: '100%' }}
                  />
                </div>

                <select className="select-control filter-select" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
                  <option value="">Categorias</option>
                  {categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>

                <select className="select-control filter-select" value={filterAccount} onChange={e => setFilterAccount(e.target.value)}>
                  <option value="">Contas</option>
                  {contas.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>

                <select className="select-control filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
                  <option value="">Tipo</option>
                  <option value="receita">Receitas</option>
                  <option value="despesa">Despesas</option>
                </select>

                <input 
                  type="month" 
                  className="select-control filter-select" 
                  value={filterMonth} 
                  onChange={e => setFilterMonth(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                />

                {uniqueFaturas.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <select className="select-control filter-select" value={filterFatura} onChange={e => setFilterFatura(e.target.value)}>
                      <option value="">Todas as Faturas</option>
                      {uniqueFaturas.map(fat => {
                        const [yr, mn] = fat.split('-');
                        const months = [
                          'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
                          'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
                        ];
                        const label = `${months[parseInt(mn, 10) - 1]}/${yr}`;
                        return <option key={fat} value={fat}>Fatura {label}</option>;
                      })}
                    </select>

                    {filterFatura && (
                      <>
                        <button 
                          type="button" 
                          onClick={() => payFatura(filterFatura)} 
                          className="btn-success" 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '6px', 
                            padding: '8px 12px', 
                            fontSize: '13px', 
                            fontWeight: '700',
                            borderRadius: '8px', 
                            background: 'rgba(46, 204, 113, 0.15)',
                            border: '1.5px solid #2ecc71',
                            color: '#2ecc71',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease-out'
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = '#2ecc71';
                            e.currentTarget.style.color = 'white';
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = 'rgba(46, 204, 113, 0.15)';
                            e.currentTarget.style.color = '#2ecc71';
                          }}
                          title="Marcar todos os lançamentos desta fatura como pagos"
                        >
                          <Check size={14} /> Pagar Fatura
                        </button>

                        <button 
                          type="button" 
                          onClick={() => deleteFatura(filterFatura)} 
                          className="btn-danger" 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '6px', 
                            padding: '8px 12px', 
                            fontSize: '13px', 
                            fontWeight: '700',
                            borderRadius: '8px', 
                            background: 'rgba(255, 77, 77, 0.15)',
                            border: '1.5px solid #ff4d4d',
                            color: '#ff4d4d',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease-out'
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = '#ff4d4d';
                            e.currentTarget.style.color = 'white';
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = 'rgba(255, 77, 77, 0.15)';
                            e.currentTarget.style.color = '#ff4d4d';
                          }}
                          title="Excluir todos os lançamentos desta fatura"
                        >
                          <Trash2 size={14} /> Excluir Fatura
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Bulk Action Bar */}
              {selectedTransactions.length > 0 && (
                <div style={{ 
                  background: 'var(--panel-bg)', 
                  padding: '12px 16px', 
                  borderRadius: '8px', 
                  marginBottom: '16px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  border: '1px solid var(--primary)'
                }}>
                  <span style={{ fontSize: '14px', fontWeight: '500' }}>
                    {selectedTransactions.length} lançamento(s) selecionado(s)
                  </span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select 
                      className="select-control" 
                      value={bulkEditCategoryId} 
                      onChange={e => setBulkEditCategoryId(e.target.value)}
                      style={{ padding: '6px 10px', height: 'auto', fontSize: '13px' }}
                    >
                      <option value="">Alterar Categoria para...</option>
                      {categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </select>
                    <button 
                      onClick={handleBulkEditSubmit}
                      className="btn-primary" 
                      style={{ padding: '6px 12px', fontSize: '13px' }}
                      disabled={!bulkEditCategoryId}
                    >
                      Aplicar
                    </button>
                    <button 
                      onClick={() => setSelectedTransactions([])}
                      className="close-btn" 
                      style={{ marginLeft: '8px', padding: '6px' }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {/* Transactions List */}
              <div className="tx-list">
                {/* Select All Checkbox Header */}
                {filteredTransactions.length > 0 && (
                  <div style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid var(--border-color)' }}>
                    <input 
                      type="checkbox" 
                      checked={selectedTransactions.length === filteredTransactions.length && filteredTransactions.length > 0}
                      onChange={handleSelectAllTransactions}
                      style={{ cursor: 'pointer', accentColor: 'var(--primary)' }}
                    />
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Selecionar Todos ({filteredTransactions.length})</span>
                  </div>
                )}
                {filteredTransactions.map(tx => {
                  const Icon = getCategoryIcon(tx.categoria_id);
                  const color = getCategoryColor(tx.categoria_id);
                  
                  return (
                    <div key={tx.id} className="tx-row">
                      <div style={{ display: 'flex', alignItems: 'center', paddingRight: '12px' }}>
                        <input 
                          type="checkbox" 
                          checked={selectedTransactions.includes(tx.id)}
                          onChange={() => toggleSelectTransaction(tx.id)}
                          style={{ cursor: 'pointer', accentColor: 'var(--primary)' }}
                        />
                      </div>
                      <div className="tx-icon-wrapper" style={{ color: color, background: `${color}15` }}>
                        <Icon size={18} />
                      </div>
                      
                      <div className="tx-desc-cell">
                        <span className="tx-desc">{tx.descricao}</span>
                        {tx.tag && <div className="tx-tags"><span className="tx-tag-badge">#{tx.tag}</span></div>}
                      </div>

                      <div className="tx-category-badge" style={{ backgroundColor: `${color}12`, color: color, border: `1px solid ${color}30` }}>
                        {getCategoryName(tx.categoria_id)}
                      </div>

                      <div className="tx-card-cell">
                        <span className="tx-card-label">{getAccountName(tx.conta_id)}</span>
                        {tx.fatura_mes_ano && (
                          <span style={{ 
                            display: 'block', 
                            fontSize: '10px', 
                            color: '#009ee3', 
                            marginTop: '2px', 
                            fontWeight: '500' 
                          }}>
                            Fatura: {(() => {
                              const [yr, mn] = tx.fatura_mes_ano.split('-');
                              const months = [
                                'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
                                'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
                              ];
                              return `${months[parseInt(mn, 10) - 1]}/${yr}`;
                            })()}
                          </span>
                        )}
                      </div>

                      <div className="tx-date-cell">
                        <span className="tx-date">{formatDate(tx.data)}</span>
                      </div>

                      <div className={`tx-value ${tx.tipo}`}>
                        {tx.tipo === 'despesa' ? '-' : '+'}{formatCurrency(tx.valor)}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', marginLeft: '12px' }}>
                        {tx.paga === 1 || tx.paga === undefined ? (
                          <button 
                            onClick={() => toggleTransactionPaid(tx.id)} 
                            className="paid-toggle-btn paid"
                            title="Marcar como Pendente"
                            style={{
                              background: 'rgba(39, 174, 96, 0.12)',
                              color: '#2ecc71',
                              border: '1px solid rgba(39, 174, 96, 0.3)',
                              borderRadius: '20px',
                              padding: '4px 10px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: '600',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Check size={12} strokeWidth={3} /> Paga
                          </button>
                        ) : (
                          <button 
                            onClick={() => toggleTransactionPaid(tx.id)} 
                            className="paid-toggle-btn pending"
                            title="Marcar como Paga"
                            style={{
                              background: 'rgba(230, 126, 34, 0.12)',
                              color: '#e67e22',
                              border: '1px solid rgba(230, 126, 34, 0.3)',
                              borderRadius: '20px',
                              padding: '4px 10px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: '600',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <span style={{ display: 'inline-block', width: '6px', height: '6px', backgroundColor: '#e67e22', borderRadius: '50%' }}></span> Pendente
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', marginLeft: '10px' }}>
                        <button onClick={() => handleStartEditTransaction(tx)} className="close-btn" style={{ color: 'var(--text-secondary)' }} title="Editar Lançamento">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => deleteTransaction(tx.id)} className="close-btn" style={{ color: 'var(--danger)' }} title="Excluir Lançamento">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {filteredTransactions.length === 0 && <p className="empty-state">Nenhum registro localizado.</p>}
              </div>
            </div>
          )}

          {activeTab === 'contas' && (
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title"><Wallet size={18} /> Contas e Cartões Registrados</h3>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button onClick={() => setShowAccountModal(true)} className="panel-action">+ Nova Conta ou Cartão</button>
                  <button onClick={resetDatabase} className="reset-db-btn">Resetar Banco de Dados</button>
                </div>
              </div>

              {/* Contas Bancárias Section */}
              <div style={{ marginBottom: '32px' }}>
                <h4 style={{ margin: '0 0 16px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Wallet size={16} /> Contas Bancárias Correntes / Carteiras
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                  {contas.filter(c => c.tipo !== 'cartao_credito').map(c => (
                    <div key={c.id} className="card-progress-item" style={{ borderLeft: `4px solid ${c.cor}` }}>
                      <div className="card-progress-header">
                        <span className="card-badge"><Wallet size={16} />{c.nome}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button onClick={() => handleStartEditAccount(c)} className="close-btn" style={{ color: 'var(--text-secondary)' }} title="Editar Conta">
                            <Pencil size={12} />
                          </button>
                          <button onClick={() => handleClearAccountTransactions(c.id, c.nome)} className="close-btn" style={{ color: 'var(--text-secondary)', opacity: 0.7 }} title="Limpar Lançamentos desta Conta">
                            <RefreshCw size={12} />
                          </button>
                          <button onClick={() => handleDeleteAccount(c.id, c.nome)} className="close-btn" style={{ color: 'var(--danger)', opacity: 0.7 }} title="Excluir Conta Permanentemente">
                            <Trash2 size={12} />
                          </button>
                          <span className="tx-date">Conta Ativa</span>
                        </div>
                      </div>
                      <div style={{ margin: '14px 0' }}>
                        <p className="card-title">Saldo Disponível</p>
                        <h3 className="card-value" style={{ color: c.saldo < 0 ? 'var(--danger)' : 'var(--success)' }}>{formatCurrency(c.saldo)}</h3>
                      </div>
                    </div>
                  ))}
                  {contas.filter(c => c.tipo !== 'cartao_credito').length === 0 && (
                    <p className="empty-state">Nenhuma conta bancária cadastrada.</p>
                  )}
                </div>
              </div>

              {/* Cartões de Crédito Section */}
              <div>
                <h4 style={{ margin: '0 0 16px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CreditCard size={16} /> Cartões de Crédito Individuais
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                  {contas.filter(c => c.tipo === 'cartao_credito').map(c => {
                    const diaFechamento = c.dia_fechamento || 15;
                    const today = new Date();
                    let faturaMes = today.getMonth() + 1;
                    let faturaAno = today.getFullYear();
                    
                    if (today.getDate() > diaFechamento) {
                      faturaMes += 1;
                      if (faturaMes > 12) {
                        faturaMes = 1;
                        faturaAno += 1;
                      }
                    }
                    
                    const currentOpenFatura = `${faturaAno}-${String(faturaMes).padStart(2, '0')}`;
                    
                    let calculatedSpending = 0;
                    transacoes.filter(tx => tx.conta_id === c.id).forEach(tx => {
                      if (tx.fatura_mes_ano && tx.fatura_mes_ano >= currentOpenFatura) {
                        if (tx.tipo === 'despesa') {
                          calculatedSpending += tx.valor;
                        } else if (tx.tipo === 'receita') {
                          calculatedSpending -= tx.valor;
                        }
                      }
                    });
                    
                    const spending = Math.max(0, calculatedSpending);
                    const availableLimit = Math.max(0, c.limite - spending);
                    const percent = Math.min(100, Math.round((spending / c.limite) * 100)) || 0;

                    return (
                      <div key={c.id} className="card-progress-item" style={{ borderLeft: `4px solid ${c.cor}` }}>
                        <div className="card-progress-header">
                          <span className="card-badge"><CreditCard size={16} />{c.nome}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button onClick={() => handleStartEditAccount(c)} className="close-btn" style={{ color: 'var(--text-secondary)' }} title="Editar Cartão">
                              <Pencil size={12} />
                            </button>
                            <button onClick={() => handleClearAccountTransactions(c.id, c.nome)} className="close-btn" style={{ color: 'var(--text-secondary)', opacity: 0.7 }} title="Limpar Lançamentos deste Cartão">
                              <RefreshCw size={12} />
                            </button>
                            <button onClick={() => handleDeleteAccount(c.id, c.nome)} className="close-btn" style={{ color: 'var(--danger)', opacity: 0.7 }} title="Excluir Cartão Permanentemente">
                              <Trash2 size={12} />
                            </button>
                            <span className="tx-date">Crédito (Dia {diaFechamento})</span>
                          </div>
                        </div>
                        <div style={{ margin: '14px 0' }}>
                          <p className="card-title">Limite Disponível</p>
                          <h3 className="card-value" style={{ color: 'var(--success)' }}>{formatCurrency(availableLimit)}</h3>
                        </div>
                        <div style={{ margin: '14px 0', opacity: 0.8 }}>
                          <p className="card-title">Saldo Utilizado (Fatura {String(faturaMes).padStart(2, '0')}/{faturaAno} em diante)</p>
                          <h4 className="card-value" style={{ color: 'var(--danger)', fontSize: '14px' }}>{formatCurrency(spending)}</h4>
                        </div>
                        <div className="card-progress-bar-bg" style={{ margin: '10px 0' }}>
                          <div 
                            className="card-progress-fill" 
                            style={{ 
                              width: `${percent}%`, 
                              backgroundColor: percent > 85 ? 'var(--danger)' : c.cor 
                            }} 
                          />
                        </div>
                        <div className="card-progress-details" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '10px' }}>
                          <span>Limite Total: {formatCurrency(c.limite)}</span>
                          <span>Disponível: {formatCurrency(c.limite - spending)}</span>
                        </div>
                      </div>
                    );
                  })}
                  {contas.filter(c => c.tipo === 'cartao_credito').length === 0 && (
                    <p className="empty-state">Nenhum cartão de crédito cadastrado.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'emprestimos' && (() => {
            const simTotal = advPrincipal + advIOF + advSeguro;
            const simCET = calculateCET(advPrincipal, advJurosMensal, advPrazo, advIOF, advSeguro);
            const simSchedule = calculateAmortization(advPrincipal, advJurosMensal, advPrazo, advAmortType, advIOF, advSeguro);
            const simInstallmentVal = simSchedule.length > 0 ? simSchedule[0].installment : 0;
            const exceedsMargin = advIsConsignado && simInstallmentVal > (0.35 * advSalario);
            
            const selectedPortLoan = emprestimos.find(l => l.id === parseInt(portSelectedId));
            let portSavings = 0;
            let portOriginalTotal = 0;
            let portNewTotal = 0;
            let showPortAdvisor = false;
            
            if (selectedPortLoan && selectedPortLoan.prazo_meses) {
              showPortAdvisor = true;
              const nominalRate = selectedPortLoan.taxa_juros_mensal || 3.5;
              const term = selectedPortLoan.prazo_meses;
              const origPMT = selectedPortLoan.valor / term;
              const remainingMonths = term;
              
              portOriginalTotal = origPMT * remainingMonths;
              const newSchedule = calculateAmortization(selectedPortLoan.valor_principal || selectedPortLoan.valor, portNewRate, term, selectedPortLoan.tipo_amortizacao || 'price', selectedPortLoan.iof_financiado || 0, selectedPortLoan.seguro_prestamista || 0);
              const newPMT = newSchedule.length > 0 ? newSchedule[0].installment : 0;
              portNewTotal = newPMT * remainingMonths;
              portSavings = portOriginalTotal - portNewTotal;
            }

            return (
              <div className="panel">
                <div className="panel-header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 className="panel-title"><Handshake size={18} /> Módulo Avançado de Crédito e Contratos</h3>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '8px', flexWrap: 'wrap' }}>
                    <button 
                      onClick={() => setLoanSubTab('contratos')} 
                      className={`nav-tab ${loanSubTab === 'contratos' ? 'active' : ''}`}
                      style={{ fontSize: '13px', padding: '6px 12px' }}
                    >
                      Meus Contratos & Apólices
                    </button>
                    <button 
                      onClick={() => setLoanSubTab('simulador')} 
                      className={`nav-tab ${loanSubTab === 'simulador' ? 'active' : ''}`}
                      style={{ fontSize: '13px', padding: '6px 12px' }}
                    >
                      Simulador Price/SAC
                    </button>
                    <button 
                      onClick={() => setLoanSubTab('renegociacao')} 
                      className={`nav-tab ${loanSubTab === 'renegociacao' ? 'active' : ''}`}
                      style={{ fontSize: '13px', padding: '6px 12px' }}
                    >
                      Renegociar Dívidas
                    </button>
                    <button 
                      onClick={() => setLoanSubTab('portabilidade')} 
                      className={`nav-tab ${loanSubTab === 'portabilidade' ? 'active' : ''}`}
                      style={{ fontSize: '13px', padding: '6px 12px' }}
                    >
                      AI Trocador (Portabilidade)
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: '16px' }}>
                  {loanSubTab === 'contratos' && (
                    <div className="loans-list" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {emprestimos.map(loan => {
                        const parsedInsurance = loan.seguro_prestamista_apolice ? (typeof loan.seguro_prestamista_apolice === 'string' ? JSON.parse(loan.seguro_prestamista_apolice) : loan.seguro_prestamista_apolice) : null;
                        const parsedPIC = loan.capitalizacao_pic ? (typeof loan.capitalizacao_pic === 'string' ? JSON.parse(loan.capitalizacao_pic) : loan.capitalizacao_pic) : null;
                        const parsedReneg = loan.renegociacao_dividas_origem ? (typeof loan.renegociacao_dividas_origem === 'string' ? JSON.parse(loan.renegociacao_dividas_origem) : loan.renegociacao_dividas_origem) : null;
                        
                        const isAdvanced = !!loan.tipo_amortizacao;
                        const schedule = isAdvanced ? calculateAmortization(loan.valor_principal || loan.valor, loan.taxa_juros_mensal || 0, loan.prazo_meses || 1, loan.tipo_amortizacao || 'price', loan.iof_financiado || 0, loan.seguro_prestamista || 0) : [];
                        const totalJuros = isAdvanced ? schedule.reduce((sum, row) => sum + row.interest, 0) : 0;
                        const valorTotalDivida = isAdvanced ? ((loan.valor_principal || loan.valor) + (loan.iof_financiado || 0) + totalJuros) : loan.valor;
                        const computedCET = isAdvanced ? calculateCET(loan.valor_principal || loan.valor, loan.taxa_juros_mensal || 0, loan.prazo_meses || 1, loan.iof_financiado || 0, loan.seguro_prestamista || 0) : null;
                        
                        return (
                          <div key={loan.id} className="loan-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', opacity: loan.status === 'liquidado' ? 0.6 : 1, padding: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                <div className={`loan-avatar ${loan.tipo}`} style={{ width: '40px', height: '40px', fontSize: '18px' }}>
                                  {parsedPIC ? 'P' : (parsedReneg ? 'R' : 'E')}
                                </div>
                                <div>
                                  <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '700' }}>{loan.nome}</h4>
                                  <span className="card-subtext" style={{ fontSize: '12px' }}>
                                    {parsedPIC ? 'Título de Capitalização (PIC)' : (parsedReneg ? 'Renegociação de Dívidas' : 'Contrato de Crédito')}
                                  </span>
                                </div>
                              </div>
                              
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <span className={`loan-badge-type ${loan.tipo}`}>
                                  {loan.tipo === 'a_receber' ? 'A Receber' : 'A Pagar'}
                                </span>
                                <span className="tx-tag-badge" style={{ background: loan.status === 'liquidado' ? 'var(--success-glow)' : 'var(--warning-glow)', color: loan.status === 'liquidado' ? 'var(--success)' : 'var(--warning)', border: 'none', padding: '4px 10px', fontSize: '11px', fontWeight: 'bold' }}>
                                  {loan.status.toUpperCase()}
                                </span>
                              </div>
                            </div>

                            {isAdvanced && (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px', background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>Principal</span>
                                  <div style={{ fontWeight: '700', color: 'white', fontSize: '13px' }}>{formatCurrency(loan.valor_principal)}</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>IOF</span>
                                  <div style={{ fontWeight: '700', color: 'white', fontSize: '13px' }}>{formatCurrency(loan.iof_financiado)}</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>Seguro Prestamista</span>
                                  <div style={{ fontWeight: '700', color: 'white', fontSize: '13px' }}>{formatCurrency(loan.seguro_prestamista)}</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>Valor Total Dívida</span>
                                  <div style={{ fontWeight: '700', color: 'var(--accent)', fontSize: '13px' }}>{formatCurrency(valorTotalDivida)}</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>CET Mensal</span>
                                  <div style={{ fontWeight: '700', color: 'var(--success)', fontSize: '13px' }}>{computedCET ? `${computedCET.mensal.toFixed(2)}% a.m.` : 'N/A'}</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>Taxa Nominal</span>
                                  <div style={{ fontWeight: '700', color: 'white', fontSize: '13px' }}>{loan.taxa_juros_mensal}% a.m.</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>CET Anual</span>
                                  <div style={{ fontWeight: '700', color: 'var(--success)', fontSize: '13px' }}>{computedCET ? `${computedCET.anual.toFixed(2)}% a.a.` : 'N/A'}</div>
                                </div>
                                <div>
                                  <span className="card-title" style={{ fontSize: '10px' }}>Prazo</span>
                                  <div style={{ fontWeight: '700', color: 'white', fontSize: '13px' }}>{loan.prazo_meses} meses</div>
                                </div>
                              </div>
                            )}

                            {!isAdvanced && (
                              <div>
                                <span className="card-title">Valor</span>
                                <h3 className={`loan-amount ${loan.tipo}`} style={{ margin: 0 }}>{formatCurrency(loan.valor)}</h3>
                              </div>
                            )}

                            {loan.descricao && <p className="tx-date" style={{ margin: 0, fontSize: '13px', opacity: 0.8 }}>{loan.descricao}</p>}

                            {parsedReneg && (
                              <div style={{ fontSize: '12px', borderLeft: '3px solid var(--accent)', paddingLeft: '8px', margin: '4px 0' }}>
                                <span style={{ fontWeight: 'bold' }}>Dívidas Consolidadas Originais:</span>
                                <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px' }}>
                                  {parsedReneg.map((d, idx) => (
                                    <li key={idx}>{d.nome}: {formatCurrency(d.valor)}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {parsedInsurance && (
                              <div style={{ background: 'rgba(46, 204, 113, 0.05)', border: '1px solid rgba(46,204,113,0.15)', padding: '12px', borderRadius: '8px', fontSize: '12px' }}>
                                <div style={{ fontWeight: '700', color: '#2ecc71', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  🛡️ Seguro Prestamista Vinculado (Ativo)
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                                  <div><span style={{ opacity: 0.7 }}>Capital Segurado:</span> <strong style={{ color: 'white' }}>{formatCurrency(parsedInsurance.capitalSegurado)}</strong></div>
                                  <div><span style={{ opacity: 0.7 }}>Prêmio do Seguro:</span> <strong style={{ color: 'white' }}>{formatCurrency(parsedInsurance.premio)}</strong></div>
                                  <div><span style={{ opacity: 0.7 }}>Prazo de Vigência:</span> <strong style={{ color: 'white' }}>{parsedInsurance.vigencia} meses</strong></div>
                                </div>
                                <div style={{ marginTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '6px' }}>
                                  <span style={{ opacity: 0.7 }}>Coberturas Ativas: </span>
                                  {parsedInsurance.coberturas && parsedInsurance.coberturas.join(', ')}
                                </div>
                                <div style={{ fontSize: '10px', color: 'var(--warning)', marginTop: '4px' }}>
                                  💡 Carência: 30 dias para Perda de Emprego | Franquia: 15 dias de afastamento médico.
                                </div>
                              </div>
                            )}

                            {parsedPIC && (
                              <div style={{ background: 'rgba(230, 126, 34, 0.05)', border: '1px solid rgba(230,126,34,0.15)', padding: '12px', borderRadius: '8px', fontSize: '12px' }}>
                                <div style={{ fontWeight: '700', color: '#e67e22', marginBottom: '6px' }}>
                                  📈 PIC - Título de Capitalização
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', marginBottom: '8px' }}>
                                  <div><span style={{ opacity: 0.7 }}>Prazo Contratado:</span> <strong style={{ color: 'white' }}>48 meses</strong></div>
                                  <div><span style={{ opacity: 0.7 }}>Carência p/ Resgate:</span> <strong style={{ color: 'white' }}>12 meses</strong></div>
                                </div>
                                <span style={{ opacity: 0.7, fontWeight: '700' }}>Tabela de Resgate Progressivo:</span>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginTop: '4px', textAlign: 'center', fontSize: '10px' }}>
                                  <div style={{ background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '4px' }}>
                                    <div>&lt; 12m</div>
                                    <div style={{ color: 'var(--danger)', fontWeight: 'bold' }}>0% (Perda)</div>
                                  </div>
                                  <div style={{ background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '4px' }}>
                                    <div>12m - 24m</div>
                                    <div style={{ color: 'var(--warning)', fontWeight: 'bold' }}>50%</div>
                                  </div>
                                  <div style={{ background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '4px' }}>
                                    <div>24m - 36m</div>
                                    <div style={{ color: 'var(--warning)', fontWeight: 'bold' }}>75%</div>
                                  </div>
                                  <div style={{ background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '4px' }}>
                                    <div>48m (Fim)</div>
                                    <div style={{ color: 'var(--success)', fontWeight: 'bold' }}>100%</div>
                                  </div>
                                </div>
                              </div>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '12px', flexWrap: 'wrap', gap: '10px' }}>
                              <span className="loan-date" style={{ fontSize: '12px' }}>Contratado em: {formatDate(loan.data)}</span>
                              
                              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {isAdvanced && (
                                  <button 
                                    onClick={() => setAdvActiveScheduleId(advActiveScheduleId === loan.id ? null : loan.id)} 
                                    className="loan-btn-action"
                                    style={{ background: 'rgba(255,255,255,0.08)', color: 'white' }}
                                  >
                                    {advActiveScheduleId === loan.id ? 'Fechar Amortização' : 'Ver Amortização'}
                                  </button>
                                )}
                                {loan.status === 'pendente' && (
                                  <button onClick={() => {
                                    setSelectedLoanForInstallment(loan);
                                    const computedInst = isAdvanced && schedule.length > 0 ? schedule[0].installment.toFixed(2) : loan.valor.toFixed(2);
                                    setInstAmount(computedInst);
                                    setInstDesc(loan.tipo === 'a_pagar' ? `Pagamento Parcela Empréstimo: ${loan.nome}` : `Recebimento Parcela Empréstimo: ${loan.nome}`);
                                    setShowInstallmentModal(true);
                                  }} className="loan-btn-action" style={{ background: 'var(--accent)', color: 'white' }}>
                                    {loan.tipo === 'a_pagar' ? 'Lançar Pagamento' : 'Lançar Recebimento'}
                                  </button>
                                )}
                                {loan.status === 'pendente' && (
                                  <button onClick={() => settleLoan(loan.id)} className="loan-btn-action" style={{ background: 'rgba(46, 204, 113, 0.1)', color: '#2ecc71', border: '1px solid rgba(46, 204, 113, 0.2)' }}>
                                    Liquidar
                                  </button>
                                )}
                                <button 
                                  onClick={() => deleteLoan(loan.id)} 
                                  className="loan-btn-action"
                                  style={{ background: 'rgba(255, 77, 77, 0.1)', color: '#ff4d4d', border: '1px solid rgba(255, 77, 77, 0.2)' }}
                                >
                                  Excluir
                                </button>
                              </div>
                            </div>

                            {advActiveScheduleId === loan.id && (
                              <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '12px', overflowX: 'auto' }}>
                                <h5 style={{ margin: '0 0 10px 0', fontSize: '13px', color: 'white' }}>Planilha do Cronograma de Pagamentos</h5>
                                <table style={{ width: '100%', fontSize: '11px', textAlign: 'left', borderCollapse: 'collapse' }}>
                                  <thead>
                                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)' }}>
                                      <th style={{ padding: '6px' }}>Parcela</th>
                                      <th style={{ padding: '6px' }}>Prestação</th>
                                      <th style={{ padding: '6px' }}>Juros</th>
                                      <th style={{ padding: '6px' }}>Amortização</th>
                                      <th style={{ padding: '6px' }}>Saldo Devedor</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {schedule.map(row => (
                                      <tr key={row.month} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                                        <td style={{ padding: '6px', fontWeight: 'bold' }}>{row.month} / {loan.prazo_meses}</td>
                                        <td style={{ padding: '6px' }}>{formatCurrency(row.installment)}</td>
                                        <td style={{ padding: '6px', color: 'var(--danger)' }}>{formatCurrency(row.interest)}</td>
                                        <td style={{ padding: '6px', color: 'var(--success)' }}>{formatCurrency(row.amortization)}</td>
                                        <td style={{ padding: '6px' }}>{formatCurrency(row.endingBalance)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>

                                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', marginTop: '12px', border: '1px solid rgba(255,255,255,0.04)' }}>
                                  <h6 style={{ margin: '0 0 6px 0', color: 'white', fontSize: '12px' }}>⚡ Simulador de Liquidação Antecipada (Regra BC)</h6>
                                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                    <span style={{ fontSize: '11px', opacity: 0.8 }}>Desejo quitar as últimas parcelas. Quantas?</span>
                                    <select 
                                      id={`quit-count-${loan.id}`}
                                      className="select-control" 
                                      style={{ width: '80px', padding: '4px', fontSize: '11px', height: '30px' }}
                                      defaultValue="1"
                                      onChange={() => {
                                        const count = parseInt(document.getElementById(`quit-count-${loan.id}`).value);
                                        const instVal = schedule[0].installment;
                                        const results = calculateEarlyQuitDiscount(instVal, loan.taxa_juros_mensal || 3.5, count);
                                        document.getElementById(`quit-results-${loan.id}`).innerHTML = `
                                          <div>Valor Original: <del>${formatCurrency(instVal * count)}</del></div>
                                          <div>Valor com Desconto: <strong style="color:var(--success)">${formatCurrency(results.presentValue)}</strong></div>
                                          <div style="color:#2ecc71">Economia de Juros: <strong>${formatCurrency(results.discount)}</strong>!</div>
                                        `;
                                      }}
                                    >
                                      {Array.from({ length: loan.prazo_meses }, (_, i) => i + 1).map(n => (
                                        <option key={n} value={n}>{n}x</option>
                                      ))}
                                    </select>
                                  </div>
                                  <div 
                                    id={`quit-results-${loan.id}`} 
                                    style={{ fontSize: '11px', marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}
                                  >
                                    {(() => {
                                      const instVal = schedule[0].installment;
                                      const results = calculateEarlyQuitDiscount(instVal, loan.taxa_juros_mensal || 3.5, 1);
                                      return (
                                        <>
                                          <div>Valor Original: <del>{formatCurrency(instVal * 1)}</del></div>
                                          <div>Valor com Desconto: <strong style={{ color: 'var(--success)' }}>{formatCurrency(results.presentValue)}</strong></div>
                                          <div style={{ color: '#2ecc71' }}>Economia de Juros: <strong>{formatCurrency(results.discount)}</strong>!</div>
                                        </>
                                      );
                                    })()}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {emprestimos.length === 0 && (
                        <p className="empty-state">Nenhum empréstimo ou contrato ativo.</p>
                      )}
                    </div>
                  )}

                  {loanSubTab === 'simulador' && (
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 350px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ display: 'flex', gap: '12px' }}>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">Instituição / Contato</label>
                            <input type="text" className="text-input" placeholder="Ex: Banco Itaú" value={loanName} onChange={e => setLoanName(e.target.value)} />
                          </div>
                          <div className="form-group" style={{ width: '120px' }}>
                            <label className="form-label">Amortização</label>
                            <select className="select-control" value={advAmortType} onChange={e => setAdvAmortType(e.target.value)}>
                              <option value="price">PRICE</option>
                              <option value="sac">SAC</option>
                            </select>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">Valor Principal (R$)</label>
                            <input type="number" step="0.01" className="text-input" value={advPrincipal} onChange={e => setAdvPrincipal(parseFloat(e.target.value) || 0)} />
                          </div>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">Taxa Juros Nominal</label>
                            <input type="number" step="0.01" className="text-input" placeholder="Ex: 3.5 (% a.m.)" value={advJurosMensal} onChange={e => setAdvJurosMensal(parseFloat(e.target.value) || 0)} />
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">Prazo (Meses)</label>
                            <input type="number" className="text-input" value={advPrazo} onChange={e => setAdvPrazo(parseInt(e.target.value) || 0)} />
                          </div>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">IOF Financiado (R$)</label>
                            <input type="number" step="0.01" className="text-input" value={advIOF} onChange={e => setAdvIOF(parseFloat(e.target.value) || 0)} />
                          </div>
                        </div>

                        <div style={{ padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', cursor: 'pointer', color: 'white' }}>
                            <input type="checkbox" checked={advIsConsignado} onChange={e => setAdvIsConsignado(e.target.checked)} />
                            Crédito Consignado (Desconto em Folha)
                          </label>
                          {advIsConsignado && (
                            <div className="form-group" style={{ marginTop: '10px' }}>
                              <label className="form-label">Seu Salário / Benefício Líquido (R$)</label>
                              <input type="number" step="0.01" className="text-input" value={advSalario} onChange={e => setAdvSalario(parseFloat(e.target.value) || 0)} />
                              <span style={{ fontSize: '11px', opacity: 0.6 }}>O limite legal permitido da parcela é de 35%.</span>
                            </div>
                          )}
                        </div>

                        <div style={{ padding: '12px', background: 'rgba(46, 204, 113, 0.03)', borderRadius: '8px', border: '1px solid rgba(46,204,113,0.1)' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', cursor: 'pointer', color: '#2ecc71' }}>
                            <input type="checkbox" checked={advHasInsurance} onChange={e => setAdvHasInsurance(e.target.checked)} />
                            Vincular Seguro Prestamista (Apólice Vida)
                          </label>
                          {advHasInsurance && (
                            <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div className="form-group">
                                <label className="form-label">Prêmio do Seguro Financiado (R$)</label>
                                <input type="number" step="0.01" className="text-input" value={advSeguro} onChange={e => setAdvSeguro(parseFloat(e.target.value) || 0)} />
                              </div>
                              <div style={{ display: 'flex', gap: '10px' }}>
                                <div className="form-group" style={{ flex: 1 }}>
                                  <label className="form-label">Capital Segurado (R$)</label>
                                  <input type="number" step="0.01" className="text-input" value={advCapitalSegurado} onChange={e => setAdvCapitalSegurado(parseFloat(e.target.value) || 0)} />
                                </div>
                                <div className="form-group" style={{ flex: 1 }}>
                                  <label className="form-label">Vigência (Meses)</label>
                                  <input type="number" className="text-input" value={advVigenciaSeguro} onChange={e => setAdvVigenciaSeguro(parseInt(e.target.value) || 0)} />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="form-group" style={{ marginTop: '10px' }}>
                          <label className="form-label">Depositar Valor Recebido na Conta</label>
                          <select 
                            className="select-control" 
                            value={loanAccountId} 
                            onChange={e => setLoanAccountId(e.target.value)}
                            style={{ width: '100%' }}
                          >
                            <option value="">-- Não movimentar saldo (apenas simular) --</option>
                            {contas.filter(c => c.tipo !== 'cartao_credito').map(c => (
                              <option key={c.id} value={c.id}>{c.nome} (Saldo: {formatCurrency(c.saldo)})</option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group" style={{ marginTop: '10px' }}>
                          <label className="form-label">Data da 1ª Parcela / Primeiro Vencimento</label>
                          <input 
                            type="date" 
                            className="text-input" 
                            value={advFirstDueDate} 
                            onChange={e => setAdvFirstDueDate(e.target.value)} 
                            style={{ width: '100%' }}
                            required 
                          />
                          <span style={{ fontSize: '11px', opacity: 0.6 }}>
                            💡 Selecione o vencimento da primeira parcela (pré-preenchido para o próximo mês subsequente).
                          </span>
                        </div>

                        <div style={{ padding: '12px', background: 'rgba(230, 126, 34, 0.03)', borderRadius: '8px', border: '1px solid rgba(230,126,34,0.1)' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', cursor: 'pointer', color: '#e67e22' }}>
                            <input type="checkbox" checked={advHasPIC} onChange={e => setAdvHasPIC(e.target.checked)} />
                            Título de Capitalização (PIC)
                          </label>
                        </div>

                        <button 
                          onClick={async () => {
                            if (!loanName || advPrincipal <= 0 || advPrazo <= 0) {
                              showToast('Preencha o nome da Instituição, valor e prazo para salvar.');
                              return;
                            }
                            const payload = {
                              nome: loanName,
                              tipo: 'a_pagar',
                              valor: simTotal,
                              data: advFirstDueDate,
                              status: 'pendente',
                              descricao: `Contrato de empréstimo realizado via simulador. Principal: ${formatCurrency(advPrincipal)}.`,
                              tipo_amortizacao: advAmortType,
                              taxa_juros_mensal: advJurosMensal,
                              taxa_cet_mensal: simCET.anual,
                              prazo_meses: advPrazo,
                              iof_financiado: advIOF,
                              seguro_prestamista: advSeguro,
                              valor_principal: advPrincipal,
                              salario_beneficio: advIsConsignado ? advSalario : 0,
                              is_consignado: advIsConsignado ? 1 : 0,
                              seguro_prestamista_apolice: advHasInsurance ? {
                                capitalSegurado: advCapitalSegurado,
                                premio: advSeguro,
                                vigencia: advVigenciaSeguro,
                                coberturas: ['Morte', 'Invalidez Permanente', 'Perda Involuntária de Emprego']
                              } : null,
                              capitalizacao_pic: advHasPIC ? {
                                prazo: 48,
                                carencia: 12
                              } : null,
                              data_contratacao: new Date().toISOString().split('T')[0],
                              conta_id: loanAccountId ? parseInt(loanAccountId) : null
                            };
                            const ok = await handleCreateAdvancedLoan(payload);
                            if (ok) {
                              setLoanName('');
                              setLoanAccountId('');
                              setAdvFirstDueDate(getSubsequentMonthDateStr());
                              setLoanSubTab('contratos');
                            }
                          }}
                          className="btn-primary" 
                          style={{ padding: '10px' }}
                        >
                          Salvar Contrato no App
                        </button>
                      </div>

                      <div style={{ flex: '1 1 400px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                          <span className="card-subtext" style={{ fontSize: '13px' }}>Simulação Consolidada (Matemática BC)</span>
                          <h2 style={{ fontSize: '28px', color: 'white', margin: '8px 0' }}>{formatCurrency(simTotal)}</h2>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
                            <div>
                              <span style={{ fontSize: '11px', opacity: 0.6 }}>Prestação Inicial</span>
                              <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--accent)' }}>{formatCurrency(simInstallmentVal)}</div>
                            </div>
                            <div>
                              <span style={{ fontSize: '11px', opacity: 0.6 }}>CET Mensal / Anual</span>
                              <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--success)' }}>
                                {simCET.mensal.toFixed(2)}% / {simCET.anual.toFixed(2)}%
                              </div>
                            </div>
                          </div>

                          {advIsConsignado && (
                            <div style={{ marginTop: '14px', padding: '10px', borderRadius: '8px', background: exceedsMargin ? 'rgba(255,77,77,0.1)' : 'rgba(46,204,113,0.1)', border: exceedsMargin ? '1px solid #ff4d4d' : '1px solid #2ecc71', fontSize: '12px' }}>
                              <div><strong>Comprometimento da Margem:</strong> {(simInstallmentVal / advSalario * 100).toFixed(1)}% / 35%</div>
                              {exceedsMargin ? (
                                <div style={{ color: '#ff4d4d', fontWeight: 'bold', marginTop: '4px' }}>⚠️ ALERTA: A PARCELA EXCEDE A MARGEM MÁXIMA PERMITIDA (35%)!</div>
                              ) : (
                                <div style={{ color: '#2ecc71', fontWeight: 'bold', marginTop: '4px' }}>✅ Margem dentro do limite legal (Adequado).</div>
                              )}
                            </div>
                          )}
                        </div>

                        <div style={{ maxHeight: '350px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', padding: '8px' }}>
                          <h4 style={{ margin: '0 0 10px 0', fontSize: '13px', color: 'white' }}>Planilha do Fluxo de Parcelas</h4>
                          <table style={{ width: '100%', fontSize: '11px', textAlign: 'left', borderCollapse: 'collapse' }}>
                            <thead>
                              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)' }}>
                                <th style={{ padding: '6px' }}>Parcela</th>
                                <th style={{ padding: '6px' }}>Prestação</th>
                                <th style={{ padding: '6px' }}>Juros</th>
                                <th style={{ padding: '6px' }}>Amortização</th>
                                <th style={{ padding: '6px' }}>Saldo Devedor</th>
                              </tr>
                            </thead>
                            <tbody>
                              {simSchedule.map(row => (
                                <tr key={row.month} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                                  <td style={{ padding: '6px', fontWeight: 'bold' }}>{row.month} / {advPrazo}</td>
                                  <td style={{ padding: '6px' }}>{formatCurrency(row.installment)}</td>
                                  <td style={{ padding: '6px', color: 'var(--danger)' }}>{formatCurrency(row.interest)}</td>
                                  <td style={{ padding: '6px', color: 'var(--success)' }}>{formatCurrency(row.amortization)}</td>
                                  <td style={{ padding: '6px' }}>{formatCurrency(row.endingBalance)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}

                  {loanSubTab === 'renegociacao' && (
                    <form onSubmit={handleRenegotiationSubmit} style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 350px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <h4 style={{ margin: 0, color: 'white' }}>Selecione as Dívidas para Consolidar:</h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {contas.filter(c => c.tipo === 'cartao_credito' || c.saldo < 0).map(card => {
                            const isSelected = renegSelectedCards.includes(card.id.toString());
                            return (
                              <label 
                                key={card.id} 
                                style={{ 
                                  display: 'flex', 
                                  justifyContent: 'space-between', 
                                  alignItems: 'center', 
                                  padding: '12px', 
                                  background: isSelected ? 'rgba(130, 10, 209, 0.08)' : 'rgba(255,255,255,0.02)', 
                                  borderRadius: '8px', 
                                  border: isSelected ? '1.5px solid var(--accent)' : '1px solid rgba(255,255,255,0.05)', 
                                  cursor: 'pointer' 
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <input 
                                    type="checkbox" 
                                    checked={isSelected}
                                    onChange={e => {
                                      if (e.target.checked) {
                                        setRenegSelectedCards([...renegSelectedCards, card.id.toString()]);
                                      } else {
                                        setRenegSelectedCards(renegSelectedCards.filter(cid => cid !== card.id.toString()));
                                      }
                                    }} 
                                  />
                                  <span style={{ fontWeight: 'bold', color: 'white' }}>{card.nome}</span>
                                </div>
                                <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>{formatCurrency(Math.abs(card.saldo))}</span>
                              </label>
                            );
                          })}
                          {contas.filter(c => c.tipo === 'cartao_credito' || c.saldo < 0).length === 0 && (
                            <p className="empty-state">Nenhum cartão ou conta com dívida ativa para consolidar.</p>
                          )}
                        </div>
                      </div>

                      <div style={{ flex: '1 1 350px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                          <span className="card-subtext" style={{ fontSize: '13px' }}>Resumo da Consolidação (Saldo Refinanciado)</span>
                          <h2 style={{ fontSize: '28px', color: 'var(--danger)', margin: '8px 0' }}>
                            {formatCurrency(renegSelectedCards.reduce((sum, cardId) => {
                              const card = contas.find(c => c.id === parseInt(cardId));
                              return sum + Math.abs(card ? card.saldo : 0);
                            }, 0))}
                          </h2>
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">Taxa Juros Novo Contrato</label>
                            <input type="number" step="0.01" className="text-input" value={renegJuros} onChange={e => setRenegJuros(parseFloat(e.target.value) || 0)} />
                          </div>
                          <div className="form-group" style={{ flex: 1 }}>
                            <label className="form-label">Prazo Novo (Meses)</label>
                            <input type="number" className="text-input" value={renegPrazo} onChange={e => setRenegPrazo(parseInt(e.target.value) || 0)} />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Amortização da Renegociação</label>
                          <select className="select-control" value={renegAmortType} onChange={e => setRenegAmortType(e.target.value)}>
                            <option value="price">Tabela PRICE (Fixas)</option>
                            <option value="sac">Tabela SAC (Decrescentes)</option>
                          </select>
                        </div>

                        <button type="submit" className="btn-primary" style={{ padding: '10px' }}>
                          Confirmar Renegociação e Zerar Dívidas Originais
                        </button>
                      </div>
                    </form>
                  )}

                  {loanSubTab === 'portabilidade' && (
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                      <div style={{ flex: '1 1 350px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="form-group">
                          <label className="form-label">Selecione seu Contrato Ativo</label>
                          <select className="select-control" value={portSelectedId} onChange={e => setPortSelectedId(e.target.value)}>
                            <option value="">-- Escolher Contrato --</option>
                            {emprestimos.filter(l => l.tipo_amortizacao && l.status === 'pendente').map(loan => (
                              <option key={loan.id} value={loan.id}>{loan.nome} - {formatCurrency(loan.valor)}</option>
                            ))}
                          </select>
                        </div>

                        {selectedPortLoan && (
                          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)', fontSize: '13px' }}>
                            <div><strong>Taxa Atual:</strong> {selectedPortLoan.taxa_juros_mensal}% a.m.</div>
                            <div><strong>Prazo Restante:</strong> {selectedPortLoan.prazo_meses} meses</div>
                          </div>
                        )}

                        <div className="form-group">
                          <label className="form-label">Nova Taxa Ofertada pelo Concorrente (% a.m.)</label>
                          <input type="number" step="0.01" className="text-input" value={portNewRate} onChange={e => setPortNewRate(parseFloat(e.target.value) || 0)} />
                        </div>
                      </div>

                      <div style={{ flex: '1 1 350px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {showPortAdvisor && (
                          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <span className="card-subtext" style={{ fontSize: '13px' }}>Simulação de Portabilidade (AI Advisor)</span>
                            
                            <div style={{ margin: '14px 0' }}>
                              <div style={{ fontSize: '11px', opacity: 0.6 }}>Custo Total Atual Restante:</div>
                              <del style={{ fontSize: '18px', color: '#ff4d4d' }}>{formatCurrency(portOriginalTotal)}</del>
                              
                              <div style={{ fontSize: '11px', opacity: 0.6, marginTop: '8px' }}>Custo Total Ofertado (Refinanciado):</div>
                              <div style={{ fontSize: '20px', color: 'white', fontWeight: 'bold' }}>{formatCurrency(portNewTotal)}</div>
                            </div>

                            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '10px' }}>
                              <div style={{ fontSize: '12px', opacity: 0.7 }}>Sua Economia Total com a Portabilidade:</div>
                              <h2 style={{ fontSize: '26px', color: '#2ecc71', margin: '4px 0' }}>
                                {formatCurrency(portSavings)}
                              </h2>
                            </div>

                            <div style={{ marginTop: '14px', padding: '10px', borderRadius: '8px', background: portSavings > 0 ? 'rgba(46,204,113,0.1)' : 'rgba(255,77,77,0.1)', border: portSavings > 0 ? '1px solid #2ecc71' : '1px solid #ff4d4d', fontSize: '12px', fontWeight: 'bold', textAlign: 'center' }}>
                              {portSavings > 0 ? (
                                <span style={{ color: '#2ecc71' }}>✅ RECOMENDAÇÃO AI: ALTAMENTE VANTAGOSO - SOLICITE A PORTABILIDADE!</span>
                              ) : (
                                <span style={{ color: '#ff4d4d' }}>❌ RECOMENDAÇÃO AI: SEM VANTAGEM FINANCEIRA - MANTENHA A OPERAÇÃO ORIGINAL.</span>
                              )}
                            </div>
                          </div>
                        )}
                        {!showPortAdvisor && (
                          <div className="empty-state" style={{ padding: '40px' }}>
                            Selecione um contrato estruturado à esquerda para avaliar as vantagens financeiras da portabilidade de juros compostos.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'csv' && (
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title"><Upload size={18} /> Carga Inicial (Importação)</h3>
                <button onClick={prefillSampleCsv} className="panel-action">Carregar Exemplo de Teste</button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <p className="card-subtext">Cole seus registros históricos para importação em lote.</p>
                <div className="form-group">
                  <label className="form-label">Conteúdo CSV:</label>
                  <textarea 
                    className="text-input" 
                    rows="8" 
                    style={{ fontFamily: 'monospace', fontSize: '12px' }} 
                    placeholder="Data;Descricao;Valor;Conta;Categoria;Tipo" 
                    value={csvText} 
                    onChange={handleCsvTextChange} 
                  />
                </div>

                {parsedCsvRows.length > 0 && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                      <div className="form-group">
                        <label className="form-label">Saldo Esperado (R$):</label>
                        <input type="text" className="text-input" placeholder="Ex: 1100,00" value={expectedBalance} onChange={e => setExpectedBalance(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Mês de Fatura Padrão (Opcional):</label>
                        <input type="month" className="text-input" value={csvFaturaGlobal} onChange={e => setCsvFaturaGlobal(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Forçar Conta de Destino (Opcional):</label>
                        <select className="select-control" value={csvTargetAccountId} onChange={e => setCsvTargetAccountId(e.target.value)}>
                          <option value="">-- Autodetectar pela coluna "Conta" --</option>
                          {contas.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="mapping-container">
                      <h4 style={{ margin: '0 0 10px', fontSize: '14px' }}>Mapeamento de Colunas CSV</h4>
                      <div className="selector-grid">
                        {Object.keys(mappings).map(key => {
                          const displayKey = key === 'fatura_referencia' ? 'Fatura Referência' : key.charAt(0).toUpperCase() + key.slice(1);
                          return (
                            <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span className="form-label" style={{ fontSize: '10px' }}>{displayKey}</span>
                              <select className="select-control" value={mappings[key]} onChange={e => setMappings(prev => ({ ...prev, [key]: parseInt(e.target.value) }))}>
                                {key === 'fatura_referencia' && <option value={-1}>Não Mapeado (Autodetectar)</option>}
                                {csvHeaders.map((header, idx) => <option key={idx} value={idx}>{header}</option>)}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {csvValidation && (
                      <div className="validation-panel">
                        <div className="validation-header"><Activity size={18} /><span>Validação Matemática de Planilha</span></div>
                        <div className="validation-grid">
                          <div className="validation-box"><span className="validation-label">Saldo CSV</span><p className="validation-value" style={{ color: csvValidation.calculatedBalance >= 0 ? 'var(--success)' : 'var(--danger)' }}>{formatCurrency(csvValidation.calculatedBalance)}</p></div>
                          <div className="validation-box"><span className="validation-label">Saldo Informado</span><p className="validation-value">{expectedBalance ? formatCurrency(parseFloat(String(expectedBalance).replace(',', '.'))) : 'Não Informado'}</p></div>
                        </div>
                        {csvValidation.hasExpected && (
                          <div className={`validation-status-pill ${csvValidation.isValid ? 'success' : 'error'}`}>
                            {csvValidation.isValid ? <><Check size={16} /><span>Sucesso! Os valores batem perfeitamente. Lógica matemática validada!</span></> : <><AlertTriangle size={16} /><span>Aviso: Diferença de {formatCurrency(Math.abs(csvValidation.diff))}.</span></>}
                          </div>
                        )}
                      </div>
                    )}

                    <button onClick={handleImportCsvSubmit} className="btn-primary" style={{ width: '100%' }}><Download size={18} /> Confirmar Importação</button>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Floating Action Button */}
      <button onClick={() => setShowAddModal(true)} className="fab-btn"><Plus size={24} /></button>

      {/* Add Transaction Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={handleCloseAddModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingTransaction ? 'Editar Lançamento' : 'Novo Lançamento Rápido'}</h3>
              <button onClick={handleCloseAddModal} className="close-btn">&times;</button>
            </div>

            <form onSubmit={handleAddTransactionSubmit}>
              <div className="modal-body">
                <div className="value-input-container">
                  <span className="form-label">Digitar Valor</span>
                  <div className="value-input-row">
                    <span className="currency-symbol">R$</span>
                    <input type="text" className="value-display-input" placeholder="0,00" value={numericValue === 0 ? '' : formatCurrency(numericValue).replace('R$', '').trim()} onKeyDown={handleAmountKeyDown} readOnly autoFocus />
                  </div>
                  <div className="type-toggle-container">
                    <button type="button" onClick={() => setTxType('despesa')} className={`type-toggle-btn despesa ${txType === 'despesa' ? 'active' : ''}`}>Despesa</button>
                    <button type="button" onClick={() => setTxType('receita')} className={`type-toggle-btn receita ${txType === 'receita' ? 'active' : ''}`}>Receita</button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Descrição (Tags ex: #Lazer)</label>
                  <input type="text" className="text-input" placeholder="Ex: Combustível Posto Ipiranga" value={txDescription} onChange={e => setTxDescription(e.target.value)} />
                  {suggestedCategory && (
                    <div className="predictive-badge">
                      <span>Mapeamento inteligente: <strong>{suggestedCategory.nome}</strong></span>
                      <button type="button" onClick={acceptSuggestion} className="predictive-action">Aplicar</button>
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Data</label>
                  <input type="date" className="text-input" value={txDate} onChange={e => setTxDate(e.target.value)} />
                </div>

                <div className="form-group">
                  <label className="form-label">Selecione Conta / Cartão</label>
                  <div className="selector-grid">
                    {contas.map(a => (
                      <button key={a.id} type="button" onClick={() => setSelectedAccountId(a.id.toString())} className={`selector-btn ${selectedAccountId === a.id.toString() ? 'active' : ''}`}>
                        {a.tipo === 'cartao_credito' ? <CreditCard size={16} /> : <Wallet size={16} />}
                        <span>{a.nome}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const selectedAccountObj = contas.find(a => a.id.toString() === selectedAccountId);
                  const isCreditCardSelected = selectedAccountObj && selectedAccountObj.tipo === 'cartao_credito';
                  if (!isCreditCardSelected) return null;
                  return (
                    <div className="form-group" style={{ 
                      marginTop: '16px', 
                      padding: '12px', 
                      background: 'rgba(255,255,255,0.03)', 
                      border: '1px solid rgba(255,255,255,0.05)', 
                      borderRadius: '8px',
                      animation: 'fadeIn 0.2s ease-out' 
                    }}>
                      <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#009ee3' }}>
                        <Calendar size={14} /> Mês/Ano de Referência da Fatura
                      </label>
                      <input 
                        type="month" 
                        className="text-input" 
                        value={faturaMesAno} 
                        onChange={e => setFaturaMesAno(e.target.value)} 
                        required 
                      />
                      <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '6px' }}>
                        Identifica a qual fatura mensal este lançamento de cartão pertence.
                      </small>
                    </div>
                  );
                })()}

                {(() => {
                  const isEditingExistingInstallment = editingTransaction && !!editingTransaction.descricao.match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
                  if (txType !== 'despesa') return null;

                  if (isEditingExistingInstallment) {
                    const match = editingTransaction.descricao.match(/^(.*?)\s*\(Parcela (\d+)\/(\d+)\)$/);
                    const currentIdx = match[2];
                    const totalIdx = match[3];
                    return (
                      <div className="form-group" style={{ 
                        marginTop: '16px', 
                        padding: '12px', 
                        background: 'rgba(255,255,255,0.03)', 
                        border: '1px solid rgba(255,255,255,0.05)', 
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}>
                        <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--warning)' }}>⚠️ Lançamento Parcelado Ativo</span>
                        <span style={{ 
                          fontSize: '12px', 
                          background: 'var(--warning-glow)', 
                          color: 'var(--warning)', 
                          padding: '4px 8px', 
                          borderRadius: '6px',
                          fontWeight: '800' 
                        }}>
                          Parcela {currentIdx} de {totalIdx}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div className="form-group" style={{ 
                      marginTop: '16px', 
                      padding: '12px', 
                      background: 'rgba(255,255,255,0.03)', 
                      border: '1px solid rgba(255,255,255,0.05)', 
                      borderRadius: '8px',
                      animation: 'fadeIn 0.2s ease-out'
                    }}>
                      <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none', margin: 0 }}>
                        <input 
                          type="checkbox" 
                          checked={isInstallment} 
                          onChange={e => setIsInstallment(e.target.checked)} 
                          style={{ width: '16px', height: '16px', accentColor: 'var(--accent)', cursor: 'pointer' }} 
                        />
                        <span style={{ fontWeight: '600' }}>Parcelar este lançamento</span>
                      </label>

                      {isInstallment && (
                        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', animation: 'fadeIn 0.15s ease-out' }}>
                          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Quantidade de Parcelas:</span>
                          <input 
                            type="number" 
                            min="2" 
                            max="120"
                            value={installmentsCount} 
                            onChange={e => {
                              const val = parseInt(e.target.value);
                              setInstallmentsCount(isNaN(val) ? '' : val);
                            }}
                            onBlur={() => {
                              if (!installmentsCount || installmentsCount < 2) {
                                setInstallmentsCount(2);
                              }
                            }}
                            style={{ 
                              width: '75px',
                              padding: '8px 12px', 
                              background: 'rgba(255,255,255,0.05)', 
                              border: '1px solid var(--glass-border)', 
                              color: 'white', 
                              borderRadius: '6px',
                              textAlign: 'center',
                              fontWeight: 'bold'
                            }}
                          />
                          <span style={{ fontSize: '13px', color: 'var(--text-secondary)', marginRight: '4px' }}>vezes</span>
                          {installmentsCount >= 2 && (
                            <span style={{ fontSize: '12px', color: 'var(--accent)', fontWeight: '700' }}>
                              ({installmentsCount}x de {formatCurrency(numericValue / installmentsCount)})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                 <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="form-label">Categoria (Opcional)</label>
                    {!showNewCategoryInput && (
                      <button type="button" onClick={handleAddCategory} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                        + Nova Categoria
                      </button>
                    )}
                  </div>
                  
                  {showNewCategoryInput && (
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', padding: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', animation: 'fadeIn 0.2s ease' }}>
                      <input 
                        type="text" 
                        className="text-input" 
                        placeholder="Nome da categoria (ex: Salário)" 
                        value={newCategoryName} 
                        onChange={e => setNewCategoryName(e.target.value)} 
                        style={{ flex: 1, padding: '8px 12px', fontSize: '13px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '8px' }}
                        autoFocus
                      />
                      <button 
                        type="button" 
                        onClick={handleSaveNewCategoryInline} 
                        className="btn-primary" 
                        style={{ padding: '8px 16px', fontSize: '13px', width: 'auto' }}
                      >
                        Salvar
                      </button>
                      <button 
                        type="button" 
                        onClick={() => { setShowNewCategoryInput(false); setNewCategoryName(''); }} 
                        className="btn-secondary" 
                        style={{ padding: '8px 12px', fontSize: '13px', width: 'auto' }}
                      >
                        Cancelar
                      </button>
                    </div>
                  )}

                  <div className="selector-grid">
                    {categorias.map(c => {
                      const Icon = IconMap[c.icone] || HelpCircle;
                      return (
                        <button key={c.id} type="button" onClick={() => setSelectedCategoryId(c.id.toString())} className={`selector-btn ${selectedCategoryId === c.id.toString() ? 'active' : ''}`} style={{ borderColor: selectedCategoryId === c.id.toString() ? c.cor : 'var(--glass-border)' }}>
                          <Icon size={16} style={{ color: c.cor }} />
                          <span>{c.nome}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={handleCloseAddModal} className="btn-secondary">Cancelar</button>
                <button type="submit" className="btn-primary">{editingTransaction ? 'Salvar Alterações' : 'Gravar Lançamento'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loan Add Modal */}
      {showLoanModal && (
        <div className="modal-overlay" onClick={() => setShowLoanModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Novo Controle de Empréstimo</h3>
              <button onClick={() => setShowLoanModal(false)} className="close-btn">&times;</button>
            </div>
            <form onSubmit={handleAddLoanSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Contato / Instituição</label>
                  <input type="text" className="text-input" placeholder="Ex: Carlos (Amigo)" value={loanName} onChange={e => setLoanName(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select className="select-control" value={loanType} onChange={e => setLoanType(e.target.value)}>
                    <option value="a_receber">A Receber</option>
                    <option value="a_pagar">A Pagar</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Valor (R$)</label>
                  <input type="number" step="0.01" className="text-input" value={loanAmount} onChange={e => setLoanAmount(e.target.value)} required />
                </div>
                 <div className="form-group">
                  <label className="form-label">Depositar/Debitar na Conta Corrente</label>
                  <select 
                    className="select-control" 
                    value={loanAccountId} 
                    onChange={e => setLoanAccountId(e.target.value)}
                  >
                    <option value="">-- Não movimentar saldo (apenas registrar) --</option>
                    {contas.filter(c => c.tipo !== 'cartao_credito').map(c => (
                      <option key={c.id} value={c.id}>{c.nome} (Saldo: {formatCurrency(c.saldo)})</option>
                    ))}
                  </select>
                  <span style={{ fontSize: '11px', opacity: 0.6 }}>
                    💡 Se selecionar uma conta, o valor principal será lançado como receita/despesa e alterará seu saldo!
                  </span>
                </div>
                <div className="form-group">
                  <label className="form-label">Data do 1º Vencimento (Primeira Parcela)</label>
                  <input 
                    type="date" 
                    className="text-input" 
                    value={loanFirstDueDate} 
                    onChange={e => setLoanFirstDueDate(e.target.value)} 
                    required 
                  />
                  <span style={{ fontSize: '11px', opacity: 0.6 }}>
                    💡 Selecione a data em que a primeira parcela começará a vencer na visão mensal (pré-preenchida para o próximo mês subsequente).
                  </span>
                </div>
                <div className="form-group">
                  <label className="form-label">Observação</label>
                  <input type="text" className="text-input" value={loanDesc} onChange={e => setLoanDesc(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setShowLoanModal(false)} className="btn-secondary">Cancelar</button>
                <button type="submit" className="btn-primary">Criar Empréstimo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Installment Payment Modal */}
      {showInstallmentModal && selectedLoanForInstallment && (
        <div className="modal-overlay" onClick={() => {
          setShowInstallmentModal(false);
          setSelectedLoanForInstallment(null);
        }}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {selectedLoanForInstallment.tipo === 'a_pagar' ? 'Lançar Pagamento de Parcela' : 'Lançar Recebimento de Parcela'}
              </h3>
              <button onClick={() => {
                setShowInstallmentModal(false);
                setSelectedLoanForInstallment(null);
              }} className="close-btn">&times;</button>
            </div>
            <form onSubmit={handleInstallmentSubmit}>
              <div className="modal-body">
                <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '8px', marginBottom: '16px', border: '1px solid rgba(255,255,255,0.04)', fontSize: '13px' }}>
                  <div><strong>Contrato:</strong> {selectedLoanForInstallment.nome}</div>
                  <div><strong>Saldo Devedor Restante:</strong> {formatCurrency(selectedLoanForInstallment.valor)}</div>
                </div>

                <div className="form-group">
                  <label className="form-label">Selecione a Conta Financeira</label>
                  <select 
                    className="select-control" 
                    value={instAccountId} 
                    onChange={e => setInstAccountId(e.target.value)}
                    required
                  >
                    <option value="">-- Escolha a Conta --</option>
                    {contas.filter(c => c.tipo !== 'cartao_credito').map(c => (
                      <option key={c.id} value={c.id}>{c.nome} (Saldo: {formatCurrency(c.saldo)})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Valor do Pagamento / Recebimento (R$)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="text-input" 
                    value={instAmount} 
                    onChange={e => setInstAmount(e.target.value)} 
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Data do Lançamento</label>
                  <input 
                    type="date" 
                    className="text-input" 
                    value={instDate} 
                    onChange={e => setInstDate(e.target.value)} 
                    required 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Descrição da Transação</label>
                  <input 
                    type="text" 
                    className="text-input" 
                    value={instDesc} 
                    placeholder="Ex: Parcela 2 de 12"
                    onChange={e => setInstDesc(e.target.value)} 
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => {
                  setShowInstallmentModal(false);
                  setSelectedLoanForInstallment(null);
                }} className="btn-secondary">Cancelar</button>
                <button type="submit" className="btn-primary">Confirmar Lançamento</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Add Modal */}
      {showAccountModal && (
        <div className="modal-overlay" onClick={handleCloseAccountModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingAccount ? 'Editar Conta ou Cartão' : 'Cadastrar Conta ou Cartão'}</h3>
              <button onClick={handleCloseAccountModal} className="close-btn">&times;</button>
            </div>
            <form onSubmit={handleAddAccountSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Nome da Conta / Cartão</label>
                  <input 
                    type="text" 
                    className="text-input" 
                    placeholder="Ex: Banco do Brasil (Corrente) ou Inter (Crédito)" 
                    value={accName} 
                    onChange={e => setAccName(e.target.value)} 
                    required 
                  />
                </div>
                
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select 
                    className="select-control" 
                    value={accType} 
                    onChange={e => setAccType(e.target.value)}
                  >
                    <option value="conta_corrente">Conta Corrente / Poupança</option>
                    <option value="cartao_credito">Cartão de Crédito</option>
                  </select>
                </div>

                {accType !== 'cartao_credito' ? (
                  <div className="form-group">
                    <label className="form-label">{editingAccount ? 'Saldo (R$)' : 'Saldo Inicial (R$)'}</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      className="text-input" 
                      placeholder="0.00" 
                      value={accBalance} 
                      onChange={e => setAccBalance(e.target.value)} 
                    />
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label className="form-label">Limite de Crédito (R$)</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        className="text-input" 
                        placeholder="5000.00" 
                        value={accLimit} 
                        onChange={e => setAccLimit(e.target.value)} 
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Dia de Fechamento</label>
                      <input 
                        type="number" 
                        min="1" 
                        max="31" 
                        className="text-input" 
                        placeholder="15" 
                        value={accDiaFechamento} 
                        onChange={e => setAccDiaFechamento(e.target.value)} 
                      />
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Cor do Indicador</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                    {['#820ad1', '#21c25e', '#009ee3', '#f7931e', '#ec7000', '#cc092f', '#000000', '#e91e63', '#9c27b0'].map(color => (
                      <button 
                        key={color} 
                        type="button" 
                        onClick={() => setAccColor(color)} 
                        style={{ 
                          width: '28px', 
                          height: '28px', 
                          borderRadius: '50%', 
                          backgroundColor: color, 
                          border: accColor === color ? '2px solid white' : 'none', 
                          cursor: 'pointer',
                          boxShadow: accColor === color ? '0 0 10px rgba(255,255,255,0.6)' : 'none',
                          transition: 'all 0.15s ease'
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="modal-footer">
                <button type="button" onClick={handleCloseAccountModal} className="btn-secondary">Cancelar</button>
                <button type="submit" className="btn-primary">{editingAccount ? 'Salvar Alterações' : 'Criar Conta'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Custom Confirmation Modal */}
      {confirmModal.show && (
        <div className="modal-overlay" onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="modal-header" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <h3 className="modal-title" style={{ color: 'var(--danger)', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                <AlertTriangle size={18} /> {confirmModal.title}
              </h3>
              <button onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))} className="close-btn">&times;</button>
            </div>
            <div className="modal-body" style={{ padding: '20px 0', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
              {confirmModal.message}
            </div>
            <div className="modal-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '15px' }}>
              <button type="button" onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))} className="btn-secondary" style={{ padding: '8px 16px', fontSize: '13px' }}>
                Cancelar
              </button>
              <button 
                type="button" 
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(prev => ({ ...prev, show: false }));
                }} 
                className="btn-danger" 
                style={{ 
                  padding: '8px 16px', 
                  fontSize: '13px',
                  background: '#ff4d4d',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
