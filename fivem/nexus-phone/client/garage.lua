-- Nexus Phone - Garage NUI bridge
-- IMPORTANT: The garage request is always made by the CURRENT FiveM client.
-- The server uses event source -> current framework player -> current character citizenid.
-- Phone/device ownership is intentionally NOT used to resolve vehicle ownership.

local pendingGarageRequests = {}
local garageRequestSequence = 0

local function enrichCoordsLabel(coords)
    if type(coords) ~= 'table' then return coords end
    local x = tonumber(coords.x or coords[1])
    local y = tonumber(coords.y or coords[2])
    local z = tonumber(coords.z or coords[3]) or 0.0
    if not x or not y then return coords end

    local streetHash, crossingHash = GetStreetNameAtCoord(x, y, z)
    local street = streetHash and streetHash ~= 0 and GetStreetNameFromHashKey(streetHash) or nil
    local crossing = crossingHash and crossingHash ~= 0 and GetStreetNameFromHashKey(crossingHash) or nil
    local zoneCode = GetNameOfZone(x, y, z)
    local zone = zoneCode and zoneCode ~= '' and GetLabelText(zoneCode) or nil
    if zone == 'NULL' then zone = zoneCode end

    coords.street = street
    coords.crossing = crossing
    coords.zone = zone
    return coords
end

local function enrichVehicle(vehicle)
    if type(vehicle) ~= 'table' then return vehicle end
    vehicle.coords = enrichCoordsLabel(vehicle.coords)
    vehicle.garageCoords = enrichCoordsLabel(vehicle.garageCoords)
    return vehicle
end

local function enrichPayload(payload)
    if type(payload) ~= 'table' then return payload end
    if type(payload.vehicles) == 'table' then
        for _, vehicle in ipairs(payload.vehicles) do enrichVehicle(vehicle) end
    end
    if type(payload.vehicle) == 'table' then enrichVehicle(payload.vehicle) end
    if type(payload.coords) == 'table' then payload.coords = enrichCoordsLabel(payload.coords) end
    return payload
end

local function nextRequestId(kind)
    garageRequestSequence = garageRequestSequence + 1
    return ('garage:%s:%s:%s:%s'):format(
        tostring(kind or 'request'),
        tostring(GetPlayerServerId(PlayerId())),
        tostring(GetGameTimer()),
        tostring(garageRequestSequence)
    )
end

local function finishRequest(requestId, payload)
    requestId = tostring(requestId or '')
    local pending = pendingGarageRequests[requestId]
    if not pending then return end
    pendingGarageRequests[requestId] = nil
    pending(payload or { success = false, error = 'garage_invalid_response' })
end

local function startTimeout(requestId, timeoutMs)
    SetTimeout(timeoutMs or 10000, function()
        local pending = pendingGarageRequests[requestId]
        if not pending then return end
        pendingGarageRequests[requestId] = nil
        pending({ success = false, error = 'garage_timeout' })
    end)
end

RegisterNUICallback('garage:getVehicles', function(_, cb)
    local requestId = nextRequestId('list')
    pendingGarageRequests[requestId] = cb

    -- No citizenid / phone owner is sent by the NUI. The server must derive the
    -- owner from `source`, which is the player who is currently holding/using the phone.
    TriggerServerEvent('nexus-phone:garage:getVehicles', requestId)
    startTimeout(requestId, 12000)
end)

RegisterNUICallback('garage:locateVehicle', function(data, cb)
    local vehicleId = tonumber(data and data.vehicleId)
    if not vehicleId then
        cb({ success = false, error = 'invalid_vehicle' })
        return
    end

    local requestId = nextRequestId('locate')
    pendingGarageRequests[requestId] = cb
    TriggerServerEvent('nexus-phone:garage:locateVehicle', requestId, vehicleId)
    startTimeout(requestId, 10000)
end)

RegisterNetEvent('nexus-phone:garage:vehiclesResult', function(requestId, payload)
    finishRequest(requestId, enrichPayload(payload))
end)

RegisterNetEvent('nexus-phone:garage:locateResult', function(requestId, payload)
    payload = enrichPayload(payload)
    if type(payload) == 'table' and payload.success == true and type(payload.coords) == 'table' then
        local x = tonumber(payload.coords.x or payload.coords[1])
        local y = tonumber(payload.coords.y or payload.coords[2])
        if x and y then
            SetNewWaypoint(x + 0.0, y + 0.0)
        end
    end

    finishRequest(requestId, payload)
end)

AddEventHandler('onResourceStop', function(resourceName)
    if resourceName ~= GetCurrentResourceName() then return end
    for requestId, cb in pairs(pendingGarageRequests) do
        pendingGarageRequests[requestId] = nil
        cb({ success = false, error = 'garage_resource_stopped' })
    end
end)
