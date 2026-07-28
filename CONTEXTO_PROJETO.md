# SchoolHub — Contexto Completo do Projeto (para retomar em outra sessão)

Cole este documento inteiro como primeira mensagem em uma nova sessão do Claude Code para retomar o projeto com contexto completo.

## O que é o projeto

SchoolHub é uma plataforma **SaaS multi-tenant de gestão escolar**, produto comercial real (não é protótipo descartável). Diretório de trabalho: `D:\docs_rafael\docs_CloudeCode\prjGestaoEscolar`.

**Stack definida:**
- Backend: Node.js 18+, TypeScript, Express.js, SQLite (better-sqlite3), JWT, bcrypt, Zod, Pino, node-cron
- Frontend: React, TypeScript, Vite, Material UI, React Router, Axios, React Hook Form, TanStack Query
- Arquitetura: Clean Architecture, SOLID, Repository Pattern, Service Layer, Dependency Injection, Modular
- Deploy alvo: cPanel hospedagem compartilhada, Node.js 18+

**Regras de negócio fixas:**
- Todas as tabelas de negócio têm: `id, uuid, tenant_id, created_at, updated_at, deleted_at, created_by, updated_by`
- Soft delete em tudo — nunca apagar de verdade dados críticos
- RBAC totalmente dinâmico (armazenado em banco, não hardcoded)
- Engine de auditoria captura todas as mudanças
- Isolamento multi-tenant: toda query filtra por `tenant_id` vindo do JWT
- Perfis: Administrador (global/super admin), Diretor (tenant), Secretaria (tenant), Inspetor (tenant)

## ⚠️ Situação atual do ambiente — MUITO IMPORTANTE

Existem **dois backends** no projeto:

1. **Backend real** (`backend/src/**/*.ts`) — arquitetura completa em TypeScript com Clean Architecture, SQLite via `better-sqlite3`, migrations SQL, RBAC dinâmico. **Não está rodando** porque falta Python 3 + toolchain de compilação (`node-gyp`) na máquina de desenvolvimento para compilar o binário nativo do `better-sqlite3`. Decisão tomada: **continuar no modo DEMO por enquanto**, sem migrar para MySQL nem instalar toolchain — só revisitar isso quando for necessário.

2. **Backend DEMO** (`backend/quick-start.js`) — é o que está **realmente em uso** hoje. Servidor Express único, sem TypeScript, com "banco de dados" em JSON persistido em `backend/data/demo-db.json`. Todos os recursos (tenants, courses, classes, students, users, enrollments) são arrays nesse JSON. **Toda a funcionalidade construída até agora foi implementada aqui, não no backend TS real.**

### Como rodar

Node.js está instalado em `E:\Program Files\nodejs` (não está no PATH do sistema — sempre usar caminho completo ou setar `$env:PATH` antes).

```powershell
# Backend (porta 3001)
cd D:\docs_rafael\docs_CloudeCode\prjGestaoEscolar\backend
& "E:\Program Files\nodejs\node.exe" quick-start.js

# Frontend (porta 5173)
$env:PATH = "E:\Program Files\nodejs;$env:PATH"
cd D:\docs_rafael\docs_CloudeCode\prjGestaoEscolar\frontend
& "E:\Program Files\nodejs\npm.cmd" run dev
```

Credenciais padrão do super admin: `admin@schoolhub.com.br` / `Admin@123456`

### Armadilhas conhecidas do ambiente
- O comando `node` puro não é reconhecido no PowerShell nem no Bash — sempre usar o caminho completo do executável.
- Os processos em background do backend/frontend morrem sozinhos com frequência nesta sessão (motivo não totalmente claro — possivelmente throttling do ambiente). Sempre verificar com uma navegação de teste se `localhost:5173` e `localhost:3001` respondem antes de assumir que estão de pé; reiniciar quando necessário com `Get-Process node | Stop-Process -Force` seguido de novo start.
- Cliques via ferramenta de automação de navegador (`computer` do Claude Browser) às vezes **não disparam de verdade** nos componentes MUI (Select, IconButton) nesta sessão — sintoma: nenhuma nova requisição de rede aparece após o clique. Workaround que funciona de forma confiável: usar `javascript_tool` para disparar eventos diretamente:
  - Botões: `elemento.click()` funciona.
  - MUI `Select`/combobox: precisa disparar `mousedown` + `mouseup` + `click` manualmente (MUI escuta `mousedown` para abrir o menu popup).
  - Sempre envolver o código em `(function(){ ... })()` (IIFE) porque o contexto de execução do `javascript_tool` persiste variáveis `const`/`let` entre chamadas na mesma página, causando `SyntaxError: Identifier already declared` se reusar nomes.
