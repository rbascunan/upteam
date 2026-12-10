<p align="center"><a href="#english">English</a> · <a href="#español">Español</a></p>

<a id="english"></a>

# UpTeam · Measure and reward your community with StellarPoints

UpTeam organizes the members of any community (tech, Web3, educational or social): it records their contributions, adds up StellarPoints, assigns levels and hands out rewards. Every points movement is recorded publicly and verifiably on the Stellar blockchain (Testnet).

StellarPoints are not transferred as tokens to members' wallets. The blockchain is used as an immutable ledger: every movement leaves a public trace that anyone can audit on Stellar Explorer.

**Demo:** https://v0-upteams.vercel.app

## Table of contents

- [The problem we solve](#the-problem-we-solve)
- [Features](#features)
- [Public community link](#public-community-link)
- [How it works on Stellar](#how-it-works-on-stellar)
- [Statuses in the app](#statuses-in-the-app)
- [Costs](#costs)
- [Security](#security)
- [Testnet limitations](#testnet-limitations)
- [Moving to Mainnet](#moving-to-mainnet)
- [Tech stack](#tech-stack)
- [Smart contract: Monthly Prize (Soroban)](#smart-contract-monthly-prize-soroban)
- [Hackathon requirements](#hackathon-requirements)
- [Project structure](#project-structure)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Changelog](#changelog)
- [Roadmap](#roadmap)

## The problem we solve

Communities grow thanks to the effort of their members, but that effort is almost never measured:

| Before | With UpTeam |
|---|---|
| Contributions scattered across chats and spreadsheets | Everything recorded in one place |
| Nobody knows who contributes the most | Visible and fair ranking |
| Rewards without clear criteria | Rewards verifiable on Stellar |

**What sets us apart:** every movement is stored on the Stellar blockchain so anyone can check it, and an AI assistant suggests how many points to award to avoid manual work.

UpTeam was built by community members who live this problem month after month.

## Features

| Section | Route | Description |
|---|---|---|
| Home / Access | `/login` | Landing page with the sign-in and sign-up form at the top. |
| Dashboard | `/` | Overall metrics, distribution by level, ranking, birthdays and recent activity. **Share** button to generate the public link. |
| Members | `/embajadores` | List, search, Excel import and individual profile (`/embajadores/[id]`). Add points to one member, several, or **everyone** with one click. |
| Levels | `/niveles` | Explorer, Collaborator, Creator and Ecosystem Leader. Everyone starts as Explorer and is promoted manually. |
| Rules | `/reglas` | Actions that add or subtract StellarPoints. |
| Rewards | `/premios` | Reward catalog and redemption, plus the monthly prize smart contract. |
| Log | `/registro` | History of every movement with a link to Stellar Explorer. |
| Administration | `/administracion` | Settings, audit log and Stellar accounts (public key and balance of the ledger account). |
| Public view | `/publico/[token]` | Read-only report of the community status, accessible without signing in. |

## Public community link

From the Dashboard, the **Share** button generates a unique URL (`/publico/<token>`) so the whole community can see the current status of the program: metrics, ranking and recent activity with their Stellar links.

- **Read-only:** the public view has no edit buttons and no access to panel actions.
- **Lock or publish:** the admin can pause the link at any time; while locked, the URL returns "not found".
- **Regenerate:** a new token can be created to invalidate the previous one.
- The token is stored in the `enlaces_publicos` table in Neon.

## How it works on Stellar

### Why Stellar

- Nearly free transactions: each record costs 0.00001 XLM (100 stroops).
- Confirmation in ~5 seconds, with immediate finality.
- Public explorers such as stellar.expert, where anyone can audit the history without an account.
- Free Testnet with automatic funding through Friendbot, ideal for a pilot.

### The community ledger account

The app uses a single Stellar account that acts as the program's "notary". All transactions are signed and sent from that account.

1. The first time a movement is recorded, the server generates a key pair (`Keypair.random()`).
2. It requests test funds from Friendbot (`https://friendbot.stellar.org/?addr=<public_key>`), which deposits 10,000 testnet XLM.
3. It stores the public and secret keys on the server only (the `config_stellar` table in Neon, or the `STELLAR_SECRET_KEY` variable if defined, which takes precedence).
4. Subsequent calls reuse that same account.

Members do not need a Stellar account or wallet. They are identified inside the transaction by their internal ID.

### Anatomy of a transaction

| Field | Value | Example |
|---|---|---|
| Network | `Networks.TESTNET` | Test SDF Network ; September 2015 |
| Source | Community ledger account | GCJM…QKI6 |
| Fee | `BASE_FEE` (100 stroops) | 0.00001 XLM |
| Memo (text, max 28 bytes) | Signed points | `+10 StellarPoints` |
| Operation | `manageData` | — |
| ↳ name (max 64 bytes) | Record type | `StellarPoints` |
| ↳ value (max 64 bytes) | `movementId\|memberId\|points` | `mov_123\|emb_45\|+10` |
| Timeout | 60 seconds | — |

Reward redemptions use the same format, with the memo `Premio <amount> <currency>` and a `manageData` entry named `Premio`.

**Why `manageData` instead of a payment:** it writes a key/value pair on the ledger account itself, without moving funds or creating tokens. Each transaction stays in the public history, but there are no value transfers, trustlines or asset issuance to manage.

### Full flow of a movement

1. The admin adds, subtracts or reverts points (or a reward is redeemed).
2. The movement is saved immediately in Neon Postgres, so the balance updates instantly.
3. The client calls the `registrarMovimientosStellar` Server Action (`app/actions/stellar.ts`), which runs only on the server.
4. The server loads the account from Horizon Testnet to get the sequence number.
5. It builds, signs and submits the transaction.
6. If Horizon responds with `tx_bad_seq` or a timeout, it retries up to 3 times with a 1.5 s wait.
7. Once confirmed, it stores the `tx_hash` and marks the status as `confirmado`.
8. The "View on Stellar Explorer" link appears in the Log.

Bulk operations (including "select all") are processed in batches of up to 50 movements per call, sequentially, to respect the account's sequence number.

### How to verify a movement

Anyone can audit a movement without signing in:

1. In the Log (or on the public community link), click "View on Stellar".
2. `https://stellar.expert/explorer/testnet/tx/<hash>` opens.
3. There you can see the exact date and time, the memo, the `manageData` operation with the movement and member IDs, and the account that signed it.

## Statuses in the app

| Status | Meaning |
|---|---|
| Confirmed | The transaction is on Stellar Testnet; the explorer link is shown. |
| Registering… | The movement is already saved and the transaction is being sent to Stellar. |
| Error | Recording on Stellar failed. The balance is not affected and the chip includes a retry button. |
| Historical | Movements imported before the integration was enabled; they have no blockchain transaction. |

The database is the source of truth for balances; Stellar is the public proof of each movement.

## Costs

- Fee per transaction: 0.00001 XLM.
- Friendbot provides 10,000 testnet XLM, enough for about a billion records.
- On Testnet XLM has no real value: the cost is zero.

## Security

- The secret key never reaches the browser. All signing happens in Server Actions.
- The `STELLAR_SECRET_KEY` environment variable takes precedence; the `config_stellar` table is only a fallback for the pilot.
- Inputs are validated (types, integers, max 50 per call) and texts are trimmed to Stellar's byte limits.
- No personal data is stored on the blockchain: only internal IDs and point amounts.
- The public view exposes read-only data and can be locked or regenerated at any time.

## Testnet limitations

- Stellar resets Testnet periodically (roughly every 3 months); the ledger account and its transactions are erased.
- After a reset, delete the `registro` row in `config_stellar`, or change `STELLAR_SECRET_KEY`, so the app creates a new account.

## Moving to Mainnet

1. Create a Mainnet account and fund it with real XLM.
2. Set `STELLAR_SECRET_KEY` in Vercel with the Mainnet key.
3. In `app/actions/stellar.ts`, change `Networks.TESTNET` to `Networks.PUBLIC`, Horizon to `https://horizon.stellar.org`, and remove Friendbot.
4. In `lib/stellar.ts`, change `EXPLORER_BASE` to `https://stellar.expert/explorer/public` and `STELLAR_RED` to `"Stellar Mainnet"`.

## Tech stack

- Next.js 16 (App Router, Server Actions) and React 19
- Tailwind CSS and shadcn/ui components
- Neon Postgres with Drizzle ORM
- Better Auth (email and password)
- `@stellar/stellar-sdk` v17 (Horizon, Soroban RPC, TransactionBuilder, Keypair)
- Recharts for charts and SheetJS (xlsx) for Excel import and export
- Rust + `soroban-sdk` for the smart contract
- Deployed on Vercel

## Smart contract: Monthly Prize (Soroban)

UpTeam includes a smart contract written in **Rust** and deployed on **Stellar Testnet** that rewards, every month, the member with the most StellarPoints. The contract stores the month's ranking, locks in the winner, requires the admin's approval and pays the prize in USDC. Sponsors fund the prize pool directly into the contract with `approve` + `fondear`. This way the prize does not depend on a spreadsheet or a manual transfer: the rules live in the code and anyone can review them.

- **Contract on Testnet:** [`CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A`](https://stellar.expert/explorer/testnet/contract/CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A)
- **Prize:** 10 USDC per month (Testnet USDC)
- **Public transparency page:** [`/publico/transparencia`](https://v0-upteams.vercel.app/publico/transparencia)
- **Code:** [`contracts/premio-mensual/src/lib.rs`](contracts/premio-mensual/src/lib.rs)
- **Tests:** [`contracts/premio-mensual/src/test.rs`](contracts/premio-mensual/src/test.rs)

### How it works

1. **Load the ranking.** From the **Rewards** section, the admin clicks "Load month ranking". UpTeam adds up each member's StellarPoints for that month and sends each wallet's points to the contract (`cargar_puntos`).
2. **Pick the winner.** The contract keeps track of the member with the most points. In case of a tie, the first one to reach that score wins.
3. **Approve.** The admin approves the prize (`aprobar`). From then on the month is closed and no more points can be loaded.
4. **Pay.** From **the 10th of the following month**, `pagar` can be executed and the contract transfers 10 USDC to the winner's wallet. Anyone can call this function, because the conditions are enforced by the contract, not by the caller.
5. **Verify.** Each step emits a public on-chain event that can be reviewed on Stellar Expert.

### Contract functions

| Function | Who uses it | What it does |
|---|---|---|
| `iniciar(admin, token, monto)` | Once, at deployment | Sets the admin, the payment token (USDC) and the amount |
| `cargar_puntos(periodo, embajador, puntos)` | Admin only | Records a wallet's points for the month (format `YYYYMM`, e.g. `202611`) |
| `aprobar(periodo)` | Admin only | Closes the month and confirms the winner |
| `fondear(patrocinador, monto)` | Any sponsor | Pulls USDC from the sponsor into the contract with `transfer_from`. The sponsor must sign and must have called `approve` on the USDC token first |
| `saldo()` | Anyone | Returns the USDC balance held by the contract |
| `pagar(periodo)` | Anyone | Transfers the prize to the winner if every rule is met |
| `consultar(periodo)` | Anyone | Returns the winner, their points, whether it is approved or paid, and from when it can be paid |

### Rules enforced by the contract

- The contract can be configured only once (`YaIniciado`).
- Only the admin can load points and approve, because those functions require her signature (`require_auth`).
- Zero or negative points are rejected (`PuntosInvalidos`).
- Each wallet can be loaded only once per month (`EmbajadorYaCargado`).
- After a month is approved, no more points can be loaded for it (`PeriodoYaAprobado`).
- A month without a winner cannot be approved (`SinGanador`).
- A month cannot be paid without approval (`NoAprobado`) or before the 10th of the following month (`AntesDelDia10`).
- Each month is paid only once (`YaPagado`).

### On-chain events

| Event | When it is emitted |
|---|---|
| `PuntosCargados` | When a member's points are recorded |
| `PremioAprobado` | When the month's winner is approved |
| `Fondeado` | When a sponsor deposits USDC into the contract |
| `PremioPagado` | When the prize is transferred to the winner |

### Money flow: tokens in and out

**The problem.** Ambassador communities give monthly prizes by hand: someone collects money from sponsors, keeps it in a personal account and transfers it to whoever they decide. Nobody can see where the money comes from, how much is left, or who received it.

**Who it is for.** Ambassador communities (like Stellar Comunidad Hispana) and the sponsors who fund their prizes.

**How money moves (two mechanics):**

1. **Charge with `approve` + `transfer_from`.** The sponsor first authorizes the contract on the USDC token (`approve`) for an exact amount. Then calls `fondear`, and the contract pulls that USDC into its own balance with `transfer_from`. The contract can never take more than what was approved.
2. **Hold funds and pay by rules.** The USDC stays locked in the contract. It only leaves through `pagar`: to the member with the most points, after the admin approves, from the 10th of the following month, and once per month. Not even the admin can send it anywhere else.

**Why this way.** The sponsor decides the exact amount, the community never holds the money in a personal wallet, and every movement is public on Stellar. That is real transparency instead of "trust me".

**Live demo on Testnet:**
- Contract: [`CCRV…UIM4A`](https://stellar.expert/explorer/testnet/contract/CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A), using the official Testnet USDC (`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`)
- Sponsor `approve`: [tx `4911b4…77d7`](https://stellar.expert/explorer/testnet/tx/4911b462ba9381501299f19d0521c566d8a588a43d1b1d073dbceb12db1177d7)
- Sponsor `fondear` of 20 USDC: [tx `c9f09c…6a82`](https://stellar.expert/explorer/testnet/tx/c9f09ce09a61df6f263c857ecf6d7fcb037441a8fb01b832e4a42b44fbcb6a82)
- Transparency page: [`/publico/transparencia`](https://v0-upteams.vercel.app/publico/transparencia) shows the contract's live USDC balance and every deposit and payment, each linked to Stellar Expert.

**Tests that prove nobody without permission can move funds** (they must fail, and they do):
- `un_extrano_no_puede_fondear_en_nombre_de_otro`: someone tries to pull USDC from the sponsor without the sponsor's signature.
- `no_se_puede_fondear_sin_approve`: the sponsor signs but never called `approve`.
- `un_extrano_no_puede_aprobar_el_pago`: someone who is not the admin tries to release the prize.

All 13 tests pass with `cargo test`.

## Hackathon requirements

| Component | How UpTeam uses it |
|---|---|
| **Rust** | The `premio-mensual` contract is written in Rust with `soroban-sdk` and includes unit tests (`cargo test`) |
| **Node** | The frontend uses Next.js 16 and TypeScript and connects to the contract with `@stellar/stellar-sdk` through Soroban RPC |
| **CLI** | We use `stellar-cli` to build (`stellar contract build`), deploy and initialize the contract on Testnet |
| **Testnet** | The contract and every StellarPoints movement live on Stellar Testnet |
| **Docker** | Not used, because we did not start from Scaffold Stellar. We build and deploy directly with Rust and `stellar-cli` |

### Hackathon approach

1. **A concrete problem:** communities lack a clear and fair way to measure and reward their members' contributions.
2. **An existing component:** we use Stellar ecosystem tools: Soroban, `soroban-sdk`, `stellar-cli`, `@stellar/stellar-sdk` and the official Testnet USDC token contract (SAC).
3. **A Testnet demo:** the app is live at https://v0-upteams.vercel.app and the contract runs on Testnet.

### dApp components

```
UI (Next.js · Rewards section)
        ↓
Transaction (signed on the server with @stellar/stellar-sdk)
        ↓
Contract on Testnet (premio-mensual · Soroban)
        ↓
Events (PuntosCargados · PremioAprobado · PremioPagado)
```

### Build and test the contract

```bash
cd contracts
cargo test
stellar contract build
```

## Project structure

```
app/
  (app)/                  Dashboard, members, levels, rules, rewards, log, administration
  login/                  Landing page + access
  publico/[token]/        Read-only public community view
  actions/
    datos.ts              Reads and writes in Neon
    stellar.ts            Signs and submits transactions to Stellar Testnet
    enlace-publico.ts     Create, lock and regenerate the public link
components/
  landing/                Hero with login, sections, Stellar activity and technology
  dashboard/              Widgets and "Share link" dialog
  embajadores/            List and "Add points" dialog (with select all)
contracts/
  premio-mensual/         Soroban smart contract (Rust) and its tests
lib/
  db/schema.ts            Drizzle schema (movimientos, config_stellar, enlaces_publicos…)
  data/publico.ts         Public view queries
  stellar.ts              Stellar constants and utilities
  store.tsx               App state and Stellar recording orchestration
scripts/
  importar-excel.mjs      Initial Excel import
```

## Local setup

```bash
pnpm install
pnpm dev
```

The app is available at http://localhost:3000.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Neon Postgres connection string. |
| `BETTER_AUTH_SECRET` | Yes | Secret used to sign Better Auth sessions. |
| `STELLAR_SECRET_KEY` | No (recommended) | Secret key (S…) of the ledger account. If not set, the app creates and funds a testnet account automatically. |

## Changelog

### November 27–28, 2026

**New landing page**
- The login is now a simple landing page: what UpTeam is, the problem it solves, 4 main features and who it is for, with access always at the top.
- Top menu with links to Problem, Features, Stellar and Communities.
- 3D illustrations of community, rewards and communities around the world.
- "Every point is recorded on Stellar" section with sample activity from members in different countries and their Stellar Explorer link.
- Footer with "Built with Stellar technology" and the Stellar SDK logo.
- Better contrast for the access card in dark mode.

**Language for any community**
- "Ambassadors" was replaced with "members" on the public site, so UpTeam works for any kind of community.

**Public community link**
- "Share" button on the Dashboard that generates a read-only URL with the community's current status.
- The link can be locked, republished or regenerated.

**Add points to everyone**
- In the "Add points" dialog, a "Select all" option that respects the active search filter.

**Monthly Prize smart contract**
- Soroban contract in Rust that pays 10 XLM each month to the member with the most StellarPoints, with admin approval and 9 unit tests.

### v2.36 (November 2026)

**Access and accounts**
- Sign-in and sign-up with email and password (Better Auth on Neon Postgres).
- Session counter and last access date for each user.
- Fixed the "Invalid origin" error when creating an account in production.

**Project identity**
- Shared footer: "Developed by Betito Bascuñan thanks to Vercel · v2.36 · 10/2026".
- "Built on the Stellar blockchain to record movements" badge with the Stellar logo.
- Custom favicon and preview image (Open Graph and Twitter Card) for sharing on WhatsApp and social networks.

## Project status

**Stage:** Testnet. Every points movement is recorded as a transaction on Stellar Testnet with a verifiable memo, and the database stores its hash. The Monthly Prize contract is deployed on Testnet.

## Roadmap

- [x] Public transparency panel with the community status.
- [x] Soroban contract for the monthly prize (on-chain ranking, approval and payment).
- [ ] Multi-community support (several communities in one account).
- [ ] Connect each member's wallet with Freighter.
- [ ] Move to Mainnet once testing with real users is complete.

## Author

Developed by Roberto (Betito) Bascuñan, [@rbascunan](https://github.com/rbascunan).

---

<a id="español"></a>

# UpTeam · Mide y premia a tu comunidad con StellarPoints

UpTeam ordena a los integrantes de cualquier comunidad (tech, Web3, educativa o social): registra sus aportes, suma StellarPoints, asigna niveles y entrega premios. Cada movimiento de puntos queda registrado de forma pública y verificable en la blockchain de Stellar (Testnet).

Los StellarPoints no se transfieren como tokens a las billeteras de los integrantes. La blockchain se usa como un libro de registro inmutable: cada movimiento deja una huella pública que cualquiera puede auditar en Stellar Explorer.

**Demo:** https://v0-upteams.vercel.app

## Índice

- [El problema que resolvemos](#el-problema-que-resolvemos)
- [Funcionalidades](#funcionalidades)
- [Enlace público de la comunidad](#enlace-público-de-la-comunidad)
- [Cómo funciona en Stellar](#cómo-funciona-en-stellar)
- [Estados en la app](#estados-en-la-app)
- [Costos](#costos)
- [Seguridad](#seguridad)
- [Limitaciones de Testnet](#limitaciones-de-testnet)
- [Pasar a Mainnet](#pasar-a-mainnet)
- [Stack técnico](#stack-técnico)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Puesta en marcha local](#puesta-en-marcha-local)
- [Variables de entorno](#variables-de-entorno)
- [Novedades](#novedades)
- [Próximos pasos](#próximos-pasos-roadmap)

## El problema que resolvemos

Las comunidades crecen gracias al esfuerzo de sus integrantes, pero ese esfuerzo casi nunca se mide:

| Antes | Con UpTeam |
|---|---|
| Aportes dispersos en chats y planillas | Todo registrado en un solo lugar |
| Nadie sabe quién suma más | Ranking visible y justo |
| Premios sin criterio claro | Recompensas verificables en Stellar |

**Nuestro diferencial:** cada movimiento queda en la blockchain de Stellar para que cualquier persona lo consulte, y un asistente de IA sugiere cuántos puntos dar para evitar tareas manuales.

UpTeam lo creamos integrantes de comunidades que vivimos este problema mes a mes.

## Funcionalidades

| Sección | Ruta | Descripción |
|---|---|---|
| Inicio / Acceso | `/login` | Página web de presentación con el formulario de ingreso y registro arriba. |
| Dashboard | `/` | Métricas generales, distribución por nivel, ranking, cumpleaños y actividad reciente. Botón **Compartir** para generar el enlace público. |
| Integrantes | `/embajadores` | Listado, búsqueda, importación desde Excel y ficha individual (`/embajadores/[id]`). Suma de puntos individual, múltiple o a **todos** con un clic. |
| Niveles | `/niveles` | Explorador, Colaborador, Creador y Líder del ecosistema. Todos inician como Explorador y se promueven manualmente. |
| Reglas | `/reglas` | Acciones que suman o descuentan StellarPoints. |
| Premios | `/premios` | Catálogo y canje de premios. |
| Registro | `/registro` | Historial de todos los movimientos con enlace a Stellar Explorer. |
| Administración | `/administracion` | Configuración, bitácora de auditoría y Cuentas Stellar (clave pública y balance de la cuenta de registro). |
| Vista pública | `/publico/[token]` | Reporte de solo lectura del estado de la comunidad, accesible sin iniciar sesión. |

## Enlace público de la comunidad

Desde el Dashboard, el botón **Compartir** genera una URL única (`/publico/<token>`) para que toda la comunidad vea el estado actual del programa: métricas, ranking y actividad reciente con sus enlaces a Stellar.

- **Solo lectura:** la vista pública no tiene botones de edición ni acceso a acciones del panel.
- **Bloquear o publicar:** el administrador puede pausar el enlace en cualquier momento; mientras está bloqueado, la URL responde "no encontrado".
- **Regenerar:** se puede crear un token nuevo para invalidar el anterior.
- El token se guarda en la tabla `enlaces_publicos` de Neon.

## Cómo funciona en Stellar

### Por qué Stellar

- Transacciones casi gratuitas: cada registro cuesta 0,00001 XLM (100 stroops).
- Confirmación en ~5 segundos, con finalidad inmediata.
- Exploradores públicos como stellar.expert, donde cualquiera puede auditar el historial sin necesitar una cuenta.
- Testnet gratuita con fondeo automático mediante Friendbot, ideal para un piloto.

### La cuenta de registro de la comunidad

La app usa una única cuenta de Stellar que actúa como "notario" del programa. Todas las transacciones se firman y envían desde esa cuenta.

1. La primera vez que se registra un movimiento, el servidor genera un par de claves (`Keypair.random()`).
2. Solicita fondos de prueba a Friendbot (`https://friendbot.stellar.org/?addr=<clave_pública>`), que deposita 10.000 XLM de testnet.
3. Guarda la clave pública y la secreta solo en el servidor (tabla `config_stellar` en Neon, o la variable `STELLAR_SECRET_KEY` si está definida, que tiene prioridad).
4. Las siguientes llamadas reutilizan esa misma cuenta.

Los integrantes no necesitan cuenta ni billetera de Stellar. Se identifican dentro de la transacción por su ID interno.

### Anatomía de una transacción

<img width="1515" height="624" alt="image" src="https://github.com/user-attachments/assets/e44a3c96-f7eb-425a-8e8c-c9f835575f98" />


| Campo | Valor | Ejemplo |
|---|---|---|
| Red | `Networks.TESTNET` | Test SDF Network ; September 2015 |
| Origen | Cuenta de registro de la comunidad | GCJM…QKI6 |
| Comisión | `BASE_FEE` (100 stroops) | 0,00001 XLM |
| Memo (texto, máx. 28 bytes) | Puntos con signo | `+10 StellarPoints` |
| Operación | `manageData` | — |
| ↳ nombre (máx. 64 bytes) | Tipo de registro | `StellarPoints` |
| ↳ valor (máx. 64 bytes) | `idMovimiento\|idIntegrante\|puntos` | `mov_123\|emb_45\|+10` |
| Timeout | 60 segundos | — |

Para los canjes de premios el formato es el mismo, con memo `Premio <monto> <moneda>` y la entrada `manageData` con nombre `Premio`.

**Por qué `manageData` y no un pago:** escribe un par clave/valor en la propia cuenta de registro, sin mover fondos ni crear tokens. Cada transacción queda en el historial público, pero no hay transferencias de valor, trustlines ni emisión de activos que administrar.

### Flujo completo de un movimiento

1. El administrador suma, descuenta o revierte puntos (o se canjea un premio).
2. El movimiento se guarda de inmediato en Neon Postgres, así el saldo se actualiza al instante.
3. El cliente llama a la Server Action `registrarMovimientosStellar` (`app/actions/stellar.ts`), que se ejecuta solo en el servidor.
4. El servidor carga la cuenta desde Horizon Testnet para obtener el número de secuencia.
5. Construye la transacción, la firma y la envía.
6. Si Horizon responde `tx_bad_seq` o un timeout, reintenta hasta 3 veces con 1,5 s de espera.
7. Al confirmarse, guarda el `tx_hash` y marca el estado como `confirmado`.
8. En el Registro aparece el enlace "Ver en Stellar Explorer".

Las operaciones masivas (incluida "seleccionar todos") se procesan en lotes de hasta 50 movimientos por llamada, de forma secuencial para respetar el número de secuencia de la cuenta.

### Cómo verificar un movimiento

<img width="1773" height="855" alt="image" src="https://github.com/user-attachments/assets/23c98420-9ae1-427b-b0df-5e840634ce09" />

<img width="1738" height="652" alt="image" src="https://github.com/user-attachments/assets/b44180e0-ebf2-440f-9e27-cce7eba6d32b" />


Cualquier persona puede auditar un movimiento sin iniciar sesión:

1. En Registro (o en el enlace público de la comunidad), haz clic en "Ver en Stellar".
2. Se abre `https://stellar.expert/explorer/testnet/tx/<hash>`.
3. Ahí se ven la fecha y hora exactas, el memo, la operación `manageData` con el ID del movimiento y del integrante, y la cuenta que la firmó.

## Estados en la app

| Estado | Significado |
|---|---|
| Confirmado | La transacción está en Stellar Testnet; se muestra el enlace al explorador. |
| Registrando… | El movimiento ya está guardado y la transacción se está enviando a Stellar. |
| Error | El registro en Stellar falló. El saldo no se ve afectado y el chip incluye un botón para reintentar. |
| Histórico | Movimientos importados antes de activar la integración; no tienen transacción en la blockchain. |

La base de datos es la fuente de verdad del saldo; Stellar es la prueba pública de cada movimiento.

<img width="1780" height="850" alt="image" src="https://github.com/user-attachments/assets/84aa39e8-00e1-4e30-810a-145899cdb6a9" />


## Costos

- Comisión por transacción: 0,00001 XLM.
- Friendbot entrega 10.000 XLM de testnet, suficientes para unos mil millones de registros.
- En Testnet el XLM no tiene valor real: el costo es cero.

## Seguridad

- La clave secreta nunca llega al navegador. Toda la firma ocurre en Server Actions.
- Se prioriza la variable de entorno `STELLAR_SECRET_KEY`; la tabla `config_stellar` es solo un respaldo para el piloto.
- Las entradas se validan (tipos, enteros, máximo 50 por llamada) y los textos se recortan a los límites de bytes de Stellar.
- No se guardan datos personales en la blockchain: solo IDs internos y cantidades de puntos.
- La vista pública solo expone datos de lectura y puede bloquearse o regenerarse en cualquier momento.

## Limitaciones de Testnet

- Stellar reinicia Testnet periódicamente (aproximadamente cada 3 meses); se borran la cuenta de registro y sus transacciones.
- Después de un reinicio hay que borrar la fila `registro` de `config_stellar`, o cambiar `STELLAR_SECRET_KEY`, para que la app cree una cuenta nueva.

## Pasar a Mainnet

1. Crear una cuenta en Mainnet y fondearla con XLM real.
2. Definir `STELLAR_SECRET_KEY` en Vercel con la clave de Mainnet.
3. En `app/actions/stellar.ts`, cambiar `Networks.TESTNET` por `Networks.PUBLIC`, Horizon por `https://horizon.stellar.org` y quitar Friendbot.
4. En `lib/stellar.ts`, cambiar `EXPLORER_BASE` a `https://stellar.expert/explorer/public` y `STELLAR_RED` a `"Stellar Mainnet"`.

## Stack técnico

- Next.js 16 (App Router, Server Actions) y React 19
- Tailwind CSS y componentes shadcn/ui
- Neon Postgres con Drizzle ORM
- Better Auth (email y contraseña)
- `@stellar/stellar-sdk` v17 (Horizon, TransactionBuilder, Keypair)
- Recharts para gráficos y SheetJS (xlsx) para importar y exportar Excel
- Desplegado en Vercel
  
-----------------------------------------------

  ## Contrato inteligente: Premio Mensual (Soroban)

UpTeam incluye un contrato inteligente escrito en **Rust** y desplegado en **Stellar Testnet** que premia cada mes al integrante con más StellarPoints. El contrato guarda el ranking del mes, fija al ganador, exige la aprobación de la administradora y paga el premio en USDC. Los patrocinadores fondean la bolsa del premio directamente en el contrato con `approve` + `fondear`. Así el premio no depende de una planilla ni de una transferencia manual: las reglas están en el código y cualquiera puede revisarlas.

- **Contrato en Testnet:** [`CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A`](https://stellar.expert/explorer/testnet/contract/CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A)
- **Premio:** 10 USDC por mes (USDC de Testnet)
- **Página pública de transparencia:** [`/publico/transparencia`](https://v0-upteams.vercel.app/publico/transparencia)
- **Código:** [`contracts/premio-mensual/src/lib.rs`](contracts/premio-mensual/src/lib.rs)
- **Pruebas:** [`contracts/premio-mensual/src/test.rs`](contracts/premio-mensual/src/test.rs)

### Cómo funciona

1. **Cargar el ranking.** Desde la sección **Premios**, la administradora presiona "Cargar ranking del mes". UpTeam suma los StellarPoints de cada integrante en ese mes y envía al contrato los puntos de cada wallet (`cargar_puntos`).
2. **Elegir al ganador.** El contrato recuerda al integrante con más puntos. Si hay empate, gana el primero que alcanzó ese puntaje.
3. **Aprobar.** La administradora aprueba el premio (`aprobar`). A partir de ese momento el mes queda cerrado y ya no se pueden cargar más puntos.
4. **Pagar.** Desde el **día 10 del mes siguiente** se puede ejecutar `pagar`, y el contrato transfiere 10 USDC a la wallet del ganador. Cualquier persona puede ejecutar esta función, porque las condiciones las controla el contrato y no quien la ejecuta.
5. **Verificar.** Cada paso emite un evento público en la blockchain que se puede revisar en Stellar Expert.

### Funciones del contrato

| Función | Quién la usa | Qué hace |
|---|---|---|
| `iniciar(admin, token, monto)` | Una sola vez al desplegar | Define la administradora, el token de pago (USDC) y el monto |
| `cargar_puntos(periodo, embajador, puntos)` | Solo la administradora | Registra los puntos de una wallet en el mes (formato `AAAAMM`, ej. `202611`) |
| `aprobar(periodo)` | Solo la administradora | Cierra el mes y confirma al ganador |
| `fondear(patrocinador, monto)` | Cualquier patrocinador | Trae USDC del patrocinador al contrato con `transfer_from`. El patrocinador debe firmar y antes debe haber hecho `approve` en el token USDC |
| `saldo()` | Cualquier persona | Devuelve el saldo en USDC que guarda el contrato |
| `pagar(periodo)` | Cualquier persona | Transfiere el premio al ganador si se cumplen todas las reglas |
| `consultar(periodo)` | Cualquier persona | Devuelve el ganador, sus puntos, si está aprobado o pagado y desde cuándo se puede pagar |

### Reglas que valida el contrato

- El contrato se puede configurar una sola vez (`YaIniciado`).
- Solo la administradora puede cargar puntos y aprobar, porque esas funciones exigen su firma (`require_auth`).
- No se aceptan puntos en cero o negativos (`PuntosInvalidos`).
- Cada wallet se carga una sola vez por mes (`EmbajadorYaCargado`).
- Después de aprobar un mes, ya no se pueden cargar puntos en ese mes (`PeriodoYaAprobado`).
- No se puede aprobar un mes que no tiene ganador (`SinGanador`).
- No se puede pagar un mes sin aprobación (`NoAprobado`) ni antes del día 10 del mes siguiente (`AntesDelDia10`).
- Cada mes se paga una sola vez (`YaPagado`).

<img width="1100" height="560" alt="image" src="https://github.com/user-attachments/assets/7a37bfd5-844f-4859-8edc-963459b99b3b" />


### Eventos en la blockchain

| Evento | Cuándo se emite |
|---|---|
| `PuntosCargados` | Al registrar los puntos de un integrante |
| `PremioAprobado` | Al aprobar al ganador del mes |
| `Fondeado` | Cuando un patrocinador deposita USDC en el contrato |
| `PremioPagado` | Al transferir el premio al ganador |

### Flujo del dinero: entrada y salida de tokens

**El problema.** Las comunidades de embajadores reparten premios mensuales a mano: alguien junta el dinero de los patrocinadores, lo guarda en una cuenta personal y lo transfiere a quien decide. Nadie ve de dónde sale el dinero, cuánto queda ni quién lo recibió.

**Para quién es.** Comunidades de embajadores (como Stellar Comunidad Hispana) y los patrocinadores que financian sus premios.

**Cómo se mueve el dinero (dos mecánicas):**

1. **Cobrar con `approve` + `transfer_from`.** El patrocinador primero autoriza al contrato en el token USDC (`approve`) por un monto exacto. Después llama a `fondear`, y el contrato trae esos USDC a su propio saldo con `transfer_from`. El contrato nunca puede tomar más de lo aprobado.
2. **Guardar fondos y pagar según reglas.** Los USDC quedan guardados en el contrato. Sólo salen con `pagar`: al integrante con más puntos, después de la aprobación de la administradora, desde el día 10 del mes siguiente y una sola vez por mes. Ni siquiera la administradora puede enviarlos a otro lado.

**Por qué así.** El patrocinador decide el monto exacto, la comunidad nunca tiene el dinero en una wallet personal y cada movimiento es público en Stellar. Es transparencia real, no "confía en mí".

**Demo en vivo en Testnet:**
- Contrato: [`CCRV…UIM4A`](https://stellar.expert/explorer/testnet/contract/CCRVNLZJLVPRIVYRWYK7APUCT76LBCHDW7F3AWYODIT4UQ3WQLJUIM4A), con el USDC oficial de Testnet (`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`)
- `approve` del patrocinador: [tx `4911b4…77d7`](https://stellar.expert/explorer/testnet/tx/4911b462ba9381501299f19d0521c566d8a588a43d1b1d073dbceb12db1177d7)
- `fondear` de 20 USDC: [tx `c9f09c…6a82`](https://stellar.expert/explorer/testnet/tx/c9f09ce09a61df6f263c857ecf6d7fcb037441a8fb01b832e4a42b44fbcb6a82)
- Página de transparencia: [`/publico/transparencia`](https://v0-upteams.vercel.app/publico/transparencia) muestra el saldo en USDC del contrato en vivo y cada fondeo y pago, con enlace a Stellar Expert.

**Tests que prueban que nadie sin permiso mueve fondos** (deben fallar, y fallan):
- `un_extrano_no_puede_fondear_en_nombre_de_otro`: alguien intenta sacar USDC del patrocinador sin su firma.
- `no_se_puede_fondear_sin_approve`: el patrocinador firma pero nunca hizo `approve`.
- `un_extrano_no_puede_aprobar_el_pago`: alguien que no es la administradora intenta liberar el premio.

Los 13 tests pasan con `cargo test`.

## Requisitos de la hackathon

| Componente | Cómo lo usa UpTeam |
|---|---|
| **Rust** | El contrato `premio-mensual` está escrito en Rust con `soroban-sdk` e incluye pruebas unitarias (`cargo test`) |
| **Node** | El frontend usa Next.js 16 y TypeScript y se conecta al contrato con `@stellar/stellar-sdk` mediante Soroban RPC |
| **CLI** | Usamos `stellar-cli` para compilar (`stellar contract build`), desplegar e iniciar el contrato en Testnet |
| **Testnet** | El contrato y todos los movimientos de StellarPoints están en Stellar Testnet |
| **Docker** | No lo usamos, porque no partimos de Scaffold Stellar. Compilamos y desplegamos directamente con Rust y `stellar-cli` |

### Enfoque de la hackathon

1. **Un problema concreto:** las comunidades no tienen una forma clara ni justa de medir y premiar los aportes de sus integrantes.
2. **Un componente existente:** usamos herramientas del ecosistema Stellar: Soroban, `soroban-sdk`, `stellar-cli`, `@stellar/stellar-sdk` y el contrato del token USDC oficial de Testnet (SAC).
3. **Una demostración en Testnet:** la app está publicada en https://v0-upteams.vercel.app y el contrato funciona en Testnet.

### Componentes de la dApp

```
UI (Next.js · sección Premios)
        ↓
Transacción (firmada en el servidor con @stellar/stellar-sdk)
        ↓
Contrato en Testnet (premio-mensual · Soroban)
        ↓
Eventos (PuntosCargados · PremioAprobado · PremioPagado)
```

### Compilar y probar el contrato

```bash
cd contracts
cargo test
stellar contract build
```

## Estructura del proyecto

```
app/
  (app)/                  Dashboard, integrantes, niveles, reglas, premios, registro, administración
  login/                  Página web de presentación + acceso
  publico/[token]/        Vista pública de solo lectura de la comunidad
  actions/
    datos.ts              Lectura y escritura en Neon
    stellar.ts            Firma y envío de transacciones a Stellar Testnet
    enlace-publico.ts     Crear, bloquear y regenerar el enlace público
components/
  landing/                Hero con login, secciones, actividad en Stellar y tecnología
  dashboard/              Widgets y diálogo "Compartir enlace"
  embajadores/            Listado y diálogo "Sumar puntos" (con seleccionar todos)
lib/
  db/schema.ts            Esquema Drizzle (movimientos, config_stellar, enlaces_publicos…)
  data/publico.ts         Consultas de la vista pública
  stellar.ts              Constantes y utilidades de Stellar
  store.tsx               Estado de la app y orquestación del registro en Stellar
scripts/
  importar-excel.mjs      Importación inicial desde Excel
```

## Puesta en marcha local

```bash
pnpm install
pnpm dev
```

La app queda disponible en http://localhost:3000.

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión de Neon Postgres. |
| `BETTER_AUTH_SECRET` | Sí | Secreto para firmar las sesiones de Better Auth. |
| `STELLAR_SECRET_KEY` | No (recomendada) | Clave secreta (S…) de la cuenta de registro. Si no se define, la app crea y fondea una cuenta de testnet automáticamente. |

## Novedades

### 27–28 de noviembre de 2026

**Nueva página web de inicio**
- El login ahora es una página web simple: qué es UpTeam, el problema que resuelve, 4 funciones principales y para quién es, con el acceso siempre arriba.
- Menú superior con enlaces a Problema, Funciones, Stellar y Comunidades.
- Ilustraciones 3D de comunidad, recompensas y comunidades del mundo.
- Sección "Cada punto queda registrado en Stellar" con un ejemplo de actividad de integrantes de distintos países y su enlace a Stellar Explorer.
- Pie con "Realizado con tecnología de Stellar" y el logo de Stellar SDK.
- Mejor contraste de la ficha de acceso en modo oscuro.

**Lenguaje para cualquier comunidad**
- Se reemplazó "embajadores" por "integrantes" en la web pública, para que UpTeam sirva a cualquier tipo de comunidad.

**Enlace público de la comunidad**
- Botón "Compartir" en el Dashboard que genera una URL de solo lectura con el estado actual de la comunidad.
- El enlace se puede bloquear, volver a publicar o regenerar.

**Sumar puntos a todos**
- En el diálogo "Sumar puntos", opción "Seleccionar todos" que respeta el filtro de búsqueda activo.

### v2.36 (noviembre 2026)

**Acceso y cuentas**
- Login y registro con email y contraseña (Better Auth sobre Neon Postgres).
- Contador de sesiones y fecha del último acceso de cada usuario.
- Corregido el error "Invalid origin" al crear cuenta en producción.

**Identidad del proyecto**
- Pie de página común: "Desarrollado por Betito Bascuñan gracias a Vercel · v2.36 · 10/2026".
- Sello "Creado en la blockchain Stellar para registrar movimientos", con el logo de Stellar.
- Favicon propio e imagen de vista previa (Open Graph y Twitter Card) para compartir por WhatsApp y redes.

## Estado del proyecto

**Etapa:** Testnet. Cada movimiento de puntos se registra como una transacción en Stellar Testnet con un memo verificable, y la base de datos guarda su hash.

## Próximos pasos (roadmap)

- [x] Panel público de transparencia con el estado de la comunidad.
- [ ] Soporte multi-comunidad (varias comunidades en una misma cuenta).
- [ ] Contrato Soroban para los StellarPoints (emisión y canje on-chain).
- [ ] Conexión de la wallet de cada integrante con Freighter.
- [ ] Pasar a Mainnet cuando terminen las pruebas con usuarios reales.

## Autor

Desarrollado por Roberto (Betito) Bascuñan, [@rbascunan](https://github.com/rbascunan).
