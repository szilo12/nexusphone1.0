# Nexus Maps / Location Engine

A Nexus Phone Maps alkalmazas most valodi GTA V terkeppel es eloben frissulo jatekos-pozicioval mukodik.

## Funkciok
- valodi GTA map tile rendereles a telefonon belul
- elo player marker es heading
- pan / zoom / ujrakozpontositas
- Atlas / Road / Satellite / Street map stilus
- POI markerek es tavolsag
- GTA waypoint inditas
- Messages: valodi aktualis helyzet megosztasa
- Messages: mini GTA map kartya, kattintasra waypoint
- serverenkent cserelheto tile URL

## Config
`fivem/nexus-phone/config/maps.lua`

A `TileUrl` teljesen cserelheto sajat CDN-re vagy sajat tile szerverre:

```lua
Config.Maps.TileUrl = 'https://sajat-cdn.hu/maps/{style}/{z}-{x}_{y}.png'
```

## FiveM
A helyzetet a kliens `GetEntityCoords(PlayerPedId())` alapjan keri le.
A Maps app nyitasakor indul a suru poziciofrissites, bezaraskor leall.

## Build
Frontend modosult, ezert futtasd:

```bash
npm run lint
npm run build:fivem
```

majd:

```text
restart nexus-phone
```
