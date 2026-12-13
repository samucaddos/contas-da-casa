# Contas da Casa

App de celular para a planilha Contas da Casa: lançar gastos (meu ou dela), entradas e repasses, ver os gastos do mês, o saldo de cada conta e o relatório das contas dela.

Este repositório tem só o código. Nenhum dado fica aqui: o app lê e grava na planilha do dono por meio do script em `apps-script/Codigo.gs`, que roda dentro da própria planilha e só responde a quem tiver o código de conexão.

## Como ligar (uma vez, no computador)

1. Abra a planilha Contas da Casa e vá em **Extensões > Apps Script**.
2. Apague o que estiver no arquivo `Código.gs`, cole o conteúdo de `apps-script/Codigo.gs` e salve.
3. Clique em **Implantar > Nova implantação**, escolha o tipo **App da Web**, em *Executar como* deixe **Eu** e em *Quem pode acessar* escolha **Qualquer pessoa**. Clique em **Implantar**, autorize e copie o link que termina em `/exec`.
4. Volte para a planilha e recarregue a página. Vai aparecer o menu **App Contas**. Clique em **App Contas > Conectar celular**, cole o link do passo 3 e copie o código que aparece.

## Como instalar no celular

Abra o endereço do app no celular, cole o código de conexão e depois:

- **Android (Chrome):** menu ⋮ > **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone (Safari):** **Compartilhar** > **Adicionar à Tela de Início**. No iPhone, cole o código de novo na primeira vez que abrir pelo ícone.

Para cortar o acesso de um celular, use **App Contas > Trocar código de conexão** na planilha.
