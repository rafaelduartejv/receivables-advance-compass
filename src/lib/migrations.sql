-- Migration 001: Schema inicial com suporte a Multi-tenancy
-- Todas as tabelas possuem company_id (tenant_id) para isolamento de dados por cliente

-- 1. Empresas (tenants / clientes do SaaS)
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  cnpj VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(255),
  plan VARCHAR(50) NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'professional', 'enterprise')),
  is_active BOOLEAN DEFAULT TRUE,
  max_receivables_per_month INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE
);

-- 2. Usuários (pertencem a uma empresa)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('administrador', 'gestor', 'cedente', 'sacado')),
  document VARCHAR(20),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (company_id, email)
);

-- 3. Participantes (cedentes, sacados, gestores, administradores por empresa)
CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  document VARCHAR(20) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('Cedente', 'Sacado', 'Gestor', 'Administrador')),
  email VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Recebíveis (títulos) — vinculados à empresa cedente
CREATE TABLE IF NOT EXISTS receivables (
  id VARCHAR(50) PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  cedente_cnpj VARCHAR(20) NOT NULL,
  sacado_cnpj VARCHAR(20) NOT NULL,
  company VARCHAR(255) NOT NULL,
  value DECIMAL(14,2) NOT NULL,
  due_date DATE NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Disponível' CHECK (status IN ('Disponível', 'Em análise', 'Antecipado')),
  source VARCHAR(100),
  document VARCHAR(20),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Operações de antecipação — vinculadas à empresa
CREATE TABLE IF NOT EXISTS operations (
  id VARCHAR(50) PRIMARY KEY DEFAULT ('ANT-' || LPAD(floor(random() * 99999)::text, 5, '0')),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  receivable_id VARCHAR(50) NOT NULL REFERENCES receivables(id) ON DELETE CASCADE,
  company VARCHAR(255) NOT NULL,
  value DECIMAL(14,2) NOT NULL,
  cost DECIMAL(14,2),
  net DECIMAL(14,2),
  rate DECIMAL(5,2),
  risk_score INTEGER,
  risk_level VARCHAR(20),
  sacado_cnpj VARCHAR(20),
  status VARCHAR(50) NOT NULL DEFAULT 'Em análise',
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Documentos enviados (NF-e, contrato social, etc.) — vinculados à empresa
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  receivable_id VARCHAR(50) NOT NULL REFERENCES receivables(id) ON DELETE CASCADE,
  operation_id UUID REFERENCES operations(id) ON DELETE SET NULL,
  sacado_cnpj VARCHAR(20) NOT NULL,
  tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('cnpj', 'contrato_social', 'comprovante_endereco', 'identificador_sacado', 'outro')),
  file_name VARCHAR(255) NOT NULL,
  file_url TEXT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'analisando', 'aprovado', 'rejeitado', 'solicitado')),
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Pagamentos (liquidação via Pix, TED, etc.) — vinculados à empresa
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  receivable_id VARCHAR(50) NOT NULL REFERENCES receivables(id) ON DELETE CASCADE,
  operation_id UUID NOT NULL REFERENCES operations(id) ON DELETE CASCADE,
  sacado_cnpj VARCHAR(20) NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  due_date DATE NOT NULL,
  payment_date TIMESTAMP WITH TIME ZONE,
  status VARCHAR(50) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'liquidado', 'em_atraso', 'cancelado', 'baixado')),
  payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('pix', 'ted', 'doc', 'boleto')),
  transaction_id VARCHAR(255),
  conciliated_at TIMESTAMP WITH TIME ZONE,
  conciliated_by UUID REFERENCES users(id),
  notes TEXT
);

-- 8. Contratos de antecipação assinados digitalmente — vinculados à empresa
CREATE TABLE IF NOT EXISTS contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  operation_id UUID NOT NULL REFERENCES operations(id) ON DELETE CASCADE,
  cedente_cnpj VARCHAR(20) NOT NULL,
  signed_data_url TEXT,
  signed_at TIMESTAMP WITH TIME ZONE,
  hash VARCHAR(64),
  status VARCHAR(50) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'assinado', 'rejeitado')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 9. Conversas do chat / atendimento — vinculadas à empresa
CREATE TABLE IF NOT EXISTS conversations (
  id VARCHAR(100) PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  user_name VARCHAR(255) NOT NULL,
  user_document VARCHAR(20) NOT NULL,
  user_role VARCHAR(50) NOT NULL CHECK (user_role IN ('administrador', 'gestor', 'cedente', 'sacado')),
  status VARCHAR(50) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'waiting', 'assigned', 'closed')),
  channel VARCHAR(50) NOT NULL DEFAULT 'chat' CHECK (channel IN ('whatsapp', 'chat', 'atendimento')),
  agent_id UUID REFERENCES users(id),
  agent_name VARCHAR(255),
  last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  unread_count INTEGER DEFAULT 0
);

