import { query } from './db';
import { type User, type Receivable, type Operation } from './schema';

// ============================================
// COMO PONTEAR O CÓDIGO PARA O POSTGRESQL
// ============================================
//
// Este arquivo mostra exemplos de como substituir
// os arrays in-memory por queries SQL.
// Quando estiver pronto, importe estas funções
// em workspace.tsx, demo.ts, chat.ts e reconciliation.ts.
//
// Exemplo de uso:
//   const users = await getAllUsers();
//   const receivable = await getReceivableById('REC-00128');
//   const newOp = await createOperation({...});

// ---------- Usuários ----------

export async function getAllUsers(): Promise<User[]> {
  return query<User>(`SELECT * FROM users ORDER BY created_at DESC`);
}

export async function getUserById(id: string): Promise<User | null> {
  const rows = await query<User>(`SELECT * FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const rows = await query<User>(`SELECT * FROM users WHERE email = $1`, [email]);
  return rows[0] ?? null;
}

export async function createUser(data: {
  email: string;
  password_hash: string;
  name: string;
  role: string;
  document?: string;
  company?: string;
}): Promise<User> {
  const rows = await query<User>(`
    INSERT INTO users (email, password_hash, name, role, document, company)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
  `, [data.email, data.password_hash, data.name, data.role, data.document ?? null, data.company ?? null]);
  return rows[0];
}

// ---------- Recebíveis ----------

export async function getAllReceivables(): Promise<Receivable[]> {
  return query<Receivable>(`SELECT * FROM receivables ORDER BY created_at DESC`);
}

export async function getReceivableById(id: string): Promise<Receivable | null> {
  const rows = await query<Receivable>(`SELECT * FROM receivables WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function getReceivablesByCedenteCnpj(cedenteCnpj: string): Promise<Receivable[]> {
  return query<Receivable>(`
    SELECT * FROM receivables WHERE cedente_cnpj = $1 ORDER BY created_at DESC
  `, [cedenteCnpj]);
}

// ---------- Operações ----------

export async function getAllOperations(): Promise<Operation[]> {
  return query<Operation>(`
    SELECT o.*, r.company as receivable_company
    FROM operations o
    JOIN receivables r ON o.receivable_id = r.id
    ORDER BY o.created_at DESC
  `);
}

export async function createOperation(data: {
  receivable_id: string;
  company: string;
  value: number;
  cost?: number | null;
  net?: number | null;
  rate?: number | null;
  risk_score?: number | null;
  risk_level?: string | null;
  sacado_cnpj?: string | null;
  status: string;
  created_by: string;
}): Promise<Operation> {
  const rows = await query<Operation>(`
    INSERT INTO operations (
      receivable_id, company, value, cost, net, rate,
      risk_score, risk_level, sacado_cnpj, status, created_by
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING *
  `, [
    data.receivable_id,
    data.company,
    data.value,
    data.cost ?? null,
    data.net ?? null,
    data.rate ?? null,
    data.risk_score ?? null,
    data.risk_level ?? null,
    data.sacado_cnpj ?? null,
    data.status,
    data.created_by,
  ]);
  return rows[0];
}

export async function getOperationsByUser(userId: string): Promise<Operation[]> {
  return query<Operation>(`
    SELECT * FROM operations WHERE created_by = $1 ORDER BY created_at DESC
  `, [userId]);
}

// ---------- Helper para transações ----------

export async function transaction<T>(
  fn: (client: Parameters<typeof getClient>[0]) => Promise<T>
): Promise<T> {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
