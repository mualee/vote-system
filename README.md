# ລະບົບໃຫ້ຄະແນນ + ໂຫວດ

ເວັບແອັບສຳລັບໃຫ້ຄະແນນ ແລະ ໂຫວດໃນງານປະກວດ, ສະແດງຜົນເວລາຈິງເທິງຈໍໂປຣເຈັກເຕີ.
Next.js + Firebase Realtime Database + Vercel.

| ໜ້າ | ໃຊ້ເຮັດຫຍັງ |
| --- | --- |
| `/admin` | ລາຍການງານ, ສ້າງ, ລຶບ |
| `/admin/events/[id]` | ເປີດ/ປິດງານ, ລາຍຊື່, ລະຫັດ, ຄະແນນ, QR, CSV |
| `/vote/[id]` | ໜ້າໃຫ້ຄະແນນ (ມືຖື) |
| `/live/[id]` | ຈໍໃຫຍ່ເວລາຈິງ, ປ່ຽນຕາມປຸ່ມທີ່ admin ກົດ. `?view=all` = ທຸກຢ່າງ, ບໍ່ປ່ຽນຕາມ (ສຳລັບຜູ້ຊົມ) |

## ຕິດຕັ້ງ

ຕ້ອງມີ Node.js 22 ຂຶ້ນໄປ, ບັນຊີ Google ແລະ ບັນຊີ Vercel.

```bash
npm install
```

### 1. ສ້າງ Firebase project

1. ເຂົ້າ <https://console.firebase.google.com> → **Create a project** → ໃສ່ຊື່ → ສ້າງ (ບໍ່ຈຳເປັນຕ້ອງໃຊ້ Google Analytics)
2. ໃນໜ້າ **Project settings** (ຮູບເຟືອງ) → **General** → **Your apps** → ກົດ `</>` (Web) → ໃສ່ຊື່ → **Register app**
3. ຈົດຄ່າ `apiKey`, `authDomain`, `projectId`, `appId` ໄວ້

### 2. ເປີດ Authentication

1. ເມນູ **Authentication** → **Get started**
2. ແຖບ **Sign-in method** → ເປີດ **Email/Password** (ສຳລັບ admin)
3. ເປີດ **Anonymous** (ສຳລັບງານແບບ "ໃຜກໍໃຫ້ໄດ້")

> ຢ່າປິດ *Enable create (sign-up)* ໃນ Authentication settings ເພາະຈະເຮັດໃຫ້ Anonymous ໃຊ້ບໍ່ໄດ້.
> ຄົນອື່ນສ້າງບັນຊີເອງໄດ້ ແຕ່ຈະບໍ່ເປັນ admin ຖ້າ uid ບໍ່ຢູ່ໃນ `ADMIN_UIDS`.

### 3. ເປີດ Realtime Database

1. ເມນູ **Realtime Database** → **Create Database**
2. ເລືອກ location **Singapore (asia-southeast1)**. ປ່ຽນພາຍຫຼັງບໍ່ໄດ້
3. ເລືອກ **Start in locked mode**
4. ສຳເນົາ URL ທີ່ຢູ່ເທິງສຸດ (`https://….asia-southeast1.firebasedatabase.app`) → ນີ້ຄື `NEXT_PUBLIC_FIREBASE_DATABASE_URL`

### 4. ເອົາ service account

1. **Project settings** → **Service accounts** → **Generate new private key** → ໄດ້ໄຟລ໌ JSON
2. ໃຊ້ 2 ຄ່າຈາກໄຟລ໌: `client_email` → `FIREBASE_CLIENT_EMAIL`, `private_key` → `FIREBASE_PRIVATE_KEY`

> ໄຟລ໌ນີ້ມີສິດເຕັມໃນຖານຂໍ້ມູນ. ຫ້າມ commit, ຫ້າມສົ່ງໃຫ້ໃຜ. ເກັບໄວ້ນອກໂຟນເດີ project.

### 5. ສ້າງ admin ແລະ ຫາ uid

1. **Authentication** → **Users** → **Add user** → ໃສ່ອີເມວ ແລະ ລະຫັດຜ່ານທີ່ຄາດເດົາຍາກ
2. ສຳເນົາຄ່າໃນຖັນ **User UID** → ນີ້ຄື `ADMIN_UIDS` (ຫຼາຍຄົນໃຫ້ຂັ້ນດ້ວຍ `,`)

ຖ້າ login ດ້ວຍບັນຊີທີ່ບໍ່ແມ່ນ admin, ໜ້າ `/admin` ຈະສະແດງ uid ໃຫ້ສຳເນົາໄປເພີ່ມໄດ້ເລີຍ.

