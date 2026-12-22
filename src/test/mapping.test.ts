import { describe, expect, it } from 'vitest';
import { mapPayload, buildRequest } from '@/lib/mapping';
describe('Regras de integração', () => {
  it('mapeia JSON recebido e converte valor numérico', () => expect(mapPayload('{"titulo":{"valor":"1250.50"}}', 'REST', [{ source: 'titulo.valor', target: 'valor', transform: 'number' }])).toEqual({ valor: 1250.5 }));
  it('mapeia XML SOAP sem depender do prefixo', () => expect(mapPayload('<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><Resposta><valor>450</valor></Resposta></s:Body></s:Envelope>', 'SOAP', [{ source: 'Envelope.Body.Resposta.valor', target: 'valor', transform: 'number' }])).toEqual({ valor: 450 }));
  it('rejeita campos ausentes e valores inválidos', () => { expect(() => mapPayload('{}', 'REST', [{ source: 'valor', target: 'valor', transform: 'number' }])).toThrow('Campo não encontrado'); expect(() => mapPayload('{"valor":"abc"}', 'REST', [{ source: 'valor', target: 'valor', transform: 'number' }])).toThrow('número válido'); });
  it('remove formatação do documento', () => expect(mapPayload('{"cnpj":"12.345.678/0001-90"}', 'REST', [{ source: 'cnpj', target: 'documento', transform: 'digits' }])).toEqual({ documento: '12345678000190' }));
  it('impede caminhos perigosos', () => expect(() => mapPayload('{}', 'REST', [{ source: '__proto__.x', target: 'x', transform: 'none' }])).toThrow('inválido'));
  it('gera envio JSON sem quebrar aspas', () => expect(JSON.parse(buildRequest('{"cliente":"{{nome}}"}', { nome: 'Uma "empresa"' }, 'REST'))).toEqual({ cliente: 'Uma "empresa"' }));
  it('escapa caracteres no envio SOAP', () => expect(buildRequest('<Pedido><nome>{{nome}}</nome></Pedido>', { nome: 'A & B' }, 'SOAP')).toContain('A &amp; B'));
});
