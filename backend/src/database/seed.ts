import 'dotenv/config';
import { v4 as uuidv4 } from 'uuid';
import { initDatabase } from './connection';
import { runMigrations } from './migrate';
import { hashPassword } from '../utils/crypto';
import logger from '../utils/logger';

const MODULES = [
  { name: 'Administrativo', icon: 'AdminPanelSettings', order: 1 },
  { name: 'Acadêmico', icon: 'School', order: 2 },
  { name: 'Frequência', icon: 'CheckCircle', order: 3 },
  { name: 'Relatórios', icon: 'Assessment', order: 4 },
  { name: 'Configurações', icon: 'Settings', order: 5 },
  { name: 'Sistema', icon: 'Build', order: 6 },
];

const ACTIONS = [
  { code: 'VIEW', name: 'Visualizar' },
  { code: 'CREATE', name: 'Criar' },
  { code: 'UPDATE', name: 'Editar' },
  { code: 'DELETE', name: 'Excluir' },
  { code: 'EXPORT', name: 'Exportar' },
  { code: 'IMPORT', name: 'Importar' },
  { code: 'EXECUTE', name: 'Executar' },
];

const RESOURCES = [
  { module: 'Administrativo', code: 'users', name: 'Usuários', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] },
  { module: 'Administrativo', code: 'roles', name: 'Perfis de Acesso', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] },
  { module: 'Acadêmico', code: 'courses', name: 'Cursos', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] },
  { module: 'Acadêmico', code: 'classes', name: 'Turmas', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] },
  { module: 'Acadêmico', code: 'students', name: 'Alunos', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT'] },
  { module: 'Acadêmico', code: 'staff', name: 'Equipe de Trabalho', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] },
  { module: 'Acadêmico', code: 'lessons', name: 'Aulas', actions: ['VIEW', 'CREATE', 'UPDATE', 'DELETE'] },
  { module: 'Frequência', code: 'attendance', name: 'Lista de Chamada', actions: ['VIEW', 'UPDATE'] },
  { module: 'Relatórios', code: 'reports', name: 'Relatórios', actions: ['VIEW', 'EXPORT'] },
  { module: 'Configurações', code: 'school_config', name: 'Configurações da Escola', actions: ['VIEW', 'UPDATE'] },
  { module: 'Configurações', code: 'parameters', name: 'Parâmetros', actions: ['VIEW', 'UPDATE'] },
  { module: 'Sistema', code: 'audit', name: 'Auditoria', actions: ['VIEW', 'EXPORT'] },
  { module: 'Sistema', code: 'backup', name: 'Backup', actions: ['VIEW', 'EXECUTE'] },
];

const DEPENDENCIES = [
  { resource: 'users', action: 'UPDATE', dependsOn: [{ resource: 'users', action: 'VIEW' }] },
  { resource: 'users', action: 'DELETE', dependsOn: [{ resource: 'users', action: 'VIEW' }, { resource: 'users', action: 'UPDATE' }] },
  { resource: 'roles', action: 'UPDATE', dependsOn: [{ resource: 'roles', action: 'VIEW' }] },
  { resource: 'roles', action: 'DELETE', dependsOn: [{ resource: 'roles', action: 'VIEW' }] },
  { resource: 'courses', action: 'UPDATE', dependsOn: [{ resource: 'courses', action: 'VIEW' }] },
  { resource: 'courses', action: 'DELETE', dependsOn: [{ resource: 'courses', action: 'VIEW' }] },
  { resource: 'classes', action: 'UPDATE', dependsOn: [{ resource: 'classes', action: 'VIEW' }, { resource: 'courses', action: 'VIEW' }] },
  { resource: 'classes', action: 'DELETE', dependsOn: [{ resource: 'classes', action: 'VIEW' }] },
  { resource: 'students', action: 'UPDATE', dependsOn: [{ resource: 'students', action: 'VIEW' }] },
  { resource: 'students', action: 'DELETE', dependsOn: [{ resource: 'students', action: 'VIEW' }] },
  { resource: 'attendance', action: 'UPDATE', dependsOn: [{ resource: 'attendance', action: 'VIEW' }, { resource: 'lessons', action: 'VIEW' }] },
  { resource: 'lessons', action: 'UPDATE', dependsOn: [{ resource: 'lessons', action: 'VIEW' }] },
  { resource: 'lessons', action: 'DELETE', dependsOn: [{ resource: 'lessons', action: 'VIEW' }] },
];

const SYSTEM_ROLES: Array<{ name: string; resources: string[] }> = [
  { name: 'Diretor', resources: ['users', 'roles', 'courses', 'classes', 'students', 'staff', 'lessons', 'attendance', 'reports', 'school_config', 'parameters', 'audit', 'backup'] },
  { name: 'Secretaria', resources: ['courses', 'classes', 'students', 'staff', 'lessons', 'attendance', 'reports'] },
  { name: 'Inspetor', resources: ['attendance', 'lessons'] },
];

