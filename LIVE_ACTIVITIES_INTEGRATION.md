# Nexus Phone 21 – Óra + Live Activities / Dynamic Island

## Óra alkalmazás

Az `clock` rendszeralkalmazás a Nexus Phone saját, telefononként külön mentett óra rendszere.

Funkciók:

- **Világóra** – több időzóna, valós helyi idővel.
- **Ébresztések** – több ébresztő, egyedi címke, be/ki kapcsolás, heti ismétlődés.
- **Stopper** – századmásodperc kijelzés, start/pause, reset, köridők.
- **Időzítő** – 1/5/10/15/30/60 perces gyorsértékek, címke, pause/resume, háttérben futás.
- Az óra állapota a fizikai telefonhoz kötött localStorage-ban marad meg.
- Az ébresztések és időzítők akkor is futnak, ha maga az Óra app nincs megnyitva, mert a `ClockProvider` globálisan fut a telefon NUI-ban.
- Lejárt időzítő és megszólaló ébresztő a Nexus értesítési rendszerét használja.

## Dynamic Island

A telefon tetején található `DynamicIsland` egy globális Live Activities réteg.

Prioritás:

1. Hívás
2. GPS navigáció
3. Taxi
4. Rendelés
5. Stopper
6. Zene

Ha több folyamat aktív, a legfontosabb a fő pillben jelenik meg, a többi másodlagos jelzőként látható. A pill megnyomására részletes lista nyílik.

### Automatikusan bekötött rendszerek

- **Hívás**: automatikusan megjelenik. Aktív hívás minimalizálható a Dynamic Islandbe. Az Islandben a hívásra kattintva a teljes hívásképernyő visszanyílik.
- **Zene**: számcím, előadó, play/pause állapot és progress.
- **GPS**: cél neve, távolság és ETA. Az útvonal törlése eltávolítja az activity-t.
- **Stopper**: az idő az Islandben is valós időben fut, appváltás után is.

### Taxi / rendelés / egyedi script integráció

Új kliens bridge:

`fivem/nexus-phone/client/live_activities.lua`

#### Általános export

```lua
exports['nexus-phone']:SetLiveActivity({
    id = 'custom-activity',
    type = 'order', -- call | music | taxi | gps | order | stopwatch
    title = 'Burger rendelés',
    subtitle = 'A futár úton van',
    status = 'enroute',
    etaSeconds = 420,
    progress = 0.45,
    payload = {
        openApp = 'messages'
    }
})
```

Frissítés:

```lua
exports['nexus-phone']:UpdateLiveActivity('custom-activity', {
    etaSeconds = 120,
    progress = 0.85,
    subtitle = '2 percen belül érkezik'
})
```

Törlés:

```lua
exports['nexus-phone']:RemoveLiveActivity('custom-activity')
```

Összes törlése:

```lua
exports['nexus-phone']:ClearLiveActivities()
```

### Taxi helper

```lua
exports['nexus-phone']:SetTaxiLiveActivity({
    id = 'taxi-primary',
    driverName = 'Kovács János',
    vehicle = 'Vapid Taxi',
    plate = 'TAXI-024',
    etaMinutes = 4,
    progress = 0.30
})
```

Közeledéskor:

```lua
exports['nexus-phone']:UpdateLiveActivity('taxi-primary', {
    etaSeconds = 90,
    progress = 0.80,
    status = 'arriving'
})
```

Megérkezéskor:

```lua
exports['nexus-phone']:RemoveLiveActivity('taxi-primary')
```

### Rendelés helper

```lua
exports['nexus-phone']:SetOrderLiveActivity({
    id = 'food-order-1042',
    vendor = 'Up-n-Atom',
    orderNumber = '#1042',
    status = 'preparing',
    etaMinutes = 12,
    progress = 0.15
})
```

Kiszállításkor:

```lua
exports['nexus-phone']:UpdateLiveActivity('food-order-1042', {
    status = 'enroute',
    etaMinutes = 5,
    progress = 0.70
})
```

### Szerveroldali scriptből

A szerver a kliens eventeket használhatja:

```lua
TriggerClientEvent('nexus-phone:client:live:set', playerId, {
    id = 'taxi-primary',
    type = 'taxi',
    status = 'arriving',
    etaSeconds = 180,
    progress = 0.5
})
```

```lua
TriggerClientEvent('nexus-phone:client:live:update', playerId, {
    id = 'taxi-primary',
    etaSeconds = 60,
    progress = 0.9
})
```

```lua
TriggerClientEvent('nexus-phone:client:live:remove', playerId, {
    id = 'taxi-primary'
})
```

## Fizikai telefon kezelés

A bridge megjegyzi az utoljára használt fizikai készülék `deviceId` / `phoneId` adatait. Emiatt egy taxi vagy rendelés frissítése akkor is bekerülhet a NUI-ba, amikor a telefon éppen nincs nyitva. A Live Activities állapot telefonváltáskor nem szivárog át egy másik fizikai telefonra.

Ha egy integráció pontos készüléket akar célozni, küldhet `deviceId` és `phoneId` mezőt is.

## Fordítás

Az Óra és Dynamic Island összes új szövege 13 nyelven került be ide:

- `src/phone/i18n/*.ts`
- `public/languages/*.json`
- `fivem/nexus-phone/html/languages/*.json`

Nyelvek: HU, EN, DE, ES, FR, IT, PL, PT, RO, RU, TR, CS, SK.
