# سند معماری: سامانه مدیریت کاربران (فاز ۱)

**وضعیت:** طرح معماری به‌روزشده برای نسخه وب و دسکتاپ
**زمان:** آذر ۱۴۰۵
**دامنه:** مونوریپوی `NestJS + Next.js + Electron` با `MongoDB`، شامل ورود و مدیریت کاربران با سه نقش `ADMIN`، `ACCOUNTANT` و `OPERATOR`
**فرض استقرار فاز ۱:** API و MongoDB روی سرور مرکزی اجرا می‌شوند؛ اپ دسکتاپ برای استفاده به شبکه و API مرکزی نیاز دارد و آفلاین نیست.

---

## ۱. خلاصه

هدف این فاز ساخت یک اپلیکیشن کوچک، ولی با پایه‌ای است که بدون بازسازی بتونه ماژول‌های بعدی (حسابداری، عملیات) رو بپذیره. خود اپلیکیشن عمداً ساده است: یک صفحه ورود و یک صفحه مدیریت کاربران (لیست، ایجاد، ویرایش، غیرفعال‌سازی). **ارزش اصلی این فاز، معماری است نه UI.**

پنج تصمیم، شکل بقیه سند رو تعیین می‌کنن:

1. **مونوریپو با pnpm و Turborepo**؛ سه اپ (`api`، `web`، `desktop`) و سه پکیج مشترک (`contracts`، `tsconfig`، `eslint-config`).
2. **Next.js رابط کاربری واحد وب و دسکتاپ است.** اپ Electron همان خروجی وب را در پنجره دسکتاپ میزبانی می‌کند؛ UI یا منطق محصول جداگانه‌ای برای دسکتاپ ساخته نمی‌شود.
3. **`contracts` تنها منبع حقیقت** شکل داده‌هاست؛ API با Zod اعتبارسنجی می‌کند و فرانت از همان schemaها تایپ و اعتبارسنجی فرم می‌گیرد.
4. **بک‌اند لایه‌ای (Controller → Service → Repository)** است و Prisma فقط پشت Repository دیده می‌شود.
5. **احراز هویت با access token کوتاه‌مدت در حافظه و refresh token چرخشی در کوکی httpOnly** انجام می‌شود. Next.js یک BFF هم‌مبدأ برای عبور درخواست‌های وب به NestJS فراهم می‌کند؛ مجوز نهایی همیشه در API بررسی می‌شود.

قانون سخت‌گیرانه کد: **هیچ‌جا `any` و `@ts-nocheck` وجود نداره** و این قانون با ابزار (ESLint و یک اسکریپت پشتیبان) اجرا می‌شه، نه فقط با قرارداد تیمی.

---

## ۲. محدوده

### داخل محدوده

- ورود با ایمیل و رمز، خروج، تمدید نشست، دریافت کاربر جاری
- لیست کاربران با صفحه‌بندی، جستجو، فیلتر نقش و وضعیت، مرتب‌سازی
- ایجاد و ویرایش کاربر (نام، نقش، وضعیت، رمز اختیاری در ویرایش)
- غیرفعال‌سازی و فعال‌سازی مجدد (soft delete)
- کنترل دسترسی بر اساس نقش، هم در سرور و هم در UI
- رابط فارسی با چیدمان راست‌به‌چپ

### خارج از محدوده

بازیابی رمز و ایمیل، ثبت‌نام عمومی، احراز هویت چندمرحله‌ای، audit log، چندزبانگی، حالت تیره، استقرار عملیاتی و به‌روزرسانی خودکار اپ دسکتاپ، pipeline کامل CI، اجرای آفلاین، و هر قابلیت حسابداری یا عملیاتی. Docker فقط برای MongoDB توسعه و آزمون است؛ تولید API و MongoDB روی سرور مرکزی‌اند.

---

## ۳. اصول معماری

این اصول معیار قضاوت برای هر تصمیم بعدی هستن.

| اصل | معنی عملی |
|---|---|
| یک منبع حقیقت | شکل هر payload فقط یک‌بار در `contracts` تعریف می‌شه. کپی دستی تایپ بین `api` و `web` ممنوعه. |
| وابستگی‌ها به سمت داخل | Controller به Service وابسته است، Service به یک abstraction از Repository. هیچ‌چیز بالاتر از Repository از Prisma خبر نداره. |
| ایمنی تایپ از مرز تا مرز | داده نامطمئن (بدنه درخواست، پاسخ شبکه، env) همیشه `unknown` وارد می‌شه و با Zod به تایپ معتبر تبدیل می‌شه. |
| سرور مرجع نهایی است | UI فقط تجربه رو بهتر می‌کنه. هر قانون دسترسی و کسب‌وکار در سرور اجرا می‌شه. |
| خرابی سریع | تنظیمات نامعتبر باعث توقف زمان بالا آمدن می‌شه، نه خطای مبهم در runtime. |
| کم‌ترین وابستگی | هر پکیج اضافه باید در پلن اسم برده شده باشه. |
| قابل‌اثبات بودن | هر ادعای «انجام شد» با اجرای واقعی typecheck، lint، test و build پشتیبانی می‌شه. |

---

## ۴. نمای کلی سیستم

```mermaid
flowchart LR
    B["مرورگر"] -->|"HTTPS"| W["apps/web<br/>Next.js + BFF"]
    E["apps/desktop<br/>Electron main + preload"] -->|"میزبانی Next روی loopback"| W2["Next.js standalone server"]
    W -->|"هم‌مبدأ /api/v1/*"| A["apps/api<br/>NestJS /api/v1"]
    W2 -->|"هم‌مبدأ /api/v1/*"| A
    A --> P["Prisma Client 6.19"] --> M[("MongoDB مرکزی<br/>Replica Set")]
```

نکته‌ها:

- مرورگر و Electron هر دو از `apps/web` استفاده می‌کنند. نسخه دسکتاپ هنگام اجرا یک نسخه بسته‌بندی‌شده از Next.js را روی loopback بالا می‌آورد؛ پنجره Electron به آن وصل می‌شود. API و MongoDB در فاز ۱ روی سرور مرکزی‌اند.
- مرورگر و دسکتاپ با BFF هم‌مبدأ `/api/v1/*` حرف می‌زنند. BFF درخواست را به NestJS می‌فرستد و پاسخ را برمی‌گرداند؛ قراردادها در `packages/contracts` باقی می‌مانند و قوانین کسب‌وکار یا مجوزها در BFF تکرار نمی‌شوند.
- BFF باید کوکی refresh را با دامنه و مسیر سازگار با مبدأ خود به کلاینت برگرداند و هنگام proxy، هدرهای `Cookie` و `Set-Cookie` را امن عبور دهد. NestJS همچنان صادرکننده و اعتبارسنج کوکی است.
- Electron فقط سرور Next را روی loopback در دسترس همان دستگاه قرار می‌دهد؛ پورت تصادفی، بررسی آماده‌شدن سرور و بستن پردازه هنگام خروج لازم‌اند. برای راه‌اندازی خروجی standalone باید Node runtime بسته‌بندی‌شده یا روش پشتیبانی‌شده‌ای برای اجرای سرور انتخاب و در اسلایس Electron اثبات شود.
- MongoDB باید به‌صورت **replica set تک‌نودی** اجرا شود، چون Prisma برای MongoDB به replica set نیاز دارد. در توسعه و آزمون این مورد با `docker-compose.yml` و healthcheck راه‌اندازی می‌شود؛ اپ دسکتاپ Docker یا MongoDB محلی را نصب نمی‌کند.

