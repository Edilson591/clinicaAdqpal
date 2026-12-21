# Tarefas: Evolution API e WhatsApp

Referência: [especificação técnica](spec-evolution-whatsapp.md) e [guia de implantação](deploy-evolution-whatsapp.md). Backend, frontend e testes automatizados foram implementados; permanecem as ações externas de implantação e homologação na VPS/Vercel.

**Cenário:** Evolution API 2.3.7 na VPS; instância de produção `adqpal_instancia`; instância de homologação `teste`; backend em produção na Vercel; um WhatsApp da clínica; gestão exclusiva de administradores.

## Progresso atual

- [x] Backend: configuração central, cliente Evolution, estado compartilhado, webhook seguro, rotas, permissões, auditoria, Swagger e integração com notificações.
- [x] Frontend: card administrativo, permissões, rota, polling e aviso informativo no agendamento sem bloqueio.
- [x] Testes automatizados, builds, schema Prisma e regras de publicação.
- [x] Migration aplicada e variáveis configuradas pelo responsável.
- [ ] Publicar a versão atual do backend e frontend.
- [ ] Configurar `https://clinica-adqpal.vercel.app/webhooks/evolution` na instância Evolution após conferir o webhook existente.
- [ ] Homologar primeiro com a instância `teste`; depois repetir em `adqpal_instancia`.

## 1. Preparação e validação técnica

- [ ] Confirmar os contratos reais da Evolution 2.3.7 para consultar instância, estado, obter QR Code, iniciar conexão e fazer logout, sem alterar a instância de produção.
- [ ] Confirmar se o webhook da versão instalada permite configurar header de autenticação e quais dados são enviados em `CONNECTION_UPDATE`.
- [ ] Verificar se já há webhook configurado para cada instância e como preservar integrações existentes.
- [ ] Preparar ambiente de homologação isolado usando `teste` e número de teste autorizado, sem compartilhar estado com a produção.
- [ ] Confirmar acesso seguro do backend na Vercel à Evolution na VPS e da VPS à rota de webhook na Vercel.
- [ ] Caso não haja autenticação verificável no webhook da versão instalada, definir solução segura e validar antes de ativar o recebimento; não ativar webhook desprotegido.

## 2. Configuração e cliente Evolution no backend

- [ ] Centralizar leitura e validação de `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE` para gerenciamento e envio.
- [ ] Criar cliente de infraestrutura com timeout, autenticação, validação e tratamento sanitizado das respostas.
- [ ] Implementar consulta de instância e estado, solicitação de conexão/QR e logout sem excluir ou criar instâncias.
- [ ] Tratar respostas inválidas, erro informado no corpo com HTTP 200, credencial inválida, instância ausente e indisponibilidade.
- [ ] Garantir que envio, estado e conexão usem a mesma instância de cada ambiente.
- [ ] Criar testes do cliente e da configuração, incluindo casos de erro e ausência de segredos nas respostas e logs.

## 3. Estado compartilhado e reconciliação

- [ ] Definir modelo Prisma e migration para estado operacional, instância/ambiente e horário da última verificação, sem guardar QR ou segredos.
- [ ] Implementar leitura e atualização segura do estado entre execuções serverless da Vercel.
- [ ] Implementar reconciliação autenticada com a Evolution para estados vencidos, desconhecidos ou sinalizados por evento.
- [ ] Tratar eventos duplicados, fora de ordem e ausentes; limitar concorrência e frequência de reconciliação.
- [ ] Testar isolamento entre produção e homologação, falha de banco e Evolution indisponível.

## 4. Webhook seguro

- [ ] Criar endpoint servidor-servidor para eventos necessários, inicialmente `CONNECTION_UPDATE`; incluir `QRCODE_UPDATED` apenas se necessário e validado.
- [ ] Configurar segredo dedicado de alta entropia nas variáveis protegidas da VPS e Vercel; sem segredo, rejeitar chamadas.
- [ ] Autenticar antes de processar, usando comparação segura; não colocar segredos na URL, navegador ou logs.
- [ ] Restringir método, tipo e tamanho do conteúdo; validar esquema, evento e instância permitida.
- [ ] Tratar evento autenticado como sinal para consultar a Evolution; não alterar estado diretamente com base apenas no corpo recebido.
- [ ] Implementar limitação compatível com múltiplas execuções na Vercel e controles de borda disponíveis; usar IP como camada adicional apenas se confiável.
- [ ] Definir rotação de segredo, monitoramento de erros e implantação sem substituir webhooks existentes indevidamente.
- [ ] Testar credencial ausente/incorreta, payload inválido ou grande, evento e instância incorretos, repetição, excesso de chamadas e sanitização.

