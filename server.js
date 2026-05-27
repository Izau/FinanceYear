import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Request logger middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  if (['POST', 'PUT', 'DELETE'].includes(req.method) && !req.url.startsWith('/api/sync/')) {
    res.on('finish', () => {
      triggerBackgroundSync().catch(e => console.error('Failed to trigger background sync:', e));
    });
  }
  next();
});

// Initialize SQLite database
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'financeyear.db');

let db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to local SQLite database at:', dbPath);
    initializeDatabase();
  }
});

// Simple async queue to serialize SQLite write transactions and prevent SQLITE_ERROR concurrently
let writeQueue = Promise.resolve();
const queueWrite = (operation) => {
  return new Promise((resolve, reject) => {
    writeQueue = writeQueue
      .then(() => operation())
      .then(resolve)
      .catch(reject);
  });
};

// Helper to run database queries wrapped in Promises
const dbRun = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(query, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
};

const dbAll = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const dbGet = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

// Database initialization & seeding
async function initializeDatabase() {
  try {
    // 1. Create Tables
    await dbRun(`
      CREATE TABLE IF NOT EXISTS categorias (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        icone TEXT NOT NULL,
        cor TEXT NOT NULL,
        keywords TEXT NOT NULL
      )
    `);

    await dbRun(`
      CREATE TABLE IF NOT EXISTS contas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        tipo TEXT NOT NULL,
        saldo REAL NOT NULL,
        limite REAL NOT NULL,
        cor TEXT NOT NULL,
        dia_fechamento INTEGER DEFAULT 15,
        moeda TEXT DEFAULT 'BRL'
      )
    `);

    await dbRun(`
      CREATE TABLE IF NOT EXISTS transacoes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        valor REAL NOT NULL,
        tipo TEXT NOT NULL,
        data TEXT NOT NULL,
        categoria_id INTEGER,
        descricao TEXT,
        conta_id INTEGER,
        tag TEXT,
        fatura_mes_ano TEXT,
        paga INTEGER DEFAULT 1,
        moeda TEXT DEFAULT 'BRL',
        FOREIGN KEY (categoria_id) REFERENCES categorias(id),
        FOREIGN KEY (conta_id) REFERENCES contas(id)
      )
    `);

    try {
      await dbRun('ALTER TABLE transacoes ADD COLUMN fatura_mes_ano TEXT');
      console.log('Added fatura_mes_ano column to transacoes table.');
    } catch (e) {
      // Column already exists, ignore
    }

    try {
      await dbRun('ALTER TABLE transacoes ADD COLUMN paga INTEGER DEFAULT 1');
      console.log('Added paga column to transacoes table.');
    } catch (e) {
      // Column already exists, ignore
    }

    try {
      await dbRun('ALTER TABLE contas ADD COLUMN dia_fechamento INTEGER DEFAULT 15');
      console.log('Added dia_fechamento column to contas table.');
    } catch (e) {
      // Column already exists, ignore
    }

    await dbRun(`
      CREATE TABLE IF NOT EXISTS emprestimos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        tipo TEXT NOT NULL,
        valor REAL NOT NULL,
        data TEXT NOT NULL,
        status TEXT NOT NULL,
        descricao TEXT
      )
    `);

    const colList = [
      ['tipo_amortizacao', 'TEXT'],
      ['taxa_juros_mensal', 'REAL'],
      ['taxa_cet_mensal', 'REAL'],
      ['prazo_meses', 'INTEGER'],
      ['iof_financiado', 'REAL'],
      ['seguro_prestamista', 'REAL'],
      ['valor_principal', 'REAL'],
      ['salario_beneficio', 'REAL'],
      ['is_consignado', 'INTEGER DEFAULT 0'],
      ['renegociacao_dividas_origem', 'TEXT'],
      ['seguro_prestamista_apolice', 'TEXT'],
      ['capitalizacao_pic', 'TEXT'],
      ['data_contratacao', 'TEXT']
    ];

    for (const [colName, colType] of colList) {
      try {
        await dbRun(`ALTER TABLE emprestimos ADD COLUMN ${colName} ${colType}`);
        console.log(`Added column ${colName} to emprestimos table.`);
      } catch (e) {
        // Column already exists, ignore
      }
    }

    // Metas (Goals) Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS metas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        valor_alvo REAL NOT NULL,
        valor_alocado REAL DEFAULT 0,
        prazo TEXT,
        cor TEXT,
        descricao TEXT
      )
    `);

    // Settings (Configuracoes) Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS configuracoes (
        chave TEXT PRIMARY KEY,
        valor TEXT NOT NULL
      )
    `);

    // Seed default setting
    await dbRun("INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES ('renda_mensal', '5000')");

    // Add class_503020 column to categorias table if not exists
    try {
      await dbRun("ALTER TABLE categorias ADD COLUMN class_503020 TEXT DEFAULT 'variavel'");
      console.log('Added class_503020 column to categorias table.');
    } catch (e) {
      // Column already exists, ignore
    }

    // Add moeda column to contas table if not exists
    try {
      await dbRun("ALTER TABLE contas ADD COLUMN moeda TEXT DEFAULT 'BRL'");
      console.log('Added moeda column to contas table.');
    } catch (e) {
      // Column already exists, ignore
    }

    // Add cambio_manual column to contas table if not exists
    try {
      await dbRun("ALTER TABLE contas ADD COLUMN cambio_manual REAL DEFAULT NULL");
      console.log('Added cambio_manual column to contas table.');
    } catch (e) {
      // Column already exists, ignore
    }

    // Add moeda column to transacoes table if not exists
    try {
      await dbRun("ALTER TABLE transacoes ADD COLUMN moeda TEXT DEFAULT 'BRL'");
      console.log('Added moeda column to transacoes table.');
    } catch (e) {
      // Column already exists, ignore
    }

    // Run database migrations/seeding updates for default classifications
    try {
      await dbRun("UPDATE categorias SET class_503020 = 'essencial' WHERE nome IN ('Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação')");
      await dbRun("UPDATE categorias SET class_503020 = 'reserva' WHERE nome = 'Investimentos'");
      await dbRun("UPDATE categorias SET class_503020 = 'variavel' WHERE nome IN ('Lazer', 'Geral / Outros')");
    } catch (e) {
      console.error('Error updating category 50-30-20 classifications:', e);
    }

    // 2. Populate default data if tables are empty
    const categoryCount = await dbGet('SELECT COUNT(*) as count FROM categorias');
    if (categoryCount.count === 0) {
      console.log('Seeding default SQLite database data...');
      
      // Default Categories
      const categories = [
        ['Alimentação', 'Utensils', '#FF6B6B', 'mercado,supermercado,restaurante,ifood,padaria,jantar,almoço,lanche,pizza', 'essencial'],
        ['Transporte', 'Car', '#4DABF7', 'uber,combustivel,posto,gasolina,metro,onibus,pedagio,estacionamento', 'essencial'],
        ['Moradia', 'Home', '#51CF66', 'aluguel,condominio,luz,agua,internet,gas,reforma', 'essencial'],
        ['Saúde', 'Activity', '#FF922B', 'farmacia,medico,consulta,dentista,remedio,exame', 'essencial'],
        ['Lazer', 'Sparkles', '#F06595', 'cinema,show,viagem,jogos,netflix,spotify,bar,festa', 'variavel'],
        ['Educação', 'BookOpen', '#845EF7', 'curso,faculdade,livro,mensalidade,escola,material', 'essencial'],
        ['Investimentos', 'TrendingUp', '#20C997', 'rico,tesouro,acoes,fundo,poupanca,cdb', 'reserva'],
        ['Geral / Outros', 'HelpCircle', '#A6A7AB', '', 'variavel']
      ];

      for (const cat of categories) {
        await dbRun('INSERT INTO categorias (nome, icone, cor, keywords, class_503020) VALUES (?, ?, ?, ?, ?)', cat);
      }

      // Default Accounts (Zeroed out!)
      const accounts = [
        ['Nubank (Crédito)', 'cartao_credito', 0.00, 5000.00, '#820ad1'],
        ['PicPay (Crédito)', 'cartao_credito', 0.00, 2000.00, '#21c25e'],
        ['Mercado Pago (Crédito)', 'cartao_credito', 0.00, 5000.00, '#009ee3'],
        ['Mercado Pago (Conta)', 'conta_corrente', 0.00, 0.00, '#009ee3'],
        ['C6 Bank (Crédito)', 'cartao_credito', 0.00, 3000.00, '#000000'],
        ['Rico (Crédito)', 'cartao_credito', 0.00, 4000.00, '#f7931e'],
        ['Carrefour (Crédito)', 'cartao_credito', 0.00, 2000.00, '#005ca9'],
        ['Itaú (Conta)', 'conta_corrente', 0.00, 0.00, '#ec7000'],
        ['Bradesco (Conta)', 'conta_corrente', 0.00, 0.00, '#cc092f']
      ];

      for (const acc of accounts) {
        await dbRun('INSERT INTO contas (nome, tipo, saldo, limite, cor) VALUES (?, ?, ?, ?, ?)', acc);
      }

      console.log('SQLite database seeded with clean default schemas and zeroed balances.');
    }
  } catch (err) {
    console.error('Error seeding database:', err.message);
  }
}

