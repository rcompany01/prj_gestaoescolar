# Estratégia de Versionamento — SchoolHub

## Semantic Versioning (SemVer)

Usamos **Semantic Versioning 2.0.0** para rastrear versões.

### Formato: `MAJOR.MINOR.PATCH[-PRERELEASE]`

- **MAJOR**: Mudanças incompatíveis com versões anteriores
- **MINOR**: Novos recursos compatíveis com versões anteriores
- **PATCH**: Correções de bugs compatíveis
- **PRERELEASE**: Alpha (α), Beta (β), Release Candidate (rc)

### Exemplos:
- `1.0.0` — Primeira versão de produção estável
- `1.1.0` — Nova feature
- `1.1.1` — Bug fix
- `2.0.0` — Breaking change
- `1.0.0-alpha.1` — Versão alpha

## Conventional Commits

Usamos **Conventional Commits** para mensagens estruturadas:

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Tipos:
- `feat:` Nova funcionalidade (gera MINOR)
- `fix:` Correção de bug (gera PATCH)
- `docs:` Apenas documentação
- `style:` Formatação (não afeta lógica)
- `refactor:` Refatoração (sem mudança funcional)
- `perf:` Melhoria de performance
- `test:` Testes
- `chore:` Dependências, build, CI/CD

### Breaking Changes:
```
feat!: Descrição da mudança incompatível

BREAKING CHANGE: descrição detalhada
```

Gera MAJOR version.

## Workflow de Release

1. **Desenvolvimento**: commits convencionais em `develop`
2. **Staging**: merge para `staging`, testes finais
3. **Release**: criar tag e release no GitHub
4. **Produção**: merge para `main`

## Tagging

```bash
# Criar tag localmente
git tag -a v1.0.0 -m "Release v1.0.0"

# Enviar tags
git push origin v1.0.0

# Ou todas:
git push origin --tags
```

## Automatização

Use GitHub Actions para:
- Auto-incrementar versão
- Gerar changelog
- Criar releases automaticamente

Veja `.github/workflows/release.yml` para automação.

---

**Início**: v1.0.0-alpha.1 (Jul 2026)
