# Workflow de Desenvolvimento — SchoolHub

## Branches

- **master**: Produção estável. Só recebe tags de release.
- **develop**: Desenvolvimento contínuo. Integração de features.
- **feature/xyz**: Features isoladas a partir de `develop`.
- **bugfix/xyz**: Correções a partir de `develop`.
- **hotfix/xyz**: Correções urgentes a partir de `master`.

## Fluxo de Trabalho

### 1️⃣ Iniciar Feature

```bash
git checkout develop
git pull origin develop
git checkout -b feature/nome-descritivo
```

### 2️⃣ Desenvolver com Conventional Commits

```bash
# Exemplos:
git commit -m "feat(auth): adicionar login com 2FA"
git commit -m "fix(users): corrigir bug de soft delete"
git commit -m "docs: atualizar README"
```

**Tipos válidos**: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`

### 3️⃣ Push e Pull Request

```bash
git push -u origin feature/nome-descritivo
```

Crie PR no GitHub:
- Título segue Conventional Commits
- Descrição descreve mudanças e testes
- Aguarde CI passar (linting, testes, build)

### 4️⃣ Review e Merge

- Code review obrigatório
- CI deve passar 100%
- Merge para `develop`

### 5️⃣ Release (Staging)

Quando `develop` está pronto para lançar:

```bash
git checkout develop
git pull origin develop
git checkout -b release/v1.2.0
# Fazer ajustes finais, atualizar CHANGELOG se houver
git push -u origin release/v1.2.0
# Criar PR, merge para master e develop
```

### 6️⃣ Tag e Release (Produção)

```bash
git checkout master
git pull origin master
git tag -a v1.2.0 -m "Release v1.2.0 - Descrição breve"
git push origin v1.2.0
```

GitHub Actions vai:
- ✅ Criar release automaticamente
- ✅ Gerar notas (changelog automático)
- ✅ Marcar como prerelease se for alpha/beta

## CI/CD Pipeline

### Acionadores:

- **Push/PR para develop ou master**: Roda CI completo
- **Push de tag `v*`**: Cria release automático

### Verificações:

```
✓ Node.js 18.x e 20.x
✓ npm install
✓ Linting (ESLint)
✓ Type checking (TypeScript)
✓ Build
✓ Tests
✓ Coverage (Codecov)
```

## Hotfix (Emergência)

```bash
git checkout master
git pull origin master
git checkout -b hotfix/problema-critico
# Fix...
git push -u origin hotfix/problema-critico
# PR → master e develop
git tag -a v1.1.1 -m "Hotfix urgente"
git push origin v1.1.1
```

## Versionamento Automático

Baseado em commits:

```
feat → v1.1.0 (MINOR)
fix  → v1.0.1 (PATCH)
feat! → v2.0.0 (MAJOR - breaking change)
```

---

**Resumo**: `feature → PR → develop → release branch → master → tag → release automático`
