export type MessageRole = 'user' | 'agent' | 'system';

export type ChatMessage = {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
};

export type ConversationStatus = 'open' | 'waiting' | 'assigned' | 'closed';

export type Conversation = {
  id: string;
  userId: string;
  userName: string;
  userDocument: string;
  userRole: 'cedente' | 'sacado' | 'gestor' | 'administrador';
  status: ConversationStatus;
  channel: 'whatsapp' | 'chat' | 'atendimento';
  agentId?: string | null;
  agentName?: string | null;
  lastMessageAt: string;
  createdAt: string;
  unreadCount: number;
};

export type ChatIntent =
  | 'saudacao'
  | 'simular_antecipacao'
  | 'solicitar_antecipacao'
  | 'consultar_status'
  | 'consultar_documentos'
  | 'falar_com_atendente'
  | 'desconhecido';

export type ChatState = {
  intent: ChatIntent;
  confidence: number;
  entities: Record<string, unknown>;
  step: string;
};

type ConversationStore = {
  conversations: Conversation[];
  messages: ChatMessage[];
  activeConversationId: string | null;
  operatorAssigned: Map<string, string>; // conversationId -> operatorId
};

let conversations: Conversation[] = [];
let messages: ChatMessage[] = [];
let activeConversationId: string | null = null;
let operatorAssigned: Map<string, string> = new Map();

// ---------- Conversas ----------

export function getAllConversations(): Conversation[] {
  return [...conversations].sort((a, b) =>
    new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
  );
}

export function getConversation(id: string): Conversation | undefined {
  return conversations.find(c => c.id === id);
}

export function getMessagesByConversation(conversationId: string): ChatMessage[] {
  return messages.filter(m => m.conversationId === conversationId).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function createConversation(data: {
  userId: string;
  userName: string;
  userDocument: string;
  userRole: 'cedente' | 'sacado' | 'gestor' | 'administrador';
  channel: 'whatsapp' | 'chat' | 'atendimento';
}): Conversation {
  const id = `conv-${Date.now()}`;
  const now = new Date().toISOString();
  const conv: Conversation = {
    id,
    userId: data.userId,
    userName: data.userName,
    userDocument: data.userDocument,
    userRole: data.userRole,
    status: 'open',
    channel: data.channel,
    agentId: null,
    agentName: null,
    lastMessageAt: now,
    createdAt: now,
    unreadCount: 0,
  };
  conversations.push(conv);
  return conv;
}

export function assignOperator(
  conversationId: string,
  operatorId: string,
  operatorName: string,
): Conversation | null {
  const idx = conversations.findIndex(c => c.id === conversationId);
  if (idx === -1) return null;
  const current = conversations[idx];
  if (!current) return null;
  conversations[idx] = {
    ...current,
    status: 'assigned',
    agentId: operatorId,
    agentName: operatorName,
    lastMessageAt: new Date().toISOString(),
  };
  operatorAssigned.set(conversationId, operatorId);
  return conversations[idx];
}

export function closeConversation(conversationId: string): Conversation | null {
  const idx = conversations.findIndex(c => c.id === conversationId);
  if (idx === -1) return null;
  const current = conversations[idx];
  if (!current) return null;
  conversations[idx] = {
    ...current,
    status: 'closed',
    lastMessageAt: new Date().toISOString(),
  };
  operatorAssigned.delete(conversationId);
  return conversations[idx];
}

export function reopenConversation(conversationId: string): Conversation | null {
  const idx = conversations.findIndex(c => c.id === conversationId);
  if (idx === -1) return null;
  const current = conversations[idx];
  if (!current) return null;
  conversations[idx] = {
    ...current,
    status: 'open',
    agentId: null,
    agentName: null,
    lastMessageAt: new Date().toISOString(),
  };
  operatorAssigned.delete(conversationId);
  return conversations[idx];
}

// ---------- Mensagens ----------

export function sendMessage(data: {
  conversationId: string;
  role: MessageRole;
  content: string;
  metadata?: Record<string, unknown> | null;
}): ChatMessage {
  const id = `msg-${Date.now()}`;
  const msg: ChatMessage = {
    id,
    conversationId: data.conversationId,
    role: data.role,
    content: data.content,
    createdAt: new Date().toISOString(),
    metadata: data.metadata ?? null,
  };
  messages.push(msg);

  // Atualiza conversa
  const convIdx = conversations.findIndex(c => c.id === data.conversationId);
  if (convIdx !== -1) {
    const currentConv = conversations[convIdx];
    if (!currentConv) return msg;
    const isUser = data.role === 'user';
    conversations[convIdx] = {
      ...currentConv,
      lastMessageAt: msg.createdAt,
      unreadCount: isUser
        ? currentConv.unreadCount + 1
        : Math.max(0, currentConv.unreadCount - 1),
    };
  }

  return msg;
}

export function markAsRead(conversationId: string): void {
  const idx = conversations.findIndex(c => c.id === conversationId);
  if (idx !== -1) {
    const currentConv = conversations[idx];
    if (!currentConv) return;
    conversations[idx] = { ...currentConv, unreadCount: 0 };
  }
}

// ---------- Detecção de intents (simples, baseada em palavras-chave) ----------

const INTENT_KEYWORDS: Record<ChatIntent, string[]> = {
  saudacao: ['olá', 'oi', 'boa', 'bom dia', 'boa tarde', 'boa noite', 'eai', 'hey'],
  simular_antecipacao: ['simular', 'simulação', 'taxa', 'custo', 'quanto', 'valor', 'antecipar'],
  solicitar_antecipacao: ['solicitar', 'pedir', 'quero antecipar', 'nova antecipação', 'registrar'],
  consultar_status: ['status', 'andamento', 'minha operação', 'onde está', 'previsão'],
  consultar_documentos: ['documento', 'documentos', 'bpo', 'análise', 'rg', 'cpf', 'cnpj'],
  falar_com_atendente: ['atendente', 'humano', 'falar com', 'ajuda', 'suporte', 'dúvida', 'dúvidas', 'conversa'],
  desconhecido: [],
};

export function detectIntent(message: string): ChatState {
  const lower = message.toLowerCase().trim();
  let bestIntent: ChatIntent = 'desconhecido';
  let bestScore = 0;

  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    const hits = keywords.filter(k => lower.includes(k)).length;
    const score = hits / keywords.length;
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent as ChatIntent;
    }
  }

  const confidence = Math.min(bestScore * 2, 1);
  return {
    intent: bestIntent,
    confidence,
    entities: {},
    step: 'inicial',
  };
}

