import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import {
  LayoutDashboard, ArrowDownLeft, ArrowUpRight, Blocks, Activity, Settings2, Users,
  ChevronDown, Bell, Search, HelpCircle, ChevronsUpDown, Zap, Plus, X, CheckCircle2,
  LogIn, LogOut, ShieldAlert, Monitor, CreditCard, RefreshCw, Menu, MessageCircle, Headphones,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { integrations as initialIntegrations, receivables, money, type Integration } from '@/lib/demo';
import { simulate, hasPendingOperation, type CalculationMode } from '@/lib/simulation';
import { SimulationDialog } from './simulation-dialog';
import { AntecipacaoContrato } from './antecipacao-contrato';
import {
  authenticate, logout, getCurrentUser, getCurrentSession, validateToken, onAuthChange,
  type User, type UserRole, hasRole, isAdmin, isGestorOrAdmin, canManageUsers, canViewAllOperations,
  createUser, getAllUsers, updateUser,
} from '@/lib/auth';
import { callIntegration, type IntegrationConfig } from '@/lib/integration-client';
import { mapPayload, buildRequest } from '@/lib/mapping';
import {
  analyzeReceivableRisk, type ReceivableRisk, type SacadoProfile, DEMO_SACADOS,
  formatRiskLevel, getRiskBadgeColor,
} from '@/lib/risk-engine';
import {
  getAllPayments, getPaymentByReceivable, createPayment, reconcileBatch,
  getPendingReconciliations, getOverduePayments as getOverduePaymentsFromReconciliation,
  registerWebhook, getWebhooks,
  getWebhookEvents, initDemoPayments, clearDemoData,
  getAllDocuments, getDocumentsByReceivable, uploadDocument, updateDocumentStatus, deleteDocument,
  getAllBpoAnalyses, getBpoAnalysisByDocument, createBpoAnalysis, updateBpoAnalysisStatus, deleteBpoAnalysis,
  type Document, type BpoAnalysis, type DocumentStatus, type BpoAnalysisStatus, type IntegrationFlowType,
  type Payment, type WebhookEndpoint,
} from '@/lib/reconciliation';
import {
  getAllConversations,
  sendMessage as sendChatMessageLib,
  getMessagesByConversation,
  assignOperator,
  closeConversation,
  reopenConversation,
  getChatConfig,
  updateChatConfig as updateChatConfigLib,
  resetChatConfig as resetChatConfigLib,
  type Conversation,
  type ChatMessage,
  type MessageRole,
  type ChatConfig,
} from '@/lib/chat';
import { IntegrationEditor } from './integration-editor';

type Participant = { id: string; name: string; document: string; role: string; email: string };

export type Operation = {
  id: string;
  company: string;
  value: number;
  status: string;
  receivableId?: string | null;
  cost?: number | null;
  net?: number | null;
  rate?: number | null;
  riskScore?: number | null;
  riskLevel?: string | null;
  sacadoCnpj?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
};

type IntegrationExecution = {
  id: string;
  integrationId: string;
  integrationName: string;
  protocol: string;
  status: 'sucesso' | 'erro' | 'pendente';
  executedAt: string;
  requestPayload?: Record<string, unknown> | null;
  responseData?: unknown | null;
  mappedData?: Record<string, unknown> | null;
  error?: string | null;
};

type Context = {
  // Auth
  user: User | null;
  session: Session | null;
  login: (email: string, password: string) => { success: boolean; error?: string; user?: User };
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: () => boolean;
  isGestorOrAdmin: () => boolean;
  canManageUsers: () => boolean;
  canViewAllOperations: () => boolean;
  registerUser: (data: { name: string; email: string; document: string; role: UserRole; company?: string | null; password: string }) => { success: boolean; error?: string; user?: User };
  createUserWrapper: (data: { name: string; email: string; document: string; role: UserRole; company?: string | null; password: string }) => User | null;
  toggleUserActive: (id: string) => void;
  users: User[];

  // Existing
  calculationMode: CalculationMode;
  setCalculationMode: (mode: CalculationMode) => void;
  monthBase: number;
  setMonthBase: (base: number) => void;
  participants: Participant[];
  addParticipant: (p: Participant) => void;
  addOperation: (
    id: string,
    result: ReturnType<typeof simulate>,
    rate?: number | null,
    riskScore?: number | null,
    riskLevel?: string | null,
    sacadoCnpj?: string | null,
  ) => string | null;
  contractOpen: boolean;
  setContractOpen: (open: boolean) => void;
  confirmContract: () => void;
  services: Integration[];
  operations: Operation[];
  openIntegration: (service?: Integration | null) => void;
  openOperation: () => void;
  notify: (message: string) => void;

  // Integration execution
  executeIntegration: (config: IntegrationConfig, payload?: Record<string, unknown>) => Promise<void>;
  integrationExecutions: IntegrationExecution[];
  clearExecutions: () => void;

  // Risk analysis
  analyzeRisk: (receivableId: string, nominalValue: number, dueDate: string, sacadoCnpj: string) => ReceivableRisk | null;
  risks: ReceivableRisk[];
  getSacadoByCnpj: (cnpj: string) => SacadoProfile | undefined;

  // Payments & reconciliation
  payments: Payment[];
  createPayment: (data: Omit<Payment, 'id' | 'conciliatedAt' | 'conciliatedBy'>) => Payment | null;
  reconcilePayments: (entries: { operationId: string; amount: number; transactionId: string; date: string }[]) => { matched: Payment[]; unmatched: any[]; discrepancies: any[] } | null;
  getPendingPayments: () => Payment[];
  getOverduePayments: () => Payment[];
  settleOperation: (operationId: string, transactionId?: string) => Payment | null;
  registerWebhook: (data: { url: string; secret: string; events: string[] }) => WebhookEndpoint | null;
  webhooks: WebhookEndpoint[];

  // Documentos e Análise BPO
  documents: Document[];
  uploadDocument: (data: Omit<Document, 'id' | 'uploadedAt' | 'updatedAt'>) => Document | null;
  updateDocumentStatus: (id: string, status: DocumentStatus) => Document | null;
  deleteDocument: (id: string) => boolean;
  getDocumentsByReceivable: (receivableId: string) => Document[];

  bpoAnalyses: BpoAnalysis[];
  createBpoAnalysis: (data: Omit<BpoAnalysis, 'id' | 'criadoEm'>) => BpoAnalysis | null;
  updateBpoAnalysisStatus: (id: string, status: BpoAnalysisStatus, observacoes?: string | null, scoreDocumental?: number | null) => BpoAnalysis | null;
  deleteBpoAnalysis: (id: string) => boolean;
  getBpoAnalysisByDocument: (documentId: string) => BpoAnalysis | undefined;

  // Execuções por fluxo de integração
  flowExecutions: IntegrationExecution[];
  executeFlowIntegration: (flow: IntegrationFlowType, config: IntegrationConfig, payload?: Record<string, unknown>) => Promise<void>;

  // Chat e Atendimento
  conversations: Conversation[];
  sendChatMessage: (data: { conversationId: string; role: MessageRole; content: string; metadata?: Record<string, unknown> | null }) => ChatMessage;
  getChatMessages: (conversationId: string) => ChatMessage[];
  assignChatOperator: (conversationId: string, operatorId: string, operatorName: string) => Conversation | null;
  closeChatConversation: (conversationId: string) => Conversation | null;
  reopenChatConversation: (conversationId: string) => Conversation | null;

  // Configuração WhatsApp e Chatbot
  chatConfig: ChatConfig | null;
  updateChatConfig: (updates: Partial<ChatConfig>) => ChatConfig;
  resetChatConfig: () => ChatConfig;

  // Navigation helpers
  requireAuth: (allowedRoles?: UserRole[]) => boolean;
};

import type { Session } from '@/lib/auth';

const WorkspaceContext = createContext<Context | null>(null);
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('Workspace indisponível');
  return ctx;
}

