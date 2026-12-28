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

export type IntegrationExecution = {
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