# 💰 FinanceYear — Gestor de Propósitos Financeiros

<p align="center">
  <strong>Controle financeiro pessoal moderno, offline-first, com visão mensal de cartões e módulo completo de empréstimos (SAC/PRICE).</strong>
</p>

---

## ✨ Funcionalidades

- **Dashboard Completo** — Resumo geral com saldos, receitas, despesas e gráficos interativos
- **Gestão de Contas** — Contas correntes, cartões de crédito e investimentos com cores personalizadas
- **Lançamento de Transações** — Categorização automática por palavras-chave, tags e vinculação a contas/faturas
- **Visão Mensal de Cartões** — Grid de faturas por mês com projeção de parcelas e empréstimos
- **Módulo de Empréstimos** — Simulação SAC e PRICE com amortização real, CET, IOF e seguro prestamista
- **Controle de Faturas** — Exclusão por fatura completa ou transação individual
- **Offline-First** — Funciona localmente com IndexedDB (Dexie) e sincroniza com backend SQLite
- **Portabilidade de Crédito** — Simulador de troca de banco com comparação de taxas

## 🛠️ Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| **Frontend** | React 19 + Vite 8 |
| **UI/Icons** | Lucide React + CSS Custom Properties |
| **DB Local** | Dexie (IndexedDB) |
| **Backend** | Express.js 5 |
| **DB Server** | SQLite3 |

## 🚀 Instalação

```bash
# Clone o repositório
git clone https://github.com/seu-usuario/FinanceYear.git
cd FinanceYear

# Instale as dependências
npm install

# Inicie o servidor backend (porta 3001)
npm run server

# Em outro terminal, inicie o frontend (porta 5173)
npm run dev
```

## 📦 Scripts Disponíveis

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Inicia o servidor de desenvolvimento Vite |
| `npm run server` | Inicia o backend Express + SQLite |
| `npm run build` | Gera o build de produção |
| `npm run preview` | Pré-visualiza o build de produção |
| `npm run lint` | Executa o ESLint |

## 📁 Estrutura do Projeto

```
FinanceYear/
├── public/              # Ícones e assets estáticos
├── src/
│   ├── App.jsx          # Componente principal (dashboard, modais, lógica)
│   ├── App.css          # Design system completo (dark mode, glassmorphism)
│   ├── db.js            # Configuração Dexie (IndexedDB offline)
│   ├── index.css        # Reset CSS e variáveis globais
│   └── main.jsx         # Entry point React
├── server.js            # API REST Express + SQLite
├── index.html           # HTML base com SEO
├── vite.config.js       # Configuração Vite
├── package.json         # Dependências e scripts
└── .gitignore           # Exclusões para Git
```

## 🏦 Módulo de Empréstimos

O sistema suporta simulações financeiras completas:

- **Tabela PRICE** — Parcelas fixas com juros decrescentes
- **Tabela SAC** — Amortização constante com parcelas decrescentes
- **CET (Custo Efetivo Total)** — Cálculo automático incluindo IOF e seguros
- **Projeção Mensal** — Parcelas distribuídas no grid mensal com transição de ano
- **Lançamento Automático** — Valor do empréstimo creditado como receita na conta

## 📄 Licença

Este projeto é de uso pessoal. Para uso comercial, entre em contato.

---

<p align="center">
  Desenvolvido com ❤️ para organização financeira inteligente
</p>
