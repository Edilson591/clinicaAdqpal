# Especificação: conexão WhatsApp com Evolution API

**Situação:** especificação aprovada e implementada. Implantação e homologação dependem da migration e das variáveis descritas em `deploy-evolution-whatsapp.md`.

## 1. Objetivo e decisões confirmadas

- Disponibilizar em **Configurações → Implementações** o gerenciamento da conexão WhatsApp via QR Code.
- Utilizar **um único WhatsApp compartilhado pela clínica**, para as notificações existentes.
- Utilizar a Evolution API já hospedada na VPS.
- Evolution API na versão **2.3.7**, com client name `evolution_exchange` e instância de produção `adqpal_instancia`.
- Usar a instância `teste` para homologação; o backend da clínica em produção roda na **Vercel**.
- `EVOLUTION_INSTANCE` na Vercel está configurada como `adqpal_instancia`.
- Permitir gerenciar e consultar essa integração somente ao **administrador**.
- A interface deve apresentar a integração em **um único card**, com aparência inspirada em cartão de crédito e informações reais obtidas da Evolution na VPS.
- Há um número pessoal autorizado pelo responsável para os testes, usando a instância `teste`.
- Se a conexão estiver indisponível, informar o erro e não reenviar automaticamente após a reconexão. Em ambientes com fila, manter as três tentativas atuais antes da falha definitiva.
- Receber eventos de conexão por webhook para manter o estado atualizado mesmo com o card fechado e avisar usuários na criação de agendamentos quando o WhatsApp estiver desconectado.
- O aviso no frontend é informativo: o agendamento deve poder ser salvo normalmente mesmo quando o WhatsApp estiver desconectado ou seu estado não puder ser verificado.
- Esta entrega não cria chat, recebimento de mensagens, campanhas, novas notificações ou múltiplas contas.

## 2. Estado atual identificado

- `src/infrastructure/services/WhatsAppService.ts` envia mensagens usando `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE`. A instância é global para a aplicação.
- `src/interfaces/controllers/AppointmentController.ts` trata o envio solicitado em `/appointments/:id/whatsapp`. Na Vercel executa imediatamente; fora dela registra uma solicitação na outbox.
- `src/infrastructure/queue/NotificationOutboxDispatcher.ts` publica cada canal separadamente no BullMQ. `NotificationWorker.ts` carrega a consulta e chama `WhatsAppService`.
- A fila possui três tentativas com backoff exponencial a partir de cinco segundos; após esgotar as tentativas, o registro pode ficar `FAILED`. Não foi identificada recuperação automática de registros `FAILED` após reconexão.
- O retorno HTTP 202 da outbox significa **solicitação registrada**, não entrega. No caminho imediato, sucesso significa que a chamada de envio retornou sem erro, não que a mensagem foi lida.
- O backend já tem `authMiddleware`, proteção CSRF para operações autenticadas por cookie e `requireRole(ROLES.ADMIN)`; o frontend já identifica Admin no `PermissionsProvider`.
- O sistema não tem um modelo de múltiplas clínicas identificado no schema Prisma, e essa capacidade não é necessária para esta entrega.

## 3. Premissas e dependências externas

1. Validar os contratos, os formatos do QR, a modalidade e o comportamento de conexão/logout na Evolution API **2.3.7** instalada na VPS.
2. Em produção, confirmar que `EVOLUTION_INSTANCE` aponta para `adqpal_instancia` e que a instância já é usada pelos envios. A implementação deve **reaproveitá-la**. Não criar, apagar ou substituir instâncias automaticamente nesta entrega.
3. O backend da clínica e, quando aplicável, o processo worker devem alcançar a URL da Evolution na VPS. A comunicação deve usar HTTPS ou rede privada protegida.
4. As três variáveis atuais continuam configuradas no ambiente do backend e do worker. Nenhuma chave será digitada ou mostrada na tela.
5. A instalação da VPS deve manter os dados/sessões persistentes e estar operacional. Confirmar licença/ativação caso a versão instalada a exija.
6. Homologar com a instância `teste` e um número de teste autorizado, em ambiente isolado da configuração de produção, sem desconectar a conta de produção inadvertidamente. Não solicitar nem registrar credenciais no documento ou em chamados.

## 4. Comportamento funcional

### 4.1 Tela

