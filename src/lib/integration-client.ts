import { mapPayload, buildRequest, type Mapping } from './mapping';

export type Protocol = 'REST' | 'SOAP';

export type IntegrationConfig = {
  id: string;
  name: string;
  protocol: Protocol;
  endpoint: string;
  operation: string;
  mappings?: Mapping[];
  headers?: Record<string, string>;
  authType?: 'none' | 'bearer' | 'basic';
  authValue?: string;
  template?: string;
};

export type IntegrationResult = {
  success: boolean;
  status: number;
  data?: unknown;
  error?: string | null;
  rawResponse?: string;
  mappedData?: Record<string, unknown>;
};

type RequestPayload = Record<string, unknown>;

function buildHeaders(
  config: IntegrationConfig,
  contentType: string
): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': contentType,
    Accept: contentType,
  };
  if (config.headers) {
    for (const [key, value] of Object.entries(config.headers)) {
      headers[key] = value;
    }
  }
  if (config.authType === 'bearer' && config.authValue) {
    headers['Authorization'] = `Bearer ${config.authValue}`;
  }
  if (config.authType === 'basic' && config.authValue) {
    headers['Authorization'] = `Basic ${config.authValue}`;
  }
  return headers;
}

export async function callIntegration(
  config: IntegrationConfig,
  payload?: RequestPayload
): Promise<IntegrationResult> {
  try {
    if (config.protocol === 'SOAP') {
      return await callSoapIntegration(config, payload);
    }
    return await callRestIntegration(config, payload);
  } catch (error) {
    return {
      success: false,
      status: 0,
      error: error instanceof Error ? error.message : 'Erro desconhecido ao chamar serviço.',
    };
  }
}

async function callRestIntegration(
  config: IntegrationConfig,
  payload?: RequestPayload
): Promise<IntegrationResult> {
  const method = (config.operation || 'GET').toUpperCase();
  const headers = buildHeaders(config, 'application/json');

  let body: string | null = null;
  if (method !== 'GET' && method !== 'HEAD' && payload) {
    if (config.template) {
      body = buildRequest(config.template, payload, 'REST');
    } else {
      body = JSON.stringify(payload);
    }
  }

  const response = await fetch(config.endpoint, {
    method,
    headers,
    ...(body ? { body } : {}),
    signal: AbortSignal.timeout(30000),
  });

  const rawResponse = await response.text();
  let data: unknown;
  try {
    data = rawResponse ? JSON.parse(rawResponse) : null;
  } catch {
    data = rawResponse;
  }

  let mappedData: Record<string, unknown> | undefined;
  if (config.mappings && config.mappings.length > 0 && typeof data === 'object' && data !== null) {
    try {
      mappedData = mapPayload(JSON.stringify(data), 'REST', config.mappings);
    } catch {
      mappedData = undefined;
    }
  }

  return {
    success: response.ok,
    status: response.status,
    data,
    rawResponse,
    mappedData,
    error: response.ok ? undefined : `HTTP ${response.status}: ${response.statusText}`,
  };
}

async function callSoapIntegration(
  config: IntegrationConfig,
  payload?: RequestPayload
): Promise<IntegrationResult> {
  const headers = buildHeaders(config, 'text/xml; charset=utf-8');
  (headers as Record<string, string>)['SOAPAction'] = `"${config.operation}"`;

  let body: string;
  if (config.template && payload) {
    body = buildRequest(config.template, payload, 'SOAP');
  } else if (config.template) {
    body = config.template;
  } else {
    // Monta envelope SOAP mínimo a partir do payload
    const xmlPayload = payload ? Object.entries(payload)
      .map(([k, v]) => `<${k}>${escapeXml(String(v))}</${k}>`)
      .join('') : '';
    body = `<?xml version="1.0" encoding="UTF-8"?>\n<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">\n  <soap:Body>\n    <${config.operation}>\n${xmlPayload}\n    </${config.operation}>\n  </soap:Body>\n</soap:Envelope>`;
  }

  const response = await fetch(config.endpoint, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.timeout(30000),
  });

  const rawResponse = await response.text();

  let mappedData: Record<string, unknown> | undefined;
  if (config.mappings && config.mappings.length > 0) {
    try {
      mappedData = mapPayload(rawResponse, 'SOAP', config.mappings);
    } catch {
      mappedData = undefined;
    }
  }

  let data: unknown = rawResponse;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawResponse, 'text/xml');
    if (!doc.getElementsByTagName('parsererror').length) {
      data = xmlToJson(doc.documentElement);
    }
  } catch {
    data = rawResponse;
  }

  return {
    success: response.ok,
    status: response.status,
    data,
    rawResponse,
    mappedData,
    error: response.ok ? undefined : `HTTP ${response.status}: ${response.statusText}`,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xmlToJson(node: Element): Record<string, unknown> {
  const result: Record<string, unknown> = Object.create(null);
  if (node.textContent && !node.children.length) {
    return { value: node.textContent.trim() };
  }
  for (const child of Array.from(node.children)) {
    if (child.children.length) {
      result[child.localName] = xmlToJson(child);
    } else {
      result[child.localName] = child.textContent?.trim() ?? '';
    }
  }
  return result;
}