---

## ۵. مونوریپو

### ۵.۱ ابزار: Turborepo، نه Turbopack

Turbopack باندلر توسعه/ساخت Next.js است؛ **Turborepo** task runner مونوریپو با cache و گراف وابستگی پکیج‌هاست. اپ وب با Next.js ساخته می‌شود و Electron پوسته دسکتاپ آن را بسته‌بندی می‌کند. مدیریت پکیج با **pnpm workspaces** است.

### ۵.۲ ساختار

```
.
├── apps/
│   ├── api/                 # NestJS
│   ├── web/                 # Next.js: رابط وب، BFF و مسیرهای محصول
│   └── desktop/             # Electron: main، preload و بسته‌بندی دسکتاپ
├── packages/
│   ├── contracts/           # Zod + تایپ‌های مشتق‌شده، خروجی ESM و CJS
│   ├── tsconfig/            # پایه‌های strict برای هر نوع پروژه
│   └── eslint-config/       # قواعد ESLint مشترک
├── .hitl/                   # بسته HITL و وضعیت پلن‌ها
├── docker-compose.yml       # MongoDB replica set
├── turbo.json
├── pnpm-workspace.yaml
├── AGENTS.md                # قواعد معماری و دستورها، کوتاه و دقیق
└── README.md
```

### ۵.۳ گراف وابستگی

```mermaid
flowchart TD
    TS["packages/tsconfig"]
    ES["packages/eslint-config"]
    C["packages/contracts"]
    API["apps/api"]
    WEB["apps/web (Next.js)"]
    DESKTOP["apps/desktop (Electron)"]

    TS --> C
    TS --> API
    TS --> WEB
    TS --> DESKTOP
    ES --> C
    ES --> API
    ES --> WEB
    ES --> DESKTOP
    C --> API
    C --> WEB
    WEB -. "بسته وبِ لازم برای desktop build" .-> DESKTOP
```

`api` و `web` از نظر کد و پکیج به هم وابسته نیستند؛ تنها قرارداد داده مشترکشان `contracts` است و اتصال در runtime از طریق HTTP/BFF انجام می‌شود. `desktop` به خروجی build اپ `web` برای بسته‌بندی نیاز دارد، اما کد UI یا منطق API را کپی نمی‌کند.

### ۵.۴ پایپ‌لاین Turborepo

- `build` به `^build` وابسته است؛ `contracts` پیش از مصرف‌کننده‌هایش ساخته می‌شود. build دسکتاپ باید صریحاً پس از build تولیدی `web` اجرا شود و خروجی standalone لازم را در بسته قرار دهد.
- `dev`، API، Next.js و Electron را در حالت توسعه بالا می‌آورد؛ Electron در توسعه به Next dev server وصل می‌شود. در تولید، Electron سرور Next بسته‌بندی‌شده را راه‌اندازی می‌کند.
- `lint`، `typecheck` و `test` برای همه سه اپ و پکیج‌ها اجرا می‌شوند و cache می‌گیرند.

### ۵.۵ اسکریپت‌های ریشه

`dev`، `build`، `lint`، `typecheck`، `test`، `check:no-any`، `db:up`، `db:down`، `db:push`، `db:seed`.

---

## ۶. پکیج contracts

### ۶.۱ نقش

این پکیج «زبان مشترک» فرانت و بک‌اند است. هر چیزی که از مرز شبکه عبور می‌کنه اینجا تعریف می‌شه.

### ۶.۲ محتوا

| دسته | موارد |
|---|---|
| نقش‌ها | `Role` (آبجکت ثابت + enum در Zod) |
| کاربر | `userSchema` / `UserDto`، `createUserSchema`، `updateUserSchema`، `listUsersQuerySchema` |
| احراز هویت | `loginSchema`، `loginResponseSchema` |
| عمومی | `paginatedSchema(item)`، `passwordSchema`، `errorResponseSchema` |
| کدها | کدهای خطای پایدار مثل `EMAIL_TAKEN`، `INVALID_CREDENTIALS`، `LAST_ADMIN`، `SELF_MODIFICATION_FORBIDDEN` |

تایپ‌ها همه با `z.infer` به‌دست میان، هیچ interface دست‌نویس تکراری وجود نداره.

### ۶.۳ پیام‌ها زبان‌خنثی هستن

پیام‌های اعتبارسنجی در اسکیماها **متن انسانی نیستن، کلید پایدار هستن** (مثل `validation.email.invalid`). API هم فقط کد خطا برمی‌گردونه. تبدیل کلید و کد به متن فارسی فقط در `web` و در یک نقطه انجام می‌شه. مزیت: بک‌اند و contracts از زبان UI جدا می‌مونن و اضافه‌کردن زبان دوم بعداً فقط کار فرانت است.

### ۶.۴ build

با `tsup` به خروجی ESM و CJS و فایل‌های `d.ts` ساخته می‌شه، چون NestJS معمولاً CJS مصرف می‌کنه و Next.js زنجیره ابزار ESM دارد. ترکیب نسخه‌های `zod`، `nestjs-zod` و `@hookform/resolvers` باید قبل از انتخاب major از نظر peer dependency با هم بررسی بشه.

---

## ۷. بک‌اند (NestJS)

### ۷.۱ ساختار

```
apps/api/src/
  main.ts, app.module.ts
  config/                  # schema متغیرهای محیطی (Zod) و config تایپ‌شده
  common/                  # filter، decorator (@Public, @Roles, @CurrentUser)، pipe، guard
  infra/prisma/            # PrismaModule, PrismaService
  modules/
    auth/                  # controller, service, token service, guard ها, refresh-token repository
    users/                 # controller, service, users.repository (abstract) + پیاده‌سازی Prisma, mapper
    health/                # GET /api/v1/health
  seed/                    # seed ادمین اولیه (idempotent)
prisma/schema.prisma
```

### ۷.۲ لایه‌بندی

