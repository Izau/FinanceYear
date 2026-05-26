import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Request logger middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// Initialize SQLite database
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'financeyear.db');

const db = new sqlite3.Database(dbPath, (err) => {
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
        dia_fechamento INTEGER DEFAULT 15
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

    // 2. Populate default data if tables are empty
    const categoryCount = await dbGet('SELECT COUNT(*) as count FROM categorias');
    if (categoryCount.count === 0) {
      console.log('Seeding default SQLite database data...');
      
      // Default Categories
      const categories = [
        ['Alimentação', 'Utensils', '#FF6B6B', 'mercado,supermercado,restaurante,ifood,padaria,jantar,almoço,lanche,pizza'],
        ['Transporte', 'Car', '#4DABF7', 'uber,combustivel,posto,gasolina,metro,onibus,pedagio,estacionamento'],
        ['Moradia', 'Home', '#51CF66', 'aluguel,condominio,luz,agua,internet,gas,reforma'],
        ['Saúde', 'Activity', '#FF922B', 'farmacia,medico,consulta,dentista,remedio,exame'],
        ['Lazer', 'Sparkles', '#F06595', 'cinema,show,viagem,jogos,netflix,spotify,bar,festa'],
        ['Educação', 'BookOpen', '#845EF7', 'curso,faculdade,livro,mensalidade,escola,material'],
        ['Investimentos', 'TrendingUp', '#20C997', 'rico,tesouro,acoes,fundo,poupanca,cdb'],
        ['Geral / Outros', 'HelpCircle', '#A6A7AB', '']
      ];

      for (const cat of categories) {
        await dbRun('INSERT INTO categorias (nome, icone, cor, keywords) VALUES (?, ?, ?, ?)', cat);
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

// REST Endpoints

// 1. Get dashboard data
app.get('/api/dashboard', async (req, res) => {
  try {
    const [transacoes, contas, categorias, emprestimos] = await Promise.all([
      dbAll('SELECT * FROM transacoes ORDER BY data DESC, id DESC'),
      dbAll('SELECT * FROM contas'),
      dbAll('SELECT * FROM categorias'),
      dbAll('SELECT * FROM emprestimos ORDER BY id DESC')
    ]);

    // Format keywords back into array
    const formattedCategories = categorias.map(c => ({
      ...c,
      keywords: c.keywords ? c.keywords.split(',') : []
    }));

    res.json({
      transacoes,
      contas,
      categorias: formattedCategories,
      emprestimos
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Add Transaction
app.post('/api/transacoes', async (req, res) => {
  const { valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano, paga } = req.body;

  if (!valor || !tipo || !conta_id) {
    return res.status(400).json({ error: 'Fields valor, tipo and conta_id are required' });
  }

  // Intelligent default: if paga is not provided, default to 0 for credit card bills, 1 for immediately paid items
  const resolvedPaga = paga !== undefined ? parseInt(paga) : (fatura_mes_ano ? 0 : 1);

  queueWrite(() => {
    return new Promise((resolve) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        db.run(
          'INSERT INTO transacoes (valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano, paga) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano || null, resolvedPaga],
          function (err) {
            if (err) {
              db.run('ROLLBACK');
              res.status(500).json({ error: err.message });
              return resolve();
            }

            const transId = this.lastID;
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
          }
        );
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

          db.run('BEGIN TRANSACTION');

          db.run('DELETE FROM transacoes WHERE id = ?', [id], (deleteErr) => {
            if (deleteErr) {
              db.run('ROLLBACK');
              res.status(500).json({ error: deleteErr.message });
              return resolve();
            }

            // Reverse the balance impact on the account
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
            );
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

          db.run('BEGIN TRANSACTION');

          // 2. Revert old balance impact
          const revertChange = oldTx.tipo === 'receita' ? -oldTx.valor : oldTx.valor;
          db.run('UPDATE contas SET saldo = saldo + ? WHERE id = ?', [revertChange, oldTx.conta_id], (revertErr) => {
            if (revertErr) {
              db.run('ROLLBACK');
              res.status(500).json({ error: revertErr.message });
              return resolve();
            }

            // 3. Apply new balance impact
            const newChange = tipo === 'receita' ? valor : -valor;
            db.run('UPDATE contas SET saldo = saldo + ? WHERE id = ?', [newChange, conta_id], (applyErr) => {
              if (applyErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: applyErr.message });
                return resolve();
              }

              // 4. Update transaction row
              const resolvedPaga = paga !== undefined ? parseInt(paga) : (fatura_mes_ano ? 0 : 1);
              db.run(
                'UPDATE transacoes SET valor = ?, tipo = ?, data = ?, categoria_id = ?, descricao = ?, conta_id = ?, tag = ?, fatura_mes_ano = ?, paga = ? WHERE id = ?',
                [valor, tipo, data, categoria_id, descricao, conta_id, tag, fatura_mes_ano || null, resolvedPaga, id],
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

// 3.2. Mark Card Invoice as Paid
app.post('/api/transacoes/fatura/pagar', async (req, res) => {
  const { conta_id, fatura_mes_ano } = req.body;
  if (!conta_id || !fatura_mes_ano) {
    return res.status(400).json({ error: 'conta_id and fatura_mes_ano are required' });
  }
  queueWrite(() => {
    return new Promise((resolve) => {
      db.run(
        'UPDATE transacoes SET paga = 1 WHERE conta_id = ? AND fatura_mes_ano = ?',
        [parseInt(conta_id), fatura_mes_ano],
        function (err) {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.json({ message: 'Invoice transactions marked as paid successfully', updatedRows: this.changes });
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
  const { nome, icone, cor, keywords } = req.body;
  if (!nome) return res.status(400).json({ error: 'Nome obrigatório' });
  try {
    const result = await dbRun(
      'INSERT INTO categorias (nome, icone, cor, keywords) VALUES (?, ?, ?, ?)',
      [nome, icone || 'HelpCircle', cor || '#adb5bd', keywords || '']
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
  const { nome, tipo, saldo, limite, cor, dia_fechamento } = req.body;

  if (!nome || !tipo) {
    return res.status(400).json({ error: 'Nome and tipo are required' });
  }

  try {
    const result = await dbRun(
      'INSERT INTO contas (nome, tipo, saldo, limite, cor, dia_fechamento) VALUES (?, ?, ?, ?, ?, ?)',
      [nome, tipo, parseFloat(saldo) || 0.0, parseFloat(limite) || 0.0, cor || '#ffffff', parseInt(dia_fechamento) || 15]
    );
    res.json({ id: result.lastID, message: 'Account added successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Update Account/Card
app.put('/api/contas/:id', async (req, res) => {
  const { id } = req.params;
  const { nome, tipo, saldo, limite, cor, dia_fechamento } = req.body;

  if (!nome || !tipo) {
    return res.status(400).json({ error: 'Nome and tipo are required' });
  }

  try {
    await dbRun(
      'UPDATE contas SET nome = ?, tipo = ?, saldo = ?, limite = ?, cor = ?, dia_fechamento = ? WHERE id = ?',
      [nome, tipo, parseFloat(saldo) || 0.0, parseFloat(limite) || 0.0, cor || '#ffffff', parseInt(dia_fechamento) || 15, id]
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

// Start Server
app.listen(PORT, () => {
  console.log(`SQLite API Server running at http://localhost:${PORT}`);
});
