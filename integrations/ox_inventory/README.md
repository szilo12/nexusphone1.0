# NexusPhone – ox_inventory integráció

Ez a mappa mindent tartalmaz, amit az `ox_inventory` telepítéséhez be kell
másolni. Minden telefonmodell külön, nem stackelhető item. Első használatkor
az item metadata mezőibe bekerül a saját `phoneDeviceId`, `phoneNumber` és
`phoneFrame`; ezért az item átadásakor a teljes telefonprofil vele együtt mozog.

## 1. Itemek telepítése

Nyisd meg az `ox_inventory/data/items.lua` fájlt, és az `items.lua` tartalmát
másold a fájlban lévő `return { ... }` táblába. Ne másold be egy második
`return` blokkba.

Fontos értékek minden telefonnál:

- `stack = false`: minden item külön készülékpéldány;
- `consume = 0`: használatkor nem fogy el;
- `client.export = 'nexus-phone.usePhone'`: az ox_inventory a használt item slotját átadja a NexusPhone kliens exportjának; a szerver ezután `GetSlot`-tal újra ellenőrzi a valódi slotot és metadata-t, így azonos modellből több külön készülék is biztonságosan kezelhető.

## 2. Ikonok telepítése

Az `images` mappa öt darab, 256×256 px-es, átlátszó PNG ikont tartalmaz.
Másold mind az öt fájlt ide:

```text
ox_inventory/web/images/
```

Ne nevezd át őket, mert az ox_inventory az item nevéből keresi a képet:

```text
phone_iphone_15_pro.png
phone_iphone_16_pro_max.png
phone_samsung_s25.png
phone_samsung_s25_ultra.png
phone_pixel_9_pro.png
```

## 3. NexusPhone konfiguráció

A mellékelt `config.lua.example` értékei már szerepelnek a resource
`config.lua` fájljában. A modell-item működéshez ez legyen bekapcsolva:

```lua
Config.RequireItem = true
Config.Inventory = 'auto'
Config.UseModelItems = true
```

Ebben a módban az item neve rögzíti a készülékkeretet. Például a
`phone_samsung_s25` mindig a `samsung-s25` keretet nyitja meg. A keretváltás
menüpont teljesen eltűnik a telefon Beállítások alkalmazásából.

Ha később egyetlen közös `phone` itemet szeretnél, állítsd
`Config.UseModelItems = false` értékre, vedd fel a közös itemet, és akkor a
keret ismét választható lesz a telefonon belül.

## 4. Resource sorrend

A `server.cfg` fájlban az ox_inventory induljon előbb:

```cfg
ensure ox_lib
ensure ox_inventory
ensure nexus-phone
```

Ezután indítsd újra az inventoryt és a telefont, vagy indítsd újra a szervert.

## 5. Tesztelés

Adj magadnak legalább két külön modellt:

```text
/giveitem <playerId> phone_samsung_s25 1
/giveitem <playerId> phone_iphone_15_pro 1
```

A pontos admin parancs a szerver admin/inventory rendszerétől függ. Nyisd meg
mindkét itemet közvetlenül az inventoryból, és ellenőrizd:

1. más keret jelenik meg;
2. más telefonszámot kapnak;
3. a telefonméret vagy háttér módosítása csak az aktív itemhez mentődik;
4. az item átadása után ugyanaz a szám és profil marad rajta;
5. a Beállításokban nem látható a készülékkeret-választó.

## Hibaelhárítás

- Nincs ikon: ellenőrizd, hogy a PNG-k az `ox_inventory/web/images` mappában
  vannak, és a fájlnév pontosan megegyezik az item nevével.
- Nem nyílik meg: ellenőrizd az `ensure` sorrendet és a
  `client.export = 'nexus-phone.usePhone'` sort.
- Rossz keret nyílik: ellenőrizd a `Config.PhoneItems` item–frame párosítást.
- Két telefon összekeveredik: az itemeknél kötelező a `stack = false`.


## Készülékazonosítás

Minden fizikai telefon saját `phoneDeviceId` és `phoneNumber` metadata értéket kap.
A slot száma **nem** része a telefon identitásának. Ha ugyanazt a telefont áthúzod
másik inventory slotba, átadod másik játékosnak, majd később visszakapod, ugyanaz a
`phoneDeviceId` marad rajta, ezért ugyanazok a fotók, kontaktok, üzenetek és beállítások
töltődnek vissza.

A resource `createItem` hookot is regisztrál, ezért az új telefonok lehetőség szerint már
létrehozáskor megkapják az egyedi metadata értékeket. A régebbi, metadata nélküli itemek
első használatkor automatikusan megkapják ezeket.

Ha két külön itemen valóban ugyanaz a `phoneDeviceId` szerepel (klónozott metadata), a
resource csak a valódi duplikált példányt javítja. Egyszerű slotváltás miatt soha nem
generál új készülékazonosítót.
