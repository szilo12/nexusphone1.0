-- Nexus Phone - Live Activities / Dynamic Island bridge
-- Külső FiveM scriptek taxi, rendelés vagy bármilyen egyedi élő folyamatot küldhetnek a telefonra.

local lastDeviceContext = nil

AddEventHandler('nexus-phone:client:deviceContextChanged', function(context, closedContext)
    if type(context) == 'table' and context.deviceId then
        lastDeviceContext = context
    elseif type(closedContext) == 'table' and closedContext.deviceId then
        -- Bezárás után is megőrizzük az utoljára használt fizikai telefont,
        -- így a taxi/rendelés frissülhet akkor is, amikor a telefon nincs nyitva.
        lastDeviceContext = closedContext
    end
end)

local function deviceContextFor(payload)
    payload = type(payload) == 'table' and payload or {}
    if payload.deviceId or payload.phoneId then
        return {
            deviceId = payload.deviceId,
            phoneId = payload.phoneId or payload.deviceId,
        }
    end

    if type(NexusPhoneGetActiveDeviceContext) == 'function' then
        local active = NexusPhoneGetActiveDeviceContext()
        if type(active) == 'table' and active.deviceId then
            lastDeviceContext = active
            return active
        end
    end

    return lastDeviceContext
end

local function sendActivity(action, payload)
    payload = type(payload) == 'table' and payload or {}
    local ctx = deviceContextFor(payload)
    if ctx then
        payload.deviceId = payload.deviceId or ctx.deviceId
        payload.phoneId = payload.phoneId or ctx.phoneId
    end

    SendNUIMessage({ action = action, payload = payload })
    return true
end

local function etaSeconds(data)
    if tonumber(data.etaSeconds) then return math.max(0, math.floor(tonumber(data.etaSeconds))) end
    if tonumber(data.etaMinutes) then return math.max(0, math.floor(tonumber(data.etaMinutes) * 60)) end
    return nil
end

exports('SetLiveActivity', function(data)
    return sendActivity('liveActivity:set', data)
end)

exports('UpdateLiveActivity', function(id, patch)
    patch = type(patch) == 'table' and patch or {}
    patch.id = id or patch.id
    return sendActivity('liveActivity:update', patch)
end)

exports('RemoveLiveActivity', function(id)
    return sendActivity('liveActivity:remove', { id = id })
end)

exports('ClearLiveActivities', function()
    SendNUIMessage({ action = 'liveActivities:clear', payload = lastDeviceContext or {} })
    return true
end)

exports('SetTaxiLiveActivity', function(data)
    data = type(data) == 'table' and data or {}
    return sendActivity('liveActivity:set', {
        id = data.id or 'taxi-primary',
        type = 'taxi',
        title = data.title,
        subtitle = data.subtitle or data.driverName,
        status = data.status or 'arriving',
        etaSeconds = etaSeconds(data),
        progress = tonumber(data.progress),
        deviceId = data.deviceId,
        phoneId = data.phoneId,
        payload = data.payload or {
            driverName = data.driverName,
            vehicle = data.vehicle,
            plate = data.plate,
            openApp = data.openApp or 'maps',
        },
    })
end)

exports('SetOrderLiveActivity', function(data)
    data = type(data) == 'table' and data or {}
    return sendActivity('liveActivity:set', {
        id = data.id or 'order-primary',
        type = 'order',
        title = data.title,
        subtitle = data.subtitle or data.vendor,
        status = data.status or 'enroute',
        etaSeconds = etaSeconds(data),
        progress = tonumber(data.progress),
        deviceId = data.deviceId,
        phoneId = data.phoneId,
        payload = data.payload or {
            vendor = data.vendor,
            orderNumber = data.orderNumber,
            openApp = data.openApp or 'messages',
        },
    })
end)

RegisterNetEvent('nexus-phone:client:live:set', function(payload)
    sendActivity('liveActivity:set', payload)
end)

RegisterNetEvent('nexus-phone:client:live:update', function(payload)
    sendActivity('liveActivity:update', payload)
end)

RegisterNetEvent('nexus-phone:client:live:remove', function(payload)
    if type(payload) ~= 'table' then payload = { id = payload } end
    sendActivity('liveActivity:remove', payload)
end)

RegisterNetEvent('nexus-phone:client:live:clear', function()
    SendNUIMessage({ action = 'liveActivities:clear', payload = lastDeviceContext or {} })
end)