- Depois de editar `quick-start.js`, é preciso **matar e reiniciar o processo node** — não há hot-reload no backend demo.
- O frontend tem HMR (Vite) — edições em `.tsx` recarregam sozinhas, mas isso pode acontecer *entre* uma navegação e um clique seguinte, invalidando refs antigas. Se um clique não gerar efeito, tentar reler a página (`read_page`) antes de clicar de novo.
- Sempre validar `demo-db.json` com `node -e "JSON.parse(...)"` depois de editar manualmente — é fácil deixar vírgula sobrando ao remover um registro de teste.

## O que já foi implementado (testado e funcionando)

### Multi-tenancy e autenticação
- Login com JWT (access + refresh token)
- Sistema de tenants (escolas): criar, editar, excluir, listar, com validação de nome duplicado
- **Troca de contexto de tenant sem novo login**: super admin pode "Acessar escola" (`POST /system/tenants/:uuid/enter`) que gera novo JWT com `tenantId`/`tenantSlug`, e "Sair" (`POST /system/exit-tenant`) para voltar ao modo global. Header mostra chip da escola ativa.
- **Isolamento real de dados por tenant**: todos os recursos (courses, classes, students, staff) são filtrados por `tenant_id` no backend. Super admin fora de um tenant vê tudo; dentro de um tenant, só vê os dados daquela escola. Criar dados exige estar dentro de um tenant.

### Cadastros (CRUD completo)
- Escolas (Tenants), Cursos (Courses), Turmas (Classes), Alunos (Students), Staff/Equipe de Trabalho, Users, Roles — todos com listagem paginada, criar, editar, excluir (soft delete)

### Matrícula de alunos em turmas (relação N:N)
- Modelo: tabela `enrollments` (no demo) / `student_enrollments` (no backend TS real) ligando `studentId` ↔ `classId`, com `tenant_id`
- **Duas vias de matrícula**, ambas implementadas e testadas:
  1. Pela tela de **Aluno**: botão "Turmas do aluno" abre dialog mostrando as turmas em que já está matriculado (com opção de remover) + combobox para vincular a uma nova turma (já filtra turmas onde ele já está)
  2. Pela tela de **Turma**: botão "Alunos" abre dialog mostrando os alunos matriculados (com opção de remover) + combobox para adicionar alunos (já filtra quem já está matriculado)
- Endpoints backend: `POST /students/:uuid/enroll`, `GET /classes/:uuid/students`, `DELETE /classes/:classUuid/students/:studentUuid`, `GET /students/:uuid/classes`

### Importação em lote de alunos via CSV
- Botão "Importar CSV" na tela de Alunos, com dialog de instruções (layout esperado) e botão para baixar um modelo `.csv`
- Layout: colunas `nome` (obrigatório), `whatsapp` (obrigatório), `data_nascimento` (opcional, formato `dd/mm/aaaa`). Separador aceito: `;` ou `,`
- **Importação é tudo-ou-nada**: valida todas as linhas antes de inserir qualquer uma; se qualquer linha tiver erro, nada é importado e a lista completa de erros (por linha) é retornada
- Validação real de datas (rejeita `31/13/2010`, não só o formato)
- Endpoint: `POST /students/import` (multipart, usa `multer`)

### Cadastro de Aluno — campos e validações
- Nome (obrigatório), WhatsApp (**obrigatório**, validado em 3 camadas: frontend, backend no create/update, backend na importação CSV), Data de nascimento (opcional), **Status** (Ativo/Inativo, select), **Foto** (upload de imagem convertida para base64 no client, limite 500KB, sem endpoint de arquivo estático — fica embutida no JSON)

## Padrões de código estabelecidos (seguir nos próximos recursos)

