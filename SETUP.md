# 🚀 Setup Guia — SchoolHub

## ✅ Versionamento Configurado

- ✓ Repositório Git inicializado
- ✓ Conectado ao GitHub
- ✓ Branch `develop` criada
- ✓ Semantic Versioning (SemVer)
- ✓ Conventional Commits
- ✓ GitHub Actions CI/CD

## 📖 Documentação

- [VERSIONING.md](./VERSIONING.md) — Estratégia de versionamento
- [WORKFLOW.md](./WORKFLOW.md) — Fluxo de desenvolvimento
- [README.md](./README.md) — Documentação do projeto

## 🔧 Próximos Passos

### 1. Primeiro Push

```bash
# Na branch master
git checkout master
git push -u origin master

# Criar primeira tag
git tag -a v1.0.0-alpha.1 -m "Versão alpha inicial"
git push origin v1.0.0-alpha.1
```

### 2. Setup Backend

```bash
cd backend
npm install
npm run dev
```

Adicione ao `package.json`:
```json
{
  "scripts": {
    "lint": "eslint src --ext .ts",
    "type-check": "tsc --noEmit",
    "build": "tsc",
    "test": "jest",
    "test:coverage": "jest --coverage"
  }
}
```

### 3. Setup Frontend

```bash
cd frontend
npm install
npm run dev
```

Adicione ao `package.json`:
```json
{
  "scripts": {
    "lint": "eslint src --ext .tsx,.ts",
    "type-check": "tsc --noEmit",
    "build": "vite build",
    "test": "vitest",
    "test:coverage": "vitest --coverage"
  }
}
```

### 4. GitHub Settings

Na página do repositório GitHub:

**Settings → Branches → Branch Protection Rules**

Para `master`:
- ✓ Require status checks to pass
- ✓ Require code reviews (1-2)
- ✓ Require branches to be up to date

Para `develop`:
- ✓ Require status checks to pass
- ✓ Require at least 1 review (opcional)

**Actions → Secrets**

Se precisar de variáveis:
```
CODECOV_TOKEN (para upload de coverage)
DEPLOY_KEY (para deploy)
```

### 5. Primeira Feature

```bash
git checkout develop
git pull origin develop
git checkout -b feature/setup-auth

# Fazer mudanças...
git commit -m "feat(auth): setup JWT and bcrypt"
git push -u origin feature/setup-auth
```

Criar PR no GitHub → merge para `develop`

### 6. Release

Quando pronto:

```bash
git checkout develop
git pull origin develop

# Atualizar VERSION
echo "1.0.0" > VERSION

git add VERSION
git commit -m "chore: bump version to 1.0.0"
git push origin develop

# Para master
git checkout master
git pull origin master
git merge develop
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin master v1.0.0
```

GitHub Actions automaticamente:
- ✅ Cria release
- ✅ Gera changelog
- ✅ Marca como estável ou prerelease

## 📊 Workflows Disponíveis

| Workflow | Trigger | Ação |
|----------|---------|------|
| `ci-backend.yml` | Push/PR para develop/master | Lint, type-check, build, test |
| `ci-frontend.yml` | Push/PR para develop/master | Lint, type-check, build, test |
| `validate-commits.yml` | PR aberto | Valida Conventional Commits |
| `release.yml` | Tag `v*` criada | Cria release automático |

## 🎯 Checklist Final

- [ ] Git inicializado ✓
- [ ] Conectado ao GitHub ✓
- [ ] Branch develop criada ✓
- [ ] Workflows CI/CD configurados ✓
- [ ] Documentação de versionamento ✓
- [ ] Backend e Frontend prontos com npm scripts
- [ ] Branch protection rules configuradas
- [ ] Primeira tag criada (`v1.0.0-alpha.1`)
- [ ] Primeira feature iniciada

## 💡 Dicas

- Use `git log --oneline` para ver commits
- Use `git tag` para listar tags
- Use `git show v1.0.0` para ver detalhes de uma tag
- Sempre faça PR para develop antes de master
- Master só recebe merges de release branches

---

**Status**: ✅ Versionamento e CI/CD configurado  
**Próximo**: Fazer primeiro push de master e criar tag inicial
