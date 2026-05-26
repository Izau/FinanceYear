import Dexie from 'dexie';

export const db = new Dexie('FinanceYearDB');

// Define database schema
db.version(1).stores({
  transacoes: '++id, valor, tipo, data, categoria_id, descricao, conta_id, tag',
  contas: '++id, nome, tipo, saldo, limite, cor',
  categorias: '++id, nome, icone, cor, keywords',
  emprestimos: '++id, nome, tipo, valor, data, status, descricao'
});

// Populate default data if empty
db.on('populate', async () => {
  // Default Categories
  await db.categorias.bulkAdd([
    { nome: 'Alimentação', icone: 'Utensils', cor: '#FF6B6B', keywords: ['mercado', 'supermercado', 'restaurante', 'ifood', 'padaria', 'jantar', 'almoço', 'lanche', 'pizza'] },
    { nome: 'Transporte', icone: 'Car', cor: '#4DABF7', keywords: ['uber', 'combustivel', 'posto', 'gasolina', 'metro', 'onibus', 'pedagio', 'estacionamento'] },
    { nome: 'Moradia', icone: 'Home', cor: '#51CF66', keywords: ['aluguel', 'condominio', 'luz', 'agua', 'internet', 'gas', 'reforma'] },
    { nome: 'Saúde', icone: 'Activity', cor: '#FF922B', keywords: ['farmacia', 'medico', 'consulta', 'dentista', 'remedio', 'exame'] },
    { nome: 'Lazer', icone: 'Sparkles', cor: '#F06595', keywords: ['cinema', 'show', 'viagem', 'jogos', 'netflix', 'spotify', 'bar', 'festa'] },
    { nome: 'Educação', icone: 'BookOpen', cor: '#845EF7', keywords: ['curso', 'faculdade', 'livro', 'mensalidade', 'escola', 'material'] },
    { nome: 'Investimentos', icone: 'TrendingUp', cor: '#20C997', keywords: ['rico', 'tesouro', 'acoes', 'fundo', 'poupanca', 'cdb'] },
    { nome: 'Geral / Outros', icone: 'HelpCircle', cor: '#A6A7AB', keywords: [] }
  ]);

  // Default Accounts (zeroed balances - user fills in their own)
  await db.contas.bulkAdd([
    { nome: 'Nubank (Crédito)', tipo: 'cartao_credito', saldo: 0.00, limite: 5000.00, cor: '#820ad1' },
    { nome: 'PicPay (Carteira)', tipo: 'conta_corrente', saldo: 0.00, limite: 0.00, cor: '#21c25e' },
    { nome: 'Mercado Pago (Crédito)', tipo: 'cartao_credito', saldo: 0.00, limite: 5000.00, cor: '#009ee3' },
    { nome: 'C6 Bank (Crédito)', tipo: 'cartao_credito', saldo: 0.00, limite: 3000.00, cor: '#000000' },
    { nome: 'Rico Investimentos', tipo: 'investimento', saldo: 0.00, limite: 0.00, cor: '#f7931e' },
    { nome: 'Carrefour (Crédito)', tipo: 'cartao_credito', saldo: 0.00, limite: 2000.00, cor: '#005ca9' }
  ]);
});
