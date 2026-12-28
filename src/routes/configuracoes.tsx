import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import {
  ShieldCheck, Database, ArrowRight, Users, Bell, Monitor, CreditCard, FileText,
  CheckCircle2, X, Plus, Layers, Settings as SettingsIcon, ShieldAlert, Smartphone,
  MessageCircle, Edit2, Globe, Lock, BarChart3, Users as UsersIcon,
} from 'lucide-react';
import { PageHeading, useWorkspace } from '@/components/platform/workspace';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogTitle,
} from '@/components/ui/dialog';
import { pageHead } from '@/lib/demo';
import type { IntegrationFlowType } from '@/lib/reconciliation';
import {
  getChatConfig, updateChatConfig, resetChatConfig,
  type ChatConfig, type ChatIntent,
} from '@/lib/chat';

const FLOW_LABELS: Record<IntegrationFlowType, string> = {
  recebiveis: 'Recebíveis',
  liquidacao: 'Liquidação',
  documentos: 'Documentos',
  bpo: 'BPO',
};

const FLOW_ICONS: Record<IntegrationFlowType, any> = {
  recebiveis: FileText,
  liquidacao: CheckCircle2,
  documentos: Layers,
  bpo: ShieldAlert,
};

export const Route = createFileRoute('/configuracoes')({
  head: () => pageHead('Configurações'),
  component: SettingsPage,
});