```mermaid
flowchart TD
    C["Controller<br/>(HTTP، DTO از contracts، دکوراتورها)"]
    S["Service<br/>(قوانین کسب‌وکار)"]
    R["Repository (abstract class)<br/>قرارداد دسترسی به داده"]
    PR["PrismaUsersRepository<br/>تنها جایی که Prisma دیده می‌شه"]
    DB[("MongoDB")]

    C --> S --> R
    PR -.->|"پیاده‌سازی می‌کنه"| R
    PR --> DB
```

- **Controller:** فقط ورودی و خروجی HTTP. منطق نداره.
- **Service:** تمام قوانین کسب‌وکار. به abstraction وابسته است، پس تست واحد با repository جعلی و بدون `any` ممکنه.
- **Repository:** `abstract class` که هم قرارداد و هم توکن DI است. پیاده‌سازی Prisma فقط اینجاست.
- **Mapper:** رکورد دیتابیس را به آبجکت دامنه و بعد به DTO قرارداد تبدیل می‌کنه. `passwordHash` در هیچ تایپ پاسخی وجود نداره.

نتیجه عملی: اگه روزی Prisma را با Mongoose عوض کنیم، فقط پیاده‌سازی Repository ها عوض می‌شه، نه Service ها و نه Controller ها.

### ۷.۳ چرخه عمر یک درخواست

```mermaid
sequenceDiagram
    participant Client
    participant MW as Middleware (helmet, cookie-parser)
    participant TH as Throttler
    participant JG as JwtAuthGuard
    participant RG as RolesGuard
    participant PIPE as ZodValidationPipe
    participant CTL as Controller
    participant SVC as Service
    participant EF as ExceptionFilter

    Client->>MW: HTTP request
    MW->>TH: عبور
    TH->>JG: عبور
    JG->>JG: توکن معتبر؟ کاربر در DB فعال؟
    JG->>RG: عبور (user روی request)
    RG->>PIPE: نقش مجاز؟
    PIPE->>CTL: بدنه معتبر
    CTL->>SVC: فراخوانی
    SVC-->>Client: پاسخ (از طریق mapper)
    Note over EF: هر خطا در هر مرحله به<br/>قالب { statusCode, code, message, details? } تبدیل می‌شه
```

### ۷.۴ مدیریت خطا

یک `ExceptionFilter` سراسری، همه خطاها را به یک قالب واحد تبدیل می‌کنه:

```
{ statusCode, code, message, details? }
```

برای خطای اعتبارسنجی، `details` شامل خطاهای هر فیلد است تا فرم فرانت بتونه خطا رو روی فیلد مربوط بنشونه. اسکیمای این قالب در `contracts` تعریف شده.

| وضعیت | HTTP | نمونه کد |
|---|---|---|
| اعتبارسنجی | 400 | `VALIDATION_FAILED` |
| ورود ناموفق | 401 | `INVALID_CREDENTIALS` |
| بدون دسترسی | 403 | `FORBIDDEN`، `SELF_MODIFICATION_FORBIDDEN`، `LAST_ADMIN` |
| پیدا نشد | 404 | `USER_NOT_FOUND` |
| ایمیل تکراری | 409 | `EMAIL_TAKEN` |
| محدودیت نرخ | 429 | `TOO_MANY_REQUESTS` |

### ۷.۵ تنظیمات

متغیرهای محیطی با Zod در زمان بالا آمدن اعتبارسنجی می‌شن و اگه ناقص باشن، برنامه بالا نمیاد. متغیرها: `NODE_ENV`، `PORT`، `DATABASE_URL`، `JWT_ACCESS_SECRET`، `JWT_ACCESS_TTL`، `REFRESH_TOKEN_TTL_DAYS`، `COOKIE_SECURE`، `CORS_ORIGIN` و متغیرهای seed. فایل `.env.example` همراه پروژه است. هیچ رازی داخل مخزن قرار نمی‌گیره.

---

## ۸. داده

### ۸.۱ انتخاب ORM و محدودیت مهم

**Prisma 7 فعلاً از MongoDB پشتیبانی نمی‌کنه** و مستندات رسمی استفاده از Prisma 6.19 را برای MongoDB توصیه می‌کنن. پس نسخه روی `6.19.x` ثابت می‌شه. قبل از قفل‌کردن، مستندات یک‌بار دیگه چک می‌شه. این ریسک با ایزوله‌کردن Prisma پشت Repository کنترل شده است. گزینه جایگزین `Mongoose` است و هزینه تعویضش فقط بازنویسی پیاده‌سازی Repository ها است.

دو نتیجه فنی Prisma روی MongoDB:

- **بدون migration.** از `prisma db push` استفاده می‌شه. تغییر اسکیما قابل ردیابی با migration نیست، پس تغییرات مخرب باید دستی و با دقت انجام بشن.
- **Replica set لازم است**، حتی در توسعه (بخش ۴).

### ۸.۲ مدل‌ها

**User**

| فیلد | نوع | توضیح |
|---|---|---|
| `id` | ObjectId | کلید اصلی |
| `email` | String (unique) | همیشه trim و lowercase ذخیره می‌شه |
| `fullName` | String | |
| `passwordHash` | String | argon2id، هرگز در پاسخ نیست |
| `role` | enum | `ADMIN`، `ACCOUNTANT`، `OPERATOR` |
| `isActive` | Boolean | پیش‌فرض `true` |
| `lastLoginAt` | DateTime? | |
| `createdAt`، `updatedAt` | DateTime | |

ورود با ایمیل است، `username` وجود نداره.

**RefreshToken**

| فیلد | توضیح |
|---|---|
| `userId` | مالک توکن |
| `familyId` | شناسه خانواده توکن‌های ناشی از یک ورود |
| `tokenHash` | فقط هش توکن ذخیره می‌شه، نه خود توکن |
| `expiresAt`، `revokedAt` | زمان انقضا و ابطال |
| `replacedByTokenId?` | توکن جانشین بعد از چرخش |
| `createdAt` | |

### ۸.۳ ایندکس‌ها و کوئری‌ها

- ایندکس یکتا روی `User.email`. خطای ایمیل تکراری از نقض همین ایندکس (کد `P2002` در Prisma) گرفته و به `409 EMAIL_TAKEN` تبدیل می‌شه. این روش حتی در رقابت همزمان دو درخواست درست کار می‌کنه، برخلاف «اول چک کن بعد بنویس».
- ایندکس روی `RefreshToken.tokenHash` و `userId`/`familyId` برای جستجوی سریع و ابطال گروهی.
- جستجوی متنی روی `email` و `fullName` با `contains` و `insensitive` انجام می‌شه که روی Mongo به regex ترجمه می‌شه و ایندکس رو استفاده نمی‌کنه. برای حجم داده این فاز کافی است و اگه رشد کنه با text index یا Atlas Search جایگزین می‌شه.
- صفحه‌بندی از نوع `offset` است (ساده و برای این حجم کافی). تاریخ‌ها به UTC ذخیره می‌شن.

