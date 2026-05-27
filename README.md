# 💰 FinAnual — Gestor de Propósitos Financeiros

<p align="center">
  <strong>Controle financeiro pessoal premium, offline-first, com visão de cartões, múltiplas moedas (câmbio manual ou online) e sincronização segura com Google Drive.</strong>
</p>

---

## 🏗️ Arquitetura do Sistema & Fluxo de Sincronização

Implementamos uma evolução arquitetônica baseada nos princípios **Offline-First** e **Privacidade por Design (Privacy-by-Design)**. A base de dados principal é local e instantânea, sincronizando em segundo plano de forma debouncada com a conta pessoal do próprio usuário no Google Drive.

```mermaid
graph TD
    subgraph Cliente [Frontend: React 19 + Vite 8]
        UI[Painel de Controle UI Premium]
        DB_L[Visualização e Lançamento Rápido]
    end

    subgraph Servidor [Backend Local: Express.js 5]
        API[Endpoints API REST]
        SQLite[(Banco de Dados SQLite3)]
        SyncMgr[Gerenciador de Sync Debounced]
        DB_Bak[(Cópia de Segurança .bak)]
    end

    subgraph Nuvem [Nuvem do Usuário: Google Drive]
        GDrive[Google Drive API REST v3]
        CloudDB[(Arquivo financeyear_backup.db)]
    end

    UI -->|1. Ações do Usuário| API
    API -->|2. Escrita Instantânea| SQLite
    SQLite -->|3. Resposta Imediata| UI
    
    API -->|4. Aciona Interceptador| SyncMgr
    SyncMgr -->|5. Debounce de 10s| SyncMgr
    SyncMgr -->|6. Upload Consistente| GDrive
    GDrive -->|7. Salva Backup Privado| CloudDB
    
    UI -->|8. Comando de Restauração| API
    API -->|9. Baixa Backup| GDrive
    API -->|10. Valida SQLite Header| API
    API -->|11. Cria Cópia de Segurança local| DB_Bak
    API -->|12. Sobrescreve & Reabre Banco| SQLite
```

---

## ✨ Funcionalidades Principais

- **Dashboard Completo** — Resumo geral com saldos, receitas, despesas e gráficos interativos.
- **Sincronização em Nuvem (Offline-First)** — Gravações locais instantâneas no SQLite com backup em segundo plano de 10s (debounced) para o seu próprio Google Drive.
- **Protocolo de Restauração Seguro** — O processo de restauração valida os cabeçalhos binários da base SQLite antes de escrever e faz uma cópia de segurança local (`financeyear.db.bak`) automática para permitir rollback garantido em caso de falha física.
- **Suporte a Múltiplas Moedas** — Controle de contas em dólares (como a **Nomad**), euros, libras e pesos chilenos/argentinos/uruguaios com conversão simultânea para BRL.
- **Cotação Manual Flexível** — Caso a internet caia ou você queira fixar a taxa do dia (ex: o câmbio exato cobrado na fatura do cartão), é possível inserir uma cotação manual que sobrepõe a busca automática por Google Finance.
- **Módulo de Empréstimos** — Simulação SAC e PRICE com amortização real, CET, IOF e seguro prestamista.
- **Regra 50-30-20 Automatizada** — Separação mental automática das categorias em despesas Essenciais, Variáveis e Investimentos.

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| **Frontend** | React 19 + Vite 8 |
| **UI/Icons** | Lucide React + CSS Custom Properties |
| **Backend** | Express.js 5 + Node.js `http`/`fs` |
| **DB Local** | SQLite3 (com suporte a concorrência assíncrona) |
| **Integração Nuvem** | Google Drive REST API v3 (OAuth2) |

---

## 🚀 Instalação & Uso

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

### Configurando o Google Drive Sync:
1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie um projeto novo.
2. Ative a **Google Drive API**.
3. Em **Tela de Consentimento OAuth**, crie uma tela do tipo "Externo" e inclua seu e-mail como usuário de teste.
4. Em **Credenciais**, crie um **ID do cliente OAuth** para Aplicativo Web:
   - *Origens JavaScript autorizadas*: `http://localhost:5173` e `http://localhost:3001`
   - *URIs de redirecionamento autorizados*: `http://localhost:3001/api/auth/google/callback`
5. Cole as credenciais geradas na aba **"Sincronização Nuvem"** do painel do FinAnual e clique em **Conectar Conta Google**!

---

## 🏦 Regras & Fórmulas Financeiras de Empréstimo

O sistema suporta simulações financeiras realistas comparadas com mercado:

- **Tabela PRICE** — Parcelas fixas com juros decrescentes
- **Tabela SAC** — Amortização constante com parcelas decrescentes
- **CET (Custo Efetivo Total)** — Cálculo automático incluindo IOF e seguros
- **Lançamento Automático** — Valor do empréstimo creditado como receita na conta

---

## 📄 Licença

Este projeto é de uso pessoal. Para uso comercial, entre em contato.

---

<p align="center">
  Desenvolvido com ❤️ para organização financeira inteligente e segura
</p>
