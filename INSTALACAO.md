# 🚀 Guia de Instalação - SchoolHub

## ✅ Status Atual

- ✅ Todos os **665 pacotes do backend** instalados
- ✅ Todos os **295 pacotes do frontend** instalados
- ✅ Arquivos `.env` configurados para desenvolvimento
- ⚠️ **Próximo passo:** Instalar Node.js 18+ no sistema

---

## 📋 Pré-requisitos

**⚠️ IMPORTANTE:** O projeto foi estruturado com dependências que funcionam em Windows, mas requerem **Node.js 18+ corretamente instalado no sistema operacional**.

### Motivo:
- `better-sqlite3` requer compilação de módulos nativos C++
- `bcryptjs` (que substituiu bcrypt para evitar compilação) é puro JS
- TypeScript precisa ser compilado via `tsc`

---

## 🔧 Instalação do Node.js (Windows)

### Opção 1: Instalador Oficial (Recomendado)
1. Visite https://nodejs.org/
2. Baixe a versão **LTS 22.x** (Long Term Support)
3. Execute o instalador
4. Aceite os defaults (incluir npm e adicionar ao PATH)
5. Reinicie o terminal/PowerShell

### Opção 2: Chocolatey (Se tiver instalado)
```powershell
choco install nodejs
```

### Opção 3: Windows Package Manager
```powershell
winget install OpenJS.NodeJS
```

### Verificar instalação:
```cmd
node --version
npm --version
```

---

## 🏗️ Compilação do Backend

Após instalar Node.js globalmente, execute:

```bash
cd backend
npm run build
```

A saída deve ser:
```
> schoolhub-backend@1.0.0 build
> tsc

✅ Código compilado em: ./dist/
```

---

## 📦 Estrutura de Diretórios

```
prjGestaoEscolar/
├── backend/
│   ├── .env                    # Variáveis de ambiente (CRIADO ✅)
│   ├── package.json            # Dependências (INSTALADO ✅)
│   ├── tsconfig.json
│   ├── node_modules/           # Pacotes npm (INSTALADO ✅)
│   ├── src/                    # Código TypeScript
│   │   ├── server.ts
│   │   ├── app.ts
│   │   ├── container.ts
│   │   ├── routes/
│   │   ├── core/               # Auth, Authorization, Audit, etc
│   │   ├── modules/            # Tenants, Users, Roles, Courses, etc
│   │   ├── middlewares/
│   │   ├── database/
│   │   └── utils/
│   └── dist/                   # Compilado (será criado após npm run build)
│
└── frontend/
    ├── .env                    # Variáveis de ambiente (CRIADO ✅)
    ├── package.json            # Dependências (INSTALADO ✅)
    ├── vite.config.ts
    ├── node_modules/           # Pacotes npm (INSTALADO ✅)
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── pages/              # 15 páginas criadas ✅
        ├── components/
        ├── contexts/
        ├── services/
        ├── routes/
        └── layouts/
```

---

## 🎯 Comandos Essenciais (após instalar Node.js)

### Backend

```bash
cd backend

# Compilar TypeScript
npm run build

# Executar migrations e seed (primeira vez)
npm run migrate
npm run seed

# Iniciar em modo desenvolvimento (hot-reload)
npm run dev

# Iniciar em produção
npm start
```

### Frontend

```bash
cd frontend

# Desenvolvimento com hot-reload (Vite)
npm run dev

# Build para produção
npm run build

# Preview da build
npm run preview
```

---

## 🗄️ Banco de Dados

### Primeira execução (importante!)

```bash
cd backend
npm run migrate    # Cria tabelas e schema
npm run seed       # Popula dados iniciais e usuário admin
```

### Credenciais padrão (após seed):
- **E-mail:** admin@schoolhub.com.br
- **Senha:** Admin@123456

**⚠️ MUDE ISSO EM PRODUÇÃO!**

---

## 🌐 Acessar a Aplicação

### Backend rodando:
```bash
cd backend
npm run dev
# Servidor: http://localhost:3001
# API disponível em: http://localhost:3001/api/v1
```

### Frontend rodando (em outro terminal):
```bash
cd frontend
npm run dev
# Aplicação: http://localhost:5173
```

### Acesso:
1. Abra http://localhost:5173 no navegador
2. Faça login com admin@schoolhub.com.br / Admin@123456
3. Dashboard aparecerá com opções de gerenciar:
   - Cursos
   - Turmas
   - Alunos
   - Funcionários
   - Aulas
   - Chamada (Attendance)
   - Usuários
   - Perfis
   - Auditoria
   - Backup

---

## 🛠️ Configuração do Backend (.env)

As seguintes variáveis estão pré-configuradas para desenvolvimento:

```env
NODE_ENV=development
PORT=3001
DB_PATH=./data/school.db
JWT_SECRET=sua-chave-super-secreta-jwt-mude-em-producao-2026
CORS_ORIGIN=http://localhost:5173
ADMIN_EMAIL=admin@schoolhub.com.br
ADMIN_PASSWORD=Admin@123456
```

**Para produção**, mude:
- `JWT_SECRET` → uma string aleatória forte
- `ADMIN_PASSWORD` → senha segura
- `CORS_ORIGIN` → domínio real
- `LOG_LEVEL` → production

---

## 🔐 Arquitetura de Segurança

✅ **Implementado:**
- Autenticação JWT (access + refresh tokens)
- RBAC dinâmico por banco de dados
- Soft deletes (dados nunca são apagados)
- Auditoria completa (quem fez quê, quando, de onde)
- Isolamento multi-tenant via `tenant_id`
- Hash de senhas com bcryptjs
- CORS restritivo
- Rate limiting
- Helmet (segurança de headers HTTP)

---

## 📊 Tecnologias

### Backend
- Node.js 18+
- TypeScript
- Express.js
- SQLite + better-sqlite3
- JWT
- Zod (validação)
- Pino (logs)
- node-cron (agendador)

### Frontend
- React 18+
- TypeScript
- Vite
- Material-UI v5
- TanStack Query v5
- React Hook Form
- Zod
- Axios
- date-fns

---

## ❓ Troubleshooting

### Erro: "npm: command not found"
→ Instale Node.js 18+ (veja instruções acima)

### Erro ao compilar better-sqlite3
→ Certifique-se que tem Microsoft C++ Build Tools (VS Build Tools)
→ No Windows, instale: https://visualstudio.microsoft.com/visual-cpp-build-tools/

### Porta 3001 já está em uso
```bash
# Encontrar processo
netstat -ano | findstr :3001

# Mudar porta no .env
PORT=3002
```

### Porta 5173 já está em uso
```bash
# Vite usa porta aleatória se estiver ocupada
# Ou altere em vite.config.ts
```

---

## 📝 Próximos Passos

1. **Instale Node.js 18+** no sistema Windows
2. Execute `npm run build` no backend
3. Execute `npm run migrate && npm run seed` no backend
4. Inicie `npm run dev` em backend e frontend
5. Abra http://localhost:5173
6. Faça login e comece a usar! 🎉

---

## 📞 Suporte

Se tiver dúvidas:
1. Verifique se Node.js está instalado: `node --version`
2. Verifique se npm funciona: `npm --version`
3. Delete `node_modules` e reinstale: `npm install --ignore-scripts`
4. Limpe cache: `npm cache clean --force`

---

**Data de criação:** 26 de julho de 2026
**Versão:** 1.0.0
**Status:** Pronto para desenvolvimento ✅