### 6. ຕັ້ງ environment variables

ສຳເນົາ `.env.example` ເປັນ `.env.local` ແລ້ວໃສ່ຄ່າໃຫ້ຄົບ:

| ຊື່ | ເອົາມາຈາກ |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | ຂັ້ນຕອນ 1 |
| `NEXT_PUBLIC_FIREBASE_DATABASE_URL` | ຂັ້ນຕອນ 3 |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | ຂັ້ນຕອນ 4 (ຄົງ `\n` ໄວ້ຄືເດີມ) |
| `ADMIN_UIDS` | ຂັ້ນຕອນ 5 |
| `SESSION_SECRET` | ສ້າງເອງດ້ວຍຄຳສັ່ງລຸ່ມນີ້ (ຢ່າງໜ້ອຍ 32 ຕົວ) |

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

ລອງໃນເຄື່ອງ: `npm run dev` → <http://localhost:3000/admin>

### 7. Deploy security rules

**ຂັ້ນຕອນນີ້ຫ້າມຂ້າມ.** ຖ້າບໍ່ deploy, ໜ້າ `/live` ຈະບໍ່ສະແດງຫຍັງ.

```bash
npm install -g firebase-tools
firebase login
firebase use --add
npm run deploy:rules
```

ຫຼື ສຳເນົາເນື້ອໃນ `database.rules.json` ໄປວາງໃນ **Realtime Database** → **Rules** → **Publish**.

### 8. Deploy ເທິງ Vercel

1. ເອົາ code ຂຶ້ນ GitHub (ກວດວ່າບໍ່ມີ `.env.local`)
2. <https://vercel.com/new> → ເລືອກ repository
3. **Environment Variables** → ໃສ່ທັງ 9 ຄ່າ. ສຳລັບ `FIREBASE_PRIVATE_KEY` ໃຫ້ວາງຄ່າໂດຍບໍ່ມີເຄື່ອງໝາຍ `"` ຫຸ້ມ
4. **Deploy**. Region ຖືກຕັ້ງເປັນ Singapore (`sin1`) ໃນ `vercel.json` ແລ້ວ

ປ່ຽນ environment variable ແລ້ວ ຕ້ອງ **Redeploy** ທຸກຄັ້ງ.

## ວິທີໃຊ້ໃນມື້ງານ

1. ສ້າງງານ → ໃສ່ຫົວຂໍ້ໂຫວດ (ຖ້າໃຊ້ໂຫວດ),ຜູ້ເຂົ້າແຂ່ງ (ພິມເອງ ຫຼື **Upload ລາຍຊື່**), ຮູບ ແລະ ເກນ
2. ຖ້າເປັນແບບມີລາຍຊື່: ແຖບ **ລາຍຊື່** → ວາງຊື່ 1 ຄົນຕໍ່ແຖວ ຫຼື upload ໄຟລ໌ → **ພິມບັດ QR** ຫຼື **ສຳເນົາລາຍຊື່**
3. ກົດ **ເປີດຈໍສະແດງ ↗** ຄັ້ງດຽວ, ຍ້າຍໄປຈໍໂປຣເຈັກເຕີ → **ເຕັມຈໍ** (ຫຼື ເປີດ `/live/[id]` ໃນເຄື່ອງອື່ນ). ຈາກນັ້ນກົດ **ໂຫວດ**, **ຄະແນນ** ຫຼື **QR** ໃນໜ້າ admin ເພື່ອປ່ຽນຈໍ
4. ກົດ **ເປີດງານ**. ຢາກໃຫ້ລຸ້ນ ໃຫ້ປິດ "ສະແດງຄະແນນ" ໄວ້ກ່ອນ ແລ້ວເປີດຕອນປະກາດ
5. ຈົບແລ້ວ: **ປິດງານ** → **ນັບຄະແນນໃໝ່** (ກວດຄວາມຖືກຕ້ອງ) → **Export CSV**

ຄະແນນ = ຜົນລວມຄະແນນທຸກເກນຈາກທຸກຄົນ ÷ ຈຳນວນຄົນທີ່ໃຫ້. ອັນດັບຄິດຈາກຄ່າເຕັມ, ບໍ່ແມ່ນຄ່າທີ່ປັດເສດແລ້ວ.

**ໄຟລ໌ລາຍຊື່:** `.xlsx`, `.csv` ຫຼື `.txt` (UTF-8). ຖັນທີ 1 = ຊື່, ຖັນທີ 2 = ລາຍລະອຽດ. ມີຫົວຖັນ (ຊື່, ລາຍລະອຽດ) ຫຼື ຖັນລຳດັບກໍໄດ້.

