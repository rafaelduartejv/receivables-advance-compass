import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { FileText, CreditCard, RefreshCw, Plus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PageHeading, useWorkspace } from '@/components/platform/workspace';
import { pageHead } from '@/lib/demo';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  getBankAccounts, createBankAccount, deleteBankAccount,
  getKYCDocuments, uploadKYCDocument, deleteKYCDocument,
  type BankAccount, type KYCDocument,
} from '@/lib/auth';

export const Route = createFileRoute('/cadastro-conta')({
  head: () => pageHead('Cadastro de conta e documentos'),
  component: CadastroConta,
});

function CadastroConta() {
  const { user, notify } = useWorkspace();
  const uid = user?.id;

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [documents, setDocuments] = useState<KYCDocument[]>([]);

  // Conta bancária form
  const [openAccount, setOpenAccount] = useState(false);
  const [accData, setAccData] = useState({
    bankName: '', bankCode: '', agency: '', account: '', accountDigit: '',
    accountType: 'conta_corrente' as 'conta_corrente' | 'conta_poupanca',
    pixKey: '', pixKeyType: '' as 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | '',
  });

  // Documento form
  const [openDoc, setOpenDoc] = useState(false);
  const [docType, setDocType] = useState<KYCDocument['type']>('rg');
  const [docFile, setDocFile] = useState<File | null>(null);

  const load = () => {
    if (!uid) return;
    setAccounts(getBankAccounts(uid));
    setDocuments(getKYCDocuments(uid));
  };

  function handleCreateAccount() {
    if (!uid) return;
    if (!accData.bankName || !accData.bankCode || !accData.agency || !accData.account || !accData.accountDigit) {
      notify('Preencha todos os campos obrigatórios.');
      return;
    }
    const ba = createBankAccount(uid, {
      bankName: accData.bankName,
      bankCode: accData.bankCode,
      agency: accData.agency,
      account: accData.account,
      accountDigit: accData.accountDigit,
      accountType: accData.accountType,
      pixKey: accData.pixKey || undefined,
      pixKeyType: accData.pixKeyType || undefined,
    });
    notify('Conta bancária cadastrada com sucesso.');
    setOpenAccount(false);
    setAccData({ bankName: '', bankCode: '', agency: '', account: '', accountDigit: '', accountType: 'conta_corrente', pixKey: '', pixKeyType: '' });
    load();
  }

  function handleDeleteAccount(id: string) {
    if (!confirm('Excluir esta conta bancária?')) return;
    deleteBankAccount(id);
    notify('Conta bancária excluída.');
    load();
  }

  function handleUploadDocument() {
    if (!uid || !docFile) return;
    const fileUrl = URL.createObjectURL(docFile);
    uploadKYCDocument(uid, {
      type: docType,
      fileName: docFile.name,
      fileUrl,
    });
    notify('Documento enviado com sucesso.');
    setOpenDoc(false);
    setDocFile(null);
    load();
  }

  function handleDeleteDocument(id: string) {
    if (!confirm('Excluir este documento?')) return;
    deleteKYCDocument(id);
    notify('Documento excluído.');
    load();
  }

  return (
    <>
      <PageHeading
        title="Cadastro de conta e documentos"
        subtitle="Configure sua conta bancária para recebimento de antecipações e envie os documentos KYC."
      />

      {/* Seção: Contas bancárias */}
      <section className="panel">
        <div className="panel-heading">
          <h2>Conta bancária para recebimento</h2>
          <button className="btn primary" onClick={() => setOpenAccount(true)}>
            <Plus size={16} /> Adicionar conta
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Banco</th>
                <th>Agência / Conta</th>
                <th>Tipo</th>
                <th>Pix</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {accounts.length > 0 ? accounts.map(ba => (
                <tr key={ba.id}>
                  <td>{ba.bankName}</td>
                  <td>{ba.agency} / {ba.account}-{ba.accountDigit}</td>
                  <td>{ba.accountType === 'conta_corrente' ? 'Corrente' : 'Poupança'}</td>
                  <td>{ba.pixKey || '—'}</td>
                  <td><span className="status success">Ativa</span></td>
                  <td>
                    <button className="btn" onClick={() => handleDeleteAccount(ba.id)}>Excluir</button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="empty">Nenhuma conta bancária cadastrada.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Seção: Documentos KYC */}
      <section className="panel">
        <div className="panel-heading">
          <h2>Documentos (KYC / Cadastro)</h2>
          <button className="btn primary" onClick={() => setOpenDoc(true)}>
            <Plus size={16} /> Enviar documento
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Arquivo</th>
                <th>Status</th>
                <th>Enviado em</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {documents.length > 0 ? documents.map(doc => (
                <tr key={doc.id}>
                  <td>
                    <span className={`badge badge-${doc.type}`}>{doc.type.replace('_', ' ').toUpperCase()}</span>
                  </td>
                  <td>{doc.fileName}</td>
                  <td>
                    <span className={`status ${doc.status === 'aprovado' ? 'success' : doc.status === 'rejeitado' ? 'warning' : 'neutral'}`}>
                      {doc.status === 'pendente' ? 'Pendente' : doc.status === 'aprovado' ? 'Aprovado' : 'Rejeitado'}
                    </span>
                  </td>
                  <td>{new Date(doc.uploadedAt).toLocaleDateString('pt-BR')}</td>
                  <td>
                    <button className="btn" onClick={() => handleDeleteDocument(doc.id)}>Excluir</button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={5} className="empty">Nenhum documento enviado.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Nova conta bancária */}
      <Dialog open={openAccount} onOpenChange={setOpenAccount}>
        <DialogContent>
          <DialogTitle>Nova conta bancária</DialogTitle>
          <DialogDescription>Informe os dados da conta para recebimento de antecipações.</DialogDescription>
          <div className="form-grid">
            <div className="field">
              <Label>Banco</Label>
              <Input value={accData.bankName} onChange={e => setAccData({ ...accData, bankName: e.target.value })} placeholder="Ex: Itaú" />
            </div>
            <div className="field">
              <Label>Código do banco</Label>
              <Input value={accData.bankCode} onChange={e => setAccData({ ...accData, bankCode: e.target.value })} placeholder="Ex: 341" />
            </div>
            <div className="field">
              <Label>Agência</Label>
              <Input value={accData.agency} onChange={e => setAccData({ ...accData, agency: e.target.value })} />
            </div>
            <div className="field">
              <Label>Conta</Label>
              <Input value={accData.account} onChange={e => setAccData({ ...accData, account: e.target.value })} />
            </div>
            <div className="field">
              <Label>Dígito</Label>
              <Input value={accData.accountDigit} onChange={e => setAccData({ ...accData, accountDigit: e.target.value })} />
            </div>
            <div className="field">
              <Label>Tipo</Label>
              <Select value={accData.accountType} onValueChange={v => setAccData({ ...accData, accountType: v as 'conta_corrente' | 'conta_poupanca' })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="conta_corrente">Conta corrente</SelectItem>
                  <SelectItem value="conta_poupanca">Conta poupança</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="field">
              <Label>Chave Pix (opcional)</Label>
              <Input value={accData.pixKey} onChange={e => setAccData({ ...accData, pixKey: e.target.value })} placeholder="CPF/CNPJ/email/telefone" />
            </div>
            <div className="field">
              <Label>Tipo da chave Pix</Label>
              <Select value={accData.pixKeyType as 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | ''} onValueChange={v => setAccData({ ...accData, pixKeyType: v as 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | '' })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cpf">CPF</SelectItem>
                  <SelectItem value="cnpj">CNPJ</SelectItem>
                  <SelectItem value="email">E-mail</SelectItem>
                  <SelectItem value="telefone">Telefone</SelectItem>
                  <SelectItem value="aleatoria">Aleatória</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="form-actions">
            <button className="btn" onClick={() => setOpenAccount(false)}>Cancelar</button>
            <button className="btn primary" onClick={handleCreateAccount}>Criar conta</button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Novo documento */}
      <Dialog open={openDoc} onOpenChange={setOpenDoc}>
        <DialogContent>
          <DialogTitle>Enviar documento</DialogTitle>
          <DialogDescription>Anexe o documento necessário para validação do seu cadastro.</DialogDescription>
          <div className="form-grid">
            <div className="field">
              <Label>Tipo de documento</Label>
              <Select value={docType} onValueChange={v => setDocType(v as KYCDocument['type'])}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="rg">RG</SelectItem>
                  <SelectItem value="cpf">CPF</SelectItem>
                  <SelectItem value="cnpj">CNPJ</SelectItem>
                  <SelectItem value="contrato_social">Contrato social</SelectItem>
                  <SelectItem value="comprovante_endereco">Comprovante de endereço</SelectItem>
                  <SelectItem value="identificador_sacado">Identificador de sacado</SelectItem>
                  <SelectItem value="outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="field">
              <Label>Arquivo</Label>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setDocFile(e.target.files?.[0] ?? null)} />
              {docFile && <p className="text-xs">{docFile.name}</p>}
            </div>
          </div>
          <div className="form-actions">
            <button className="btn" onClick={() => setOpenDoc(false)}>Cancelar</button>
            <button className="btn primary" onClick={handleUploadDocument} disabled={!docFile}>Enviar</button>
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}
