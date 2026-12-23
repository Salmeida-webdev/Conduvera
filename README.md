# Conduvera

Plataforma de inteligência comercial com prospecção, CRM, atendimento, agenda, propostas, contratos e gestão de equipes. Desenvolvida por LMX Soluções Digitais / Segundo Almeida.

## Arquitetura

- Interface estática em `web/`, publicada na Netlify.
- API em `worker/index.js`, executada no Cloudflare Workers.
- Banco Cloudflare D1 com migrações em `drizzle/`.
- A rota `/api/*` da Netlify encaminha as requisições ao Worker. A API utiliza sessões com cookies HttpOnly, Secure e SameSite=Lax.
- O isolamento é aplicado pela empresa associada à sessão. Perfis e permissões são verificados na API. A administração da plataforma pode cadastrar empresas e responsáveis.

## Desenvolvimento

Requer Node.js 24 ou superior.

```sh
npm test
npm run build
npm run validate
npm run dev
```

O servidor local usa SQLite em `.local/` e exibe uma senha temporária no primeiro início. Altere-a no primeiro acesso. Os dados locais ficam fora do Git.

## Publicação

A aplicação está configurada para `conduvera.netlify.app` e a API para `conduvera-api.segundolmx.workers.dev`. Aplique as migrações SQL no D1 na ordem indicada, configure o binding `DB` do Worker e a variável `APP_ORIGIN` com a origem HTTPS da interface. A criação inicial do administrador deve ser feita por um operador autorizado diretamente no banco, com hash PBKDF2 conforme a implementação. Nunca versione credenciais ou exportações do banco.

O build gera a política CSP com hashes SHA-256 e integridade do módulo principal. O arquivo `dist/_headers` contém os cabeçalhos e `dist/_redirects` contém as rotas. A publicação deve ocorrer após testes e revisão, com um único deploy de cada serviço.

## Operação

Usuários novos recebem uma senha temporária definida pelo administrador e precisam alterá-la ao entrar. Administradores podem provisionar acesso para contas legadas. Os links de documentos expiram em sete dias. O histórico registra ações relevantes.

O acesso por perfil preenche as credenciais de três empresas de exploração com dados sintéticos. Essas contas são públicas e compartilhadas. Não utilize dados pessoais nelas. A API impede alteração de senhas, gestão de usuários, importação, anexos e compartilhamento de documentos nessas empresas. O acesso de uma empresa real permanece disponível pela opção Conta da empresa.

Para preparar os ambientes de exploração em um D1 vazio ou existente, execute as instruções idempotentes produzidas por `node scripts/seed-demo.mjs` no banco correto antes de publicar a interface. O script preserva registros existentes. A API atualizada deve estar ativa antes de disponibilizar as contas públicas.

O atendimento e a execução de campanhas internos usam regras locais. O envio real de mensagens exige integração com um provedor autorizado. A assinatura desenhada registra a manifestação no sistema e não oferece certificação digital externa. Configure um processo de recuperação de acesso e uma política de retenção antes de operar com dados sensíveis.

## Segurança

Não publique bancos, exportações, cookies ou senhas no repositório. Revise os logs, mantenha backups do D1 e limite o acesso às contas de infraestrutura. O domínio workers.dev atende ao ambiente atual. Para operação crítica, considere um domínio próprio para a API.