// Helper to fetch rates
const fallbackRates = {
  BRL: 1.0,
  USD: 5.25,
  EUR: 5.70,
  GBP: 6.65,
  ARS: 0.006,
  CLP: 0.0058,
  UYU: 0.135
};

async function fetchGoogleFinanceRate(fromCurrency, toCurrency) {
  try {
    const res = await fetch(`https://www.google.com/finance/quote/${fromCurrency}-${toCurrency}`);
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/data-last-price="([^"]+)"/);
    if (match && match[1]) {
      const val = parseFloat(match[1]);
      if (!isNaN(val) && val > 0) {
        return val;
      }
    }
  } catch (err) {
    console.error(`Error fetching Google Finance rate for ${fromCurrency}-${toCurrency}:`, err.message);
  }
  return null;
}

async function getRates() {
  const rates = { ...fallbackRates };
  
  // Primary: Fetch live quotes directly from Google Finance
  const usdRate = await fetchGoogleFinanceRate('USD', 'BRL');
  if (usdRate) {
    rates.USD = parseFloat(usdRate.toFixed(4));
    console.log(`[Google Finance] USD-BRL rate: ${rates.USD}`);
  }
  
  const eurRate = await fetchGoogleFinanceRate('EUR', 'BRL');
  if (eurRate) {
    rates.EUR = parseFloat(eurRate.toFixed(4));
    console.log(`[Google Finance] EUR-BRL rate: ${rates.EUR}`);
  }

  const gbpRate = await fetchGoogleFinanceRate('GBP', 'BRL');
  if (gbpRate) {
    rates.GBP = parseFloat(gbpRate.toFixed(4));
    console.log(`[Google Finance] GBP-BRL rate: ${rates.GBP}`);
  }

  // Secondary: Fetch other global currencies from er-api
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/BRL');
    if (response.ok) {
      const data = await response.json();
      if (data.result === 'success' && data.rates) {
        for (const [currency, rate] of Object.entries(data.rates)) {
          if (rate > 0) {
            if (currency !== 'USD' && currency !== 'EUR' && currency !== 'GBP') {
              rates[currency] = parseFloat((1 / rate).toFixed(4));
            }
          }
        }
      }
    }
  } catch (err) {
    console.log('Error fetching er-api rates, using Google Finance & fallbacks:', err.message);
  }
  
  return rates;
}

// Helper for settings from DB
async function getConfig(chave) {
  try {
    const rows = await dbAll('SELECT valor FROM configuracoes WHERE chave = ?', [chave]);
    if (rows && rows.length > 0) {
      return rows[0].valor;
    }
  } catch (e) {
    // ignore
  }
  return null;
}

async function setConfig(chave, valor) {
  await dbRun('INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES (?, ?)', [chave, valor]);
}

// Google Drive Sync Core Functions
async function getGoogleAccessToken() {
  const client_id = await getConfig('google_client_id');
  const client_secret = await getConfig('google_client_secret');
  const refresh_token = await getConfig('google_refresh_token');

  if (!client_id || !client_secret || !refresh_token) {
    return null;
  }

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id,
        client_secret,
        refresh_token,
        grant_type: 'refresh_token'
      })
    });

    if (!res.ok) {
      throw new Error(`Token refresh failed: ${await res.text()}`);
    }

    const data = await res.json();
    return data.access_token;
  } catch (err) {
    console.error('Error refreshing Google Access Token:', err.message);
    return null;
  }
}

async function uploadDbToGoogleDrive() {
  const accessToken = await getGoogleAccessToken();
  if (!accessToken) {
    console.log('[Google Drive] Sync skipped: No Google access token available.');
    return false;
  }

  console.log('[Google Drive] Starting database sync backup...');
  try {
    const searchRes = await fetch(
      'https://www.googleapis.com/drive/v3/files?q=name%3D%27financeyear_backup.db%27+and+trashed%3Dfalse',
      {
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    );

    if (!searchRes.ok) {
      throw new Error(`Failed to search files: ${await searchRes.text()}`);
    }

    const searchData = await searchRes.json();
    let fileId = null;

    if (searchData.files && searchData.files.length > 0) {
      fileId = searchData.files[0].id;
      console.log(`[Google Drive] Found existing backup file with ID: ${fileId}`);
    } else {
      const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: 'financeyear_backup.db',
          mimeType: 'application/x-sqlite3'
        })
      });

      if (!createRes.ok) {
        throw new Error(`Failed to create file: ${await createRes.text()}`);
      }

      const createData = await createRes.json();
      fileId = createData.id;
      console.log(`[Google Drive] Created new backup file with ID: ${fileId}`);
    }

    const dbBuffer = fs.readFileSync(dbPath);

    const uploadRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/x-sqlite3',
          'Content-Length': dbBuffer.length
        },
        body: dbBuffer
      }
    );

    if (!uploadRes.ok) {
      throw new Error(`Failed to upload media: ${await uploadRes.text()}`);
    }

    console.log('[Google Drive] Backup upload successful!');
    const nowStr = new Date().toISOString();
    await setConfig('google_last_sync_time', nowStr);
    return true;
  } catch (err) {
    console.error('[Google Drive] Sync backup failed:', err.message);
    return false;
  }
}

