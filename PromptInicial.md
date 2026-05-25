Com base nas diretrizes detalhadas nos seus "Textos colados" e na estrutura da sua planilha de "Orçamento Anual - 2025-2026", elaborei um prompt completo e estruturado. Você pode copiar e colar este prompt em uma IA geradora de código (como ChatGPT, Claude, GitHub Copilot) ou entregá-lo a um desenvolvedor para iniciar a criação do seu Web App.

***

**Prompt para Desenvolvimento do Web App de Finanças:**

"Atue como um Desenvolvedor Full-Stack Sênior e Especialista em UI/UX. Preciso desenvolver um aplicativo web de gestão financeira pessoal. O objetivo principal do app é fazer uma transição suave de um controle atualmente focado em instrumentos financeiros (planilha dividida por múltiplos cartões de crédito e empréstimos) para um modelo moderno focado no propósito do gasto (categorias). 

Abaixo estão os requisitos técnicos, de arquitetura e de experiência do usuário que o aplicativo deve atender. Por favor, sugira a stack tecnológica ideal (como React/Next.js ou plataformas low-code/no-code como FlutterFlow) e crie a estrutura inicial do código e do banco de dados baseada nas seguintes regras de negócio:

**1. Arquitetura e Modelagem de Dados:**
*   **Offline First:** O aplicativo deve ter uma arquitetura leve que salve as transações localmente de forma imediata (usando tecnologias como SQLite, Realm ou IndexedDB para web) e sincronize com um servidor em nuvem em segundo plano.
*   **Entidades Básicas:** Crie tabelas separadas para:
    *   *Transações:* contendo id, valor, tipo (receita/despesa), data, categoria_id, descrição e conta_id.
    *   *Contas/Carteiras:* para cadastrar as fontes de recursos e faturas atuais do usuário (ex: Nubank, PicPay, Mercado Pago, Rico, Carrefour, C6).
    *   *Categorias:* contendo id, nome, ícone e cor.
    *   *Contatos/Empréstimos:* para gerenciar saldos a pagar/receber vinculados a pessoas ou instituições.
*   **Flexibilidade Inicial:** Como a migração será feita de uma planilha sem categorias definidas, o banco deve permitir que o campo Categoria fique vazio ou receba um valor genérico (ex: 'Geral' ou 'Não Categorizado') temporariamente para não quebrar o sistema.

**2. Importação e Validação de Dados Históricos:**
*   **Carga Inicial:** O sistema precisa de uma função (script no backend) que permita a importação de dados históricos em formato `.csv` originados da planilha antiga.
*   **Validação de Saldo:** O aplicativo deve calcular o saldo importado e este deve bater exatamente com o saldo final da planilha original para validar a lógica matemática.

**3. UX/UI e Fluxo de Lançamento (Foco na Agilidade):**
*   **Ação Rápida:** A tela inicial deve focar na inserção de dados, possuindo um botão de 'Ação Rápida' (símbolo de +) sempre flutuante e visível.
*   **Entrada de Valores Otimizada:** Ao clicar para adicionar um valor, o teclado numérico deve abrir focado no formato decimal (ex: digitar '1', '0', '0' deve ser automaticamente convertido para 'R$ 1,00').
*   **Fluxo Simplificado:** O fluxo de lançamento no momento inicial deve ser: digitar o valor -> selecionar o cartão/conta ou empréstimo em botões grandes -> Salvar.
*   **Tags Temporárias:** O campo de descrição deve aceitar o uso de palavras-chave (tags como 'Mercado' ou 'Gasolina') que futuramente serão lidas por scripts para criar categorias definitivas.

**4. Automação, Inteligência e Dashboards:**
*   **Categorização Preditiva:** Desenvolva um motor inteligente que aprenda com o histórico (mapeamento de padrões). Se o usuário digitar 'Supermercado' ou 'Posto Ipiranga', o app deve pré-selecionar a categoria 'Alimentação' ou 'Transporte' de forma automática.
*   **Cálculo Dinâmico:** A lógica do saldo geral deve ser simples e em tempo real: Soma das Receitas subtraída pela Soma das Despesas até a data atual.
*   **Dashboards Focados na Origem:** O painel inicial deve mostrar gráficos baseados no limite e no gasto de cada cartão individualmente, além de exibir de forma clara o saldo devedor/credor da aba de empréstimos.

Com base nessas instruções, como devemos estruturar as tabelas do banco de dados e qual seria o código inicial para o componente de 'Adicionar Transação' Rápida?"

*** 

**Observações sobre o prompt gerado:**
*   Ele inclui diretamente todas as suas necessidades: o conceito *offline first*, os inputs otimizados para valores, o motor de categorização inteligente, a importação via CSV da sua atual planilha e o isolamento de entidades entre cartões (Nubank, C6, etc.) e empréstimos. 
*   A abordagem sugerida respeita o conselho de usar as descrições como "tags" temporárias, garantindo que o seu sistema atual funcione perfeitamente antes de migrar 100% para o sistema de categorias.