---

## ۹. احراز هویت

### ۹.۱ طراحی توکن‌ها

| توکن | مدت | محل نگهداری | شکل |
|---|---|---|---|
| Access | ۱۵ دقیقه | **فقط حافظه** در فرانت (Zustand) | JWT، فقط هویت کاربر را حمل می‌کنه |
| Refresh | چند روز (قابل تنظیم) | کوکی `httpOnly` | رشته تصادفی مات، هش آن در دیتابیس |

کوکی refresh: `httpOnly`، `SameSite=Strict`، `Secure` در production، و **محدود به مسیر `/api/v1/auth`** تا فقط همراه درخواست‌های احراز هویت فرستاده بشه.

### ۹.۲ چرا این طراحی

- توکن access در `localStorage` نیست، پس XSS نمی‌تونه اون رو بخونه و ماندگار کنه. هزینه‌اش: با رفرش صفحه از بین می‌ره، که با بازیابی نشست از refresh حل می‌شه.
- refresh token در دسترس جاوااسکریپت نیست (`httpOnly`).
- CSRF: کوکی `SameSite=Strict` و محدود به مسیر auth است و endpoint های تغییر وضعیت `POST` هستن. access token در هدر `Authorization` می‌ره، نه کوکی، پس endpoint های داده در برابر CSRF حساس نیستن.

### ۹.۳ جریان ورود و تمدید

```mermaid
sequenceDiagram
    participant W as Web/Electron UI
    participant B as Next.js BFF
    participant A as NestJS API
    participant DB as MongoDB

    W->>B: POST /api/v1/auth/login {email, password}
    B->>A: proxy همان مسیر و بدنه
    A->>DB: کاربر را بخوان، هش را verify کن
    A->>DB: RefreshToken جدید (familyId جدید، فقط هش)
    A-->>B: body: accessToken + Set-Cookie: refresh
    B-->>W: پاسخ هم‌مبدأ + کوکی refresh

    Note over W: بعد از ۱۵ دقیقه یا رفرش صفحه

    W->>B: POST /api/v1/auth/refresh (کوکی خودکار)
    B->>A: proxy کوکی به API
    A->>DB: هش را پیدا کن
    alt توکن معتبر و ابطال‌نشده
        A->>DB: توکن قدیمی revoke، توکن جدید در همان family
        A-->>B: accessToken جدید + کوکی جدید
        B-->>W: پاسخ و کوکی تازه
    else توکن قبلاً ابطال شده (استفاده مجدد)
        A->>DB: کل family را revoke کن
        A-->>B: 401
        B-->>W: 401
    end
```

### ۹.۴ چرخش و تشخیص استفاده مجدد

هر refresh، توکن قبلی را ابطال و توکن جدیدی در همان `familyId` صادر می‌کنه. اگر توکن ابطال‌شده‌ای دوباره ارائه بشه (نشانه سرقت یا بازپخش)، **کل family ابطال می‌شه** و هر دو طرف (سارق و کاربر واقعی) باید دوباره وارد بشن.

ابطال همه توکن‌های یک کاربر در این رویدادها انجام می‌شه: غیرفعال‌شدن کاربر، تغییر نقش، تغییر رمز.

### ۹.۵ سخت‌سازی

- هش رمز با **argon2id**.
- پیام ورود ناموفق برای «ایمیل اشتباه» و «رمز اشتباه» یکی است. وقتی ایمیل وجود نداره، verify روی یک هش ساختگی انجام می‌شه تا **زمان پاسخ** هم وجود کاربر را لو نده.
- `@nestjs/throttler` روی ورود (و refresh).
- `helmet` فعال است.
- مقدارهای سرعت، TTL و ... از env می‌آیند، نه کد.

---

## ۱۰. کنترل دسترسی (RBAC)

### ۱۰.۱ سمت سرور

- `JwtAuthGuard` سراسری است: **همه endpoint ها بسته‌اند** مگر `@Public()` داشته باشن (login، refresh، health). این یعنی فراموش‌کردن یک دکوراتور هرگز endpoint را باز نمی‌کنه.
- `RolesGuard` با `@Roles(Role.ADMIN)` کار می‌کنه.
- گارد پس از اعتبارسنجی JWT، **کاربر را از دیتابیس می‌خونه** و `isActive` و `role` را از همان‌جا می‌گیره. پس غیرفعال‌سازی یا تغییر نقش بدون انتظار برای انقضای توکن اثر می‌کنه.
  - هزینه: یک read در هر درخواست. برای این مقیاس مناسب است. اگر لازم شد، با cache کوتاه‌مدت قابل بهینه‌سازی است.

### ۱۰.۲ سمت UI

- `RequireAuth` و `RequireRole` برای مسیرها. منوی «کاربران» فقط برای ادمین دیده می‌شه.
- این فقط تجربه کاربری است. امنیت واقعی در سرور است و UI هرگز مرجع نیست.

### ۱۰.۳ ماتریس این فاز

| قابلیت | ADMIN | ACCOUNTANT | OPERATOR |
|---|:-:|:-:|:-:|
| ورود و خروج | ✓ | ✓ | ✓ |
| صفحه اصلی | ✓ | ✓ | ✓ |
| مدیریت کاربران | ✓ | ✗ | ✗ |

نقش‌ها به‌صورت enum در `contracts` هستن و برای ماژول‌های بعدی کافیه `@Roles(...)` جدید در کنترلر اون‌ها گذاشته بشه.

---

## ۱۱. دامنه کاربران

### ۱۱.۱ API (فقط ADMIN)

| متد | مسیر | توضیح |
|---|---|---|
| GET | `/users` | `page`، `pageSize` (پیش‌فرض ۲۰، حداکثر ۱۰۰)، `search`، `role`، `isActive`، `sortBy` (`createdAt` یا `fullName` یا `email`)، `sortOrder` |
| GET | `/users/:id` | جزئیات |
| POST | `/users` | ادمین رمز اولیه را تعیین می‌کنه |
| PATCH | `/users/:id` | نام، نقش، وضعیت، رمز اختیاری |

پاسخ لیست: `{ items, meta: { page, pageSize, total, totalPages } }`.
**حذف واقعی وجود نداره.** غیرفعال‌سازی (`isActive: false`) همان حذف است.

### ۱۱.۲ قوانین کسب‌وکار