async function downloadDbFromGoogleDrive() {
  const accessToken = await getGoogleAccessToken();
  if (!accessToken) return false;

  try {
    const searchRes = await fetch(
      'https://www.googleapis.com/drive/v3/files?q=name%3D%27financeyear_backup.db%27+and+trashed%3Dfalse',
      {
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    );

    if (!searchRes.ok) throw new Error('Falha ao pesquisar backup no Google Drive.');
    const searchData = await searchRes.json();

    if (!searchData.files || searchData.files.length === 0) {
      console.log('[Google Drive] No backup file found to restore.');
      return false;
    }

    const fileId = searchData.files[0].id;
    console.log(`[Google Drive] Restoring from file ID: ${fileId}...`);

    const downloadRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    );

    if (!downloadRes.ok) {
      throw new Error(`Failed to download database: ${await downloadRes.text()}`);
    }

    const dbArrayBuffer = await downloadRes.arrayBuffer();
    const buffer = Buffer.from(dbArrayBuffer);

    // SAFETY CHECK: Verify SQLite database header
    if (buffer.length < 100) {
      throw new Error('O arquivo de backup no Google Drive está vazio ou corrompido.');
    }
    const headerStr = buffer.toString('utf8', 0, 15);
    if (!headerStr.startsWith('SQLite format 3')) {
      throw new Error('O arquivo baixado não é um banco de dados SQLite válido (formato incorreto).');
    }

    // Make local backup of the current database before overwriting
    const dbBackupLocalPath = dbPath + '.bak';
    try {
      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, dbBackupLocalPath);
        console.log('[Google Drive] Safe local backup created at financeyear.db.bak');
      }
    } catch (errBackup) {
      console.error('[Google Drive] Failed to create local safety backup:', errBackup.message);
    }

    console.log('[Google Drive] Closing current SQLite DB connection for overwrite...');
    await new Promise((resolve) => db.close(resolve));

    try {
      fs.writeFileSync(dbPath, buffer);
      console.log('[Google Drive] Overwrote financeyear.db with backup!');
    } catch (errWrite) {
      // Revert to local backup if write failed
      if (fs.existsSync(dbBackupLocalPath)) {
        fs.copyFileSync(dbBackupLocalPath, dbPath);
        console.log('[Google Drive] Reverted to safe local backup after write failure.');
      }
      throw errWrite;
    }

    await new Promise((resolve, reject) => {
      db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
          console.error('Error reopening DB:', err.message);
          // Attempt to revert to local backup if reopen failed
          if (fs.existsSync(dbBackupLocalPath)) {
            try {
              fs.copyFileSync(dbBackupLocalPath, dbPath);
              db = new sqlite3.Database(dbPath, (errRevert) => {
                if (errRevert) reject(errRevert);
                else {
                  console.log('[Google Drive] Reverted to safe local backup after reopening error.');
                  resolve();
                }
              });
            } catch (revertErr) {
              reject(revertErr);
            }
          } else {
            reject(err);
          }
        } else {
          console.log('[Google Drive] Reopened database successfully after restore!');
          resolve();
        }
      });
    });

    return true;
  } catch (err) {
    console.error('[Google Drive] Restore failed:', err.message);
    throw err;
  }
}

let syncTimeout = null;
async function triggerBackgroundSync() {
  const enabled = await getConfig('google_sync_enabled');
  if (enabled !== 'true') return;

  if (syncTimeout) {
    clearTimeout(syncTimeout);
  }

  syncTimeout = setTimeout(async () => {
    try {
      await uploadDbToGoogleDrive();
    } catch (e) {
      console.error('Background sync error:', e);
    }
  }, 10000);
}


// Google Drive Sync API endpoints

