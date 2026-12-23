import { describe, expect, it } from 'vitest';
import { simulate, hasPendingOperation, simulateMonthly, parseExternalQuote } from '@/lib/simulation';
describe('Simulação de desconto total informado', () => {
 it('calcula o percentual total sem inventar taxa mensal ou tarifas', () => expect(simulate(1000, 2)).toEqual({ nominal: 1000, cost: 20, net: 980 }));
 it('aceita simulação sem desconto', () => expect(simulate(1000, 0).net).toBe(1000));
 it('rejeita descontos inválidos', () => { expect(() => simulate(1000, 100)).toThrow(); expect(() => simulate(1000, -1)).toThrow(); expect(() => simulate(1000, NaN)).toThrow(); });
 it('evita duas solicitações pendentes para o mesmo título', () => { expect(hasPendingOperation([{ receivableId: 'r1', status: 'Em análise' }], 'r1')).toBe(true); expect(hasPendingOperation([{ receivableId: 'r2', status: 'Em análise' }], 'r1')).toBe(false); });
});

describe('Modalidades escolhidas pelo administrador', () => {
 it('calcula taxa mensal proporcional ao prazo e à base configurada', () => { expect(simulateMonthly(1000, 2, 15, 30)).toEqual({ nominal: 1000, cost: 10, net: 990 }); expect(simulateMonthly(1000, 2, 31, 31).cost).toBe(20); });
 it('rejeita prazo ou base inválidos', () => { expect(() => simulateMonthly(1000, 2, -1, 30)).toThrow(); expect(() => simulateMonthly(1000, 2, 15, 0)).toThrow(); });
 it('usa valores da proposta externa sem recalcular a taxa', () => expect(parseExternalQuote('{"custo":25,"valor_liquido":975}',1000)).toEqual({ nominal:1000,cost:25,net:975 }));
 it('rejeita propostas inconsistentes', () => { expect(() => parseExternalQuote('{"custo":25,"valor_liquido":900}',1000)).toThrow(); expect(() => parseExternalQuote('null',1000)).toThrow(); });
});