- Criar o item **Implementações** dentro do menu Configurações e a página `/configuracoes/implementacoes`, com um único cartão **WhatsApp — Evolution API** inspirado visualmente em cartão de crédito, adaptável a celular e desktop.
- Concentrar dentro do cartão o status, identificação da instância e da conta quando disponíveis, informações de verificação, QR Code, instruções, erros e ações de conexão/desconexão. O QR pode ocupar uma área expandida do próprio cartão, sem abrir outra página.
- As informações operacionais são consultadas na Evolution API hospedada na VPS, por meio do backend da clínica. Mostrar apenas informações efetivamente disponíveis e autorizadas; não inventar dados nem exibir chave de API, token, credenciais ou dados internos de sessão. Identificadores de configuração devem ser claramente apresentados como configuração, não como dados verificados da VPS.
- A tela é acessível somente a administradores. A autorização efetiva também será imposta pelo backend.
- Ao abrir, consultar estado atual. Apresentar estados separados: `NOT_CONFIGURED` (variáveis ausentes), `INSTANCE_NOT_FOUND` (instância configurada ausente), `DISCONNECTED`, `CONNECTING`, `CONNECTED`, `UNAVAILABLE` (não foi possível verificar) e `ERROR` (resposta incompatível ou falha controlada).
- Se houver dados confiáveis na versão instalada, mostrar identificação/número da conta conectada de forma parcial. Se não houver, não inventar nem assumir que o último número registrado ainda é válido.
- Ao clicar em **Conectar**, iniciar o fluxo da instância existente e exibir o QR retornado. Instruir: WhatsApp → Aparelhos conectados → Conectar aparelho.
- Enquanto a tela e o fluxo estiverem ativos, consultar o estado a cada cinco segundos; suspender ao sair da tela ou perder sessão e limitar a duração da tentativa. Ajustar a cadência considerando o limite global da API da clínica.
- Gerar/solicitar novo QR apenas quando necessário ou por ação do usuário; respeitar o comportamento da versão instalada. Caso não haja validade explícita, não exibir contagem regressiva inventada: oferecer **Atualizar QR Code** se ele não estiver mais disponível ou a leitura falhar.
- Se conectado, remover imediatamente o QR da tela. Permitir consultar novamente o estado e **Desconectar** mediante confirmação explícita.
- Uma falha de consulta deve aparecer como indisponibilidade, nunca como prova de que a conta foi desconectada.

### 4.1.1 Aviso no agendamento

- No formulário de criação de agendamento, consultar um estado operacional resumido para usuários autorizados a criar agendamentos.
- Se `DISCONNECTED`, informar que o WhatsApp está desconectado e a notificação não poderá ser enviada. Para estado desconhecido ou consulta indisponível, informar que não foi possível verificar a conexão, sem afirmar que está desconectada.
- A consulta operacional não revela QR, número, nome da instância, credenciais ou configurações. O acesso às operações de gestão continua exclusivo do administrador.
- Permitir salvar o agendamento normalmente mesmo quando a notificação não puder ser enviada, exibindo aviso claro no frontend e sem apresentar o envio como bem-sucedido. O status do WhatsApp não deve desabilitar o botão de salvar nem bloquear a chamada de criação.
- Exemplo para desconexão: **“O WhatsApp está desconectado. O agendamento pode ser salvo normalmente, mas a notificação não poderá ser enviada.”** Para estado desconhecido: **“Não foi possível verificar a conexão do WhatsApp. Você pode salvar o agendamento normalmente, mas o envio da notificação não está garantido.”**
- Mesmo após uma consulta que indique conexão, o backend deve tratar falha na hora do envio: o estado pode mudar entre a verificação e a tentativa.

### 4.2 Desconexão

- Desconectar significa encerrar a sessão WhatsApp da instância existente, usando a operação de logout compatível com a versão da Evolution; **não excluir a instância**.
- Informar que as notificações de WhatsApp podem falhar enquanto estiver desconectada. Se o logout falhar ou expirar, informar estado desconhecido e consultar novamente, sem afirmar sucesso.
- Reconectar por novo QR sem alterar a configuração do serviço de envio.

## 5. Backend: arquitetura proposta

### 5.1 Configuração central