app.get('/api/sync/config', async (req, res) => {
  try {
    const clientId = await getConfig('google_client_id') || '';
    const clientSecret = await getConfig('google_client_secret') || '';
    const refreshToken = await getConfig('google_refresh_token') || '';
    const syncEnabled = await getConfig('google_sync_enabled') === 'true';
    const lastSyncTime = await getConfig('google_last_sync_time') || '';

    res.json({
      client_id: clientId,
      has_secret: !!clientSecret,
      has_token: !!refreshToken,
      sync_enabled: syncEnabled,
      last_sync_time: lastSyncTime
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sync/config', async (req, res) => {
  const { client_id, client_secret, sync_enabled } = req.body;
  try {
    if (client_id !== undefined) await setConfig('google_client_id', client_id);
    if (client_secret !== undefined) await setConfig('google_client_secret', client_secret);
    if (sync_enabled !== undefined) await setConfig('google_sync_enabled', sync_enabled ? 'true' : 'false');
    res.json({ message: 'Sync settings updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/sync/auth-url', async (req, res) => {
  try {
    const clientId = await getConfig('google_client_id');
    if (!clientId) {
      return res.status(400).json({ error: 'Configure o Google Client ID primeiro.' });
    }
    const redirectUri = `http://localhost:3001/api/auth/google/callback`;
    const url = `https://accounts.google.com/o/oauth2/v2/auth?` + new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/drive.file',
      access_type: 'offline',
      prompt: 'consent'
    }).toString();

    res.json({ url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/google/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).send('OAuth Code missing');
  }

  try {
    const clientId = await getConfig('google_client_id');
    const clientSecret = await getConfig('google_client_secret');
    const redirectUri = `http://localhost:3001/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });

    if (!tokenRes.ok) {
      throw new Error(`Token exchange failed: ${await tokenRes.text()}`);
    }

    const data = await tokenRes.json();
    if (data.refresh_token) {
      await setConfig('google_refresh_token', data.refresh_token);
    }
    if (data.access_token) {
      await setConfig('google_access_token', data.access_token);
    }

    // Enable sync automatically upon successful authorization
    await setConfig('google_sync_enabled', 'true');

    // Trigger initial upload/backup
    uploadDbToGoogleDrive().catch(e => console.error('Initial background backup failed:', e));

    // Redirect user back to the web UI with a success search parameter
    res.redirect('http://localhost:5173/?sync_auth=success');
  } catch (err) {
    res.status(500).send(`Erro ao autenticar com o Google Drive: ${err.message}`);
  }
});

app.post('/api/sync/now', async (req, res) => {
  try {
    const success = await uploadDbToGoogleDrive();
    if (success) {
      res.json({ message: 'Backup concluído com sucesso no seu Google Drive!' });
    } else {
      res.status(500).json({ error: 'Erro ao fazer backup no Google Drive. Verifique a autenticação.' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sync/restore', async (req, res) => {
  try {
    const success = await downloadDbFromGoogleDrive();
    if (success) {
      res.json({ message: 'Seu banco de dados foi restaurado com sucesso do Google Drive!' });
    } else {
      res.status(500).json({ error: 'Nenhum backup encontrado ou erro ao restaurar do Google Drive.' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST Endpoints

// 1. Get dashboard data
app.get('/api/dashboard', async (req, res) => {
  try {
    const [transacoes, contas, categorias, emprestimos, metas, configuracoes, taxas] = await Promise.all([
      dbAll('SELECT * FROM transacoes ORDER BY data DESC, id DESC'),
      dbAll('SELECT * FROM contas'),
      dbAll('SELECT * FROM categorias'),
      dbAll('SELECT * FROM emprestimos ORDER BY id DESC'),
      dbAll('SELECT * FROM metas ORDER BY id DESC'),
      dbAll('SELECT * FROM configuracoes'),
      getRates()
    ]);

    // Format keywords back into array
    const formattedCategories = categorias.map(c => ({
      ...c,
      keywords: c.keywords ? c.keywords.split(',') : []
    }));

    // Convert configuracoes to key-value object
    const configMap = {};
    configuracoes.forEach(cfg => {
      configMap[cfg.chave] = cfg.valor;
    });

    res.json({
      transacoes,
      contas,
      categorias: formattedCategories,
      emprestimos,
      metas,
      configuracoes: configMap,
      rates: taxas
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Add Transaction
app.post('/api/transacoes', async (req, res) => {
  const { valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano, paga, moeda } = req.body;

  if (!valor || !tipo || !conta_id) {
    return res.status(400).json({ error: 'Fields valor, tipo and conta_id are required' });
  }

  // Retrieve account info first to check type, closing date, and base currency
  db.get('SELECT tipo, dia_fechamento, moeda FROM contas WHERE id = ?', [conta_id], (accErr, account) => {
    if (accErr) {
      return res.status(500).json({ error: accErr.message });
    }
    if (!account) {
      return res.status(404).json({ error: 'Account not found' });
    }

    const isCreditCard = account.tipo === 'cartao_credito';
    let finalFaturaMesAno = fatura_mes_ano || null;

    // Automatically calculate next credit card invoice month if missing
    if (isCreditCard && !finalFaturaMesAno && data) {
      const [year, month, day] = data.split('-').map(Number);
      const diaFechamento = account.dia_fechamento || 15;
      let faturaMonth = month;
      let faturaYear = year;
      if (day > diaFechamento) {
        faturaMonth += 1;
        if (faturaMonth > 12) {
          faturaMonth = 1;
          faturaYear += 1;
        }
      }
      finalFaturaMesAno = `${faturaYear}-${String(faturaMonth).padStart(2, '0')}`;
    }

    const resolvedPaga = paga !== undefined ? parseInt(paga) : (isCreditCard ? 0 : 1);
    const finalMoeda = moeda || account.moeda || 'BRL';

    queueWrite(() => {
      return new Promise((resolve) => {
        db.serialize(() => {
          db.run('BEGIN TRANSACTION');

          db.run(
            'INSERT INTO transacoes (valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano, paga, moeda) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [valor, tipo, data, categoria_id, descricao, conta_id, tag, finalFaturaMesAno, resolvedPaga, finalMoeda],
            function (err) {
              if (err) {
                db.run('ROLLBACK');
                res.status(500).json({ error: err.message });
                return resolve();
              }

              const transId = this.lastID;

              // Only adjust the account balance if it is NOT a credit card!
              if (!isCreditCard) {
                const change = tipo === 'receita' ? valor : -valor;
                db.run(
                  'UPDATE contas SET saldo = saldo + ? WHERE id = ?',
                  [change, conta_id],
                  (updateErr) => {
                    if (updateErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: updateErr.message });
                      return resolve();
                    }

                    db.run('COMMIT', (commitErr) => {
                      if (commitErr) {
                        db.run('ROLLBACK');
                        res.status(500).json({ error: commitErr.message });
                      } else {
                        res.json({ id: transId, message: 'Transaction added successfully' });
                      }
                      resolve();
                    });
                  }
                );
              } else {
                // If it is a credit card, do NOT change card balance in the database!
                db.run('COMMIT', (commitErr) => {
                  if (commitErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: commitErr.message });
                  } else {
                    res.json({ id: transId, message: 'Credit card transaction recorded successfully (invoice assigned)' });
                  }
                  resolve();
                });
              }
            }
          );
        });
      });
    });
  });
});

// 3. Delete Transaction (with balance reversal and cascading loan update)
app.delete('/api/transacoes/:id', async (req, res) => {
  const { id } = req.params;

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.get('SELECT valor, tipo, conta_id, descricao FROM transacoes WHERE id = ?', [id], (err, tx) => {
          if (err) {
            res.status(500).json({ error: err.message });
            return resolve();
          }
          if (!tx) {
            res.status(404).json({ error: 'Transaction not found' });
            return resolve();
          }

          // Query the account info to check its type
          db.get('SELECT tipo FROM contas WHERE id = ?', [tx.conta_id], (accErr, account) => {
            if (accErr) {
              res.status(500).json({ error: accErr.message });
              return resolve();
            }

            const isCreditCard = account && account.tipo === 'cartao_credito';

            db.run('BEGIN TRANSACTION');

            db.run('DELETE FROM transacoes WHERE id = ?', [id], (deleteErr) => {
              if (deleteErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: deleteErr.message });
                return resolve();
              }

              // Revert the balance impact on the account ONLY if it's NOT a credit card!
              if (!isCreditCard) {
                const change = tx.tipo === 'receita' ? -tx.valor : tx.valor;
                db.run(
                  'UPDATE contas SET saldo = saldo + ? WHERE id = ?',
                  [change, tx.conta_id],
                  (updateErr) => {
                    if (updateErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: updateErr.message });
                      return resolve();
                    }
                    finishDelete();
                  }
                );
              } else {
                finishDelete();
              }

              function finishDelete() {
                // Check if this transaction was a loan installment payment/receipt
                let loanName = null;
                let isInstallment = false;
                if (tx.descricao && tx.descricao.includes('Empréstimo: ')) {
                  const idx = tx.descricao.indexOf('Empréstimo: ');
                  loanName = tx.descricao.substring(idx + 'Empréstimo: '.length).trim();
                  if (tx.descricao.includes('Pagamento') || tx.descricao.includes('Recebimento') || tx.descricao.includes('Parcela')) {
                    isInstallment = true;
                  }
                }

                if (loanName && isInstallment) {
                  // If it's a paid installment, add its value back to the loan's remaining balance
                  db.run(
                    "UPDATE emprestimos SET valor = valor + ?, status = 'pendente' WHERE nome = ?",
                    [tx.valor, loanName],
                    (loanErr) => {
                      if (loanErr) {
                        db.run('ROLLBACK');
                        res.status(500).json({ error: loanErr.message });
                        return resolve();
                      }
                      db.run('COMMIT', (commitErr) => {
                        if (commitErr) {
                          db.run('ROLLBACK');
                          res.status(500).json({ error: commitErr.message });
                        } else {
                          res.json({ message: 'Transação excluída, saldo estornado e saldo do empréstimo restaurado!' });
                        }
                        resolve();
                      });
                    }
                  );
                } else {
                  db.run('COMMIT', (commitErr) => {
                    if (commitErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: commitErr.message });
                    } else {
                      res.json({ message: 'Transaction deleted and balance reversed' });
                    }
                    resolve();
                  });
                }
              }
            });
          });
        });
      });
    });
  });
});

// 4. Update Transaction
app.put('/api/transacoes/:id', async (req, res) => {
  const { id } = req.params;
  const { valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano, paga } = req.body;

  if (!valor || !tipo || !conta_id) {
    return res.status(400).json({ error: 'Fields valor, tipo and conta_id are required' });
  }

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        // 1. Get old transaction
        db.get('SELECT valor, tipo, conta_id FROM transacoes WHERE id = ?', [id], (err, oldTx) => {
          if (err) {
            res.status(500).json({ error: err.message });
            return resolve();
          }
          if (!oldTx) {
            res.status(404).json({ error: 'Transaction not found' });
            return resolve();
          }

          // Fetch accounts info for both old account and new account to check types and closing date
          db.all('SELECT id, tipo, dia_fechamento FROM contas WHERE id IN (?, ?)', [oldTx.conta_id, conta_id], (accsErr, accounts) => {
            if (accsErr) {
              res.status(500).json({ error: accsErr.message });
              return resolve();
            }

            const oldAcc = accounts.find(a => a.id === oldTx.conta_id);
            const newAcc = accounts.find(a => a.id === parseInt(conta_id));

            const oldIsCredit = oldAcc && oldAcc.tipo === 'cartao_credito';
            const newIsCredit = newAcc && newAcc.tipo === 'cartao_credito';

            db.run('BEGIN TRANSACTION');

            // 2. Revert old balance impact ONLY if it was NOT a credit card!
            const revertStep = (callback) => {
              if (!oldIsCredit) {
                const revertChange = oldTx.tipo === 'receita' ? -oldTx.valor : oldTx.valor;
                db.run('UPDATE contas SET saldo = saldo + ? WHERE id = ?', [revertChange, oldTx.conta_id], (revertErr) => {
                  if (revertErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: revertErr.message });
                    return resolve();
                  }
                  callback();
                });
              } else {
                callback();
              }
            };

            revertStep(() => {
              // 3. Apply new balance impact ONLY if it is NOT a credit card!
              const applyStep = (callback) => {
                if (!newIsCredit) {
                  const newChange = tipo === 'receita' ? valor : -valor;
                  db.run('UPDATE contas SET saldo = saldo + ? WHERE id = ?', [newChange, conta_id], (applyErr) => {
                    if (applyErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: applyErr.message });
                      return resolve();
                    }
                    callback();
                  });
                } else {
                  callback();
                }
              };

              applyStep(() => {
                // Calculate next invoice month if it is a credit card and fatura_mes_ano is missing
                let finalFaturaMesAno = fatura_mes_ano || null;
                if (newIsCredit && !finalFaturaMesAno && data) {
                  const [year, month, day] = data.split('-').map(Number);
                  const diaFechamento = (newAcc && newAcc.dia_fechamento) || 15;
                  let faturaMonth = month;
                  let faturaYear = year;
                  if (day > diaFechamento) {
                    faturaMonth += 1;
                    if (faturaMonth > 12) {
                      faturaMonth = 1;
                      faturaYear += 1;
                    }
                  }
                  finalFaturaMesAno = `${faturaYear}-${String(faturaMonth).padStart(2, '0')}`;
                }

                const resolvedPaga = paga !== undefined ? parseInt(paga) : (newIsCredit ? 0 : 1);

                // 4. Update transaction row
                db.run(
                  'UPDATE transacoes SET valor = ?, tipo = ?, data = ?, categoria_id = ?, descricao = ?, conta_id = ?, tag = ?, fatura_mes_ano = ?, paga = ? WHERE id = ?',
                  [valor, tipo, data, categoria_id, descricao, conta_id, tag, finalFaturaMesAno, resolvedPaga, id],
                  (updateErr) => {
                    if (updateErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: updateErr.message });
                      return resolve();
                    }

                    db.run('COMMIT', (commitErr) => {
                      if (commitErr) {
                        db.run('ROLLBACK');
                        res.status(500).json({ error: commitErr.message });
                      } else {
                        res.json({ message: 'Transaction updated successfully' });
                      }
                      resolve();
                    });
                  }
                );
              });
            });
          });
        });
      });
    });
  });
});

// 3.1. Toggle Transaction Paid Status
app.post('/api/transacoes/:id/toggle-paga', async (req, res) => {
  const { id } = req.params;
  queueWrite(() => {
    return new Promise((resolve) => {
      db.get('SELECT paga FROM transacoes WHERE id = ?', [id], (err, row) => {
        if (err) {
          res.status(500).json({ error: err.message });
          return resolve();
        }
        if (!row) {
          res.status(404).json({ error: 'Transaction not found' });
          return resolve();
        }
        const newPaga = row.paga === 1 ? 0 : 1;
        db.run('UPDATE transacoes SET paga = ? WHERE id = ?', [newPaga, id], (updateErr) => {
          if (updateErr) {
            res.status(500).json({ error: updateErr.message });
          } else {
            res.json({ message: 'Transaction paid status toggled successfully', paga: newPaga });
          }
          resolve();
        });
      });
    });
  });
});

// 3.2. Mark Card Invoice as Paid (with bank reconciliation and automated payment logging)
app.post('/api/transacoes/fatura/pagar', async (req, res) => {
  const { conta_id, fatura_mes_ano, pagar_com_conta_id } = req.body;
  if (!conta_id || !fatura_mes_ano) {
    return res.status(400).json({ error: 'conta_id and fatura_mes_ano are required' });
  }

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // 1. Get the sum of all unpaid transactions for this card invoice
        db.get(
          "SELECT SUM(CASE WHEN tipo = 'despesa' THEN valor ELSE -valor END) as total FROM transacoes WHERE conta_id = ? AND fatura_mes_ano = ? AND paga = 0",
          [parseInt(conta_id), fatura_mes_ano],
          (err, row) => {
            if (err) {
              db.run('ROLLBACK');
              res.status(500).json({ error: err.message });
              return resolve();
            }

            const totalFatura = row.total || 0;

            // 2. Mark transactions as paid
            db.run(
              'UPDATE transacoes SET paga = 1 WHERE conta_id = ? AND fatura_mes_ano = ?',
              [parseInt(conta_id), fatura_mes_ano],
              function (updateErr) {
                if (updateErr) {
                  db.run('ROLLBACK');
                  res.status(500).json({ error: updateErr.message });
                  return resolve();
                }

                const updatedRows = this.changes;

                // 3. If pagar_com_conta_id is provided and totalFatura > 0, deduct from that account
                if (pagar_com_conta_id && totalFatura > 0) {
                  const pagarComContaIdInt = parseInt(pagar_com_conta_id);

                  // Get credit card account name for the transaction description
                  db.get('SELECT nome FROM contas WHERE id = ?', [parseInt(conta_id)], (cardErr, cardAcc) => {
                    if (cardErr || !cardAcc) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: 'Credit card account not found' });
                      return resolve();
                    }

                    const cardNome = cardAcc.nome;
                    const dateStr = new Date().toISOString().split('T')[0];
                    const [yr, mn] = fatura_mes_ano.split('-');
                    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
                    const faturaLabel = `${months[parseInt(mn, 10) - 1]}/${yr}`;
                    const txDesc = `Pagamento Fatura ${cardNome} - Ref. ${faturaLabel}`;

                    // Insert debit transaction on the payment account
                    db.run(
                      'INSERT INTO transacoes (valor, tipo, data, categoria_id, descricao, conta_id, tag, paga) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
                      [totalFatura, 'despesa', dateStr, 8, txDesc, pagarComContaIdInt, 'Fatura'],
                      (txErr) => {
                        if (txErr) {
                          db.run('ROLLBACK');
                          res.status(500).json({ error: txErr.message });
                          return resolve();
                        }

                        // Deduct from standard account balance
                        db.run(
                          'UPDATE contas SET saldo = saldo - ? WHERE id = ?',
                          [totalFatura, pagarComContaIdInt],
                          (balanceErr) => {
                            if (balanceErr) {
                              db.run('ROLLBACK');
                              res.status(500).json({ error: balanceErr.message });
                              return resolve();
                            }

                            db.run('COMMIT', (commitErr) => {
                              if (commitErr) {
                                db.run('ROLLBACK');
                                res.status(500).json({ error: commitErr.message });
                              } else {
                                res.json({ 
                                  message: 'Invoice transactions marked as paid and payment deducted from account successfully!', 
                                  updatedRows,
                                  totalFatura,
                                  paymentRecorded: true
                                });
                              }
                              resolve();
                            });
                          }
                        );
                      }
                    );
                  });
                } else {
                  // No payment account or invoice is empty, just commit
                  db.run('COMMIT', (commitErr) => {
                    if (commitErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: commitErr.message });
                    } else {
                      res.json({ message: 'Invoice transactions marked as paid successfully', updatedRows, paymentRecorded: false });
                    }
                    resolve();
                  });
                }
              }
            );
          }
        );
      });
    });
  });
});

// 3.3. Mark all credit card transactions as paid (for loan consolidation)
app.post('/api/transacoes/conta/:conta_id/pagar-todas', async (req, res) => {
  const { conta_id } = req.params;
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run(
        'UPDATE transacoes SET paga = 1 WHERE conta_id = ? AND paga = 0',
        [parseInt(conta_id)],
        function (err) {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.json({ message: 'All unpaid transactions for card marked as paid', updatedRows: this.changes });
          }
          resolve();
        }
      );
    });
  });
});

// 4. Add Loan
app.post('/api/emprestimos', async (req, res) => {
  const { 
    nome, tipo, valor, data, status, descricao,
    tipo_amortizacao, taxa_juros_mensal, taxa_cet_mensal, prazo_meses,
    iof_financiado, seguro_prestamista, valor_principal, salario_beneficio,
    is_consignado, renegociacao_dividas_origem, seguro_prestamista_apolice,
    capitalizacao_pic, data_contratacao, conta_id
  } = req.body;

  if (!nome || !tipo || !valor) {
    return res.status(400).json({ error: 'Nome, tipo and valor are required' });
  }

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        const insertQuery = `
          INSERT INTO emprestimos (
            nome, tipo, valor, data, status, descricao,
            tipo_amortizacao, taxa_juros_mensal, taxa_cet_mensal, prazo_meses,
            iof_financiado, seguro_prestamista, valor_principal, salario_beneficio,
            is_consignado, renegociacao_dividas_origem, seguro_prestamista_apolice,
            capitalizacao_pic, data_contratacao
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        db.run(insertQuery, [
          nome, tipo, valor, data, status || 'pendente', descricao || null,
          tipo_amortizacao || null,
          taxa_juros_mensal !== undefined ? parseFloat(taxa_juros_mensal) : null,
          taxa_cet_mensal !== undefined ? parseFloat(taxa_cet_mensal) : null,
          prazo_meses !== undefined ? parseInt(prazo_meses) : null,
          iof_financiado !== undefined ? parseFloat(iof_financiado) : null,
          seguro_prestamista !== undefined ? parseFloat(seguro_prestamista) : null,
          valor_principal !== undefined ? parseFloat(valor_principal) : null,
          salario_beneficio !== undefined ? parseFloat(salario_beneficio) : null,
          is_consignado ? 1 : 0,
          renegociacao_dividas_origem ? (typeof renegociacao_dividas_origem === 'string' ? renegociacao_dividas_origem : JSON.stringify(renegociacao_dividas_origem)) : null,
          seguro_prestamista_apolice ? (typeof seguro_prestamista_apolice === 'string' ? seguro_prestamista_apolice : JSON.stringify(seguro_prestamista_apolice)) : null,
          capitalizacao_pic ? (typeof capitalizacao_pic === 'string' ? capitalizacao_pic : JSON.stringify(capitalizacao_pic)) : null,
          data_contratacao || null
        ], function (err) {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return resolve();
          }

          const newLoanId = this.lastID;

          if (conta_id) {
            const principal = valor_principal !== undefined ? parseFloat(valor_principal) : parseFloat(valor);
            const txTipo = tipo === 'a_pagar' ? 'receita' : 'despesa';
            const balChange = txTipo === 'receita' ? principal : -principal;
            const txDesc = tipo === 'a_pagar' ? `Crédito Recebido - Empréstimo: ${nome}` : `Crédito Concedido - Empréstimo: ${nome}`;
            const txDate = data_contratacao || data || new Date().toISOString().split('T')[0];

            db.get("SELECT id FROM categorias WHERE nome = 'Investimentos' OR nome = 'Geral / Outros' LIMIT 1", [], (catErr, cat) => {
              const categoryId = cat ? cat.id : null;

              db.run(
                'INSERT INTO transacoes (valor, tipo, data, categoria_id, descricao, conta_id) VALUES (?, ?, ?, ?, ?, ?)',
                [principal, txTipo, txDate, categoryId, txDesc, parseInt(conta_id)],
                (txErr) => {
                  if (txErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: txErr.message });
                    return resolve();
                  }

                  db.run(
                    'UPDATE contas SET saldo = saldo + ? WHERE id = ?',
                    [balChange, parseInt(conta_id)],
                    (accErr) => {
                      if (accErr) {
                        db.run('ROLLBACK');
                        res.status(500).json({ error: accErr.message });
                        return resolve();
                      }

                      db.run('COMMIT', (commitErr) => {
                        if (commitErr) {
                          db.run('ROLLBACK');
                          res.status(500).json({ error: commitErr.message });
                        } else {
                          res.json({ id: newLoanId, message: 'Loan added and credit transaction recorded successfully!' });
                        }
                        resolve();
                      });
                    }
                  );
                }
              );
            });
          } else {
            db.run('COMMIT', (commitErr) => {
              if (commitErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: commitErr.message });
              } else {
                res.json({ id: newLoanId, message: 'Loan added successfully without transaction recording' });
              }
              resolve();
            });
          }
        });
      });
    });
  });
});

