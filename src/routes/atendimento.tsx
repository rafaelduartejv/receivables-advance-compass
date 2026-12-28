import { createFileRoute } from '@tanstack/react-router';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  User, Headphones, CheckCircle2, X, MessageCircle, Phone, Mail,
  Check, AlertTriangle, Send, Search, ChevronLeft, Clock,
} from 'lucide-react';
import { PageHeading, useWorkspace } from '@/components/platform/workspace';
import {
  getAllConversations,
  getMessagesByConversation,
  sendMessage,
  assignOperator,
  closeConversation,
  reopenConversation,
  markAsRead,
  type Conversation,
  type ChatMessage,
  type MessageRole,
  type ConversationStatus,
} from '@/lib/chat';
import { pageHead } from '@/lib/demo';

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

export const Route = createFileRoute('/atendimento')({
  head: () => pageHead('Atendimento Humano'),
  component: AtendimentoPage,
});

function AtendimentoPage() {
  const { user, notify } = useWorkspace();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [statusFilter, setStatusFilter] = useState<ConversationStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [closeTargetId, setCloseTargetId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const all = getAllConversations();
    setConversations(all);

    const myConv = all.find(
      c => (c.agentId === user?.id || c.status === 'open') && c.status !== 'closed',
    );
    if (myConv) {
      setActiveConversation(myConv);
      setMessages(getMessagesByConversation(myConv.id));
      markAsRead(myConv.id);
    }
  }, [user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, activeConversation]);

  const filteredConversations = conversations.filter(conv => {
    const matchStatus = statusFilter === 'all' || conv.status === statusFilter;
    const matchSearch =
      conv.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conv.userDocument.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStatus && matchSearch;
  });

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
  const openCount = conversations.filter(c => c.status === 'open').length;

  return (
    <>
      <PageHeading
        title="Atendimento Humano"
        subtitle="Fila de conversas de cedentes e sacados (WhatsApp e chat)"
        action={
          <div className="flex items-center gap-2">
            <span className={`status-badge ${openCount > 0 ? 'bg-blue' : 'bg-green'}`}>
              {openCount > 0 ? (
                <> <Clock size={13} /> {openCount} aberta(s)</>
              ) : (
                <> <CheckCircle2 size={13} /> Sem filas</>
              )}
            </span>
            {unreadCount > 0 && (
              <span className="status-badge bg-blue">
                <MessageCircle size={13} /> {unreadCount} não lida(s)
              </span>
            )}
          </div>
        }
      />

      <div className="atendimento-layout">
        {/* Sidebar - fila de conversas */}
        <aside className="atendimento-sidebar">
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
                Todas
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
                      <ChannelIcon size={18} />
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
                <div className="stat-value">{openCount}</div>
                <div className="stat-label">Abertas</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Chat principal */}
        <main className="atendimento-main">
          {!activeConversation ? (
            <div className="empty-state">
              <Headphones size={48} className="text-muted-foreground" />
              <h2>Selecione uma conversa</h2>
              <p>Escolha uma conversa na fila à esquerda para começar a atender cedentes e sacados.</p>
            </div>
          ) : (
            <>
              <div className="chat-header">
                <div className="header-left">
                  <button className="btn btn-outline" onClick={() => setActiveConversation(null)}>
                    <ChevronLeft size={16} /> Voltar à fila
                  </button>
                </div>
                <div className="header-center">
                  <div className="status-indicator">
                    <span className={`dot ${activeConversation.status === 'assigned' ? 'bg-green' : 'bg-blue'}`}></span>
                    {STATUS_LABELS[activeConversation.status]}
                  </div>
                  <div className="channel-chip-small">
                    <Phone size={13} /> {CHANNEL_LABELS[activeConversation.channel]}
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
