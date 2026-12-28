export type RiskScore = {
  score: number; // 0 a 1000
  level: 'baixo' | 'medio' | 'alto' | 'critico';
  riskFactors: string[];
  recommendedMaxDiscount: number; // percentual máximo recomendado
};

export type EligibilityResult = {
  eligible: boolean;
  reasons: string[];
  maxAmount?: number | null;
  conditions: string[];
};

export type SacadoProfile = {
  cnpj: string;
  companyName: string;
  monthlyBilling?: number;
  protestCount?: number;
  daysInBusiness?: number;
  paymentHistory?: { onTime: number; late: number; total: number };
  openFinanceConsent?: boolean;
  riskScore?: RiskScore;
};

export type ReceivableRisk = {
  receivableId: string;
  nominalValue: number;
  dueDate: string;
  daysToDue: number;
  sacado: SacadoProfile;
  riskScore: RiskScore;
  eligibility: EligibilityResult;
  suggestedRate: number; // percentual ao mês
};

// Regras de elegibilidade baseadas em Resolução 264/BCB e práticas de mercado
const ELIGIBILITY_RULES = {
  minDaysInBusiness: 12,
  maxProtestCount: 2,
  minScoreForApproval: 400,
  maxConcentrationPercent: 30, // % máximo da fatura de um mesmo sacado
};

// Simulação de consulta a bureaus de crédito (em memória)
function simulateCreditCheck(sacado: SacadoProfile): RiskScore {
  const riskFactors: string[] = [];
  let score = 700; // base

  // Tempo de atividade
  if (sacado.daysInBusiness && sacado.daysInBusiness < ELIGIBILITY_RULES.minDaysInBusiness) {
    score -= 150;
    riskFactors.push('Empresa com menos de 12 meses de atividade');
  } else if (sacado.daysInBusiness && sacado.daysInBusiness >= 36) {
    score += 50;
    riskFactors.push('Empresa com mais de 3 anos de atividade');
  }

  // Protestos
  if (sacado.protestCount && sacado.protestCount > ELIGIBILITY_RULES.maxProtestCount) {
    score -= 200;
    riskFactors.push(`${sacado.protestCount} protestos registrados`);
  } else if (sacado.protestCount === 0) {
    score += 100;
    riskFactors.push('Sem protestos');
  }

  // Histórico de pagamento
  if (sacado.paymentHistory) {
    const { onTime, late, total } = sacado.paymentHistory;
    const onTimeRate = total > 0 ? onTime / total : 1;
    if (onTimeRate < 0.8) {
      score -= 100;
      riskFactors.push('Taxa de pontualidade abaixo de 80%');
    } else if (onTimeRate >= 0.95) {
      score += 100;
      riskFactors.push('Excelente histórico de pagamento');
    }
  }

  // Faturamento mensal
  if (sacado.monthlyBilling && sacado.monthlyBilling >= 1000000) {
    score += 50;
    riskFactors.push('Faturamento mensal acima de R$ 1M');
  } else if (sacado.monthlyBilling && sacado.monthlyBilling < 100000) {
    score -= 50;
    riskFactors.push('Faturamento mensal abaixo de R$ 100 mil');
  }

  // Open Finance consent
  if (sacado.openFinanceConsent) {
    score += 50;
    riskFactors.push('Consentimento Open Finance ativo');
  }

  // Limitar score
  score = Math.max(0, Math.min(1000, score));

  let level: RiskScore['level'];
  let recommendedMaxDiscount: number;
  if (score >= 750) {
    level = 'baixo';
    recommendedMaxDiscount = 4;
  } else if (score >= 550) {
    level = 'medio';
    recommendedMaxDiscount = 2.5;
  } else if (score >= 400) {
    level = 'alto';
    recommendedMaxDiscount = 1.5;
  } else {
    level = 'critico';
    recommendedMaxDiscount = 0;
  }

  return { score, level, riskFactors, recommendedMaxDiscount };
}

