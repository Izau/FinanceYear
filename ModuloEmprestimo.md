Aqui está um prompt estruturado que você pode copiar e colar para uma IA geradora de código ou entregar a um desenvolvedor, focado na criação de um módulo avançado de análise de empréstimos e contratos para o seu sistema financeiro.

***

**Prompt para Desenvolvimento do Módulo de Empréstimos e Contratos:**

"Atue como um Engenheiro de Software Sênior Especialista em Sistemas Financeiros. Com base nas regras matemáticas do Banco Central e em modelos reais de contratos de crédito bancário (como os do Itaú), preciso desenvolver um módulo avançado de gestão de empréstimos, seguros e renegociações para o meu aplicativo de finanças.

Abaixo estão os requisitos de negócio, arquitetura e cálculos matemáticos que o sistema deve suportar. Por favor, crie a modelagem do banco de dados e as classes/funções principais baseadas nas seguintes regras:

**1. Estrutura de Contratos de Crédito:**
O sistema deve suportar diferentes naturezas de contratos:
*   **Empréstimo Pessoal e Consignado:** O sistema deve calcular se a parcela cabe na margem consignável do usuário (que é o limite legal, como 35% do salário ou benefício).
*   **Renegociação (Aditamento para Parcelamento):** Capacidade de o sistema 'unir' múltiplas dívidas originais (ex: faturas de cartão e limite de cheque especial) em um único contrato novo ('Saldo Refinanciado'), mantendo o histórico de quais dívidas foram quitadas na origem.
*   **Título de Capitalização (ex: PIC):** Uma entidade separada para registrar pagamentos mensais (ex: 48 meses), considerando regras de carência (ex: 12 meses) e tabela de resgate progressivo, onde o resgate antecipado gera perda financeira.

**2. Motor de Cálculos Financeiros e Amortização:**
Desenvolva um motor de cálculos que receba o 'Valor Total Emprestado' e gere projeções detalhadas mês a mês.
*   **Sistemas de Amortização:** O usuário deve poder escolher entre a **Tabela Price** (parcelas fixas, onde a proporção de juros e amortização varia ao longo do tempo) e a **Tabela SAC** (parcelas decrescentes). 
*   **Fórmula de Juros Compostos:** Os cálculos devem aplicar juros capitalizados mensalmente. A fórmula base para o montante deve ser $M = C \times (1 + i)^t$.
*   **Componentes da Parcela:** O sistema deve discriminar exatamente o que compõe o saldo financiado: Principal + IOF financiado + Seguros (se aplicável) = Valor Total Financiado.
*   **Custo Efetivo Total (CET):** O sistema deve registrar e exibir o CET (mensal e anual) de forma destacada, permitindo a comparação entre a taxa de juros nominal e o custo real da operação.
*   **Liquidação Antecipada:** Crie uma função que calcule o desconto proporcional dos juros remuneratórios caso o usuário deseje quitar parcelas de trás para frente ou liquidar o saldo devedor antes do prazo.

**3. Módulo de Seguros Vinculados (Seguro Prestamista):**
O sistema deve permitir atrelar uma apólice de seguro ao contrato de empréstimo.
*   **Parâmetros da Apólice:** Entidade que guarde o Capital Segurado, o Valor do Prêmio (pago junto à parcela ou à vista) e o prazo de vigência. O valor do prêmio do seguro não deve interferir no cálculo do CET do empréstimo.
*   **Controle de Coberturas e Prazos:** O sistema deve registrar as coberturas (Morte, Invalidez, Perda Involuntária de Emprego, Incapacidade Temporária) e suas respectivas regras atreladas: **Carência** (ex: 30 dias para desemprego) e **Franquia** (ex: 15 dias de afastamento para acionar a cobertura). 

**4. Regras de Portabilidade e Alertas:**
*   **Simulador de Troca de Dívida:** O sistema deve ter um algoritmo comparador (um 'Trocador de Dívidas'). Ele vai avaliar o saldo devedor atual, cruzar com a taxa de juros e mostrar se vale a pena solicitar a portabilidade para um contrato com juros menores, aplicando a lógica de juros compostos para verificar a vantagem financeira.
*   **Alerta de Risco:** O sistema deve alertar que parcelas atrasadas geram juros moratórios (ex: 1% ao mês) e multa (ex: 2%), baseando o recálculo do saldo no acúmulo diário.

Com base nestes requisitos, como você estruturaria as tabelas SQL (ou coleções NoSQL) para gerenciar a relação Empréstimo -> Amortizações -> Seguros, e qual seria o código da função que gera o cronograma da Tabela Price discriminando juros, amortização e saldo devedor mês a mês?"

***

**Notas sobre a construção do prompt:**
*   **Matemática Realista:** O prompt obriga a IA a adotar o padrão do mercado (Juros Compostos e Tabela Price), que é o método utilizado na "Calculadora do Cidadão" e no "Cálculo Exato".
*   **Especificidade Documental:** O texto incluiu as regras rigorosas descritas nos seus PDFs de contratação do Itaú, garantindo que a IA entenda conceitos bancários profundos como a diferença entre a "Taxa Nominal" e o "CET", e a separação correta de contratos de Seguros (Prestamista) e Capitalização (PIC).
*   **Ferramenta Analítica:** A diretriz do "Trocador de Dívidas" foi incluída com base na regra de análise da Meutudo, para que seu app não seja apenas passivo (anotando dívidas), mas se torne um consultor proativo que avise quando a dívida estiver cara demais.