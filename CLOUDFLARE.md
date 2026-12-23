# Publicação gratuita no Cloudflare

A versão para Cloudflare usa Workers e Durable Objects com SQLite para guardar ofertas e estabelecimentos. O plano gratuito tem limites de uso. Consulte https://developers.cloudflare.com/durable-objects/platform/pricing/ antes de ativar.

1. Crie uma conta gratuita em https://dash.cloudflare.com/sign-up.
2. Em Workers & Pages, crie um Worker com integração GitHub e selecione Maristelacosta-jpg/nosso-bairro.
3. Use o nome nosso-bairro, a branch main e o comando de deploy npx wrangler deploy. O arquivo wrangler.jsonc configura os recursos.
4. Configure ADMIN_PASSWORD como segredo de produção do Worker. Se ele estiver nas variáveis de build, a publicação da branch main transfere o segredo para o Worker. Use uma senha forte com pelo menos 12 caracteres e execute uma nova publicação.
5. Abra o endereço workers.dev exibido no painel e entre em Área de gestão com a senha escolhida.

A gestão fica desativada até que o segredo seja configurado. O diagnóstico da publicação está em /api/setup-status. Não coloque a senha no GitHub. Os dados locais anteriores não são sincronizados automaticamente com a hospedagem. O cadastro inicial da Floricultura Sandrinha é incluído na primeira inicialização.
