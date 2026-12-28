import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  Blocks,
  ChevronRight,
  ArrowRight,
  CalendarDays,
  MoreHorizontal,
  SlidersHorizontal,
  CircleCheck,
  RefreshCw,
  Plus,
  TrendingUp,
  DollarSign,
  Clock,
  Loader2,
} from 'lucide-react';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { PageHeading, NewOperationButton, SearchField, Status, useWorkspace } from './workspace';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { money, receivables } from '@/lib/demo';
import { EmptyState, LoadingSpinner, Skeleton, LoadingButton } from '@/components/platform/ux';
import type { Operation } from './workspace';

const COLORS = ['#14B8A6', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6'];

function currency(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}

export function Dashboard() {
  const {
    services,
    openIntegration,
    notify,
    operations: allOperations,
    payments: allPayments,
    user,
  } = useWorkspace();
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month');

  const operations = useMemo(() => {
    if (!user) return allOperations;
    if (user.role === 'administrador' || user.role === 'gestor') return allOperations;
    if (user.role === 'cedente') return allOperations.filter(o => o.createdBy === user.id);
    return [];
  }, [user, allOperations]);

  const payments = useMemo(() => {
    if (!user) return allPayments;
    if (user.role === 'administrador' || user.role === 'gestor') return allPayments;
    if (user.role === 'cedente') {
      const cedenteOps = operations.filter(o => o.createdBy === user.id);
      const receivableIds = new Set(cedenteOps.map(o => o.receivableId).filter(Boolean));
      return allPayments.filter(p => receivableIds.has(p.receivableId ?? ''));
    }
    return allPayments;
  }, [user, operations, allPayments]);

  const totalReceivables = useMemo(
    () => receivables.reduce((acc, r) => acc + r.value, 0),
    [],
  );
  const availableReceivables = useMemo(
    () => receivables.filter(r => r.status === 'Disponível').reduce((acc, r) => acc + r.value, 0),
    [],
  );
  const advancedTotal = useMemo(
    () => operations.reduce((acc, o) => acc + (o.net ?? 0), 0),
    [operations],
  );
  const liquidatedTotal = useMemo(
    () => payments.filter(p => p.status === 'liquidado').reduce((acc, p) => acc + p.amount, 0),
    [payments],
  );

  const months = useMemo(() => {
    const labels = ['Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return labels.map((label, i) => ({
      name: label,
      recebíveis: Math.round((totalReceivables / 6) * (0.8 + i * 0.08)),
      antecipações: Math.round((advancedTotal / 6) * (0.7 + i * 0.1)),
    }));
  }, [totalReceivables, advancedTotal]);

  const statusDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    operations.forEach(o => {
      counts[o.status] = (counts[o.status] ?? 0) + 1;
    });
    return Object.entries(counts).map(([status, count], i) => ({
      name: status,
      value: count,
      color: COLORS[i % COLORS.length],
    }));
  }, [operations]);

  const canManage = user ? (user.role === 'gestor' || user.role === 'administrador') : false;

  return (
    <>
      <PageHeading
        title="Seu negócio, em movimento."
        subtitle="Acompanhe seus recebíveis, antecipações e liquidações em um só lugar."
        action={
          <>
            <Select value={period} onValueChange={setPeriod as (value: string) => void}>
              <SelectTrigger className="period-picker" aria-label="Período do painel">
                <CalendarDays size={15} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Este mês</SelectItem>
                <SelectItem value="quarter">Este trimestre</SelectItem>
                <SelectItem value="year">Este ano</SelectItem>
              </SelectContent>
            </Select>
            <NewOperationButton />
          </>
        }
      />
      <div className="overview-eyebrow">
        <span><i /> VISÃO GERAL DA OPERAÇÃO</span>
        <small>Dados demonstrativos · Atualizado em tempo real</small>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Total em recebíveis"
          value={currency(totalReceivables)}
          icon={<Wallet size={19} />}
          change="+12,8%"
          detail="em relação ao período anterior"
        />
        <StatCard
          title="Disponível para antecipar"
          value={currency(availableReceivables)}
          icon={<ArrowDownLeft size={19} />}
          detail={`${receivables.filter(r => r.status === 'Disponível').length} títulos elegíveis`}
          featured
        />
        <StatCard
          title="Antecipado no período"
          value={currency(advancedTotal)}
          icon={<TrendingUp size={19} />}
          change="+8,2%"
          detail={`${operations.length} operações registradas`}
        />
        <StatCard
          title="Liquidado via Pix"
          value={currency(liquidatedTotal)}
          icon={<DollarSign size={19} />}
          detail="Liquidações conciliadas"
        />
        <StatCard
          title="Integrações configuradas"
          value={String(services.length).padStart(2, '0')}
          icon={<Blocks size={19} />}
          detail="Serviços em modo demonstrativo"
          integrations
        />
      </div>

      <div className="middle-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>
                Fluxo de recebíveis <span className="subtle-badge">{period === 'month' ? 'DEZEMBRO' : period === 'quarter' ? '4º TRIMESTRE' : '2026'}</span>
              </h2>
              <p>A evolução do seu capital, dia após dia.</p>
            </div>
            <button className="icon-button" aria-label="Detalhes do gráfico" onClick={() => notify('Detalhes do gráfico de fluxo de recebíveis.')}>
              <MoreHorizontal size={20} />
            </button>
          </div>
          <div className="chart-legend">
            <span><i className="legend-receivable" /> Recebíveis</span>
            <span><i className="legend-advance" /> Antecipações</span>
          </div>
          <div className="chart recharts-wrap">
            <ResponsiveContainer width="100%" height={215}>
              <LineChart data={months}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="recebíveis" stroke="var(--primary)" strokeWidth={2.8} dot={false} name="Recebíveis" />
                <Line type="monotone" dataKey="antecipações" stroke="var(--chart-secondary)" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Antecipações" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-footer">
            <span><span className="green-dot" /> Seu fluxo de caixa está crescendo</span>
            <Link to="/recebiveis">Ver recebíveis <ArrowUpRight size={14} /></Link>
          </div>
        </section>

        <section className="panel connected-panel">
          <div className="panel-heading">
            <div>
              <h2>Status das operações</h2>
              <p>Distribuição das solicitações de antecipação.</p>
            </div>
            <span className="count-bubble">{operations.length}</span>
          </div>
          <div className="chart recharts-wrap pie-wrap">
            {statusDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    fill="#8884d8"
                    labelLine={false}
                  >
                    {statusDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                    <Tooltip />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={<Clock size={48} />}
                title="Nenhuma operação registrada ainda"
                subtitle="Use a carteira para simular e solicitar a antecipação de um recebível."
                action={<Link to="/recebiveis" className="btn btn-primary">Ir para recebíveis</Link>}
              />
            )}
          </div>
          <div className="chart-footer">
            <span>{canManage ? 'Gestores veem todas as operações' : 'Cedentes veem apenas as próprias'}</span>
            <Link to="/antecipacoes">Gerenciar antecipações <ArrowRight size={14} /></Link>
          </div>
        </section>
      </div>

      <ReceivablesTable compact user={user} />

      <div className="bottom-banner">
        <span className="banner-icon"><Blocks size={24} /></span>
        <div>
          <h3>Seus sistemas. Uma única plataforma.</h3>
          <p>Conecte serviços SOAP e REST e transforme dados em oportunidades.</p>
        </div>
        <button onClick={() => openIntegration()} className="btn">
          Adicionar integração <PlusIcon />
        </button>
      </div>
    </>
  );
}