| قانون | رفتار |
|---|---|
| یکتایی ایمیل | `409 EMAIL_TAKEN` |
| ادمین خودش را نمی‌تونه غیرفعال یا تنزل بده | `403 SELF_MODIFICATION_FORBIDDEN` |
| آخرین ادمین فعال هرگز غیرفعال یا تنزل داده نمی‌شه | `403 LAST_ADMIN` |
| سیاست رمز | حداقل ۸ کاراکتر، دست‌کم یک حرف و یک عدد (یک‌بار در `contracts`) |

**نکته درباره رقابت همزمان:** بررسی «آخرین ادمین» اگه فقط با «بخوان، بررسی کن، بنویس» انجام بشه، دو درخواست همزمان می‌تونن هر دو از آن عبور کنن. چون replica set داریم، این بررسی و نوشتن در یک تراکنش Repository انجام می‌شه. هر ریسک باقی‌مانده در لیست محدودیت‌ها ثبت می‌شه.

### ۱۱.۳ Seed

اسکریپت idempotent از `SEED_ADMIN_EMAIL`، `SEED_ADMIN_PASSWORD`، `SEED_ADMIN_NAME` اولین ادمین را می‌سازه و اگه وجود داشته باشه کاری نمی‌کنه.

---

## ۱۲. فرانت‌اند

### ۱۲.۱ ساختار (feature-based)

```
apps/web/src/
  app/                  # App Router، routeها، providers (QueryClient)، layout
  features/
    auth/               # api, hooks, store (zustand), pages/LoginPage, components
    users/              # api, query-keys, hooks, components (UsersTable, UserFormDialog, فیلترها), pages/UsersPage
  shared/
    api/                # axios instance، interceptor، ابزار خطا
    ui/                 # کامپوننت‌های shadcn
    i18n/               # fa.ts (متن‌ها)
    lib/                # ابزارها، فرمتر fa-IR
```

هر feature مستقل است و پوشه `shared` فقط شامل چیزهایی است که چند feature استفاده می‌کنن. یک feature دیگر مستقیم به داخل feature دیگری import نمی‌کنه.

### ۱۲.۲ مالکیت state

| نوع state | محل | دلیل |
|---|---|---|
| داده سرور (لیست کاربران، کاربر) | **TanStack Query** | cache، invalidation، وضعیت loading و error |
| نشست (کاربر، توکن، وضعیت) | **Zustand** | فقط همین، چون به interceptor هم باید دسترسی داشته باشه |
| فیلتر و صفحه‌بندی لیست | **پارامترهای URL** | با رفرش حفظ می‌شه و قابل اشتراک‌گذاری است |
| state فرم | react-hook-form | محلی و موقت |

قاعده: داده سرور هیچ‌وقت داخل Zustand کپی نمی‌شه. وضعیت نشست به‌شکل `status: 'unknown' | 'authenticated' | 'anonymous'` مدل می‌شه تا بین «هنوز نمی‌دونیم» و «وارد نشده» اشتباه نشه.

### ۱۲.۳ راه‌اندازی نشست

با باز شدن اپ، `/auth/refresh` و بعد `/auth/me` صدا زده می‌شه. تا مشخص‌شدن نتیجه (`status: unknown`) یک حالت loading خنثی نشون داده می‌شه، تا کاربر وارد‌شده کوتاه‌مدت به صفحه ورود نپره.

### ۱۲.۴ Axios و refresh تک‌پرواز

```mermaid
sequenceDiagram
    participant R1 as درخواست ۱
    participant R2 as درخواست ۲
    participant I as Interceptor
    participant B as Next.js BFF
    participant A as NestJS API

    R1->>B: درخواست با access token منقضی
    B->>A: proxy درخواست
    A-->>B: 401
    B-->>I: 401
    R2->>B: درخواست با access token منقضی
    B->>A: proxy درخواست
    A-->>B: 401
    B-->>I: 401
    I->>B: POST /api/v1/auth/refresh (فقط یک‌بار)
    B->>A: proxy refresh و کوکی
    Note over I: درخواست‌های بعدی منتظر همین promise می‌مانند
    A-->>B: access token جدید + کوکی تازه
    B-->>I: پاسخ refresh
    I->>B: تکرار درخواست ۱ با توکن جدید
    I->>B: تکرار درخواست ۲ با توکن جدید
```

قواعد:

- یک نمونه axios با `baseURL: /api/v1` و `withCredentials: true`.
- درخواست‌های `/auth/login` و `/auth/refresh` از منطق refresh-and-retry **مستثنی** هستن تا رمز اشتباه یا کوکی منقضی حلقه نسازه.
- هر درخواست حداکثر یک‌بار retry می‌شه.
- اگه refresh شکست بخوره، store پاک و کاربر به ورود هدایت می‌شه.
- پاسخ‌ها با اسکیمای contracts parse می‌شن و cast بدون بررسی انجام نمی‌شه.

### ۱۲.۵ مسیرها

| مسیر | دسترسی |
|---|---|
| `/login` | عمومی |
| `/` | هر کاربر واردشده (خوش‌آمد، نام، نقش) |
| `/users` | فقط ADMIN |
| `/403`، not-found | عمومی |

### ۱۲.۶ صفحه کاربران

جدول (نام، ایمیل، نشان نقش، نشان وضعیت، تاریخ ایجاد، ویرایش)، جستجوی debounce، فیلتر نقش و وضعیت، صفحه‌بندی سمت سرور. ایجاد و ویرایش در **یک Dialog مشترک** انجام می‌شه. رمز در ایجاد اجباری و در ویرایش اختیاری است. غیرفعال‌سازی و فعال‌سازی با دیالوگ تأیید. خطای فیلد از سرور روی همان فیلد فرم نشون داده می‌شه. هر عنصر حالت‌های loading، خالی، خطا و disabled دارد و فرم‌ها با کیبورد و برچسب مناسب قابل استفاده‌اند.

### ۱۲.۷ فارسی و راست‌به‌چپ

- `<html lang="fa" dir="rtl">`، همه متن کاربر فارسی.
- همه متن‌ها در یک آبجکت تایپ‌شده `fa.ts`، بدون i18n library و بدون متن سخت‌کد در کامپوننت‌ها.
- کد خطای API و کلید اعتبارسنجی در یک نقطه به متن فارسی نگاشت می‌شه و برای کد ناشناخته پیام عمومی نشون داده می‌شه.
- فقط کلاس‌های منطقی Tailwind (`ms-`، `me-`، `ps-`، `pe-`، `start-`، `end-`، `text-start`). کلاس‌های فیزیکی (`left`، `right`، `ml`، `mr`، `pl`، `pr`) با چک خودکار ممنوع‌اند.
- کامپوننت‌های shadcn باید برای کلاس‌های فیزیکی بازبینی بشن (دکمه بستن Dialog، Select، DropdownMenu، Table، موقعیت toast).
- فونت Vazirmatn (self-hosted)، آیکون‌های جهت‌دار lucide در RTL برعکس می‌شن.
- فیلدهای ایمیل و رمز `dir="ltr"` هستن.
- تاریخ و عدد با `Intl` و locale `fa-IR` (تقویم شمسی و ارقام فارسی) در یک فرمتر مشترک.