const navigation = [
  { to: '/', name: 'Visão geral', icon: LayoutDashboard, roles: ['administrador', 'cedente', 'sacado', 'gestor'] },
  { to: '/recebiveis', name: 'Recebíveis', icon: ArrowDownLeft, roles: ['administrador', 'cedente', 'sacado', 'gestor'] },
  { to: '/antecipacoes', name: 'Antecipações', icon: ArrowUpRight, roles: ['administrador', 'cedente', 'gestor'] },
  { to: '/integracoes', name: 'Integrações', icon: Blocks, roles: ['administrador', 'cedente', 'gestor'] },
  { to: '/cadastros', name: 'Cadastros', icon: Users, roles: ['administrador', 'cedente', 'sacado', 'gestor'] },
  { to: '/cadastro-conta', name: 'Conta e Documentos', icon: CreditCard, roles: ['administrador', 'cedente', 'sacado', 'gestor'] },
  { to: '/atividade', name: 'Logs de atividade', icon: Activity, roles: ['administrador', 'gestor'] },
  { to: '/chat', name: 'Chat e Atendimento', icon: MessageCircle, roles: ['administrador', 'cedente', 'sacado', 'gestor'] },
  { to: '/atendimento', name: 'Atendimento Humano', icon: Headphones, roles: ['administrador', 'gestor'] },
  { to: '/configuracoes', name: 'Configurações', icon: Settings2, roles: ['administrador'] },
] as const;