// 5. Settle Loan
app.post('/api/emprestimos/:id/liquidar', async (req, res) => {
  const { id } = req.params;

  try {
    await dbRun('UPDATE emprestimos SET status = ? WHERE id = ?', ['liquidado', id]);
    res.json({ message: 'Loan settled successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5.5. Pay or Receive Loan installment (with automated balance update & transaction logging)
app.post('/api/emprestimos/:id/parcela', async (req, res) => {
  const { id } = req.params;
  const { conta_id, valor, data, descricao } = req.body;

  if (!conta_id || !valor || !data) {
    return res.status(400).json({ error: 'Conta, valor e data são obrigatórios' });
  }

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // Fetch loan details first
        db.get('SELECT * FROM emprestimos WHERE id = ?', [id], (err, loan) => {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return resolve();
          }

          if (!loan) {
            db.run('ROLLBACK');
            res.status(404).json({ error: 'Empréstimo não encontrado' });
            return resolve();
          }

          const txTipo = loan.tipo === 'a_pagar' ? 'despesa' : 'receita';
          const balChange = txTipo === 'receita' ? parseFloat(valor) : -parseFloat(valor);

          db.get("SELECT id FROM categorias WHERE nome = 'Investimentos' OR nome = 'Geral / Outros' LIMIT 1", [], (catErr, cat) => {
            const categoryId = cat ? cat.id : null;

            db.run(
              'INSERT INTO transacoes (valor, tipo, data, categoria_id, descricao, conta_id) VALUES (?, ?, ?, ?, ?, ?)',
              [parseFloat(valor), txTipo, data, categoryId, descricao || `Pagamento Empréstimo: ${loan.nome}`, parseInt(conta_id)],
              function (insertErr) {
                if (insertErr) {
                  db.run('ROLLBACK');
                  res.status(500).json({ error: insertErr.message });
                  return resolve();
                }

                db.run(
                  'UPDATE contas SET saldo = saldo + ? WHERE id = ?',
                  [balChange, parseInt(conta_id)],
                  (accErr) => {
                    if (accErr) {
                      db.run('ROLLBACK');
                      res.status(500).json({ error: accErr.message });
                      return resolve();
                    }

                    const newLoanValor = Math.max(0, loan.valor - parseFloat(valor));
                    const newStatus = newLoanValor <= 0.05 ? 'liquidado' : 'pendente';

                    db.run(
                      'UPDATE emprestimos SET valor = ?, status = ? WHERE id = ?',
                      [newLoanValor, newStatus, id],
                      (loanUpdateErr) => {
                        if (loanUpdateErr) {
                          db.run('ROLLBACK');
                          res.status(500).json({ error: loanUpdateErr.message });
                          return resolve();
                        }

                        db.run('COMMIT', (commitErr) => {
                          if (commitErr) {
                            db.run('ROLLBACK');
                            res.status(500).json({ error: commitErr.message });
                          } else {
                            res.json({ message: 'Parcela lançada com sucesso!', newValor: newLoanValor, status: newStatus });
                          }
                          resolve();
                        });
                      }
                    );
                  }
                );
              }
            );
          });
        });
      });
    });
  });
});

