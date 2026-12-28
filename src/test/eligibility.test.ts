import { describe, expect, it } from 'vitest';
import { analyzeReceivableRisk, type SacadoProfile } from '@/lib/risk-engine';

const sacadoBom: SacadoProfile = {
  cnpj: '12.345.678/0001-90',
  companyName: 'Empresa Bom Pagador',
  monthlyBilling: 2500000,
  daysInBusiness: 60,
  protestCount: 0,
  paymentHistory: { onTime: 45, late: 2, total: 47 },
  openFinanceConsent: true,
};

const sacadoCritico: SacadoProfile = {
  cnpj: '56.789.012/0001-34',
  companyName: 'Empresa Crítica',
  monthlyBilling: 50000,
  daysInBusiness: 6,
  protestCount: 3,
  paymentHistory: { onTime: 2, late: 10, total: 12 },
  openFinanceConsent: false,
};

describe('Motor de elegibilidade (analyzeReceivableRisk)', () => {
  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  it('aprova sacado com baixo risco', () => {
    const risk = analyzeReceivableRisk('REC-001', 50000, futureDate, sacadoBom);
    expect(risk.eligibility.eligible).toBe(true);
    expect(risk.riskScore.level).toBe('baixo');
    expect(risk.suggestedRate).toBeGreaterThan(0);
  });

  it('rejeita sacado com risco crítico', () => {
    const risk = analyzeReceivableRisk('REC-002', 50000, futureDate, sacadoCritico);
    expect(risk.eligibility.eligible).toBe(false);
    expect(risk.riskScore.level).toBe('critico');
    expect(risk.eligibility.reasons.length).toBeGreaterThan(0);
  });

  it('retorna dias até vencimento calculados', () => {
    const risk = analyzeReceivableRisk('REC-003', 50000, futureDate, sacadoBom);
    expect(risk.daysToDue).toBeGreaterThanOrEqual(0);
  });

  it('retorna valor máximo sugerido baseado no faturamento', () => {
    const risk = analyzeReceivableRisk('REC-004', 50000, futureDate, sacadoBom);
    expect(risk.eligibility.maxAmount).toBeLessThanOrEqual(50000);
  });
});