- Introduzir um leitor/validador de configuração Evolution compartilhado entre o envio e o gerenciamento da conexão. Preservar os nomes atuais `EVOLUTION_API_URL`, `EVOLUTION_API_KEY` e `EVOLUTION_INSTANCE` e o contrato de envio existente.
- Normalizar a URL, codificar o nome da instância em caminhos e rejeitar configuração inválida com erro controlado. A URL e o nome da instância vêm exclusivamente do ambiente; nunca da requisição do navegador.
- A instância usada para status, QR, logout e `message/sendText` deve ser exatamente a mesma. Os processos backend/worker devem receber valores consistentes.
- Ausência das variáveis deve produzir `NOT_CONFIGURED` na gestão; chamadas de envio devem continuar falhando de forma clara, sem expor segredos.

### 5.2 Cliente Evolution

- Criar um cliente na infraestrutura para encapsular autenticação `apikey`, URL, timeout, parsing e conversão de erros. Utilizar Axios já existente.
- Operações necessárias: localizar/verificar a instância configurada, consultar o estado, solicitar conexão/QR e encerrar a sessão. Antes de usá-las, validar métodos, caminhos e payloads contra a versão da VPS.
- Como referência para a família v2, o código oficial consultado contém operações `GET /instance/connect/{instance}`, `GET /instance/connectionState/{instance}`, `GET /instance/fetchInstances` e `DELETE /instance/logout/{instance}`. Os detalhes de filtros, estados e formato do QR dependem da versão instalada e serão confirmados antes da codificação.
- Verificar também falhas indicadas no corpo mesmo quando a Evolution retornar HTTP 200. Não repassar integralmente respostas da Evolution ao navegador, pois podem conter token ou detalhes internos.
- Normalizar estados em tipo interno explícito; estado desconhecido ou resposta malformada deve gerar `ERROR`/`UNAVAILABLE`, nunca `CONNECTED`.
- Estabelecer timeout finito; distinguir instância ausente, credencial rejeitada, servidor indisponível, erro temporário e resposta inválida. Sem tentativas automáticas perigosas para logout.
- Não criar/excluir instância, alterar webhooks ou importar contatos, histórico ou mensagens. O cliente de envio poderá aproveitar configuração comum sem alterar o payload de envio testado.

### 5.3 API interna da clínica — contrato proposto

Prefixo sugerido: `/integrations/whatsapp`. Registrar as rotas em `src/interfaces/http/app.ts`. Todas usam `authMiddleware` e `requireRole(ROLES.ADMIN)`; operações que alteram estado respeitam o CSRF já existente.

| Método e rota | Finalidade | Resposta de sucesso |
| --- | --- | --- |
| `GET /integrations/whatsapp/status` | Verificar estado atual da instância configurada. Não inicia conexão. | `{ success: true, data: { status, account: { maskedNumber } | null, checkedAt } }` |
| `POST /integrations/whatsapp/connect` | Iniciar ou retomar conexão existente. Se já conectada, retornar estado sem desconectar. | `{ success: true, data: { status, qrCode } }`; QR apenas se disponível. |
| `GET /integrations/whatsapp/qrcode` | Obter o QR vigente durante tentativa ativa, se a versão permitir consulta sem iniciar repetidamente uma sessão. | `{ success: true, data: { status, qrCode } }`; `qrCode: null` quando ainda não disponível. |
| `POST /integrations/whatsapp/disconnect` | Encerrar a sessão da instância, preservando a instância. | `{ success: true, data: { status } }` após confirmar o resultado. |

`qrCode` será um campo transitório contendo apenas a imagem ou o conteúdo necessário para exibição, com formato validado, limites de tamanho e `Cache-Control: no-store`. A representação final dependerá da resposta real da versão da VPS. O campo não aparece na resposta de status nem em logs ou banco.

Se a versão disponível só fornecer QR por uma operação com efeito de iniciar/reiniciar conexão, o backend **não a disfarçará como GET seguro**: a consulta de QR deverá usar ação `POST` explicitamente documentada e com limite de frequência. `GET status` permanece sem efeitos colaterais.

Erros esperados: `401` sem sessão; `403` sem permissão ou CSRF inválido; `409` em conflito operacional; `429` para excesso de operações; `502` para resposta inválida da Evolution; `503` para configuração/serviço indisponível. As mensagens de erro serão sanitizadas e adaptadas ao formato existente do projeto. Confirmar os códigos definitivos no Swagger e nos testes.

### 5.4 Webhook e estado da conexão

