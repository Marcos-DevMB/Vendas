# Indicadores de Faturamento (site + app)

PWA estático: funciona como **site** e vira **APK** pelo PWABuilder. Sem servidor, sem build.

## 1) Publicar no GitHub Pages
1. Crie um repositório no GitHub e envie **todo o conteúdo desta pasta** (index.html, js/, assets/, icons/ ...) na raiz.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)` → Save.
3. Em ~1 min o site abre em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

> ⚠️ **GitHub Pages é público.** O código do app é público, mas os **dados não vão para o GitHub**: ficam só no aparelho de quem importou a planilha.

## 2) Gerar o APK
1. Acesse https://www.pwabuilder.com e cole a URL do seu site.
2. Package for stores → **Android** → gere o pacote (o APK/AAB vem num .zip). Para instalar direto no celular use o APK; guarde o arquivo de assinatura (signing key) que o PWABuilder entrega.
3. Se atualizar o código, mude `VERSION` em `sw.js` (ex.: `v2`) para os aparelhos pegarem a versão nova.

## 2b) Base online e login (para compartilhar o link)
Preencha `js/config.js` (endereço e chave pública da base online). Passo a passo completo no arquivo `LEIA-ME-NUVEM.md` (vem junto com o conector).

## 3) Uso
- **Empresas**: botões no topo. Em *Ajustes* troque nome, cor do tema, logo, estado sede e regras de categoria; dá para adicionar mais empresas.
- **Importar**: Ajustes → Importar planilha (modelo do relatório 2922: .xls/.xlsx/.csv). O cabeçalho é achado sozinho. Modo recomendado: *Substituir o período da planilha* (reimportar o mesmo período não duplica).
- **Histórico**: para o comparativo Ano x Ano, importe também os meses/anos anteriores.
- **Tabela**: por cliente, cliente + produto ou por produto; filtros de período/tipo/busca; botão *Exportar Excel*.
- **Regras**: Serviços = grupo ou TOP contendo "SERVIÇO"; o resto é Indústria. Categorias de produto (Grânulos, Moído, Bobina, Sucata) vêm das regras em Ajustes.
- **Backup**: Ajustes → Baixar/Restaurar backup (.json) para levar a base a outro aparelho.

## Observações
- A leitura/gravação de Excel usa a biblioteca SheetJS, carregada da internet na 1ª vez (e guardada no cache). Para funcionar 100% offline, coloque `xlsx.full.min.js` (versão 0.18.5) em `lib/`.
- Os dados ficam **no aparelho** (IndexedDB). Cada pessoa que abrir o app precisa importar a planilha ou restaurar um backup. Para todos verem os mesmos números automaticamente é preciso uma base online com login (próximo passo possível).
