export type UserRole = 'cedente' | 'sacado' | 'gestor' | 'administrador';

export type User = {
  id: string;
  name: string;
  email: string;
  document: string;
  role: UserRole;
  company?: string | null;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string | null;
};

// Conta bancária para recebimento de antecipação (cedente)
export type BankAccount = {
  id: string;
  userId: string;
  bankName: string;
  bankCode: string;
  agency: string;
  account: string;
  accountDigit: string;
  accountType: 'conta_corrente' | 'conta_poupanca';
  pixKey?: string | null;
  pixKeyType?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | null;
  isActive: boolean;
  createdAt: string;
};

// Documento de KYC / cadastro (cedente e sacado)
export type KYCDocument = {
  id: string;
  userId: string;
  type: 'rg' | 'cpf' | 'cnpj' | 'contrato_social' | 'comprovante_endereco' | 'identificador_sacado' | 'outro';
  fileName: string;
  fileUrl: string; // em memória: data URL ou caminho simulado
  status: 'pendente' | 'aprovado' | 'rejeitado';
  uploadedAt: string;
};

export type Session = {
  user: User;
  token: string;
  expiresAt: string;
};

// Usuários demonstrativos em memória (substituir por banco posteriormente)
const USERS: User[] = [
  {
    id: 'u1',
    name: 'Rafael Administrador',
    email: 'admin@fluxia.demo',
    document: '00.000.000/0001-00',
    role: 'administrador',
    company: 'Fluxia Demo',
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'u2',
    name: 'Horizonte Comércio',
    email: 'contato@horizonte.demo',
    document: '12.345.678/0001-90',
    role: 'cedente',
    company: 'Horizonte Comércio',
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'u3',
    name: 'Comercial Aurora',
    email: 'financeiro@aurora.demo',
    document: '98.765.432/0001-10',
    role: 'sacado',
    company: 'Comercial Aurora',
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'u4',
    name: 'Gestor Demonstrativo',
    email: 'gestor@fluxia.demo',
    document: '',
    role: 'gestor',
    company: 'Fluxia Demo',
    isActive: true,
    createdAt: new Date().toISOString(),
  },
];

// Senhas demonstrativas (em produção usaria hash bcrypt)
const PASSWORDS: Record<string, string> = {
  u1: 'admin123',
  u2: 'cedente123',
  u3: 'sacado123',
  u4: 'gestor123',
};

let sessions: Session[] = [];
let currentUser: User | null = null;
let currentSession: Session | null = null;
let authListeners: Array<(user: User | null) => void> = [];

// Contas bancárias e documentos KYC em memória (substituir por banco posteriormente)
let bankAccounts: BankAccount[] = [];
let kycDocuments: KYCDocument[] = [];

