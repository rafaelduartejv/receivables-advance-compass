import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Plus, Building2, Users, ShieldCheck, BriefcaseBusiness } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeading, SearchField, useWorkspace } from '@/components/platform/workspace';
import { pageHead } from '@/lib/demo';
import { validateCnpj, formatCnpj } from '@/lib/cnpj';

export const Route = createFileRoute('/cadastros')({
  head: () => pageHead('Cadastros'),
  component: Participants,
});

export type Participant = { id: string; name: string; document: string; role: string; email: string };
const roles = [
  { name: 'Cedente', icon: Building2, description: 'Credor que cede o recebível. A equipe cadastra seus títulos, documentos e solicitações de antecipação.' },
  { name: 'Sacado', icon: Users, description: 'Devedor do título. Seu cadastro vincula obrigações, vencimentos e acompanhamento dos pagamentos.' },
  { name: 'Gestor', icon: BriefcaseBusiness, description: 'Perfil interno proposto para analisar recebíveis, conferir documentos e acompanhar solicitações e limites.' },
  { name: 'Administrador', icon: ShieldCheck, description: 'Perfil interno proposto para gerenciar usuários, integrações e configurações. Não equivale ao administrador de um FIDC.' },
];
function Participants() {
  const { participants, addParticipant, notify } = useWorkspace();
  const [q, setQ] = useState(''); const [filter, setFilter] = useState('all'); const [open, setOpen] = useState(false);
  const [name, setName] = useState(''); const [document, setDocument] = useState(''); const [email, setEmail] = useState('');
  const [role, setRole] = useState('Cedente'); const [error, setError] = useState('');

  const rows = participants.filter(p =>
    (filter === 'all' || p.role === filter) && `${p.name} ${p.document} ${p.email}`.toLowerCase().includes(q.toLowerCase())
  );

  function submit() {
    if (!name.trim()) { setError('Informe o nome ou razão social.'); return; }
    if (['Cedente','Sacado'].includes(role)) {
      const digits = document.replace(/\D/g, '');
      if (!validateCnpj(document)) {
        setError('Informe um CNPJ válido.');
        return;
      }
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Informe um e-mail válido.'); return; }
    addParticipant({ id: `p-${Date.now()}`, name: name.trim(), document: formatCnpj(document), email: email.trim(), role });
    setOpen(false); setName(''); setDocument(''); setEmail(''); setError('');
    notify('Cadastro adicionado à sessão.');
  }

  return (
    <>
      <PageHeading
        title="As pessoas por trás de cada operação."
        subtitle="Organize cedentes, sacados e os perfis da sua equipe interna."
        action={<button className="btn primary" onClick={() => setOpen(true)}><Plus size={17} />Novo cadastro</button>}
      />
      <div className="info-box">Cadastros demonstrativos, armazenados em memória para teste.</div>
      <div className="role-guide">{roles.map(r => (
        <section className="panel role-card" key={r.name}><r.icon size={21} /><h3>{r.name}</h3><p>{r.description}</p></section>
      ))}</div>
      <section className="panel">
        <div className="panel-heading"><h2>Cadastros da operação</h2><span className="count-bubble">{participants.length}</span></div>
        <div className="participants-toolbar">
          <SearchField value={q} onChange={setQ} placeholder="Buscar cadastro..." />
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="filter-picker" aria-label="Filtrar cadastros"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os perfis</SelectItem>
              {roles.map(r => <SelectItem key={r.name} value={r.name}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>NOME / RAZÃO SOCIAL</th><th>DOCUMENTO</th><th>TIPO</th><th>E-MAIL</th><th>AMBIENTE</th></tr></thead>
            <tbody>
              {rows.map(p => (
                <tr key={p.id}>
                  <td className="value-cell">{p.name}</td>
                  <td>{p.document || '—'}</td>
                  <td>{p.role}</td>
                  <td>{p.email || 'Não informado'}</td>
                  <td><span className="status neutral">Demo</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <div className="empty-state">Nenhum cadastro encontrado.</div>}
        </div>
      </section>
      <p className="source-note" style={{ marginTop: 20 }}>
        Referência conceitual: <a href="https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/resolucoes/anexos/100/resol175consolid_Anexo02.pdf" target="_blank" rel="noreferrer">Resolução CVM 175 · Anexo II</a> e <a href="https://conteudo.cvm.gov.br/export/sites/cvm/legislacao/oficios-circulares/sse1/anexos/oc-sse-0823.pdf" target="_blank" rel="noreferrer">Ofício-Circular CVM 8/2023</a>.
      </p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Novo cadastro</DialogTitle>
          <DialogDescription>Use dados fictícios. Este cadastro será perdido ao recarregar.</DialogDescription>
          <div className="participant-form">
            <label>Tipo de cadastro<Select value={role} onValueChange={setRole}>
              <SelectTrigger aria-label="Tipo de cadastro"><SelectValue /></SelectTrigger>
              <SelectContent>{roles.map(r => <SelectItem key={r.name} value={r.name}>{r.name}</SelectItem>)}</SelectContent>
            </Select></label>
            <label>Nome ou razão social<input value={name} maxLength={120} onChange={e => setName(e.target.value)} /></label>
            <label>CPF / CNPJ<input value={document} maxLength={18} onChange={e => setDocument(e.target.value)} /></label>
            <label>E-mail (opcional)<input type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn primary" onClick={submit}>Adicionar cadastro</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}