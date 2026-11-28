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

UpTeam incluye un contrato inteligente escrito en **Rust** y desplegado en **Stellar Testnet** que premia cada mes al integrante con más StellarPoints. El contrato guarda el ranking del mes, fija al ganador, exige la aprobación de la administradora y paga el premio en XLM. Así el premio no depende de una planilla ni de una transferencia manual: las reglas están en el código y cualquiera puede revisarlas.

- **Contrato en Testnet:** [`CAO4LET7YA3KH3HXEECREMR3QUPBYNMNGVVWLYJHWFK6UJE3IVTPAFSH`](https://stellar.expert/explorer/testnet/contract/CAO4LET7YA3KH3HXEECREMR3QUPBYNMNGVVWLYJHWFK6UJE3IVTPAFSH)
- **Premio:** 10 XLM por mes
- **Código:** [`contracts/premio-mensual/src/lib.rs`](contracts/premio-mensual/src/lib.rs)
- **Pruebas:** [`contracts/premio-mensual/src/test.rs`](contracts/premio-mensual/src/test.rs)

### Cómo funciona

1. **Cargar el ranking.** Desde la sección **Premios**, la administradora presiona "Cargar ranking del mes". UpTeam suma los StellarPoints de cada integrante en ese mes y envía al contrato los puntos de cada wallet (`cargar_puntos`).
2. **Elegir al ganador.** El contrato recuerda al integrante con más puntos. Si hay empate, gana el primero que alcanzó ese puntaje.
3. **Aprobar.** La administradora aprueba el premio (`aprobar`). A partir de ese momento el mes queda cerrado y ya no se pueden cargar más puntos.
4. **Pagar.** Desde el **día 10 del mes siguiente** se puede ejecutar `pagar`, y el contrato transfiere 10 XLM a la wallet del ganador. Cualquier persona puede ejecutar esta función, porque las condiciones las controla el contrato y no quien la ejecuta.
5. **Verificar.** Cada paso emite un evento público en la blockchain que se puede revisar en Stellar Expert.

### Funciones del contrato

| Función | Quién la usa | Qué hace |
|---|---|---|
| `iniciar(admin, token, monto)` | Una sola vez al desplegar | Define la administradora, el token de pago (XLM) y el monto |
| `cargar_puntos(periodo, embajador, puntos)` | Solo la administradora | Registra los puntos de una wallet en el mes (formato `AAAAMM`, ej. `202611`) |
| `aprobar(periodo)` | Solo la administradora | Cierra el mes y confirma al ganador |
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
| `PremioPagado` | Al transferir el premio al ganador |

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
2. **Un componente existente:** usamos herramientas del ecosistema Stellar: Soroban, `soroban-sdk`, `stellar-cli`, `@stellar/stellar-sdk` y el contrato de token nativo de XLM.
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