**ຮູບ:** JPG, PNG ຫຼື WebP. ຖືກຫຍໍ້ເປັນ 640px ກ່ອນສົ່ງ ແລະ ເກັບໃນ Realtime Database (`images`), ບໍ່ຕ້ອງເປີດ Firebase Storage. ຜູ້ທີ່ມີລິ້ງຮູບເປີດເບິ່ງໄດ້. ປ່ຽນຮູບໄດ້ເຖິງວ່າງານເປີດແລ້ວ.

## ຂໍ້ຈຳກັດທີ່ຄວນຮູ້

- **ແບບ "ໃຜກໍໃຫ້ໄດ້" ໂຫວດຊ້ຳໄດ້** ຖ້າລ້າງຂໍ້ມູນ browser, ໃຊ້ໂໝດລັບ ຫຼື ໃຊ້ຫຼາຍເຄື່ອງ. ງານສຳຄັນໃຫ້ໃຊ້ແບບມີລາຍຊື່
- **ແບບ "ໃຜກໍໃຫ້ໄດ້" ໃນ Wi-Fi ດຽວກັນ:** Firebase ຈຳກັດການສ້າງຜູ້ໃຊ້ໃໝ່ 100 ຄົນ/ຊົ່ວໂມງ/IP. ຖ້າຄາດວ່າຈະມີຫຼາຍກວ່ານັ້ນ ໃຫ້ເພີ່ມຊົ່ວຄາວກ່ອນມື້ງານທີ່ **Authentication → Settings → Sign-up quota**, ຫຼື ໃຫ້ຄົນໃຊ້ເນັດມືຖື. ແບບມີລາຍຊື່ບໍ່ມີຂໍ້ຈຳກັດນີ້
- **ແຜນ Spark ຮັບໄດ້ 100 connections ພ້ອມກັນ.** ມີແຕ່ `/live` (1 ຕໍ່ຈໍ) ແລະ server ທີ່ໃຊ້. ຜູ້ໃຫ້ຄະແນນບໍ່ໃຊ້ connection ຈົນກວ່າຈະກົດ "ເບິ່ງຄະແນນ". ຖ້າຜູ້ຊົມຫຼາຍ ໃຫ້ເປີດ "ສະແດງຄະແນນ" ສະເພາະຕອນປະກາດ ຫຼື ໃຊ້ແຜນ Blaze
- **ລະຫັດຜິດ:** ລອງຜິດເກີນ 30 ຄັ້ງໃນ 10 ນາທີ ຈາກ IP ດຽວກັນ ຈະຖືກພັກ (ຄັ້ງທີ່ຖືກບໍ່ນັບ). ປ່ຽນໄດ້ທີ່ `src/lib/server/rateLimit.ts`
- ປ່ຽນຜູ້ເຂົ້າແຂ່ງ, ເກນ ຫຼື ຮູບແບບ ບໍ່ໄດ້ຂະນະທີ່ງານເປີດຢູ່ ຫຼື ມີຄົນໃຫ້ຄະແນນແລ້ວ. ລ້າງຄະແນນ ແລະ ນັບໃໝ່ ຕ້ອງປິດງານກ່ອນ

## ພັດທະນາ ແລະ ທົດສອບ

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:emulator   # ເປີດ/ປິດ Firebase Emulator ໃຫ້ເອງ
npm run dev:emulator    # ລອງທັງລະບົບໂດຍບໍ່ໃຊ້ Firebase ແທ້
npm run build
```

Emulator ຕ້ອງມີ `firebase-tools` ແລະ Java 8 ຂຶ້ນໄປ, ບໍ່ຕ້ອງມີ Firebase project.
`dev:emulator` ສະແດງອີເມວ ແລະ ລະຫັດຜ່ານຂອງ admin ທົດສອບໃນ terminal; ຂໍ້ມູນຫາຍເມື່ອປິດ.

```
database.rules.json      security rules
src/app/api/             Route Handlers (ບາງໆ, ກວດສິດ ແລ້ວເອີ້ນ lib/server)
src/lib/server/          firebase-admin: ງານ, ລາຍຊື່, ບັນທຶກຄະແນນ, session, rate limit
src/lib/scoring.ts       ຄິດຄະແນນ, ອັນດັບ, ນັບຄືນ (ໃຊ້ຮ່ວມກັນ client/server)
src/lib/client/          ເອີ້ນ API, Firebase client, draft
src/components/          UI
tests/                   unit + emulator
```
