import { createFileRoute } from '@tanstack/react-router';
import { PageHeading, NewOperationButton, Status, useWorkspace } from '@/components/platform/workspace';
import { pageHead, money } from '@/lib/demo';

export const Route = createFileRoute('/antecipacoes')({
  head: () => pageHead('Antecipações'),
  component: Operations,
});

function Operations() {
  const { operations, openOperation, notify, user, requireAuth, settleOperation, payments } = useWorkspace();
  const canManage = requireAuth(['gestor', 'administrador']);

  const isLiquidated = (opId: string) => payments.some(p => p.operationId === opId);

  return (
    <>
      <PageHeading
        title="Antecipe novas possibilidades."
        subtitle="Registre solicitações e acompanhe o andamento de cada operação."
        action={<NewOperationButton />}
      />
      <div className="info-box space-bottom">
        Modo demonstrativo: não há execução financeira real. Dados armazenados em memória para teste.
      </div>

      <section className="panel">
        <div className="panel-heading">
          <h2>Solicitações de antecipação</h2>
          <span className="count-bubble">{operations.length}</span>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>SOLICITAÇÃO</th>
                <th>CEDENTE</th>
                <th>VALOR NOMINAL</th>
                <th>TAXA</th>
                <th>CUSTO ESTIMADO</th>
                <th>VALOR LÍQUIDO</th>
                <th>RISCO</th>
                <th>STATUS</th>
                <th>PIX</th>
                {canManage ? <th>RESPONSÁVEL</th> : null}
              </tr>
            </thead>
            <tbody>
              {operations.map(o => {
                const liquidado = isLiquidated(o.id);
                return (
                  <tr key={o.id}>
                    <td>{o.id}</td>
                    <td>{o.company}</td>
                    <td className="value-cell">{money(o.value)}</td>
                    <td>{o.rate !== undefined ? `${o.rate}% a.m.` : '—'}</td>
                    <td>{o.cost === undefined || o.cost === null ? '—' : money(o.cost)}</td>
                    <td>{o.net === undefined || o.net === null ? '—' : money(o.net)}</td>
                    <td>
                      {o.riskLevel ? (
                        <span className={`risk-badge risk-${o.riskLevel}`}>{o.riskLevel}</span>
                      ) : (
                        <span className="risk-badge risk-na">—</span>
                      )}
                    </td>
                    <td><Status value={o.status} /></td>
                    <td>
                      {liquidado ? (
                        <span className="status-pill aprovado">Liquidado</span>
                      ) : (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            const p = settleOperation(o.id);
                            if (p) notify(`Liquidação via Pix realizada: ${money(p.amount)}.`);
                          }}
                        >
                          Liquidar via Pix
                        </button>
                      )}
                    </td>
                    {canManage ? <td>{o.createdBy || '—'}</td> : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="hint-box">
        <p>
          {canManage
            ? 'Gestores e administradores podem visualizar todas as solicitações.'
            : 'Cedentes veem apenas suas próprias solicitações.'}
        </p>
      </div>
    </>
  );
}