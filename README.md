# Nosso Bairro

Vitrine de promoções do comércio local, com área de gestão e cadastro de ofertas.

## Abrir no computador

1. Instale o Node.js 18 ou superior (recomendado Node.js 22 ou superior).
2. Extraia o ZIP completo.
3. Dê dois cliques em iniciar.cmd.
4. O navegador abre em http://localhost:3000.
5. Na janela do terminal aparece a senha da área de gestão. Copie essa senha e clique em **Área de gestão** no app.

Mantenha a janela do terminal aberta enquanto usar o app. Para encerrar, pressione Ctrl+C nela. A senha local também fica em data/admin-password.txt. Guarde-a em local seguro.

No macOS ou Linux, execute node server.js na pasta do projeto.

## Cadastrar uma promoção

1. Entre em Área de gestão com a senha.
2. Clique em Nova oferta.
3. Informe loja, bairro, categoria, preço, datas e condições.
4. Se quiser, adicione foto e WhatsApp da loja.
5. Marque Publicar na vitrine e salve.

É possível editar e excluir ofertas. Os exemplos iniciais são fictícios e podem ser removidos na gestão. A vitrine mostra apenas ofertas publicadas dentro da validade.

## Recursos

- Busca por oferta, loja, bairro e endereço
- Filtros por categoria e ordenação por preço ou validade
- Favoritos salvos no navegador
- Fotos, preço anterior, desconto e link de WhatsApp opcional
- Cadastro protegido por senha, edição e exclusão
- Interface responsiva e instalação como aplicativo web em HTTPS ou localhost
- Vitrine consultada anteriormente disponível offline após a primeira visita. A gestão exige conexão com o servidor.

## Compartilhar com o bairro

O endereço localhost funciona apenas no computador onde o servidor está rodando. Para moradores acessarem pela internet, hospede o servidor Node.js em um serviço com HTTPS e armazenamento persistente. GitHub Pages sozinho não executa o servidor.

Configure as variáveis de ambiente no serviço:

- PORT: porta fornecida pela hospedagem
- HOST: 0.0.0.0
- DATA_DIR: pasta persistente e privada para os dados
- ADMIN_PASSWORD: senha forte com pelo menos 12 caracteres
- SECURE_COOKIES: true quando usar HTTPS

Use uma única instância do servidor com este armazenamento em arquivo. Configure o proxy para preservar o host público. Faça backup de offers.json e proteja a pasta de dados. Para uso comercial com vários gestores, considere autenticação individual, banco de dados e revisão de segurança antes de ampliar o acesso.

Para testar na rede local, configure HOST=0.0.0.0 e use o IP do computador na mesma rede. Não exponha a gestão por HTTP na internet.

## Desenvolvimento

Não há dependências externas. Execute npm test para verificar a API, autenticação e cadastro. Os dados ficam em data/ e não devem ser enviados ao GitHub.


## Estabelecimentos

A vitrine inclui uma lista de estabelecimentos. Na Área de gestão, use Novo estabelecimento para cadastrar nome, categoria e endereço. Em Criar oferta, os dados da loja são preenchidos para você completar preço e validade. O arquivo data/stores.json guarda os cadastros.


## Dados iniciais

A pasta seed contém o cadastro inicial da Floricultura Sandrinha e a oferta de orquídea fornecida. Esses dados são copiados apenas na primeira inicialização. A validade da oferta deve ser atualizada na gestão quando necessário. A senha e os dados alterados ficam na pasta data, ignorada pelo Git.
