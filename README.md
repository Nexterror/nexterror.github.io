# Nexo — SaaS multiusuário com Supabase

Base inicial de uma plataforma SaaS com:
- Login por e-mail e senha.
- Cadastro de clientes somente pelo administrador.
- Área individual por cliente.
- Workspace e pasta privada no Supabase Storage.
- Painel administrativo.
- Renovação de acesso em períodos de 30 dias.
- Bloqueio por vencimento, com RLS no banco.
- Frontend em HTML, CSS e JavaScript (ES Modules).

## 1. Pré-requisitos
- Node.js 20 ou superior.
- Projeto Supabase.
- Supabase CLI para publicar a Edge Function (recomendado).

## 2. Configurar o Supabase
1. Crie um projeto em https://supabase.com.
2. Abra SQL Editor e execute todo o arquivo `supabase/migrations/001_initial_schema.sql`.
3. Em Project Settings > API, copie Project URL e a chave `anon`/publishable.
4. Copie `.env.example` para `.env.local` e preencha:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

A chave `service_role` NÃO deve ser colocada no `.env.local`, frontend ou Git.

## 3. Criar o primeiro administrador
1. No Supabase, abra Authentication > Users.
2. Crie uma conta com o e-mail que será seu administrador.
3. No SQL Editor, execute, substituindo o e-mail:
```sql
update public.profiles
set role = 'admin', access_until = now() + interval '10 years', status = 'active'
where email = 'seu-email@exemplo.com';
```
4. Entre no sistema com essa conta. O painel administrativo abrirá automaticamente.

Não existe cadastro público. Contas de clientes são criadas no painel administrativo.

## 4. Publicar a Edge Function de criação de clientes
A criação de usuário usa a API administrativa do Supabase, que exige a chave secreta no servidor.

Com Supabase CLI instalado e projeto vinculado:
```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=SUA_SERVICE_ROLE_KEY
supabase functions deploy admin-create-user
```

A URL e as chaves padrão do projeto são disponibilizadas no ambiente das Edge Functions. Se o projeto exigir configuração explícita, defina também `SUPABASE_URL` e `SUPABASE_ANON_KEY` como secrets.

A função valida o JWT e confirma `role=admin` no banco antes de criar a conta. Não desative a validação JWT da função.

## 5. Rodar localmente
Na pasta do projeto:
```bash
npm install
npm run dev
```
Abra a URL exibida pelo Vite, normalmente `http://localhost:5173`.

Para validar a versão de produção:
```bash
npm run build
npm run preview
```

## 6. Como funciona a regra de 30 dias
- Ao criar o cliente, o trigger do banco cria o perfil e o workspace e define `access_until = agora + 30 dias`.
- No painel, o botão `+30 dias` renova o prazo. Se o prazo já venceu, conta 30 dias a partir do momento da renovação.
- Quando `access_until` fica no passado, as políticas RLS negam acesso aos dados e arquivos.
- A rotina `pg_cron` tenta marcar o perfil como `blocked` a cada 15 minutos.
- A interface também encerra a sessão se o perfil estiver vencido ou bloqueado.

**Importante:** a rotina de cron é uma camada operacional extra. A proteção principal é a condição de prazo nas políticas RLS, então não depende de a rotina executar exatamente no minuto do vencimento.

## 7. Sobre as pastas pessoais
O Supabase Storage usa pastas virtuais. Cada arquivo é salvo em:
`client-files/<UUID-DO-CLIENTE>/<arquivo>`

O bucket é privado. As políticas impedem que um cliente leia ou envie arquivos em nome de outro cliente. A pasta é criada logicamente pelo primeiro upload; o workspace do cliente é criado automaticamente no banco.

## 8. Antes de colocar em produção
- Configure domínio e HTTPS.
- Configure políticas de senha e proteção contra abuso no Supabase Auth.
- Defina limites de tamanho e tipos de arquivo permitidos no bucket.
- Configure backups e monitore logs das Edge Functions.
- Revise CORS para permitir somente seu domínio.
- Implemente integração com gateway de pagamento se quiser confirmação automática (Pix/cartão/boleto). Nesta versão, a renovação é registrada manualmente pelo administrador.
- Se for usar dados sensíveis, faça revisão de segurança e privacidade/LGPD antes de operar.

## 9. Estrutura
```text
.
├── index.html
├── app.html
├── admin.html
├── src/
│   ├── config/
│   ├── middleware/
│   ├── pages/
│   ├── services/
│   └── styles/
└── supabase/
    ├── functions/admin-create-user/
    └── migrations/
```

## Limitações desta primeira versão
O projeto entrega a base funcional de autenticação, isolamento de arquivos, painel de administração e renovação manual. Ainda não inclui gateway de cobrança automática, envio de lembretes, recuperação de senha por tela própria, auditoria completa ou gestão avançada de documentos.
