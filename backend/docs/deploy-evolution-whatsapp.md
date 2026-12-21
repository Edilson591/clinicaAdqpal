# Implantação da integração Evolution WhatsApp

## 1. Vercel

Configurar no ambiente correto do backend:

- `EVOLUTION_API_URL`: URL HTTPS da Evolution API na VPS.
- `EVOLUTION_API_KEY`: chave da Evolution.
- `EVOLUTION_INSTANCE`: `adqpal_instancia` em produção e `teste` em homologação.
- `APP_ENVIRONMENT`: identificador estável e diferente para produção e homologação.
- `EVOLUTION_WEBHOOK_SECRET`: segredo aleatório exclusivo com pelo menos 32 caracteres.
- `EVOLUTION_WEBHOOK_SECRET_PREVIOUS`: opcional, usado temporariamente durante rotação.

Não usar o segredo do webhook como chave da API. Não colocar nenhum segredo no frontend ou na URL do webhook.

Antes de publicar o backend novo, executar de forma controlada:

```bash
npx prisma migrate deploy
```

A migration cria apenas a tabela de estado operacional da conexão. Ela não altera a sessão mantida na Evolution.

## 2. Evolution API 2.3.7

Primeiro consultar a configuração atual, sem sobrescrevê-la:

```http
GET /webhook/find/adqpal_instancia
apikey: <EVOLUTION_API_KEY>
```

Se houver webhook para outra integração, não executar a configuração abaixo sem planejar a preservação, porque a Evolution 2.3.7 mantém um único webhook local por instância.

Configurar a URL pública do backend da clínica:

```http
POST /webhook/set/adqpal_instancia
apikey: <EVOLUTION_API_KEY>
Content-Type: application/json

{
  "webhook": {
    "enabled": true,
    "url": "https://<backend-da-clinica>/webhooks/evolution",
    "headers": {
      "X-Evolution-Webhook-Secret": "<EVOLUTION_WEBHOOK_SECRET>"
    },
    "byEvents": false,
    "base64": false,
    "events": ["CONNECTION_UPDATE"]
  }
}
```

Repetir em homologação usando a instância `teste`, a URL do ambiente de homologação e segredo diferente. Nunca apontar a instância de teste para o webhook de produção.

O endpoint aceita somente JSON, limita o corpo a 16 KB, exige segredo de alta entropia, valida evento e instância e consulta novamente a Evolution antes de salvar o estado. O estado informado pelo payload não é considerado confiável.

## 3. Rotação do segredo

1. Definir o segredo atual também em `EVOLUTION_WEBHOOK_SECRET_PREVIOUS`.
2. Gerar um novo segredo e defini-lo em `EVOLUTION_WEBHOOK_SECRET`.
3. Publicar o backend.
4. Atualizar o header do webhook na Evolution com o segredo novo.
5. Confirmar o recebimento de eventos.
6. Remover `EVOLUTION_WEBHOOK_SECRET_PREVIOUS` e publicar novamente.

## 4. Validação

1. Abrir **Configurações → Implementações** como Administrador.
2. Confirmar instância e estado no card.
3. Conectar a instância `teste` pelo QR Code.
4. Criar agendamento para o número autorizado e confirmar a notificação.
5. Desconectar o aparelho e confirmar o aviso informativo no formulário de agendamento.
6. Confirmar que o agendamento continua sendo salvo mesmo sem WhatsApp.
