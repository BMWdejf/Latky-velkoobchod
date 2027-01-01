## 0.4.0 (2027-01-01)

### 🚀 Features

- give categories their own pages and keep only main ones in the menu ([b56e8f8](https://github.com/BMWdejf/Latky-velkoobchod/commit/b56e8f8))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Opus 5.6

## 0.3.0 (2027-01-01)

### 🚀 Features

- link the menu and catalog filters to real categories ([30a6d01](https://github.com/BMWdejf/Latky-velkoobchod/commit/30a6d01))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.2.2

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Opus 5.6

## 0.2.4 (2026-12-19)

### 🩹 Fixes

- **www:** drop Katalog and Připojené položky from breadcrumb ([25d570e](https://github.com/BMWdejf/Latky-velkoobchod/commit/25d570e))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.2.3 (2026-12-18)

### 🚀 Features

- **admin:** pick the sender e-mail from verified Resend domains ([19b8257](https://github.com/BMWdejf/Latky-velkoobchod/commit/19b8257))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.2.1

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.2.2 (2026-12-13)

### 🩹 Fixes

- **api:** read stock cards of the current accounting period only ([4399331](https://github.com/BMWdejf/Latky-velkoobchod/commit/4399331))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.2.1 (2026-12-13)

### 🩹 Fixes

- **api:** read only the needed fields of stock cards ([bc83a49](https://github.com/BMWdejf/Latky-velkoobchod/commit/bc83a49))
- **api:** warm up the catalogue cache at start ([b268243](https://github.com/BMWdejf/Latky-velkoobchod/commit/b268243))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.2.0 (2026-12-13)

### 🚀 Features

- **api:** cache the Flexibee catalogue in one shared snapshot ([72c5676](https://github.com/BMWdejf/Latky-velkoobchod/commit/72c5676))
- editable footer and legal pages, cookie consent and measuring ([f79cd22](https://github.com/BMWdejf/Latky-velkoobchod/commit/f79cd22))
- edit the four footer columns in the admin ([d77d728](https://github.com/BMWdejf/Latky-velkoobchod/commit/d77d728))
- build the fabric product detail template ([dd088d3](https://github.com/BMWdejf/Latky-velkoobchod/commit/dd088d3))
- serve product photos from our own /images/<name>.jpg URLs ([f696fe7](https://github.com/BMWdejf/Latky-velkoobchod/commit/f696fe7))
- protect sign-in, password reset and admin login with Turnstile ([f9a9f5f](https://github.com/BMWdejf/Latky-velkoobchod/commit/f9a9f5f))
- log what visitors search for, with the signed-in customer, and show it in the admin ([b80cc84](https://github.com/BMWdejf/Latky-velkoobchod/commit/b80cc84))
- admin traffic log of API requests, responses and Flexibee calls ([333b7d3](https://github.com/BMWdejf/Latky-velkoobchod/commit/333b7d3))
- hide the variant button for anonymous visitors, search main products with a size filter, variant detail with its own configurator row ([c89649d](https://github.com/BMWdejf/Latky-velkoobchod/commit/c89649d))
- photo and product link in the order detail; clear message for an unverified admin e-mail ([21d9ce6](https://github.com/BMWdejf/Latky-velkoobchod/commit/21d9ce6))
- place orders from the cart, store them and write them to Flexibee ([6cf11cb](https://github.com/BMWdejf/Latky-velkoobchod/commit/6cf11cb))
- product card without quantity stepper, variant button and lowest variant price ([485a88d](https://github.com/BMWdejf/Latky-velkoobchod/commit/485a88d))
- cart for approved customers, delivery and payment from Flexibee with free delivery limit ([1c0b2da](https://github.com/BMWdejf/Latky-velkoobchod/commit/1c0b2da))
- show only products exported to the e-shop; real price block instead of design placeholders; green login notices ([d36ea2a](https://github.com/BMWdejf/Latky-velkoobchod/commit/d36ea2a))
- show prices and stock by viewer tier (anonymous, pending, approved) ([4cd0917](https://github.com/BMWdejf/Latky-velkoobchod/commit/4cd0917))
- user profile page with company details, empty order history and quick-order sections ([3184a38](https://github.com/BMWdejf/Latky-velkoobchod/commit/3184a38))
- confirm unsafe Flexibee links, approval e-mail via Resend, e-mail verification by code ([5e3a7e8](https://github.com/BMWdejf/Latky-velkoobchod/commit/5e3a7e8))
- admin approval of customer registrations with automatic Flexibee linking ([d09a9c8](https://github.com/BMWdejf/Latky-velkoobchod/commit/d09a9c8))
- customer sign-in, password reset and account page; link registrations to known Flexibee companies ([53a6ead](https://github.com/BMWdejf/Latky-velkoobchod/commit/53a6ead))
- customer registration with ARES/VIES verification and Flexibee duplicate check ([97735d7](https://github.com/BMWdejf/Latky-velkoobchod/commit/97735d7))
- choose the detail template by goods group (skupZboz) instead of stock type ([b194671](https://github.com/BMWdejf/Latky-velkoobchod/commit/b194671))
- inquiry form with captcha, admin settings with encrypted secrets, detail polish ([7a22f56](https://github.com/BMWdejf/Latky-velkoobchod/commit/7a22f56))
- quantity price tiers in the set configurator ([11c7616](https://github.com/BMWdejf/Latky-velkoobchod/commit/11c7616))
- set configurator on the bed-linen detail from sady-a-komplety ([fc34f61](https://github.com/BMWdejf/Latky-velkoobchod/commit/fc34f61))
- breadcrumb from the Flexibee price list tree ([e57d656](https://github.com/BMWdejf/Latky-velkoobchod/commit/e57d656))
- DETAIL_* labels as spec boxes on the product detail ([ae80c34](https://github.com/BMWdejf/Latky-velkoobchod/commit/ae80c34))
- label icons from the label note, labels and USP in product detail ([fa91f26](https://github.com/BMWdejf/Latky-velkoobchod/commit/fa91f26))
- product detail gallery, labels and descriptions ([7b8f948](https://github.com/BMWdejf/Latky-velkoobchod/commit/7b8f948))
- product detail at /<slug>, fabric and bed-linen templates 1:1 with Figma ([8c88afb](https://github.com/BMWdejf/Latky-velkoobchod/commit/8c88afb))
- product detail templates chosen by stock type ([79ff691](https://github.com/BMWdejf/Latky-velkoobchod/commit/79ff691))
- **www,api:** search page with facets and prefixed Flexibee labels ([dc546dc](https://github.com/BMWdejf/Latky-velkoobchod/commit/dc546dc))
- **www,api:** product photos from Flexibee attachments ([b5a611c](https://github.com/BMWdejf/Latky-velkoobchod/commit/b5a611c))
- **www,api:** admin products page backed by Flexibee ([4bdb8ae](https://github.com/BMWdejf/Latky-velkoobchod/commit/4bdb8ae))
- **api,www:** admin overview page from the Figma design ([56e358b](https://github.com/BMWdejf/Latky-velkoobchod/commit/56e358b))
- **api,www:** let admins choose which products are shown ([a181622](https://github.com/BMWdejf/Latky-velkoobchod/commit/a181622))
- **api,www:** store warehouse in Postgres and sign admins in with Neon Auth ([1cfb796](https://github.com/BMWdejf/Latky-velkoobchod/commit/1cfb796))
- **api,www:** add admin panel to choose the Flexibee warehouse ([fbe65b4](https://github.com/BMWdejf/Latky-velkoobchod/commit/fbe65b4))
- **www,api:** implement home page design with Flexibee product catalog ([667d15c](https://github.com/BMWdejf/Latky-velkoobchod/commit/667d15c))

### 🩹 Fixes

- serve only raster images and add nosniff/CSP headers on /images ([731ee72](https://github.com/BMWdejf/Latky-velkoobchod/commit/731ee72))
- resolve biome lint errors so the PR checks can pass ([8c606f7](https://github.com/BMWdejf/Latky-velkoobchod/commit/8c606f7))
- redact personal-data keys in the traffic log ([4647bbf](https://github.com/BMWdejf/Latky-velkoobchod/commit/4647bbf))
- harden traffic log redaction, skip bodies of personal-data routes ([a0849fc](https://github.com/BMWdejf/Latky-velkoobchod/commit/a0849fc))
- trust the visitor IP only from our own web server, bound the rate limiter ([ac09dc0](https://github.com/BMWdejf/Latky-velkoobchod/commit/ac09dc0))
- show only visible products as set items in the configurator ([aff409c](https://github.com/BMWdejf/Latky-velkoobchod/commit/aff409c))
- **api:** keep internal Flexibee labels out of public products ([3ef430d](https://github.com/BMWdejf/Latky-velkoobchod/commit/3ef430d))
- **api:** keep minimum stock out of the public product list ([16428c4](https://github.com/BMWdejf/Latky-velkoobchod/commit/16428c4))
- **api:** cache warehouse stock for 60 seconds ([c361402](https://github.com/BMWdejf/Latky-velkoobchod/commit/c361402))
- **api:** read warehouse stock from Flexibee stock cards ([57d8dd6](https://github.com/BMWdejf/Latky-velkoobchod/commit/57d8dd6))
- **api:** send custom User-Agent to Flexibee ([7c7369f](https://github.com/BMWdejf/Latky-velkoobchod/commit/7c7369f))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.2.0

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Haiku 5.5
- Claude Sonnet 5.5

## 0.1.4 (2025-11-03)

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.4

## 0.1.3 (2025-11-03)

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.3

## 0.1.2 (2025-11-03)

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.2

## 0.1.1 (2025-11-03)

### 🩹 Fixes

- environment variables loading ([d346262](https://github.com/emiliosheinz/loci/commit/d346262))
- **api:** add watch to start dev and move loci config do deps ([636c370](https://github.com/emiliosheinz/loci/commit/636c370))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.1

### ❤️ Thank You

- Emilio Heinzmann

## 0.1.0 (2025-10-31)

### 🚀 Features

- **ci:** continuous release on merge to main ([2511e47](https://github.com/emiliosheinz/loci/commit/2511e47))
- monorepo scaffolding with simple apps, packages, and github actions ([b81b6f0](https://github.com/emiliosheinz/loci/commit/b81b6f0))

### 🩹 Fixes

- **biome:** set biome config files as non root ([5361c11](https://github.com/emiliosheinz/loci/commit/5361c11))
- **api:** exclude test related files from ts build ([9b4f7b4](https://github.com/emiliosheinz/loci/commit/9b4f7b4))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.0

### ❤️ Thank You

- Emilio Heinzmann