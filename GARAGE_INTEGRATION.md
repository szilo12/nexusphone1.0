# Nexus Phone – Garage app integration

The Garage app is READ-ONLY by design. It never spawns, retrieves, stores, transfers or repairs vehicles.

## What it shows

- owned vehicles
- plate / vehicle label
- stored / outside / impounded state
- garage or impound name
- fuel / engine / body health when available
- impound fee and reason when available
- live location of a currently spawned owned vehicle (optional)
- GPS route to a garage/impound when coordinates are known

## Auto-detected garage resources

### Native location + vehicle integration
- `qbx_garages` + `qbx_vehicles`
- `jg-advancedgarages` (garage locations via `getAllGarages()`)

### Standard database compatible
These are detected and the Nexus app reads the normal owned-vehicle DB state without calling any vehicle retrieval/spawn event:
- `qb-garages`
- `cd_garage`
- `okokGarage`
- `qs-advancedgarages` / `qs-advanced-garages`
- generic QBCore resources using `player_vehicles`
- generic ESX resources using `owned_vehicles`

For escrowed systems that do not export garage coordinates, add the garage IDs to `Config.Garage.Locations`.

```lua
Config.Garage.Locations = {
    ['pillboxgarage'] = {
        label = 'Pillbox Garage',
        coords = vec3(215.0, -809.0, 30.7),
    },
    ['impound'] = {
        label = 'Városi lefoglaló',
        coords = vec3(408.6, -1625.5, 29.3),
        isImpound = true,
    },
}
```

## Custom provider

An escrowed/custom garage can provide its own read-only owned vehicle list:

```lua
Config.Garage.CustomProvider = {
    Enabled = true,
    Name = 'my-garage',
    GetVehicles = function(src)
        return {
            {
                id = 123,
                modelName = 'sultanrs',
                garage = 'pillboxgarage',
                state = 1, -- 0 out / 1 stored / 2 impounded
                depotPrice = 0,
                props = {
                    plate = 'NEXUS01',
                    fuelLevel = 80,
                    engineHealth = 950,
                    bodyHealth = 900,
                }
            }
        }
    end,
}
```

The phone still remains read-only even with a custom provider.
