import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { LayoutDashboard, ArrowDownLeft, ArrowUpRight, Blocks, Activity, Settings2, ChevronDown, Bell, Search, HelpCircle, ChevronsUpDown, Zap, Plus, X, CheckCircle2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { integrations as initialIntegrations, receivables, money, type Integration } from '@/lib/demo';
import { IntegrationEditor } from './integration-editor';
type Operation = { id: string; company: string; value: number; status: string };
type Context = { services: Integration[]; operations: Operation[]; openIntegration: (service?: Integration) => void; openOperation: () => void; notify: (message: string) => void };
const WorkspaceContext = createContext<Context | null>(null);
export function useWorkspace() { const ctx = useContext(WorkspaceContext); if (!ctx) throw new Error('Workspace indisponível'); return ctx; }
const navigation = [{ to: '/', name: 'Visão geral', icon: LayoutDashboard }, { to: '/recebiveis', name: 'Recebíveis', icon: ArrowDownLeft }, { to: '/antecipacoes', name: 'Fluxiações', icon: ArrowUpRight }, { to: '/integracoes', name: 'Integrações', icon: Blocks }, { to: '/atividade', name: 'Logs de atividade', icon: Activity }] as const;
export function Workspace({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [services, setServices] = useState(initialIntegrations);
  const [operations, setOperations] = useState<Operation[]>([{ id: 'ANT-00042', company: 'Atlas Serviços', value: 18900, status: 'Concluída' }]);
  const [editor, setEditor] = useState<Integration | 'new' | null>(null);
  const [operationOpen, setOperationOpen] = useState(false);
  const [selected, setSelected] = useState('REC-00128');
  const [notice, setNotice] = useState('');
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const current = navigation.find(n => n.to === location.pathname)?.name ?? 'Configurações';
  function addOperation() { const item = receivables.find(r => r.id === selected); if (!item) return; if (operations.some(o => o.company === item.company && o.status !== 'Concluída')) { setNotice('Já existe uma solicitação em análise para este recebível.'); return; } setOperations(prev => [...prev, { id: `ANT-${String(43 + prev.length).padStart(5, '0')}`, company: item.company, value: item.value, status: 'Em análise' }]); setOperationOpen(false); setNotice('Solicitação adicionada à demonstração. Não haverá movimentação financeira.'); }
  return <WorkspaceContext.Provider value={{ services, operations, openIntegration: s => setEditor(s ?? 'new'), openOperation: () => setOperationOpen(true), notify: setNotice }}>
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand"><span className="brand-mark"><Zap size={22} fill="currentColor" /></span>fluxia<span className="brand-dot">.</span></Link>
        <button className="workspace-picker" onClick={() => setNotice('Você está no workspace demonstrativo. A gestão de equipes depende do Lovable Cloud.')}><span className="workspace-icon">A</span><span><strong>Meu workspace</strong><small>Plano profissional</small></span><ChevronsUpDown size={14}/></button>
        <span className="nav-label">PRINCIPAL</span>
        <nav>{navigation.map(n => <Link key={n.to} to={n.to} className={`nav-item ${location.pathname === n.to ? 'active' : ''}`}><n.icon size={18}/>{n.name}{n.to === '/integracoes' && <span className="nav-count">{services.length}</span>}</Link>)}</nav>
        <span className="nav-label management">GERENCIAMENTO</span><Link to="/configuracoes" className={`nav-item ${location.pathname === '/configuracoes' ? 'active' : ''}`}><Settings2 size={18}/>Configurações</Link>
        <div className="sidebar-bottom"><div className="help-card"><span className="help-icon"><HelpCircle size={20}/></span><strong>Precisa de uma mão?</strong><p>Entenda como conectar seus serviços à plataforma.</p><button onClick={() => setNotice('Em Integrações, configure URL e operação, mapeie os campos e teste um exemplo JSON ou XML. Nenhuma chamada externa é feita nesta demonstração.')}>Guia de integrações <ArrowUpRight size={14}/></button></div><button className="user-profile" onClick={() => setNotice('Perfil ilustrativo. O acesso protegido aguarda a ativação do Lovable Cloud.')}><span className="avatar">RF</span><span><strong>Rafael</strong><small>Administrador · Demo</small></span><ChevronsUpDown size={15}/></button></div>
      </aside>
      <div className="main-shell"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{current}</strong></div><div className="topbar-actions"><span className="environment"><i/> Ambiente de demonstração</span><button aria-label="Notificações" onClick={() => setNotice('Não há notificações reais. Os dados desta plataforma são demonstrativos.')}><Bell size={19}/><i className="notification-dot"/></button><span className="topbar-divider"/><span className="avatar small">RF</span></div></header>
      <main>{children}</main><footer className="app-footer"><span>© 2026 Fluxia. Simplifique o seu fluxo de caixa.</span><span><i/> Dados ilustrativos · Alterações temporárias</span></footer></div>
    </div>
    {hydrated && <span data-testid="app-ready" className="sr-only">Aplicação pronta</span>}
    {notice && <div role="status" className="notification"><CheckCircle2 size={20}/><span>{notice}</span><button aria-label="Fechar aviso" onClick={() => setNotice('')}><X size={17}/></button></div>}
    <IntegrationEditor service={editor} onClose={() => setEditor(null)} onSave={s => { setServices(prev => prev.some(x => x.id === s.id) ? prev.map(x => x.id === s.id ? s : x) : [...prev, s]); setEditor(null); setNotice('Configuração aplicada à sessão demonstrativa. Ela será perdida ao recarregar.'); }}/>
    <Dialog open={operationOpen} onOpenChange={setOperationOpen}><DialogContent><DialogTitle>Nova antecipação</DialogTitle><DialogDescription>Registre uma solicitação demonstrativa. Não há taxas definidas nem movimentação de dinheiro.</DialogDescription><label className="field-label">Recebível disponível</label><Select value={selected} onValueChange={setSelected}><SelectTrigger aria-label="Recebível disponível"><SelectValue/></SelectTrigger><SelectContent>{receivables.filter(r => r.status === 'Disponível').map(r => <SelectItem key={r.id} value={r.id}>{r.company} — {money(r.value)}</SelectItem>)}</SelectContent></Select><div className="info-box">A proposta financeira e a execução dependem das regras e dos serviços que você definir.</div><button className="btn primary" onClick={addOperation}>Registrar solicitação <ArrowUpRight size={16}/></button></DialogContent></Dialog>
  </WorkspaceContext.Provider>;
}
export function PageHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) { return <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div><div className="heading-actions">{action}</div></div>; }
export function NewOperationButton() { const { openOperation } = useWorkspace(); return <button className="btn primary" onClick={openOperation}><Plus size={17}/> Nova antecipação</button>; }
export function SearchField({ value, onChange, placeholder = 'Buscar por empresa ou documento...' }: { value: string; onChange: (value: string) => void; placeholder?: string }) { return <div className="search-field"><Search size={16}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)}/></div>; }
export function Status({ value }: { value: string }) { return <span className={`status ${['Disponível','Concluída','Configurado'].includes(value) ? 'success' : value === 'Fluxiado' ? 'neutral' : 'warning'}`}><i/>{value}</span>; }
export function PeriodPicker() { return <Select defaultValue="month"><SelectTrigger className="period-picker" aria-label="Período"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="month">Este mês</SelectItem><SelectItem value="quarter">Este trimestre</SelectItem><SelectItem value="year">Este ano</SelectItem></SelectContent></Select>; }
