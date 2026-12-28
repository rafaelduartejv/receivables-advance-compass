export const money = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
export const receivables = [
  { id: 'REC-00128', company: 'Horizonte Comércio', initials: 'HC', cedenteCnpj: '12.345.678/0001-90', sacadoCnpj: '98.765.432/0001-10', document: '12.345.678/0001-90', value: 48500, due: '28 dez, 2026', source: 'ERP Omie', status: 'Disponível' },
  { id: 'REC-00127', company: 'Vértice Tecnologia', initials: 'VT', cedenteCnpj: '23.456.789/0001-01', sacadoCnpj: '45.678.901/0001-23', document: '23.456.789/0001-01', value: 32800, due: '30 dez, 2026', source: 'API Financeira', status: 'Em análise' },
  { id: 'REC-00126', company: 'Nova Era Distribuidora', initials: 'NE', cedenteCnpj: '34.567.890/0001-12', sacadoCnpj: '56.789.012/0001-34', document: '34.567.890/0001-12', value: 76250, due: '04 jan, 2027', source: 'ERP Omie', status: 'Disponível' },
  { id: 'REC-00125', company: 'Atlas Serviços', initials: 'AS', cedenteCnpj: '45.678.901/0001-23', sacadoCnpj: '12.345.678/0001-90', document: '45.678.901/0001-23', value: 18900, due: '06 jan, 2027', source: 'Banco Parceiro', status: 'Antecipado' },
  { id: 'REC-00124', company: 'Essenza Alimentos', initials: 'EA', cedenteCnpj: '56.789.012/0001-34', sacadoCnpj: '23.456.789/0001-01', document: '56.789.012/0001-34', value: 54300, due: '08 jan, 2027', source: 'API Financeira', status: 'Disponível' },
];
export type IntegrationFlow = 'recebiveis' | 'liquidacao' | 'documentos' | 'bpo';

export type Integration = { id: string; name: string; protocol: string; description: string; status: string; endpoint: string; operation: string; flow?: IntegrationFlow; mappings?: import("./mapping").Mapping[]; sample?: string; template?: string; headers?: Record<string, string>; authType?: 'none' | 'bearer' | 'basic'; authValue?: string };
export const integrations: Integration[] = [
  { id: 'omie', name: 'ERP Omie', protocol: 'REST', description: 'Importação de contas a receber', status: 'Configurado', endpoint: 'https://exemplo.invalid/api/recebiveis', operation: 'GET', flow: 'recebiveis' },
  { id: 'bank', name: 'Banco Parceiro', protocol: 'SOAP', description: 'Consulta e envio de recebíveis', status: 'Configurado', endpoint: 'https://exemplo.invalid/RecebiveisService', operation: 'ConsultarRecebiveis', flow: 'recebiveis' },
  { id: 'finance', name: 'API Financeira', protocol: 'REST', description: 'Consulta de títulos e liquidações', status: 'Revisar', endpoint: 'https://exemplo.invalid/api/titulos', operation: 'POST', flow: 'liquidacao' },
  { id: 'bpo-docs', name: 'BPO Análise Documental', protocol: 'REST', description: 'Recebimento e envio de documentos para análise do BPO', status: 'Configurado', endpoint: 'https://exemplo.invalid/bpo/documentos', operation: 'POST', flow: 'bpo' },
  { id: 'bpo-liquidacao', name: 'BPO Liquidação', protocol: 'SOAP', description: 'Envio de comprovantes de liquidação para análise do BPO', status: 'Configurado', endpoint: 'https://exemplo.invalid/bpo/liquidacao', operation: 'EnviarComprovante', flow: 'liquidacao' },
];
export function pageHead(title: string) { const description = 'Gestão de antecipações de recebíveis e configuração de integrações SOAP e REST.'; return { meta: [{ title: `${title} | Fluxia` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} | Fluxia` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }; }
