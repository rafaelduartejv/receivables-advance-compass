import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { receivables, money } from '@/lib/demo';
import { simulate, simulateMonthly, parseExternalQuote, type CalculationMode } from '@/lib/simulation';
import { DEMO_SACADOS, formatRiskLevel, getRiskBadgeColor, type EligibilityResult, analyzeReceivableRisk } from '@/lib/risk-engine';

export type SimulationResult = ReturnType<typeof simulate> & {
  rate?: number;
  riskScore?: number;
  riskLevel?: string;
  sacadoCnpj?: string;
};

export function SimulationDialog({
  open,
  onOpenChange,
  mode,
  monthBase,
  onRegister,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: CalculationMode;
  monthBase: number;
  onRegister: (
    id: string,
    result: ReturnType<typeof simulate>,
    rate?: number,
    riskScore?: number,
    riskLevel?: string,
    sacadoCnpj?: string,
  ) => string | null;
}) {
  const [selected, setSelected] = useState('REC-00128');
  const [rate, setRate] = useState('');
  const [days, setDays] = useState('');
  const [quote, setQuote] = useState('');
  const [error, setError] = useState('');
  const [sacadoCnpj, setSacadoCnpj] = useState('12.345.678/0001-90');
  const [eligibility, setEligibility] = useState<EligibilityResult | null>(null);
  const item = receivables.find(r => r.id === selected);
  const sacado = DEMO_SACADOS.find(s => s.cnpj === sacadoCnpj);

  function calculate() {
    if (!item) throw new Error('Selecione um recebível.');
    if (mode === 'external') return parseExternalQuote(quote, item.value);
    if (!rate.trim()) throw new Error('Informe a taxa para calcular a simulação.');
    if (mode === 'monthly') {
      if (!days.trim()) throw new Error('Informe os dias até o vencimento.');
      return simulateMonthly(item.value, Number(rate), Number(days), monthBase);
    }
    return simulate(item.value, Number(rate));
  }

  let preview: ReturnType<typeof simulate> | null = null;
  try {
    if (mode === 'external' ? quote.trim() : rate.trim()) preview = calculate();
    if (preview && item && sacado) {
      const risk = analyzeReceivableRisk(item.id, item.value, item.due, sacado);
      setEligibility(risk.eligibility);
    }
  } catch { /* Submission displays errors. */ }

  function register() {
    try {
      const result = calculate();
      const rateValue = mode === 'external' ? undefined : Number(rate);
      const failure = onRegister(
        selected,
        result,
        rateValue,
        sacado?.riskScore?.score,
        sacado?.riskScore?.level,
        sacadoCnpj,
      );
      if (failure) throw new Error(failure);
      setError('');
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revise os dados.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Nova antecipação</DialogTitle>
        <DialogDescription>Simule e registre uma solicitação. Não há movimentação de dinheiro.</DialogDescription>

        <div className="info-box">
          Modalidade definida nas configurações:{' '}
          <strong>
            {mode === 'total'
              ? 'Percentual total por operação'
              : mode === 'monthly'
                ? `Taxa mensal proporcional · base ${monthBase} dias`
                : 'Proposta de serviço externo'}
          </strong>
        </div>

        <label className="field-label">Recebível disponível</label>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger aria-label="Recebível disponível"><SelectValue /></SelectTrigger>
          <SelectContent>
            {receivables.filter(r => r.status === 'Disponível').map(r => (
              <SelectItem key={r.id} value={r.id}>
                {r.company} — {money(r.value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <label className="field-label">CNPJ do sacado (para análise de risco)</label>
        <Select value={sacadoCnpj} onValueChange={setSacadoCnpj}>
          <SelectTrigger aria-label="CNPJ do sacado"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DEMO_SACADOS.map(s => (
              <SelectItem key={s.cnpj} value={s.cnpj}>
                {s.companyName} — {s.cnpj}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {sacado && (
          <div className="risk-preview">
            <strong>Análise de risco do sacado:</strong>{' '}
            <span className={`risk-badge risk-${sacado.riskScore?.level || 'baixo'}`}>
              {formatRiskLevel(sacado.riskScore?.level ?? 'baixo')} (score {sacado.riskScore?.score ?? '—'})
            </span>
            {sacado.riskScore?.recommendedMaxDiscount !== undefined && (
              <span className="risk-note">Desconto máximo recomendado: {sacado.riskScore.recommendedMaxDiscount}% a.m.</span>
            )}
          </div>
        )}

        {mode === 'external' ? (
          <>
            <label className="field-label">Proposta recebida (JSON)</label>
            <textarea
              className="quote-input"
              aria-label="Proposta recebida (JSON)"
              placeholder='{"custo": 970, "valor_liquido": 47530}'
              value={quote}
              onChange={e => setQuote(e.target.value)}
            />
            <button
              className="text-button"
              onClick={() => {
                if (item) setQuote(JSON.stringify({ custo: item.value * 0.02, valor_liquido: item.value * 0.98 }, null, 2));
              }}
            >
              Carregar proposta de exemplo
            </button>
            <p className="demo-note">
              Importação manual demonstrativa. Nenhum serviço externo é chamado; o exemplo não é uma oferta real.
            </p>
          </>
        ) : (
          <>
            <label className="participant-form">
              {mode === 'total' ? 'Desconto total da operação (%)' : 'Taxa mensal (%)'}
              <input
                aria-label={mode === 'total' ? 'Desconto total da operação (%)' : 'Taxa mensal (%)'}
                type="number"
                min="0"
                step="0.01"
                placeholder="Informe o percentual"
                value={rate}
                onChange={e => setRate(e.target.value)}
              />
            </label>
            {mode === 'monthly' && (
              <label className="participant-form">
                Dias até o vencimento
                <input
                  aria-label="Dias até o vencimento"
                  type="number"
                  min="0"
                  step="1"
                  value={days}
                  onChange={e => setDays(e.target.value)}
                />
              </label>
            )}
          </>
        )}

        {preview && (
          <div className="simulation-summary">
            <span>Valor nominal<strong>{money(preview.nominal)}</strong></span>
            <span>Custo estimado<strong>{money(preview.cost)}</strong></span>
            <span>Valor líquido<strong>{money(preview.net)}</strong></span>
          </div>
        )}

        {item && sacado && (
          <div className="eligibility-card">
            <h4>Motor de elegibilidade</h4>
            <div className="eligibility-result">
              <span className={`eligibility-badge ${eligibility?.eligible ? 'eligible' : 'not-eligible'}`}>
                {eligibility?.eligible ? 'Elegível' : 'Não elegível'}
              </span>
            </div>
            {eligibility?.reasons.length > 0 && (
              <ul className="eligibility-reasons">
                {eligibility.reasons.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            )}
            {eligibility?.conditions.length > 0 && (
              <ul className="eligibility-conditions">
                {eligibility.conditions.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            )}
            {eligibility?.maxAmount !== null && eligibility?.maxAmount !== undefined && (
              <p className="eligibility-max">Valor máximo sugerido: <strong>{money(eligibility.maxAmount)}</strong></p>
            )}
          </div>
        )}

        <p className="demo-note">
          {mode === 'monthly'
            ? 'Desconto simples: valor nominal × taxa mensal × dias ÷ base mensal. Sem tarifas adicionais.'
            : mode === 'total'
              ? 'Valor líquido = valor nominal − desconto total informado. Sem tarifas adicionais.'
              : 'O custo e o valor líquido são lidos da proposta e conferidos contra o valor nominal.'}
        </p>

        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn primary" onClick={register}>
          Registrar solicitação <ArrowUpRight size={16} />
        </button>
      </DialogContent>
    </Dialog>
  );
}