function simulateEligibility(
  nominalValue: number,
  daysToDue: number,
  sacado: SacadoProfile,
  riskScore: RiskScore,
): EligibilityResult {
  const reasons: string[] = [];
  const conditions: string[] = [];

  if (riskScore.level === 'critico') {
    reasons.push('Score de crédito crítico - operação não elegível');
    return { eligible: false, reasons, conditions };
  }

  if (riskScore.score < ELIGIBILITY_RULES.minScoreForApproval) {
    reasons.push(`Score abaixo do mínimo (${ELIGIBILITY_RULES.minScoreForApproval})`);
    return { eligible: false, reasons, conditions };
  }

  if (daysToDue < 0) {
    reasons.push('Título já vencido');
    return { eligible: false, reasons, conditions };
  }

  if (daysToDue > 360) {
    reasons.push('Prazo superior a 360 dias - requer análise especial');
    conditions.push('Análise de comitê de crédito obrigatória');
  }

  if (sacado.protestCount && sacado.protestCount > 0) {
    conditions.push(`Possui ${sacado.protestCount} protesto(s) - taxa diferenciada`);
  }

  if (!sacado.openFinanceConsent) {
    conditions.push('Sem consentimento Open Finance - análise limitada');
  }

  // Valor máximo sugerido baseado no faturamento do sacado
  let maxAmount: number | undefined;
  if (sacado.monthlyBilling) {
    maxAmount = Math.min(nominalValue, sacado.monthlyBilling * 0.3); // 30% do faturamento mensal
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    maxAmount: maxAmount ?? null,
    conditions,
  };
}

function calculateSuggestedRate(
  riskScore: RiskScore,
  daysToDue: number,
  monthlyBase: number = 30,
): number {
  let baseRate = 0;

  switch (riskScore.level) {
    case 'baixo':
      baseRate = 1.2;
      break;
    case 'medio':
      baseRate = 2.0;
      break;
    case 'alto':
      baseRate = 3.0;
      break;
    case 'critico':
      baseRate = 5.0;
      break;
  }

  // Ajuste proporcional ao prazo (taxa mensal × dias ÷ base mensal)
  const proportionalRate = (baseRate * daysToDue) / monthlyBase;
  return Math.round(proportionalRate * 100) / 100;
}

export function analyzeReceivableRisk(
  receivableId: string,
  nominalValue: number,
  dueDate: string,
  sacado: SacadoProfile,
): ReceivableRisk {
  const due = new Date(dueDate);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const daysToDue = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  const riskScore = simulateCreditCheck(sacado);
  const eligibility = simulateEligibility(nominalValue, daysToDue, sacado, riskScore);
  const suggestedRate = calculateSuggestedRate(riskScore, daysToDue);

  return {
    receivableId,
    nominalValue,
    dueDate,
    daysToDue: Math.max(0, daysToDue),
    sacado,
    riskScore,
    eligibility,
    suggestedRate,
  };
}

export function getRiskBadgeColor(level: RiskScore['level']): string {
  switch (level) {
    case 'baixo': return 'success';
    case 'medio': return 'warning';
    case 'alto': return 'warning';
    case 'critico': return 'danger';
    default: return 'neutral';
  }
}

export function formatRiskLevel(level: RiskScore['level']): string {
  switch (level) {
    case 'baixo': return 'Baixo Risco';
    case 'medio': return 'Risco Médio';
    case 'alto': return 'Risco Alto';
    case 'critico': return 'Risco Crítico';
    default: return 'Não Avaliado';
  }
}

// Simulação de sacados conhecidos para demonstração
export const DEMO_SACADOS: SacadoProfile[] = [
  {
    cnpj: '12.345.678/0001-90',
    companyName: 'Horizonte Comércio',
    monthlyBilling: 2500000,
    daysInBusiness: 60,
    protestCount: 0,
    paymentHistory: { onTime: 45, late: 2, total: 47 },
    openFinanceConsent: true,
  },
  {
    cnpj: '98.765.432/0001-10',
    companyName: 'Comercial Aurora',
    monthlyBilling: 800000,
    daysInBusiness: 36,
    protestCount: 1,
    paymentHistory: { onTime: 30, late: 5, total: 35 },
    openFinanceConsent: false,
  },
  {
    cnpj: '45.678.901/0001-23',
    companyName: 'Atlas Serviços',
    monthlyBilling: 5000000,
    daysInBusiness: 84,
    protestCount: 0,
    paymentHistory: { onTime: 120, late: 3, total: 123 },
    openFinanceConsent: true,
  },
  {
    cnpj: '56.789.012/0001-34',
    companyName: 'Essenza Alimentos',
    monthlyBilling: 1200000,
    daysInBusiness: 18,
    protestCount: 3,
    paymentHistory: { onTime: 10, late: 8, total: 18 },
    openFinanceConsent: false,
  },
];

export function findSacadoByCnpj(cnpj: string): SacadoProfile | undefined {
  return DEMO_SACADOS.find(s => s.cnpj === cnpj);
}