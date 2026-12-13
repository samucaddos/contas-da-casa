# Contas da Casa

App de celular para a planilha Contas da Casa: lançar gastos (meu ou dela), entradas e repasses, ver os gastos do mês, o saldo de cada conta e o relatório das contas dela.

Este repositório tem só o código. Nenhum dado fica aqui: o app lê e grava na planilha do dono por meio do script em `apps-script/Codigo.gs`, que roda num projeto do Apps Script separado, na conta do dono, e só responde a quem tiver o código de conexão.

## Como ligar (uma vez, no computador)

O script fica num projeto separado para não mexer em nenhum código que já exista dentro da planilha.

1. Em script.google.com, crie um **Novo projeto**, cole o conteúdo de `apps-script/Codigo.gs` no arquivo `Código.gs` e salve.
2. Em **Configurações do projeto > Propriedades do script**, adicione a propriedade `PLANILHA_ID` com o ID da planilha (o trecho do endereço dela entre `/d/` e `/edit`).
3. Clique em **Implantar > Nova implantação**, tipo **App da Web**, *Executar como* **Eu**, *Quem pode acessar* **Qualquer pessoa**. Implante e autorize.
4. Copie o link do App da Web que termina em `/exec` e adicione a propriedade `URL_APP` com ele (rodando pelo editor, o Google devolveria o link de teste `/dev`, que não serve).
5. No editor, escolha a função **gerarCodigo**, clique em **Executar** e copie o código de conexão que aparece no registro de execução.

Para cortar o acesso de um celular, execute **trocarCodigo** e conecte de novo com o código novo.

## Como instalar no celular

Abra o endereço do app no celular, cole o código de conexão e depois:

- **Android (Chrome):** menu ⋮ > **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone (Safari):** **Compartilhar** > **Adicionar à Tela de Início**. No iPhone, cole o código de novo na primeira vez que abrir pelo ícone.