- Backend demo (`quick-start.js`): recursos genéricos usam `createCrudEndpoints(resource, dataArray)` que já cuida de isolamento por tenant, soft delete e persistência. Para validações específicas de um recurso (ex: campo obrigatório), adicionar `if (resource === 'nome_do_recurso') { ... }` dentro do POST/PUT genérico, **não duplicar a rota**.
- Rotas específicas (ex: `/students/:uuid/enroll`, `/students/import`) devem ser registradas **antes** da chamada de `createCrudEndpoints` para o mesmo recurso, e antes da rota catch-all (`app.all(/^\/api\/v1\//, ...)`) que existe no fim do arquivo e responde `{status:'ok', data:[]}` para qualquer coisa não mapeada — **se uma chamada "funciona" mas não persiste nada, suspeitar primeiro dessa rota catch-all ou de URL duplicada** (ver armadilha abaixo).
- **Armadilha já caída nela uma vez**: o `api` (axios, `frontend/src/services/api.ts`) já tem `baseURL: '/api/v1'`. Chamadas manuais com `api.post('/api/v1/...')` duplicam o prefixo (`/api/v1/api/v1/...`), caem na rota catch-all, retornam 200 mas não fazem nada. Sempre usar caminhos relativos (`/students/...`) nas chamadas via `api`.
- Frontend: páginas de listagem seguem o padrão `useQuery` (TanStack Query) + `DataTable` genérico (`components/common/DataTable.tsx`) + `PageHeader` (aceita `action` único ou `actions[]` para múltiplos botões). Mutations sempre chamam `qc.invalidateQueries` no sucesso.
- Uploads/multipart: **não usar** a instância `api` (axios) para enviar `FormData` — o header `Content-Type: application/json` fixo da instância atrapalha o boundary do multipart. Usar `fetch` direto com `Authorization: Bearer ${getAccessToken()}`, seguindo o padrão já usado em `handleFileSelected` no `Students/index.tsx`.
- Ao criar dialogs de "gerenciar relação N:N" (como Turma↔Aluno), seguir o padrão já usado: lista dos já vinculados com botão de remover + combobox filtrado (excluindo quem já está vinculado) + botão de adicionar. Já existe em duas telas (Classes e Students), reaproveitar a estrutura.
- Sempre que uma sessão de teste inserir dados fake no `demo-db.json` via curl/UI, **limpar depois** editando o JSON diretamente (e validar com `node -e "JSON.parse(...)"`), para não poluir os dados reais do usuário.

## Plano mestre — Status por fase

### ✅ Concluído
- Arquitetura multi-tenant com isolamento real
- Autenticação JWT + troca de contexto de tenant sem logout
- CRUD de Escolas, Cursos, Turmas, Alunos, Staff, Users, Roles
- Matrícula Aluno↔Turma (N:N) nas duas direções, com remoção
- Importação de alunos em lote via CSV (tudo-ou-nada, validação real)
- Campos de Status e Foto no cadastro de Aluno
- Validação de WhatsApp obrigatório em 3 camadas

### 🔴 Prioridade alta / pendente
- **Relatórios** (módulo `Relatórios` já existe no RBAC seed do backend real, mas sem nenhuma implementação, nem no backend TS nem no demo)
- Levar as mesmas melhorias de Aluno (Status, Foto, validações) para outros cadastros como Staff, se fizer sentido
- Considerar se outros recursos (Turmas, Cursos) também precisam de campo Status visível/editável na UI (hoje só aparece, não há select para mudar)

### 🟡 Prioridade média
- Migrar do backend DEMO (`quick-start.js`) para o backend TypeScript real quando houver Python 3 + toolchain de compilação disponível (ou decidir migrar para MySQL para fugir da compilação nativa — avaliado e adiado a pedido do usuário)
- Sincronizar os endpoints novos criados no demo (enroll, import CSV, classes↔students) com o backend TS real, que ainda não os tem implementados (o backend real já tem a tabela `student_enrollments` e métodos de enroll/dropout/reactivate no `student.repository.ts`, mas não tem endpoint de importação CSV nem os endpoints de listagem inversa criados no demo)

### 🟢 Prioridade baixa
- Testes automatizados (nenhum existe ainda)
- Deploy em cPanel
- Endpoint de upload de foto para arquivo estático em vez de base64 embutido no JSON (o base64 funciona mas infla o `demo-db.json`; no backend real valeria a pena ter upload de arquivo de verdade com pasta de uploads servida estaticamente)

## Preferências de trabalho do usuário (observadas nesta sessão)

- Prefere que eu **teste de verdade no navegador** (via Claude Browser) antes de reportar algo como concluído, não só ler o código
- Gosta de ver a causa raiz explicada quando algo quebra (ex: explicação clara de por que a URL duplicada quebrava a matrícula), não só "consertei"
- Quer que dados de teste inseridos durante debugging sejam limpos do `demo-db.json` depois
- Comunicação em português