async function seed(): Promise<void> {
  const db = initDatabase();
  runMigrations();
  const now = new Date().toISOString();

  logger.info('Starting database seed...');

  const upsertModule = db.prepare('INSERT OR IGNORE INTO modules (uuid, name, icon, display_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
  const moduleMap = new Map<string, number>();

  for (const mod of MODULES) {
    upsertModule.run(uuidv4(), mod.name, mod.icon, mod.order, now, now);
  }
  const allModules = db.prepare('SELECT * FROM modules').all() as any[];
  for (const m of allModules) moduleMap.set(m.name, m.id);

  const upsertAction = db.prepare('INSERT OR IGNORE INTO actions (uuid, code, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
  for (const action of ACTIONS) {
    upsertAction.run(uuidv4(), action.code, action.name, now, now);
  }
  const actionMap = new Map<string, number>();
  const allActions = db.prepare('SELECT * FROM actions').all() as any[];
  for (const a of allActions) actionMap.set(a.code, a.id);

  const upsertResource = db.prepare('INSERT OR IGNORE INTO resources (uuid, module_id, code, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
  const upsertResourceAction = db.prepare('INSERT OR IGNORE INTO resource_actions (resource_id, action_id) VALUES (?, ?)');
  const resourceMap = new Map<string, number>();

  for (const res of RESOURCES) {
    const moduleId = moduleMap.get(res.module);
    if (!moduleId) continue;
    upsertResource.run(uuidv4(), moduleId, res.code, res.name, now, now);
  }
  const allResources = db.prepare('SELECT * FROM resources').all() as any[];
  for (const r of allResources) resourceMap.set(r.code, r.id);

  for (const res of RESOURCES) {
    const resourceId = resourceMap.get(res.code);
    if (!resourceId) continue;
    for (const actionCode of res.actions) {
      const actionId = actionMap.get(actionCode);
      if (actionId) upsertResourceAction.run(resourceId, actionId);
    }
  }

  const upsertDep = db.prepare('INSERT OR IGNORE INTO resource_dependencies (resource_id, action_id, depends_on_resource_id, depends_on_action_id, created_at) VALUES (?, ?, ?, ?, ?)');
  for (const dep of DEPENDENCIES) {
    const resId = resourceMap.get(dep.resource);
    const actId = actionMap.get(dep.action);
    if (!resId || !actId) continue;
    for (const d of dep.dependsOn) {
      const depResId = resourceMap.get(d.resource);
      const depActId = actionMap.get(d.action);
      if (depResId && depActId) upsertDep.run(resId, actId, depResId, depActId, now);
    }
  }

  const upsertRole = db.prepare('INSERT OR IGNORE INTO roles (uuid, tenant_id, name, is_system, created_at, updated_at) VALUES (?, NULL, ?, 1, ?, ?)');
  const upsertPerm = db.prepare('INSERT OR IGNORE INTO permissions (uuid, tenant_id, role_id, resource_id, action_id, is_granted, created_at, updated_at) VALUES (?, NULL, ?, ?, ?, 1, ?, ?)');

  for (const roleDef of SYSTEM_ROLES) {
    const existing = db.prepare('SELECT id FROM roles WHERE name = ? AND tenant_id IS NULL').get(roleDef.name) as any;
    let roleId: number;
    if (existing) {
      roleId = existing.id;
    } else {
      upsertRole.run(uuidv4(), roleDef.name, now, now);
      roleId = (db.prepare('SELECT id FROM roles WHERE name = ? AND tenant_id IS NULL').get(roleDef.name) as any).id;
    }

    for (const resCode of roleDef.resources) {
      const resourceId = resourceMap.get(resCode);
      if (!resourceId) continue;
      const resActions = RESOURCES.find((r) => r.code === resCode)?.actions ?? [];
      for (const actCode of resActions) {
        const actionId = actionMap.get(actCode);
        if (actionId) upsertPerm.run(uuidv4(), roleId, resourceId, actionId, now, now);
      }
    }
  }

  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@schoolhub.com.br';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@123456';
  const adminName = process.env.ADMIN_NAME ?? 'Administrador';

  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ? AND is_super_admin = 1').get(adminEmail) as any;
  if (!existingAdmin) {
    const hash = await hashPassword(adminPassword);
    db.prepare(`INSERT INTO users (uuid, tenant_id, name, email, password_hash, status, is_super_admin, created_at, updated_at) VALUES (?, NULL, ?, ?, ?, 'active', 1, ?, ?)`).run(uuidv4(), adminName, adminEmail, hash, now, now);
    logger.info({ email: adminEmail }, 'Super admin user created');
  }

  const defaultParams = [
    { key: 'session_timeout_hours', value: '8', desc: 'Tempo de sessão em horas' },
    { key: 'min_attendance_percent', value: '75', desc: 'Porcentagem mínima de frequência' },
    { key: 'backup_auto_enabled', value: 'true', desc: 'Backup automático habilitado' },
    { key: 'backup_time', value: '02:00', desc: 'Horário do backup automático' },
  ];

  const upsertParam = db.prepare('INSERT OR IGNORE INTO system_parameters (key, value, description, is_global, tenant_id, created_at, updated_at) VALUES (?, ?, ?, 1, NULL, ?, ?)');
  for (const p of defaultParams) {
    upsertParam.run(p.key, p.value, p.desc, now, now);
  }

  logger.info('Seed completed successfully');
}

seed().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});
