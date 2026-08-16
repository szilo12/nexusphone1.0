# 📸 Nexus Phone – Részletes Média- és API Beállítási Útmutató (Magyar)

Ez az útmutató lépésről lépésre bemutatja, hogyan szerezheted be a szükséges API kulcsokat, hová kell őket beilleszteni a FiveM szervereden, és hogyan működik a képfeltöltési folyamat (Kamera, Galéria, InstaSnap, Profilképek).

---

## 1. Melyik szolgáltatót válasszam?

| Szolgáltató | Ajánlott? | Ár | Előnyök |
|---|---|---|---|
| **Fivemanage** | ⭐ **Leginkább ajánlott** | Ingyenes / Fizetős csomagok | Kifejezetten FiveM-hez optimalizált, CDN gyorsítás, nem terheli a FiveM szervered sávszélességét, támogatja a biztonságos Presigned URL-t. |
| **Discord Webhook** | 👍 Ingyenes alternatíva | Ingyenes | Nem kell hozzá külön regisztráció külső oldalon, 2 perc alatt beállítható egy zárt Discord csatornával. |
| **Imgur** | 👍 Ingyenes | Ingyenes | Egyszerű regisztráció, globális CDN. |
| **Cloudflare R2 / AWS S3** | 🛡️ Profi / Nagy szerverek | Nagyon olcsó / Saját tárhely | Teljes kontroll a saját felhős fájljaid felett. |

---

## 2. Fivemanage API kulcs beszerzése és beállítása (Lépésről lépésre)

