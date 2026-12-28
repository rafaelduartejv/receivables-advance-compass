import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Plus, Blocks, ArrowRight, Braces, Code2, ShieldCheck, Play, StopCircle, RefreshCw, FileText, CheckCircle2, Layers, ShieldAlert, Filter, Search } from 'lucide-react';
import { PageHeading, Status, useWorkspace } from '@/components/platform/workspace';
import { pageHead } from '@/lib/demo';
import type { IntegrationFlowType } from '@/lib/reconciliation';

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

const PROTOCOL_LABELS: Record<string, string> = {
  REST: 'REST / JSON',
  SOAP: 'SOAP / XML',
};

export const Route = createFileRoute('/integracoes')({
  head: () => pageHead('Integrações'),
  component: Integrations,
});

function Integrations() {
  const { services, openIntegration, executeIntegration, integrationExecutions, clearExecutions, executeFlowIntegration } = useWorkspace();

  const [activeFlow, setActiveFlow] = useState<IntegrationFlowType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const flowOptions: { value: IntegrationFlowType | 'all'; label: string }[] = [
    { value: 'all', label: 'Todos os fluxos' },
    { value: 'recebiveis', label: 'Recebíveis' },
    { value: 'liquidacao', label: 'Liquidação' },
    { value: 'documentos', label: 'Documentos' },
    { value: 'bpo', label: 'BPO' },
  ];

  const filteredServices = services.filter(s => {
    const matchFlow = activeFlow === 'all' || s.flow === activeFlow;
    const matchSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchFlow && matchSearch;
  });

  return (
    <>
      <PageHeading
        title="Integrações"
        subtitle="Configure serviços por fluxo: recebíveis, liquidação, documentos e BPO"
        action={
          <div className="flex items-center gap-8">
            <div className="search-wrap">
              <Search size={15} className="text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar integração..."
                className="search-input"
              />
            </div>
            <button className="btn primary" onClick={() => openIntegration()}><Plus size={16} /> Nova integração</button>
          </div>
        }
      />

      {/* Filtros por fluxo */}
      <section className="panel flow-filter-section">
        <div className="filter-header">
          <Filter size={16} className="text-muted-foreground" />
          <h2>Filtrar por fluxo</h2>
        </div>
        <div className="flow-tabs">
          {flowOptions.map(f => (
            <button
              key={f.value}
              className={`flow-tab ${activeFlow === f.value ? 'active' : ''}`}
              onClick={() => setActiveFlow(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Execuções recentes */}
      {integrationExecutions.length > 0 && (
        <section className="panel execution-history">
          <div className="panel-heading">
            <div className="flex items-center gap-8">
              <RefreshCw size={16} className="text-muted-foreground" />
              <h2>Execuções recentes</h2>
            </div>
            <button className="btn btn-outline" onClick={clearExecutions}><RefreshCw size={13} /> Limpar</button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>INTEGRAÇÃO</th>
                  <th>PROTOCOLO</th>
                  <th>FLUXO</th>
                  <th>STATUS</th>
                  <th>EXECUTADO EM</th>
                  <th>ERRO</th>
                </tr>
              </thead>
              <tbody>
                {integrationExecutions.map(e => (
                  <tr key={e.id}>
                    <td>{e.integrationName}</td>
                    <td>{e.protocol === 'SOAP' ? 'SOAP / XML' : 'REST / JSON'}</td>
                    <td>{FLOW_LABELS[((e as any).flow ?? 'recebiveis') as IntegrationFlowType]}</td>
                    <td>
                      <span className={`status-pill ${e.status === 'sucesso' ? 'bg-success' : e.status === 'erro' ? 'bg-danger' : 'bg-warning'}`}>
                        {e.status === 'sucesso' ? 'Sucesso' : e.status === 'erro' ? 'Erro' : 'Pendente'}
                      </span>
                    </td>
                    <td>{new Date(e.executedAt).toLocaleString('pt-BR')}</td>
                    <td className="error-cell">{e.error || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Cards de integrações */}
      <div className="integration-cards">
        {filteredServices.map(s => {
          const flow = (s.flow ?? 'recebiveis') as IntegrationFlowType;
          const Icon = FLOW_ICONS[flow];
          return (
            <section className="panel integration-card" key={s.id}>
              <div className="integration-card-top">
                <span className="service-icon">{s.protocol === 'SOAP' ? <Code2 size={20} /> : <Braces size={20} />}</span>
                <span className="protocol-badge">{PROTOCOL_LABELS[s.protocol]}</span>
                <span className="flow-badge">{FLOW_LABELS[flow]}</span>
              </div>
              <h2>{s.name}</h2>
              <p>{s.description}</p>
              <Status value={s.status} />
              <div className="integration-details">
                <span>OPERAÇÃO <strong>{s.operation}</strong></span>
                <span>FLUXO <strong>{FLOW_LABELS[flow]}</strong></span>
                <span>AMBIENTE <strong>Demonstração (memória)</strong></span>
                <span>AUTENTICAÇÃO <strong>{s.authType || 'none'}</strong></span>
              </div>
              <div className="integration-actions">
                <button className="btn full-width" onClick={() => openIntegration(s)}>
                  Configurar mapeamento <ArrowRight size={14} />
                </button>
                <button className="btn full-width btn-outline" onClick={() => testIntegration(s)}>
                  <Play size={14} /> Testar serviço
                </button>
                <button className="btn full-width btn-outline" onClick={() => executeFlow(s)}>
                  <Icon size={14} /> Executar fluxo {FLOW_LABELS[flow]}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {filteredServices.length === 0 && (
        <section className="panel empty-state">
          <span className="service-icon"><Blocks size={27} /></span>
          <div>
            <h2>Nenhuma integração neste fluxo</h2>
            <p>Configure uma integração para o fluxo selecionado.</p>
          </div>
        </section>
      )}

      <section className="panel integration-guide">
        <span className="service-icon"><Blocks size={27} /></span>
        <div>
          <h2>Fluxo de dados completo</h2>
          <p>1. Informe URL, operação e autenticação do serviço. &nbsp; 2. Defina campos de origem e destino. &nbsp; 3. Teste com resposta JSON/XML. &nbsp; 4. Execute chamadas reais por fluxo.</p>
          <p><ShieldCheck size={13} /> Dados em memória para teste. Persistência em banco será adicionada na próxima etapa.</p>
        </div>
      </section>
    </>
  );

  function testIntegration(s: any) {
    try {
      const config = {
        id: s.id,
        name: s.name,
        protocol: s.protocol,
        endpoint: s.endpoint,
        operation: s.operation,
        mappings: s.mappings,
        headers: s.headers,
        authType: s.authType,
        authValue: s.authValue,
        template: s.template,
      };
      executeIntegration(config, {
        documento: '12345678000190',
        valor: '48500.00',
        vencimento: '2026-12-28',
      });
    } catch (e) {
      // Erro tratado pelo executeIntegration
    }
  }

  async function executeFlow(s: any) {
    const flow = (s.flow ?? 'recebiveis') as IntegrationFlowType;
    const config = {
      id: s.id,
      name: s.name,
      protocol: s.protocol,
      endpoint: s.endpoint,
      operation: s.operation,
      mappings: s.mappings,
      headers: s.headers,
      authType: s.authType,
      authValue: s.authValue,
      template: s.template,
    };
    await executeFlowIntegration(flow, config, {
      documento: '12345678000190',
      valor: '48500.00',
      vencimento: '2026-12-28',
    });
  }
}
