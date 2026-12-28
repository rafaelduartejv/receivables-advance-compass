-- Seeds iniciais (dados demonstrativos) para popular o PostgreSQL
-- Execute após rodar as migrations

-- Usuários (senhas hasheadas são apenas placeholders demonstrativos)
INSERT INTO users (id, email, password_hash, name, role, document, company, is_active, created_at) VALUES
  ('u1', 'admin@fluxia.demo', '$2b$10$placeholder', 'Administrador Demo', 'administrador', NULL, NULL, TRUE, NOW()),
  ('u2', 'gestor@fluxia.demo', '$2b$10$placeholder', 'Gestor Demo', 'gestor', NULL, NULL, TRUE, NOW()),
  ('u3', 'cedente@fluxia.demo', '$2b$10$placeholder', 'Horizonte Comércio', 'cedente', '12.345.678/0001-90', 'Horizonte Comércio', TRUE, NOW()),
  ('u4', 'sacado@fluxia.demo', '$2b$10$placeholder', 'Comercial Aurora', 'sacado', '98.765.432/0001-10', 'Comercial Aurora', TRUE, NOW())
ON CONFLICT (email) DO NOTHING;

-- Participantes
INSERT INTO participants (id, name, document, role, email, created_at) VALUES
  ('p1', 'Horizonte Comércio', '12.345.678/0001-90', 'Cedente', NULL, NOW()),
  ('p2', 'Comercial Aurora', '98.765.432/0001-10', 'Sacado', NULL, NOW()),
  ('p3', 'Atlas Serviços', '45.678.901/0001-23', 'Cedente', NULL, NOW()),
  ('p4', 'Essenza Alimentos', '56.789.012/0001-34', 'Cedente', NULL, NOW()),
  ('p5', 'Vértice Tecnologia', '23.456.789/0001-01', 'Cedente', NULL, NOW()),
  ('p6', 'Nova Era Distribuidora', '34.567.890/0001-12', 'Cedente', NULL, NOW())
ON CONFLICT DO NOTHING;

-- Recebíveis
INSERT INTO receivables (id, cedente_cnpj, sacado_cnpj, company, value, due_date, status, source, document, created_at) VALUES
  ('REC-00128', '12.345.678/0001-90', '98.765.432/0001-10', 'Horizonte Comércio', 48500, '2026-12-28', 'Disponível', 'ERP Omie', '12.345.678/0001-90', NOW()),
  ('REC-00127', '23.456.789/0001-01', '45.678.901/0001-23', 'Vértice Tecnologia', 32800, '2026-12-30', 'Em análise', 'API Financeira', '23.456.789/0001-01', NOW()),
  ('REC-00126', '34.567.890/0001-12', '56.789.012/0001-34', 'Nova Era Distribuidora', 76250, '2027-01-04', 'Disponível', 'ERP Omie', '34.567.890/0001-12', NOW()),
  ('REC-00125', '45.678.901/0001-23', '12.345.678/0001-90', 'Atlas Serviços', 18900, '2027-01-06', 'Antecipado', 'Banco Parceiro', '45.678.901/0001-23', NOW()),
  ('REC-00124', '56.789.012/0001-34', '23.456.789/0001-01', 'Essenza Alimentos', 54300, '2027-01-08', 'Disponível', 'API Financeira', '56.789.012/0001-34', NOW())
ON CONFLICT (id) DO NOTHING;

-- Operação de exemplo (antecipada)
INSERT INTO operations (id, receivable_id, company, value, cost, net, rate, risk_score, risk_level, sacado_cnpj, status, created_by, created_at) VALUES
  ('ANT-00042', 'REC-00125', 'Atlas Serviços', 18900, 3780, 15120, 2, 750, 'baixo', '12.345.678/0001-90', 'Concluída', 'u3', NOW())
ON CONFLICT (id) DO NOTHING;

-- Pagamento de exemplo (liquidado via Pix)
INSERT INTO payments (receivable_id, operation_id, sacado_cnpj, amount, due_date, payment_date, status, payment_method, transaction_id, conciliated_at, conciliated_by, notes) VALUES
  ('REC-00125', 'ANT-00042', '12.345.678/0001-90', 15120, '2027-01-06', NOW(), 'liquidado', 'pix', 'E2E-1234567890', NOW(), 'u3', 'Liquidação via Pix demonstrativa')
ON CONFLICT (id) DO NOTHING;

-- Configuração do chatbot
INSERT INTO chat_configs (id, whatsapp_number, whatsapp_enabled, company_name, responses, auto_assign_operator, updated_at) VALUES
  ('c1', '+55 11 99999-9999', FALSE, 'Fluxia', '{"saudacao": "Olá {{name}}! Sou a assistente virtual da {{company}}. Posso ajudar você com simulação de antecipação de recebíveis, consulta de status, documentos ou transferência para um atendente. Em que posso ajudar?", "simular_antecipacao": "Para simular uma antecipação, preciso do valor nominal do recebível e da data de vencimento. Você já tem um recebível cadastrado ou deseja simular um valor?", "solicitar_antecipacao": "Posso ajudar a registrar uma solicitação de antecipação. Informe o ID do recebível e o CNPJ do sacado para prosseguir.", "consultar_status": "Para consultar o status da sua operação, informe o ID da operação ou do recebível.", "consultar_documentos": "Posso ajudar com documentos para análise do BPO. Que tipo de documento você precisa enviar ou consultar?", "falar_com_atendente": "Entendido. Vou transferir você para um atendente humano. Um momento enquanto conectamos você com nossa equipe.", "desconhecido": "Não entendi bem sua solicitação. Posso ajudar com: simulação de antecipação, status de operações, documentos BPO ou transferência para um atendente. Como posso ajudar?"}', FALSE, NOW())
ON CONFLICT (id) DO NOTHING;