- Criar endpoint de webhook acessível pela Evolution na VPS no backend da Vercel; configurar na instância correta somente após validar o contrato da Evolution 2.3.7 e sem substituir webhooks existentes sem verificar o impacto.
- Receber somente eventos necessários, inicialmente `CONNECTION_UPDATE` e, se necessário para o fluxo do QR na versão instalada, `QRCODE_UPDATED`. Não receber mensagens, contatos ou histórico.
- Antes de implementar, confirmar suporte real da versão 2.3.7 a autenticação por header secreto configurável no webhook. Validar credencial no backend, origem de instância e formato do evento; usar HTTPS e limite de tamanho/frequência. Se essa autenticação não estiver disponível, definir e validar proteção alternativa apropriada antes de ativar o webhook; não confiar apenas no nome da instância.
- Segurança obrigatória: usar segredo dedicado ao webhook, aleatório e de alta entropia, diferente da chave da API; guardá-lo nas configurações protegidas da Vercel e da VPS. Nunca colocá-lo na URL, no frontend ou em logs. Validar o header com comparação segura e rejeitar requisições sem segredo ou com segredo inválido antes de processar o evento. Se o segredo não estiver configurado, rejeitar todas as chamadas.
- A credencial é compartilhada, não uma assinatura do corpo: não alegar que impede repetição ou garante integridade de payload. Usar o evento autenticado como sinal para reconciliar o estado por consulta autenticada à Evolution; não confiar no estado declarado no corpo para mudar diretamente o status operacional. Controlar concorrência e frequência de reconciliação para evitar sobrecarga.
- Permitir somente o método e tipo de conteúdo previstos; validar tamanho, esquema, evento e identificador da instância esperada antes de acessar o banco ou chamar a Evolution. Responder sem detalhes internos e não registrar corpos, headers sensíveis, QR ou números.
- Empregar proteção de borda e rate limit compatível com a Vercel e múltiplas instâncias, além de restrição por IP de origem da VPS somente se o endereço e a configuração de proxy forem estáveis e verificáveis. Não considerar IP isoladamente como autenticação. Prever monitoramento de rejeições e rotação do segredo sem interrupção indevida.
- Os eventos podem chegar repetidos, fora de ordem ou não chegar. Processar de forma idempotente, não regredir estado por evento antigo e reconciliar com consulta direta à Evolution quando houver dúvida. Confirmar os campos temporais/identificadores disponíveis na versão; se não forem confiáveis, usar o evento como sinal para consultar o estado atual.
- Como a Vercel é serverless, não guardar estado apenas em memória. Persistir estado normalizado, momento da última verificação e dados mínimos de auditoria em armazenamento compartilhado; uma pequena tabela Prisma é a proposta, sujeita à migração. QR e credenciais não serão persistidos.
- O status persistido é um cache operacional, não garantia de envio. Definir validade curta e consultar a Evolution quando estiver desatualizado; em indisponibilidade usar `UNKNOWN`/`UNAVAILABLE`, não dados antigos como conexão confirmada. Conciliar após inicialização, atraso de eventos e abertura do card.
- Criar endpoint autenticado de status resumido para os perfis já autorizados a criar agendamentos; limitar a resposta a `CONNECTED`, `DISCONNECTED` ou `UNKNOWN` e momento da verificação. A rota administrativa detalhada permanece exclusiva de Admin.
- Se a API da clínica tiver ambientes de produção e homologação, configurar webhook e instância de teste de modo isolado, para que eventos da instância `teste` nunca alterem o estado de produção da `adqpal_instancia`.

### 5.5 Concorrência e consistência

- Nunca criar uma nova instância para resolver conflito. Solicitações repetidas de conexão devem reutilizar a instância existente e tratar o estado informado pela Evolution.
- Impedir ações duplicadas na interface e limitar frequência no backend. Não depender de variável local em memória para garantir exclusividade entre processos ou em ambiente serverless.
- Antes e depois de ação mutável, reconciliar com o estado real quando possível. Timeout de uma operação não prova falha: retornar estado desconhecido e consultar novamente, sem repetir automaticamente logout.
- Não salvar `CONNECTED` como verdade permanente: o estado consultado na Evolution é a fonte de verdade.

### 5.6 Persistência e auditoria

