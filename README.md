# NEXO — SaaS multiusuário com Supabase

Projeto-base para GitHub Pages + Supabase. Inclui login, área do cliente, painel administrativo, cadastro de clientes via Edge Function, renovação/bloqueio via RPC e arquivos privados por usuário.

> Este projeto é uma base inicial. Configure o Supabase, publique a Edge Function e teste em um projeto de desenvolvimento antes de usar com clientes reais.

## 1. Configurar Supabase

1. Crie um projeto no Supabase.
2. Abra `src/config/supabase.js`.
3. Substitua `SUPABASE_URL` e `SUPABASE_ANON_KEY` pelos dados de **Project Settings → API**. Use a chave pública `anon`/publishable. Nunca use `service_role` no navegador.
4. No SQL Editor, execute todo o arquivo `supabase/migrations/001_initial_schema.sql`.

## 2. Criar o primeiro administrador

1. No Supabase, abra **Authentication → Users** e crie seu usuário.
2. O trigger cria automaticamente o perfil como `client`.
3. No SQL Editor, promova seu usuário (troque pelo seu e-mail):

```sql
update public.profiles
set role = 'admin',
    status = 'active',
    access_until = now() + interval '10 years'
where email = 'SEU_EMAIL';
```

4. Confirme:

```sql
select email, role, status, access_until
from public.profiles
where email = 'SEU_EMAIL';
```

## 3. Publicar a Edge Function

Instale e autentique a Supabase CLI, associe o diretório ao projeto e publique:

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy admin-create-user
```

A função usa os secrets padrão `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`, disponíveis no ambiente das Edge Functions. Se seu projeto exigir configuração explícita, defina-os em **Project Settings → Edge Functions → Secrets**. A service role fica somente no servidor.

## 4. Publicar no GitHub Pages

1. Envie todos os arquivos deste projeto para a raiz do repositório GitHub.
2. Em **Settings → Pages**, escolha a branch e a pasta raiz (`/root`).
3. Aguarde a publicação.
4. Abra o endereço publicado.

O projeto usa caminhos relativos (`./`) para funcionar também em repositórios GitHub Pages com subcaminho.

## 5. Fluxo de acesso

- `admin`: direcionado para `admin.html`.
- `client`: direcionado para `app.html`.
- Usuário bloqueado ou vencido: sessão encerrada e retorno ao login.
- Cada cliente envia arquivos para uma pasta cujo prefixo é seu UUID.
- RLS e políticas do Storage são a proteção real; os guards JavaScript são apenas proteção de interface.

## 6. Testes obrigatórios antes de produção

- Teste com uma conta administradora e duas contas clientes separadas.
- Verifique que cada cliente só lista e acessa seus próprios arquivos.
- Teste bloqueio, vencimento e renovação.
- Confira as políticas RLS no Supabase.
- Configure domínio, HTTPS, política de privacidade, backups e monitoramento.
- Considere exigir confirmação de e-mail e fluxo de redefinição de senha antes de produção.

## Observações

- O login não aceita credenciais na URL. Nunca coloque e-mail/senha em query string.
- A interface ainda não implementa pagamentos automáticos; renovação é manual pelo administrador.
- O status e a expiração são verificados no frontend e nas operações administrativas, mas regras de negócio críticas devem permanecer no banco/servidor.
- O painel administrativo lista perfis via RLS. O `is_admin()` é usado nas políticas e RPCs.
