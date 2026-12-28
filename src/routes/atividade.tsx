import { createFileRoute } from '@tanstack/react-router';
import { CircleCheck, Code2, FileCheck2, AlertTriangle } from 'lucide-react';
import { PageHeading, useWorkspace } from '@/components/platform/workspace';
import { pageHead } from '@/lib/demo';

export const Route = createFileRoute('/atividade')({
  head: () => pageHead('Logs de atividade'),
  component: Activity,
});

function Activity() {
  const {
    services, operations, integrationExecutions,
    getPendingPayments, getOverduePayments, webhooks,
    user,
  } = useWorkspace();

  const pending = getPendingPayments();
  const overdue = getOverduePayments();

  return (
    <>
      <PageHeading
        title="Cada etapa, à vista."
        subtitle="Confira as configurações, solicitações, execuções e pagamentos da sessão."
      />

      {/* Atividade de integrações e operações */}
      <section className="panel">
        <div className="panel-heading">
          <h2>Atividade da demonstração</h2>
          <span className="subtle-badge">ARMAZENAMENTO EM MEMÓRIA</span>
        </div>

        <div className="activity-grid">
          {services.map(s => (
            <div className="activity-row" key={s.id}>
              <span className="service-icon"><Code2 size={19} /></span>
              <div>
                <strong>Configuração de integração · {s.name}</strong>
                <p>{s.protocol} · {s.operation} · {s.authType || 'sem autenticação'} · Última verificação: demonstração</p>
              </div>
              <CircleCheck size={18} />
            </div>
          ))}
          {operations.map(o => (
            <div className="activity-row" key={o.id}>
              <span className="service-icon"><FileCheck2 size={19} /></span>
              <div>
                <strong>Solicitação · {o.id}</strong>
                <p>{o.company} · {o.status} · Risco: {o.riskLevel || '—'} · Registro demonstrativo</p>
              </div>
              <CircleCheck size={18} />
            </div>
          ))}
          {integrationExecutions.map(e => (
            <div className="activity-row" key={e.id}>
              <span className="service-icon">{e.status === 'sucesso' ? <CircleCheck size={18} /> : <AlertTriangle size={18} />}</span>
              <div>
                <strong>Execução de integração · {e.integrationName}</strong>
                <p>{e.protocol} · {e.status === 'sucesso' ? 'Sucesso' : e.status === 'erro' ? 'Erro' : 'Pendente'} · {new Date(e.executedAt).toLocaleString('pt-BR')}</p>
                {e.error && <span className="error-text">{e.error}</span>}
              </div>
              {e.status === 'sucesso' ? <CircleCheck size={18} className="success" /> : <CircleCheck size={18} className="error" />}
            </div>
          ))}
          {(services.length === 0 && operations.length === 0 && integrationExecutions.length === 0) && (
            <div className="empty-state">
              <p>Nenhuma atividade registrada nesta sessão.</p>
            </div>
          )}
        </div>
      </section>

      {/* Pagamentos pendentes e atrasados */}
      <section className="panel payments-panel">
        <div className="panel-heading">
          <h2>Pagamentos pendentes e atrasados</h2>
        </div>
        <div className="payment-cards">
          <div className="payment-card">
            <div className="payment-card-header">
              <span className="payment-card-title">Pendentes</span>
              <span className="payment-card-count">{pending.length}</span>
            </div>
            <div className="payment-card-body">
              {pending.length > 0 ? (
                <ul className="payment-list">
                  {pending.map(p => (
                    <li key={p.id} className="payment-item">
                      <span className="receivable-id">{p.receivableId || '—'}</span>
                      <span className="value">{p.amount?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) || '—'}</span>
                      <span className="due">Venc: {p.dueDate || '—'}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">Nenhum pagamento pendente.</p>
              )}
            </div>
          </div>
          <div className="payment-card payment-card-alert">
            <div className="payment-card-header">
              <span className="payment-card-title">Atrasados</span>
              <span className="payment-card-count">{overdue.length}</span>
            </div>
            <div className="payment-card-body">
              {overdue.length > 0 ? (
                <ul className="payment-list">
                  {overdue.map(p => (
                    <li key={p.id} className="payment-item alert">
                      <span className="receivable-id">{p.receivableId || '—'}</span>
                      <span className="value">{p.amount?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) || '—'}</span>
                      <span className="due">Venc: {p.dueDate || '—'}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">Nenhum pagamento atrasado.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Webhooks */}
      <section className="panel webhooks-panel">
        <div className="panel-heading"><h2>Webhooks</h2></div>
        <div className="webhook-cards">
          {webhooks.map(w => (
            <div className="webhook-card" key={w.id}>
              <div className="webhook-header">
                <span className="webhook-url">{w.url}</span>
                <span className="webhook-status active">Ativo</span>
              </div>
              <div className="webhook-events-list">{w.events.join(', ')}</div>
              <div className="webhook-recent">
                <span className="text-xs">Eventos simulados — consulte Configurações.</span>
              </div>
            </div>
          ))}
          {webhooks.length === 0 && (
            <div className="empty-state-webhook">
              <p className="empty">Nenhum webhook configurado.</p>
              <p className="text-xs">Configure webhooks em Configurações para receber eventos de pagamento e integração.</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