function SettingsPage() {
  const {
    calculationMode, setCalculationMode, monthBase, setMonthBase, notify,
    registerWebhook, webhooks,
    services, executeFlowIntegration,
    user, isAdmin,
    uploadDocument, documents,
    createBpoAnalysis, bpoAnalyses,
  } = useWorkspace();

  const [whUrl, setWhUrl] = useState('');
  const [whSecret, setWhSecret] = useState('');
  const [whEvents, setWhEvents] = useState<string[]>(['pagamento.liquidado', 'integracao.executada']);

  // Chat config state
  const [chatConfig, setChatConfigState] = useState<ChatConfig | null>(null);
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [editingIntent, setEditingIntent] = useState<ChatIntent | null>(null);
  const [newResponseText, setNewResponseText] = useState('');

  useEffect(() => {
    const config = getChatConfig();
    setChatConfigState(config);
  }, []);

  // BPO modal state
  const [showBpoModal, setShowBpoModal] = useState(false);
  const [bpoDocId, setBpoDocId] = useState('');
  const [bpoStatus, setBpoStatus] = useState<'pendente' | 'em_analise' | 'aprovado' | 'rejeitado' | 'necessita_documentacao'>('pendente');
  const [bpoObs, setBpoObs] = useState('');
  const [bpoScore, setBpoScore] = useState('');

  function addWebhook() {
    if (!whUrl.trim()) { notify('Informe a URL do webhook.'); return; }
    registerWebhook({ url: whUrl.trim(), secret: whSecret.trim(), events: whEvents });
    setWhUrl(''); setWhSecret('');
    notify('Webhook registrado.');
  }

  function createBpo() {
    if (!bpoDocId.trim()) { notify('Informe o ID do documento.'); return; }
    createBpoAnalysis({ documentId: bpoDocId, receivableId: '', sacadoCnpj: '', status: bpoStatus, observacoes: bpoObs || null, scoreDocumental: bpoScore ? Number(bpoScore) : null });
    setBpoDocId(''); setBpoStatus('pendente'); setBpoObs(''); setBpoScore('');
    setShowBpoModal(false);
    notify('Análise BPO criada.');
  }

  return (
    <>
      <PageHeading
        title="Configurações"
        subtitle="Personalize o comportamento da plataforma e da assistente virtual"
      />

      {/* Regras de simulação */}
      <section className="setting-section">
        <div className="section-header">
          <div className="section-icon">
            <BarChart3 size={20} />
          </div>
          <div>
            <h2>Regras de simulação</h2>
            <p>Escolha do administrador · Configuração temporária da demonstração</p>
          </div>
        </div>
        <div className="calculation-fields">
          <label className="field-group">
            <span className="field-label">Modalidade de cálculo</span>
            <Select value={calculationMode} onValueChange={value => {
              if (value === 'total' || value === 'monthly' || value === 'external') setCalculationMode(value);
            }}>
              <SelectTrigger className="w-[260px]" aria-label="Modalidade de cálculo"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="total">Percentual total por operação</SelectItem>
                <SelectItem value="monthly">Taxa mensal proporcional</SelectItem>
                <SelectItem value="external">Proposta de serviço externo</SelectItem>
              </SelectContent>
            </Select>
          </label>
          {calculationMode === 'monthly' && (
            <label className="field-group">
              <span className="field-label">Base mensal em dias</span>
              <Select value={String(monthBase)} onValueChange={value => setMonthBase(Number(value))}>
                <SelectTrigger className="w-[260px]" aria-label="Base mensal em dias"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 dias</SelectItem>
                  <SelectItem value="31">31 dias</SelectItem>
                </SelectContent>
              </Select>
            </label>
          )}
          <button className="btn primary" onClick={() => notify('Modalidade aplicada às próximas simulações da sessão.')}>Aplicar regra</button>
        </div>
        <p className="section-note">
          {calculationMode === 'monthly' ? 'Cálculo simples e proporcional ao prazo. A base mensal é configurável; não há tarifas adicionais.' : calculationMode === 'external' ? 'Propostas podem ser importadas manualmente como JSON para teste.' : 'O desconto total será informado em cada simulação.'}
        </p>
      </section>

      <div className="settings-grid">
        {/* Armazenamento */}
        <section className="panel setting-card">
          <div className="card-icon">
            <Database size={22} />
          </div>
          <div className="card-body">
            <h2>Armazenamento</h2>
            <p>Dados atualmente em memória para teste. Persistência em banco será adicionada na próxima etapa.</p>
          </div>
          <div className="card-badge status warning"><i />Em memória (teste)</div>
        </section>

        {/* Segurança */}
        <section className="panel setting-card">
          <div className="card-icon">
            <ShieldCheck size={22} />
          </div>
          <div className="card-body">
            <h2>Segurança e acesso</h2>
            <p>Usuário logado: <strong>{user?.name}</strong> ({user?.role}). Senhas demo: admin123, cedente123, sacado123, gestor123.</p>
          </div>
          <div className="card-badge status neutral"><i />Autenticado</div>
        </section>

        {/* Participantes */}
        <section className="panel setting-card">
          <div className="card-icon">
            <UsersIcon size={22} />
          </div>
          <div className="card-body">
            <h2>Participantes e equipe</h2>
            <p>Cadastros de cedentes e sacados separados dos perfis de gestor e administrador da equipe interna.</p>
          </div>
          <div className="card-actions">
            <Link className="btn btn-outline" to="/cadastros">Gerenciar cadastros <ArrowRight size={14} /></Link>
          </div>
        </section>

        {isAdmin() && (
          <>
            {/* Webhooks */}
            <section className="panel setting-card">
              <div className="card-icon">
                <Globe size={22} />
              </div>
              <div className="card-body">
                <h2>Webhooks</h2>
                <p>Receba notificações de pagamento liquidado e integração executada.</p>
                <div className="webhook-config">
                  <div className="field-group">
                    <span className="field-label">URL do webhook</span>
                    <input type="url" value={whUrl} onChange={e => setWhUrl(e.target.value)} placeholder="https://seu-servico.com/webhook" className="input-field" />
                  </div>
                  <div className="field-group">
                    <span className="field-label">Secret</span>
                    <input type="text" value={whSecret} onChange={e => setWhSecret(e.target.value)} placeholder="Secret do webhook" className="input-field" />
                  </div>
                  <button className="btn primary" onClick={addWebhook}>Registrar webhook</button>
                </div>
                {webhooks.length > 0 && (
                  <div className="webhook-list">
                    <h3>Webhooks ativos</h3>
                    <ul>
                      {webhooks.map(w => (
                        <li key={w.id} className="webhook-item">
                          <span className="webhook-url">{w.url}</span>
                          <span className="events-badge">{w.events.join(', ')}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            {/* Integrações por fluxo */}
            <section className="panel setting-card">
              <div className="card-icon">
                <Lock size={22} />
              </div>
              <div className="card-body">
                <h2>Integrações por fluxo</h2>
                <p>Cada fluxo usa a integração adequada: recebíveis, liquidação, documentos e BPO.</p>
                <div className="flow-grid">
                  {(['recebiveis', 'liquidacao', 'documentos', 'bpo'] as IntegrationFlowType[]).map(flow => {
                    const flowServices = services.filter(s => s.flow === flow);
                    const Icon = FLOW_ICONS[flow];
                    return (
                      <section key={flow} className="flow-card">
                        <div className="flow-header">
                          <Icon size={18} /><span>{FLOW_LABELS[flow]}</span>
                        </div>
                        <p className="flow-desc">{flowServices.length ? flowServices.map(s => s.name).join(' → ') : 'Nenhuma integração configurada'}</p>
                        <button className="btn btn-outline" onClick={() => notify(`Acesse /integracoes para configurar o fluxo ${FLOW_LABELS[flow]}.`)}>
                          Configurar integração <ArrowRight size={13} />
                        </button>
                      </section>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* BPO */}
            <section className="panel setting-card">
              <div className="card-icon">
                <ShieldAlert size={22} />
              </div>
              <div className="card-body">
                <h2>BPO - Análise Documental</h2>
                <p>Envie documentos para análise do BPO. Cada documento pode gerar uma análise com score e status.</p>
                <div className="card-actions">
                  <button className="btn primary" onClick={() => setShowBpoModal(true)}><Plus size={15} /> Nova análise BPO</button>
                  <button className="btn btn-outline" onClick={() => notify('BPO integrado ao fluxo de documentos e liquidação.')}>Ver fluxo BPO</button>
                </div>
                {bpoAnalyses.length > 0 && (
                  <div className="bpo-list">
                    <h3>Análises recentes</h3>
                    <ul>
                      {bpoAnalyses.slice(0, 5).map(b => (
                        <li key={b.id} className="bpo-item">
                          <span>{b.documentId}</span>
                          <span className={`status-pill ${b.status}`}>{b.status}</span>
                          <span>{b.scoreDocumental !== null ? `Score: ${b.scoreDocumental}` : '—'}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {documents.length > 0 && (
                  <div className="documents-hint">
                    <p><CheckCircle2 size={13} /> {documents.length} documento(s) cadastrado(s) no sistema.</p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* WhatsApp e Chatbot */}
        <section className="panel setting-card whatsapp-card">
          <div className="card-icon whatsapp-icon">
            <Smartphone size={22} />
          </div>
          <div className="card-body">
            <h2>WhatsApp e Chatbot</h2>
            <p>Configure o número do WhatsApp e as respostas automáticas da assistente virtual.</p>
          </div>
          {chatConfig && (
            <div className="whatsapp-config">
              <div className="config-group">
                <span className="field-label">Número do WhatsApp</span>
                <input type="tel" value={chatConfig.whatsappNumber} onChange={e => {
                  updateChatConfig({ whatsappNumber: e.target.value });
                  notify('Número do WhatsApp atualizado.');
                }} placeholder="+55 11 99999-9999" className="input-field" />
              </div>
              <div className="config-group">
                <label className="toggle-label">
                  <input type="checkbox" checked={chatConfig.whatsappEnabled} onChange={e => {
                    updateChatConfig({ whatsappEnabled: e.target.checked });
                    notify(chatConfig.whatsappEnabled ? 'WhatsApp desabilitado.' : 'WhatsApp habilitado.');
                  }} />
                  <span className="toggle-text">Habilitar canal WhatsApp</span>
                </label>
              </div>
              <div className="config-group">
                <span className="field-label">Nome da empresa</span>
                <input value={chatConfig.companyName} onChange={e => {
                  updateChatConfig({ companyName: e.target.value });
                  notify('Nome da empresa atualizado.');
                }} className="input-field" />
              </div>
              <div className="config-group">
                <label className="toggle-label">
                  <input type="checkbox" checked={chatConfig.autoAssignOperator} onChange={e => {
                    updateChatConfig({ autoAssignOperator: e.target.checked });
                    notify(chatConfig.autoAssignOperator ? 'Atribuição automática desabilitada.' : 'Atribuição automática habilitada.');
                  }} />
                  <span className="toggle-text">Atribuir conversas automaticamente a atendente</span>
                </label>
              </div>
              <div className="config-actions">
                <button className="btn btn-outline" onClick={() => {
                  resetChatConfig();
                  setChatConfigState(getChatConfig());
                  notify('Configurações resetadas para o padrão.');
                }}><X size={15} /> Resetar para padrão</button>
                <button className="btn primary" onClick={() => {
                  setEditingIntent(null);
                  setNewResponseText('');
                  setShowResponseModal(true);
                }}><MessageCircle size={15} /> Editar respostas do chatbot</button>
              </div>
            </div>
          )}
        </section>

        {/* Pagamentos */}
        <section className="panel setting-card">
          <div className="card-icon">
            <CreditCard size={22} />
          </div>
          <div className="card-body">
            <h2>Pagamentos e conciliação</h2>
            <p>Pagamentos simulados via Pix. Conciliação automática contra operações registradas.</p>
          </div>
          <div className="card-badge status neutral"><i />Simulado</div>
        </section>
      </div>

      {/* Modal de edição de respostas do chatbot */}
      {showResponseModal && chatConfig && (
        <Dialog open onOpenChange={setShowResponseModal}>
          <DialogContent className="responses-dialog">
            <DialogTitle>Respostas do Chatbot</DialogTitle>
            <DialogDescription>Personalize as respostas automáticas para cada tipo de intenção. Use {`{{name}}`} para o nome do usuário e {`{{company}}`} para o nome da empresa.</DialogDescription>
            <div className="responses-list">
              {Object.entries(chatConfig.responses).map(([intent, text]) => (
                <div key={intent} className="response-item">
                  <div className="response-label">{intent}</div>
                  <textarea
                    value={editingIntent === intent ? newResponseText : text}
                    onChange={e => setNewResponseText(e.target.value)}
                    rows={3}
                    className="input-field"
                    placeholder="Digite a resposta..."
                  />
                  <div className="response-actions">
                    <button className="btn btn-outline" onClick={() => {
                      updateChatConfig({
                        responses: { ...chatConfig.responses, [intent]: newResponseText || text },
                      });
                      setEditingIntent(null);
                      setNewResponseText('');
                      notify(`Resposta de ${intent} atualizada.`);
                    }}>
                      Salvar
                    </button>
                    {!editingIntent && (
                      <button className="btn btn-outline" onClick={() => {
                        setEditingIntent(intent as ChatIntent);
                        setNewResponseText(text);
                      }}>
                        Editar
                      </button>
                    )}
                    {editingIntent === intent && (
                      <button className="btn btn-outline" onClick={() => {
                        setEditingIntent(null);
                        setNewResponseText('');
                      }}>
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="dialog-footer">
              <button className="btn btn-outline" onClick={() => setShowResponseModal(false)}>
                Fechar
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {showBpoModal && (
        <Dialog open onOpenChange={setShowBpoModal}>
          <DialogContent className="bpo-dialog">
            <DialogTitle>Nova análise BPO</DialogTitle>
            <DialogDescription>Informe o documento e o resultado da análise documental do BPO.</DialogDescription>
            <form onSubmit={(e) => { e.preventDefault(); createBpo(); }} className="space-y-3">
              <label className="block text-sm font-medium">ID do documento</label>
              <input className="input-field" value={bpoDocId} onChange={e => setBpoDocId(e.target.value)} required />

              <label className="block text-sm font-medium">Status da análise</label>
              <Select value={bpoStatus} onValueChange={v => setBpoStatus(v as any)}>
                <SelectTrigger className="w-full" aria-label="Status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="em_analise">Em análise</SelectItem>
                  <SelectItem value="aprovado">Aprovado</SelectItem>
                  <SelectItem value="rejeitado">Rejeitado</SelectItem>
                  <SelectItem value="necessita_documentacao">Necessita documentação</SelectItem>
                </SelectContent>
              </Select>

              <label className="block text-sm font-medium">Observações</label>
              <textarea className="input-field" value={bpoObs} onChange={e => setBpoObs(e.target.value)} rows={2} />

              <label className="block text-sm font-medium">Score documental (0-1000)</label>
              <input type="number" className="input-field" value={bpoScore} onChange={e => setBpoScore(e.target.value)} />

              <div className="flex gap-2">
                <button className="btn primary flex-1" type="submit">Criar análise</button>
                <button type="button" onClick={() => setShowBpoModal(false)} className="btn btn-outline flex-1">Cancelar</button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
