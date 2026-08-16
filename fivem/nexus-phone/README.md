# 📱 Nexus Phone – Production FiveM Telefon Resource (v2.0 Standalone & Commercial Edition)

A **Nexus Phone** egy prémium minőségű, letisztult, eladásra és közvetlen beépítésre tervezett FiveM okostelefon resource. A szerver tulajdonosa egyetlen beállítással eldöntheti, hogy milyen médiafeltöltőt, keretrendszert és funkciókat kíván használni.

---

## 🌐 Univerzális Médiafeltöltési Rendszer (`config/media.lua`)

A telefon támogatja a legelterjedtebb képtárhelyeket. A szerver tulajdonosa a `Config.Upload.Provider` értékével választhat:

| Szolgáltató | `Provider` kulcs | Szükséges beállítás | Leírás |
|---|---|---|---|
| **Fivemanage** | `'fivemanage'` | `set NEXUS_FIVEMANAGE_API_KEY "KULCS"` | Dedikált FiveM kép- és videótárhely (legnépszerűbb). |
| **Imgur** | `'imgur'` | `set NEXUS_IMGUR_CLIENT_ID "CLIENT_ID"` | Ingyenes, villámgyors globális képtárhely. |
| **Discord Webhook** | `'discord'` | `set NEXUS_DISCORD_WEBHOOK "WEBHOOK_URL"` | Ingyenes tárhely Discord csatornára feltöltve. |
| **AWS S3 / Cloudflare R2 / MinIO** | `'s3'` | `config/media.lua` & `NEXUS_S3_SECRET_KEY` | Saját felhős objektumtárhely CDN eléréssel. |
| **Egyedi REST API** | `'custom'` | `config/media.lua` & `NEXUS_CUSTOM_UPLOAD_TOKEN` | Saját VPS / Node.js / PHP / Python backend szerver. |
| **Local Tesztelő** | `'local'` | Nincs szükség kulcsra | Fejlesztői és helyi tesztkörnyezet. |

---

## 🚀 Telepítési útmutató vásárlóknak és szerveradminoknak

> 💡 **Részletes magyar nyelvű beállítási útmutató:** [docs/SETUP_GUIDE_HU.md](docs/SETUP_GUIDE_HU.md) (Lépésről lépésre API kulcs beszerzés Fivemanage-hez, Discord Webhookhoz, Imgurhoz, hibaelhárítás)

### 1. Kötelező függőségek
- [oxmysql](https://github.com/overextended/oxmysql) (Adatbázis-kezeléshez)
- [screenshot-basic](https://github.com/citizenfx/screenshot-basic) (A játékbeli fotózáshoz)

### 2. Adatbázis importálása
Futtasd le a resource gyökerében található SQL fájlt a MySQL adatbázisodban:
```sql
-- Fájl: install/nexus_phone.sql
```

### 3. Szerver konfiguráció (`server.cfg`)
Példa a `server.cfg` beállítására tetszőleges szolgáltatóval:

```cfg
# --- Válassz egyet a médiafeltöltő kulcsok közül: ---

# Ha Fivemanage-t használsz:
set NEXUS_FIVEMANAGE_API_KEY "YOUR_FIVEMANAGE_API_KEY"

# VAGY ha Imgur-t használsz:
# set NEXUS_IMGUR_CLIENT_ID "YOUR_IMGUR_CLIENT_ID"

# VAGY ha Discord Webhook-ot használsz:
# set NEXUS_DISCORD_WEBHOOK "https://discord.com/api/webhooks/..."

# VAGY ha egyedi szervert használsz:
# set NEXUS_CUSTOM_UPLOAD_TOKEN "YOUR_SECRET_BEARER_TOKEN"

# --- Indítási sorrend ---
ensure oxmysql
ensure screenshot-basic
ensure nexus-phone
```

---

## 📸 Főbb funkciók és modulok

- **Valódi FiveM GTA Scripted Camera**: Átlátszó NUI keresővel, valós idejű játékvilág nézettel.
- **Első & Hátsó kameramód**: Normál és szelfi mód, natív `cellphone@` animációkkal és telefon proppal.
- **Fokozatmentes Zoom (0.5x – 3.0x)**: Egérgörgővel vagy NUI gombokkal állítható FOV interpoláció.
- **Kamera forgatás & Rács**: Egérrel húzható finom körbenézés és 3x3-as kompozíciós rács.
- **oxmysql Galéria**: Lapozható fotórács, kedvencek kezelése, végleges törlés megerősítéssel és közvetlen InstaSnap megosztás / Háttérkép beállítás.
- **Automatikus Framework felismerés**: Támogatja a **Qbox, QB-Core, ESX** és **Standalone** szervereket egyaránt.
