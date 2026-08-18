# Nexus Phone – LB-szerű élő Maps élmény (saját implementáció)

Ez a patch a már meglévő Nexus GTA Maps alapot finomítja teljesebb telefonos térképélménnyé. Nem tartalmaz LB Phone proprietáris kódot vagy assetet.

## Elkészült

- Teljes kijelzős, húzható/nagyítható GTA térkép.
- Valódi játékospozíció a FiveM `GetEntityCoords(PlayerPedId())` alapján.
- Sima marker-mozgás és heading/irány kijelzés.
- Automatikus játékoskövetés, szabad térképnézet és célkövetés.
- POI-k, marker kiválasztás, részletes kártya, waypoint.
- Üzenetekben valós statikus helymegosztás.
- Üzenetekben élő helymegosztás (alapból 15 perc).
- Élő hely marker valós időben frissül a Maps appban és az üzenetkártyán.
- Csoportos beszélgetésnél több címzett támogatása.
- Üzenetből közvetlen mélylink a Maps megfelelő markerére.
- Élő hely session lejárat, kilépés és telefonátadás esetén lezárható/lezárul.
- A szerver OneSync entity-koordinátát használ elsődlegesen az élő pozíció ellenőrzésére, amikor elérhető.
- Rate limit / session ownership ellenőrzés az élő hely frissítésénél.
- A térképcsempe URL és a zoomok `fivem/nexus-phone/config/maps.lua` fájlból konfigurálhatók.

## Fontos build

A React/TypeScript forrás megváltozott, ezért a FiveM `html` NUI-t újra kell buildelni:

```bash
npm install
npm run lint
npm run build:fivem
```

Majd:

```text
restart nexus-phone
```

A készítő környezetében a TypeScript ellenőrzés (`npm run lint`) hibamentesen lefutott. A production Vite build Linux alatt a meglévő Windowsos `node_modules` Rollup optional-native csomagja miatt nem futott le, ezért a buildet a célgépen kell elkészíteni.

## Fő konfiguráció

`fivem/nexus-phone/config/maps.lua`

- `Config.Maps.TileUrl`
- `DefaultStyle`
- `MinZoom`
- `MaxZoom`
- `DefaultZoom`
- `UpdateInterval`
- `MovementThreshold`
- `HeadingThreshold`
- `LiveShare.Enabled`
- `LiveShare.DefaultDuration`
- `LiveShare.MaxDuration`
- `LiveShare.UpdateInterval`
- `LiveShare.MaxSessionsPerPlayer`

Értékesített resource-nál ajánlott saját CDN/tile host használata a `TileUrl` konfigurációban, hogy ne függjön külső host rendelkezésre állásától.
