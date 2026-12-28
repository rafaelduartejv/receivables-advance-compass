import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowDownLeft, RefreshCw, Wallet, Clock, ArrowUpRight, ChevronLeft } from 'lucide-react';
import { PageHeading, NewOperationButton, useWorkspace } from '@/components/platform/workspace';
import { pageHead, money, receivables } from '@/lib/demo';
import { analyzeReceivableRisk } from '@/lib/risk-engine';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { simulate, type CalculationMode } from '@/lib/simulation';
import { EmptyState, LoadingButton } from '@/components/platform/ux';
import { DocumentUpload } from '@/components/platform/document-upload';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

export const Route = createFileRoute('/recebiveis')({
  head: () => pageHead('Recebíveis'),
  component: Receivables,
});

function Receivables() {
  const {
    user,
    notify,
    openOperation,
    operations,
    addOperation,
    analyzeRisk,
    calculationMode,
    monthBase,
  } = useWorkspace();

  const [openSim, setOpenSim] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [simId, setSimId] = useState<string>('');
  const [simValue, setSimValue] = useState(0);
  const [simDue, setSimDue] = useState('');
  const [simDoc, setSimDoc] = useState('');
  const [activeTab, setActiveTab] = useState<'carteira' | 'minhas'>('carteira');
  const [uploadReceivableId, setUploadReceivableId] = useState<string>('');

  // Filtrar por papel do usuário
  const isCedente = user?.role === 'cedente';
  const myReceivables = isCedente
    ? receivables.filter(r => r.document === (user.document ?? ''))
    : receivables;

  const totalDisponivel = myReceivables
    .filter(r => r.status === 'Disponível')
    .reduce((acc, r) => acc + r.value, 0);

  const totalAntecipado = myReceivables
    .filter(r => r.status === 'Antecipado')
    .reduce((acc, r) => acc + r.value, 0);

  function handleSimulate(id: string, value: number, due: string, doc: string, sacadoDoc?: string) {
    setSimId(id);
    setSimValue(value);
    setSimDue(due);
    setSimDoc(sacadoDoc ?? doc);
    setOpenSim(true);
  }

  function handleRegister(
    id: string,
    result: ReturnType<typeof simulate>,
    rate?: number,
    riskScore?: number,
    riskLevel?: string,
    sacadoCnpj?: string,
  ) {
    setSubmitting(true);
    const failure = addOperation(id, result, rate, riskScore, riskLevel, sacadoCnpj);
    setSubmitting(false);
    if (failure) {
      notify(failure);
      return null;
    }
    setOpenSim(false);
    notify(`Solicitação de antecipação registrada para o recebível ${id}.`);
    return null;
  }

  return (
    <>
      <PageHeading
        title="Sua carteira de recebíveis"
        subtitle="Organize os títulos, consulte vencimentos e avalie riscos de antecipação."
        action={
          <div className="flex items-center gap-2">
            <button
              className={`btn ${activeTab === 'carteira' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('carteira')}
            >
              <Wallet size={14} /> Carteira
            </button>
            <button
              className={`btn ${activeTab === 'minhas' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setActiveTab('minhas')}
            >
              <ArrowUpRight size={14} /> Minhas solicitações
            </button>
            <NewOperationButton />
          </div>
        }
      />

      {/* Resumo do cedente */}
      <div className="overview-eyebrow">
        <span><i /> ÁREA DO CEDENTE</span>
        <small>Dados demonstrativos · Saldo em tempo real</small>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Disponível para antecipar"
          value={money(totalDisponivel)}
          icon={<ArrowDownLeft size={16} />}
          detail={`${myReceivables.filter(r => r.status === 'Disponível').length} títulos`}
        />
        <StatCard
          title="Antecipado no período"
          value={money(totalAntecipado)}
          icon={<ArrowUpRight size={16} />}
          detail={`${myReceivables.filter(r => r.status === 'Antecipado').length} títulos`}
        />
        <StatCard
          title="Total da carteira"
          value={money(myReceivables.reduce((acc, r) => acc + r.value, 0))}
          icon={<Wallet size={16} />}
          detail={`${myReceivables.length} recebíveis`}
        />
      </div>

      {activeTab === 'carteira' ? (
        <>
          <CarteiraView
            receivables={myReceivables}
            onSimulate={handleSimulate}
            onAnalyze={(id, value, due, doc, sacadoDoc) => {
              const risk = analyzeRisk(id, value, due, sacadoDoc ?? doc);
              if (risk) {
                notify(
                  `Análise de risco para ${id}: ${risk.riskScore.level} (score ${risk.riskScore.score}). Taxa sugerida: ${risk.suggestedRate}% a.m.`,
                );
              }
            }}
          />
          <section className="panel mt-6">
            <div className="panel-heading"><h2>Envio de documentos (NF-e)</h2></div>
            <div style={{ maxWidth: 420 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                Selecione o recebível
                <select
                  value={uploadReceivableId}
                  onChange={e => setUploadReceivableId(e.target.value)}
                  className="input"
                >
                  <option value="">— Escolha um título —</option>
                  {myReceivables.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.id} · {r.company} · {money(r.value)}
                    </option>
                  ))}
                </select>
              </label>
              {uploadReceivableId && <DocumentUpload receivableId={uploadReceivableId} />}
            </div>
          </section>
        </>
      ) : (
        <MinhasSolicitacoesView operations={operations} user={user} />
      )}

      {/* Dialog de simulação integrado */}
      <Dialog open={openSim} onOpenChange={setOpenSim}>
        <DialogContent>
          <DialogTitle>Simular antecipação</DialogTitle>
          <DialogDescription>
            Simule o valor líquido e registre a solicitação para o recebível selecionado.
          </DialogDescription>

          <div className="info-box">
            <strong>Recebível:</strong> {simId} · {money(simValue)} · Vencimento {simDue}
          </div>

          <label className="field-label">CNPJ do sacado (para análise de risco)</label>
          <Select value={simDoc} onValueChange={setSimDoc}>
            <SelectTrigger aria-label="CNPJ do sacado"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem key={simDoc} value={simDoc}>
                {simDoc}
              </SelectItem>
            </SelectContent>
          </Select>

          <label className="participant-form">
            {calculationMode === 'total' ? 'Desconto total da operação (%)' : 'Taxa mensal (%)'}
            <input
              aria-label={calculationMode === 'total' ? 'Desconto total da operação (%)' : 'Taxa mensal (%)'}
              type="number"
              min="0"
              step="0.01"
              placeholder="Informe o percentual"
              defaultValue="2"
            />
          </label>
          {calculationMode === 'monthly' && (
            <label className="participant-form">
              Dias até o vencimento
              <input type="number" min="0" step="1" defaultValue="30" />
            </label>
          )}

          <div className="dialog-actions">
            <button className="btn btn-outline" onClick={() => setOpenSim(false)}>
              Cancelar
            </button>
            <LoadingButton
              loading={submitting}
              onClick={() => handleRegister(simId, simulate(simValue, 2))}
            >
              Registrar solicitação <ArrowUpRight size={16} />
            </LoadingButton>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------- Helpers ----------

function StatCard({ title, value, icon, detail }: { title: string; value: string; icon: React.ReactNode; detail: string }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </div>
  );
}

function CarteiraView({
  receivables,
  onSimulate,
  onAnalyze,
}: {
  receivables: any[];
  onSimulate: (id: string, value: number, due: string, doc: string, sacadoDoc?: string) => void;
  onAnalyze: (id: string, value: number, due: string, doc: string, sacadoDoc?: string) => void;
}) {
  return (
    <section className="panel receivables-panel">
      <div className="panel-heading">
        <div>
          <h2>Recebíveis disponíveis <span className="count-bubble">{receivables.length}</span></h2>
          <p>Simule e solicite a antecipação de cada título diretamente da carteira.</p>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>CEDENTE</th>
              <th>VALOR</th>
              <th>VENCIMENTO</th>
              <th>ORIGEM</th>
              <th>STATUS</th>
              <th>AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            {receivables.map(r => (
              <tr key={r.id}>
                <td>
                  <div className="company-cell">
                    <span className={`company-avatar ${r.initials.toLowerCase()}`}>{r.initials}</span>
                    <span>
                      <strong>{r.company}</strong>
                      <small>{r.document}</small>
                    </span>
                  </div>
                </td>
                <td className="value-cell">{money(r.value)}</td>
                <td>{r.due}</td>
                <td><span className="source-cell"><i /> {r.source}</span></td>
                <td>
                  <span className={`status-pill ${r.status === 'Disponível' ? 'aprovado' : r.status === 'Em análise' ? 'pending' : 'rejeitado'}`}>
                    {r.status}
                  </span>
                </td>
                <td>
                  <div className="action-buttons">
                    {r.status === 'Disponível' && (
                      <>
                        <button
                          className="icon-button"
                          aria-label={`Simular antecipação de ${r.company}`}
                          onClick={() => onSimulate(r.id, r.value, r.due, r.document, r.sacadoCnpj)}
                        >
                          <RefreshCw size={17} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Antecipar ${r.company}`}
                          onClick={() => onSimulate(r.id, r.value, r.due, r.document, r.sacadoCnpj)}
                        >
                          <ArrowUpRight size={17} />
                        </button>
                      </>
                    )}
                    {r.status !== 'Disponível' && (
                      <button
                        className="icon-button"
                        aria-label={`Analisar risco de ${r.company}`}
                        onClick={() => onAnalyze(r.id, r.value, r.due, r.document)}
                        disabled
                      >
                        <Clock size={17} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MinhasSolicitacoesView({
  operations,
  user,
}: {
  operations: any[];
  user: any;
}) {
  const myOps = operations.filter(o => o.createdBy === user?.id);
  return (
    <section className="panel receivables-panel">
      <div className="panel-heading">
        <div>
          <h2>Minhas solicitações de antecipação <span className="count-bubble">{myOps.length}</span></h2>
          <p>Acompanhe o andamento de cada operação solicitada por você.</p>
        </div>
      </div>
      {myOps.length === 0 && (
        <EmptyState
          icon={<Clock size={48} className="text-muted-foreground" />}
          title="Nenhuma solicitação ainda"
          subtitle="Use a carteira acima para simular e solicitar a antecipação de um recebível."
          action={<NewOperationButton />}
        />
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>SOLICITAÇÃO</th>
              <th>RECEBÍVEL</th>
              <th>VALOR NOMINAL</th>
              <th>VALOR LÍQUIDO</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {myOps.map(o => (
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{o.receivableId || '—'}</td>
                <td className="value-cell">{money(o.value)}</td>
                <td className="value-cell">{o.net !== null && o.net !== undefined ? money(o.net) : '—'}</td>
                <td>
                  <span className={`status-pill ${o.status === 'Concluída' ? 'aprovado' : o.status === 'Em análise' ? 'pending' : 'rejeitado'}`}>
                    {o.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