export function Workspace({ children }: { children: ReactNode }) {
  const location = useLocation();

  // ---------- Auth state ----------
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [usersState, setUsersState] = useState<User[]>(getAllUsers());

  useEffect(() => {
    const stored = sessionStorage.getItem('fluxia_token');
    if (stored) {
      const restored = validateToken(stored);
      if (restored) {
        setUser(restored);
        setSession({ token: stored, user: restored } as Session);
      } else {
        sessionStorage.removeItem('fluxia_token');
      }
    }
    setAuthLoading(false);

    const unsub = onAuthChange(u => {
      setUser(u);
      if (u) setSession({ token: sessionStorage.getItem('fluxia_token') ?? '', user: u } as Session);
    });
    return unsub;
  }, []);

  // ---------- Existing state ----------
  const [services, setServices] = useState<Integration[]>(initialIntegrations);
  const [operations, setOperations] = useState<Operation[]>([
    { id: 'ANT-00042', company: 'Atlas Serviços', value: 18900, status: 'Concluída', receivableId: 'REC-00125', cost: 3780, net: 15120, rate: 2, createdBy: 'u1', createdAt: new Date().toISOString() },
  ]);
  const [editor, setEditor] = useState<Integration | 'new' | null>(null);
  const [operationOpen, setOperationOpen] = useState(false);
  const [contractOpen, setContractOpen] = useState(false);
  const [contractPending, setContractPending] = useState<{ id: string; result: ReturnType<typeof simulate>; rate?: number | null; riskScore?: number | null; riskLevel?: string | null; sacadoCnpj?: string | null } | null>(null);
  const [calculationMode, setCalculationMode] = useState<CalculationMode>('total');
  const [monthBase, setMonthBase] = useState(30);
  const [participants, setParticipants] = useState<Participant[]>([
    { id: 'p1', name: 'Horizonte Comércio', document: '12.345.678/0001-90', role: 'Cedente', email: '' },
    { id: 'p2', name: 'Comercial Aurora', document: '98.765.432/0001-10', role: 'Sacado', email: '' },
    { id: 'p3', name: 'Gestor demonstrativo', document: '', role: 'Gestor', email: '' },
    { id: 'p4', name: 'Administrador demonstrativo', document: '', role: 'Administrador', email: '' },
  ]);
  const [notice, setNotice] = useState('');
  const [hydrated, setHydrated] = useState(false);

  // ---------- Integration execution state ----------
  const [executions, setExecutions] = useState<IntegrationExecution[]>([]);

  // ---------- Documents & BPO state ----------
  const [documentsState, setDocumentsState] = useState<Document[]>(getAllDocuments());
  const [bpoAnalysesState, setBpoAnalysesState] = useState<BpoAnalysis[]>(getAllBpoAnalyses());

  // ---------- Chat & Attendance state ----------
  const [conversationsState, setConversationsState] = useState<Conversation[]>(getAllConversations());
  const [chatConfigState, setChatConfigState] = useState<ChatConfig | null>(null);

  useEffect(() => {
    setChatConfigState(getChatConfig());
  }, []);

  // ---------- Risk state ----------
  const [risks, setRisks] = useState<ReceivableRisk[]>([]);

  // ---------- Payments state ----------
  useEffect(() => {
    initDemoPayments();
  }, []);

  useEffect(() => setHydrated(true), []);

  const current = navigation.find(n => n.to === location.pathname)?.name ?? 'Configurações';

  // ---------- Auth actions ----------
  const login = useCallback((email: string, password: string) => {
    const result = authenticate(email, password);
    if (!result) return { success: false, error: 'E-mail ou senha inválidos.' };
    setUser(result.user);
    setSession({ token: result.token, user: result.user } as Session);
    sessionStorage.setItem('fluxia_token', result.token);
    return { success: true, user: result.user };
  }, []);

  const handleLogout = useCallback(() => {
    logout();
    setUser(null);
    setSession(null);
    sessionStorage.removeItem('fluxia_token');
  }, []);

  const registerUser = useCallback((data: {
    name: string; email: string; document: string; role: UserRole; company?: string | null; password: string;
  }) => {
    try {
      const u = createUser(data);
      setUsersState(getAllUsers());
      setNotice('Usuário cadastrado com sucesso.');
      return { success: true, user: u };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Erro ao cadastrar usuário.' };
    }
  }, []);

  const createUserWrapper = useCallback((data: {
    name: string; email: string; document: string; role: UserRole; company?: string | null; password: string;
  }): User | null => {
    try {
      const u = createUser(data);
      setUsersState(getAllUsers());
      return u;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao criar usuário.');
      return null;
    }
  }, []);

  const toggleUserActive = useCallback((id: string) => {
    const u = usersState.find(x => x.id === id);
    if (!u || u.role === 'administrador') return;
    const updated = updateUser(id, { isActive: !u.isActive });
    if (updated) {
      setUsersState(getAllUsers());
      setNotice(`Usuário ${updated.isActive ? 'ativado' : 'desativado'}.`);
    }
  }, [usersState]);

  // ---------- Existing actions ----------
  function addParticipant(p: Participant) {
    setParticipants(prev => [...prev, p]);
  }

  function addOperation(
    id: string,
    result: ReturnType<typeof simulate>,
    rate?: number | null,
    riskScore?: number | null,
    riskLevel?: string | null,
    sacadoCnpj?: string | null,
  ): string | null {
    if (!user) return 'Usuário não autenticado.';
    const item = receivables.find(r => r.id === id);
    if (!item) return 'Recebível não encontrado.';
    if (hasPendingOperation(operations as unknown as { receivableId?: string | undefined; status: string }[], id)) return 'Já existe uma solicitação em análise para este recebível.';
    setContractPending({ id, result, rate, riskScore, riskLevel, sacadoCnpj });
    setContractOpen(true);
    return null;
  }

  function confirmContract() {
    const pending = contractPending;
    if (!pending) return;
    const { id, result, rate, riskScore, riskLevel, sacadoCnpj } = pending;
    const item = receivables.find(r => r.id === id);
    if (!item) return;
    const op: Operation = {
      id: `ANT-${String(43 + operations.length).padStart(5, '0')}`,
      company: item.company,
      receivableId: id,
      value: item.value,
      cost: result.cost ?? null,
      net: result.net ?? null,
      status: 'Em análise',
      rate: rate ?? null,
      riskScore: riskScore ?? null,
      riskLevel: riskLevel ?? null,
      sacadoCnpj: sacadoCnpj ?? null,
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };
    setOperations(prev => [...prev, op]);
    setContractPending(null);
    setContractOpen(false);
    setNotice('Solicitação de antecipação registrada (contrato assinado).');
  }

  const openIntegration = (service?: Integration | null) => setEditor(service ?? 'new');
  const openOperation = () => setOperationOpen(true);

  // ---------- Integration execution ----------
  const executeIntegration = useCallback(async (config: IntegrationConfig, payload?: Record<string, unknown>) => {
    if (!user) {
      setNotice('Faça login para executar integrações.');
      return;
    }

    const execId = `exec-${Date.now()}`;
    const execution: IntegrationExecution = {
      id: execId,
      integrationId: config.id,
      integrationName: config.name,
      protocol: config.protocol,
      status: 'pendente',
      executedAt: new Date().toISOString(),
      requestPayload: payload ?? null,
      responseData: null,
      mappedData: null,
      error: null,
    };
    setExecutions(prev => [execution, ...prev.slice(0, 49)]);

    try {
      const result = await callIntegration(config, payload);
      const updated: IntegrationExecution = {
        ...execution,
        status: result.success ? 'sucesso' : 'erro',
        responseData: result.data ?? null,
        mappedData: result.mappedData ?? null,
        error: result.error ?? null,
      };
      setExecutions(prev => prev.map(e => e.id === execId ? updated : e));

      if (result.success) {
        setNotice(`Integração "${config.name}" executada com sucesso.`);
        await triggerWebhook('integracao.executada', {
          integrationId: config.id,
          integrationName: config.name,
          protocol: config.protocol,
          status: result.success ? 'sucesso' : 'erro',
          executedAt: new Date().toISOString(),
          mappedData: result.mappedData,
        });
      } else {
        setNotice(`Erro ao executar "${config.name}": ${result.error}`);
      }
    } catch (e) {
      const failed: IntegrationExecution = {
        ...execution,
        status: 'erro',
        error: e instanceof Error ? e.message : 'Erro inesperado.',
      };
      setExecutions(prev => prev.map(e => e.id === execId ? failed : e));
      setNotice('Erro ao executar integração.');
    }
  }, [user]);

  const triggerWebhook = async (event: string, payload: unknown) => {
    // Implementado inline via import direto para evitar dependência circular
    const { triggerWebhook: tw } = await import('@/lib/reconciliation');
    await tw(event, payload);
  };

  const clearExecutions = useCallback(() => setExecutions([]), []);

  // ---------- Risk analysis ----------
  const analyzeRisk = useCallback((receivableId: string, nominalValue: number, dueDate: string, sacadoCnpj: string) => {
    const sacado = DEMO_SACADOS.find(s => s.cnpj === sacadoCnpj) || {
      cnpj: sacadoCnpj,
      companyName: 'Não cadastrado',
      daysInBusiness: 0,
      protestCount: 0,
    } as SacadoProfile;
    const risk = analyzeReceivableRisk(receivableId, nominalValue, dueDate, sacado);
    setRisks(prev => {
      const exists = prev.find(r => r.receivableId === receivableId);
      if (exists) return prev.map(r => r.receivableId === receivableId ? risk : r);
      return [...prev, risk];
    });
    return risk;
  }, []);

  const getSacadoByCnpj = useCallback((cnpj: string) => DEMO_SACADOS.find(s => s.cnpj === cnpj), []);

  // ---------- Payments ----------
  const allPayments = getAllPayments();

  const createPaymentWrapper = useCallback((data: Omit<Payment, 'id' | 'conciliatedAt' | 'conciliatedBy'>): Payment | null => {
    try {
      const payment = createPayment(data);
      setNotice('Pagamento registrado.');
      return payment;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao registrar pagamento.');
      return null;
    }
  }, []);

  const reconcilePaymentsWrapper = useCallback((entries: { operationId: string; amount: number; transactionId: string; date: string }[]) => {
    try {
      const result = reconcileBatch(entries);
      setNotice(`${result.matched.length} pagamento(s) conciliado(s).`);
      return result;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro na conciliação.');
      return { matched: [], unmatched: [], discrepancies: [] };
    }
  }, []);

  // ---------- Payments (filtrados por papel) ----------
  const paymentsByRole = useMemo(() => {
    if (!user) return allPayments;
    if (user.role === 'administrador' || user.role === 'gestor') return allPayments;
    if (user.role === 'cedente') {
      const cedenteOps = operations.filter(o => o.createdBy === user.id);
      const receivableIds = new Set(cedenteOps.map(o => o.receivableId).filter(Boolean));
      return allPayments.filter(p => receivableIds.has(p.receivableId ?? ''));
    }
    if (user.role === 'sacado') {
      return allPayments.filter((p: Payment) => p.sacadoCnpj === user.document);
    }
    return allPayments;
  }, [user, operations, allPayments]);

  const getPendingPayments = useCallback((): Payment[] => paymentsByRole.filter(p => !p.conciliatedAt), []);
  const getOverduePayments = useCallback((): Payment[] => getOverduePaymentsFromReconciliation().filter(p => paymentsByRole.includes(p)), []);

  // ---------- Operations (filtrados por papel) ----------
  const operationsByRole = useMemo(() => {
    if (!user) return operations;
    if (user.role === 'administrador' || user.role === 'gestor') return operations;
    if (user.role === 'cedente') return operations.filter(o => o.createdBy === user.id);
    return [];
  }, [user, operations]);

  const registerWebhookWrapper = useCallback((data: { url: string; secret: string; events: string[] }) => {
    try {
      const wh = registerWebhook(data);
      setNotice('Webhook registrado.');
      return wh;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao registrar webhook.');
      return null;
    }
  }, []);

  // ---------- Liquidação simulada via Pix ----------
  const settleOperation = useCallback((operationId: string, transactionId?: string) => {
    const op = operations.find(o => o.id === operationId);
    if (!op || !op.receivableId) return null;
    const existing = allPayments.find(p => p.operationId === operationId);
    if (existing) return existing;
    const amount = (op.net != null ? op.net : op.value) as number;
    const txId: string = transactionId ?? `pix-${Date.now()}`;
    const payment = createPayment({
      receivableId: op.receivableId,
      operationId,
      sacadoCnpj: op.sacadoCnpj ?? '',
      amount,
      dueDate: new Date().toISOString().split('T')[0] as string,
      status: 'liquidado',
      paymentMethod: 'pix',
      transactionId: txId as string,
    });
    if (payment) {
      setNotice(`Liquidação via Pix realizada: ${money(payment.amount)}.`);
      triggerWebhook('pagamento.liquidado', {
        operationId,
        receivableId: op.receivableId,
        amount: payment.amount,
        method: 'pix',
        transactionId: payment.transactionId,
        liquidatedAt: new Date().toISOString(),
      });
    }
    return payment;
  }, [operations, allPayments, createPayment, setNotice, triggerWebhook]);

  // ---------- Documents ----------
  const uploadDocumentWrapper = useCallback((data: Omit<Document, 'id' | 'uploadedAt' | 'updatedAt'>): Document | null => {
    try {
      const doc = uploadDocument(data);
      setDocumentsState(getAllDocuments());
      setNotice('Documento enviado.');
      return doc;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao enviar documento.');
      return null;
    }
  }, []);

  const updateDocumentStatusWrapper = useCallback((id: string, status: DocumentStatus): Document | null => {
    try {
      const doc = updateDocumentStatus(id, status);
      setDocumentsState(getAllDocuments());
      setNotice(`Documento ${status}.`);
      return doc;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao atualizar documento.');
      return null;
    }
  }, []);

  const deleteDocumentWrapper = useCallback((id: string): boolean => {
    try {
      const ok = deleteDocument(id);
      if (ok) {
        setDocumentsState(getAllDocuments());
        setNotice('Documento removido.');
      }
      return ok;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao remover documento.');
      return false;
    }
  }, []);

  // ---------- BPO Analysis ----------
  const createBpoAnalysisWrapper = useCallback((data: Omit<BpoAnalysis, 'id' | 'criadoEm'>): BpoAnalysis | null => {
    try {
      const bpo = createBpoAnalysis(data);
      setBpoAnalysesState(getAllBpoAnalyses());
      setNotice('Análise BPO criada.');
      return bpo;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao criar análise BPO.');
      return null;
    }
  }, []);

  const updateBpoAnalysisStatusWrapper = useCallback((id: string, status: BpoAnalysisStatus, observacoes?: string | null, scoreDocumental?: number | null): BpoAnalysis | null => {
    try {
      const bpo = updateBpoAnalysisStatus(id, status, observacoes, scoreDocumental);
      setBpoAnalysesState(getAllBpoAnalyses());
      setNotice(`Análise BPO ${status}.`);
      return bpo;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao atualizar análise BPO.');
      return null;
    }
  }, []);

  const deleteBpoAnalysisWrapper = useCallback((id: string): boolean => {
    try {
      const ok = deleteBpoAnalysis(id);
      if (ok) {
        setBpoAnalysesState(getAllBpoAnalyses());
        setNotice('Análise BPO removida.');
      }
      return ok;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Erro ao remover análise BPO.');
      return false;
    }
  }, []);

  // ---------- Execution by flow ----------
  const executeFlowIntegration = useCallback(async (flow: IntegrationFlowType, config: IntegrationConfig, payload?: Record<string, unknown>) => {
    if (!user) {
      setNotice('Faça login para executar integrações.');
      return;
    }
    const execId = `exec-${Date.now()}`;
    const execution: IntegrationExecution = {
      id: execId,
      integrationId: config.id,
      integrationName: config.name,
      protocol: config.protocol,
      status: 'pendente',
      executedAt: new Date().toISOString(),
      requestPayload: payload ?? null,
      responseData: null,
      mappedData: null,
      error: null,
    };
    setExecutions(prev => [execution, ...prev.slice(0, 49)]);

    try {
      const result = await callIntegration(config, payload);
      const updated: IntegrationExecution = {
        ...execution,
        status: result.success ? 'sucesso' : 'erro',
        responseData: result.data ?? null,
        mappedData: result.mappedData ?? null,
        error: result.error ?? null,
      };
      setExecutions(prev => prev.map(e => e.id === execId ? updated : e));

      if (result.success) {
        setNotice(`Fluxo "${flow}" executado com sucesso via ${config.name}.`);
        await triggerWebhook('integracao.executada', {
          integrationId: config.id,
          integrationName: config.name,
          flow,
          protocol: config.protocol,
          status: result.success ? 'sucesso' : 'erro',
          executedAt: new Date().toISOString(),
          mappedData: result.mappedData,
        });
      } else {
        setNotice(`Erro ao executar fluxo "${flow}" via "${config.name}": ${result.error}`);
      }
    } catch (e) {
      const failed: IntegrationExecution = {
        ...execution,
        status: 'erro',
        error: e instanceof Error ? e.message : 'Erro inesperado.',
      };
      setExecutions(prev => prev.map(e => e.id === execId ? failed : e));
      setNotice('Erro ao executar fluxo de integração.');
    }
  }, [user]);

  const webhooksList = getWebhooks();

  // ---------- Require auth ----------
  const requireAuth = useCallback((allowedRoles?: UserRole[]): boolean => {
    if (!user) return false;
    if (allowedRoles && allowedRoles.length > 0 && !hasRole(user, allowedRoles)) return false;
    return true;
  }, [user]);

  // ---------- Context value ----------
  const ctxValue: Context = {
    // Auth
    user,
    session,
    login,
    logout: handleLogout,
    isAuthenticated: !!user,
    isAdmin: () => isAdmin(user),
    isGestorOrAdmin: () => isGestorOrAdmin(user),
    canManageUsers: () => canManageUsers(user),
    canViewAllOperations: () => canViewAllOperations(user),
    registerUser,
    createUserWrapper,
    toggleUserActive,
    users: usersState,

    // Existing
    calculationMode,
    setCalculationMode,
    monthBase,
    setMonthBase,
    participants,
    addParticipant,
    addOperation,
    contractOpen,
    setContractOpen,
    confirmContract,
    services,
    operations: operationsByRole,
    openIntegration,
    openOperation,
    notify: setNotice,

    // Integration
    executeIntegration,
    integrationExecutions: executions,
    clearExecutions,

    // Risk
    analyzeRisk,
    risks,
    getSacadoByCnpj,

    // Payments (filtrados por papel)
    payments: paymentsByRole,
    createPayment: createPaymentWrapper,
    reconcilePayments: reconcilePaymentsWrapper,
    getPendingPayments,
    getOverduePayments,
    registerWebhook: registerWebhookWrapper,
    webhooks: webhooksList,
    settleOperation,

    // Documentos e Análise BPO
    documents: documentsState,
    uploadDocument: uploadDocumentWrapper,
    updateDocumentStatus: updateDocumentStatusWrapper,
    deleteDocument: deleteDocumentWrapper,
    getDocumentsByReceivable: (receivableId: string) => getDocumentsByReceivable(receivableId),

    bpoAnalyses: bpoAnalysesState,
    createBpoAnalysis: createBpoAnalysisWrapper,
    updateBpoAnalysisStatus: updateBpoAnalysisStatusWrapper,
    deleteBpoAnalysis: deleteBpoAnalysisWrapper,
    getBpoAnalysisByDocument: (documentId: string) => getBpoAnalysisByDocument(documentId),

    // Execuções por fluxo
    flowExecutions: executions,
    executeFlowIntegration,

    // Chat e Atendimento
    conversations: conversationsState,
    sendChatMessage: (data: { conversationId: string; role: MessageRole; content: string; metadata?: Record<string, unknown> | null }) => {
      const msg = sendChatMessageLib(data);
      setConversationsState(getAllConversations());
      return msg;
    },
    getChatMessages: (conversationId: string) => getMessagesByConversation(conversationId),
    assignChatOperator: (conversationId: string, operatorId: string, operatorName: string) => {
      const result = assignOperator(conversationId, operatorId, operatorName);
      setConversationsState(getAllConversations());
      return result;
    },
    closeChatConversation: (conversationId: string) => {
      const result = closeConversation(conversationId);
      setConversationsState(getAllConversations());
      return result;
    },
    reopenChatConversation: (conversationId: string) => {
      const result = reopenConversation(conversationId);
      setConversationsState(getAllConversations());
      return result;
    },

    // Configuração WhatsApp e Chatbot
    chatConfig: chatConfigState,
    updateChatConfig: (updates: Partial<ChatConfig>) => {
      const result = updateChatConfigLib(updates);
      setChatConfigState(result);
      return result;
    },
    resetChatConfig: () => {
      const result = resetChatConfigLib();
      setChatConfigState(result);
      return result;
    },

    requireAuth,
  };

  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-8 w-8 rounded-full items-center justify-center border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm text-foreground">Carregando sessão...</p>
      </div>
    </div>;
  }

  if (!hydrated) return null;

  let showRegister = false;

  return (
    <WorkspaceContext.Provider value={ctxValue}>
      <div className="app-shell">
        {user ? (
          <>
            <header className="topbar">
              <div className="breadcrumb">
                <button className="btn" onClick={() => setNotice('Workspace demonstrativo.')}
                  title="Toggle menu"><Menu size={18} /></button>
                <Link to="/" className="brand-link"><span className="brand-mark-sm"><Zap size={16} fill="currentColor" /></span>fluxia<span className="brand-dot-sm">.</span></Link>
                <span className="page-title">{current}</span>
              </div>
              <div className="topbar-actions">
                <span className="environment"><i /> Ambiente de demonstração</span>
                <button aria-label="Notificações" onClick={() => setNotice('Sem notificações pendentes.')}>
                  <Bell size={19} /><i className="notification-dot" />
                </button>
                <span className="topbar-divider" />
                <button className="btn" onClick={handleLogout}>
                  <LogOut size={16} /> Sair
                </button>
                <span className="avatar small">{user.name.charAt(0)}</span>
              </div>
            </header>

            <aside className="sidebar">
              <div className="sidebar-header">
                <Link to="/" className="brand"><span className="brand-mark"><Zap size={22} fill="currentColor" /></span>fluxia<span className="brand-dot">.</span></Link>
              </div>
              <nav>
                {navigation.map(n => {
                  const roles = n.roles ? [...n.roles] : [];
                  if (!roles.length || !roles.includes(user.role)) return null;
                  return (
                    <Link key={n.to} to={n.to} aria-label={n.name}
                      className={`nav-item ${location.pathname === n.to ? 'active' : ''}`}
                    >
                      <n.icon size={18} /> {n.name}
                      {n.to === '/integracoes' && <span className="nav-count">{services.length}</span>}
                    </Link>
                  );
                })}
              </nav>

              {isAdmin(user) && (
                <>
                  <span className="nav-label management">ADMINISTRAÇÃO</span>
                </>
              )}
            </aside>

            <div className="main-shell">
              <main>{children}</main>
            </div>
          </>
        ) : (
          <main className="auth-shell">
            <div className="login-page">
              <div className="login-card">
                <LoginForm onLogin={login} onRegister={() => { showRegister = true; }} />
              </div>
            </div>
          </main>
        )}

        <footer className="app-footer">
          <span>© 2026 Fluxia. Simplifique o seu fluxo de caixa.</span>
          <span><i /> {user ? `Usuário: ${user.name}` : 'Dados ilustrativos · Alterações temporárias'}</span>
        </footer>
      </div>

      {hydrated && <span data-testid="app-ready" className="sr-only">Aplicação pronta</span>}
      {notice && (
        <div role="status" className="notification">
          <CheckCircle2 size={20} /><span>{notice}</span>
          <button aria-label="Fechar aviso" onClick={() => setNotice('')}>
            <X size={17} />
          </button>
        </div>
      )}

      <IntegrationEditor
        service={editor}
        onClose={() => setEditor(null)}
        onSave={s => {
          setServices(prev =>
            prev.some(x => x.id === s.id)
              ? prev.map(x => x.id === s.id ? s : x)
              : [...prev, s]
          );
          setEditor(null);
          setNotice('Integração salva na sessão. Configure autenticação se necessário.');
        }}
      />

      <SimulationDialog
        open={operationOpen}
        onOpenChange={setOperationOpen}
        mode={calculationMode}
        monthBase={monthBase}
        onRegister={(id, result, rate, riskScore, riskLevel, sacadoCnpj) =>
          addOperation(id, result, rate, riskScore, riskLevel, sacadoCnpj)
        }
      />

      <AntecipacaoContrato
        open={contractOpen}
        onOpenChange={setContractOpen}
        onSign={confirmContract}
        receivable={contractPending ? receivables.find(r => r.id === contractPending.id) : undefined}
        value={contractPending?.result.net ?? 0}
        rate={contractPending?.rate ?? 0}
        net={contractPending?.result.net ?? 0}
      />

      {showRegister && (
        <RegisterDialog onClose={() => { showRegister = false; }} onRegister={registerUser} />
      )}
    </WorkspaceContext.Provider>
  );
}