function PlusIcon() {
  return <span className="plus-icon">+</span>;
}

function StatCard({ title, value, icon, change, detail, featured, integrations }: {
  title: string;
  value: string;
  icon: React.ReactNode;
  change?: string;
  detail: string;
  featured?: boolean;
  integrations?: boolean;
}) {
  return (
    <div className={`stat-card ${featured ? 'featured' : ''}`}>
      <div className="stat-top">
        <span>{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <div className="stat-detail">
        {change && <span className="change"><ArrowUpRight size={12} /> {change}</span>}
        {integrations && <i className="green-dot" />}
        <span>{detail}</span>
      </div>
      {featured && <div className="stat-progress"><span /></div>}
    </div>
  );
}

export function ReceivablesTable({ compact = false, onAnalyze, user }: {
  compact?: boolean;
  onAnalyze?: (id: string, value: number, due: string, cnpj: string, sacadoCnpj?: string) => void;
  user?: any;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const { notify, analyzeRisk } = useWorkspace();
  const rows = receivables.filter(
    r =>
      `${r.company} ${r.document} ${r.id}`.toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'all' || r.status === filter),
  );

  if (rows.length === 0) {
    return (
      <section className="panel receivables-panel">
        <div className="panel-heading">
          <div>
            <h2>{compact ? 'Recebíveis recentes' : 'Todos os recebíveis'}</h2>
            <p>Nenhum recebível encontrado para essa busca.</p>
          </div>
        </div>
        <EmptyState
          icon={<SearchField /> as unknown as React.ReactNode}
          title="Nenhum recebível encontrado"
          subtitle="Tente ajustar os filtros de busca ou status."
        />
      </section>
    );
  }

  return (
    <section className="panel receivables-panel">
      <div className="panel-heading">
        <div>
          <h2>
            {compact ? 'Recebíveis recentes' : 'Todos os recebíveis'}
            <span className="count-bubble">{receivables.length}</span>
          </h2>
          <p>{compact ? 'As últimas entradas na sua carteira.' : 'Consulte os títulos e sua disponibilidade.'}</p>
        </div>
        {compact && <Link to="/recebiveis" className="text-link">Ver todos <ArrowRight size={15} /></Link>}
      </div>
      <div className="table-toolbar">
        <SearchField value={query} onChange={setQuery} />
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="filter-picker" aria-label="Filtrar recebíveis">
            <SlidersHorizontal size={15} />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {['Disponível', 'Em análise', 'Antecipado'].map(s => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>CEDENTE</th>
              <th>VALOR DO RECEBÍVEL</th>
              <th>VENCIMENTO</th>
              <th>ORIGEM</th>
              <th>STATUS</th>
              <th>AÇÕES</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td>
                  <div className="company-cell">
                    <span className={`company-avatar ${r.initials.toLowerCase()}`}>{r.initials}</span>
                    <span>
                      <strong>{r.company}</strong>
                      <small>{r.document}</small>
                    </span>
                  </div>
                </td>
                <td className="value-cell">{money(r.value)}</td>
                <td>{r.due}</td>
                <td>
                  <span className="source-cell"><i /> {r.source}</span>
                </td>
                <td><Status value={r.status} /></td>
                <td>
                  <div className="action-buttons">
                    <button
                      className="icon-button"
                      aria-label={`Analisar risco de ${r.company}`}
                      onClick={() => {
                        const risk = analyzeRisk?.(r.id, r.value, r.due, r.sacadoCnpj ?? r.document);
                        if (risk) {
                          notify(
                            `Análise de risco para ${r.id}: ${risk.riskScore.level} (score ${risk.riskScore.score}). Taxa sugerida: ${risk.suggestedRate}% a.m.`,
                          );
                        }
                      }}
                    >
                      <RefreshCw size={17} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Detalhes de ${r.company}`}
                      onClick={() =>
                        notify(
                          `${r.id} · ${r.company} · ${money(r.value)} · ${r.status}. Registro ilustrativo.`,
                        )
                      }
                    >
                      <ArrowUpRight size={17} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-footer">
          <span>Mostrando {rows.length} de {receivables.length} recebíveis</span>
          <span className="table-security"><RefreshCw size={13} /> Dados de exemplo</span>
        </div>
      </div>
    </section>
  );
}