## 5. Rotas de integração e permissões

- [ ] Criar rotas administrativas autenticadas para consultar estado, iniciar conexão, obter QR e desconectar.
- [ ] Aplicar `requireRole(ROLES.ADMIN)` e proteção CSRF existente às ações administrativas aplicáveis.
- [ ] Definir contrato seguro de QR: resposta exclusiva para Admin, `Cache-Control: no-store`, formato validado e sem persistência.
- [ ] Criar rota autenticada de estado operacional resumido para os perfis autorizados a criar agendamentos, sem dados administrativos.
- [ ] Criar auditoria sanitizada de conexão e desconexão e documentar os contratos no Swagger.
- [ ] Testar Admin, perfis sem permissão, sessão ausente, CSRF, concorrência e ausência de exposição de credenciais.

## 6. Compatibilidade com notificações

- [ ] Integrar a configuração comum ao `WhatsAppService` preservando o contrato e payload de envio existentes.
- [ ] Preservar o fluxo imediato da Vercel e informar falhas sem reenvio automático após reconexão.
- [ ] Preservar a outbox e as três tentativas existentes nos ambientes com fila; não reenviar falhas definitivas automaticamente.
- [ ] Sanitizar erros de integração antes de exibir ou persistir; manter SMS e os outros canais independentes.
- [ ] Testar envio conectado, desconexão, timeout com resultado desconhecido e regressão dos testes de envio/worker/outbox.

## 7. Frontend: card administrativo

- [ ] Adicionar **Configurações → Implementações** e rota protegida exclusiva de Admin.
- [ ] Criar um único card responsivo inspirado em cartão de crédito, com status e dados efetivamente disponíveis da Evolution.
- [ ] Incluir no card QR Code, instruções, estados de carregamento/erro e ações de conectar, atualizar e desconectar.
- [ ] Atualizar estado enquanto a tela estiver aberta; lidar com QR expirado, desconexão, estado desconhecido e indisponibilidade.
- [ ] Impedir cliques repetidos, limpar timers e remover QR da tela após conexão ou saída.
- [ ] Testar acesso, estados do card, ações, tratamento de erros e acessibilidade.

## 8. Frontend: aviso no agendamento

- [ ] Consultar status operacional resumido no formulário de novo agendamento para usuários autorizados.
- [ ] Mostrar aviso claro se o WhatsApp estiver desconectado; se não for possível verificar, mostrar aviso distinto de estado desconhecido.
- [ ] Permitir salvar o agendamento normalmente em ambos os casos; nunca desabilitar salvamento por causa do WhatsApp.
- [ ] Não apresentar notificação como enviada quando houver erro; tratar também desconexão ocorrida após consulta inicialmente bem-sucedida.
- [ ] Testar avisos, permissão para salvar e falha de envio após criação.

## 9. Homologação, implantação e retorno

- [ ] Executar testes automatizados relevantes do backend e frontend e verificar compilação.
- [ ] Na instância `teste`, parear o número autorizado, verificar QR/status e enviar uma notificação existente de teste.
- [ ] Desconectar pelo aparelho e confirmar webhook, atualização persistida e aviso no agendamento sem bloqueio.
- [ ] Testar reconexão, QR expirado, perda de webhook, VPS indisponível, reinício e recuperação do estado.
- [ ] Verificar que instância e sessão de produção não foram alteradas durante homologação.
- [ ] Preparar migration, variáveis seguras, configuração preservando webhooks existentes e plano de reversão.
- [ ] Implantar e validar produção em janela combinada, sem registrar ou compartilhar credenciais.

## Critérios de conclusão

- O administrador consegue conectar, consultar e desconectar o WhatsApp pelo card, sem expor segredos.
- O webhook aceita apenas chamadas autenticadas e o estado é confirmado pela Evolution.
- Usuários autorizados a agendar recebem o aviso apropriado, sem bloqueio do agendamento.
- As notificações existentes usam a instância correta e falhas são comunicadas sem promessa de entrega.
- Produção e testes permanecem isolados; testes automatizados e homologação passam.