// ---------- Subcomponentes ----------

function LoginForm({ onLogin, onRegister }: { onLogin: (e: string, p: string) => any; onRegister: () => void }) {
  const [email, setEmail] = useState('admin@fluxia.demo');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const result = onLogin(email, password);
    if (!result.success) setError(result.error || 'Falha no login.');
  }

  return (
    <section className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark"><Zap size={24} fill="currentColor" /></span>
          <span className="brand-name">fluxia<span className="brand-dot">.</span></span>
        </div>
        <h2 className="login-title">Bem-vindo de volta</h2>
        <p className="login-subtitle">Faça login para acessar seus recebíveis e antecipações.</p>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="field">
            <label className="field-label">E-mail</label>
            <input type="email" className="field-input" value={email} onChange={e => setEmail(e.target.value)} required placeholder="admin@fluxia.demo" />
          </div>

          <div className="field">
            <label className="field-label">Senha</label>
            <input type="password" className="field-input" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" />
          </div>

          {error && <p className="field-error">{error}</p>}

          <button className="btn primary w-full mt-4" type="submit">Entrar na plataforma</button>
        </form>

        <p className="demo-hint">
          Usuários demo: <span className="demo-user">admin@fluxia.demo / admin123</span>
        </p>
        <button type="button" onClick={onRegister} className="register-link">Criar nova conta</button>
      </div>
    </section>
  );
}

