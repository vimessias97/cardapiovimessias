# Catálogo simples no Cloudflare Pages

Esta pasta é um site independente. Ela não usa login, banco de dados, painel, resgates, Vicoins ou as outras funções do Vimessias Play. A busca usa o TMDB; títulos encontrados nos posts públicos do Patreon mostram um botão direto para o post. A busca de posts é feita novamente pelo catálogo e, se o Patreon não estiver disponível, as associações manuais continuam funcionando.

## Publicar pelo GitHub

1. Envie a versão atualizada do repositório ao GitHub.
2. No Cloudflare, abra **Workers & Pages** e escolha **Create application** → **Pages** → **Connect to Git**.
3. Selecione o repositório do site.
4. Em **Root directory**, informe `catalogo-cloudflare`.
5. Use `exit 0` como comando de build e `.` como diretório de saída. O Pages Functions precisa ficar na raiz do projeto publicado.
6. Crie o projeto e espere o primeiro deploy.
7. No projeto publicado, abra **Settings** → **Variables and Secrets** e adicione `TMDB_API_READ_ACCESS_TOKEN` como **Secret**. Use o token de leitura do TMDB, nunca o coloque nos arquivos do site.
8. Faça um novo deploy e teste uma busca por um filme. Confirme que um react correspondente abre o Patreon em outra guia.

As alterações feitas dentro de `catalogo-cloudflare` serão publicadas nesse Pages. O restante do site atual e o Supabase não são removidos nem alterados por esse projeto.

## Associação manual de reacts

O catálogo tenta localizar o título nos posts públicos do Patreon usando correspondência exata do título ou do título original. Para títulos que não aparecem nessa lista pública, edite `functions/api/catalog.js` e adicione uma entrada em `MANUAL_PATREON_LINKS`, com o título, aliases opcionais e link do post.

## TMDB

O catálogo usa a API do TMDB e exibe o aviso de atribuição exigido. Consulte os termos atuais do TMDB para confirmar se o uso pretendido se enquadra na licença aplicável.
