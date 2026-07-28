# SchoolHub

**SaaS de Gestão Escolar** — Plataforma completa para administração de escolas.

## 📋 Stack

- **Backend**: Node.js 18+, Express.js, TypeScript, SQLite
- **Frontend**: React, TypeScript, Vite, Material UI
- **Deployment**: cPanel shared hosting

## 🚀 Quick Start

```bash
# Setup backend
cd backend
npm install
npm run dev

# Setup frontend (em outro terminal)
cd frontend
npm install
npm run dev
```

## 📦 Versionamento

Usamos **Semantic Versioning (SemVer)** com **Conventional Commits**.

Veja [VERSIONING.md](./VERSIONING.md) para detalhes.

**Versão atual**: v1.0.0-alpha.1

## 📁 Estrutura

```
├── backend/          # API Node.js
├── frontend/         # App React
├── VERSIONING.md     # Guia de versionamento
├── CONTEXTO_PROJETO.md
└── VERSION          # Arquivo de versão
```

## 🔐 Segurança

- Multi-tenant com isolamento completo
- RBAC (Role-Based Access Control) dinâmico
- Soft delete em todos os dados críticos
- Auditoria de todas as mudanças

## 📝 Licença

Privado — SchoolHub SaaS
