# Teste Semanal do Glicosímetro — PWA (v1.3)

App instalável (Android e iPhone) que substitui o FOR.0451. O site fica no GitHub Pages; os dados continuam no Apps Script da conta pessoal e na planilha intermediária.

## 1. Apps Script (conta pessoal)
1. Substitua o `Code.gs` pela versão 1.3 (acrescenta a API `doPost`).
2. **Implantar > Gerenciar implantações > editar (lápis) > Versão: Nova versão > Implantar.**
   Confirme "Executar como: Eu" e "Quem pode acessar: Qualquer pessoa".
3. Copie a URL que termina em `/exec`.

## 2. GitHub
1. Crie uma conta em github.com (se ainda não tiver).
2. **New repository** → nome sugerido `glicosimetro` → **Public** → Create.
   (O GitHub Pages gratuito exige repositório público. Não há senha nem ID de planilha nestes arquivos.)
3. **Add file > Upload files** → arraste o conteúdo desta pasta (incluindo a pasta `icons`) → **Commit changes**.
4. Edite `config.js` no próprio GitHub (ícone de lápis) e cole a URL `/exec` em `API_URL` → Commit.
5. **Settings > Pages > Source: Deploy from a branch > Branch: main / (root) > Save.**
   Em 1 a 2 minutos o endereço aparece no topo da página, no formato `https://SEU-USUARIO.github.io/glicosimetro/`.

## 3. Instalar nos celulares
- **Android (Chrome):** abrir o endereço → botão **Instalar** no topo do app (ou menu ⋮ > Instalar app).
- **iPhone (Safari):** abrir o endereço → **Compartilhar > Adicionar à Tela de Início**. O app mostra essa dica na primeira vez.

Distribua o endereço por QR Code ou WhatsApp.

## Atualizações
- **Mudou só o Apps Script:** publique como **Nova versão** na mesma implantação. A URL não muda e o site não precisa ser alterado.
- **Mudou algum arquivo do site:** envie o arquivo ao GitHub e aumente `VERSAO` em `sw.js` (ex.: `tse-v1.4`). Os celulares pegam a versão nova na próxima abertura com internet.
- **Nunca crie uma "Nova implantação"** no Apps Script: a URL `/exec` muda e o app para de funcionar até você atualizar o `config.js`.

## Arquivos
| Arquivo | Função |
|---|---|
| `index.html`, `styles.css`, `app.js` | Telas do app |
| `config.js` | URL da API (único arquivo a editar) |
| `manifest.webmanifest` | Nome, ícones e modo tela cheia |
| `sw.js` | Guarda os arquivos para abrir rápido |
| `icons/` | Ícones (Android, iPhone, navegador) |
