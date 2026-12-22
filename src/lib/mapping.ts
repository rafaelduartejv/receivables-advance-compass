export type Mapping = { source: string; target: string; transform: string };
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
function safePath(path: string) {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
  if (!parts.length || parts.some(p => forbidden.has(p))) throw new Error('Caminho de campo inválido.');
  return parts;
}
export function mapPayload(payload: string, protocol: string, mappings: Mapping[]): Record<string, unknown> {
  let data: unknown;
  if (protocol === 'SOAP') {
    const doc = new DOMParser().parseFromString(payload, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('XML inválido. Confira o conteúdo recebido.');
    const convert = (node: Element): unknown => {
      if (!node.children.length) return node.textContent ?? '';
      const result: Record<string, unknown> = Object.create(null);
      for (const child of Array.from(node.children)) {
        if (forbidden.has(child.localName)) throw new Error('Campo XML inválido.');
        result[child.localName] = convert(child);
      }
      return result;
    };
    data = { [doc.documentElement.localName]: convert(doc.documentElement) };
  } else {
    try { data = JSON.parse(payload); } catch { throw new Error('JSON inválido. Confira o conteúdo recebido.'); }
  }
  const output: Record<string, unknown> = Object.create(null);
  for (const mapping of mappings) {
    const keys = safePath(mapping.source);
    const target = safePath(mapping.target);
    if (target.length !== 1) throw new Error('Use um nome simples para o campo de destino.');
    let value: unknown = data;
    for (const key of keys) {
      if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) throw new Error(`Campo não encontrado: ${mapping.source}`);
      value = (value as Record<string, unknown>)[key];
    }
    if (mapping.transform === 'number') {
      if (typeof value !== 'number' && typeof value !== 'string') throw new Error('O valor deve ser numérico.');
      if (String(value).trim() === '') throw new Error('O valor numérico está vazio.');
      value = Number(value);
      if (!Number.isFinite(value)) throw new Error('O valor não é um número válido.');
    } else if (mapping.transform === 'digits') value = String(value).replace(/\D/g, '');
    else if (mapping.transform === 'uppercase') value = String(value).toUpperCase();
    else if (mapping.transform === 'date') {
      const date = new Date(String(value));
      if (Number.isNaN(date.getTime())) throw new Error('Data inválida.');
      value = date.toISOString().slice(0, 10);
    }
    output[mapping.target] = value;
  }
  return output;
}
export function buildRequest(template: string, values: Record<string, unknown>, protocol: string): string {
  const replace = (text: string) => text.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path: string) => {
    let value: unknown = values;
    for (const key of safePath(path)) {
      if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) throw new Error(`Variável não encontrada: ${path}`);
      value = (value as Record<string, unknown>)[key];
    }
    return String(value);
  });
  if (protocol === 'SOAP') {
    const escaped: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(values)) escaped[key] = String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    const result = buildRequestXml(template, escaped);
    if (new DOMParser().parseFromString(result, 'text/xml').getElementsByTagName('parsererror').length) throw new Error('Modelo XML inválido.');
    return result;
  }
  let parsed: unknown;
  try { parsed = JSON.parse(template); } catch { throw new Error('Modelo JSON inválido.'); }
  const walk = (v: unknown): unknown => typeof v === 'string' ? replace(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
  return JSON.stringify(walk(parsed), null, 2);
}
function buildRequestXml(template: string, values: Record<string, unknown>) {
  return template.replace(/\{\{\s*([\w]+)\s*\}\}/g, (_, key: string) => {
    safePath(key);
    if (!Object.hasOwn(values, key)) throw new Error(`Variável não encontrada: ${key}`);
    return String(values[key]);
  });
}
