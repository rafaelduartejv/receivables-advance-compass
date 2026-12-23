export function simulate(nominal: number, discountPercent: number) {
 if (!Number.isFinite(nominal) || nominal <= 0 || !Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent >= 100) throw new Error('Informe um valor positivo e um percentual entre 0 e 99,99%.');
 const cost = Math.round(nominal * discountPercent) / 100;
 return { nominal, cost, net: Math.round((nominal - cost) * 100) / 100 };
}
export function hasPendingOperation(operations: { receivableId?: string; status: string }[], id: string) { return operations.some(o => o.receivableId === id && o.status !== 'Concluída'); }
export type CalculationMode = 'total' | 'monthly' | 'external';
export function simulateMonthly(nominal: number, monthlyRate: number, days: number, monthBase: number) {
 if (!Number.isFinite(days) || days < 0 || !Number.isFinite(monthBase) || monthBase <= 0 || !Number.isFinite(monthlyRate) || monthlyRate < 0) throw new Error('Informe taxa, prazo e base mensal válidos.');
 return simulate(nominal, monthlyRate * days / monthBase);
}
export function parseExternalQuote(text: string, nominal: number) {
 let data: unknown;
 try { data = JSON.parse(text); } catch { throw new Error('A proposta deve ser um JSON válido.'); }
 if (!data || typeof data !== 'object') throw new Error('Proposta inválida.');
 const record = data as Record<string, unknown>;
 const cost = record['custo']; const net = record['valor_liquido'];
 if (typeof cost !== 'number' || typeof net !== 'number' || !Number.isFinite(cost) || !Number.isFinite(net) || cost < 0 || net <= 0 || Math.abs(cost + net - nominal) > .011) throw new Error('A proposta deve conter custo e valor_liquido numéricos cuja soma seja o valor nominal.');
 return { nominal, cost, net };
}