// 5.5.1. Estornar (Reverse) last installment payment of a loan
app.post('/api/emprestimos/:id/estornar', async (req, res) => {
  const { id } = req.params;

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // Fetch loan details first
        db.get('SELECT * FROM emprestimos WHERE id = ?', [id], (err, loan) => {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return resolve();
          }

          if (!loan) {
            db.run('ROLLBACK');
            res.status(404).json({ error: 'Empréstimo não encontrado' });
            return resolve();
          }

          const descPattern = `%Empréstimo: ${loan.nome}%`;

          // Find the most recent transaction for this loan
          db.get(
            'SELECT * FROM transacoes WHERE descricao LIKE ? ORDER BY id DESC LIMIT 1',
            [descPattern],
            (txErr, tx) => {
              if (txErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: txErr.message });
                return resolve();
              }

              if (!tx) {
                db.run('ROLLBACK');
                res.status(400).json({ error: 'Nenhuma transação de pagamento encontrada para estornar.' });
                return resolve();
              }

              // Calculate refund change
              const balRefund = tx.tipo === 'receita' ? -tx.valor : tx.valor;

              // Refund the account balance
              db.run(
                'UPDATE contas SET saldo = saldo + ? WHERE id = ?',
                [balRefund, tx.conta_id],
                (accErr) => {
                  if (accErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: accErr.message });
                    return resolve();
                  }

                  // Delete the transaction
                  db.run(
                    'DELETE FROM transacoes WHERE id = ?',
                    [tx.id],
                    (delErr) => {
                      if (delErr) {
                        db.run('ROLLBACK');
                        res.status(500).json({ error: delErr.message });
                        return resolve();
                      }

                      // Restore the loan remaining balance
                      const newValor = loan.valor + tx.valor;
                      const newStatus = 'pendente';

                      db.run(
                        'UPDATE emprestimos SET valor = ?, status = ? WHERE id = ?',
                        [newValor, newStatus, id],
                        (loanUpdateErr) => {
                          if (loanUpdateErr) {
                            db.run('ROLLBACK');
                            res.status(500).json({ error: loanUpdateErr.message });
                            return resolve();
                          }

                          db.run('COMMIT', (commitErr) => {
                            if (commitErr) {
                              db.run('ROLLBACK');
                              res.status(500).json({ error: commitErr.message });
                            } else {
                              res.json({ message: 'Estorno realizado com sucesso!', newValor, status: newStatus });
                            }
                            resolve();
                          });
                        }
                      );
                    }
                  );
                }
              );
            }
          );
        });
      });
    });
  });
});

