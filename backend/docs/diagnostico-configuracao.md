# Diagnóstico de configuração e erros da API

## Avisos de configuração

Na inicialização, o backend registra `[Config] Variável ausente ou inválida` com `variable`, `issue` e `feature`. Apenas nomes e categorias são registrados: valores, senhas, tokens, URLs e chaves nunca são incluídos.

- `missing`: variável obrigatória para o ambiente não informada.
- `invalid`: formato ou tamanho inválido para a regra verificada.
- `incomplete`: uma integração opcional foi configurada parcialmente.

| Variáveis | Uso e atenção |
| --- | --- |
| `DATABASE_URL` | Banco de dados principal; deve ser uma URL PostgreSQL. |
| `JWT_SECRET` | Serviço de tokens; a ausência pode impedir a inicialização. |
| `IDENTITY_GATEWAY_URL` | Serviço externo de identidade; exigido em produção. |
| `ENCRYPTION_KEY` | Proteção dos dados armazenados; deve ser estável e ter ao menos 32 caracteres em produção. Preservar a chave original: gerar outra não recupera dados existentes. |
| `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE` | Integração WhatsApp; o diagnóstico avisa quando apenas parte do conjunto está configurada. |
| `EVOLUTION_WEBHOOK_SECRET` | Segredo do webhook; se informado, deve ter pelo menos 32 caracteres. Ausente ou inválido mantém o webhook fechado. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | E-mail; o diagnóstico avisa sobre conjunto parcial ou porta inválida. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | SMS; o diagnóstico avisa sobre conjunto parcial. |
| `REDIS_URL` | Redis opcional para cache fora da Vercel e infraestrutura de filas; formato `redis://` ou `rediss://`. Na Vercel, consultas clínicas usam o banco diretamente. |

Essa checagem verifica apenas presença e formato básico. Ela **não confirma** se uma chave corresponde à usada anteriormente, se as credenciais são válidas, se o banco tem todas as migrations ou se serviços externos estão acessíveis.

## Identificador e categoria de falhas

Cada resposta da API recebe `X-Request-Id`. Para falhas internas tratadas pelo middleware, o mesmo `requestId` aparece na resposta JSON e no log `[API] Falha na requisição`.

O log inclui método, status, categoria e, quando possível, rota parametrizada e código Prisma. Não inclui corpo da requisição, mensagens brutas de erro, dados de pacientes ou credenciais.

- `DOMAIN_ERROR`: uma operação retornou falha interna tratada pelo domínio; procure logs específicos da funcionalidade pelo mesmo período.
- `DATABASE`: erro conhecido do Prisma; o campo `code` ajuda a identificar a categoria no Prisma.
- `DATABASE_CONNECTION`: falha de inicialização/conexão do Prisma.
- `DATABASE_VALIDATION`: a consulta enviada ao Prisma não passou na validação.
- `UNEXPECTED`: exceção sem classificação específica; verifique logs sanitizados da operação.

Erros esperados de validação e autorização continuam retornando os respectivos códigos HTTP; dados sensíveis não são expostos para detalhar requisições rejeitadas. Erros que ocorrem antes da inicialização do servidor ou fora do middleware podem depender dos logs da plataforma ou do serviço externo.

## Como investigar

1. Confirme no deploy ativo da Vercel que as variáveis estão associadas ao ambiente correto. Não compartilhe valores.
2. Após alterar variáveis, faça um novo deploy para que sejam carregadas.
3. Reproduza a falha e procure o `requestId` do header ou da resposta nos logs.
4. Verifique logs específicos próximos do mesmo horário, como `[Patients]` e `[Evolution]`.
5. Antes de alterar chave, banco ou migrations, confirme o ambiente e preserve backups e chaves existentes.