### ۱۲.۸ ساختار Next.js و BFF

`apps/web` با App Router پیاده می‌شود. پوشه‌های route شامل `app/(public)/login`، `app/(protected)/page` و `app/(protected)/users` هستند؛ اجزای محصول در `features/` و زیرساخت مشترک در `shared/` باقی می‌ماند. `app/api/v1/[...path]/route.ts` یک BFF محدود برای proxy به NestJS است. BFF فقط انتقال درخواست/پاسخ، کوکی و هدرهای لازم را انجام می‌دهد؛ منطق نقش و کاربر فقط در `apps/api` است.

درخواست‌های مرورگر به NestJS مستقیم نمی‌روند. client API از مسیر هم‌مبدأ `/api/v1` استفاده می‌کند. Route Handler باید متدها و مسیرهای مجاز را محدود کند، پاسخ خطا و `Set-Cookie` را درست عبور دهد، هدرهای ورودی را allowlist کند، و ورودی‌های شبکه را `unknown` گرفته و طبق مرزهای تعریف‌شده اعتبارسنجی کند. اسرار سمت سرور در متغیرهای عمومی `NEXT_PUBLIC_*` قرار نمی‌گیرند.

چون access token فقط در حافظه کلاینت می‌ماند، صفحات محافظت‌شده در این فاز client-gated هستند؛ رندر Server Component نباید بر وجود access token در حافظه تکیه کند. پاسخ API مرجع نهایی است.

### ۱۲.۹ اپ دسکتاپ Electron

`apps/desktop` شامل Electron main process، preload محدود و تنظیمات بسته‌بندی است؛ رابط کاربری و routeها در `apps/web` می‌مانند. در توسعه، Electron به Next dev server وصل می‌شود. در بسته تولیدی، main process یک پورت آزاد روی `127.0.0.1` انتخاب می‌کند، سرور Next standalone بسته‌بندی‌شده را با Node runtime همراه اپ اجرا می‌کند، تا health/readiness آن منتظر می‌ماند و سپس `BrowserWindow` را باز می‌کند. هنگام خروج یا شکست startup، پردازه فرزند پاک‌سازی می‌شود. آدرس و پورت از بیرون دستگاه قابل دسترسی نیستند.