- Criar tabela e migration Prisma para o estado operacional compartilhado por instância/ambiente, com identificador estável, status normalizado, instante da última atualização/verificação e metadados mínimos necessários para reconciliação. A configuração e a chave permanecem no ambiente.
- Usar o mecanismo de auditoria existente para registrar quem solicitou conexão e desconexão, quando, ação e resultado sanitizado. Validar se o mecanismo atual suporta esse tipo de evento sem alterar seus contratos indevidamente.
- Não persistir QR, imagem, `apikey`, dados de sessão nem respostas completas do provedor. O estado salvo é apenas uma cópia temporária sujeita a reconciliação.

### 5.7 Notificações e filas existentes

- Manter `POST /appointments/:id/whatsapp`, suas permissões e fluxo atual. A tela administrativa não concede novos acessos ao envio.
- Garantir que o `WhatsAppService`, tanto no worker quanto no envio imediato da Vercel, use a mesma configuração da conexão gerenciada.
- Preservar a outbox, a separação de canais, a idempotência já existente e a configuração atual de três tentativas. Não criar reenvio em massa ao reconectar.
- Em desconexão ou falha do provedor, registrar falha sanitizada e manter o comportamento de tentativas atual; após esgotá-las o registro permanece `FAILED`. No caminho imediato, retornar erro controlado ao solicitante.
- Em produção na Vercel, o fluxo atual é **imediato**, não usa a outbox/BullMQ para esse endpoint e não tem essas três tentativas da fila. Um erro precisa ser informado ao usuário; não reenviar automaticamente nesta proposta. A política de tentativas da fila se aplica somente a ambientes fora da Vercel.
- Timeout após pedido de envio pode significar resultado desconhecido; tentativas podem duplicar mensagens se o provedor já as tiver aceitado. A chave da outbox evita duplicar solicitações locais, mas não garante deduplicação no provedor. Não prometer entrega exatamente uma vez; examinar suporte da versão instalada antes de propor garantia adicional.
- Preservar o comportamento atual de escolha do telefone e conteúdo das notificações. Avaliar separadamente consentimento, conteúdo de `notes` e exibição de dados sensíveis: não ampliar dados enviados nesta entrega.

### 5.8 Segurança operacional

- Chave Evolution apenas no servidor; não retorná-la, incluí-la em logs, Swagger de exemplo, URL ou QR.
- QR protegido por autenticação/Admin, `no-store`, tamanho máximo e validação de formato; descartar o valor após uso e não exibi-lo em outra sessão.
- O webhook será público apenas para comunicação servidor-servidor e deverá ter autenticação verificável, limitação de eventos, validação de instância, processamento idempotente e testes próprios.
- Restringir logs de erro da Evolution e `lastError` da outbox: evitar que corpo bruto, telefones completos, dados de pacientes ou tokens vazem ao persistir falhas.
- Para limites de conexão/desconexão, usar estratégia compatível com múltiplos processos conforme implantação; o limitador local existente não garante limite distribuído. Manter autenticação, autorização, CSRF e controles de origem existentes.

## 6. Frontend: alterações previstas

- `frontend/src/components/Dashboard/Sidebar.tsx`: adicionar item Implementações para Admin.
- `frontend/src/routes/PrivateRoutes.tsx`: adicionar rota protegida; usar guard próprio ou o mecanismo de permissões existente, preservando clareza da regra exclusiva de Admin.
- Criar página em `frontend/src/pages/configuracao/` e serviços/tipos de integração conforme padrões existentes.
- Não chamar Evolution diretamente: a página chama apenas a API da clínica por seu cliente HTTP existente.
- Exibir carregamento, falhas e ações por estado, desabilitando cliques duplicados; limpar timers e QR ao desmontar a tela.
- No formulário de novo agendamento, mostrar o aviso informativo de conexão para os usuários autorizados a agendar, preservando a possibilidade de salvar mesmo se a consulta de status falhar ou indicar desconexão.
- Renderizar QR com alternativa textual acessível e orientações claras; não compartilhar o QR por URL ou armazenamento local.

## 7. Plano de testes e aceitação

### Backend automatizado

