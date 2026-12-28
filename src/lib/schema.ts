export type UserRole = 'administrador' | 'gestor' | 'cedente' | 'sacado';

// ---------- Multi-tenancy ----------
// Uma Company representa um cliente/cedente isolado no sistema (tenant).
export type Company = {
  id: string;
  name: string;
  cnpj: string;
  email: string | null;
  plan: 'free' | 'starter' | 'professional' | 'enterprise';
  is_active: boolean;
  max_receivables_per_month: number | null;
  created_at: string;
  updated_at: string | null;
};

export type User = {
  id: string;
  company_id: string; // tenant_id — qual empresa este usuário pertence
  email: string;
  password_hash: string;
  name: string;
  role: UserRole;
  document: string | null;
  is_active: boolean;
  created_at: string;
};

export type Participant = {
  id: string;
  company_id: string; // tenant_id
  name: string;
  document: string;
  role: 'Cedente' | 'Sacado' | 'Gestor' | 'Administrador';
  email: string | null;
  created_at: string;
};

export type Receivable = {
  id: string;
  company_id: string; // tenant_id — empresa cedente dona do recebível
  cedente_cnpj: string;
  sacado_cnpj: string;
  company: string;
  value: number;
  due_date: string;
  status: 'Disponível' | 'Em análise' | 'Antecipado';
  source: string;
  document: string | null;
  created_at: string;
};

export type Operation = {
  id: string;
  company_id: string; // tenant_id
  receivable_id: string;
  company: string;
  value: number;
  cost: number | null;
  net: number | null;
  rate: number | null;
  risk_score: number | null;
  risk_level: string | null;
  sacado_cnpj: string | null;
  status: string;
  created_by: string;
  created_at: string;
};

export type Document = {
  id: string;
  company_id: string; // tenant_id
  receivable_id: string;
  operation_id: string | null;
  sacado_cnpj: string;
  tipo: 'cnpj' | 'contrato_social' | 'comprovante_endereco' | 'identificador_sacado' | 'outro';
  file_name: string;
  file_url: string;
  status: 'pendente' | 'analisando' | 'aprovado' | 'rejeitado' | 'solicitado';
  uploaded_at: string;
  updated_at: string;
};

export type Payment = {
  id: string;
  company_id: string; // tenant_id
  receivable_id: string;
  operation_id: string;
  sacado_cnpj: string;
  amount: number;
  due_date: string;
  payment_date: string | null;
  status: 'pendente' | 'liquidado' | 'em_atraso' | 'cancelado' | 'baixado';
  payment_method: 'pix' | 'ted' | 'doc' | 'boleto';
  transaction_id: string | null;
  conciliated_at: string | null;
  conciliated_by: string | null;
  notes: string | null;
};

export type Contract = {
  id: string;
  company_id: string; // tenant_id
  operation_id: string;
  cedente_cnpj: string;
  signed_data_url: string | null;
  signed_at: string | null;
  hash: string | null;
  status: 'pendente' | 'assinado' | 'rejeitado';
  created_at: string;
};

export type Conversation = {
  id: string;
  company_id: string; // tenant_id
  user_id: string;
  user_name: string;
  user_document: string;
  user_role: UserRole;
  status: 'open' | 'waiting' | 'assigned' | 'closed';
  channel: 'whatsapp' | 'chat' | 'atendimento';
  agent_id: string | null;
  agent_name: string | null;
  last_message_at: string;
  created_at: string;
  unread_count: number;
};

export type Message = {
  id: string;
  company_id: string; // tenant_id
  conversation_id: string;
  role: 'user' | 'agent' | 'system';
  content: string;
  created_at: string;
  metadata: string | null;
};

export type Integration = {
  id: string;
  company_id: string; // tenant_id
  name: string;
  protocol: 'REST' | 'SOAP';
  description: string;
  status: string;
  endpoint: string;
  operation: string;
  flow: 'recebiveis' | 'liquidacao' | 'documentos' | 'bpo';
  mappings: string | null;
  sample: string | null;
  template: string | null;
  headers: string | null;
  auth_type: 'none' | 'bearer' | 'basic';
  auth_value: string | null;
};

export type Webhook = {
  id: string;
  company_id: string; // tenant_id
  url: string;
  secret: string;
  events: string;
  is_active: boolean;
  created_at: string;
};

export type ChatConfig = {
  id: string;
  company_id: string; // tenant_id
  whatsapp_number: string;
  whatsapp_enabled: boolean;
  company_name: string;
  responses: string;
  auto_assign_operator: boolean;
};

export type SacadoProfile = {
  cnpj: string;
  company_name: string;
  monthly_billing: number | null;
  days_in_business: number | null;
  protest_count: number | null;
  payment_history: string | null;
  open_finance_consent: boolean;
  risk_score: number | null;
};