### 🔑 Hogyan kapom meg a Fivemanage API kulcsot?
1. Látogass el a Fivemanage hivatalos oldalára: **[https://fivemanage.com](https://fivemanage.com)** vagy közvetlenül az irányítópultra: **[https://app.fivemanage.com](https://app.fivemanage.com)**.
2. Hozz létre egy fiókot (Regisztráció / Bejelentkezés Discord vagy Email segítségével).
3. A bal oldali menüben kattints az **API Keys** (vagy **Tokens / Credentials**) menüpontra.
4. Kattints a **"Create API Key"** (vagy *New Token*) gombra:
   - Adj neki egy nevet, pl.: `Nexus-Phone-Server`.
   - Válaszd ki a jogosultságokat (Alapesetben `Images: Read/Write` vagy `Full Access`).
5. **Másold ki a kapott kulcsot** (pl. `fm_live_abcdef1234567890...`).  
   *(Figyelem: Ezt a kulcsot a Fivemanage felülete csak egyszer mutatja meg teljes egészében!)*

---

### 📝 Hová kell beírni a Fivemanage kulcsot?

#### A) A szerver `server.cfg` fájljába (Biztonságos, ajánlott módszer):
Nyisd meg a FiveM szervered gyökerében lévő `server.cfg` fájlt, és illeszd be az alábbi sort a resource-ok indítása elé:

```cfg
# Fivemanage API kulcs (A titkosság miatt 'set' parancsot használunk, NEM 'setr'-t!)
set NEXUS_FIVEMANAGE_API_KEY "A_TE_FIVEMANAGE_API_KULCSOD"
```

#### B) A `config/media.lua` fájl ellenőrzése:
Nyisd meg a `[phone]/nexus-phone/config/media.lua` fájlt, és bizonyosodj meg róla, hogy a `Provider` értéke `'fivemanage'`:

```lua
Config.Upload = {
    Provider = 'fivemanage', -- 'fivemanage' | 'imgur' | 'discord' | 's3' | 'custom'

    Fivemanage = {
        Endpoint = 'https://api.fivemanage.com/api/v3/file',
        PresignedEndpoint = 'https://api.fivemanage.com/api/v3/file/presigned',
        DirectClientUpload = true -- Biztonságos ideiglenes presigned URL generálása a kliensnek
    },
    -- ...
}
```

---

## 3. Discord Webhook beállítása (Ingyenes alternatíva)

Ha nem szeretnél Fivemanage fiókot regisztrálni, használhatsz egy privát Discord csatornát is képtárhelyként:

### 🔑 Hogyan kapom meg a Webhook URL-t?
1. Nyisd meg a Discordot a szervereden.
2. Hozz létre egy zárt szöveges csatornát (pl. `#telefon-feltoltesek`), amelyhez a játékosok nem férnek hozzá (csak az adminok/bot).
3. Kattints a csatorna melletti **Fogaskerék (Csatorna beállításai)** ikonra.
4. Válaszd az **Integrációk (Integrations)** -> **Webhooks (Webhookok)** menüpontot.
5. Kattints az **Új Webhook (New Webhook)** gombra.
6. Kattints a **Webhook URL másolása (Copy Webhook URL)** gombra (pl. `https://discord.com/api/webhooks/123456789/abcdef...`).

### 📝 Hová kell beírni a Discord Webhookot?
1. A `server.cfg` fájlodba:
```cfg
set NEXUS_DISCORD_WEBHOOK "https://discord.com/api/webhooks/123456789/abcdef..."
```
2. A `config/media.lua` fájlban állítsd át a providert:
```lua
Config.Upload.Provider = 'discord'
```

---

## 4. Imgur Client ID beállítása

1. Jelentkezz be Imgurra, majd látogass el ide: **[https://api.imgur.com/oauth2/addclient](https://api.imgur.com/oauth2/addclient)**.
2. Válassz: *"Anonymous usage without user authorization"*.
3. Másold ki a kapott `Client ID`-t.
4. Illeszd a `server.cfg`-be:
```cfg
set NEXUS_IMGUR_CLIENT_ID "A_TE_IMGUR_CLIENT_ID-D"
```
5. A `config/media.lua` fájlban: `Config.Upload.Provider = 'imgur'`.

---

## 5. Szükséges FiveM Resource-ok és Indítási Sorrend

A telefon megfelelő működéséhez és a játékbeli fotózáshoz **kötelező** a `screenshot-basic` és az `oxmysql`.

A `server.cfg` fájlodban a következő sorrendet tartsd be:

```cfg
# 1. Alapvető adatbázis és képrögzítő
ensure oxmysql
ensure screenshot-basic

# 2. Beállított API kulcsok
set NEXUS_FIVEMANAGE_API_KEY "fm_live_xxxxxxxxxxxxxxxxxxxxxxxx"

# 3. Nexus Phone indítása
ensure nexus-phone
```

---

## 6. Gyakori Hibák és Megoldások (Troubleshooting)

### ❓ 1. Hiba: `missing_screenshot_basic`
- **Ok:** A `screenshot-basic` nincs feltelepítve a FiveM szerverre, vagy a `nexus-phone` előtt nem indult el (`ensure screenshot-basic`).
- **Megoldás:** Töltsd le a hivatalos [screenshot-basic](https://github.com/citizenfx/screenshot-basic) resource-t, helyezd a `resources` mappába, és add hozzá a `server.cfg`-hez.

### ❓ 2. Hiba: `missing_api_key`
- **Ok:** Nem adtad meg a `NEXUS_FIVEMANAGE_API_KEY` convar értéket a `server.cfg`-ben, vagy újraindítás nélkül módosítottad.
- **Megoldás:** Ellenőrizd a `server.cfg` szintaxisát: `set NEXUS_FIVEMANAGE_API_KEY "KULCSOD"`, majd indítsd újra a szervert (`restart nexus-phone` vagy teljes szerver restart).

### ❓ 3. Hogyan védi a rendszer az API kulcsodat?
A Nexus Phone **Presigned URL Pipeline**-t használ:
- A kliens játékosok **soha nem látják** a privát API kulcsodat a böngészőjükben/NUI-ban.
- A szerver generál egy 60 másodpercig érvényes egyszeri feltöltési jegyet a Fivemanage felé, így a játékosok nem tudják ellopni vagy visszaélni a kulcsoddal.