export function getActiveConversationId(): string | null {
  return activeConversationId;
}

export function setActiveConversationId(id: string | null): void {
  activeConversationId = id;
}

export function getOperatorAssigned(): Map<string, string> {
  return new Map(operatorAssigned);
}

// ---------- Configuração do WhatsApp e Respostas do Chatbot ----------

export type ChatConfig = {
  whatsappNumber: string;
  whatsappEnabled: boolean;
  companyName: string;
  responses: Record<ChatIntent, string>;
  autoAssignOperator: boolean;
};

const DEFAULT_CONFIG: ChatConfig = {
  whatsappNumber: '',
  whatsappEnabled: false,
  companyName: 'Fluxia',
  responses: {
    saudacao: 'Olá {{name}}! Sou a assistente virtual da {{company}}. Posso ajudar você com simulação de antecipação de recebíveis, consulta de status, documentos ou transferência para um atendente. Em que posso ajudar?',
    simular_antecipacao: 'Para simular uma antecipação, preciso do valor nominal do recebível e da data de vencimento. Você já tem um recebível cadastrado ou deseja simular um valor?',
    solicitar_antecipacao: 'Posso ajudar a registrar uma solicitação de antecipação. Informe o ID do recebível e o CNPJ do sacado para prosseguir.',
    consultar_status: 'Para consultar o status da sua operação, informe o ID da operação ou do recebível.',
    consultar_documentos: 'Posso ajudar com documentos para análise do BPO. Que tipo de documento você precisa enviar ou consultar?',
    falar_com_atendente: 'Entendido. Vou transferir você para um atendente humano. Um momento enquanto conectamos você com nossa equipe.',
    desconhecido: 'Não entendi bem sua solicitação. Posso ajudar com: simulação de antecipação, status de operações, documentos BPO ou transferência para um atendente. Como posso ajudar?',
  },
  autoAssignOperator: false,
};

let chatConfig: ChatConfig = { ...DEFAULT_CONFIG };

export function getChatConfig(): ChatConfig {
  return { ...chatConfig };
}

export function updateChatConfig(updates: Partial<ChatConfig>): ChatConfig {
  if (updates.responses) {
    chatConfig = {
      ...chatConfig,
      ...updates,
      responses: { ...chatConfig.responses, ...updates.responses },
    };
  } else {
    chatConfig = { ...chatConfig, ...updates };
  }
  return { ...chatConfig };
}

export function resetChatConfig(): ChatConfig {
  chatConfig = { ...DEFAULT_CONFIG };
  return { ...chatConfig };
}

export function generateAgentResponseWithConfig(state: ChatState, userName: string): string {
  const template = chatConfig.responses[state.intent] ?? chatConfig.responses.desconhecido;
  return template
    .replace(/\{\{name\}\}/g, userName)
    .replace(/\{\{company\}\}/g, chatConfig.companyName)
    .replace(/\{\{whatsapp\}\}/g, chatConfig.whatsappNumber);
}

// Mantém a função antiga para compatibilidade, agora usando config
export function generateAgentResponse(state: ChatState, userName: string): string {
  return generateAgentResponseWithConfig(state, userName);
}
