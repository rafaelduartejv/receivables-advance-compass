import { createFileRoute } from '@tanstack/react-router';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Send,
  User,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Headphones,
  MessageCircle,
  HelpCircle,
  Bot,
  Smartphone,
  Phone,
  Mail,
  Search,
  Filter,
  ChevronLeft,
  X,
  Check,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import { PageHeading, useWorkspace } from '@/components/platform/workspace';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  getAllConversations,
  getConversation,
  getMessagesByConversation,
  createConversation,
  sendMessage,
  assignOperator,
  closeConversation,
  reopenConversation,
  markAsRead,
  detectIntent,
  generateAgentResponse,
  type Conversation,
  type ChatMessage,
  type MessageRole,
  type ConversationStatus,
} from '@/lib/chat';
import { pageHead, money, receivables } from '@/lib/demo';
import { simulate, simulateMonthly, hasPendingOperation } from '@/lib/simulation';
import { DEMO_SACADOS, analyzeReceivableRisk } from '@/lib/risk-engine';

const STATUS_LABELS: Record<ConversationStatus, string> = {
  open: 'Aberta',
  waiting: 'Aguardando',
  assigned: 'Atendendo',
  closed: 'Fechada',
};

const STATUS_COLORS: Record<ConversationStatus, string> = {
  open: 'bg-blue',
  waiting: 'bg-yellow',
  assigned: 'bg-green',
  closed: 'bg-gray',
};

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  chat: 'Chat',
  atendimento: 'Atendimento',
};

const CHANNEL_ICONS: Record<string, any> = {
  whatsapp: Phone,
  chat: MessageCircle,
  atendimento: Headphones,
};

export const Route = createFileRoute('/chat')({
  head: () => pageHead('Chat - Central de Atendimento'),
  component: ChatPage,
});

