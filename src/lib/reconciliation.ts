export type PaymentStatus = 'pendente' | 'liquidado' | 'em_atraso' | 'cancelado' | 'baixado';

export type Payment = {
  id: string;
  receivableId: string;
  operationId: string;
  sacadoCnpj: string;
  amount: number;
  dueDate: string;
  paymentDate?: string | null;
  status: PaymentStatus;
  paymentMethod: 'pix' | 'ted' | 'doc' | 'boleto';
  transactionId?: string | null;
  conciliatedAt?: string | null;
  conciliatedBy?: string | null;
  notes?: string | null;
};

export type WebhookEndpoint = {
  id: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
};

export type WebhookEvent = {
  id: string;
  endpointId: string;
  event: string;
  payload: unknown;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  lastAttempt?: string | null;
  error?: string | null;
  createdAt: string;
};

export type DocumentStatus = 'pendente' | 'analisando' | 'aprovado' | 'rejeitado' | 'solicitado';

export type Document = {
  id: string;
  receivableId: string;
  operationId?: string | null;
  sacadoCnpj: string;
  tipo: 'rg' | 'cpf' | 'cnpj' | 'contrato_social' | 'comprovante_endereco' | 'identificador_sacado' | 'outro';
  fileName: string;
  fileUrl: string;
  status: DocumentStatus;
  analiseBpoId?: string | null;
  uploadedAt: string;
  updatedAt: string;
};

export type BpoAnalysisStatus = 'pendente' | 'em_analise' | 'aprovado' | 'rejeitado' | 'necessita_documentacao';

export type BpoAnalysis = {
  id: string;
  documentId: string;
  receivableId: string;
  sacadoCnpj: string;
  status: BpoAnalysisStatus;
  observacoes?: string | null;
  scoreDocumental?: number | null;
  analista?: string | null;
  analisadoEm?: string | null;
  criadoEm: string;
};

export type IntegrationFlowType = 'recebiveis' | 'liquidacao' | 'documentos' | 'bpo';

type ReconciliationResult = {
  matched: Payment[];
  unmatched: { source: string; reference: string; amount: number; date: string }[];
  discrepancies: { operationId: string; expected: number; received: number; difference: number }[];
};

let payments: Payment[] = [];
let webhooks: WebhookEndpoint[] = [];
let webhookEvents: WebhookEvent[] = [];
let reconciliationListeners: Array<(result: ReconciliationResult) => void> = [];

const DEMO_PAYMENTS: Payment[] = [
  {
    id: 'pag-001',
    receivableId: 'REC-00128',
    operationId: 'ANT-00042',
    sacadoCnpj: '12.345.678/0001-90',
    amount: 47530,
    dueDate: '2026-12-28',
    paymentDate: '2026-12-28',
    status: 'liquidado',
    paymentMethod: 'pix',
    transactionId: 'E2E-1234567890',
    conciliatedAt: '2026-12-28T10:30:00Z',
    conciliatedBy: 'sistema',
  },
  {
    id: 'pag-002',
    receivableId: 'REC-00127',
    operationId: 'ANT-00043',
    sacadoCnpj: '98.765.432/0001-10',
    amount: 32144,
    dueDate: '2026-12-30',
    status: 'pendente',
    paymentMethod: 'pix',
  },
];

export function initDemoPayments(): void {
  payments = [...DEMO_PAYMENTS];
}

export function getAllPayments(): Payment[] {
  return [...payments];
}

export function getPaymentByReceivable(receivableId: string): Payment | undefined {
  return payments.find(p => p.receivableId === receivableId);
}

export function getPaymentsByStatus(status: PaymentStatus): Payment[] {
  return payments.filter(p => p.status === status);
}

export function createPayment(data: Omit<Payment, 'id' | 'conciliatedAt' | 'conciliatedBy'>): Payment {
  const id = `pag-${Date.now()}`;
  const payment: Payment = {
    ...data,
    id,
    status: data.status ?? 'pendente',
    paymentDate: data.paymentDate ?? null,
    transactionId: data.transactionId ?? null,
    notes: data.notes ?? null,
  } as Payment;
  payments.push(payment);
  return payment;
}