1. Configuração ausente, URL/nome normalizados e garantia de que gerenciamento e envio usam a mesma instância.
2. Cliente Evolution: instância existente/ausente, resposta conectada/desconectada, QR, expiração, resposta malformada, erro no corpo com HTTP 200, credencial rejeitada, timeout e indisponibilidade.
3. Rotas: Admin autorizado; demais perfis recebem 403; sem sessão recebe 401; CSRF obrigatório para mutações autenticadas por cookie.
4. Respostas e logs não expõem chave, dados internos ou QR fora da resposta autorizada; QR com `no-store`.
5. Conectar duas vezes não cria nova instância; conectar já conectado não faz logout; desconectar não exclui instância; timeout mantém resultado desconhecido.
6. Testes existentes de envio/worker/outbox continuam passando, incluindo caminhos imediato e em fila, tratamento de desconexão e preservação dos canais.
7. Webhook: autenticação inválida, instância incorreta, evento duplicado ou fora de ordem, falha no armazenamento e isolamento entre homologação e produção; reconciliar estado vencido ou incerto.
9. Segurança do webhook: segredo ausente/incorreto rejeitado, método e tipo inválidos, payload acima do limite ou malformado, evento não autorizado, dados falsificados, limitação de requisições, sanitização de logs e rotação do segredo. Confirmar que não há alteração de estado baseada apenas no corpo recebido.
8. Endpoint operacional: perfis de agendamento acessam somente status resumido; outros não autorizados são bloqueados; nenhuma informação administrativa é exposta.

### Frontend automatizado

1. Item e página disponíveis apenas para Admin; acesso direto por outro perfil bloqueado.
2. Status, carregamento, indisponibilidade, QR, atualização, conexão e confirmação de logout renderizados corretamente.
3. Polling é encerrado ao desmontar ou expirar sessão; QR removido ao conectar; tratamento de erros sem chave no navegador.
4. No agendamento, exibir os avisos corretos para desconexão e estado desconhecido, confirmar que o agendamento pode ser salvo nos dois casos e testar também falha de envio após status inicialmente conectado.

### Homologação com Evolution real

1. Validar os contratos da versão 2.3.7 e verificar que a instância `teste` configurada para homologação é a mesma usada no envio de teste; não apontar testes à `adqpal_instancia`.
2. Solicitar QR, ler pelo WhatsApp, confirmar status conectado e enviar uma notificação existente a um número de teste autorizado.
3. Confirmar comportamento após atualização da página e reinício da Evolution/backend, sem exigir novo pareamento caso a sessão permaneça válida.
4. Desconectar com confirmação, verificar que a instância não foi excluída, reconectar e repetir o envio.
5. Testar expiração de QR, indisponibilidade da VPS, credencial inválida e ausência da instância sem alterar a instância de produção.
6. Priorizar o caminho imediato usado na Vercel e verificar também a regressão do caminho de fila/outbox para outros ambientes. Confirmar que falhas não são apresentadas como entregas.
7. Simular desconexão pelo aparelho, verificar recepção segura do webhook, atualização do estado compartilhado e aviso no agendamento; testar evento perdido e reconciliação.

## 8. Sequência de entrega após aprovação

1. Confirmar versão da Evolution, instância e ambiente de homologação; registrar contratos efetivamente observados sem segredos.
2. Implementar configuração comum, cliente Evolution e testes isolados de backend; validar autenticação e contrato real do webhook na versão instalada.
3. Implementar migration do estado compartilhado, webhook, reconciliação, casos de uso, rotas, autorização, auditoria e documentação Swagger; testar erros e concorrência.
4. Integrar configuração comum ao serviço de notificações e validar worker/outbox e caminho imediato.
5. Implementar menu, permissão, card, aviso no agendamento e testes do frontend.
6. Homologar ponta a ponta com número autorizado; documentar configuração, operação, monitoramento e procedimento de retorno.
7. Implantar migration e aplicação sem alterar o nome da instância existente; configurar webhook após validar compatibilidade e preservar configurações existentes. Planejar reversão do webhook e da aplicação preservando variáveis, sessão Evolution e dados persistidos.

## 9. Pontos a confirmar antes da implementação

- As decisões funcionais informadas foram registradas. Antes da implementação, validar os contratos reais da Evolution 2.3.7 e preparar ambiente de homologação isolado apontando para `teste`, preservando `adqpal_instancia` em produção.
- A implementação depende da aprovação desta especificação pelo responsável.

## 10. Referências

- [Evolution API — visão geral](https://docs.evolutionfoundation.com.br/evolution-api/index.md)
- [Evolution API — webhooks](https://docs.evolutionfoundation.com.br/evolution-api/configuration/webhooks.md)
- [Repositório oficial e instruções de implantação/licenciamento](https://github.com/evolution-foundation/evolution-api)
- [Rotas de instância no código oficial](https://github.com/evolution-foundation/evolution-api/blob/main/src/api/routes/instance.router.ts)
