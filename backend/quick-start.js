#!/usr/bin/env node
/**
 * Quick Start Server - SchoolHub DEMO
 * Servidor completo com dados em memória para desenvolvimento
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'seu-chave-secreta';
const DB_FILE = path.join(__dirname, 'data', 'demo-db.json');
const UPLOADS_DIR = path.join(__dirname, 'data', 'uploads', 'lessons');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Upload de anexos de aula (imagens/documentos até 15MB), gravados em disco
const uploadAttachment = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOADS_DIR),
    filename: (req, file, cb) => {
      const safeName = file.originalname.replace(/[^\w.\-]+/g, '_');
      cb(null, `${uuidv4()}-${safeName}`);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// Storage persistido em arquivo JSON
const defaultDatabase = {
  tenants: [],
  users: [],
  courses: [],
  classes: [],
  students: [],
  enrollments: [],
  staff: [],
  lessons: [],
  attendances: [],
  staffAttendances: [],
  auditLogs: [],
  roles: [],
};

function loadDatabase() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return { ...defaultDatabase, ...JSON.parse(raw) };
  } catch {
    return { ...defaultDatabase };
  }
}

function saveDatabase() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(database, null, 2), 'utf-8');
}

const database = loadDatabase();

// Middlewares
app.use(helmet());
app.use(compression());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '10mb' })); // Permitir fotos base64 até 500KB + JSON overhead
app.use('/uploads', express.static(path.join(__dirname, 'data', 'uploads')));

// Auth middleware
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ status: 'error', message: 'Token inválido' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ status: 'error', message: 'Token expirado' });
  }
};

// Helper para filtrar dados por tenant
const getTenantId = (req) => req.user.tenantId ?? null;

// Helper para filtrar array por tenant (super admin vê tudo, tenant user vê só dele)
const filterByTenant = (array, tenantId) => {
  if (!tenantId) return array; // super admin vê tudo
  return array.filter(item => item.tenant_id === tenantId && !item.deletedAt);
};

// Helper: registra uma entrada de auditoria
const logAudit = (req, { action, entityType, entityId, details }) => {
  let userName = 'Administrador';
  if (!req.user.isSuperAdmin) {
    const actor = database.users.find((u) => u.id === req.user.userId);
    userName = actor?.name ?? req.user.email ?? 'Usuário';
  }

  database.auditLogs.push({
    id: database.auditLogs.length + 1,
    uuid: uuidv4(),
    tenant_id: getTenantId(req),
    userName,
    action,
    entityType,
    entityId: entityId != null ? String(entityId) : null,
    details: details ?? null,
    ipAddress: req.ip || req.socket?.remoteAddress || null,
    createdAt: new Date().toISOString(),
  });
};

// Helper: parser de CSV simples (aceita separador ; ou ,)
const parseCsv = (text) => {
  const clean = text.replace(/^﻿/, ''); // remove BOM do Excel
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { header: [], rows: [] };

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const header = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());
  const rows = lines.slice(1).map((line) => line.split(delimiter).map((c) => c.trim()));
  return { header, rows };
};

// Helper: converte data dd/mm/aaaa (ou aaaa-mm-dd) para ISO (aaaa-mm-dd), validando dia/mês reais
const isRealDate = (year, month, day) => {
  if (month < 1 || month > 12) return false;
  const daysInMonth = new Date(year, month, 0).getDate();
  return day >= 1 && day <= daysInMonth;
};

const parseDateBr = (str) => {
  if (!str) return { value: undefined, valid: true };

  const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    if (!isRealDate(Number(yyyy), Number(mm), Number(dd))) return { value: undefined, valid: false };
    return { value: `${yyyy}-${mm}-${dd}`, valid: true };
  }

  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, yyyy, mm, dd] = isoMatch;
    if (!isRealDate(Number(yyyy), Number(mm), Number(dd))) return { value: undefined, valid: false };
    return { value: str, valid: true };
  }

  return { value: undefined, valid: false };
};

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'SchoolHub Backend Demo' });
});

// ========== AUTH ==========
app.post('/api/v1/auth/login', (req, res) => {
  const { email, password, tenantSlug } = req.body;

  if (email === 'admin@schoolhub.com.br' && password === 'Admin@123456') {
    const payload = { userId: 1, email, isSuperAdmin: true, tenantId: null, tenantSlug: null };
    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
    const refreshToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });

    return res.json({
      status: 'ok',
      data: {
        accessToken,
        refreshToken,
        user: {
          id: 1,
          uuid: 'admin-uuid-001',
          name: 'Administrador',
          email,
          isSuperAdmin: true,
          tenantId: null,
          tenantSlug: null,
        },
      },
    });
  }

  // Login de usuário de uma escola (requer código da escola)
  const trimmedSlug = tenantSlug ? String(tenantSlug).trim() : '';
  if (trimmedSlug) {
    const tenant = database.tenants.find((t) => t.slug === trimmedSlug && !t.deletedAt);
    const user = tenant
      ? database.users.find((u) => u.email === email && u.tenant_id === tenant.uuid && !u.deletedAt)
      : null;

    if (tenant && user && user.password === password) {
      if (user.status !== 'active') {
        return res.status(401).json({ status: 'error', message: 'Usuário inativo ou suspenso' });
      }
      if (tenant.status !== 'active') {
        return res.status(401).json({ status: 'error', message: 'Escola inativa ou suspensa' });
      }

      const payload = {
        userId: user.id,
        email: user.email,
        isSuperAdmin: false,
        tenantId: tenant.uuid,
        tenantSlug: tenant.slug,
      };
      const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
      const refreshToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });

      user.lastLogin = new Date().toISOString();
      saveDatabase();

      return res.json({
        status: 'ok',
        data: {
          accessToken,
          refreshToken,
          user: {
            id: user.id,
            uuid: user.uuid,
            name: user.name,
            email: user.email,
            isSuperAdmin: false,
            tenantId: tenant.uuid,
            tenantSlug: tenant.slug,
          },
        },
      });
    }
  }

  res.status(401).json({ status: 'error', message: 'Credenciais inválidas' });
});

app.post('/api/v1/auth/refresh', (req, res) => {
  const { refreshToken } = req.body;

  try {
    const decoded = jwt.verify(refreshToken, JWT_SECRET);
    const payload = {
      userId: decoded.userId,
      email: decoded.email,
      isSuperAdmin: decoded.isSuperAdmin,
      tenantId: decoded.tenantId ?? null,
      tenantSlug: decoded.tenantSlug ?? null,
    };
    const newAccessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    res.json({
      status: 'ok',
      data: {
        accessToken: newAccessToken,
        refreshToken,
      },
    });
  } catch {
    res.status(401).json({ status: 'error', message: 'Token inválido' });
  }
});

app.get('/api/v1/auth/me', authMiddleware, (req, res) => {
  const tenant = req.user.tenantId
    ? database.tenants.find((t) => t.uuid === req.user.tenantId) ?? null
    : null;

  if (req.user.isSuperAdmin) {
    return res.json({
      status: 'ok',
      data: {
        id: 1,
        uuid: 'admin-uuid-001',
        name: 'Administrador',
        email: req.user.email,
        isSuperAdmin: true,
        tenantId: req.user.tenantId ?? null,
        tenantSlug: req.user.tenantSlug ?? null,
        tenantName: tenant?.name ?? null,
      },
    });
  }

  const user = database.users.find((u) => u.id === req.user.userId && !u.deletedAt);
  if (!user) {
    return res.status(401).json({ status: 'error', message: 'Usuário não encontrado' });
  }

  res.json({
    status: 'ok',
    data: {
      id: user.id,
      uuid: user.uuid,
      name: user.name,
      email: user.email,
      isSuperAdmin: false,
      tenantId: req.user.tenantId ?? null,
      tenantSlug: req.user.tenantSlug ?? null,
      tenantName: tenant?.name ?? null,
      lastLogin: user.lastLogin ?? null,
    },
  });
});

// ========== PERMISSÕES E MENU DO USUÁRIO ==========
// No modo DEMO não há atribuição de papel por usuário (o JWT não carrega role),
// então qualquer usuário autenticado (super admin ou de escola) recebe o conjunto
// completo de permissões dos módulos existentes — equivalente a um perfil "Administrador".
const MENU_GROUPS = [
  {
    moduleName: 'Acadêmico',
    moduleIcon: 'School',
    resources: [
      { code: 'courses', name: 'Cursos' },
      { code: 'classes', name: 'Turmas' },
      { code: 'students', name: 'Alunos' },
      { code: 'lessons', name: 'Aulas' },
      { code: 'attendance', name: 'Lista de Presenças' },
    ],
  },
  {
    moduleName: 'Equipe',
    moduleIcon: 'Build',
    resources: [
      { code: 'staff', name: 'Equipe de Trabalho' },
    ],
  },
  {
    moduleName: 'Administração',
    moduleIcon: 'AdminPanelSettings',
    resources: [
      { code: 'users', name: 'Usuários' },
      { code: 'roles', name: 'Perfis de Acesso' },
      { code: 'audit', name: 'Auditoria' },
    ],
  },
];

app.get('/api/v1/me/permissions', authMiddleware, (req, res) => {
  const actions = ['VIEW', 'CREATE', 'UPDATE', 'DELETE'];
  const permissions = [];
  const menu = [];
  let moduleId = 1;
  let resourceId = 1;

  MENU_GROUPS.forEach((group, moduleOrder) => {
    group.resources.forEach((resource) => {
      for (const action of actions) permissions.push(`${resource.code}:${action}`);
      menu.push({
        moduleId,
        moduleName: group.moduleName,
        moduleIcon: group.moduleIcon,
        moduleOrder,
        resourceId: resourceId++,
        resourceCode: resource.code,
        resourceName: resource.name,
      });
    });
    moduleId++;
  });

  res.json({ status: 'ok', data: { permissions, menu } });
});

// ========== TENANT CONTEXT SWITCH (impersonation) ==========
app.post('/api/v1/system/tenants/:uuid/enter', authMiddleware, (req, res) => {
  if (!req.user.isSuperAdmin) {
    return res.status(403).json({ status: 'error', message: 'Apenas o super admin pode acessar escolas' });
  }

  const tenant = database.tenants.find((t) => t.uuid === req.params.uuid && !t.deletedAt);
  if (!tenant) {
    return res.status(404).json({ status: 'error', message: 'Tenant não encontrado' });
  }

  const payload = {
    userId: 1,
    email: 'admin@schoolhub.com.br',
    isSuperAdmin: true,
    tenantId: tenant.uuid,
    tenantSlug: tenant.slug,
  };
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
  const refreshToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });

  res.json({ status: 'ok', data: { accessToken, refreshToken, tenant } });
});

app.post('/api/v1/system/exit-tenant', authMiddleware, (req, res) => {
  const payload = {
    userId: 1,
    email: 'admin@schoolhub.com.br',
    isSuperAdmin: true,
    tenantId: null,
    tenantSlug: null,
  };
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
  const refreshToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });

  res.json({ status: 'ok', data: { accessToken, refreshToken } });
});

// ========== TENANTS ==========
app.get('/api/v1/system/tenants', authMiddleware, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const start = (page - 1) * limit;

  res.json({
    status: 'ok',
    data: database.tenants.slice(start, start + limit),
    meta: {
      total: database.tenants.length,
      page,
      limit,
    },
  });
});

app.post('/api/v1/system/tenants', authMiddleware, (req, res) => {
  const { name, plan = 'basic' } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ status: 'error', message: 'Nome é obrigatório' });
  }

  const slug = name.trim().toLowerCase().replace(/\s+/g, '-');
  const duplicate = database.tenants.find(
    (t) => !t.deletedAt && (t.slug === slug || t.name.toLowerCase() === name.trim().toLowerCase())
  );
  if (duplicate) {
    return res.status(409).json({ status: 'error', message: 'Já existe uma escola com esse nome' });
  }

  const tenant = {
    id: database.tenants.length + 1,
    uuid: uuidv4(),
    name: name.trim(),
    slug,
    plan,
    status: 'active',
    maxUsers: 50,
    maxStudents: 1000,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deletedAt: null,
  };

  database.tenants.push(tenant);
  saveDatabase();

  res.status(201).json({
    status: 'ok',
    data: tenant,
  });
});

app.put('/api/v1/system/tenants/:uuid', authMiddleware, (req, res) => {
  const { uuid } = req.params;
  const { name, plan } = req.body;

  const tenant = database.tenants.find(t => t.uuid === uuid);
  if (!tenant) {
    return res.status(404).json({ status: 'error', message: 'Tenant não encontrado' });
  }

  if (name && name.trim()) {
    const newSlug = name.trim().toLowerCase().replace(/\s+/g, '-');
    const duplicate = database.tenants.find(
      (t) => t.uuid !== uuid && !t.deletedAt && (t.slug === newSlug || t.name.toLowerCase() === name.trim().toLowerCase())
    );
    if (duplicate) {
      return res.status(409).json({ status: 'error', message: 'Já existe uma escola com esse nome' });
    }
    tenant.name = name.trim();
    tenant.slug = newSlug;
  }
  if (plan) tenant.plan = plan;
  tenant.updatedAt = new Date().toISOString();
  saveDatabase();

  res.json({ status: 'ok', data: tenant });
});

app.delete('/api/v1/system/tenants/:uuid', authMiddleware, (req, res) => {
  const { uuid } = req.params;
  const index = database.tenants.findIndex(t => t.uuid === uuid);

  if (index === -1) {
    return res.status(404).json({ status: 'error', message: 'Tenant não encontrado' });
  }

  database.tenants[index].deletedAt = new Date().toISOString();
  saveDatabase();
  res.json({ status: 'ok', data: database.tenants[index] });
});

// ========== COURSES (genérico, customizado com tenant_id no createCrudEndpoints) ==========

// ========== GENERIC CRUD MOCK ==========
const createCrudEndpoints = (resource, dataArray) => {
  // GET list
  app.get(`/api/v1/${resource}`, authMiddleware, (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const tenantId = getTenantId(req);

    const filtered = filterByTenant(dataArray, tenantId);
    const start = (page - 1) * limit;
    const page_ = filtered.slice(start, start + limit);

    res.json({
      status: 'ok',
      data: resource === 'users' ? page_.map(({ password, ...rest }) => rest) : page_,
      meta: {
        total: filtered.length,
        page,
        limit,
      },
    });
  });

  // POST create
  app.post(`/api/v1/${resource}`, authMiddleware, (req, res) => {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      return res.status(400).json({ status: 'error', message: 'Você deve estar dentro de uma escola para criar dados' });
    }

    if (resource === 'students') {
      if (!req.body.name || !String(req.body.name).trim()) {
        return res.status(400).json({ status: 'error', message: 'Nome é obrigatório' });
      }
      if (!req.body.whatsapp || !String(req.body.whatsapp).trim()) {
        return res.status(400).json({ status: 'error', message: 'WhatsApp é obrigatório' });
      }
    }

    if (resource === 'lessons') {
      if (!req.body.name || !String(req.body.name).trim()) {
        return res.status(400).json({ status: 'error', message: 'Nome da aula é obrigatório' });
      }
      if (!req.body.classId) {
        return res.status(400).json({ status: 'error', message: 'Turma é obrigatória' });
      }
      if (!req.body.date) {
        return res.status(400).json({ status: 'error', message: 'Data é obrigatória' });
      }
    }

    const data = {
      id: dataArray.length + 1,
      uuid: uuidv4(),
      tenant_id: tenantId,
      status: 'active',
      ...req.body,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };

    dataArray.push(data);
    saveDatabase();

    if (resource === 'users') {
      logAudit(req, {
        action: 'CREATE',
        entityType: 'users',
        entityId: data.id,
        details: `Usuário "${data.name}" (${data.email}) criado`,
      });
    }

    const { password: _password, ...safeData } = data;
    res.status(201).json({
      status: 'ok',
      data: resource === 'users' ? safeData : data,
    });
  });

  // PUT update
  app.put(`/api/v1/${resource}/:uuid`, authMiddleware, (req, res) => {
    const { uuid } = req.params;
    const tenantId = getTenantId(req);
    const item = dataArray.find(i => i.uuid === uuid);

    if (!item || (tenantId && item.tenant_id !== tenantId)) {
      return res.status(404).json({ status: 'error', message: 'Item não encontrado' });
    }

    if (resource === 'students') {
      const nextName = req.body.name !== undefined ? req.body.name : item.name;
      const nextWhatsapp = req.body.whatsapp !== undefined ? req.body.whatsapp : item.whatsapp;
      if (!nextName || !String(nextName).trim()) {
        return res.status(400).json({ status: 'error', message: 'Nome é obrigatório' });
      }
      if (!nextWhatsapp || !String(nextWhatsapp).trim()) {
        return res.status(400).json({ status: 'error', message: 'WhatsApp é obrigatório' });
      }
    }

    if (resource === 'lessons') {
      const nextName = req.body.name !== undefined ? req.body.name : item.name;
      const nextClassId = req.body.classId !== undefined ? req.body.classId : item.classId;
      const nextDate = req.body.date !== undefined ? req.body.date : item.date;
      if (!nextName || !String(nextName).trim()) {
        return res.status(400).json({ status: 'error', message: 'Nome da aula é obrigatório' });
      }
      if (!nextClassId) {
        return res.status(400).json({ status: 'error', message: 'Turma é obrigatória' });
      }
      if (!nextDate) {
        return res.status(400).json({ status: 'error', message: 'Data é obrigatória' });
      }
    }

    const before = { name: item.name, email: item.email, status: item.status };
    Object.assign(item, req.body, { updatedAt: new Date().toISOString() });
    saveDatabase();

    if (resource === 'users') {
      const changes = [];
      if (req.body.name !== undefined && req.body.name !== before.name) changes.push(`nome: "${before.name}" → "${item.name}"`);
      if (req.body.email !== undefined && req.body.email !== before.email) changes.push(`e-mail: "${before.email}" → "${item.email}"`);
      if (req.body.status !== undefined && req.body.status !== before.status) changes.push(`status: "${before.status}" → "${item.status}"`);

      logAudit(req, {
        action: 'UPDATE',
        entityType: 'users',
        entityId: item.id,
        details: `Usuário "${item.name}" (${item.email}) atualizado${changes.length ? `: ${changes.join('; ')}` : ''}`,
      });
    }

    const { password: _password, ...safeItem } = item;
    res.json({ status: 'ok', data: resource === 'users' ? safeItem : item });
  });

  // DELETE
  app.delete(`/api/v1/${resource}/:uuid`, authMiddleware, (req, res) => {
    const { uuid } = req.params;
    const tenantId = getTenantId(req);
    const item = dataArray.find(i => i.uuid === uuid);

    if (!item || (tenantId && item.tenant_id !== tenantId)) {
      return res.status(404).json({ status: 'error', message: 'Item não encontrado' });
    }

    item.deletedAt = new Date().toISOString();
    saveDatabase();

    if (resource === 'users') {
      logAudit(req, {
        action: 'DELETE',
        entityType: 'users',
        entityId: item.id,
        details: `Usuário "${item.name}" (${item.email}) excluído`,
      });
    }

    const { password: _password, ...safeItem } = item;
    res.json({ status: 'ok', data: resource === 'users' ? safeItem : item });
  });
};

// ========== STUDENT BULK IMPORT (CSV) ==========
app.post('/api/v1/students/import', authMiddleware, upload.single('file'), (req, res) => {
  const tenantId = getTenantId(req);
  if (!tenantId) {
    return res.status(400).json({ status: 'error', message: 'Você deve estar dentro de uma escola para importar alunos' });
  }

  if (!req.file) {
    return res.status(400).json({ status: 'error', message: 'Nenhum arquivo enviado' });
  }

  const text = req.file.buffer.toString('utf-8');
  const { header, rows } = parseCsv(text);

  const nameIdx = header.indexOf('nome');
  const whatsappIdx = header.indexOf('whatsapp');
  const birthIdx = header.findIndex((h) => h === 'data_nascimento' || h === 'nascimento');

  if (nameIdx === -1) {
    return res.status(400).json({ status: 'error', message: 'Coluna obrigatória "nome" não encontrada no cabeçalho do CSV' });
  }
  if (whatsappIdx === -1) {
    return res.status(400).json({ status: 'error', message: 'Coluna obrigatória "whatsapp" não encontrada no cabeçalho do CSV' });
  }

  if (rows.length === 0) {
    return res.status(400).json({ status: 'error', message: 'O arquivo não contém nenhuma linha de dados' });
  }

  // 1ª passada: valida TODAS as linhas antes de inserir qualquer uma (tudo ou nada)
  const errors = [];
  const toInsert = [];
  const now = new Date().toISOString();

  rows.forEach((cols, i) => {
    const lineNumber = i + 2; // +1 header, +1 base 1
    const name = (cols[nameIdx] ?? '').trim();
    const whatsappRaw = (cols[whatsappIdx] ?? '').trim();
    const birthRaw = birthIdx >= 0 ? (cols[birthIdx] ?? '').trim() : '';

    if (!name) {
      errors.push({ line: lineNumber, message: 'Nome é obrigatório' });
      return;
    }

    if (!whatsappRaw) {
      errors.push({ line: lineNumber, message: 'WhatsApp é obrigatório' });
      return;
    }
    const whatsappDigits = whatsappRaw.replace(/\D/g, '');
    if (whatsappDigits.length < 10 || whatsappDigits.length > 11) {
      errors.push({ line: lineNumber, message: `WhatsApp inválido: "${whatsappRaw}" (use DDD + número)` });
      return;
    }

    const { value: birthDate, valid: birthValid } = parseDateBr(birthRaw);
    if (!birthValid) {
      errors.push({ line: lineNumber, message: `Data de nascimento inválida: "${birthRaw}" (use dd/mm/aaaa)` });
      return;
    }

    // Verificar duplicata: nome + whatsapp já existe na base de dados
    const duplicateInDb = database.students.find(
      (s) => s.tenant_id === tenantId && !s.deletedAt &&
             s.name.toLowerCase() === name.toLowerCase() &&
             s.whatsapp === whatsappDigits
    );
    if (duplicateInDb) {
      errors.push({ line: lineNumber, message: `Aluno com nome "${name}" e WhatsApp "${whatsappDigits}" já existe na base de dados` });
      return;
    }

    // Verificar duplicata dentro do próprio arquivo (pode haver 2+ registros iguais)
    const duplicateInFile = toInsert.find(
      (s) => s.name.toLowerCase() === name.toLowerCase() && s.whatsapp === whatsappDigits
    );
    if (duplicateInFile) {
      errors.push({ line: lineNumber, message: `Aluno com nome "${name}" e WhatsApp "${whatsappDigits}" já aparece em outra linha do arquivo` });
      return;
    }

    toInsert.push({
      id: database.students.length + toInsert.length + 1,
      uuid: uuidv4(),
      tenant_id: tenantId,
      name,
      whatsapp: whatsappDigits,
      birthDate: birthDate ?? null,
      status: 'active',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  });

  // Se qualquer linha falhou, NÃO insere nada — retorna todos os erros encontrados
  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: `${errors.length} linha(s) com erro. Nenhum aluno foi importado.`,
      data: { imported: 0, errors },
    });
  }

  database.students.push(...toInsert);
  saveDatabase();

  res.json({
    status: 'ok',
    data: { imported: toInsert.length, errors },
  });
});

// ========== STUDENT ENROLLMENT ==========
app.post('/api/v1/students/:uuid/enroll', authMiddleware, (req, res) => {
  const { uuid } = req.params;
  const { classId } = req.body;
  const tenantId = getTenantId(req);

  if (!tenantId) {
    return res.status(400).json({ status: 'error', message: 'Você deve estar dentro de uma escola para matricular' });
  }

  const student = database.students.find(s => s.uuid === uuid);
  if (!student || (tenantId && student.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aluno não encontrado' });
  }

  const classItem = database.classes.find(c => c.id === classId);
  if (!classItem || (tenantId && classItem.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Turma não encontrada' });
  }

  // Verificar se já está matriculado
  const existing = database.enrollments.find(e => e.studentId === student.id && e.classId === classId && !e.deletedAt);
  if (existing) {
    return res.status(409).json({ status: 'error', message: 'Aluno já está matriculado nesta turma' });
  }

  // Criar matrícula
  const enrollment = {
    id: database.enrollments.length + 1,
    uuid: uuidv4(),
    tenant_id: tenantId,
    studentId: student.id,
    classId: classId,
    dropoutDate: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deletedAt: null,
  };

  database.enrollments.push(enrollment);
  saveDatabase();

  res.status(201).json({
    status: 'ok',
    data: enrollment,
  });
});

// ========== CLASS <-> STUDENTS (visão pela Turma) ==========
app.get('/api/v1/classes/:uuid/students', authMiddleware, (req, res) => {
  const { uuid } = req.params;
  const tenantId = getTenantId(req);

  const classItem = database.classes.find(c => c.uuid === uuid);
  if (!classItem || (tenantId && classItem.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Turma não encontrada' });
  }

  const activeEnrollments = database.enrollments.filter(e => e.classId === classItem.id && !e.deletedAt);
  const enrolled = activeEnrollments
    .map(e => {
      const student = database.students.find(s => s.id === e.studentId && !s.deletedAt);
      if (!student) return null;
      return { ...student, enrollmentUuid: e.uuid, enrolledAt: e.createdAt, dropoutDate: e.dropoutDate ?? null };
    })
    .filter(Boolean);

  res.json({ status: 'ok', data: enrolled, meta: { total: enrolled.length } });
});

// Marcar/desmarcar desistência de um aluno em uma turma (não remove a matrícula, apenas flega)
app.put('/api/v1/classes/:classUuid/students/:studentUuid/dropout', authMiddleware, (req, res) => {
  const { classUuid, studentUuid } = req.params;
  const tenantId = getTenantId(req);

  const classItem = database.classes.find(c => c.uuid === classUuid);
  if (!classItem || (tenantId && classItem.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Turma não encontrada' });
  }

  const student = database.students.find(s => s.uuid === studentUuid);
  if (!student) {
    return res.status(404).json({ status: 'error', message: 'Aluno não encontrado' });
  }

  const enrollment = database.enrollments.find(e => e.classId === classItem.id && e.studentId === student.id && !e.deletedAt);
  if (!enrollment) {
    return res.status(404).json({ status: 'error', message: 'Matrícula não encontrada' });
  }

  const { date } = req.body;
  if (date) {
    // Aceita tanto dd/mm/aaaa quanto aaaa-mm-dd
    const parsed = parseDateBr(date);
    if (!parsed.valid) {
      return res.status(400).json({ status: 'error', message: 'Data de desistência inválida' });
    }
    enrollment.dropoutDate = parsed.value;
  } else {
    enrollment.dropoutDate = null;
  }
  enrollment.updatedAt = new Date().toISOString();
  saveDatabase();

  res.json({ status: 'ok', data: enrollment });
});

app.delete('/api/v1/classes/:classUuid/students/:studentUuid', authMiddleware, (req, res) => {
  const { classUuid, studentUuid } = req.params;
  const tenantId = getTenantId(req);

  const classItem = database.classes.find(c => c.uuid === classUuid);
  if (!classItem || (tenantId && classItem.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Turma não encontrada' });
  }

  const student = database.students.find(s => s.uuid === studentUuid);
  if (!student) {
    return res.status(404).json({ status: 'error', message: 'Aluno não encontrado' });
  }

  const enrollment = database.enrollments.find(e => e.classId === classItem.id && e.studentId === student.id && !e.deletedAt);
  if (!enrollment) {
    return res.status(404).json({ status: 'error', message: 'Matrícula não encontrada' });
  }

  enrollment.deletedAt = new Date().toISOString();
  saveDatabase();

  res.json({ status: 'ok', data: enrollment });
});

// ========== STUDENT <-> CLASSES (visão pelo Aluno) ==========
app.get('/api/v1/students/:uuid/classes', authMiddleware, (req, res) => {
  const { uuid } = req.params;
  const tenantId = getTenantId(req);

  const student = database.students.find(s => s.uuid === uuid);
  if (!student || (tenantId && student.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aluno não encontrado' });
  }

  const activeEnrollments = database.enrollments.filter(e => e.studentId === student.id && !e.deletedAt);
  const enrolledClasses = activeEnrollments
    .map(e => {
      const classItem = database.classes.find(c => c.id === e.classId && !c.deletedAt);
      if (!classItem) return null;
      const course = database.courses.find(c => c.id === classItem.courseId);
      return { ...classItem, courseName: course?.name ?? null, enrollmentUuid: e.uuid, enrolledAt: e.createdAt, dropoutDate: e.dropoutDate ?? null };
    })
    .filter(Boolean);

  res.json({ status: 'ok', data: enrolledClasses, meta: { total: enrolledClasses.length } });
});

// ========== LESSONS (listagem enriquecida com nome da turma) ==========
app.get('/api/v1/lessons', authMiddleware, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const tenantId = getTenantId(req);
  const classIdFilter = req.query.classId ? Number(req.query.classId) : null;

  let filtered = filterByTenant(database.lessons, tenantId);
  if (classIdFilter) {
    filtered = filtered.filter((l) => l.classId === classIdFilter);
  }

  const start = (page - 1) * limit;
  const enriched = filtered.slice(start, start + limit).map((lesson) => {
    const classItem = database.classes.find((c) => c.id === lesson.classId);
    return { ...lesson, className: classItem?.name ?? null };
  });

  res.json({
    status: 'ok',
    data: enriched,
    meta: { total: filtered.length, page, limit },
  });
});

// ========== ATTENDANCE (lista de chamada por aula) ==========
app.get('/api/v1/attendance/lesson/:lessonId', authMiddleware, (req, res) => {
  const lessonId = Number(req.params.lessonId);
  const tenantId = getTenantId(req);

  const lesson = database.lessons.find((l) => l.id === lessonId && !l.deletedAt);
  if (!lesson || (tenantId && lesson.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aula não encontrada' });
  }

  const classItem = database.classes.find((c) => c.id === lesson.classId);

  // Alunos com matrícula ativa e sem desistência ficam de fora da chamada
  const activeEnrollments = database.enrollments.filter(
    (e) => e.classId === lesson.classId && !e.deletedAt && !e.dropoutDate
  );
  const attendanceRecords = database.attendances.filter((a) => a.lessonId === lessonId && !a.deletedAt);

  const attendance = activeEnrollments
    .map((e) => {
      const student = database.students.find((s) => s.id === e.studentId && !s.deletedAt);
      if (!student) return null;
      const record = attendanceRecords.find((a) => a.studentId === student.id);
      return {
        student,
        attendance: record ? { status: record.status, justification: record.justification ?? null } : null,
        isRecorded: !!record,
      };
    })
    .filter(Boolean);

  // Equipe de trabalho ativa da escola participa da chamada de qualquer aula
  const tenantId2 = lesson.tenant_id;
  const activeStaff = database.staff.filter((s) => s.tenant_id === tenantId2 && !s.deletedAt && s.status === 'active');
  const staffAttendanceRecords = database.staffAttendances.filter((a) => a.lessonId === lessonId && !a.deletedAt);

  const staffAttendance = activeStaff.map((staff) => {
    const record = staffAttendanceRecords.find((a) => a.staffId === staff.id);
    return {
      staff,
      attendance: record ? { status: record.status, justification: record.justification ?? null } : null,
      isRecorded: !!record,
    };
  });

  res.json({
    status: 'ok',
    data: {
      lesson: { ...lesson, className: classItem?.name ?? null },
      attendance,
      staffAttendance,
    },
  });
});

app.post('/api/v1/attendance/lesson/:lessonId/students', authMiddleware, (req, res) => {
  const lessonId = Number(req.params.lessonId);
  const tenantId = getTenantId(req);

  const lesson = database.lessons.find((l) => l.id === lessonId && !l.deletedAt);
  if (!lesson || (tenantId && lesson.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aula não encontrada' });
  }

  const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
  const now = new Date().toISOString();
  const changes = [];

  for (const entry of entries) {
    const studentId = entry.participantId;
    const student = database.students.find((s) => s.id === studentId);
    const existing = database.attendances.find(
      (a) => a.lessonId === lessonId && a.studentId === studentId && !a.deletedAt
    );
    if (existing) {
      if (existing.status !== entry.status) {
        changes.push(`${student?.name ?? studentId}: status ${existing.status} → ${entry.status}`);
      } else if ((existing.justification ?? null) !== (entry.justification ?? null)) {
        changes.push(`${student?.name ?? studentId}: observação atualizada`);
      }
      existing.status = entry.status;
      existing.justification = entry.justification ?? null;
      existing.updatedAt = now;
    } else {
      changes.push(`${student?.name ?? studentId}: registrado como ${entry.status}`);
      database.attendances.push({
        id: database.attendances.length + 1,
        uuid: uuidv4(),
        tenant_id: tenantId,
        lessonId,
        studentId,
        status: entry.status,
        justification: entry.justification ?? null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  }

  if (req.body.lessonNotes !== undefined && req.body.lessonNotes !== (lesson.notes ?? '')) {
    changes.push('Observações dos alunos atualizadas');
    lesson.notes = req.body.lessonNotes;
    lesson.updatedAt = now;
  }

  saveDatabase();

  logAudit(req, {
    action: 'UPDATE',
    entityType: 'attendance',
    entityId: lessonId,
    details: changes.length > 0
      ? `Chamada da aula "${lesson.name}": ${changes.join('; ')}`
      : `Chamada da aula "${lesson.name}" salva sem alterações`,
  });

  res.json({ status: 'ok', data: { saved: entries.length } });
});

app.post('/api/v1/attendance/lesson/:lessonId/staff', authMiddleware, (req, res) => {
  const lessonId = Number(req.params.lessonId);
  const tenantId = getTenantId(req);

  const lesson = database.lessons.find((l) => l.id === lessonId && !l.deletedAt);
  if (!lesson || (tenantId && lesson.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aula não encontrada' });
  }

  const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
  const now = new Date().toISOString();
  const changes = [];

  for (const entry of entries) {
    const staffId = entry.participantId;
    const staffMember = database.staff.find((s) => s.id === staffId);
    const existing = database.staffAttendances.find(
      (a) => a.lessonId === lessonId && a.staffId === staffId && !a.deletedAt
    );
    if (existing) {
      if (existing.status !== entry.status) {
        changes.push(`${staffMember?.name ?? staffId}: status ${existing.status} → ${entry.status}`);
      } else if ((existing.justification ?? null) !== (entry.justification ?? null)) {
        changes.push(`${staffMember?.name ?? staffId}: observação atualizada`);
      }
      existing.status = entry.status;
      existing.justification = entry.justification ?? null;
      existing.updatedAt = now;
    } else {
      changes.push(`${staffMember?.name ?? staffId}: registrado como ${entry.status}`);
      database.staffAttendances.push({
        id: database.staffAttendances.length + 1,
        uuid: uuidv4(),
        tenant_id: tenantId,
        lessonId,
        staffId,
        status: entry.status,
        justification: entry.justification ?? null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  }

  if (req.body.lessonNotes !== undefined && req.body.lessonNotes !== (lesson.staffNotes ?? '')) {
    changes.push('Observações da equipe atualizadas');
    lesson.staffNotes = req.body.lessonNotes;
    lesson.updatedAt = now;
  }

  saveDatabase();

  if (changes.length > 0) {
    logAudit(req, {
      action: 'UPDATE',
      entityType: 'staff_attendance',
      entityId: lessonId,
      details: `Chamada de equipe da aula "${lesson.name}": ${changes.join('; ')}`,
    });
  }

  res.json({ status: 'ok', data: { saved: entries.length } });
});

// ========== LESSON ATTACHMENTS ==========
app.post('/api/v1/lessons/:uuid/attachments', authMiddleware, uploadAttachment.single('file'), (req, res) => {
  const { uuid } = req.params;
  const tenantId = getTenantId(req);

  const lesson = database.lessons.find((l) => l.uuid === uuid && !l.deletedAt);
  if (!lesson || (tenantId && lesson.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aula não encontrada' });
  }
  if (!req.file) {
    return res.status(400).json({ status: 'error', message: 'Nenhum arquivo enviado' });
  }

  const audience = req.body.audience === 'staff' ? 'staff' : 'students';

  if (!Array.isArray(lesson.attachments)) lesson.attachments = [];
  const attachment = {
    uuid: uuidv4(),
    originalName: req.file.originalname,
    fileName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    url: `/uploads/lessons/${req.file.filename}`,
    audience,
    uploadedAt: new Date().toISOString(),
  };
  lesson.attachments.push(attachment);
  lesson.updatedAt = new Date().toISOString();
  saveDatabase();

  logAudit(req, {
    action: 'UPDATE',
    entityType: 'lesson',
    entityId: lesson.id,
    details: `Anexo adicionado à aula "${lesson.name}": ${attachment.originalName}`,
  });

  res.status(201).json({ status: 'ok', data: attachment });
});

app.delete('/api/v1/lessons/:uuid/attachments/:attachmentUuid', authMiddleware, (req, res) => {
  const { uuid, attachmentUuid } = req.params;
  const tenantId = getTenantId(req);

  const lesson = database.lessons.find((l) => l.uuid === uuid && !l.deletedAt);
  if (!lesson || (tenantId && lesson.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Aula não encontrada' });
  }

  const attachment = (lesson.attachments ?? []).find((a) => a.uuid === attachmentUuid);
  if (!attachment) {
    return res.status(404).json({ status: 'error', message: 'Anexo não encontrado' });
  }

  lesson.attachments = lesson.attachments.filter((a) => a.uuid !== attachmentUuid);
  saveDatabase();

  const filePath = path.join(UPLOADS_DIR, attachment.fileName);
  fs.unlink(filePath, () => {});

  res.json({ status: 'ok', data: { removed: true } });
});

// ========== USERS: TROCA DE SENHA ==========
app.patch('/api/v1/users/:uuid/password', authMiddleware, (req, res) => {
  const { uuid } = req.params;
  const { newPassword } = req.body;
  const tenantId = getTenantId(req);

  const user = database.users.find((u) => u.uuid === uuid && !u.deletedAt);
  if (!user || (tenantId && user.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Usuário não encontrado' });
  }
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ status: 'error', message: 'A senha deve ter no mínimo 8 caracteres' });
  }

  user.password = newPassword;
  user.updatedAt = new Date().toISOString();
  saveDatabase();

  logAudit(req, {
    action: 'PASSWORD_CHANGE',
    entityType: 'users',
    entityId: user.id,
    details: `Senha do usuário "${user.name}" (${user.email}) alterada`,
  });

  res.json({ status: 'ok', data: { updated: true } });
});

// ========== AUDIT ==========
app.get('/api/v1/audit', authMiddleware, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;
  const { action, entityType } = req.query;

  let filtered = database.auditLogs;
  if (action) filtered = filtered.filter((l) => l.action === action);
  if (entityType) filtered = filtered.filter((l) => l.entityType === entityType);

  const start = (page - 1) * limit;
  res.json({
    status: 'ok',
    data: filtered.slice(start, start + limit),
    meta: { total: filtered.length, page, limit },
  });
});

// ========== RELATÓRIOS ==========
// Lista de Chamada de Alunos por Turma: matriz aluno x aula com o status de cada chamada
app.get('/api/v1/reports/attendance-by-class/:classUuid', authMiddleware, (req, res) => {
  const { classUuid } = req.params;
  const tenantId = getTenantId(req);

  const classItem = database.classes.find((c) => c.uuid === classUuid && !c.deletedAt);
  if (!classItem || (tenantId && classItem.tenant_id !== tenantId)) {
    return res.status(404).json({ status: 'error', message: 'Turma não encontrada' });
  }

  const lessons = database.lessons
    .filter((l) => l.classId === classItem.id && !l.deletedAt)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((l) => ({ id: l.id, uuid: l.uuid, name: l.name, date: l.date, status: l.status }));

  const activeEnrollments = database.enrollments.filter(
    (e) => e.classId === classItem.id && !e.deletedAt && !e.dropoutDate
  );

  const lessonIds = lessons.map((l) => l.id);
  const attendanceRecords = database.attendances.filter(
    (a) => lessonIds.includes(a.lessonId) && !a.deletedAt
  );

  const students = activeEnrollments
    .map((e) => {
      const student = database.students.find((s) => s.id === e.studentId && !s.deletedAt);
      if (!student) return null;
      const attendanceByLesson = {};
      for (const lesson of lessons) {
        const record = attendanceRecords.find((a) => a.lessonId === lesson.id && a.studentId === student.id);
        attendanceByLesson[lesson.id] = record ? { status: record.status, justification: record.justification ?? null } : null;
      }
      return { student, attendanceByLesson };
    })
    .filter(Boolean)
    .sort((a, b) => a.student.name.localeCompare(b.student.name));

  const activeStaff = database.staff.filter((s) => s.tenant_id === classItem.tenant_id && !s.deletedAt && s.status === 'active');
  const staffAttendanceRecords = database.staffAttendances.filter(
    (a) => lessonIds.includes(a.lessonId) && !a.deletedAt
  );

  const staff = activeStaff
    .map((staffMember) => {
      const attendanceByLesson = {};
      for (const lesson of lessons) {
        const record = staffAttendanceRecords.find((a) => a.lessonId === lesson.id && a.staffId === staffMember.id);
        attendanceByLesson[lesson.id] = record ? { status: record.status, justification: record.justification ?? null } : null;
      }
      return { staff: staffMember, attendanceByLesson };
    })
    .sort((a, b) => a.staff.name.localeCompare(b.staff.name));

  res.json({
    status: 'ok',
    data: {
      class: classItem,
      lessons,
      students,
      staff,
    },
  });
});

// Registrar endpoints genéricos
createCrudEndpoints('courses', database.courses);
createCrudEndpoints('classes', database.classes);
createCrudEndpoints('students', database.students);
createCrudEndpoints('users', database.users);
createCrudEndpoints('staff', database.staff);
createCrudEndpoints('lessons', database.lessons);
createCrudEndpoints('roles', database.roles);

// ========== GENERIC MOCK ==========
app.all(/^\/api\/v1\//, (req, res) => {
  res.json({ status: 'ok', data: [] });
});

// ========== 404 ==========
app.use((req, res) => {
  res.status(404).json({ status: 'error', message: 'Rota não encontrada' });
});

// ========== ERROR HANDLER (multer, etc.) ==========
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ status: 'error', message: 'Arquivo excede o tamanho máximo permitido (15MB)' });
  }
  if (err) {
    console.error(err);
    return res.status(500).json({ status: 'error', message: 'Erro interno no servidor' });
  }
  next();
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log('\n========================================');
  console.log('🚀 SchoolHub Backend - DEMO MODE');
  console.log('========================================\n');
  console.log(`📡 Servidor rodando em: http://localhost:${PORT}`);
  console.log(`🔗 API: http://localhost:${PORT}/api/v1`);
  console.log(`💾 Banco: Persistido em ${DB_FILE}\n`);
  console.log('🔑 Credenciais padrão:');
  console.log('   Email: admin@schoolhub.com.br');
  console.log('   Senha: Admin@123456\n');
  console.log('✅ Endpoints disponíveis:');
  console.log('   POST   /api/v1/system/tenants');
  console.log('   GET    /api/v1/system/tenants');
  console.log('   PUT    /api/v1/system/tenants/:uuid');
  console.log('   DELETE /api/v1/system/tenants/:uuid');
  console.log('   POST   /api/v1/courses');
  console.log('   GET    /api/v1/courses');
  console.log('   + Todos os outros recursos...\n');
  console.log('========================================\n');
});
