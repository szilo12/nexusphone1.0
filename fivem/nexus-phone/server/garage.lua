local garageCooldowns = {}
local vehicleNameCache = nil
local schemaCache = {}

local STATE_OUT = 0
local STATE_GARAGED = 1
local STATE_IMPOUNDED = 2

local function cfg()
    return type(Config.Garage) == 'table' and Config.Garage or {}
end

local function debugLog(message)
    if Config.Debug or cfg().Debug then
        print(('^5[NEXUS PHONE GARAGE]^7 %s'):format(tostring(message)))
    end
end

local function resourceStarted(name)
    return type(name) == 'string' and name ~= '' and GetResourceState(name) == 'started'
end

local function trim(value)
    return tostring(value or ''):gsub('^%s+', ''):gsub('%s+$', '')
end

local function normalizePlate(value)
    return trim(value):upper()
end

local function vehicleImageUrl(vehicle)
    local raw = type(vehicle.raw) == 'table' and vehicle.raw or {}
    local props = type(vehicle.props) == 'table' and vehicle.props or {}
    local explicit = trim(vehicle.imageUrl or raw.image_url or raw.imageUrl or raw.image or raw.photo or props.imageUrl or props.image)
    if explicit ~= '' and (explicit:sub(1, 8) == 'https://' or explicit:sub(1, 7) == 'http://') then
        return explicit
    end

    local imageCfg = type(cfg().VehicleImages) == 'table' and cfg().VehicleImages or {}
    if imageCfg.Enabled == false then return nil end
    local model = trim(vehicle.modelName or raw.vehicle or raw.model):lower():gsub('[^%w_%-]', '')
    if model == '' or model:match('^%d+$') then return nil end

    local override = type(imageCfg.Overrides) == 'table' and imageCfg.Overrides[model] or nil
    override = trim(override)
    if override ~= '' then return override end

    local base = trim(imageCfg.BaseUrl)
    if base == '' then return nil end
    return base:gsub('{model}', model)
end

local function safeDecode(value, fallback)
    if type(value) == 'table' then return value end
    if type(value) ~= 'string' or value == '' then return fallback end
    local ok, decoded = pcall(json.decode, value)
    return ok and type(decoded) == 'table' and decoded or fallback
end

local function numberOr(value, fallback)
    value = tonumber(value)
    if value == nil then return fallback end
    return value
end

local function clamp(value, minValue, maxValue)
    value = numberOr(value, minValue)
    if value < minValue then return minValue end
    if value > maxValue then return maxValue end
    return value
end

local function healthPercent(value)
    value = numberOr(value, 1000)
    if value <= 100 then return math.floor(clamp(value, 0, 100) + 0.5) end
    return math.floor(clamp(value / 10.0, 0, 100) + 0.5)
end

local function fuelPercent(value)
    return math.floor(clamp(numberOr(value, 100), 0, 100) + 0.5)
end

local function vectorToPlain(coords)
    if not coords then return nil end
    local x = tonumber(coords.x or coords[1])
    local y = tonumber(coords.y or coords[2])
    local z = tonumber(coords.z or coords[3])
    local w = tonumber(coords.w or coords[4] or coords.heading or coords.h)
    if not x or not y then return nil end
    return { x = x + 0.0, y = y + 0.0, z = (z or 0.0) + 0.0, w = w and w + 0.0 or nil }
end

local function parseCoords(value)
    if type(value) == 'table' then return vectorToPlain(value) end
    if type(value) ~= 'string' or value == '' then return nil end
    local decoded = safeDecode(value, nil)
    if decoded then return vectorToPlain(decoded) end
    local x, y, z, w = value:match('([%-%.%d]+)[,%s]+([%-%.%d]+)[,%s]+([%-%.%d]+)[,%s]*([%-%.%d]*)')
    if x and y then
        return vectorToPlain({ x = tonumber(x), y = tonumber(y), z = tonumber(z), w = tonumber(w) })
    end
    return nil
end

local function getVehicleDefinitions()
    if vehicleNameCache then return vehicleNameCache end
    vehicleNameCache = {}

    if resourceStarted('qbx_core') then
        local ok, vehicles = pcall(function() return exports.qbx_core:GetVehiclesByName() end)
        if ok and type(vehicles) == 'table' then vehicleNameCache = vehicles end
    elseif resourceStarted('qb-core') then
        local ok, core = pcall(function() return exports['qb-core']:GetCoreObject() end)
        if ok and core and core.Shared and type(core.Shared.Vehicles) == 'table' then
            vehicleNameCache = core.Shared.Vehicles
        end
    end
    return vehicleNameCache
