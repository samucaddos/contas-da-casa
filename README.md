# Contas da Casa

App de celular para a planilha Contas da Casa. Abre no celular o mesmo sistema completo usado no computador: painel, lançamentos, contas a pagar e a receber, fixas, parcelas, contas e saldos, importação de extrato (OFX, CSV, Excel, PDF ou foto) com conciliação, leitura de boleto e desfazer, entradas, repasses, categorias e relatórios na tela. Há também um modo rápido (`rapido.html`) para lançar em poucos toques e montar o texto das contas dela.

Este repositório tem só o código. Nenhum dado fica aqui: o app lê e grava na planilha do dono por meio do script em `apps-script/Codigo.gs`, que roda num projeto do Apps Script separado, na conta do dono, e só responde a quem entrou com usuário e senha.

## Como ligar (uma vez, no computador)

O script fica num projeto separado para não mexer em nenhum código que já exista dentro da planilha.

1. Em script.google.com, crie um **Novo projeto**, cole o conteúdo de `apps-script/Codigo.gs` no arquivo `Código.gs`, crie um arquivo para cada um dos outros arquivos de `apps-script/` (`Sistema.gs`, `Login.gs`, `Conectar.gs`, `Arquivos.gs`, `Nota.gs`, `Relatorios.gs`) com o mesmo conteúdo e salve. Adicione como biblioteca o projeto do sistema que já existe na planilha, com o identificador `ContasdaCasa`: o app usa só a tela dele, sem mudar nada nele.
2. Em **Configurações do projeto > Propriedades do script**, adicione a propriedade `PLANILHA_ID` com o ID da planilha (o trecho do endereço dela entre `/d/` e `/edit`).
3. Clique em **Implantar > Nova implantação**, tipo **App da Web**, *Executar como* **Eu**, *Quem pode acessar* **Qualquer pessoa**. Implante e autorize.
4. Copie o link do App da Web que termina em `/exec` e adicione a propriedade `URL_APP` com ele (rodando pelo editor, o Google devolveria o link de teste `/dev`, que não serve).
5. Crie a página de conexão, que só abre com a conta do dono: em `Conectar.gs`, mude `PAGINA_CONECTAR_` para `true`, salve e faça **Implantar > Nova implantação**, tipo **App da Web**, *Executar como* **Eu**, *Quem pode acessar* **Somente eu**. Depois volte `PAGINA_CONECTAR_` para `false` e salve, para que a próxima versão da implantação pública não mostre a página.
6. Guarde o link `/exec` dessa segunda implantação. Abra ele e crie o usuário e a senha do app em **Usuário e senha**.

## Entrada com usuário e senha

- A senha fica nas propriedades do script só embaralhada (resumo com sal), nunca legível.
- Cada celular que entra recebe um acesso próprio que vence em 30 dias. Depois disso o app pede a senha de novo.
- Depois de 5 senhas erradas, a entrada trava por 10 minutos.
- Na página de conexão dá para ver os celulares conectados, desconectar um ou todos. Trocar a senha desconecta todos.

## Como instalar no celular

No celular, abra o link da página de conexão (entrando com a conta Google do dono) e toque em **Abrir o app** e entre com seu usuário e senha. Depois:

- **Android (Chrome):** menu ⋮ > **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone (Safari):** **Compartilhar** > **Adicionar à Tela de Início**. Se o app aberto pelo ícone pedir o endereço, toque em **Copiar endereço** na página de conexão e em **Colar endereço** no app. Depois entre com usuário e senha.


## O que tem no app

- **Sistema completo:** as mesmas abas do computador, com os dados guardados no celular para abrir sem internet.
- **Extrato:** na aba Contas, escolha a conta e o arquivo OFX ou CSV do banco; o app sugere os pares e grava a conciliação.
- **Atalhos no ícone:** segure o ícone para Lançar gasto, Contas a pagar, Conciliar extrato ou Texto para ela.
- **Compartilhar extrato (Android):** no app do banco, compartilhe o arquivo OFX ou CSV com Contas da Casa e ele abre direto na conciliação.
- **Modo rápido:** `rapido.html`, com lançamento em poucos toques e o texto das contas dela pronto para copiar.
- **Nota fiscal pelo QR code:** o botão Nota fiscal (ou `rapido.html#nota`) abre a câmera. O app lê o QR code da NFC-e, consulta a nota na Secretaria da Fazenda e preenche loja, valor, data e categoria. Ao salvar, a nota vira um PDF na pasta "Contas da Casa – Notas fiscais" do Drive, e o link fica no lançamento. Também dá para tirar uma foto do QR code, e o lançamento sem nota continua igual.

Ler extrato em PDF, foto ou Excel e ler boleto usam o Google Drive: o script converte o arquivo num documento temporário, lê e manda para a lixeira. Os boletos ficam guardados na pasta "Contas da Casa – Boletos e faturas" do Drive. Para isso, rode `autorizarDrive` uma vez no editor do script e aceite o acesso ao Drive e ao Docs.

- **Relatórios em PDF e Excel:** na aba Relatório, escolha o relatório e toque em Gerar PDF ou Gerar Excel. O arquivo fica na pasta "Contas da Casa – Relatórios" do Drive, e o app mostra o link para abrir.

Ficam só no computador: enviar relatório por e-mail e lembretes.

Depois de lançar pelo celular, use **Atualizar dados** no sistema do computador para ver os lançamentos novos.
