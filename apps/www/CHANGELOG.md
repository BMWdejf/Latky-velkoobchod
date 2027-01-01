## 0.6.0 (2027-01-01)

### 🚀 Features

- give categories their own pages and keep only main ones in the menu ([b56e8f8](https://github.com/BMWdejf/Latky-velkoobchod/commit/b56e8f8))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Opus 5.6

## 0.5.0 (2027-01-01)

### 🚀 Features

- link the menu and catalog filters to real categories ([30a6d01](https://github.com/BMWdejf/Latky-velkoobchod/commit/30a6d01))
- **www:** connect Google Ads, Meta and Sklik from the admin ([da213c5](https://github.com/BMWdejf/Latky-velkoobchod/commit/da213c5))

### 🩹 Fixes

- **www:** keep saved API answers in MongoDB instead of Vercel Blob ([8264b92](https://github.com/BMWdejf/Latky-velkoobchod/commit/8264b92))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.2.2

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Opus 5.6
- Claude Sonnet 5.6

## 0.4.0 (2026-12-24)

### 🚀 Features

- **www:** simplify the Google Analytics connection in the admin ([13ae56f](https://github.com/BMWdejf/Latky-velkoobchod/commit/13ae56f))
- **www:** pick the Google Analytics measurement ID in the admin ([35e594d](https://github.com/BMWdejf/Latky-velkoobchod/commit/35e594d))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.3.2 (2026-12-19)

### 🩹 Fixes

- **www:** drop Katalog and Připojené položky from breadcrumb ([25d570e](https://github.com/BMWdejf/Latky-velkoobchod/commit/25d570e))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.3.1 (2026-12-18)

### 🩹 Fixes

- **www:** do not tell visitors that saved data is shown ([01037cb](https://github.com/BMWdejf/Latky-velkoobchod/commit/01037cb))

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.3.0 (2026-12-18)

### 🚀 Features

- **www:** show last saved catalogue copy while the API is down ([f42ce1c](https://github.com/BMWdejf/Latky-velkoobchod/commit/f42ce1c))
- **admin:** pick the sender e-mail from verified Resend domains ([19b8257](https://github.com/BMWdejf/Latky-velkoobchod/commit/19b8257))

### 🩹 Fixes

- **www:** keep the optional Blob token out of the CI env check ([f0d0954](https://github.com/BMWdejf/Latky-velkoobchod/commit/f0d0954))
- **www:** bound snapshot storage and expire saved customer status ([9e12e34](https://github.com/BMWdejf/Latky-velkoobchod/commit/9e12e34))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.2.1

### ❤️ Thank You

- BMWdejf @BMWdejf
- Claude Sonnet 5.5

## 0.2.0 (2026-12-13)

### 🚀 Features

- **api:** cache the Flexibee catalogue in one shared snapshot ([72c5676](https://github.com/BMWdejf/Latky-velkoobchod/commit/72c5676))
- editable footer and legal pages, cookie consent and measuring ([f79cd22](https://github.com/BMWdejf/Latky-velkoobchod/commit/f79cd22))
- edit the four footer columns in the admin ([d77d728](https://github.com/BMWdejf/Latky-velkoobchod/commit/d77d728))
- build the fabric product detail template ([dd088d3](https://github.com/BMWdejf/Latky-velkoobchod/commit/dd088d3))
- build product photo alt text from the image file name ([22d80a0](https://github.com/BMWdejf/Latky-velkoobchod/commit/22d80a0))
- serve product photos from our own /images/<name>.jpg URLs ([f696fe7](https://github.com/BMWdejf/Latky-velkoobchod/commit/f696fe7))
- protect sign-in, password reset and admin login with Turnstile ([f9a9f5f](https://github.com/BMWdejf/Latky-velkoobchod/commit/f9a9f5f))
- **www:** skeleton loading, one product per row and mobile search ([5889f45](https://github.com/BMWdejf/Latky-velkoobchod/commit/5889f45))
- admin page with what visitors searched for ([60077d4](https://github.com/BMWdejf/Latky-velkoobchod/commit/60077d4))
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
- offer sign-in and password reset under the known-company notice ([a9cadf2](https://github.com/BMWdejf/Latky-velkoobchod/commit/a9cadf2))
- customer sign-in, password reset and account page; link registrations to known Flexibee companies ([53a6ead](https://github.com/BMWdejf/Latky-velkoobchod/commit/53a6ead))
- customer registration with ARES/VIES verification and Flexibee duplicate check ([97735d7](https://github.com/BMWdejf/Latky-velkoobchod/commit/97735d7))
- remove the pattern variants and wholesale price tiers blocks from the bed linen template ([00bcfc6](https://github.com/BMWdejf/Latky-velkoobchod/commit/00bcfc6))
- choose the detail template by goods group (skupZboz) instead of stock type ([b194671](https://github.com/BMWdejf/Latky-velkoobchod/commit/b194671))
- inquiry form with captcha, admin settings with encrypted secrets, detail polish ([7a22f56](https://github.com/BMWdejf/Latky-velkoobchod/commit/7a22f56))
- quantity price tiers in the set configurator ([11c7616](https://github.com/BMWdejf/Latky-velkoobchod/commit/11c7616))
- set configurator quantities start at the MOQ and step by the MOQ ([b2d7f5e](https://github.com/BMWdejf/Latky-velkoobchod/commit/b2d7f5e))
- set configurator on the bed-linen detail from sady-a-komplety ([fc34f61](https://github.com/BMWdejf/Latky-velkoobchod/commit/fc34f61))
- breadcrumb from the Flexibee price list tree ([e57d656](https://github.com/BMWdejf/Latky-velkoobchod/commit/e57d656))
- DETAIL_* labels as spec boxes on the product detail ([ae80c34](https://github.com/BMWdejf/Latky-velkoobchod/commit/ae80c34))
- label icons from the label note, labels and USP in product detail ([fa91f26](https://github.com/BMWdejf/Latky-velkoobchod/commit/fa91f26))
- product detail gallery, labels and descriptions ([7b8f948](https://github.com/BMWdejf/Latky-velkoobchod/commit/7b8f948))
- product detail at /<slug>, fabric and bed-linen templates 1:1 with Figma ([8c88afb](https://github.com/BMWdejf/Latky-velkoobchod/commit/8c88afb))
- product detail templates chosen by stock type ([79ff691](https://github.com/BMWdejf/Latky-velkoobchod/commit/79ff691))
- **www,api:** search page with facets and prefixed Flexibee labels ([dc546dc](https://github.com/BMWdejf/Latky-velkoobchod/commit/dc546dc))
- **www:** show product photo on the home page ([b97d2a2](https://github.com/BMWdejf/Latky-velkoobchod/commit/b97d2a2))
- **www,api:** product photos from Flexibee attachments ([b5a611c](https://github.com/BMWdejf/Latky-velkoobchod/commit/b5a611c))
- **www,api:** admin products page backed by Flexibee ([4bdb8ae](https://github.com/BMWdejf/Latky-velkoobchod/commit/4bdb8ae))
- **www:** Přehled category, 7px mobile padding, drop active node block ([968565c](https://github.com/BMWdejf/Latky-velkoobchod/commit/968565c))
- **www:** remove desktop overview breadcrumb row ([647c8ad](https://github.com/BMWdejf/Latky-velkoobchod/commit/647c8ad))
- **www:** remove mobile nav row and overview heading ([cc055c8](https://github.com/BMWdejf/Latky-velkoobchod/commit/cc055c8))
- **www:** hamburger menu with category drawer on small screens ([46c2da1](https://github.com/BMWdejf/Latky-velkoobchod/commit/46c2da1))
- **www:** icons on main admin categories only ([08e8c9b](https://github.com/BMWdejf/Latky-velkoobchod/commit/08e8c9b))
- **www:** full-width overview, icon sidebar and logo home link ([bd72974](https://github.com/BMWdejf/Latky-velkoobchod/commit/bd72974))
- **www:** admin overview on /admin built from the Figma designs ([218e94e](https://github.com/BMWdejf/Latky-velkoobchod/commit/218e94e))
- **api,www:** admin overview page from the Figma design ([56e358b](https://github.com/BMWdejf/Latky-velkoobchod/commit/56e358b))
- **www:** split admin rules into their own page under a nested menu ([bea16b7](https://github.com/BMWdejf/Latky-velkoobchod/commit/bea16b7))
- **www:** move rules hint into the Pravidla zobrazení card ([c3966d3](https://github.com/BMWdejf/Latky-velkoobchod/commit/c3966d3))
- **www:** responsive admin layout from the mobile Figma design ([7008608](https://github.com/BMWdejf/Latky-velkoobchod/commit/7008608))
- **www:** admin shell with sidebar and top bar from the Figma design ([#0](https://github.com/BMWdejf/Latky-velkoobchod/issues/0))
- **api,www:** let admins choose which products are shown ([a181622](https://github.com/BMWdejf/Latky-velkoobchod/commit/a181622))
- **api,www:** store warehouse in Postgres and sign admins in with Neon Auth ([1cfb796](https://github.com/BMWdejf/Latky-velkoobchod/commit/1cfb796))
- **api,www:** add admin panel to choose the Flexibee warehouse ([fbe65b4](https://github.com/BMWdejf/Latky-velkoobchod/commit/fbe65b4))
- **www,api:** implement home page design with Flexibee product catalog ([667d15c](https://github.com/BMWdejf/Latky-velkoobchod/commit/667d15c))

### 🩹 Fixes

- **deps:** upgrade next and proxy-addr to clear critical advisories ([c55835f](https://github.com/BMWdejf/Latky-velkoobchod/commit/c55835f))
- **deps:** upgrade next and proxy-addr to clear critical advisories ([91aa411](https://github.com/BMWdejf/Latky-velkoobchod/commit/91aa411))
- serve only raster images and add nosniff/CSP headers on /images ([731ee72](https://github.com/BMWdejf/Latky-velkoobchod/commit/731ee72))
- **www:** keep the optional captcha switch out of the CI env assembly ([2589ca2](https://github.com/BMWdejf/Latky-velkoobchod/commit/2589ca2))
- attach the footer lint suppression to the href attribute ([849cdda](https://github.com/BMWdejf/Latky-velkoobchod/commit/849cdda))
- resolve biome lint errors so the PR checks can pass ([8c606f7](https://github.com/BMWdejf/Latky-velkoobchod/commit/8c606f7))
- trust the visitor IP only from our own web server, bound the rate limiter ([ac09dc0](https://github.com/BMWdejf/Latky-velkoobchod/commit/ac09dc0))
- remove the quantity tier text line from the set configurator ([28bdb9a](https://github.com/BMWdejf/Latky-velkoobchod/commit/28bdb9a))
- set configurator rows start at 0 ([8b42d50](https://github.com/BMWdejf/Latky-velkoobchod/commit/8b42d50))
- **www:** match Přehled category style to the other category ([98a03ff](https://github.com/BMWdejf/Latky-velkoobchod/commit/98a03ff))
- **www:** drop fixed height on desktop overview header ([e85235a](https://github.com/BMWdejf/Latky-velkoobchod/commit/e85235a))
- **www:** close the mobile brand link in the admin header ([246b15e](https://github.com/BMWdejf/Latky-velkoobchod/commit/246b15e))
- **www:** match Figma hero, footer and card styling ([#414845](https://github.com/BMWdejf/Latky-velkoobchod/issues/414845))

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

- **www:** E2E_APP_BASE_URL environment variable ([7679b86](https://github.com/emiliosheinz/loci/commit/7679b86))
- environment variables loading ([d346262](https://github.com/emiliosheinz/loci/commit/d346262))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.1

### ❤️ Thank You

- Emilio Heinzmann

## 0.1.0 (2025-10-31)

### 🚀 Features

- **ci:** continuous release on merge to main ([2511e47](https://github.com/emiliosheinz/loci/commit/2511e47))
- **www:** add geist as default font family ([a3b96f0](https://github.com/emiliosheinz/loci/commit/a3b96f0))
- **www:** home page ([9d1e22e](https://github.com/emiliosheinz/loci/commit/9d1e22e))
- **www:** setup marketing website scaffolding ([adaa493](https://github.com/emiliosheinz/loci/commit/adaa493))

### 🩹 Fixes

- **www:** target contributing link on redirects ([d885417](https://github.com/emiliosheinz/loci/commit/d885417))
- **www:** update snapshot and ignore e2e tests in jest config ([353e14b](https://github.com/emiliosheinz/loci/commit/353e14b))
- **biome:** set biome config files as non root ([5361c11](https://github.com/emiliosheinz/loci/commit/5361c11))

### 🧱 Updated Dependencies

- Updated @loci/config to 0.1.0

### ❤️ Thank You

- Emilio Heinzmann