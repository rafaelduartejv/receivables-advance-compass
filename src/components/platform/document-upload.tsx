import { useState } from 'react';
import { Upload, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspace } from './workspace';

const documentTypes = [
  { value: 'cnpj', label: 'CNPJ' },
  { value: 'contrato_social', label: 'Contrato Social' },
  { value: 'comprovante_endereco', label: 'Comprovante de Endereço' },
  { value: 'identificador_sacado', label: 'Identificador do Sacado' },
  { value: 'outro', label: 'Outro' },
] as const;

export function DocumentUpload({ receivableId }: { receivableId: string }) {
  const { user, uploadDocument: uploadDoc, documents, getDocumentsByReceivable, notify } = useWorkspace();
  const [file, setFile] = useState<File | null>(null);
  const [tipo, setTipo] = useState<'cnpj' | 'contrato_social' | 'comprovante_endereco' | 'identificador_sacado' | 'outro'>('outro');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const docs = getDocumentsByReceivable(receivableId);

  async function handleUpload() {
    if (!user) { setError('Faça login para enviar documentos.'); return; }
    if (!file) { setError('Selecione um arquivo.'); return; }
    setUploading(true);
    setError('');
    try {
      const fileUrl = URL.createObjectURL(file);
      const doc = uploadDoc({
        receivableId,
        sacadoCnpj: user.document || '',
        tipo,
        fileName: file.name,
        fileUrl,
        status: 'pendente',
      });
      if (doc) {
        setFile(null);
        setTipo('outro');
        notify(`Documento "${doc.fileName}" enviado com sucesso.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao enviar documento.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="panel">
      <div className="panel-heading">
        <h2>Documentos do recebível</h2>
        <span className="count-bubble">{docs.length}</span>
      </div>
      <div className="document-form">
        <Label>Tipo de documento</Label>
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger aria-label="Tipo de documento"><SelectValue /></SelectTrigger>
          <SelectContent>
            {documentTypes.map(t => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10 }}>
          <label className="document-picker">
            <Upload size={16} className="mr-2" />
            Anexar NF-e / documento
            <input type="file" accept=".pdf,.xml,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files?.[0] ?? null)} style={{ display: 'none' }} />
          </label>
          {file && <span className="selected-file">{file.name}</span>}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button onClick={handleUpload} disabled={uploading || !file} className="w-full">
          {uploading && <CheckCircle2 size={14} className="mr-2 animate-spin" />}
          Enviar documento
        </Button>
      </div>
      <div className="document-list">
        <h3>Documentos enviados</h3>
        <table>
          <thead>
            <tr><th>ARQUIVO</th><th>TIPO</th><th>STATUS</th><th>DATA</th></tr>
          </thead>
          <tbody>
            {docs.map(d => (
              <tr key={d.id}>
                <td>{d.fileName}</td>
                <td>{d.tipo}</td>
                <td><span className={`status ${d.status}`}>{d.status}</span></td>
                <td>{new Date(d.uploadedAt).toLocaleDateString('pt-BR')}</td>
              </tr>
            ))}
            {!docs.length && <tr><td colSpan={4} className="empty-row">Nenhum documento enviado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