end

local function vehicleDisplay(modelName, explicitName)
    if trim(explicitName) ~= '' then return trim(explicitName), nil, nil end
    local model = tostring(modelName or 'unknown')
    local data = getVehicleDefinitions()[model]
    if not data then return model:gsub('^%l', string.upper), nil, nil end
    local brand = trim(data.brand or data.make or '')
    local name = trim(data.name or data.label or data.model or model)
    if name == '' then name = model end
    local display = name
    if brand ~= '' and not name:lower():find(brand:lower(), 1, true) then display = brand .. ' ' .. name end
    return display, brand ~= '' and brand or nil, data.category or data.type
end

local function mergeGarage(map, id, label, coords, garageType, isImpound)
    id = trim(id)
    if id == '' then return end
    local existing = map[id] or {}
    map[id] = {
        id = id,
        label = trim(label) ~= '' and tostring(label) or existing.label or id,
        coords = vectorToPlain(coords) or existing.coords,
        type = garageType or existing.type,
        isImpound = isImpound == true or existing.isImpound == true,
    }
end

local function configuredLocations(map)
    for id, data in pairs(cfg().Locations or {}) do
        if type(data) == 'table' then
            mergeGarage(map, id, data.label or data.name or id, data.coords or data.takeVehicle or data.position, data.type, data.isImpound)
        end
    end
end

local function qbxGarages(map)
    if not resourceStarted('qbx_garages') then return false end
    local ok, garages = pcall(function() return exports.qbx_garages:GetGarages() end)
    if not ok or type(garages) ~= 'table' then return false end
    for id, garage in pairs(garages) do
        local point = type(garage.accessPoints) == 'table' and garage.accessPoints[1] or nil
        local coords = point and (point.coords or point.spawn or point.dropPoint) or nil
        mergeGarage(map, id, garage.label or id, coords, garage.type, garage.type == 1 or tostring(garage.type):lower() == 'depot')
    end
    return true
end

local function jgGarages(map)
    if not resourceStarted('jg-advancedgarages') then return false end
    local ok, garages = pcall(function() return exports['jg-advancedgarages']:getAllGarages() end)
    if not ok or type(garages) ~= 'table' then return false end
    for _, garage in pairs(garages) do
        if type(garage) == 'table' then
            local id = garage.name or garage.id
            local kind = tostring(garage.type or ''):lower()
            mergeGarage(map, id, garage.label or id, garage.takeVehicle or garage.coords or garage.spawnPoint, garage.type, kind == 'impound' or kind == 'depot')
        end
    end
    return true
end

local function detectGarageProvider()
    local requested = tostring(cfg().Provider or 'auto'):lower()
    if requested ~= 'auto' then return requested end
    if resourceStarted('qbx_garages') then return 'qbx_garages' end
    if resourceStarted('jg-advancedgarages') then return 'jg-advancedgarages' end
    if resourceStarted('qb-garages') then return 'qb-garages' end
    if resourceStarted('cd_garage') then return 'cd_garage' end
    if resourceStarted('okokGarage') then return 'okokGarage' end
    if resourceStarted('qs-advancedgarages') or resourceStarted('qs-advanced-garages') then return 'qs-advancedgarages' end
    if resourceStarted('esx_garage') then return 'esx_garage' end
    return 'database'
end

local function getGarages()
    local map = {}
    local provider = detectGarageProvider()

    -- Native location adapters. They are safe read-only exports.
    if provider == 'qbx_garages' or resourceStarted('qbx_garages') then qbxGarages(map) end
    if provider == 'jg-advancedgarages' or resourceStarted('jg-advancedgarages') then jgGarages(map) end

    -- Other popular garage scripts usually keep vehicle state in the standard
    -- player_vehicles/owned_vehicles table. Their location configs are often
    -- escrowed/not exported, so Config.Garage.Locations can fill those GPS points.
    configuredLocations(map)
    return map, provider
end

local function garageInfo(garageName, garages, isImpounded)
    garageName = trim(garageName)
    local garage = garages[garageName]
    if garage then return garage end
    if isImpounded then
        local fallback = cfg().DefaultImpound
        if type(fallback) == 'table' then
            return {
                id = garageName ~= '' and garageName or 'impound',
                label = fallback.label or (garageName ~= '' and garageName or 'Lefoglaló'),
                coords = vectorToPlain(fallback.coords),
                type = 'impound',
                isImpound = true,
            }
        end
    end
    return {
        id = garageName ~= '' and garageName or 'unknown',
        label = garageName ~= '' and garageName or (isImpounded and 'Lefoglaló' or 'Ismeretlen garázs'),
        coords = nil,
        isImpound = isImpounded == true,
    }
