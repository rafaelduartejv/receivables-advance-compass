import { createFileRoute } from '@tanstack/react-router';
import { ReceivablesTable } from '@/components/platform/dashboard';
import { PageHeading, NewOperationButton } from '@/components/platform/workspace';
import { pageHead } from '@/lib/demo';
export const Route = createFileRoute('/recebiveis')({ head: () => pageHead('Recebíveis'), component: Receivables });
function Receivables() { return <><PageHeading title="Sua carteira de recebíveis" subtitle="Organize os títulos, consulte vencimentos e encontre oportunidades." action={<NewOperationButton/>}/><ReceivablesTable/></>; }