Next.js در این معماری به Node server نیاز دارد؛ static export انتخاب نشده چون قابلیت‌های وابسته به سرور مثل cookies و Route Handlerهای پویا را پشتیبانی نمی‌کند ([مستندات static export](https://nextjs.org/docs/app/guides/static-exports)). build با `output: "standalone"` بر اساس [راهنمای self-hosting در Next.js](https://nextjs.org/docs/app/guides/self-hosting) تهیه می‌شود.

پیش از نهایی‌کردن ابزار بسته‌بندی، یک نمونه فنی باید ثابت کند که build Next standalone و وابستگی‌های runtime در installer هر سیستم‌عامل موجود قرار می‌گیرند. Electron binary را نباید بدون بررسی به‌عنوان اجرای عمومی Node برای `server.js` فرض کرد. خروجی وب و دسکتاپ باید از همان build و همان کد UI ساخته شوند.

تنظیمات پنجره: `contextIsolation: true`، `nodeIntegration: false` و `sandbox: true`. preload فقط APIهای مشخص و تایپ‌شده را با `contextBridge` عرضه می‌کند؛ IPC عمومی یا دسترسی مستقیم renderer به filesystem، shell، process یا دیتابیس ممنوع است. navigation و پنجره‌های جدید محدود می‌شوند، CSP تعریف می‌شود، و ورودی‌های IPC و sender اعتبارسنجی می‌شوند. در فاز اول قابلیت native اضافه‌ای جز چرخه عمر پنجره و اپ لازم نیست. این خط‌مشی با [راهنمای امنیت Electron](https://www.electronjs.org/docs/latest/tutorial/security/) و [راهنمای Context Isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation/) هم‌راستاست.

### ۱۲.۱۰ مرز آنلاین/آفلاین و داده محلی

فاز ۱ آنلاین است: API و MongoDB روی سرور مرکزی هستند و Electron فقط کلاینت دسکتاپ است. هیچ NestJS محلی، MongoDB محلی، Docker Desktop اجباری یا همگام‌سازی آفلاین در installer قرار نمی‌گیرد. اگر آفلاین یا نگهداری داده فقط روی دستگاه بعداً لازم شد، آن کار تصمیم معماری جداگانه‌ای است و باید ذخیره‌سازی محلی، تعارض همگام‌سازی و حفاظت داده را تعریف کند.

---

## ۱۳. کیفیت کد و تست

### ۱۳.۱ قواعد تایپ

- `strict: true` و در کنارش `noUncheckedIndexedAccess`، `noImplicitOverride`، `noFallthroughCasesInSwitch`. این گزینه‌ها برای «کامپایل‌شدن» شل نمی‌شن.
- ESLint (flat config، `typescript-eslint` strict type-checked) با سطح **error** برای: `no-explicit-any`، `ban-ts-comment`، همه `no-unsafe-*`، `no-non-null-assertion`، `no-floating-promises`، `consistent-type-imports`.
- `as` فقط برای `as const`.
- اسکریپت `pnpm check:no-any` به‌عنوان پشتیبان: الگوهای تایپی `: any`، `as any`، `<any>`، `any[]` و همچنین `@ts-nocheck` و `@ts-ignore` را رد می‌کنه. این اسکریپت جزو `lint` ریشه است و باید در CI هم اجرا بشه. جستجوی خام کلمه `any` استفاده نمی‌شه چون کلمه معمولی انگلیسی در کامنت و پیام را هم می‌گیره.

### ۱۳.۲ هرم تست

| لایه | ابزار | موارد کلیدی |
|---|---|---|
| contracts | Vitest | رفتار اسکیماها |
| api واحد | Jest | سرویس‌ها با repository جعلی (قوانین کاربران، منطق توکن) |
| api e2e | Jest + supertest | روی replica set واقعی با دیتابیس تست جدا: ورود موفق و ناموفق، چرخش و استفاده مجدد، خروج، کاربر غیرفعال، RBAC، CRUD و فیلتر، یکتایی، حفاظت خودتغییری و آخرین ادمین |
| web | Vitest + Testing Library | فرم ورود، refresh تک‌پرواز از مسیر BFF، گیت مسیر، فرم کاربر، نگاشت خطا به فارسی، proxy کوکی و پاسخ‌های BFF |
| desktop | آزمون‌های یکپارچگی Electron | startup/shutdown سرور محلی Next، readiness و خطای startup، اتصال BrowserWindow به loopback، محدودیت navigation/IPC، و smoke نصب/اجرای بسته روی سیستم‌عامل‌های هدف |

تست snapshot استفاده نمی‌شه.

---

## ۱۴. محیط توسعه

- Node با نسخه LTS فعال، قفل‌شده در `.nvmrc` و `engines`؛ فیلد `packageManager` برای pnpm.
- `docker-compose.yml` فقط برای MongoDB replica set.
- جریان شروع: `pnpm install` ← `pnpm db:up` ← `pnpm db:push` ← `pnpm db:seed` ← `pnpm dev`.
- در توسعه، Next.js با `pnpm dev` اجرا می‌شود و BFF مسیر `/api/v1/*` را به NestJS proxy می‌کند.
- `pnpm dev:desktop` یا دستور معادل، API، Next dev server و Electron را هماهنگ بالا می‌آورد.
- برای build دسکتاپ، خروجی standalone وب همراه اپ بسته‌بندی و با Node runtime همراه اپ روی loopback اجرا می‌شود. API و MongoDB مرکزی هستند و برای اجرای خود اپ Docker لازم نیست.

---

## ۱۵. ثبت تصمیم‌ها

| تصمیم | جایگزین‌ها | دلیل انتخاب | هزینه |
|---|---|---|---|
| Turborepo + pnpm | Nx، Turbopack | سبک، ساده، cache خوب، Turbopack اینجا قابل استفاده نیست | قابلیت‌های generator کمتر از Nx |
| Contracts با Zod | OpenAPI codegen، تایپ دستی | اعتبارسنجی و تایپ از یک تعریف، بدون مرحله codegen | وابسته به سازگاری نسخه‌های Zod |
| Prisma 6.19 | Prisma 7، Mongoose | تایپ‌سیفتی بهتر و هماهنگ با قانون بدون `any` | قفل‌شدن روی v6 و نبود migration |
| Repository abstraction | استفاده مستقیم از PrismaService | قابل‌تست و قابل‌تعویض | کمی کد بیشتر |
| Access در حافظه + refresh در کوکی | JWT در localStorage، session سمت سرور | کاهش سطح حمله XSS | نیاز به بازیابی نشست هنگام رفرش |
| چرخش refresh با تشخیص استفاده مجدد | refresh ثابت | محدودکردن آسیب سرقت توکن | یک collection اضافه و پیچیدگی بیشتر |
| بازخوانی کاربر در هر درخواست | اعتماد به claim های JWT | اثر فوری غیرفعال‌سازی و تغییر نقش | یک read در هر درخواست |
| Soft delete | حذف واقعی | حفظ تاریخچه و ارجاع‌های آینده | رکوردهای غیرفعال باقی می‌مانند |
| ورود با ایمیل | username | یکتایی و بازیابی آینده ساده‌تر | – |
| Dialog مشترک ایجاد/ویرایش | صفحه جدا | سادگی، یک فرم برای دو کار | برای فرم‌های بزرگ‌تر باید دوباره بررسی بشه |
| State لیست در URL | Zustand | رفرش‌پذیر و قابل اشتراک | کمی کد hook بیشتر |
| بدون کتابخانه i18n | react-i18next | سادگی، فقط یک زبان | افزودن زبان دوم نیازمند مهاجرت |
| Next.js App Router | React Router + Vite | یک رابط وب مشترک برای مرورگر و Electron، BFF هم‌مبدأ، و مسیریابی یکپارچه | نیاز به Node server برای قابلیت‌های BFF؛ routeها از file-based routing پیروی می‌کنند |
| Electron به‌عنوان shell برای Next.js | دو UI جدا یا اپ native جدا | حفظ یک تجربه و کد رابط برای وب و دسکتاپ | اندازه بسته بیشتر، فرایند بسته‌بندی و به‌روزرسانی سیستم‌عامل‌محور |
| API مرکزی در فاز ۱ | NestJS/Mongo محلی در هر نصب | جلوگیری از توزیع و نگهداری دیتابیس در desktop؛ یک منبع داده برای همه کلاینت‌ها | برنامه دسکتاپ بدون شبکه/API مرکزی قابل استفاده نیست |
| BFF در Next.js | اتصال مستقیم renderer به API | هم‌مبدأ شدن وب و desktop و ساده‌شدن عبور کوکی refresh | یک لایه HTTP عملیاتی اضافه؛ باید proxy محدود و بدون منطق کسب‌وکار بماند |

---

## ۱۶. ریسک‌ها و محدودیت‌ها

| مورد | اثر | کاهش |
|---|---|---|
| Prisma روی v6 می‌مونه تا پشتیبانی Mongo در v7 | عقب‌ماندن از قابلیت‌های جدید | ایزوله‌سازی در Repository، گزینه Mongoose |
| `db push` بدون migration | تغییر اسکیما کنترل‌نشده | مستندکردن روش تغییر، بازنگری هنگام ورود به production |
| `SameSite=Strict` و proxy | جداکردن `web` و `api` روی دو سایت مختلف کوکی را می‌شکنه | این محدودیت در مستندات ثبت می‌شه و تنظیم کوکی و CORS باید در deployment بازبینی بشه |
| refresh tokens منقضی پاک نمی‌شن | رشد collection | پاکسازی در login/refresh یا job دوره‌ای در فاز بعد |
| جستجوی regex | کندی با رشد داده | text index یا Atlas Search |
| صفحه‌بندی offset | ناسازگاری در داده‌های بسیار بزرگ و پرتغییر | cursor-based در صورت نیاز |
| بازخوانی کاربر در هر درخواست | بار روی دیتابیس | cache کوتاه‌مدت |
| بدون audit log | رد پای تغییرات نقش و وضعیت نیست | ماژول جداگانه در فازهای بعد |
| وابستگی نسخه Zod بین پکیج‌ها | تضاد peer dependency | بررسی همزمان `zod`، `nestjs-zod`، `@hookform/resolvers` |
| اجرای Next standalone در desktop | تفاوت Node/Electron و وابستگی‌های بومی بین سیستم‌عامل‌ها | قراردادن runtime لازم در بسته، آزمون startup در محیط بسته‌بندی‌شده و انتخاب ابزار build پس از نمونه فنی |
| BFF و کوکی refresh | تنظیم نادرست `Set-Cookie` یا proxy ناامن می‌تواند نشست را خراب کند | نگه‌داشتن مبدأ same-origin، بازنویسی/حذف domain upstream در صورت نیاز، allowlist مسیر/هدر، و آزمون login/refresh/logout در وب و desktop |
| پورت loopback اپ دسکتاپ | برخورد پورت یا دسترسی سرویس به شبکه محلی | پورت آزاد/تصادفی، bind فقط روی loopback، readiness و shutdown درست؛ بررسی origin و sender در IPC |
| نیاز آینده به آفلاین | معماری مرکزی بدون اتصال شبکه کار نمی‌کند | ثبت به‌عنوان non-goal فاز ۱ و طراحی جدا برای پایگاه محلی و همگام‌سازی در صورت نیاز |

---

## ۱۷. افزودن یک ماژول جدید (مثلاً حسابداری)

معماری برای همین مسیر طراحی شده. ترتیب کار:

1. **contracts:** اسکیماها و کدهای خطای ماژول را اضافه کن.
2. **api:** پوشه `modules/<name>` با Controller، Service، Repository (abstract + Prisma)، Mapper. روی کنترلر `@Roles(...)` مناسب بگذار. هیچ تغییری در ماژول `users` لازم نیست.
3. **web:** پوشه `features/<name>` با `api`، `query-keys`، `hooks`، `components` و کلیدهای فارسی در `fa.ts`؛ route در `app/` ثبت شود و درخواست‌ها از BFF عبور کنند.
4. مسیر و منو را در Next.js اضافه کن و گیت UI را برای تجربه کاربری نگه دار؛ مجوز واقعی با `@Roles(...)` در API است.
5. اگر قابلیت native لازم دارد، API محدود و تایپ‌شده را در `apps/desktop` اضافه کن؛ Electron به منطق feature یا دیتابیس وصل نمی‌شود.
6. تست‌های قرارداد، API، BFF و Electron را در همان لایه‌ها بنویس.

اگه یک قابلیت به تغییر در `auth` یا `common` نیاز داشت، این نشونه است که لایه مشترک ناقص بوده و باید در همان اسلایس صریحاً تصمیم گرفته بشه.

---

## ۱۸. روش اجرا: Spec-driven با HITL

توسعه با جریان **HITL Dibino** (حالت auto) انجام می‌شه:

1. **Define:** نیازمندی‌ها و تصمیم‌ها با هم نهایی می‌شن و لیست اسلایس‌ها در `prompt-plan.md` ثبت می‌شه. تا این مرحله انسان در حلقه است.
2. **Agree:** لیست اسلایس‌ها با نمودار وابستگی تأیید می‌شه.
3. **Build:** اسلایس‌ها یکی‌یکی و ترتیبی اجرا می‌شن؛ هر کدام claim، اجرا، verify و finalize می‌شه. هر اسلایس یادداشت اجرای خودش را در `execution-notes/` می‌نویسه و فقط coordinator پلن را به‌روز می‌کنه.
4. agent هیچ stage، commit یا push انجام نمی‌ده و بدون تأیید، دامنه را تغییر نمی‌ده.

### اسلایس‌ها و ردیابی نیازمندی

| # | اسلایس | شناسه‌ها |
|---|---|---|
| 1 | زیرساخت مونوریپو و gate های کیفیت | ARCH-1، ARCH-5، ARCH-6 |
| 2 | پکیج contracts | ARCH-2 |
| 3 | هسته API (NestJS، Prisma، config، health) | ARCH-3، ARCH-5 |
| 4 | احراز هویت، seed، RBAC پایه | AUTH-1..5، RBAC-1 |
| 5 | ماژول کاربران در API | USR-1..5، RBAC-2، RBAC-3 |
| 6 | پایه Next.js، BFF، ورود، فارسی و RTL | AUTH-1..5، RBAC-3، ARCH-4، I18N-1 |
| 7 | فیچر کاربران در Next.js | USR-1..5، RBAC-3، I18N-1 |
| 8 | Electron shell، اجرای Next standalone و بسته‌بندی دسکتاپ | DESKTOP-1..5 |
| 9 | سخت‌سازی، مستندات، بررسی وب و دسکتاپ از clone تمیز | ARCH-6، DESKTOP-5 |

وابستگی‌ها: اسلایس ۶ به ۲ و ۴، اسلایس ۷ به ۵ و ۶، اسلایس ۸ به build نهایی وب، و اسلایس ۹ به همه اسلایس‌ها وابسته است. اجرای ترتیبی پیشنهاد می‌شود تا کوکی/BFF و startup بسته‌بندی‌شده قبل از نهایی‌سازی قابل بررسی باشند.

---

## ۱۹. معیار پایان (Definition of Done)

از یک clone تمیز و با Docker برای MongoDB توسعه، و نسخه‌های مستندشده Node و pnpm:

1. `pnpm install`، `pnpm db:up`، `pnpm db:push`، `pnpm db:seed` موفق باشند.
2. `pnpm typecheck`، `pnpm lint` (شامل `check:no-any`)، `pnpm test` و build همه اپ‌ها موفق باشند؛ build دسکتاپ خروجی Next standalone و Node runtime لازم را در بسته قرار دهد.
3. `pnpm dev` API، Next و Electron را بالا بیاورد و این مسیر دستی در مرورگر و اپ دسکتاپ کار کند: ورود با ادمین seed شده ← ساخت حسابدار و اپراتور ← ویرایش یکی ← جستجو و فیلتر ← غیرفعال‌سازی یکی ← تأیید این‌که کاربر غیرفعال نمی‌تونه وارد بشه ← تأیید این‌که اپراتور به `/users` دسترسی نداره (ریدایرکت در UI و 403 در API) ← تأیید چشمی این‌که UI کاملاً فارسی و راست‌به‌چپ است.
4. `pnpm check:no-any` در کد منبع (بدون کد تولیدشده یا خروجی بسته‌بندی) هیچ تخلفی گزارش نکند.
5. نسخه desktop بسته‌بندی‌شده بدون نصب Docker روی دستگاه، Next را روی loopback بالا بیاورد، صفحه ورود را نشان دهد، مسیر مدیریت کاربران را پس از ورود اجرا کند و هنگام خروج پردازه فرزند را ببندد. آزمون بسته‌بندی برای هر سیستم‌عامل هدف جداگانه ثبت شود.
6. آزمون‌های BFF ثابت کنند login، refresh، logout، کوکی `httpOnly`، `SameSite` و دسترسی‌های ردشده در هر دو مبدأ وب و Electron درست کار می‌کنند.

فاز ۱ به اتصال شبکه و API مرکزی نیاز دارد؛ اجرای آفلاین معیار پذیرش این فاز نیست. هیچ ادعایی بدون اجرای واقعی همان بررسی پذیرفته نیست. بررسی‌هایی که اجرا نشدن، با دلیل در `execution-notes` ثبت می‌شن.