function ChatPage() {
  const { user, notify, analyzeRisk, addOperation } = useWorkspace();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [typing, setTyping] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ConversationStatus | 'all'>('all');
  const [channelFilter, setChannelFilter] = useState<string | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showHumanHandoff, setShowHumanHandoff] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [closeTargetId, setCloseTargetId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'sobre'>('chat');
  const [simulating, setSimulating] = useState<{ receivableId: string; value: number; due: string; cnpj: string; rate?: number; step: 'simular' | 'solicitar' | 'done' } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConversations(getAllConversations());
  }, []);

  const filteredConversations = conversations.filter(conv => {
    const matchStatus = statusFilter === 'all' || conv.status === statusFilter;
    const matchChannel = channelFilter === 'all' || conv.channel === channelFilter;
    const matchSearch =
      conv.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.userDocument.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchChannel && matchSearch;
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, activeConversation]);

  const addUserMessage = useCallback(
    (conversationId: string, content: string) => {
      const msg = sendMessage({
        conversationId,
        role: 'user',
        content,
      });
      setMessages(prev => [...prev, msg]);
      return msg;
    },
    [],
  );

  const addAgentMessage = useCallback(
    (conversationId: string, content: string) => {
      const msg = sendMessage({
        conversationId,
        role: 'agent',
        content,
      });
      setMessages(prev => [...prev, msg]);
      return msg;
    },
    [],
  );

  const handleSelectConversation = useCallback(
    (conv: Conversation) => {
      setActiveConversation(conv);
      setMessages(getMessagesByConversation(conv.id));
      markAsRead(conv.id);
      if (conv.status === 'open' && user) {
        assignOperator(conv.id, user.id, user.name);
        setConversations(getAllConversations());
      }
    },
    [user],
  );

  const handleSend = useCallback(() => {
    if (!inputValue.trim() || !activeConversation) return;

    addAgentMessage(activeConversation.id, inputValue);
    setInputValue('');
  }, [inputValue, activeConversation, addAgentMessage]);

  const handleProcessUserMessage = useCallback(
    (content: string) => {
      if (!activeConversation) return;

      const state = detectIntent(content);
      const agentResponse = generateAgentResponse(state, activeConversation.userName);
      addAgentMessage(activeConversation.id, agentResponse);

      // Fluxo de simulação e solicitação via chat (jornada WhatsApp para contratação)
      if (state.intent === 'simular_antecipacao' && !simulating) {
        const avail = receivables.find(r => r.status === 'Disponível');
        if (avail) {
          const sacado = DEMO_SACADOS.find(s => s.cnpj === (avail.sacadoCnpj ?? avail.document));
          const risk = sacado ? analyzeReceivableRisk(avail.id, avail.value, avail.due, sacado) : null;
          setSimulating({
            receivableId: avail.id,
            value: avail.value,
            due: avail.due,
            cnpj: avail.sacadoCnpj ?? avail.document,
            step: 'simular',
          });
          setTimeout(() => {
            const rateHint = risk?.suggestedRate ?? 2;
            addAgentMessage(
              activeConversation.id,
              `Simulação para ${avail.company} (${money(avail.value)}, vencimento ${avail.due}).\n\nInforme a taxa de desconto mensal (ex: 2 para 2% a.m.). Taxa sugerida com base no risco: ${rateHint}% a.m.`,
            );
          }, 800);
        } else {
          addAgentMessage(activeConversation.id, 'Não há recebíveis disponíveis para simulação no momento.');
        }
      } else if (simulating && simulating.step === 'simular') {
        // Usuário está informando a taxa de desconto
        const rateValue = Number(content.replace(/,/g, '.'));
        if (Number.isNaN(rateValue) || rateValue <= 0 || rateValue >= 100) {
          addAgentMessage(activeConversation.id, 'Informe um percentual válido (ex: 2 para 2% a.m.).');
        } else {
          try {
            const result = simulate(simulating.value, rateValue);
            const sacado = DEMO_SACADOS.find(s => s.cnpj === simulating.cnpj);
            const risk = sacado ? analyzeReceivableRisk(simulating.receivableId, simulating.value, simulating.due, sacado) : null;
            const rateAmsimulate = (rateValue * 30) / 30; // taxa mensal direta

            setSimulating(prev => prev ? { ...prev, step: 'solicitar', rate: rateValue } : null);
            setTimeout(() => {
              const riscoTexto = risk ? `\nRisco do sacado: ${risk.riskScore.level} (score ${risk.riskScore.score}). Taxa sugerida: ${risk.suggestedRate}% a.m.` : '';
              const maxDesc = risk?.riskScore.recommendedMaxDiscount !== undefined ? `\nDesconto máximo recomendado: ${risk.riskScore.recommendedMaxDiscount}% a.m.` : '';
              addAgentMessage(
                activeConversation.id,
                `Resultado da simulação:\n• Valor nominal: ${money(result.nominal)}\n• Custo: ${money(result.cost)}\n• Valor líquido: ${money(result.net)}\n• Taxa aplicada: ${rateValue}% a.m.${riscoTexto}${maxDesc}\n\nDeseja solicitar a antecipação deste recebível? Responda "sim" para prosseguir.`,
              );
            }, 800);
          } catch {
            addAgentMessage(activeConversation.id, 'Não foi possível calcular com essa taxa. Tente outro percentual.');
          }
        }
      } else if (simulating && simulating.step === 'solicitar' && /^(sim|s|ok|quero|prosseguir|confirmar)$/i.test(content.trim())) {
        const sacado = DEMO_SACADOS.find(s => s.cnpj === simulating.cnpj);
        const risk = sacado ? analyzeReceivableRisk(simulating.receivableId, simulating.value, simulating.due, sacado) : null;
        const rate = simulating.rate as number;
        const result = simulate(simulating.value, rate);

        const failure = addOperation(
          simulating.receivableId,
          result,
          rate,
          risk?.riskScore.score ?? null,
          risk?.riskScore.level ?? null,
          simulating.cnpj,
        );
        setSimulating(null);
        if (failure) {
          addAgentMessage(activeConversation.id, `Não foi possível registrar: ${failure}`);
        } else {
          addAgentMessage(
            activeConversation.id,
            'Sua solicitação de antecipação foi registrada com sucesso! Um atendente entrará em contato em breve para confirmar os dados e liberar o valor.',
          );
          notify('Nova solicitação de antecipação via chat.');
        }
      } else if (simulating && simulating.step === 'solicitar' && /^(não|nao|cancelar|sair)$/i.test(content.trim())) {
        setSimulating(null);
        addAgentMessage(activeConversation.id, 'Simulação cancelada. Se precisar de algo mais, é só chamar.');
      }

      if (state.intent === 'falar_com_atendente') {
        setShowHumanHandoff(true);
        notify('Solicitação de atendimento humano enviada. Um gestor assumirá a conversa em breve.');
      }
    },
    [activeConversation, addAgentMessage, notify, simulating, analyzeRisk, addOperation],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSend();
  };

  const handleAssign = useCallback(() => {
    if (!activeConversation || !user) return;
    assignOperator(activeConversation.id, user.id, user.name);
    setConversations(getAllConversations());
    notify(`Conversa atribuída a ${user.name}`);
  }, [activeConversation, user, notify]);

  const handleClose = useCallback(() => {
    if (!activeConversation) return;
    setCloseTargetId(activeConversation.id);
    setShowCloseConfirm(true);
  }, [activeConversation]);

  const handleConfirmClose = useCallback(() => {
    if (!closeTargetId) return;
    closeConversation(closeTargetId);
    setConversations(getAllConversations());
    if (activeConversation?.id === closeTargetId) {
      setActiveConversation(null);
      setMessages([]);
    }
    setShowCloseConfirm(false);
    setCloseTargetId(null);
    notify('Conversa encerrada.');
  }, [closeTargetId, activeConversation, notify]);

  const handleReopen = useCallback(() => {
    if (!activeConversation) return;
    reopenConversation(activeConversation.id);
    setConversations(getAllConversations());
    notify('Conversa reaberta.');
  }, [activeConversation, notify]);

  const unreadCount = conversations.reduce((acc, c) => acc + c.unreadCount, 0);
  const myConversations = conversations.filter(c => c.agentId === user?.id);

  const handleSimulatedUserMessage = useCallback(() => {
    if (!activeConversation) return;
    const content = 'Olá, gostaria de simular uma antecipação de recebível.';
    addUserMessage(activeConversation.id, content);
    setTimeout(() => {
      const state = detectIntent(content);
      const agentResponse = generateAgentResponse(state, activeConversation.userName);
      addAgentMessage(activeConversation.id, agentResponse);
    }, 1000);
  }, [activeConversation, addUserMessage, addAgentMessage]);

  return (
    <>
      <PageHeading
        title="Central de Atendimento"
        subtitle="Todas as conversas de cedentes e sacados (chat e WhatsApp)"
        action={
          <div className="flex items-center gap-2">
            <span className={`status-badge ${unreadCount > 0 ? 'bg-blue' : 'bg-green'}`}>
              {unreadCount > 0 ? (
                <> <MessageCircle size={13} /> {unreadCount} não lida(s)</>
              ) : (
                <> <CheckCircle2 size={13} /> Sem pendências</>
              )}
            </span>
          </div>
        }
      />

      <div className="chat-layout">
        {/* Sidebar - fila de conversas de todos os cedentes */}
        <aside className="chat-sidebar">
          <div className="sidebar-header">
            <div className="search-wrap">
              <Search size={16} className="text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar cedente ou documento..."
                className="search-input"
              />
            </div>
            <div className="filter-chips">
              <button
                className={`filter-chip ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Todos
              </button>
              {[('open' as ConversationStatus), ('waiting' as ConversationStatus), ('assigned' as ConversationStatus), ('closed' as ConversationStatus)].map(status => (
                <button
                  key={status}
                  className={`filter-chip ${statusFilter === status ? 'active' : ''}`}
                  onClick={() => setStatusFilter(status)}
                >
                  {STATUS_LABELS[status]}
                </button>
              ))}
            </div>
          </div>

          <div className="channel-filters">
            <button
              className={`channel-chip ${channelFilter === 'all' ? 'active' : ''}`}
              onClick={() => setChannelFilter('all')}
            >
              <MessageCircle size={13} /> Todos
            </button>
            {Object.entries(CHANNEL_LABELS).map(([channel, label]) => {
              const Icon = CHANNEL_ICONS[channel];
              const count = conversations.filter(c => c.channel === channel).length;
              return (
                <button
                  key={channel}
                  className={`channel-chip ${channelFilter === channel ? 'active' : ''}`}
                  onClick={() => setChannelFilter(channel)}
                >
                  <Icon size={13} /> {label} <span className="channel-count">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="conversation-list">
            {filteredConversations.length === 0 ? (
              <div className="empty-conv">Nenhuma conversa encontrada</div>
            ) : (
              filteredConversations.map(conv => {
                const isMine = conv.agentId === user?.id;
                const isOpen = conv.status === 'open';
                const ChannelIcon = CHANNEL_ICONS[conv.channel];
                return (
                  <div
                    key={conv.id}
                    className={`conversation-item ${
                      activeConversation?.id === conv.id ? 'active' : ''
                    } ${isMine ? 'mine' : ''} ${isOpen ? 'open' : ''} ${conv.unreadCount > 0 ? 'unread' : ''}`}
                    onClick={() => handleSelectConversation(conv)}
                  >
                    <div className="conv-avatar">
                      <ChannelIcon size={20} />
                    </div>
                    <div className="conv-info">
                      <div className="conv-name">{conv.userName}</div>
                      <div className="conv-meta">
                        {conv.userDocument} · {CHANNEL_LABELS[conv.channel]}
                        {isMine ? ' · Minha' : ''}
                        {isOpen ? ' · Aberta' : ''}
                      </div>
                    </div>
                    <div className="conv-right">
                      <span className={`status-pill ${STATUS_COLORS[conv.status]}`}>
                        {STATUS_LABELS[conv.status]}
                      </span>
                      {conv.unreadCount > 0 && <span className="conv-unread">{conv.unreadCount}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="sidebar-footer">
            <div className="stats">
              <div className="stat">
                <div className="stat-value">{conversations.length}</div>
                <div className="stat-label">Total</div>
              </div>
              <div className="stat">
                <div className="stat-value">{myConversations.length}</div>
                <div className="stat-label">Minhas</div>
              </div>
              <div className="stat">
                <div className="stat-value">{unreadCount}</div>
                <div className="stat-label">Não lidas</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Área principal com abas */}
        <main className="chat-main">
          <Tabs defaultValue={activeTab} value={activeTab} onValueChange={(value: string) => setActiveTab(value as 'chat' | 'sobre')}>
            <TabsList className="chat-tabs">
              <TabsTrigger value="chat">
                <MessageCircle size={16} /> Conversas
              </TabsTrigger>
              <TabsTrigger value="sobre">
                <HelpCircle size={16} /> Sobre o chatbot
              </TabsTrigger>
            </TabsList>

            {/* Aba: Conversas (central unificada) */}
            <TabsContent value="chat" className="tab-panel">
              {!activeConversation ? (
                <div className="empty-state">
                  <Headphones size={48} className="text-muted-foreground" />
                  <h2>Selecione uma conversa</h2>
                  <p>
                    Escolha uma conversa na lista à esquerda para atender cedentes e sacados.
                    Mensagens do WhatsApp da Fluxia também aparecem aqui.
                  </p>
                  <button className="btn btn-outline mt-4" onClick={handleSimulatedUserMessage}>
                    <Plus size={14} /> Simular mensagem de cliente
                  </button>
                </div>
              ) : (
                <>
                  <div className="chat-header">
                    <div className="header-left">
                      <button className="btn btn-outline" onClick={() => setActiveConversation(null)}>
                        <ChevronLeft size={16} /> Voltar à lista
                      </button>
                    </div>
                    <div className="header-center">
                      <div className="status-indicator">
                        <span className={`dot ${activeConversation.status === 'assigned' ? 'bg-green' : 'bg-blue'}`}></span>
                        {STATUS_LABELS[activeConversation.status]}
                      </div>
                      <div className="channel-chip-small">
                        <Phone size={14} /> {CHANNEL_LABELS[activeConversation.channel]}
                      </div>
                      <h2>{activeConversation.userName}</h2>
                      <p>{activeConversation.userDocument} · {activeConversation.userRole}</p>
                    </div>
                    <div className="header-actions">
                      {activeConversation.status === 'open' && (
                        <button className="btn btn-outline" onClick={handleAssign}>
                          <User size={16} /> Atribuir a mim
                        </button>
                      )}
                      {activeConversation.status === 'assigned' && activeConversation.agentId === user?.id && (
                        <button className="btn btn-outline" onClick={handleReopen}>
                          <Check size={16} /> Reabrir
                        </button>
                      )}
                      <button className="btn btn-danger" onClick={handleClose}>
                        <X size={16} /> Encerrar
                      </button>
                    </div>
                  </div>

                  <div className="chat-messages">
                    {messages.length === 0 && (
                      <div className="empty-chat">
                        <MessageCircle size={40} />
                        <p>Nenhuma mensagem ainda. Inicie o atendimento.</p>
                      </div>
                    )}
                    {messages.map(msg => (
                      <div
                        key={msg.id}
                        className={`message ${msg.role === 'agent' ? 'message-agent' : 'message-user'}`}
                      >
                        <div className="message-bubble">{msg.content}</div>
                        <div className="message-meta">
                          <span>{msg.role === 'agent' ? 'Atendente' : activeConversation.userName}</span>
                          <span>{new Date(msg.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    ))}
                    {typing && (
                      <div className="message message-agent typing">
                        <div className="message-bubble">
                          <span className="typing-dot"></span>
                          <span className="typing-dot"></span>
                          <span className="typing-dot"></span>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="chat-input">
                    <input
                      type="text"
                      value={inputValue}
                      onChange={e => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Digite sua resposta..."
                      className="chat-input-field"
                    />
                    <button className="btn btn-primary" onClick={handleSend} disabled={!inputValue.trim()}>
                      <Send size={18} />
                    </button>
                  </div>
                </>
              )}
            </TabsContent>

            {/* Aba: Sobre o chatbot */}
            <TabsContent value="sobre" className="tab-panel sobre-panel">
              <div className="sobre-grid">
                <div className="sobre-card">
                  <Bot size={32} className="sobre-icon" />
                  <h3>Central de Atendimento</h3>
                  <p>
                    Aqui o time da Fluxia acompanha todas as conversas de cedentes e sacados,
                    seja pelo chat da plataforma ou pelo WhatsApp da empresa.
                  </p>
                </div>

                <div className="sobre-card">
                  <Phone size={32} className="sobre-icon" />
                  <h3>WhatsApp da Fluxia</h3>
                  <p>
                    Quando um cliente entra em contato pelo número de WhatsApp configurado,
                    a conversa aparece automaticamente nesta central para ser atendida.
                  </p>
                </div>

                <div className="sobre-card">
                  <MessageCircle size={32} className="sobre-icon" />
                  <h3>O que posso perguntar?</h3>
                  <ul className="sobre-lista">
                    <li>Simular antecipação de recebíveis</li>
                    <li>Solicitar antecipação de um recebível</li>
                    <li>Consultar status de operação</li>
                    <li>Enviar ou consultar documentos BPO</li>
                    <li>Falar com um atendente humano</li>
                  </ul>
                </div>

                <div className="sobre-card">
                  <Headphones size={32} className="sobre-icon" />
                  <h3>Atendimento Humano</h3>
                  <p>
                    Selecione uma conversa, atribua-a a si mesmo e responda diretamente.
                    Quando finalizar, encerre a conversa para liberar a fila.
                  </p>
                </div>
              </div>

              <div className="sobre-config">
                <h3>Configuração (apenas administrador)</h3>
                <p>
                  Acesse <strong>/configuracoes</strong> para definir o número do WhatsApp,
                  o nome da empresa e personalizar as respostas automáticas de cada intenção do chatbot.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </main>
      </div>

      {/* Modal de confirmação de encerramento */}
      {showCloseConfirm && closeTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div className="bg-background rounded-xl p-6 shadow-2xl border border-border w-full max-w-md">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle size={28} className="text-orange" />
              <h2 className="text-lg font-semibold">Encerrar conversa</h2>
            </div>
            <p className="text-muted-foreground mb-6">
              Tem certeza que deseja encerrar esta conversa? O cliente não conseguirá enviar mais mensagens até reabrir.
            </p>
            <div className="flex gap-2">
              <button className="btn btn-danger flex-1" onClick={handleConfirmClose}>
                Sim, encerrar
              </button>
              <button className="btn btn-outline" onClick={() => setShowCloseConfirm(false)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