-- 10. Mensagens do chat — vinculadas à empresa
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  conversation_id VARCHAR(100) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'agent', 'system')),
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  metadata JSONB
);

-- 11. Integrações (SOAP/REST) — vinculadas à empresa
CREATE TABLE IF NOT EXISTS integrations (
  id VARCHAR(50) PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  protocol VARCHAR(20) NOT NULL CHECK (protocol IN ('REST', 'SOAP')),
  description TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'Configurado',
  endpoint TEXT NOT NULL,
  operation VARCHAR(100),
  flow VARCHAR(50) CHECK (flow IN ('recebiveis', 'liquidacao', 'documentos', 'bpo')),
  mappings JSONB,
  sample TEXT,
  template TEXT,
  headers JSONB,
  auth_type VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (auth_type IN ('none', 'bearer', 'basic')),
  auth_value TEXT
);

-- 12. Webhooks — vinculados à empresa
CREATE TABLE IF NOT EXISTS webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  secret VARCHAR(255) NOT NULL,
  events TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 13. Configuração do chatbot / WhatsApp — vinculada à empresa
CREATE TABLE IF NOT EXISTS chat_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  whatsapp_number VARCHAR(20),
  whatsapp_enabled BOOLEAN DEFAULT FALSE,
  company_name VARCHAR(255) DEFAULT 'Fluxia',
  responses JSONB NOT NULL DEFAULT '{}',
  auto_assign_operator BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (company_id)
);

-- ============================================
-- Índices para performance (incluindo company_id para isolamento rápido)
-- ============================================
CREATE INDEX IF NOT EXISTS idx_companies_cnpj ON companies(cnpj);
CREATE INDEX IF NOT EXISTS idx_companies_is_active ON companies(is_active);

CREATE INDEX IF NOT EXISTS idx_users_company_id ON users(company_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE INDEX IF NOT EXISTS idx_participants_company_id ON participants(company_id);
CREATE INDEX IF NOT EXISTS idx_participants_document ON participants(document);

CREATE INDEX IF NOT EXISTS idx_receivables_company_id ON receivables(company_id);
CREATE INDEX IF NOT EXISTS idx_receivables_cedente_cnpj ON receivables(cedente_cnpj);
CREATE INDEX IF NOT EXISTS idx_receivables_sacado_cnpj ON receivables(sacado_cnpj);
CREATE INDEX IF NOT EXISTS idx_receivables_status ON receivables(status);

CREATE INDEX IF NOT EXISTS idx_operations_company_id ON operations(company_id);
CREATE INDEX IF NOT EXISTS idx_operations_receivable_id ON operations(receivable_id);
CREATE INDEX IF NOT EXISTS idx_operations_created_by ON operations(created_by);
CREATE INDEX IF NOT EXISTS idx_operations_status ON operations(status);

CREATE INDEX IF NOT EXISTS idx_documents_company_id ON documents(company_id);
CREATE INDEX IF NOT EXISTS idx_documents_receivable_id ON documents(receivable_id);
CREATE INDEX IF NOT EXISTS idx_documents_operation_id ON documents(operation_id);

CREATE INDEX IF NOT EXISTS idx_payments_company_id ON payments(company_id);
CREATE INDEX IF NOT EXISTS idx_payments_operation_id ON payments(operation_id);
CREATE INDEX IF NOT EXISTS idx_payments_receivable_id ON payments(receivable_id);

CREATE INDEX IF NOT EXISTS idx_contracts_company_id ON contracts(company_id);
CREATE INDEX IF NOT EXISTS idx_contracts_operation_id ON contracts(operation_id);

CREATE INDEX IF NOT EXISTS idx_conversations_company_id ON conversations(company_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);

CREATE INDEX IF NOT EXISTS idx_messages_company_id ON messages(company_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);

CREATE INDEX IF NOT EXISTS idx_integrations_company_id ON integrations(company_id);
CREATE INDEX IF NOT EXISTS idx_integrations_flow ON integrations(flow);

CREATE INDEX IF NOT EXISTS idx_webhooks_company_id ON webhooks(company_id);
CREATE INDEX IF NOT EXISTS idx_webhooks_is_active ON webhooks(is_active);

CREATE INDEX IF NOT EXISTS idx_chat_configs_company_id ON chat_configs(company_id);