export function generateToken(): string {
  return `flx_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
}

export function authenticate(email: string, password: string): { user: User; token: string } | null {
  const user = USERS.find(u => u.email.toLowerCase() === email.toLowerCase() && u.isActive);
  if (!user) return null;
  if (PASSWORDS[user.id] !== password) return null;

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  const session: Session = { user, token, expiresAt };
  sessions.push(session);
  currentUser = user;
  currentSession = session;

  const idx = USERS.findIndex(u => u.id === user.id);
  if (idx !== -1) {
    USERS[idx] = { ...USERS[idx], lastLogin: new Date().toISOString() } as User;
  }

  notifyAuthListeners(user);
  return { user, token };
}

export function logout(): void {
  const cs = currentSession;
  if (cs) {
    sessions = sessions.filter(s => s.token !== cs.token);
    currentSession = null;
  }
  const prev = currentUser;
  currentUser = null;
  if (prev) notifyAuthListeners(null);
}

export function getCurrentUser(): User | null {
  return currentUser;
}

export function getCurrentSession(): Session | null {
  return currentSession;
}

export function validateToken(token: string): User | null {
  const session = sessions.find(s => s.token === token && new Date(s.expiresAt) > new Date());
  if (!session) return null;
  currentUser = session.user;
  currentSession = session;
  return session.user;
}

export function onAuthChange(listener: (user: User | null) => void): () => void {
  authListeners.push(listener);
  return () => {
    authListeners = authListeners.filter(l => l !== listener);
  };
}

function notifyAuthListeners(user: User | null): void {
  for (const listener of authListeners) {
    try { listener(user); } catch { /* ignorar */ }
  }
}

export function getAllUsers(): User[] {
  return [...USERS];
}

export function createUser(data: {
  name: string;
  email: string;
  document: string;
  role: UserRole;
  company?: string | null;
  password: string;
}): User {
  if (USERS.some(u => u.email.toLowerCase() === data.email.toLowerCase())) {
    throw new Error('E-mail já cadastrado.');
  }
  const id = `u-${Date.now()}`;
  const user: User = {
    id,
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    document: data.document.trim(),
    role: data.role,
    company: data.company ?? null,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  USERS.push(user);
  PASSWORDS[id] = data.password;
  return user;
}

export function updateUser(
  id: string,
  updates: Partial<Pick<User, 'name' | 'company' | 'isActive' | 'role'>>,
): User | null {
  const idx = USERS.findIndex(u => u.id === id);
  if (idx === -1) return null;
  USERS[idx] = { ...USERS[idx], ...updates } as User;
  if (currentUser?.id === id) {
    currentUser = USERS[idx];
    notifyAuthListeners(currentUser);
  }
  return USERS[idx];
}

export function hasRole(user: User | null, allowedRoles: UserRole[]): boolean {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

export function isAdmin(user: User | null): boolean {
  return hasRole(user, ['administrador']);
}

export function isGestorOrAdmin(user: User | null): boolean {
  return hasRole(user, ['gestor', 'administrador']);
}

export function canManageUsers(user: User | null): boolean {
  return hasRole(user, ['administrador']);
}

export function canViewAllOperations(user: User | null): boolean {
  return hasRole(user, ['gestor', 'administrador']);
}

// ---------- Contas bancárias (cedente) ----------

export function getBankAccounts(userId: string): BankAccount[] {
  return bankAccounts.filter(ba => ba.userId === userId);
}

export function getBankAccountById(id: string): BankAccount | null {
  return bankAccounts.find(ba => ba.id === id) ?? null;
}

export function createBankAccount(userId: string, data: {
  bankName: string;
  bankCode: string;
  agency: string;
  account: string;
  accountDigit: string;
  accountType: 'conta_corrente' | 'conta_poupanca';
  pixKey?: string | null;
  pixKeyType?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria' | null;
}): BankAccount {
  const id = `ba-${Date.now()}`;
  const ba: BankAccount = {
    id,
    userId,
    bankName: data.bankName.trim(),
    bankCode: data.bankCode.trim(),
    agency: data.agency.trim(),
    account: data.account.trim(),
    accountDigit: data.accountDigit.trim(),
    accountType: data.accountType,
    pixKey: data.pixKey ?? null,
    pixKeyType: data.pixKeyType ?? null,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  bankAccounts.push(ba);
  return ba;
}

export function updateBankAccount(id: string, updates: Partial<BankAccount>): BankAccount | null {
  const idx = bankAccounts.findIndex(ba => ba.id === id);
  if (idx === -1) return null;
  bankAccounts[idx] = { ...bankAccounts[idx], ...updates } as BankAccount;
  return bankAccounts[idx];
}

export function deleteBankAccount(id: string): boolean {
  const idx = bankAccounts.findIndex(ba => ba.id === id);
  if (idx === -1) return false;
  bankAccounts.splice(idx, 1);
  return true;
}

export function setDefaultBankAccount(userId: string, accountId: string): void {
  // Em produção, haveria um campo isDefault; aqui apenas garantimos que existe
  const ba = bankAccounts.find(ba => ba.userId === userId && ba.id === accountId);
  if (!ba) return;
}

// ---------- Documentos KYC (cedente e sacado) ----------

export function getKYCDocuments(userId: string): KYCDocument[] {
  return kycDocuments.filter(doc => doc.userId === userId);
}

export function getKYCDocumentById(id: string): KYCDocument | null {
  return kycDocuments.find(doc => doc.id === id) ?? null;
}

export function uploadKYCDocument(userId: string, data: {
  type: KYCDocument['type'];
  fileName: string;
  fileUrl: string;
}): KYCDocument {
  const id = `kyc-${Date.now()}`;
  const doc: KYCDocument = {
    id,
    userId,
    type: data.type,
    fileName: data.fileName,
    fileUrl: data.fileUrl,
    status: 'pendente',
    uploadedAt: new Date().toISOString(),
  };
  kycDocuments.push(doc);
  return doc;
}

export function updateKYCDocumentStatus(id: string, status: KYCDocument['status']): KYCDocument | null {
  const idx = kycDocuments.findIndex(doc => doc.id === id);
  if (idx === -1) return null;
  kycDocuments[idx] = { ...kycDocuments[idx], status } as KYCDocument;
  return kycDocuments[idx];
}

export function deleteKYCDocument(id: string): boolean {
  const idx = kycDocuments.findIndex(doc => doc.id === id);
  if (idx === -1) return false;
  kycDocuments.splice(idx, 1);
  return true;
}