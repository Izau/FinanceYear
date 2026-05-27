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
  Settings,
  Calendar,
  Cloud,
  CloudOff,
  ShieldCheck,
  Info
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
const formatCurrency = (value, currencyCode = 'BRL') => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currencyCode || 'BRL'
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

  // Google Drive Sync States
  const [syncConfig, setSyncConfig] = useState({
    client_id: '',
    has_secret: false,
    has_token: false,
    sync_enabled: false,
    last_sync_time: ''
  });
  const [clientIdInput, setClientIdInput] = useState('');
  const [clientSecretInput, setClientSecretInput] = useState('');
  const [syncActionMsg, setSyncActionMsg] = useState('');
  const [syncErrorMsg, setSyncErrorMsg] = useState('');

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
  const [filterInstallment, setFilterInstallment] = useState('');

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
  const [instQuantity, setInstQuantity] = useState(1);
  const [instSingleAmount, setInstSingleAmount] = useState(0);
  const [selectedPendingIndexes, setSelectedPendingIndexes] = useState([]);

  // Account/Card Modal/Form state
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState('conta_corrente');
  const [accBalance, setAccBalance] = useState('');
  const [accLimit, setAccLimit] = useState('');
  const [accColor, setAccColor] = useState('#820ad1');
  const [accDiaFechamento, setAccDiaFechamento] = useState('15');
  const [editingAccount, setEditingAccount] = useState(null);
  const [accMoeda, setAccMoeda] = useState('BRL');
  const [accCambioManual, setAccCambioManual] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [exchangeRates, setExchangeRates] = useState({ BRL: 1.0, USD: 5.25, EUR: 5.70, GBP: 6.65, ARS: 0.006, CLP: 0.0058, UYU: 0.135 });
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryClass, setNewCategoryClass] = useState('variavel');

  // States for Invoice Payment and Bank Reconciliation Modal
  const [showPayFaturaModal, setShowPayFaturaModal] = useState(false);
  const [payFaturaKey, setPayFaturaKey] = useState('');
  const [payFaturaCardId, setPayFaturaCardId] = useState('');
  const [payFaturaAccountId, setPayFaturaAccountId] = useState('');

  // Financial Goals & 50-30-20 Projections States
  const [metas, setMetas] = useState([]);
  const [configuracoes, setConfiguracoes] = useState({ renda_mensal: '5000' });
  
  // Custom Modal for Goals
  const [showMetaModal, setShowMetaModal] = useState(false);
  const [editingMeta, setEditingMeta] = useState(null);
  const [metaNome, setMetaNome] = useState('');
  const [metaValorAlvo, setMetaValorAlvo] = useState('');
  const [metaValorAlocado, setMetaValorAlocado] = useState('');
  const [metaPrazo, setMetaPrazo] = useState('');
  const [metaCor, setMetaCor] = useState('#3b82f6');
  const [metaDescricao, setMetaDescricao] = useState('');

  // Allocation Modal for Goals
  const [showAllocationModal, setShowAllocationModal] = useState(false);
  const [selectedAllocationMeta, setSelectedAllocationMeta] = useState(null);
  const [allocationAmount, setAllocationAmount] = useState('');
  const [allocationType, setAllocationType] = useState('alocar');

  // Budget Config Modal
  const [showBudgetConfigModal, setShowBudgetConfigModal] = useState(false);
  const [monthlyIncomeInput, setMonthlyIncomeInput] = useState('5000');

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
      if (data.metas) setMetas(data.metas);
      if (data.rates) setExchangeRates(data.rates);
      if (data.configuracoes) {
        setConfiguracoes(data.configuracoes);
        if (data.configuracoes.renda_mensal) {
          setMonthlyIncomeInput(data.configuracoes.renda_mensal);
        }
      }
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

  const fetchSyncConfig = async () => {
    try {
      const res = await fetch(`${API_BASE}/sync/config`);
      if (res.ok) {
        const data = await res.json();
        setSyncConfig(data);
        if (data.client_id) setClientIdInput(data.client_id);
      }
    } catch (e) {
      console.error('Error fetching sync config:', e);
    }
  };

  const handleSaveSyncSettings = async (e) => {
    e.preventDefault();
    setSyncActionMsg('Salvando configurações...');
    setSyncErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/sync/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientIdInput,
          client_secret: clientSecretInput,
          sync_enabled: syncConfig.sync_enabled
        })
      });
      if (!res.ok) throw new Error('Erro ao salvar no servidor.');
      
      setSyncActionMsg('Configurações salvas localmente! Agora você pode autenticar com o Google.');
      fetchSyncConfig();
    } catch (err) {
      setSyncErrorMsg(err.message);
      setSyncActionMsg('');
    }
  };

  const handleToggleSyncEnabled = async (enabled) => {
    try {
      await fetch(`${API_BASE}/sync/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sync_enabled: enabled })
      });
      setSyncConfig(prev => ({ ...prev, sync_enabled: enabled }));
      showToast(enabled ? 'Sincronização em nuvem ativada!' : 'Sincronização em nuvem desativada.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleConnectGoogleDrive = async () => {
    setSyncErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/sync/auth-url`);
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Erro ao gerar URL de autorização.');
      }
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err) {
      setSyncErrorMsg(err.message);
    }
  };

  const handleSyncNow = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncActionMsg('Fazendo backup no Google Drive...');
    setSyncErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/sync/now`, { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Falha ao sincronizar.');
      }
      const data = await res.json();
      showToast('✓ Sincronização concluída com sucesso!');
      setSyncActionMsg(data.message || 'Backup concluído com sucesso!');
      fetchSyncConfig();
    } catch (err) {
      setSyncErrorMsg(err.message);
      setSyncActionMsg('');
      showToast(`⚠️ Erro no backup: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRestoreNow = async () => {
    if (isSyncing) return;
    if (!window.confirm('ATENÇÃO: Isso irá substituir TODAS as suas transações, contas e metas locais pelo backup do seu Google Drive. Tem certeza que deseja continuar?')) {
      return;
    }
    setIsSyncing(true);
    setSyncActionMsg('Restaurando do Google Drive e reconectando banco...');
    setSyncErrorMsg('');
    try {
      const res = await fetch(`${API_BASE}/sync/restore`, { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Falha ao restaurar.');
      }
      const data = await res.json();
      showToast('✓ Banco de dados restaurado com sucesso!');
      setSyncActionMsg(data.message || 'Restauração concluída!');
      
      // Delay fetchDashboardData slightly to guarantee SQL connections are stable
      await new Promise(r => setTimeout(r, 500));
      await fetchDashboardData();
      fetchSyncConfig();
    } catch (err) {
      setSyncErrorMsg(err.message);
      setSyncActionMsg('');
      showToast(`⚠️ Erro ao restaurar: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchDashboardData();
    fetchSyncConfig();

    const params = new URLSearchParams(window.location.search);
    if (params.get('sync_auth') === 'success') {
      showToast('🎉 Google Drive conectado com sucesso!');
      setActiveTab('sync');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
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

  // Automatically calculate next credit card invoice month based on transaction date and card closing day
  useEffect(() => {
    if (!selectedAccountId) return;
    const account = contas.find(c => c.id.toString() === selectedAccountId);
    if (account && account.tipo === 'cartao_credito') {
      const diaFechamento = account.dia_fechamento || 15;
      if (txDate) {
        const [year, month, day] = txDate.split('-').map(Number);
        let faturaMonth = month;
        let faturaYear = year;
        if (day > diaFechamento) {
          faturaMonth += 1;
          if (faturaMonth > 12) {
            faturaMonth = 1;
            faturaYear += 1;
          }
        }
        setFaturaMesAno(`${faturaYear}-${String(faturaMonth).padStart(2, '0')}`);
      }
    }
  }, [txDate, selectedAccountId, contas]);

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

        const txMoeda = selectedAccount ? selectedAccount.moeda || 'BRL' : 'BRL';
        txListToCreate.push({
          valor: partValue,
          tipo: txType,
          data: partDate,
          categoria_id: catId,
          descricao: `${txDescription || 'Lançamento Rápido'} (Parcela ${i}/${N})`,
          conta_id: accId,
          tag: tag,
          fatura_mes_ano: partFatura,
          moeda: txMoeda
        });
      }
    } else {
      const txMoeda = selectedAccount ? selectedAccount.moeda || 'BRL' : 'BRL';
      txListToCreate.push({
        valor: numericValue,
        tipo: txType,
        data: txDate,
        categoria_id: catId,
        descricao: txDescription || 'Lançamento Rápido',
        conta_id: accId,
        tag: tag,
        fatura_mes_ano: isCreditCard ? faturaMesAno : null,
        moeda: txMoeda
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
      return sum + getCardDebt(card);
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
        return { id: cid, nome: card ? card.nome : cid, valor: getCardDebt(card) };
      }),
      data_contratacao: new Date().toISOString().split('T')[0]
    };

    const success = await handleCreateAdvancedLoan(payload);
    if (success) {
      for (const cardId of renegSelectedCards) {
        try {
          const card = contas.find(c => c.id === parseInt(cardId));
          if (card) {
            if (card.tipo === 'cartao_credito') {
              // Mark all card transactions as paid
              await fetch(`${API_BASE}/transacoes/conta/${cardId}/pagar-todas`, {
                method: 'POST'
              });
            } else {
              // For standard accounts, reset balance to 0.00
              await fetch(`${API_BASE}/contas/${cardId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  nome: card.nome,
                  tipo: card.tipo,
                  saldo: 0.00,
                  limite: card.limite,
                  cor: card.cor
                })
              });
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
      setRenegSelectedCards([]);
      setLoanSubTab('contratos');
    }
  };

  // Financial Goals Handlers
  const handleCreateOrUpdateMeta = async (e) => {
    e.preventDefault();
    if (!metaNome || !metaValorAlvo) {
      showToast('Por favor, preencha o Nome e o Valor Alvo.');
      return;
    }
    const payload = {
      nome: metaNome,
      valor_alvo: parseFloat(metaValorAlvo),
      valor_alocado: parseFloat(metaValorAlocado || 0),
      prazo: metaPrazo,
      cor: metaCor,
      descricao: metaDescricao
    };
    try {
      let res;
      if (editingMeta) {
        res = await fetch(`${API_BASE}/metas/${editingMeta.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch(`${API_BASE}/metas`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
      if (!res.ok) throw new Error();
      showToast(editingMeta ? 'Objetivo atualizado com sucesso!' : 'Novo objetivo criado com sucesso!');
      setShowMetaModal(false);
      setEditingMeta(null);
      setMetaNome('');
      setMetaValorAlvo('');
      setMetaValorAlocado('');
      setMetaPrazo('');
      setMetaCor('#3b82f6');
      setMetaDescricao('');
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast('Erro ao salvar objetivo.');
    }
  };

  const handleDeleteMeta = (id, nome) => {
    showConfirm(
      'Excluir Objetivo',
      `Deseja realmente excluir o objetivo "${nome}" permanentemente?`,
      async () => {
        try {
          const res = await fetch(`${API_BASE}/metas/${id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error();
          showToast('Objetivo excluído com sucesso!');
          fetchDashboardData();
          triggerSyncSim();
        } catch (err) {
          showToast('Erro ao excluir objetivo.');
        }
      }
    );
  };

  const handleAllocationSubmit = async (e) => {
    e.preventDefault();
    if (!allocationAmount || !selectedAllocationMeta) return;
    const numVal = parseFloat(allocationAmount);
    if (isNaN(numVal) || numVal <= 0) {
      showToast('Valor de alocação inválido.');
      return;
    }
    const finalVal = allocationType === 'alocar' ? numVal : -numVal;
    
    if (allocationType === 'alocar' && numVal > metrics.saldoDisponivel) {
      if (!confirm(`O valor de alocação (${formatCurrency(numVal)}) é maior do que o seu Saldo Disponível em conta correntes (${formatCurrency(metrics.saldoDisponivel)}). Deseja alocar assim mesmo?`)) {
        return;
      }
    }
    
    try {
      const res = await fetch(`${API_BASE}/metas/${selectedAllocationMeta.id}/alocar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valor: finalVal })
      });
      if (!res.ok) throw new Error();
      showToast(allocationType === 'alocar' ? 'Recursos alocados com sucesso!' : 'Recursos resgatados com sucesso!');
      setShowAllocationModal(false);
      setSelectedAllocationMeta(null);
      setAllocationAmount('');
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast('Erro ao alocar recursos.');
    }
  };

  const handleBudgetConfigSubmit = async (e) => {
    e.preventDefault();
    const val = parseFloat(monthlyIncomeInput);
    if (isNaN(val) || val <= 0) {
      showToast('Por favor, informe uma renda líquida válida.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/configuracoes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chave: 'renda_mensal', valor: String(val) })
      });
      if (!res.ok) throw new Error();
      showToast('Configurações de orçamento salvas com sucesso!');
      setShowBudgetConfigModal(false);
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast('Erro ao salvar configurações.');
    }
  };

  const handleStartEditMeta = (meta) => {
    setEditingMeta(meta);
    setMetaNome(meta.nome);
    setMetaValorAlvo(meta.valor_alvo.toString());
    setMetaValorAlocado(meta.valor_alocado.toString());
    setMetaPrazo(meta.prazo || '');
    setMetaCor(meta.cor || '#3b82f6');
    setMetaDescricao(meta.descricao || '');
    setShowMetaModal(true);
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
      dia_fechamento: accType === 'cartao_credito' ? parseInt(accDiaFechamento) || 15 : null,
      moeda: accMoeda,
      cambio_manual: accMoeda !== 'BRL' && accCambioManual ? parseFloat(accCambioManual) : null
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
      setAccMoeda('BRL');
      setAccCambioManual('');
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
          keywords: '',
          class_503020: newCategoryClass
        })
      });
      if (!res.ok) throw new Error();
      showToast(`Categoria "${nome}" criada com sucesso!`);
      setShowNewCategoryInput(false);
      setNewCategoryName('');
      setNewCategoryClass('variavel');
      
      const dashboardRes = await fetch(`${API_BASE}/dashboard`);
      if (dashboardRes.ok) {
        const data = await dashboardRes.json();
        setTransacoes(data.transacoes);
        setContas(data.contas);
        setCategorias(data.categorias);
        setEmprestimos(data.emprestimos);
        if (data.metas) setMetas(data.metas);
        if (data.configuracoes) setConfiguracoes(data.configuracoes);
        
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
    setAccMoeda(account.moeda || 'BRL');
    setAccCambioManual(account.cambio_manual !== undefined && account.cambio_manual !== null ? account.cambio_manual.toString() : '');
    setShowAccountModal(true);
  };

  const handleCloseAccountModal = () => {
    setAccName('');
    setAccBalance('');
    setAccLimit('');
    setAccColor('#820ad1');
    setAccDiaFechamento('15');
    setAccMoeda('BRL');
    setAccCambioManual('');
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

  const handleReverseInstallment = async (loanId, installmentNumber) => {
    if (!window.confirm(`Deseja realmente desmarcar e estornar o pagamento da Parcela ${installmentNumber}? Isso excluirá a transação financeira correspondente e ajustará o saldo da conta.`)) {
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/emprestimos/${loanId}/estornar`, {
        method: 'POST'
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Erro ao estornar parcela');
      }

      showToast('Pagamento da parcela estornado com sucesso!');
      setShowInstallmentModal(false);
      setSelectedLoanForInstallment(null);
      setInstAmount('');
      setInstDesc('');
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast(err.message || 'Erro ao estornar parcela.');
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

  // Open the custom Invoice Payment & Bank Reconciliation Modal
  const payFatura = (faturaKey) => {
    setPayFaturaKey(faturaKey);
    const acc = filterAccount ? contas.find(c => c.id === parseInt(filterAccount)) : null;
    if (acc && acc.tipo === 'cartao_credito') {
      setPayFaturaCardId(acc.id.toString());
    } else {
      const cards = contas.filter(c => c.tipo === 'cartao_credito');
      if (cards.length > 0) {
        setPayFaturaCardId(cards[0].id.toString());
      } else {
        setPayFaturaCardId('');
      }
    }
    const standardAccounts = contas.filter(c => c.tipo !== 'cartao_credito');
    if (standardAccounts.length > 0) {
      setPayFaturaAccountId(standardAccounts[0].id.toString());
    } else {
      setPayFaturaAccountId('');
    }
    setShowPayFaturaModal(true);
  };

  // Perform invoice payment and bank reconciliation API call
  const handleConfirmPayFatura = async () => {
    if (!payFaturaCardId || !payFaturaKey) return;
    try {
      const res = await fetch(`${API_BASE}/transacoes/fatura/pagar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conta_id: parseInt(payFaturaCardId),
          fatura_mes_ano: payFaturaKey,
          pagar_com_conta_id: payFaturaAccountId ? parseInt(payFaturaAccountId) : null
        })
      });
      if (!res.ok) throw new Error();
      
      showToast('Fatura paga e conciliação realizada com sucesso!');
      setShowPayFaturaModal(false);
      fetchDashboardData();
      triggerSyncSim();
    } catch (err) {
      showToast('Erro ao realizar o pagamento e conciliação da fatura.');
    }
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

    // Calculate saldoDisponivel from standard accounts converted to BRL
    contas.forEach(c => {
      if (c.tipo !== 'cartao_credito') {
        const rate = c.cambio_manual || exchangeRates[c.moeda || 'BRL'] || 1.0;
        saldoDisponivel += c.saldo * rate;
      }
    });

    // Calculate credit card debt dynamically based on unpaid transactions (paga === 0) converted to BRL
    let totalUnpaidCardDebt = 0;
    transacoes.forEach(t => {
      if (t.paga === 0) {
        const c = contas.find(acc => acc.id === t.conta_id);
        if (c && c.tipo === 'cartao_credito') {
          const tVal = t.tipo === 'despesa' ? t.valor : -t.valor;
          const rate = (c && c.cambio_manual) || exchangeRates[t.moeda || c.moeda || 'BRL'] || 1.0;
          totalUnpaidCardDebt += tVal * rate;
        }
      }
    });
    dividaCartao = Math.max(0, totalUnpaidCardDebt);

    let parcelasAVencer = 0;
    const currentRealMonth = new Date().toISOString().substring(0, 7);
    const creditCardIds = new Set(contas.filter(c => c.tipo === 'cartao_credito').map(c => c.id));

    transacoes.forEach(t => {
      if (creditCardIds.has(t.conta_id) && t.paga === 0) {
        const c = contas.find(acc => acc.id === t.conta_id);
        const rate = (c && c.cambio_manual) || exchangeRates[t.moeda || (c ? c.moeda : 'BRL') || 'BRL'] || 1.0;
        if (t.tipo === 'despesa') {
          if (t.fatura_mes_ano && t.fatura_mes_ano > currentRealMonth) {
            parcelasAVencer += t.valor * rate;
          }
        } else if (t.tipo === 'receita') {
          if (t.fatura_mes_ano && t.fatura_mes_ano > currentRealMonth) {
            parcelasAVencer -= t.valor * rate;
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
      saldoGeral: saldoDisponivel - dividaCartao + aReceber - aPagar,
      saldoDisponivel,
      dividaCartao,
      parcelasAVencer: netParcelasAVencer + aPagar,
      netParcelasAVencer,
      faturaAtualCartoes: Math.max(0, dividaCartao - netParcelasAVencer),
      saldoEmprestimos: aReceber - aPagar,
      totalAReceber: aReceber,
      totalAPagar: aPagar
    };
  }, [transacoes, contas, emprestimos, exchangeRates]);

  // Helper to calculate outstanding debt of a card dynamically based on unpaid transactions
  const getCardDebt = useCallback((card) => {
    if (!card) return 0;
    if (card.tipo === 'cartao_credito') {
      const unpaidSum = transacoes
        .filter(t => t.conta_id === card.id && t.paga === 0)
        .reduce((sum, t) => sum + (t.tipo === 'despesa' ? t.valor : -t.valor), 0);
      return Math.max(0, unpaidSum);
    }
    return Math.abs(card.saldo);
  }, [transacoes]);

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
            const [year, month, day] = date.split('-').map(Number);
            const diaFechamento = (acc && acc.dia_fechamento) || 15;
            let faturaMonth = month;
            let faturaYear = year;
            if (day > diaFechamento) {
              faturaMonth += 1;
              if (faturaMonth > 12) {
                faturaMonth = 1;
                faturaYear += 1;
              }
            }
            faturaRef = `${faturaYear}-${String(faturaMonth).padStart(2, '0')}`;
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
        const isInstallment = !!(t.descricao && t.descricao.match(/\(Parcela \d+\/\d+\)$/));
        const matchesInstallment = filterInstallment === 'parcelado' ? isInstallment :
                                   filterInstallment === 'a_vista' ? !isInstallment : true;
        return matchesSearch && matchesCategory && matchesAccount && matchesType && matchesFatura && matchesMonth && matchesInstallment;
      })
      .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  }, [transacoes, searchTerm, filterCategory, filterAccount, filterType, filterFatura, filterMonth, filterInstallment]);

  const filteredTotals = useMemo(() => {
    let receitas = 0;
    let despesas = 0;
    filteredTransactions.forEach(t => {
      if (t.tipo === 'receita') receitas += t.valor;
      else despesas += t.valor;
    });
    return { receitas, despesas, saldo: receitas - despesas };
  }, [filteredTransactions]);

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
        <button onClick={() => setActiveTab('metas')} className={`nav-tab ${activeTab === 'metas' ? 'active' : ''}`}>Orçamentos & Metas</button>
        <button onClick={() => setActiveTab('csv')} className={`nav-tab ${activeTab === 'csv' ? 'active' : ''}`}>Importar Planilha</button>
        <button onClick={() => setActiveTab('sync')} className={`nav-tab ${activeTab === 'sync' ? 'active' : ''}`}>Sincronização Nuvem</button>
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
                      let totalConsumido = 0;

                      transacoes.forEach(t => {
                        if (t.conta_id === card.id && t.paga === 0) {
                          const tVal = t.tipo === 'despesa' ? t.valor : -t.valor;
                          totalConsumido += tVal;

                          const isFuture = t.fatura_mes_ano && t.fatura_mes_ano > currentRealMonth;
                          if (isFuture) {
                            cardParcelasAVencer += tVal;
                          }
                        }
                      });

                      cardParcelasAVencer = Math.max(0, cardParcelasAVencer);
                      totalConsumido = Math.max(0, totalConsumido);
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

                <select className="select-control filter-select" value={filterInstallment} onChange={e => setFilterInstallment(e.target.value)}>
                  <option value="">Formato</option>
                  <option value="a_vista">À Vista</option>
                  <option value="parcelado">Parcelado</option>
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

              {/* Totalização das Transações Filtradas */}
              {filteredTransactions.length > 0 && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                  animation: 'fadeIn 0.3s ease-out'
                }}>
                  {/* Receitas */}
                  <div style={{
                    background: 'rgba(46, 204, 113, 0.05)',
                    border: '1.5px solid rgba(46, 204, 113, 0.15)',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(46, 204, 113, 0.03)'
                  }}>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: '4px' }}>Receitas Filtradas</span>
                      <span style={{ fontSize: '18px', fontWeight: '800', color: '#2ecc71' }}>{formatCurrency(filteredTotals.receitas)}</span>
                    </div>
                    <div style={{ background: 'rgba(46, 204, 113, 0.15)', color: '#2ecc71', padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}>
                      <ArrowUpRight size={18} />
                    </div>
                  </div>

                  {/* Despesas */}
                  <div style={{
                    background: 'rgba(231, 76, 60, 0.05)',
                    border: '1.5px solid rgba(231, 76, 60, 0.15)',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 15px rgba(231, 76, 60, 0.03)'
                  }}>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: '4px' }}>Despesas Filtradas</span>
                      <span style={{ fontSize: '18px', fontWeight: '800', color: '#e74c3c' }}>{formatCurrency(filteredTotals.despesas)}</span>
                    </div>
                    <div style={{ background: 'rgba(231, 76, 60, 0.15)', color: '#e74c3c', padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}>
                      <ArrowDownLeft size={18} />
                    </div>
                  </div>

                  {/* Saldo Líquido */}
                  <div style={{
                    background: filteredTotals.saldo >= 0 ? 'rgba(52, 152, 219, 0.05)' : 'rgba(241, 196, 15, 0.05)',
                    border: filteredTotals.saldo >= 0 ? '1.5px solid rgba(52, 152, 219, 0.15)' : '1.5px solid rgba(241, 196, 15, 0.15)',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: filteredTotals.saldo >= 0 ? '0 4px 15px rgba(52, 152, 219, 0.03)' : '0 4px 15px rgba(241, 196, 15, 0.03)'
                  }}>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: '4px' }}>Saldo Líquido</span>
                      <span style={{ fontSize: '18px', fontWeight: '800', color: filteredTotals.saldo >= 0 ? '#3498db' : '#f1c40f' }}>
                        {formatCurrency(filteredTotals.saldo)}
                      </span>
                    </div>
                    <div style={{ 
                      background: filteredTotals.saldo >= 0 ? 'rgba(52, 152, 219, 0.15)' : 'rgba(241, 196, 15, 0.15)', 
                      color: filteredTotals.saldo >= 0 ? '#3498db' : '#f1c40f', 
                      padding: '8px', 
                      borderRadius: '8px', 
                      display: 'flex', 
                      alignItems: 'center' 
                    }}>
                      <Activity size={18} />
                    </div>
                  </div>
                </div>
              )}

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
                        {tx.tipo === 'despesa' ? '-' : '+'}{formatCurrency(tx.valor, tx.moeda)}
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
                        <h3 className="card-value" style={{ color: c.saldo < 0 ? 'var(--danger)' : 'var(--success)' }}>
                          {formatCurrency(c.saldo, c.moeda)}
                        </h3>
                        {c.moeda && c.moeda !== 'BRL' && (() => {
                          const rate = c.cambio_manual || exchangeRates[c.moeda] || 1;
                          return (
                            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', display: 'block', marginTop: '2px' }}>
                              Equivale a {formatCurrency(c.saldo * rate, 'BRL')}
                              {c.cambio_manual ? ` (Câmbio manual: ${rate.toFixed(4)})` : ''}
                            </span>
                          );
                        })()}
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
                    transacoes.filter(tx => tx.conta_id === c.id && tx.paga === 0).forEach(tx => {
                      if (tx.tipo === 'despesa') {
                        calculatedSpending += tx.valor;
                      } else if (tx.tipo === 'receita') {
                        calculatedSpending -= tx.valor;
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
                          <h3 className="card-value" style={{ color: 'var(--success)' }}>
                            {formatCurrency(availableLimit, c.moeda)}
                          </h3>
                        </div>
                        <div style={{ margin: '14px 0', opacity: 0.8 }}>
                          <p className="card-title">Saldo Utilizado (Fatura {String(faturaMes).padStart(2, '0')}/{faturaAno} em diante)</p>
                          <h4 className="card-value" style={{ color: 'var(--danger)', fontSize: '14px' }}>
                            {formatCurrency(spending, c.moeda)}
                          </h4>
                          {c.moeda && c.moeda !== 'BRL' && (() => {
                            const rate = c.cambio_manual || exchangeRates[c.moeda] || 1;
                            return (
                              <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', display: 'block', marginTop: '2px' }}>
                                Fatura em BRL: ~{formatCurrency(spending * rate, 'BRL')}
                                {c.cambio_manual ? ` (Câmbio manual: ${rate.toFixed(4)})` : ''}
                              </span>
                            );
                          })()}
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
                          <span>Limite Total: {formatCurrency(c.limite, c.moeda)}</span>
                          <span>Disponível: {formatCurrency(c.limite - spending, c.moeda)}</span>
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
                                    const computedInst = isAdvanced && schedule.length > 0 ? schedule[0].installment : loan.valor;
                                    setInstSingleAmount(computedInst);
                                    setInstQuantity(1);
                                    setInstAmount(computedInst.toFixed(2));
                                    
                                    // Initialize selection of the first pending installment
                                    const remainingCount = computedInst > 0 ? Math.max(1, Math.round(loan.valor / computedInst)) : 1;
                                    const paidCount = loan.status === 'liquidado' ? loan.prazo_meses : (loan.prazo_meses - remainingCount);
                                    setSelectedPendingIndexes([paidCount]);

                                    setInstDesc(loan.tipo === 'a_pagar' ? `Pagamento Parcela ${paidCount + 1} do Empréstimo: ${loan.nome}` : `Recebimento Parcela ${paidCount + 1} do Empréstimo: ${loan.nome}`);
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
                                       <th style={{ padding: '6px' }}>Status</th>
                                       <th style={{ padding: '6px' }}>Prestação</th>
                                       <th style={{ padding: '6px' }}>Juros</th>
                                       <th style={{ padding: '6px' }}>Amortização</th>
                                       <th style={{ padding: '6px' }}>Saldo Devedor</th>
                                     </tr>
                                   </thead>
                                   <tbody>
                                     {schedule.map((row, idx) => {
                                       const isPaid = loan.status === 'liquidado' || idx < (loan.prazo_meses - Math.max(1, Math.round(loan.valor / (row.installment || 1))));
                                       return (
                                         <tr key={row.month} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', opacity: isPaid ? 0.5 : 1 }}>
                                           <td style={{ padding: '6px', fontWeight: 'bold', textDecoration: isPaid ? 'line-through' : 'none' }}>{row.month} / {loan.prazo_meses}</td>
                                           <td style={{ padding: '6px' }}>
                                             {isPaid ? (
                                               <span style={{ background: 'rgba(46, 204, 113, 0.2)', color: '#2ecc71', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: '700', textTransform: 'uppercase' }}>Paga</span>
                                             ) : (
                                               <span style={{ background: 'rgba(241, 196, 15, 0.2)', color: '#f1c40f', padding: '2px 6px', borderRadius: '4px', fontSize: '9px', fontWeight: '700', textTransform: 'uppercase' }}>Pendente</span>
                                             )}
                                           </td>
                                           <td style={{ padding: '6px', textDecoration: isPaid ? 'line-through' : 'none' }}>{formatCurrency(row.installment)}</td>
                                           <td style={{ padding: '6px', color: 'var(--danger)', textDecoration: isPaid ? 'line-through' : 'none' }}>{formatCurrency(row.interest)}</td>
                                           <td style={{ padding: '6px', color: 'var(--success)', textDecoration: isPaid ? 'line-through' : 'none' }}>{formatCurrency(row.amortization)}</td>
                                           <td style={{ padding: '6px' }}>{formatCurrency(row.endingBalance)}</td>
                                         </tr>
                                       );
                                     })}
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
                              <option key={c.id} value={c.id}>{c.nome} (Saldo: {formatCurrency(c.saldo, c.moeda)})</option>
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
                                <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>{formatCurrency(getCardDebt(card))}</span>
                              </label>
                            );
                          })}
                          {contas.filter(c => c.tipo === 'cartao_credito' || getCardDebt(c) > 0).length === 0 && (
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
                              return sum + getCardDebt(card);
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

          {activeTab === 'metas' && (() => {
            const today = new Date();
            const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
            const income = parseFloat(configuracoes.renda_mensal || '5000');
            
            let spentEssential = 0;
            let spentVariable = 0;
            let spentReserve = 0;
            
            transacoes.forEach(tx => {
              if (tx.tipo === 'despesa' && tx.data.startsWith(currentMonthStr)) {
                const cat = categorias.find(c => c.id === tx.categoria_id);
                const classification = cat ? cat.class_503020 : 'variavel';
                
                if (classification === 'essencial') {
                  spentEssential += tx.valor;
                } else if (classification === 'reserva') {
                  spentReserve += tx.valor;
                } else {
                  spentVariable += tx.valor;
                }
              }
            });
            
            const limitEssential = income * 0.50;
            const limitVariable = income * 0.30;
            const limitReserve = income * 0.20;
            
            const pctEssential = Math.min(100, Math.round((spentEssential / limitEssential) * 100)) || 0;
            const pctVariable = Math.min(100, Math.round((spentVariable / limitVariable) * 100)) || 0;
            const pctReserve = Math.min(100, Math.round((spentReserve / limitReserve) * 100)) || 0;

            const totalAllocatedToGoals = metas.reduce((sum, m) => sum + m.valor_alocado, 0);
            
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div className="panel">
                  <div className="panel-header">
                    <h3 className="panel-title"><Activity size={18} /> Orçamento Regra 50-30-20 ({today.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })})</h3>
                    <button onClick={() => setShowBudgetConfigModal(true)} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', fontSize: '13px' }}>
                      <Settings size={14} /> Ajustar Renda Líquida
                    </button>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', margin: '10px 0' }}>
                    <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1.5px solid rgba(81, 207, 102, 0.15)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#51CF66', fontWeight: 'bold', fontSize: '15px' }}>Necessidades Essenciais (50%)</span>
                        <span className="card-badge" style={{ background: 'rgba(81, 207, 102, 0.1)', color: '#51CF66' }}>Teto: {formatCurrency(limitEssential)}</span>
                      </div>
                      <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: 'white', margin: '4px 0' }}>{formatCurrency(spentEssential)}</h3>
                      <div className="progress-bar-container" style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pctEssential}%`, background: pctEssential > 90 ? 'var(--danger)' : '#51CF66', transition: 'width 0.3s ease' }}></div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        <span>Consumido: {pctEssential}%</span>
                        <span>Disponível: {formatCurrency(Math.max(0, limitEssential - spentEssential))}</span>
                      </div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1.5px solid rgba(255, 146, 43, 0.15)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#FF922B', fontWeight: 'bold', fontSize: '15px' }}>Desejos e Estilo de Vida (30%)</span>
                        <span className="card-badge" style={{ background: 'rgba(255, 146, 43, 0.1)', color: '#FF922B' }}>Teto: {formatCurrency(limitVariable)}</span>
                      </div>
                      <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: 'white', margin: '4px 0' }}>{formatCurrency(spentVariable)}</h3>
                      <div className="progress-bar-container" style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pctVariable}%`, background: pctVariable > 90 ? 'var(--danger)' : '#FF922B', transition: 'width 0.3s ease' }}></div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        <span>Consumido: {pctVariable}%</span>
                        <span>Disponível: {formatCurrency(Math.max(0, limitVariable - spentVariable))}</span>
                      </div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1.5px solid rgba(132, 94, 247, 0.15)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#845EF7', fontWeight: 'bold', fontSize: '15px' }}>Reserva & Investimentos (20%)</span>
                        <span className="card-badge" style={{ background: 'rgba(132, 94, 247, 0.1)', color: '#845EF7' }}>Meta: {formatCurrency(limitReserve)}</span>
                      </div>
                      <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: 'white', margin: '4px 0' }}>{formatCurrency(spentReserve)}</h3>
                      <div className="progress-bar-container" style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pctReserve}%`, background: '#845EF7', transition: 'width 0.3s ease' }}></div>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        <span>Investido: {pctReserve}%</span>
                        <span>Meta Restante: {formatCurrency(Math.max(0, limitReserve - spentReserve))}</span>
                      </div>
                    </div>
                  </div>

                  <p className="card-subtext" style={{ fontSize: '12.5px', marginTop: '12px', padding: '10px', background: 'rgba(255,255,255,0.01)', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.03)' }}>
                    💡 <strong>O que é o Método 50-30-20?</strong> É uma regra simples de planejamento financeiro pessoal. A sua renda líquida mensal ({formatCurrency(income)}) é dividida mentalmente de forma que 50% vá para despesas essenciais (Moradia, Alimentação, Saúde), 30% vá para desejos e estilo de vida (Lazer, Compras) e os 20% restantes sejam alocados em seus objetivos estratégicos, investimentos ou reserva de emergência.
                  </p>
                </div>

                <div className="panel">
                  <div className="panel-header">
                    <div>
                      <h3 className="panel-title"><TrendingUp size={18} /> Objetivos Estratégicos & Projeções Financeiras</h3>
                      <p className="card-subtext" style={{ marginTop: '4px' }}>Separe mentalmente parcelas do seu patrimônio atual ({formatCurrency(metrics.saldoDisponivel)}) para metas de vida específicas.</p>
                    </div>
                    <button 
                      onClick={() => {
                        setEditingMeta(null);
                        setMetaNome('');
                        setMetaValorAlvo('');
                        setMetaValorAlocado('0');
                        setMetaPrazo('');
                        setMetaCor('#3b82f6');
                        setMetaDescricao('');
                        setShowMetaModal(true);
                      }} 
                      className="btn btn-primary" 
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Plus size={16} /> Novo Objetivo
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', background: 'rgba(255,255,255,0.01)', padding: '16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.04)', marginBottom: '8px' }}>
                    <div style={{ flex: 1, minWidth: '180px' }}>
                      <span className="card-subtext">Patrimônio Líquido Disponível</span>
                      <h4 style={{ fontSize: '20px', fontWeight: 'bold', color: 'white', marginTop: '4px' }}>{formatCurrency(metrics.saldoDisponivel)}</h4>
                    </div>
                    <div style={{ flex: 1, minWidth: '180px' }}>
                      <span className="card-subtext">Total Alocado para Objetivos</span>
                      <h4 style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--accent)', marginTop: '4px' }}>{formatCurrency(totalAllocatedToGoals)}</h4>
                    </div>
                    <div style={{ flex: 1, minWidth: '180px' }}>
                      <span className="card-subtext">Saldo Disponível Livre (Não Alocado)</span>
                      <h4 style={{ fontSize: '20px', fontWeight: 'bold', color: metrics.saldoDisponivel - totalAllocatedToGoals >= 0 ? 'var(--success)' : 'var(--danger)', marginTop: '4px' }}>
                        {formatCurrency(metrics.saldoDisponivel - totalAllocatedToGoals)}
                      </h4>
                    </div>
                  </div>

                  {metas.length === 0 ? (
                    <div className="empty-state" style={{ padding: '40px' }}>
                      <TrendingUp size={36} style={{ color: 'var(--text-secondary)', marginBottom: '12px', opacity: 0.5 }} />
                      <p>Nenhum objetivo estratégico cadastrado ainda.</p>
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Comece criando metas como "Viagem de Fim de Ano", "Independência Financeira" ou "Reserva de Emergência"!</span>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                      {metas.map(meta => {
                        const pctMeta = Math.min(100, Math.round((meta.valor_alocado / meta.valor_alvo) * 100)) || 0;
                        const isFinished = meta.valor_alocado >= meta.valor_alvo;
                        
                        return (
                          <div 
                            key={meta.id} 
                            style={{ 
                              background: 'rgba(255,255,255,0.01)', 
                              border: '1px solid rgba(255,255,255,0.05)', 
                              borderLeft: `4px solid ${meta.cor || '#3b82f6'}`, 
                              borderRadius: '8px', 
                              padding: '16px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '12px'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <div>
                                <h4 style={{ color: 'white', fontWeight: 'bold', fontSize: '16px' }}>{meta.nome}</h4>
                                {meta.prazo && <span className="tx-date" style={{ fontSize: '11px' }}>Prazo Estimado: {meta.prazo}</span>}
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button onClick={() => handleStartEditMeta(meta)} className="close-btn" style={{ color: 'var(--text-secondary)' }} title="Editar Objetivo">
                                  <Pencil size={12} />
                                </button>
                                <button onClick={() => handleDeleteMeta(meta.id, meta.nome)} className="close-btn" style={{ color: 'var(--danger)' }} title="Excluir Objetivo">
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>

                            {meta.descricao && <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0, fontStyle: 'italic' }}>{meta.descricao}</p>}

                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', margin: '4px 0' }}>
                                <span style={{ color: 'var(--text-secondary)' }}>Alocado: <strong>{formatCurrency(meta.valor_alocado)}</strong></span>
                                <span style={{ color: 'white' }}>Meta: <strong>{formatCurrency(meta.valor_alvo)}</strong></span>
                              </div>
                              <div className="progress-bar-container" style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${pctMeta}%`, background: isFinished ? 'var(--success)' : (meta.cor || '#3b82f6'), transition: 'width 0.3s ease' }}></div>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                                <span>Progresso: {pctMeta}%</span>
                                <span>Falta: {formatCurrency(Math.max(0, meta.valor_alvo - meta.valor_alocado))}</span>
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                              <button 
                                onClick={() => {
                                  setSelectedAllocationMeta(meta);
                                  setAllocationType('alocar');
                                  setAllocationAmount('');
                                  setShowAllocationModal(true);
                                }}
                                className="btn btn-secondary" 
                                style={{ flex: 1, padding: '5px', fontSize: '12px', background: 'rgba(255,255,255,0.03)' }}
                              >
                                Alocar Capital
                              </button>
                              <button 
                                onClick={() => {
                                  setSelectedAllocationMeta(meta);
                                  setAllocationType('resgatar');
                                  setAllocationAmount('');
                                  setShowAllocationModal(true);
                                }}
                                className="btn btn-secondary" 
                                style={{ flex: 1, padding: '5px', fontSize: '12px', background: 'rgba(255,255,255,0.03)' }}
                              >
                                Resgatar Capital
                              </button>
                            </div>
                          </div>
                        );
                      })}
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

          {activeTab === 'sync' && (
            <div className="panel">
              <div className="panel-header">
                <h3 className="panel-title"><Cloud size={18} /> Sincronização em Nuvem (Google Drive)</h3>
                <span className={`badge ${syncConfig.has_token ? 'success' : 'warning'}`}>
                  {syncConfig.has_token ? '● Conectado ao Google Drive' : '● Desconectado'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--glass-border)',
                  padding: '20px',
                  borderRadius: '12px',
                  display: 'flex',
                  gap: '16px',
                  alignItems: 'center'
                }}>
                  <div style={{
                    background: 'rgba(59, 130, 246, 0.1)',
                    color: 'var(--accent)',
                    padding: '12px',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <ShieldCheck size={28} />
                  </div>
                  <div>
                    <h4 style={{ margin: '0 0 4px', fontSize: '15px', color: 'white' }}>Arquitetura Segura Offline-First</h4>
                    <p className="card-subtext" style={{ margin: 0, lineHeight: '1.4' }}>
                      Todas as suas movimentações financeiras continuam sendo salvas **instantaneamente local na sua máquina** (através do SQLite), garantindo máxima velocidade mesmo sem internet. Quando online, o sistema faz backups em segundo plano no seu próprio Google Drive, evitando qualquer perda de dados.
                    </p>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <h4 style={{ margin: '0 0 4px', fontSize: '15px', color: 'var(--accent)', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                      1. Credenciais de API (Google Cloud Console)
                    </h4>
                    <p className="card-subtext" style={{ margin: 0 }}>
                      Para garantir total privacidade dos seus dados, a sincronização roda diretamente sob as suas credenciais gratuitas da Google API.
                    </p>
                    
                    <form onSubmit={handleSaveSyncSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="form-group">
                        <label className="form-label">Google Client ID:</label>
                        <input
                          type="text"
                          className="text-input"
                          placeholder="Cole o seu Client ID da Google API"
                          value={clientIdInput}
                          onChange={e => setClientIdInput(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Google Client Secret:</label>
                        <input
                          type="password"
                          className="text-input"
                          placeholder={syncConfig.has_secret ? '••••••••••••••••••••••••••••' : 'Cole o seu Client Secret'}
                          value={clientSecretInput}
                          onChange={e => setClientSecretInput(e.target.value)}
                        />
                      </div>
                      
                      <button type="submit" className="btn-secondary" style={{ width: '100%' }}>
                        Salvar Credenciais
                      </button>
                    </form>

                    {syncConfig.client_id && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
                        <button
                          onClick={handleConnectGoogleDrive}
                          className="btn-primary"
                          style={{
                            width: '100%',
                            background: syncConfig.has_token ? 'rgba(16, 185, 129, 0.1)' : 'var(--accent)',
                            color: syncConfig.has_token ? 'var(--success)' : 'white',
                            border: syncConfig.has_token ? '1px solid var(--success)' : 'none'
                          }}
                        >
                          <Activity size={18} /> {syncConfig.has_token ? 'Reconectar Conta Google' : 'Conectar Conta Google'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <h4 style={{ margin: '0 0 4px', fontSize: '15px', color: 'var(--accent)', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                      2. Controle de Sincronização
                    </h4>

                    {syncConfig.has_token ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '16px',
                          background: 'rgba(255,255,255,0.02)',
                          borderRadius: '10px',
                          border: '1px solid var(--glass-border)'
                        }}>
                          <div>
                            <span style={{ fontSize: '14px', fontWeight: 'bold', color: 'white' }}>Backup Automático</span>
                            <p className="card-subtext" style={{ margin: '2px 0 0' }}>Sincroniza em segundo plano após alterações</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleSyncEnabled(!syncConfig.sync_enabled)}
                            style={{
                              background: syncConfig.sync_enabled ? 'var(--success)' : 'rgba(255,255,255,0.1)',
                              border: 'none',
                              color: 'white',
                              padding: '6px 14px',
                              borderRadius: '20px',
                              fontSize: '12px',
                              fontWeight: 'bold',
                              cursor: 'pointer',
                              transition: 'all 0.2s'
                            }}
                          >
                            {syncConfig.sync_enabled ? 'ATIVADO' : 'DESATIVADO'}
                          </button>
                        </div>

                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Último backup realizado:</span>
                          <strong style={{ color: 'white' }}>
                            {syncConfig.last_sync_time ? new Date(syncConfig.last_sync_time).toLocaleString('pt-BR') : 'Nunca realizado'}
                          </strong>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '8px' }}>
                          <button 
                            onClick={handleSyncNow} 
                            disabled={isSyncing}
                            className="btn-secondary" 
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', opacity: isSyncing ? 0.5 : 1, cursor: isSyncing ? 'not-allowed' : 'pointer' }}
                          >
                            <RefreshCw size={16} className={isSyncing ? "spin" : ""} /> Backup Agora
                          </button>
                          <button 
                            onClick={handleRestoreNow} 
                            disabled={isSyncing}
                            className="btn-secondary" 
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', color: 'var(--danger)', opacity: isSyncing ? 0.5 : 1, cursor: isSyncing ? 'not-allowed' : 'pointer' }}
                          >
                            <Download size={16} /> Restaurar Backup
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{
                        padding: '30px 20px',
                        textAlign: 'center',
                        background: 'rgba(255,255,255,0.01)',
                        border: '1px dashed var(--glass-border)',
                        borderRadius: '12px',
                        color: 'var(--text-secondary)'
                      }}>
                        <CloudOff size={32} style={{ marginBottom: '10px', color: 'var(--text-secondary)' }} />
                        <p style={{ margin: '0 0 12px', fontSize: '14px', color: 'white' }}>Nenhuma conta conectada</p>
                        <p className="card-subtext" style={{ margin: 0 }}>
                          Configure o Client ID e Client Secret na primeira coluna e faça login com a sua conta do Google Drive para ativar a sincronização em nuvem.
                        </p>
                      </div>
                    )}

                    {syncActionMsg && (
                      <div className="validation-status-pill success" style={{ marginTop: '12px' }}>
                        <Check size={16} /> <span>{syncActionMsg}</span>
                      </div>
                    )}
                    {syncErrorMsg && (
                      <div className="validation-status-pill error" style={{ marginTop: '12px' }}>
                        <AlertTriangle size={16} /> <span>{syncErrorMsg}</span>
                      </div>
                    )}

                    <div style={{
                      marginTop: '16px',
                      background: 'rgba(255,255,255,0.01)',
                      border: '1px solid var(--glass-border)',
                      borderRadius: '8px',
                      padding: '16px'
                    }}>
                      <h5 style={{ margin: '0 0 10px', fontSize: '13px', color: 'white', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Info size={14} /> Como criar suas credenciais Google (1 minuto):
                      </h5>
                      <ol style={{ margin: 0, paddingLeft: '20px', fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '6px', lineHeight: '1.4' }}>
                        <li>Acesse o <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>Google Cloud Console</a> e crie um projeto novo.</li>
                        <li>Vá em <strong>API e Serviços</strong> &gt; <strong>Tela de consentimento OAuth</strong>, configure como teste ("Externo") e adicione seu e-mail.</li>
                        <li>Vá em <strong>Credenciais</strong> &gt; <strong>Criar Credenciais</strong> &gt; <strong>ID do cliente OAuth</strong>. Escolha <strong>Aplicativo da Web</strong>.</li>
                        <li>Em "Origens JavaScript autorizadas", adicione <code>http://localhost:5173</code> e <code>http://localhost:3001</code>.</li>
                        <li>Em "URIs de redirecionamento autorizados", adicione <code>http://localhost:3001/api/auth/google/callback</code>.</li>
                        <li>Copie o Client ID e Client Secret gerados e cole nos campos ao lado!</li>
                      </ol>
                    </div>

                  </div>

                </div>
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
                    {(() => {
                      const selectedAccount = contas.find(c => c.id.toString() === selectedAccountId);
                      const txMoeda = selectedAccount ? selectedAccount.moeda || 'BRL' : 'BRL';
                      const currencySymbols = { BRL: 'R$', USD: '$', EUR: '€', GBP: '£', ARS: '$', CLP: '$', UYU: '$' };
                      const currentSymbol = currencySymbols[txMoeda] || 'R$';
                      return (
                        <>
                          <span className="currency-symbol">{currentSymbol}</span>
                          <input type="text" className="value-display-input" placeholder="0,00" value={numericValue === 0 ? '' : formatCurrency(numericValue, txMoeda).replace(currentSymbol, '').trim()} onKeyDown={handleAmountKeyDown} readOnly autoFocus />
                        </>
                      );
                    })()}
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
                              ({installmentsCount}x de {(() => {
                                const selectedAccount = contas.find(c => c.id.toString() === selectedAccountId);
                                const txMoeda = selectedAccount ? selectedAccount.moeda || 'BRL' : 'BRL';
                                return formatCurrency(numericValue / installmentsCount, txMoeda);
                              })()})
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
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px', padding: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', animation: 'fadeIn 0.2s ease', alignItems: 'center' }}>
                      <input 
                        type="text" 
                        className="text-input" 
                        placeholder="Nome da categoria (ex: Salário)" 
                        value={newCategoryName} 
                        onChange={e => setNewCategoryName(e.target.value)} 
                        style={{ flex: '1 1 200px', padding: '8px 12px', fontSize: '13px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '8px' }}
                        autoFocus
                      />
                      <select
                        className="select-control"
                        value={newCategoryClass}
                        onChange={e => setNewCategoryClass(e.target.value)}
                        style={{ width: '130px', padding: '8px', fontSize: '13px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '8px' }}
                      >
                        <option value="essencial">Essencial (50%)</option>
                        <option value="variavel">Variável (30%)</option>
                        <option value="reserva">Reserva (20%)</option>
                      </select>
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
                        onClick={() => { setShowNewCategoryInput(false); setNewCategoryName(''); setNewCategoryClass('variavel'); }} 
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
                      <option key={c.id} value={c.id}>{c.nome} (Saldo: {formatCurrency(c.saldo, c.moeda)})</option>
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
                      <option key={c.id} value={c.id}>{c.nome} (Saldo: {formatCurrency(c.saldo, c.moeda)})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ marginBottom: '8px', display: 'block' }}>Visualizar / Selecionar Parcelas a Lançar</label>
                  <div style={{
                    background: 'rgba(0, 0, 0, 0.2)',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.05)',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}>
                    {(() => {
                      const remainingCount = instSingleAmount > 0 ? Math.max(1, Math.round(selectedLoanForInstallment.valor / instSingleAmount)) : 1;
                      const paidCount = selectedLoanForInstallment.status === 'liquidado' ? selectedLoanForInstallment.prazo_meses : (selectedLoanForInstallment.prazo_meses - remainingCount);
                      
                      return Array.from({ length: selectedLoanForInstallment.prazo_meses || 1 }, (_, idx) => {
                        const isPaid = idx < paidCount;
                        const isSelected = selectedPendingIndexes.includes(idx);
                        
                        if (isPaid) {
                          const isLastPaid = idx === paidCount - 1;
                          return (
                            <label key={idx} style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              gap: '10px', 
                              padding: '6px 8px', 
                              background: 'rgba(46, 204, 113, 0.05)', 
                              borderRadius: '6px', 
                              border: '1px solid rgba(46, 204, 113, 0.1)',
                              cursor: isLastPaid ? 'pointer' : 'not-allowed',
                              opacity: isLastPaid ? 1 : 0.6
                            }}>
                              <input 
                                type="checkbox" 
                                checked={true} 
                                disabled={!isLastPaid} 
                                onChange={(e) => {
                                  if (isLastPaid && !e.target.checked) {
                                    handleReverseInstallment(selectedLoanForInstallment.id, idx + 1);
                                  }
                                }}
                                style={{ accentColor: '#2ecc71', cursor: isLastPaid ? 'pointer' : 'not-allowed', width: '15px', height: '15px' }} 
                              />
                              <span style={{ 
                                textDecoration: isLastPaid ? 'none' : 'line-through', 
                                fontSize: '12px', 
                                color: '#2ecc71', 
                                fontWeight: 'bold' 
                              }}>
                                Parcela {idx + 1} de {selectedLoanForInstallment.prazo_meses} - Paga ({formatCurrency(instSingleAmount)})
                                {isLastPaid && <span style={{ marginLeft: '8px', fontSize: '9px', padding: '2px 6px', background: 'rgba(231, 76, 60, 0.2)', color: '#e74c3c', borderRadius: '4px', textTransform: 'uppercase', fontWeight: 'bold' }}>Desmarcar p/ Estornar</span>}
                              </span>
                            </label>
                          );
                        } else {
                          return (
                            <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '6px 8px', background: isSelected ? 'rgba(155, 89, 182, 0.1)' : 'rgba(255,255,255,0.02)', borderRadius: '6px', border: isSelected ? '1px solid rgba(155, 89, 182, 0.3)' : '1px solid rgba(255,255,255,0.04)', cursor: 'pointer', transition: 'all 0.2s' }}>
                              <input 
                                type="checkbox" 
                                checked={isSelected}
                                onChange={(e) => {
                                  let newSelections = [];
                                  if (e.target.checked) {
                                    // Check all pending installments up to this index
                                    for (let i = paidCount; i <= idx; i++) {
                                      newSelections.push(i);
                                    }
                                  } else {
                                    // Uncheck all pending installments from this index onwards
                                    for (let i = paidCount; i < idx; i++) {
                                      newSelections.push(i);
                                    }
                                  }
                                  setSelectedPendingIndexes(newSelections);
                                  const qty = newSelections.length;
                                  setInstQuantity(qty);
                                  setInstAmount((instSingleAmount * qty).toFixed(2));
                                  setInstDesc(selectedLoanForInstallment.tipo === 'a_pagar' 
                                    ? `Pagamento de ${qty} parcela(s) do Empréstimo: ${selectedLoanForInstallment.nome}` 
                                    : `Recebimento de ${qty} parcela(s) do Empréstimo: ${selectedLoanForInstallment.nome}`
                                  );
                                }}
                                style={{ accentColor: 'var(--accent)', cursor: 'pointer', width: '15px', height: '15px' }}
                              />
                              <span style={{ fontSize: '12px', color: isSelected ? 'white' : 'rgba(255,255,255,0.7)', fontWeight: isSelected ? 'bold' : 'normal' }}>
                                Parcela {idx + 1} de {selectedLoanForInstallment.prazo_meses} - Pendente ({formatCurrency(instSingleAmount)})
                              </span>
                            </label>
                          );
                        }
                      });
                    })()}
                  </div>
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

                <div className="form-group">
                  <label className="form-label">Moeda da Conta</label>
                  <select 
                    className="select-control" 
                    value={accMoeda} 
                    onChange={e => setAccMoeda(e.target.value)}
                  >
                    <option value="BRL">BRL - Real Brasileiro (R$)</option>
                    <option value="USD">USD - Dólar Americano ($)</option>
                    <option value="EUR">EUR - Euro (€)</option>
                    <option value="GBP">GBP - Libra Esterlina (£)</option>
                    <option value="ARS">ARS - Peso Argentino ($)</option>
                    <option value="CLP">CLP - Peso Chileno ($)</option>
                    <option value="UYU">UYU - Peso Uruguaio ($)</option>
                  </select>
                </div>

                {accMoeda !== 'BRL' && (
                  <div className="form-group">
                    <label className="form-label" style={{ color: 'var(--accent)' }}>
                      Cotação Manual (1 {accMoeda} = X BRL)
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      className="text-input"
                      style={{ borderColor: 'var(--accent)', boxShadow: '0 0 5px rgba(59, 130, 246, 0.2)' }}
                      placeholder={`Ex: ${(exchangeRates[accMoeda] || 5.0).toFixed(2)}`}
                      value={accCambioManual}
                      onChange={e => setAccCambioManual(e.target.value)}
                    />
                    <span className="card-subtext" style={{ display: 'block', marginTop: '4px', fontSize: '10px' }}>
                      Opcional. Se vazio, o sistema usará a cotação online de hoje do Google Finance (Atualmente: {exchangeRates[accMoeda] || '---'} BRL).
                    </span>
                  </div>
                )}

                {accType !== 'cartao_credito' ? (
                  <div className="form-group">
                    <label className="form-label">{editingAccount ? 'Saldo' : 'Saldo Inicial'} ({accMoeda === 'BRL' ? 'R$' : accMoeda})</label>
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

      {/* Pay Invoice & Bank Reconciliation Modal */}
      {showPayFaturaModal && (
        <div className="modal-overlay" onClick={() => setShowPayFaturaModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '15px' }}>
              <div>
                <h3 className="modal-title" style={{ color: '#2ecc71', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  <Check size={20} /> Conciliação & Pagamento
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Liquidar faturas e realizar ajuste automático de saldos
                </p>
              </div>
              <button onClick={() => setShowPayFaturaModal(false)} className="close-btn">&times;</button>
            </div>
            
            <div className="modal-body" style={{ padding: '20px 0' }}>
              {/* Summary Card */}
              <div style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid var(--glass-border)',
                borderRadius: '12px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Cartão selecionado:</span>
                  <span style={{ fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                    <span style={{
                      display: 'inline-block',
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: (contas.find(c => c.id.toString() === payFaturaCardId)?.cor) || '#820ad1'
                    }} />
                    {(contas.find(c => c.id.toString() === payFaturaCardId)?.nome) || 'Nenhum'}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Fatura de Referência:</span>
                  <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>
                    {(() => {
                      if (!payFaturaKey) return '';
                      const [yr, mn] = payFaturaKey.split('-');
                      const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
                      return `${months[parseInt(mn, 10) - 1]} de ${yr}`;
                    })()}
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Lançamentos Pendentes:</span>
                  <span style={{ fontWeight: '600', color: 'var(--warning)' }}>
                    {transacoes.filter(t => t.conta_id.toString() === payFaturaCardId && t.fatura_mes_ano === payFaturaKey && t.paga === 0).length} itens
                  </span>
                </div>

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px dashed rgba(255,255,255,0.05)'
                }}>
                  <span style={{ color: 'var(--text-primary)', fontWeight: '600', fontSize: '14px' }}>Total a Conciliar:</span>
                  <span style={{ color: '#2ecc71', fontWeight: '800', fontSize: '20px' }}>
                    {(() => {
                      const card = contas.find(c => c.id.toString() === payFaturaCardId);
                      const val = transacoes
                        .filter(t => t.conta_id.toString() === payFaturaCardId && t.fatura_mes_ano === payFaturaKey && t.paga === 0)
                        .reduce((sum, t) => sum + (t.tipo === 'despesa' ? t.valor : -t.valor), 0);
                      return formatCurrency(val, card ? card.moeda : 'BRL');
                    })()}
                  </span>
                </div>
              </div>

              {/* Payment Account Selector */}
              <div className="form-group" style={{ marginBottom: '0' }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: 'var(--text-primary)' }}>
                  Selecione a conta para débito do pagamento:
                </label>
                <select
                  className="select-control"
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)' }}
                  value={payFaturaAccountId}
                  onChange={e => setPayFaturaAccountId(e.target.value)}
                >
                  <option value="">Não debitar de nenhuma conta (Apenas marcar fatura)</option>
                  {contas
                    .filter(c => c.tipo !== 'cartao_credito')
                    .map(c => (
                      <option key={c.id} value={c.id}>
                        {c.nome} (Saldo: {formatCurrency(c.saldo, c.moeda)})
                      </option>
                    ))}
                </select>
                <p style={{ margin: '8px 0 0', fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                  💡 Ao escolher uma conta, o sistema criará automaticamente uma transação de débito nela e ajustará seu saldo físico.
                </p>
              </div>
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '15px' }}>
              <button
                type="button"
                onClick={() => setShowPayFaturaModal(false)}
                className="btn-secondary"
                style={{ padding: '10px 20px', borderRadius: '8px' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmPayFatura}
                className="btn-success"
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #2ecc71 0%, #27ae60 100%)',
                  color: 'white',
                  border: 'none',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(46, 204, 113, 0.2)'
                }}
              >
                Pagar e Conciliar
              </button>
            </div>
          </div>
        </div>
      )}

      {showMetaModal && (
        <div className="modal-overlay" style={{ display: 'flex' }}>
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '18px', fontWeight: '700', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendingUp size={20} /> {editingMeta ? 'Editar Objetivo Financeiro' : 'Novo Objetivo Financeiro'}
              </h3>
              <button onClick={() => setShowMetaModal(false)} className="close-btn" style={{ fontSize: '20px' }}>&times;</button>
            </div>
            <form onSubmit={handleCreateOrUpdateMeta}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px 0' }}>
                <div className="form-group">
                  <label className="form-label">Nome do Objetivo</label>
                  <input 
                    type="text" 
                    placeholder="Ex: Reserva de Emergência, Viagem, Aposentadoria" 
                    className="text-input" 
                    value={metaNome} 
                    onChange={e => setMetaNome(e.target.value)} 
                    required 
                  />
                </div>
                
                <div style={{ display: 'flex', gap: '12px' }}>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Valor Alvo (R$)</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      placeholder="0.00" 
                      className="text-input" 
                      value={metaValorAlvo} 
                      onChange={e => setMetaValorAlvo(e.target.value)} 
                      required 
                    />
                  </div>
                  
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Prazo Estimado (Ano/Mês)</label>
                    <input 
                      type="month" 
                      className="text-input" 
                      value={metaPrazo} 
                      onChange={e => setMetaPrazo(e.target.value)} 
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Cor do Indicador</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                    {['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#6b7280'].map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setMetaCor(c)}
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          background: c,
                          border: metaCor === c ? '2px solid white' : '2px solid transparent',
                          cursor: 'pointer',
                          boxShadow: metaCor === c ? '0 0 10px rgba(255,255,255,0.5)' : 'none',
                          transform: metaCor === c ? 'scale(1.1)' : 'scale(1)',
                          transition: 'all 0.1s ease'
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Descrição / Notas</label>
                  <textarea 
                    rows="3" 
                    placeholder="Descreva detalhes ou planos para este objetivo..." 
                    className="text-input" 
                    style={{ resize: 'vertical' }}
                    value={metaDescricao} 
                    onChange={e => setMetaDescricao(e.target.value)} 
                  />
                </div>
              </div>

              <div className="modal-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '15px' }}>
                <button type="button" onClick={() => setShowMetaModal(false)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '8px' }}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" style={{ padding: '10px 20px', borderRadius: '8px' }}>
                  {editingMeta ? 'Salvar Alterações' : 'Criar Objetivo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAllocationModal && selectedAllocationMeta && (
        <div className="modal-overlay" style={{ display: 'flex' }}>
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '18px', fontWeight: '700', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity size={20} /> {allocationType === 'alocar' ? 'Alocar Recursos' : 'Resgatar Recursos'}
              </h3>
              <button onClick={() => setShowAllocationModal(false)} className="close-btn" style={{ fontSize: '20px' }}>&times;</button>
            </div>
            <form onSubmit={handleAllocationSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px 0' }}>
                <div style={{ padding: '12px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <p style={{ fontSize: '13px', margin: 0, color: 'var(--text-secondary)' }}>Objetivo: <strong>{selectedAllocationMeta.nome}</strong></p>
                  <p style={{ fontSize: '13px', margin: '4px 0 0', color: 'var(--text-secondary)' }}>Já Alocado: <strong>{formatCurrency(selectedAllocationMeta.valor_alocado)}</strong> de {formatCurrency(selectedAllocationMeta.valor_alvo)}</p>
                  <p style={{ fontSize: '13px', margin: '4px 0 0', color: 'var(--text-secondary)' }}>Saldo Disponível Livre: <strong style={{ color: 'var(--success)' }}>{formatCurrency(metrics.saldoDisponivel - metas.reduce((sum, m) => sum + m.valor_alocado, 0))}</strong></p>
                </div>

                <div className="form-group">
                  <label className="form-label">Valor a {allocationType === 'alocar' ? 'Reservar / Alocar' : 'Resgatar'}</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    placeholder="0.00" 
                    className="text-input" 
                    value={allocationAmount} 
                    onChange={e => setAllocationAmount(e.target.value)} 
                    required 
                    autoFocus 
                  />
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px', lineHeight: '1.4' }}>
                    {allocationType === 'alocar' 
                      ? '💡 Isso fará uma reserva mental do seu saldo de caixa para este objetivo, diminuindo o seu saldo disponível livre.' 
                      : '💡 Isso liberará os recursos de volta para o seu saldo de caixa livre.'
                    }
                  </p>
                </div>
              </div>

              <div className="modal-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '15px' }}>
                <button type="button" onClick={() => setShowAllocationModal(false)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '8px' }}>
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className={allocationType === 'alocar' ? 'btn-primary' : 'btn-success'} 
                  style={{ 
                    padding: '10px 20px', 
                    borderRadius: '8px',
                    background: allocationType === 'alocar' ? 'var(--accent)' : '#2ecc71',
                    border: 'none',
                    color: 'white',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {allocationType === 'alocar' ? 'Confirmar Alocação' : 'Confirmar Resgate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBudgetConfigModal && (
        <div className="modal-overlay" style={{ display: 'flex' }}>
          <div className="modal-content" style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 style={{ fontSize: '18px', fontWeight: '700', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Settings size={20} /> Configurar Orçamento 50-30-20
              </h3>
              <button onClick={() => setShowBudgetConfigModal(false)} className="close-btn" style={{ fontSize: '20px' }}>&times;</button>
            </div>
            <form onSubmit={handleBudgetConfigSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '20px 0' }}>
                <div className="form-group">
                  <label className="form-label">Renda Mensal Líquida (R$)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    placeholder="Ex: 5000.00" 
                    className="text-input" 
                    value={monthlyIncomeInput} 
                    onChange={e => setMonthlyIncomeInput(e.target.value)} 
                    required 
                    autoFocus 
                  />
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px', lineHeight: '1.4' }}>
                    💡 Informe o valor total da sua renda líquida mensal (salários, rendimentos, etc.). O sistema dividirá automaticamente este valor nas proporções:
                  </p>
                  <ul style={{ fontSize: '11.5px', color: 'var(--text-secondary)', paddingLeft: '20px', margin: '6px 0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <li>🟢 <strong>50% (Essenciais)</strong>: {formatCurrency((parseFloat(monthlyIncomeInput) || 0) * 0.50)}</li>
                    <li>🟠 <strong>30% (Estilo de Vida)</strong>: {formatCurrency((parseFloat(monthlyIncomeInput) || 0) * 0.30)}</li>
                    <li>🟣 <strong>20% (Reserva & Metas)</strong>: {formatCurrency((parseFloat(monthlyIncomeInput) || 0) * 0.20)}</li>
                  </ul>
                </div>
              </div>

              <div className="modal-footer" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '15px' }}>
                <button type="button" onClick={() => setShowBudgetConfigModal(false)} className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '8px' }}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" style={{ padding: '10px 20px', borderRadius: '8px' }}>
                  Salvar e Atualizar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