// 5.6. Delete Loan with transaction cleanup and balance reversal
app.delete('/api/emprestimos/:id', async (req, res) => {
  const { id } = req.params;

  queueWrite(() => {
    return new Promise((resolve) => {
      // 1. Fetch loan first to get its name
      db.get('SELECT * FROM emprestimos WHERE id = ?', [id], (err, loan) => {
        if (err) {
          res.status(500).json({ error: err.message });
          return resolve();
        }

        if (!loan) {
          res.status(404).json({ error: 'Empréstimo não encontrado' });
          return resolve();
        }

        // 2. Find any transactions containing the loan name in their description
        db.all(
          "SELECT id, valor, tipo, conta_id FROM transacoes WHERE (descricao LIKE ? OR descricao LIKE ?) AND conta_id IS NOT NULL",
          [`%Empréstimo: ${loan.nome}%`, `%${loan.nome}%`],
          (txErr, txs) => {
            if (txErr) {
              res.status(500).json({ error: txErr.message });
              return resolve();
            }

            db.serialize(() => {
              db.run('BEGIN TRANSACTION');

              try {
                // Revert account balances
                const balanceUpdates = {};
                txs.forEach(tx => {
                  // Reversal change: if it was a receipt (receita), subtract it. If it was an expense (despesa), add it.
                  const change = tx.tipo === 'receita' ? -parseFloat(tx.valor) : parseFloat(tx.valor);
                  balanceUpdates[tx.conta_id] = (balanceUpdates[tx.conta_id] || 0) + change;
                });

                // Apply updates to accounts
                for (const [contaId, change] of Object.entries(balanceUpdates)) {
                  db.run('UPDATE contas SET saldo = saldo + ? WHERE id = ?', [change, parseInt(contaId)]);
                }

                // Delete related transactions
                if (txs.length > 0) {
                  const txIds = txs.map(t => t.id);
                  const placeholders = txIds.map(() => '?').join(',');
                  db.run(`DELETE FROM transacoes WHERE id IN (${placeholders})`, txIds);
                }

                // Delete loan
                db.run('DELETE FROM emprestimos WHERE id = ?', [id], (deleteErr) => {
                  if (deleteErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: deleteErr.message });
                    resolve();
                  } else {
                    db.run('COMMIT', (commitErr) => {
                      if (commitErr) {
                        db.run('ROLLBACK');
                        res.status(500).json({ error: commitErr.message });
                      } else {
                        res.json({ message: 'Empréstimo e transações vinculadas excluídos com sucesso!' });
                      }
                      resolve();
                    });
                  }
                });

              } catch (transactionErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: transactionErr.message });
                resolve();
              }
            });
          }
        );
      });
    });
  });
});

// 6. Reset Database
app.post('/api/categorias', async (req, res) => {
  const { nome, icone, cor, keywords, class_503020 } = req.body;
  if (!nome) return res.status(400).json({ error: 'Nome obrigatório' });
  try {
    const result = await dbRun(
      'INSERT INTO categorias (nome, icone, cor, keywords, class_503020) VALUES (?, ?, ?, ?, ?)',
      [nome, icone || 'HelpCircle', cor || '#adb5bd', keywords || '', class_503020 || 'variavel']
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao criar categoria' });
  }
});

app.post('/api/reset', async (req, res) => {
  try {
    // 1. Delete all transactions
    await dbRun('DELETE FROM transacoes');
    
    // 2. Delete all loans
    await dbRun('DELETE FROM emprestimos');
    
    // 3. Zero out balances for all accounts/cards, preserving limits and metadata
    await dbRun('UPDATE contas SET saldo = 0.0');
    
    res.json({ message: 'Todos os lançamentos e empréstimos foram limpos, e os saldos das contas foram zerados com sucesso!' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao resetar os dados transacionais: ' + err.message });
  }
});

// 7. Add Account/Card
app.post('/api/contas', async (req, res) => {
  const { nome, tipo, saldo, limite, cor, dia_fechamento, moeda, cambio_manual } = req.body;

  if (!nome || !tipo) {
    return res.status(400).json({ error: 'Nome and tipo are required' });
  }

  try {
    const parsedCambio = (cambio_manual !== undefined && cambio_manual !== null && cambio_manual !== '') ? parseFloat(cambio_manual) : null;
    const result = await dbRun(
      'INSERT INTO contas (nome, tipo, saldo, limite, cor, dia_fechamento, moeda, cambio_manual) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [nome, tipo, parseFloat(saldo) || 0.0, parseFloat(limite) || 0.0, cor || '#ffffff', parseInt(dia_fechamento) || 15, moeda || 'BRL', parsedCambio]
    );
    res.json({ id: result.lastID, message: 'Account added successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Update Account/Card
app.put('/api/contas/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, tipo, saldo, limite, cor, dia_fechamento, moeda, cambio_manual } = req.body;

  if (!nome || !tipo) {
    return res.status(400).json({ error: 'Nome and tipo are required' });
  }

  try {
    const parsedCambio = (cambio_manual !== undefined && cambio_manual !== null && cambio_manual !== '') ? parseFloat(cambio_manual) : null;
    await dbRun(
      'UPDATE contas SET nome = ?, tipo = ?, saldo = ?, limite = ?, cor = ?, dia_fechamento = ?, moeda = ?, cambio_manual = ? WHERE id = ?',
      [nome, tipo, parseFloat(saldo) || 0.0, parseFloat(limite) || 0.0, cor || '#ffffff', parseInt(dia_fechamento) || 15, moeda || 'BRL', parsedCambio, id]
    );
    res.json({ message: 'Account updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8.5. Delete all transactions for a specific invoice month
app.delete('/api/transacoes/fatura/:faturaMesAno', async (req, res) => {
  const { faturaMesAno } = req.params;
  const { conta_id } = req.query; // optional card account filter

  if (!faturaMesAno) {
    return res.status(400).json({ error: 'Mês/Ano da fatura é obrigatório' });
  }

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // Query transactions first to compute total balance reversal
        let query = 'SELECT valor, tipo, conta_id FROM transacoes WHERE fatura_mes_ano = ?';
        const params = [faturaMesAno];
        if (conta_id) {
          query += ' AND conta_id = ?';
          params.push(parseInt(conta_id));
        }

        db.all(query, params, (err, rows) => {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return resolve();
          }

          if (rows.length === 0) {
            db.run('ROLLBACK');
            res.status(404).json({ error: 'Nenhuma transação encontrada para esta fatura' });
            return resolve();
          }

          // Delete transactions
          let deleteQuery = 'DELETE FROM transacoes WHERE fatura_mes_ano = ?';
          if (conta_id) {
            deleteQuery += ' AND conta_id = ?';
          }

          db.run(deleteQuery, params, (deleteErr) => {
            if (deleteErr) {
              db.run('ROLLBACK');
              res.status(500).json({ error: deleteErr.message });
              return resolve();
            }

            // Group reversals by account and apply them
            const reversals = {};
            rows.forEach(tx => {
              const change = tx.tipo === 'receita' ? -tx.valor : tx.valor;
              reversals[tx.conta_id] = (reversals[tx.conta_id] || 0) + change;
            });

            const updatePromises = Object.keys(reversals).map(accId => {
              return new Promise((updateResolve, updateReject) => {
                db.run(
                  'UPDATE contas SET saldo = saldo + ? WHERE id = ?',
                  [reversals[accId], parseInt(accId)],
                  (updateErr) => {
                    if (updateErr) updateReject(updateErr);
                    else updateResolve();
                  }
                );
              });
            });

            Promise.all(updatePromises)
              .then(() => {
                db.run('COMMIT', (commitErr) => {
                  if (commitErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: commitErr.message });
                  } else {
                    res.json({ message: `Sucesso: ${rows.length} lançamentos excluídos e saldos estornados.` });
                  }
                  resolve();
                });
              })
              .catch(updateErr => {
                db.run('ROLLBACK');
                res.status(500).json({ error: updateErr.message });
                resolve();
              });
          });
        });
      });
    });
  });
});

// 9. Clear all transactions for a specific account
app.delete('/api/contas/:id/transacoes', async (req, res) => {
  const { id } = req.params;

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        db.run('DELETE FROM transacoes WHERE conta_id = ?', [id], (err) => {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return resolve();
          }

          db.run('UPDATE contas SET saldo = 0.00 WHERE id = ?', [id], (updateErr) => {
            if (updateErr) {
              db.run('ROLLBACK');
              res.status(500).json({ error: updateErr.message });
              return resolve();
            }

            db.run('COMMIT', (commitErr) => {
              if (commitErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: commitErr.message });
              } else {
                res.json({ message: 'All transactions cleared and balance reset for this account' });
              }
              resolve();
            });
          });
        });
      });
    });
  });
});

