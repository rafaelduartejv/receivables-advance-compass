import { createFileRoute } from '@tanstack/react-router';
import { Dashboard } from '@/components/platform/dashboard';
import { pageHead } from '@/lib/demo';

export const Route = createFileRoute('/')({
  head: () => pageHead('Visão geral'),
  component: Dashboard,
});