function RegisterDialog({ onClose, onRegister }: { onClose: () => void; onRegister: (data: any) => any }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [document, setDocument] = useState('');
  const [role, setRole] = useState<UserRole>('cedente');
  const [company, setCompany] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const roles = [
    { value: 'cedente', label: 'Cedente' },
    { value: 'sacado', label: 'Sacado' },
    { value: 'gestor', label: 'Gestor' },
    { value: 'administrador', label: 'Administrador' },
  ];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const result = onRegister({ name, email, document, role, company: company || undefined, password });
    if (!result.success) setError(result.error || 'Falha no cadastro.');
    else onClose();
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>Criar conta</DialogTitle>
        <DialogDescription>Preencha seus dados para acessar a plataforma.</DialogDescription>
        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block text-sm font-medium">Nome completo / Razão social</label>
          <input className="w-full border rounded px-3 py-2" value={name} onChange={e => setName(e.target.value)} required />

          <label className="block text-sm font-medium">E-mail</label>
          <input type="email" className="w-full border rounded px-3 py-2" value={email} onChange={e => setEmail(e.target.value)} required />

          <label className="block text-sm font-medium">CPF / CNPJ</label>
          <input className="w-full border rounded px-3 py-2" value={document} onChange={e => setDocument(e.target.value)} />

          <label className="block text-sm font-medium">Empresa (opcional)</label>
          <input className="w-full border rounded px-3 py-2" value={company} onChange={e => setCompany(e.target.value)} />

          <label className="block text-sm font-medium">Tipo de acesso</label>
          <Select value={role} onValueChange={(v: UserRole) => setRole(v)}>
            <SelectTrigger aria-label="Tipo de acesso"><SelectValue /></SelectTrigger>
            <SelectContent>
              {roles.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
            </SelectContent>
          </Select>

          <label className="block text-sm font-medium">Senha</label>
          <input type="password" className="w-full border rounded px-3 py-2" value={password} onChange={e => setPassword(e.target.value)} required />

          {error && <p className="text-xs text-destructive">{error}</p>}

          <button className="w-full btn primary" type="submit">Criar conta</button>
          <button type="button" onClick={onClose} className="w-full text-xs text-muted-foreground underline">
            Já tenho conta
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export type { User, UserRole };

export function PageHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) { return <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><div className="heading-actions">{action}</div></div>; }
export function NewOperationButton() { const { openOperation } = useWorkspace(); return <button className="btn primary" onClick={openOperation}><Plus size={17} /> Nova antecipação</button>; }
export function SearchField({ value, onChange, placeholder = 'Buscar por empresa ou documento...' }: { value: string; onChange: (value: string) => void; placeholder?: string }) { return <div className="search-field"><Search size={16}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)}/></div>; }
export function Status({ value }: { value: string }) { return <span className={`status ${['Disponível','Concluída','Configurado'].includes(value) ? 'success' : value === 'Antecipado' ? 'neutral' : 'warning'}`}><i/>{value}</span>; }