export function updatePaymentStatus(
  id: string,
  status: PaymentStatus,
  paymentDate?: string | null,
  transactionId?: string | null,
): Payment | null {
  const idx = payments.findIndex(p => p.id === id);
  if (idx === -1) return null;
  const current = payments[idx];
  if (!current) return null;
  payments[idx] = {
    ...current,
    status,
    paymentDate: paymentDate ?? current.paymentDate ?? null,
    transactionId: transactionId ?? current.transactionId ?? null,
  } as Payment;
  if (status === 'liquidado' && !payments[idx].conciliatedAt) {
    payments[idx].conciliatedAt = new Date().toISOString();
    payments[idx].conciliatedBy = 'sistema';
  }
  notifyReconciliation();
  return payments[idx];
}

export function reconcilePayment(
  operationId: string,
  receivedAmount: number,
  transactionId: string,
  paymentDate: string,
): { matched: boolean; payment: Payment | null; discrepancy?: number } {
  const payment = payments.find(p => p.operationId === operationId && p.status === 'pendente');
  if (!payment) {
    return { matched: false, payment: null };
  }

  const expected = payment.amount;
  const difference = receivedAmount - expected;

  updatePaymentStatus(payment.id, 'liquidado', paymentDate, transactionId);

  return {
    matched: Math.abs(difference) < 0.01,
    payment,
    discrepancy: Math.abs(difference) > 0.01 ? difference : undefined,
  };
}

export function reconcileBatch(entries: {
  operationId: string;
  amount: number;
  transactionId: string;
  date: string;
}[]): ReconciliationResult {
  const matched: Payment[] = [];
  const unmatched: ReconciliationResult['unmatched'] = [];
  const discrepancies: ReconciliationResult['discrepancies'] = [];

  for (const entry of entries) {
    const result = reconcilePayment(
      entry.operationId,
      entry.amount,
      entry.transactionId,
      entry.date,
    );
    if (result.payment) {
      matched.push(result.payment);
      if (result.discrepancy !== undefined) {
        const p = payments.find(x => x.id === result.payment?.id);
        discrepancies.push({
          operationId: entry.operationId,
          expected: p?.amount ?? 0,
          received: entry.amount,
          difference: result.discrepancy,
        });
      }
    } else {
      unmatched.push({
        source: 'pix',
        reference: entry.transactionId,
        amount: entry.amount,
        date: entry.date,
      });
    }
  }

  const result: ReconciliationResult = { matched, unmatched, discrepancies };
  notifyReconciliation(result);
  return result;
}

export function getPendingReconciliations(): Payment[] {
  return payments.filter(p => p.status === 'pendente' || p.status === 'em_atraso');
}

export function getOverduePayments(): Payment[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return payments.filter(
    p => p.status !== 'liquidado' && new Date(p.dueDate) < today,
  );
}

