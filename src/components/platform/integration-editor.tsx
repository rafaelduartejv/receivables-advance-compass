import { useEffect, useState } from 'react';
import { ArrowRight, Plus, Play, Trash2, Code2, Braces, Save, ShieldCheck, Info, FileText, CheckCircle2, Layers, ShieldAlert } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { mapPayload, buildRequest, type Mapping } from '@/lib/mapping';
import type { Integration, IntegrationFlow } from '@/lib/demo';
const jsonSample = '{\n  "recebivel": {\n    "id": "REC-00128",\n    "valor": "48500.00",\n    "vencimento": "2026-12-28",\n    "cnpj": "12.345.678/0001-90"\n  }\n}';
const xmlSample = '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">\n  <soap:Body>\n    <Recebivel>\n      <id>REC-00128</id>\n      <valor>48500.00</valor>\n      <vencimento>2026-12-28</vencimento>\n      <cnpj>12.345.678/0001-90</cnpj>\n    </Recebivel>\n  </soap:Body>\n</soap:Envelope>';
export function IntegrationEditor({ service, onClose, onSave }: { service: Integration | 'new' | null; onClose: () => void; onSave: (s: Integration) => void }) {
  const [name, setName] = useState(''); const [protocol, setProtocol] = useState('REST'); const [url, setUrl] = useState(''); const [operation, setOperation] = useState('GET'); const [flow, setFlow] = useState<IntegrationFlow>('recebiveis'); const [tab, setTab] = useState('entrada'); const [sample, setSample] = useState(jsonSample); const [template, setTemplate] = useState('{"documento": "{{documento}}", "valor": "{{valor}}"}'); const [output, setOutput] = useState(''); const [error, setError] = useState('');
  const [mappings, setMappings] = useState<Mapping[]>([]);
  // Autenticação
  const [authType, setAuthType] = useState<'none' | 'bearer' | 'basic'>('none');
  const [authValue, setAuthValue] = useState('');
  const [headers, setHeaders] = useState<Record<string, string>>({});
  const [headerKey, setHeaderKey] = useState('');
  const [headerValue, setHeaderValue] = useState('');

  function configure(p: string) {
    setProtocol(p);
    setSample(p === 'SOAP' ? xmlSample : jsonSample);
    setOperation(p === 'SOAP' ? 'ConsultarRecebiveis' : 'GET');
    setTemplate(p === 'SOAP' ? '<Pedido><documento>{{documento}}</documento><valor>{{valor}}</valor></Pedido>' : '{"documento": "{{documento}}", "valor": "{{valor}}"}');
    const prefix = p === 'SOAP' ? 'Envelope.Body.Recebivel.' : 'recebivel.';
    setMappings([{ source: prefix + 'id', target: 'id_externo', transform: 'none' }, { source: prefix + 'valor', target: 'valor', transform: 'number' }, { source: prefix + 'vencimento', target: 'vencimento', transform: 'date' }, { source: prefix + 'cnpj', target: 'documento', transform: 'digits' }]);
    setOutput(''); setError('');
  }
  useEffect(() => {
    if (!service) return;
    const existing = service !== 'new' ? service : null;
    setName(existing?.name ?? '');
    setUrl(existing?.endpoint ?? '');
    configure(existing?.protocol ?? 'REST');
    setOperation(existing?.operation ?? 'GET');
    setFlow((existing?.flow ?? 'recebiveis') as IntegrationFlow);
    setAuthType(existing?.authType ?? 'none');
    setAuthValue(existing?.authValue ?? '');
    setHeaders(existing?.headers ?? {});
    if (existing?.mappings) setMappings(existing.mappings);
    if (existing?.sample !== undefined) setSample(existing.sample);
    if (existing?.template !== undefined) setTemplate(existing.template);
    setTab('entrada');
  }, [service]);
  function update(index: number, key: keyof Mapping, value: string) {
    setMappings(prev => prev.map((row, i) => i === index ? { ...row, [key]: value } : row));
    setOutput('');
  }
  function addMappingField() {
    setMappings(prev => [...prev, { source: '', target: '', transform: 'none' }]);
  }
  function test() {
    try {
      setError('');
      setOutput(tab === 'entrada' ? JSON.stringify(mapPayload(sample, protocol, mappings), null, 2) : buildRequest(template, { documento: '12345678000190', valor: '48500.00' }, protocol));
    } catch (e) {
      setOutput(''); setError(e instanceof Error ? e.message : 'Falha no teste.');
    }
  }
  function save() {
    try {
      const endpoint = new URL(url);
      if (endpoint.protocol !== 'https:') throw new Error('Use uma URL HTTPS para o serviço.');
      if (!name.trim() || !operation.trim()) throw new Error('Informe o nome e a operação do serviço.');
      if (!mappings.length) throw new Error('Adicione ao menos um campo para receber dados.');
      mapPayload(sample, protocol, mappings);
      buildRequest(template, { documento: '12345678000190', valor: '48500.00' }, protocol);
      onSave({
        id: service && service !== 'new' ? service.id : `service-${Date.now()}`,
        name: name.trim(),
        protocol,
        flow,
        endpoint: url,
        operation,
        description: 'Mapeamento personalizado de recebíveis',
        status: 'Configurado',
        mappings,
        sample,
        template,
        authType,
        authValue: authValue.trim() || undefined,
        headers: Object.keys(headers).length ? headers : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Revise a configuração.');
    }
  }
  function addHeader() {
    if (!headerKey.trim()) return;
    setHeaders({ ...headers, [headerKey.trim()]: headerValue.trim() });
    setHeaderKey(''); setHeaderValue('');
  }
  function removeHeader(key: string) {
    const { [key]: _, ...rest } = headers;
    setHeaders(rest);
  }
  return (
    <Dialog open={service !== null} onOpenChange={open => !open && onClose()}>
      <DialogContent className="integration-dialog">
        <div className="editor-title">
          <span className="service-icon"><Code2 size={23} /></span>
          <div>
            <DialogTitle>{service === 'new' ? 'Nova integração' : 'Configurar integração'}</DialogTitle>
            <DialogDescription>Defina o serviço, autenticação e como os dados entram e saem da plataforma.</DialogDescription>
          </div>
        </div>
        <div className="editor-fields">
          <label>Nome do serviço<input value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="Ex.: ERP da empresa" /></label>
          <label>Protocolo<Select value={protocol} onValueChange={configure}>
            <SelectTrigger aria-label="Protocolo"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="REST">REST · JSON</SelectItem><SelectItem value="SOAP">SOAP · XML</SelectItem></SelectContent>
          </Select></label>
          <label className="url-field">URL do serviço<input type="url" value={url} maxLength={2000} onChange={e => setUrl(e.target.value)} placeholder="https://seu-servico.com/recebiveis" /></label>
          <label>Fluxo de integração<Select value={flow} onValueChange={v => setFlow(v as IntegrationFlow)}>
            <SelectTrigger aria-label="Fluxo"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="recebiveis"><FileText size={14} /> Recebíveis</SelectItem>
              <SelectItem value="liquidacao"><CheckCircle2 size={14} /> Liquidação</SelectItem>
              <SelectItem value="documentos"><Layers size={14} /> Documentos</SelectItem>
              <SelectItem value="bpo"><ShieldAlert size={14} /> BPO (Análise Documental)</SelectItem>
            </SelectContent>
          </Select></label>
          <label>{protocol === 'SOAP' ? 'Operação / SOAPAction' : 'Método HTTP'}{protocol === 'SOAP' ? <input value={operation} onChange={e => setOperation(e.target.value)} /> : <Select value={operation} onValueChange={setOperation}><SelectTrigger aria-label="Método HTTP"><SelectValue /></SelectTrigger><SelectContent>{['GET', 'POST', 'PUT', 'PATCH'].map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select>}</label>

          <label className="auth-label">Autenticação<Select value={authType} onValueChange={(v: string) => setAuthType(v as 'none' | 'bearer' | 'basic')}>
            <SelectTrigger aria-label="Autenticação"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nenhuma</SelectItem>
              <SelectItem value="bearer">Bearer Token</SelectItem>
              <SelectItem value="basic">Basic Auth</SelectItem>
            </SelectContent>
          </Select></label>
          {authType !== 'none' && (
            <label>Token / Credencial<input type="text" value={authValue} onChange={e => setAuthValue(e.target.value)} placeholder="Ex.: seu_token_aqui" /></label>
          )}
          <div className="custom-headers">
            <label>Cabeçalhos personalizados</label>
            <div className="header-row">
              <input value={headerKey} onChange={e => setHeaderKey(e.target.value)} placeholder="Chave" />
              <input value={headerValue} onChange={e => setHeaderValue(e.target.value)} placeholder="Valor" />
              <button className="btn" onClick={addHeader}><Plus size={14} /></button>
            </div>
            {Object.entries(headers).map(([k, v]) => (
              <div className="header-item" key={k}>
                <span>{k}</span>
                <span>{v}</span>
                <button onClick={() => removeHeader(k)}><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="editor-tabs">
          <button className={tab === 'entrada' ? 'selected' : ''} onClick={() => { setTab('entrada'); setOutput(''); setError(''); }}>Dados recebidos</button>
          <button className={tab === 'saida' ? 'selected' : ''} onClick={() => { setTab('saida'); setOutput(''); setError(''); }}>Dados enviados</button>
        </div>
        {tab === 'entrada' ? (
          <>
            <div className="section-caption"><strong>Mapeamento de campos</strong><span>Origem → campo do recebível</span></div>
            <div className="mapping-head"><span>CAMPO DE ORIGEM</span><span /><span>CAMPO DE DESTINO</span><span>TRATAMENTO</span><span /></div>
            <div className="mapping-rows">
              {mappings.map((row, index) => (
                <div className="mapping-row" key={index}>
                  <input aria-label={`Origem ${index + 1}`} value={row.source} onChange={e => update(index, 'source', e.target.value)} />
                  <ArrowRight size={14} />
                  <input aria-label={`Destino ${index + 1}`} value={row.target} onChange={e => update(index, 'target', e.target.value)} />
                  <Select value={row.transform} onValueChange={v => update(index, 'transform', v)}>
                    <SelectTrigger aria-label={`Tratamento ${index + 1}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Manter valor</SelectItem><SelectItem value="number">Número</SelectItem><SelectItem value="date">Data ISO</SelectItem><SelectItem value="digits">Só números</SelectItem><SelectItem value="uppercase">Maiúsculas</SelectItem>
                    </SelectContent>
                  </Select>
                  <button aria-label={`Excluir campo ${index + 1}`} onClick={() => setMappings(prev => prev.filter((_, i) => i !== index))}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            <button className="text-button add-field" onClick={addMappingField}>Adicionar campo</button>
          </>
        ) : (
          <div className="info-box">Use as variáveis {'{{documento}}'} e {'{{valor}}'} no modelo. O teste usa dados ilustrativos e não envia informações ao serviço.</div>
        )}
        <div className="payload-grid">
          <div>
            <label className="code-label"><Braces size={15} />{tab === 'entrada' ? `Exemplo de resposta · ${protocol === 'SOAP' ? 'XML' : 'JSON'}` : 'Modelo de envio'}</label>
            <textarea aria-label={tab === 'entrada' ? 'Exemplo de resposta' : 'Modelo de envio'} spellCheck={false} value={tab === 'entrada' ? sample : template} onChange={e => { tab === 'entrada' ? setSample(e.target.value) : setTemplate(e.target.value); setOutput(''); }} />
          </div>
          <div>
            <label className="code-label"><ArrowRight size={15} />Resultado do tratamento</label>
            <pre className="result-panel">{output || 'Execute o teste para visualizar\nos dados tratados.'}</pre>
          </div>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="editor-bottom">
          <span><ShieldCheck size={15} />Teste local · Nenhum dado é enviado</span>
          <div>
            <button className="btn" onClick={test}><Play size={15} />Testar mapeamento</button>
            <button className="btn primary" onClick={save}><Save size={15} />Aplicar configuração</button>
          </div>
        </div>
        <p className="demo-note">Demonstração: configurações em memória. Para produção, conecte banco de dados e serviços reais.</p>
      </DialogContent>
    </Dialog>
  );
}