end

local function liveVehiclesByPlate()
    local map = {}
    if cfg().LiveTracking == false then return map end
    for _, entity in ipairs(GetAllVehicles()) do
        if DoesEntityExist(entity) then
            local plate = normalizePlate(GetVehicleNumberPlateText(entity))
            if plate ~= '' then
                map[plate] = { entity = entity, coords = vectorToPlain(GetEntityCoords(entity)) }
            end
        end
    end
    return map
end

local function tableColumns(tableName)
    if schemaCache[tableName] then return schemaCache[tableName] end
    local columns = {}
    local ok, rows = pcall(function() return MySQL.query.await(('SHOW COLUMNS FROM `%s`'):format(tableName)) end)
    if ok and type(rows) == 'table' then
        for _, row in ipairs(rows) do columns[row.Field] = true end
    end
    schemaCache[tableName] = columns
    return columns
end

local function collectPlayerIdentifiers(src)
    local identifiers = {
        license = nil,
        license2 = nil,
        licenses = {},
    }

    for _, identifier in ipairs(GetPlayerIdentifiers(src) or {}) do
        identifier = tostring(identifier or '')
        if identifier:sub(1, 8) == 'license:' then
            identifiers.license = identifiers.license or identifier
            identifiers.licenses[#identifiers.licenses + 1] = identifier
        elseif identifier:sub(1, 9) == 'license2:' then
            identifiers.license2 = identifiers.license2 or identifier
            identifiers.licenses[#identifiers.licenses + 1] = identifier
        end
    end

    local nativeLicense = GetPlayerIdentifierByType(src, 'license')
    if nativeLicense and nativeLicense ~= '' then
        identifiers.license = identifiers.license or nativeLicense
        local found = false
        for _, value in ipairs(identifiers.licenses) do
            if value == nativeLicense then found = true break end
        end
        if not found then identifiers.licenses[#identifiers.licenses + 1] = nativeLicense end
    end

    return identifiers
end

local function getOwnerKeys(src)
    local ids = collectPlayerIdentifiers(src)
    local keys = {
        citizenid = nil,
        license = ids.license,
        license2 = ids.license2,
        licenses = ids.licenses,
        identifier = nil,
        source = 'fallback',
    }

    -- First use the exact framework player currently connected to this FiveM source.
    -- Garage ownership must NEVER be resolved from phone_id/device metadata.
    if type(Bridge.GetPlayerIdentity) == 'function' then
        local ok, citizenId = pcall(function()
            local id = Bridge.GetPlayerIdentity(src)
            return id
        end)
        if ok and citizenId and citizenId ~= '' and not tostring(citizenId):find('^license') then
            keys.citizenid = tostring(citizenId)
            keys.identifier = tostring(citizenId)
            keys.source = 'bridge-current-player'
        end
    end

    if resourceStarted('qbx_core') then
        local ok, player = pcall(function() return exports.qbx_core:GetPlayer(src) end)
        local data = ok and player and player.PlayerData or nil
        if data then
            if data.citizenid and data.citizenid ~= '' then
                keys.citizenid = tostring(data.citizenid)
                keys.identifier = tostring(data.citizenid)
            end
            if data.license and data.license ~= '' then
                keys.license = tostring(data.license)
                local found = false
                for _, value in ipairs(keys.licenses) do
                    if value == keys.license then found = true break end
                end
                if not found then keys.licenses[#keys.licenses + 1] = keys.license end
            end
            keys.source = 'qbox-current-player'
        end
    end

    if not keys.citizenid and resourceStarted('qb-core') then
        local okCore, core = pcall(function() return exports['qb-core']:GetCoreObject() end)
        local player = okCore and core and core.Functions and core.Functions.GetPlayer and core.Functions.GetPlayer(src) or nil
        local data = player and player.PlayerData or nil
        if data then
            if data.citizenid and data.citizenid ~= '' then
                keys.citizenid = tostring(data.citizenid)
                keys.identifier = tostring(data.citizenid)
            end
            if data.license and data.license ~= '' then keys.license = tostring(data.license) end
            keys.source = 'qbcore-current-player'
        end
    end

    if resourceStarted('es_extended') then
        local okCore, esx = pcall(function() return exports['es_extended']:getSharedObject() end)
        local xPlayer = okCore and esx and esx.GetPlayerFromId and esx.GetPlayerFromId(src) or nil
        local identifier = xPlayer and (xPlayer.identifier or (xPlayer.getIdentifier and xPlayer.getIdentifier())) or nil
        if identifier then
            keys.identifier = identifier
            keys.source = keys.source == 'fallback' and 'esx-current-player' or keys.source
        end
    end

    keys.identifier = keys.identifier or Bridge.GetIdentifier(src)
    return keys
end

local function queryPlayerVehiclesBy(column, value)
    if not value or tostring(value) == '' then return nil end
    local ok, rows = pcall(function()
        return MySQL.query.await(('SELECT * FROM `player_vehicles` WHERE `%s` = ? ORDER BY `id` DESC'):format(column), { value })
    end)
    if not ok or type(rows) ~= 'table' then
        debugLog(('player_vehicles query failed on %s: %s'):format(column, tostring(rows)))
        return nil
    end
    return rows
end

local function queryPlayerVehiclesByLicenses(licenses)
    if type(licenses) ~= 'table' or #licenses == 0 then return nil end
    local placeholders = {}
    local params = {}
    local seen = {}
    for _, identifier in ipairs(licenses) do
        identifier = tostring(identifier or '')
        if identifier ~= '' and not seen[identifier] then
            seen[identifier] = true
            placeholders[#placeholders + 1] = '?'
            params[#params + 1] = identifier
        end
    end
    if #params == 0 then return nil end

    local ok, rows = pcall(function()
        return MySQL.query.await(
            ('SELECT * FROM `player_vehicles` WHERE `license` IN (%s) ORDER BY `id` DESC'):format(table.concat(placeholders, ',')),
            params
        )
    end)
    if not ok or type(rows) ~= 'table' then
        debugLog(('player_vehicles license query failed: %s'):format(tostring(rows)))
        return nil
    end
    return rows
end

local function resolveCitizenIdFromPlayers(keys)
    local cols = tableColumns('players')
    if not cols.citizenid or not cols.license then return nil end
    if type(keys.licenses) ~= 'table' or #keys.licenses == 0 then return nil end

    local placeholders, params, seen = {}, {}, {}
    for _, identifier in ipairs(keys.licenses) do
        identifier = tostring(identifier or '')
        if identifier ~= '' and not seen[identifier] then
            seen[identifier] = true
            placeholders[#placeholders + 1] = '?'
            params[#params + 1] = identifier
        end
    end
    if #params == 0 then return nil end

    local ok, row = pcall(function()
        return MySQL.single.await(
            ('SELECT `citizenid`, `license` FROM `players` WHERE `license` IN (%s) LIMIT 1'):format(table.concat(placeholders, ',')),
            params
        )
    end)
    if ok and type(row) == 'table' and row.citizenid and row.citizenid ~= '' then
        return tostring(row.citizenid)
    end
    return nil
end

local function getQboxVehicles(src)
    if not resourceStarted('qbx_vehicles') then return nil end
    local keys = getOwnerKeys(src)
    if not keys.citizenid or keys.citizenid == '' then return nil end

    local ok, vehicles = pcall(function()
        return exports.qbx_vehicles:GetPlayerVehicles({ citizenid = keys.citizenid })
    end)
    if not ok or type(vehicles) ~= 'table' or next(vehicles) == nil then
        if not ok then debugLog(('qbx_vehicles export failed: %s'):format(tostring(vehicles))) end
        return nil
    end
    return vehicles, 'qbx_vehicles'
end

local function rowsToQBVehicles(rows)
    local vehicles = {}
    for _, row in ipairs(rows or {}) do
        local props = safeDecode(row.mods, {})
        props.plate = props.plate or row.plate
        props.fuelLevel = props.fuelLevel or row.fuel
        props.engineHealth = props.engineHealth or row.engine
        props.bodyHealth = props.bodyHealth or row.body
        vehicles[#vehicles + 1] = {
            id = row.id,
            citizenid = row.citizenid,
            modelName = row.vehicle or row.model,
            vehicleName = row.vehiclename or row.vehicle_name,
            garage = row.parking or row.garage,
            state = row.state,
            stored = row.stored,
            impound = row.impound or row.pound,
            impoundTime = row.impoundTime or row.impound_time,
            impoundReason = row.reason or row.impound_reason,
            depotPrice = row.depotprice or row.depot_price,
            props = props,
            plate = row.plate,
            fuel = row.fuel,
            engine = row.engine,
            body = row.body,
            coords = parseCoords(row.location) or parseCoords(row.coords),
            raw = row,
        }
    end
    return vehicles
end

local function getQBDatabaseVehicles(src)
    local cols = tableColumns('player_vehicles')
    if next(cols) == nil then return nil end
    local keys = getOwnerKeys(src)
    local rows = nil
    local ownerKey = nil

    -- Direct current-character lookup. This matches qbx_garages/qbx_vehicles ownership.
    if cols.citizenid and keys.citizenid then
        rows = queryPlayerVehiclesBy('citizenid', keys.citizenid)
        if rows and #rows > 0 then ownerKey = 'citizenid' end
    end

    -- If qbx PlayerData was temporarily unavailable, resolve the character through the
    -- current player's license/license2 -> players table, then query by citizenid.
    if (not rows or #rows == 0) and cols.citizenid then
        local resolvedCitizenId = resolveCitizenIdFromPlayers(keys)
        if resolvedCitizenId then
            keys.citizenid = resolvedCitizenId
            rows = queryPlayerVehiclesBy('citizenid', resolvedCitizenId)
            if rows and #rows > 0 then ownerKey = 'citizenid-via-players-license' end
        end
    end

    -- Qbox installations can store license2: while GetPlayerIdentifierByType('license')
    -- returns license:. Query every license identifier attached to the CURRENT source.
    if (not rows or #rows == 0) and cfg().AllowLicenseFallback ~= false and cols.license then
        rows = queryPlayerVehiclesByLicenses(keys.licenses)
        if rows and #rows > 0 then ownerKey = 'license/current-source-identifiers' end
    end

    if (not rows or #rows == 0) and cols.owner and keys.identifier then
        rows = queryPlayerVehiclesBy('owner', keys.identifier)
        if rows and #rows > 0 then ownerKey = 'owner' end
    end

    if (not rows or #rows == 0) and cols.identifier and keys.identifier then
        rows = queryPlayerVehiclesBy('identifier', keys.identifier)
        if rows and #rows > 0 then ownerKey = 'identifier' end
    end

    rows = rows or {}
    local lookupMessage = ('CURRENT HOLDER lookup: src=%s name=%s framework=%s citizenid=%s license=%s license2=%s ownerKey=%s rows=%s'):format(
        tostring(src),
        tostring(GetPlayerName(src)),
        tostring(keys.source),
        tostring(keys.citizenid),
        tostring(keys.license),
        tostring(keys.license2),
        tostring(ownerKey or 'none'),
        tostring(#rows)
    )
    debugLog(lookupMessage)
    if #rows == 0 then
        print(('^3[NEXUS PHONE GARAGE]^7 No vehicles found for %s'):format(lookupMessage))
    end

    return rowsToQBVehicles(rows), ownerKey and ('player_vehicles:' .. ownerKey) or 'player_vehicles:0', keys
end

local function getESXDatabaseVehicles(src)
    local cols = tableColumns('owned_vehicles')
    if not cols.owner then return nil end
    local identifier = Bridge.GetIdentifier(src)
    local ok, rows = pcall(function()
        return MySQL.query.await('SELECT * FROM owned_vehicles WHERE owner = ?', { identifier })
    end)
    if not ok or type(rows) ~= 'table' then return nil end
    local vehicles = {}
    for index, row in ipairs(rows) do
        local props = safeDecode(row.vehicle, {})
        local modelName = row.model or row.vehiclename or props.modelName or props.model
        vehicles[#vehicles + 1] = {
            id = row.id or index,
            modelName = modelName,
            vehicleName = row.vehiclename,
            garage = row.parking or row.garage,
            state = row.state,
            stored = row.stored,
            impound = row.impound or row.pound,
            impoundTime = row.impoundTime or row.impound_time,
            impoundReason = row.reason or row.impound_reason,
            depotPrice = row.depotprice or row.depot_price,
            props = props,
            plate = row.plate,
            coords = parseCoords(row.location) or parseCoords(row.coords),
            raw = row,
        }
    end
    return vehicles, 'owned_vehicles'
end

local function getCustomVehicles(src)
    local custom = cfg().CustomProvider
    if type(custom) ~= 'table' or custom.Enabled ~= true or type(custom.GetVehicles) ~= 'function' then return nil end
    local ok, vehicles = pcall(custom.GetVehicles, src)
    if not ok or type(vehicles) ~= 'table' then
        debugLog(('Custom garage GetVehicles failed: %s'):format(tostring(vehicles)))
        return nil
    end
    return vehicles, custom.Name or 'custom'
end

local function getOwnedVehicles(src)
    local customVehicles, customName = getCustomVehicles(src)
    if customVehicles and next(customVehicles) ~= nil then return customVehicles, customName, getOwnerKeys(src) end

    -- For phone garage display, database ownership is the most stable source of truth.
    -- It uses the CURRENT holder's source -> citizenid and does not depend on phone_id.
    local vehicles, provider, holderKeys = getQBDatabaseVehicles(src)
    if vehicles and next(vehicles) ~= nil then return vehicles, provider, holderKeys end

    -- Secondary native Qbox adapter for non-standard qbx_vehicles storage.
    vehicles, provider = getQboxVehicles(src)
    if vehicles and next(vehicles) ~= nil then return vehicles, provider, holderKeys or getOwnerKeys(src) end

    if Bridge.FrameworkName == 'esx' or resourceStarted('es_extended') then
        vehicles, provider = getESXDatabaseVehicles(src)
        if vehicles and next(vehicles) ~= nil then return vehicles, provider, holderKeys or getOwnerKeys(src) end
    end

    return {}, provider or 'none', holderKeys or getOwnerKeys(src)
end

local function normalizeState(vehicle, live)
    local raw = vehicle.raw or {}
    local state = tonumber(vehicle.state)
    local stored = vehicle.stored
    local impoundValue = vehicle.impound or raw.impound or raw.pound
    local impoundTime = vehicle.impoundTime or raw.impoundTime or raw.impound_time

    local explicitlyImpounded = state == STATE_IMPOUNDED
        or (impoundValue ~= nil and tostring(impoundValue) ~= '' and tostring(impoundValue) ~= '0' and tostring(impoundValue) ~= 'false')
        or (impoundTime ~= nil and tostring(impoundTime) ~= '' and tostring(impoundTime) ~= '0')

    if explicitlyImpounded then return 'impounded', STATE_IMPOUNDED end
    if live then return 'out', STATE_OUT end
    if state ~= nil then
        if state == STATE_GARAGED then return 'stored', STATE_GARAGED end
        if state == STATE_IMPOUNDED then return 'impounded', STATE_IMPOUNDED end
        return 'out', STATE_OUT
    end
    if stored ~= nil then
        local isStored = stored == true or tonumber(stored) == 1 or tostring(stored):lower() == 'true'
        return isStored and 'stored' or 'out', isStored and STATE_GARAGED or STATE_OUT
    end
    return 'out', STATE_OUT
end

local function serializeVehicle(vehicle, garages, liveByPlate)
    local props = type(vehicle.props) == 'table' and vehicle.props or {}
    local plate = normalizePlate(props.plate or vehicle.plate or (vehicle.raw and vehicle.raw.plate))
    local live = liveByPlate[plate]
    local stateName, stateCode = normalizeState(vehicle, live)
    local isImpounded = stateName == 'impounded'
    local garageId = trim(vehicle.garage)
    if isImpounded and trim(vehicle.impound) ~= '' and tonumber(vehicle.impound) == nil then garageId = trim(vehicle.impound) end
    local garage = garageInfo(garageId, garages, isImpounded)
    local location = live and live.coords or vectorToPlain(vehicle.coords)
    local displayName, brand, category = vehicleDisplay(vehicle.modelName, vehicle.vehicleName)

    return {
        id = tostring(vehicle.id or plate),
        vehicleId = tonumber(vehicle.id),
        model = tostring(vehicle.modelName or ''),
        name = displayName,
        brand = brand,
        category = category,
        imageUrl = vehicleImageUrl(vehicle),
        plate = plate,
        garageId = garage.id,
        garage = garage.label,
        garageCoords = garage.coords,
        state = stateName,
        stateCode = stateCode,
        fuel = fuelPercent(props.fuelLevel or vehicle.fuel or (vehicle.raw and vehicle.raw.fuel)),
        engine = healthPercent(props.engineHealth or vehicle.engine or (vehicle.raw and vehicle.raw.engine)),
        body = healthPercent(props.bodyHealth or vehicle.body or (vehicle.raw and vehicle.raw.body)),
        mileage = tonumber(vehicle.mileage or props.mileage or props.drivingDistance or (vehicle.raw and (vehicle.raw.mileage or vehicle.raw.drivingdistance or vehicle.raw.driving_distance or vehicle.raw.distance))),
        mileageUnit = trim(vehicle.mileageUnit or (vehicle.raw and (vehicle.raw.mileage_unit or vehicle.raw.distance_unit))) ~= '' and tostring(vehicle.mileageUnit or vehicle.raw.mileage_unit or vehicle.raw.distance_unit) or 'km',
        depotPrice = tonumber(vehicle.depotPrice or (vehicle.raw and (vehicle.raw.depotprice or vehicle.raw.depot_price))) or 0,
        impoundReason = trim(vehicle.impoundReason or (vehicle.raw and (vehicle.raw.reason or vehicle.raw.impound_reason))) ~= '' and tostring(vehicle.impoundReason or vehicle.raw.reason or vehicle.raw.impound_reason) or nil,
        impoundUntil = vehicle.impoundTime or (vehicle.raw and (vehicle.raw.impoundTime or vehicle.raw.impound_time)) or nil,
        coords = location,
        locationLive = live ~= nil,
        locationKnown = location ~= nil,
        canTrack = cfg().AllowVehicleTracking ~= false and stateName == 'out' and location ~= nil,
        canRouteGarage = cfg().AllowGarageRouting ~= false and garage.coords ~= nil,
        readOnly = true,
    }
end

local function buildVehiclePayload(src)
    local vehicles, vehicleProvider, holderKeys = getOwnedVehicles(src)

    -- Garage labels/GPS and live entity tracking are optional enrichments. A broken
    -- external garage export or native must never make the owned vehicle list disappear.
    local garages, garageProvider = {}, detectGarageProvider()
    local okGarages, garageResult, detectedProvider = pcall(getGarages)
    if okGarages and type(garageResult) == 'table' then
        garages = garageResult
        garageProvider = detectedProvider or garageProvider
    else
        debugLog(('garage location enrichment failed, vehicle list will still load: %s'):format(tostring(garageResult)))
        configuredLocations(garages)
    end

    local liveByPlate = {}
    local okLive, liveResult = pcall(liveVehiclesByPlate)
    if okLive and type(liveResult) == 'table' then
        liveByPlate = liveResult
    else
        debugLog(('live vehicle tracking failed, vehicle list will still load: %s'):format(tostring(liveResult)))
    end

    local result = {}
    for _, vehicle in ipairs(vehicles or {}) do
        local okVehicle, serialized = pcall(serializeVehicle, vehicle, garages, liveByPlate)
        if okVehicle and type(serialized) == 'table' then
            result[#result + 1] = serialized
        else
            debugLog(('vehicle serialize failed id=%s plate=%s: %s'):format(
                tostring(vehicle.id), tostring(vehicle.plate or (vehicle.props and vehicle.props.plate)), tostring(serialized)
            ))
            -- Ultra-safe minimal row so one malformed mods JSON/model never hides the car.
            local raw = vehicle.raw or {}
            local props = type(vehicle.props) == 'table' and vehicle.props or {}
            local plate = normalizePlate(props.plate or vehicle.plate or raw.plate)
            local stateName, stateCode = normalizeState(vehicle, nil)
            result[#result + 1] = {
                id = tostring(vehicle.id or plate),
                vehicleId = tonumber(vehicle.id) or 0,
                model = tostring(vehicle.modelName or raw.vehicle or ''),
                name = tostring(vehicle.vehicleName or vehicle.modelName or raw.vehicle or 'Jármű'),
                imageUrl = vehicleImageUrl(vehicle),
                plate = plate,
                garageId = tostring(vehicle.garage or raw.garage or ''),
                garage = tostring(vehicle.garage or raw.garage or 'Ismeretlen garázs'),
                state = stateName,
                stateCode = stateCode,
                fuel = fuelPercent(props.fuelLevel or vehicle.fuel or raw.fuel),
                engine = healthPercent(props.engineHealth or vehicle.engine or raw.engine),
                body = healthPercent(props.bodyHealth or vehicle.body or raw.body),
                depotPrice = tonumber(vehicle.depotPrice or raw.depotprice) or 0,
                locationLive = false,
                locationKnown = false,
                canTrack = false,
                canRouteGarage = false,
                readOnly = true,
            }
        end
    end

    table.sort(result, function(a, b)
        local order = { out = 1, impounded = 2, stored = 3 }
        local ao, bo = order[a.state] or 9, order[b.state] or 9
        if ao ~= bo then return ao < bo end
        return tostring(a.name) < tostring(b.name)
    end)

    local counts = { total = #result, stored = 0, out = 0, impounded = 0 }
    for _, vehicle in ipairs(result) do counts[vehicle.state] = (counts[vehicle.state] or 0) + 1 end

    local debugInfo = nil
    if Config.Debug or cfg().Debug then
        debugInfo = {
            source = src,
            playerName = GetPlayerName(src),
            citizenid = holderKeys and holderKeys.citizenid or nil,
            license = holderKeys and holderKeys.license or nil,
            license2 = holderKeys and holderKeys.license2 or nil,
            identitySource = holderKeys and holderKeys.source or nil,
            rows = #result,
        }
    end

    return {
        success = true,
        provider = garageProvider,
        vehicleProvider = vehicleProvider,
        readOnly = true,
        vehicles = result,
        counts = counts,
        holder = debugInfo,
        updatedAt = os.time(),
    }
end

local function checkCooldown(src, key, milliseconds)
    garageCooldowns[src] = garageCooldowns[src] or {}
    local now = GetGameTimer()
    local previous = garageCooldowns[src][key] or 0
    if now - previous < milliseconds then return false end
    garageCooldowns[src][key] = now
    return true
end

RegisterNetEvent('nexus-phone:garage:getVehicles', function(requestId)
    local src = source
    if cfg().Enabled == false then
        TriggerClientEvent('nexus-phone:garage:vehiclesResult', src, requestId, { success = false, error = 'garage_disabled' })
        return
    end
    if not checkCooldown(src, 'list', tonumber(cfg().RefreshCooldown) or 500) then
        TriggerClientEvent('nexus-phone:garage:vehiclesResult', src, requestId, { success = false, error = 'garage_rate_limited' })
        return
    end
    local ok, payload = pcall(buildVehiclePayload, src)
    if not ok then
        print(('^1[NEXUS PHONE GARAGE]^7 getVehicles failed for source %s (%s): %s'):format(
            tostring(src), tostring(GetPlayerName(src)), tostring(payload)
        ))
        payload = { success = false, error = 'garage_load_failed' }
    end
    TriggerClientEvent('nexus-phone:garage:vehiclesResult', src, requestId, payload)
end)

RegisterNetEvent('nexus-phone:garage:locateVehicle', function(requestId, vehicleId)
    local src = source
    if not checkCooldown(src, 'locate', tonumber(cfg().LocateCooldown) or 250) then
        TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, { success = false, error = 'garage_rate_limited' })
        return
    end

    vehicleId = tonumber(vehicleId)
    if not vehicleId then
        TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, { success = false, error = 'invalid_vehicle' })
        return
    end

    local vehicles = getOwnedVehicles(src)
    local owned = nil
    for _, vehicle in ipairs(vehicles or {}) do
        if tonumber(vehicle.id) == vehicleId then owned = vehicle break end
    end
    if not owned then
        TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, { success = false, error = 'vehicle_not_owned' })
        return
    end

    local garages = getGarages()
    local serialized = serializeVehicle(owned, garages, liveVehiclesByPlate())
    local coords
    local target
    if serialized.state == 'out' then
        if cfg().AllowVehicleTracking == false then
            TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, { success = false, error = 'tracking_disabled', vehicle = serialized })
            return
        end
        coords = serialized.coords
        target = serialized.locationLive and 'vehicle_live' or 'vehicle_last_known'
    else
        if cfg().AllowGarageRouting == false then
            TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, { success = false, error = 'garage_routing_disabled', vehicle = serialized })
            return
        end
        coords = serialized.garageCoords
        target = serialized.state == 'impounded' and 'impound' or 'garage'
    end

    if not coords then
        TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, {
            success = false,
            error = serialized.state == 'out' and 'vehicle_location_unknown' or 'garage_location_unknown',
            vehicle = serialized,
        })
        return
    end

    TriggerClientEvent('nexus-phone:garage:locateResult', src, requestId, {
        success = true,
        coords = coords,
        vehicle = serialized,
        target = target,
    })
end)

AddEventHandler('playerDropped', function() garageCooldowns[source] = nil end)

AddEventHandler('onResourceStart', function(resource)
    if resource == 'qbx_core' or resource == 'qb-core' then vehicleNameCache = nil end
    if resource == 'qbx_garages' or resource == 'jg-advancedgarages' then debugLog(('Garage provider started: %s'):format(resource)) end
end)