export function registerWebhook(data: {
  url: string;
  secret: string;
  events: string[];
}): WebhookEndpoint {
  const id = `wh-${Date.now()}`;
  const webhook: WebhookEndpoint = {
    id,
    url: data.url,
    secret: data.secret,
    events: data.events,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  webhooks.push(webhook);
  return webhook;
}

export function getWebhooks(): WebhookEndpoint[] {
  return [...webhooks];
}

export async function triggerWebhook(event: string, payload: unknown): Promise<void> {
  const endpoints = webhooks.filter(w => w.isActive && w.events.includes(event));
  for (const endpoint of endpoints) {
    const eventId = `wh-event-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const webhookEvent: WebhookEvent = {
      id: eventId,
      endpointId: endpoint.id,
      event,
      payload,
      status: 'pending',
      attempts: 0,
      createdAt: new Date().toISOString(),
    };
    webhookEvents.push(webhookEvent);

    try {
      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': endpoint.secret,
          'X-Webhook-Event': event,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });

      webhookEvent.status = response.ok ? 'sent' : 'failed';
      webhookEvent.attempts += 1;
      webhookEvent.lastAttempt = new Date().toISOString();
      if (!response.ok) {
        webhookEvent.error = `HTTP ${response.status}`;
      }
    } catch (error) {
      webhookEvent.status = 'failed';
      webhookEvent.attempts += 1;
      webhookEvent.lastAttempt = new Date().toISOString();
      webhookEvent.error = error instanceof Error ? error.message : 'Erro desconhecido';
    }
  }
}

export function getWebhookEvents(endpointId?: string): WebhookEvent[] {
  if (endpointId) {
    return webhookEvents.filter(e => e.endpointId === endpointId);
  }
  return [...webhookEvents];
}

export function onReconciliationChange(listener: (result: ReconciliationResult) => void): () => void {
  reconciliationListeners.push(listener);
  return () => {
    reconciliationListeners = reconciliationListeners.filter(l => l !== listener);
  };
}

function notifyReconciliation(result?: ReconciliationResult): void {
  const data = result ?? {
    matched: [],
    unmatched: [],
    discrepancies: [],
  };
  for (const listener of reconciliationListeners) {
    try { listener(data); } catch { /* ignorar */ }
  }
}

export function clearDemoData(): void {
  payments = [...DEMO_PAYMENTS];
  webhooks = [];
  webhookEvents = [];
}

// ---------- Documentos e Análise BPO ----------

let documents: Document[] = [];
let bpoAnalyses: BpoAnalysis[] = [];

export function getAllDocuments(): Document[] {
  return [...documents];
}

export function getDocumentsByReceivable(receivableId: string): Document[] {
  return documents.filter(d => d.receivableId === receivableId);
}

export function uploadDocument(data: Omit<Document, 'id' | 'uploadedAt' | 'updatedAt'>): Document {
  const now = new Date().toISOString();
  const id = `doc-${Date.now()}`;
  const document: Document = {
    ...data,
    id,
    uploadedAt: now,
    updatedAt: now,
  };
  documents.push(document);
  return document;
}

export function updateDocumentStatus(id: string, status: DocumentStatus): Document | null {
  const idx = documents.findIndex(d => d.id === id);
  if (idx === -1) return null;
  const current = documents[idx];
  if (!current) return null;
  documents[idx] = { ...current, status, updatedAt: new Date().toISOString() };
  return documents[idx];
}

export function deleteDocument(id: string): boolean {
  const idx = documents.findIndex(d => d.id === id);
  if (idx === -1) return false;
  documents.splice(idx, 1);
  return true;
}

export function getAllBpoAnalyses(): BpoAnalysis[] {
  return [...bpoAnalyses];
}

export function getBpoAnalysisByDocument(documentId: string): BpoAnalysis | undefined {
  return bpoAnalyses.find(b => b.documentId === documentId);
}

export function createBpoAnalysis(data: Omit<BpoAnalysis, 'id' | 'criadoEm'>): BpoAnalysis {
  const id = `bpo-${Date.now()}`;
  const analysis: BpoAnalysis = {
    id,
    criadoEm: new Date().toISOString(),
    documentId: data.documentId,
    receivableId: data.receivableId,
    sacadoCnpj: data.sacadoCnpj,
    status: data.status,
    observacoes: data.observacoes ?? null,
    scoreDocumental: data.scoreDocumental ?? null,
    analista: data.analista ?? null,
    analisadoEm: data.analisadoEm ?? null,
  };
  bpoAnalyses.push(analysis);
  return analysis;
}

export function updateBpoAnalysisStatus(id: string, status: BpoAnalysisStatus, observacoes?: string | null, scoreDocumental?: number | null): BpoAnalysis | null {
  const idx = bpoAnalyses.findIndex(b => b.id === id);
  if (idx === -1) return null;
  const current = bpoAnalyses[idx];
  if (!current) return null;
  bpoAnalyses[idx] = {
    ...current,
    status,
    observacoes: observacoes ?? current.observacoes,
    scoreDocumental: scoreDocumental ?? current.scoreDocumental,
    analisadoEm: new Date().toISOString(),
  };
  return bpoAnalyses[idx];
}

export function deleteBpoAnalysis(id: string): boolean {
  const idx = bpoAnalyses.findIndex(b => b.id === id);
  if (idx === -1) return false;
  bpoAnalyses.splice(idx, 1);
  return true;
}