// 10. Delete Account completely
app.delete('/api/contas/:id', async (req, res) => {
  const { id } = req.params;

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        db.run('DELETE FROM transacoes WHERE conta_id = ?', [id], (err) => {
          if (err) {
            db.run('ROLLBACK');
            res.status(500).json({ error: err.message });
            return resolve();
          }

          db.run('DELETE FROM contas WHERE id = ?', [id], (deleteErr) => {
            if (deleteErr) {
              db.run('ROLLBACK');
              res.status(500).json({ error: deleteErr.message });
              return resolve();
            }

            db.run('COMMIT', (commitErr) => {
              if (commitErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: commitErr.message });
              } else {
                res.json({ message: 'Account and its transactions deleted successfully' });
              }
              resolve();
            });
          });
        });
      });
    });
  });
});

// 11. Settings (Configuracoes) Endpoints
app.put('/api/configuracoes', async (req, res) => {
  const { chave, valor } = req.body;
  if (!chave || valor === undefined) {
    return res.status(400).json({ error: 'Chave and valor are required' });
  }
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run(
        'INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES (?, ?)',
        [chave, String(valor)],
        function (err) {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.json({ message: 'Configuracao salva com sucesso' });
          }
          resolve();
        }
      );
    });
  });
});

// 11.5. Currency Exchange Rates Endpoint
app.get('/api/moedas/taxas', async (req, res) => {
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/BRL');
    if (!response.ok) throw new Error('API Error');
    const data = await response.json();
    if (data.result === 'success' && data.rates) {
      const convertedRates = { BRL: 1.0 };
      for (const [currency, rate] of Object.entries(data.rates)) {
        if (rate > 0) {
          convertedRates[currency] = parseFloat((1 / rate).toFixed(4));
        }
      }
      return res.json({ rates: convertedRates, provider: 'open.er-api.com', timestamp: new Date() });
    }
    throw new Error('Invalid format');
  } catch (err) {
    console.log('Error fetching exchange rates, using fallback:', err.message);
    const fallbackRates = {
      BRL: 1.0,
      USD: 5.25,
      EUR: 5.70,
      GBP: 6.65,
      ARS: 0.006,
      CLP: 0.0058,
      UYU: 0.135
    };
    return res.json({ rates: fallbackRates, provider: 'fallback_cache', timestamp: new Date() });
  }
});

// 12. Metas (Goals) Endpoints
app.post('/api/metas', async (req, res) => {
  const { nome, valor_alvo, valor_alocado, prazo, cor, descricao } = req.body;
  if (!nome || valor_alvo === undefined) {
    return res.status(400).json({ error: 'Nome and valor_alvo are required' });
  }
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run(
        'INSERT INTO metas (nome, valor_alvo, valor_alocado, prazo, cor, descricao) VALUES (?, ?, ?, ?, ?, ?)',
        [nome, parseFloat(valor_alvo), parseFloat(valor_alocado || 0), prazo, cor || '#3b82f6', descricao],
        function (err) {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.status(201).json({ id: this.lastID, nome, valor_alvo, valor_alocado });
          }
          resolve();
        }
      );
    });
  });
});

app.put('/api/metas/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, valor_alvo, valor_alocado, prazo, cor, descricao } = req.body;
  if (!nome || valor_alvo === undefined) {
    return res.status(400).json({ error: 'Nome and valor_alvo are required' });
  }
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run(
        'UPDATE metas SET nome = ?, valor_alvo = ?, valor_alocado = ?, prazo = ?, cor = ?, descricao = ? WHERE id = ?',
        [nome, parseFloat(valor_alvo), parseFloat(valor_alocado || 0), prazo, cor, descricao, parseInt(id)],
        function (err) {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.json({ message: 'Meta atualizada com sucesso' });
          }
          resolve();
        }
      );
    });
  });
});

app.delete('/api/metas/:id', async (req, res) => {
  const { id } = req.params;
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run('DELETE FROM metas WHERE id = ?', [parseInt(id)], function (err) {
        if (err) {
          res.status(500).json({ error: err.message });
        } else {
          res.json({ message: 'Meta excluida com sucesso' });
        }
        resolve();
      });
    });
  });
});

app.post('/api/metas/:id/alocar', async (req, res) => {
  const { id } = req.params;
  const { valor } = req.body; // positive to allocate, negative to retrieve
  if (valor === undefined) {
    return res.status(400).json({ error: 'Valor is required' });
  }
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run(
        'UPDATE metas SET valor_alocado = valor_alocado + ? WHERE id = ?',
        [parseFloat(valor), parseInt(id)],
        function (err) {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.json({ message: 'Recursos alocados com sucesso' });
          }
          resolve();
        }
      );
    });
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`SQLite API Server running at http://localhost:${PORT}`);
});
