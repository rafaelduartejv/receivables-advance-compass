import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Plus, Users, Users as UsersIcon, X, CheckCircle2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeading, useWorkspace } from '@/components/platform/workspace';
import { pageHead } from '@/lib/demo';
import type { UserRole } from '@/lib/auth';

export const Route = createFileRoute('/usuarios')({
  head: () => pageHead('Usuários'),
  component: UserManagement,
});

function UserManagement() {
  const { users, createUserWrapper, toggleUserActive, notify, user } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', document: '', role: 'cedente' as UserRole, company: '', password: '' });

  function handleCreate() {
    const u = createUserWrapper(newUser);
    if (u) {
      notify('Usuário criado com sucesso');
      setOpen(false);
      setNewUser({ name: '', email: '', document: '', role: 'cedente' as UserRole, company: '', password: '' });
    } else {
      notify('Erro ao criar usuário');
    }
  }

  return (
    <>
      <PageHeading
        title="Gerenciamento de usuários"
        subtitle="Cadastre e gerencie perfis de acesso à plataforma."
        action={<button className="btn primary" onClick={() => setOpen(true)}><Plus size={17} />Novo usuário</button>}
      />

      <section className="panel">
        <div className="panel-heading">
          <h2>Usuários da plataforma</h2>
          <span className="count-bubble">{users.length}</span>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Email</th>
                <th>Documento</th>
                <th>Papel</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.document || '—'}</td>
                  <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                  <td><span className={`status-badge ${u.isActive ? 'active' : 'inactive'}`}>{u.isActive ? 'Ativo' : 'Inativo'}</span></td>
                  <td><button className="btn" onClick={() => toggleUserActive(u.id)}>{u.isActive ? 'Desativar' : 'Ativar'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Novo usuário</DialogTitle>
          <DialogDescription>Preencha os dados de acesso.</DialogDescription>
          <div className="form-grid">
            <div className="field">
              <label>Nome</label>
              <input value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} />
            </div>
            <div className="field">
              <label>Email</label>
              <input type="email" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} />
            </div>
            <div className="field">
              <label>Documento (CPF/CNPJ)</label>
              <input value={newUser.document} onChange={e => setNewUser({ ...newUser, document: e.target.value })} />
            </div>
            <div className="field">
              <label>Empresa</label>
              <input value={newUser.company} onChange={e => setNewUser({ ...newUser, company: e.target.value })} />
            </div>
            <div className="field">
              <label>Papel</label>
              <Select onValueChange={v => setNewUser({ ...newUser, role: v as UserRole })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cedente">Cedente</SelectItem>
                  <SelectItem value="sacado">Sacado</SelectItem>
                  <SelectItem value="gestor">Gestor</SelectItem>
                  <SelectItem value="administrador">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="field">
              <label>Senha</label>
              <input type="password" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn" onClick={() => setOpen(false)}>Cancelar</button>
            <button className="btn primary" onClick={handleCreate}>Criar</button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}