local mapsTracking = false
local lastPosition = nil
local lastHeading = nil
local outgoingLiveShares = {}
local receivedLiveLocations = {}
local lastLiveBroadcastAt = 0
local pendingLiveStartCallbacks = {}

local lbCoordinateUpdates = false

local function debugLog(...)
    if Config and Config.Maps and Config.Maps.Debug then
        print('[NEXUS MAPS]', ...)
    end
end

local function safeStreetName(hash)
    if not hash or hash == 0 then return nil end
    local name = GetStreetNameFromHashKey(hash)
    if not name or name == '' then return nil end
    return name
end

local function safeZoneName(coords)
    local zoneCode = GetNameOfZone(coords.x, coords.y, coords.z)
    if not zoneCode or zoneCode == '' then return nil end
    local label = GetLabelText(zoneCode)
    if not label or label == '' or label == 'NULL' then
        return zoneCode
    end
    return label
end

local function getCurrentMapPosition()
    local ped = PlayerPedId()
    if not ped or ped == 0 then
        return { ok = false, error = 'no_ped' }
    end

    local coords = GetEntityCoords(ped)
    local heading = GetEntityHeading(ped)
    local streetHash, crossingHash = GetStreetNameAtCoord(coords.x, coords.y, coords.z)

    return {
        ok = true,
        x = coords.x + 0.0,
        y = coords.y + 0.0,
        z = coords.z + 0.0,
        heading = heading + 0.0,
        street = safeStreetName(streetHash),
        crossing = safeStreetName(crossingHash),
        zone = safeZoneName(coords),
    }
end

local function handleLbMapsCallback(data, cb)
    data = type(data) == 'table' and data or {}
    local action = data.action

    if action == 'getCurrentLocation' then
        cb(getCurrentMapPosition())
        return
    end

    if action == 'toggleUpdateCoords' then
        cb('ok')
        local toggle = data.toggle == true
        lbCoordinateUpdates = toggle
        if toggle then
            local pos = getCurrentMapPosition()
            if pos.ok then
                SendNUIMessage({ action = 'maps:updateCoords', payload = pos })
                SendNUIMessage({ action = 'maps:updatePosition', payload = pos })
            end
        end
        return
    end

    if action == 'setWaypoint' then
        cb('ok')
        local payload = type(data.data) == 'table' and data.data or data
        local x = tonumber(payload.x)
        local y = tonumber(payload.y)
        if not x or not y then return end
        SetNewWaypoint(x + 0.0, y + 0.0)
        return
    end

    if action == 'clearWaypoint' then
        cb('ok')
        SetWaypointOff()
        return
    end

    cb(false)
end

RegisterNUICallback('Maps', handleLbMapsCallback)

local function debugLog(...)
    if Config and Config.Maps and Config.Maps.Debug then
        print('[NEXUS MAPS]', ...)
    end
end

local function safeStreetName(hash)
    if not hash or hash == 0 then return nil end
    local name = GetStreetNameFromHashKey(hash)
    if not name or name == '' then return nil end
    return name
end

local function safeZoneName(coords)
    local zoneCode = GetNameOfZone(coords.x, coords.y, coords.z)
    if not zoneCode or zoneCode == '' then return nil end
    local label = GetLabelText(zoneCode)
    if not label or label == '' or label == 'NULL' then
        return zoneCode
    end
    return label
end

local function getCurrentMapPosition()
    local ped = PlayerPedId()
    if not ped or ped == 0 then
        return { ok = false, error = 'no_ped' }
    end

    local coords = GetEntityCoords(ped)
    local heading = GetEntityHeading(ped)
    local streetHash, crossingHash = GetStreetNameAtCoord(coords.x, coords.y, coords.z)

    return {
        ok = true,
        x = coords.x + 0.0,
        y = coords.y + 0.0,
        z = coords.z + 0.0,
        heading = heading + 0.0,
        street = safeStreetName(streetHash),
        crossing = safeStreetName(crossingHash),
        zone = safeZoneName(coords),
    }
end

local function liveConfig()
    local maps = (Config and Config.Maps) or {}
    local live = type(maps.LiveShare) == 'table' and maps.LiveShare or {}
    return live
end

local function nowMs()
    return GetGameTimer()
end

local function nowUnixMs()
    local cloud = GetCloudTimeAsInt and GetCloudTimeAsInt() or 0
    if cloud and cloud > 0 then
        return cloud * 1000
    end
    return GetGameTimer()
end

local function sendLivePositionToNui(payload)
    SendNUIMessage({
        action = 'maps:livePosition',
        payload = payload,
    })
end

local function sendLiveEndedToNui(sessionId, expiresAt)
    SendNUIMessage({
        action = 'maps:liveShareEnded',
        payload = {
            sessionId = sessionId,
            expiresAt = expiresAt,
        },
    })
end

RegisterNUICallback('maps:getConfig', function(_, cb)
    local cfg = (Config and Config.Maps) or {}
    local live = liveConfig()
    cb({
        ok = true,
        enabled = cfg.Enabled ~= false,
        tileUrl = cfg.TileUrl,
        defaultStyle = cfg.DefaultStyle or 'render',
        minZoom = tonumber(cfg.MinZoom) or 2,
        maxZoom = tonumber(cfg.MaxZoom) or 7,
        defaultZoom = tonumber(cfg.DefaultZoom) or 3,
        projection = {
            imageWidth = tonumber(cfg.Projection and cfg.Projection.ImageWidth) or 16384,
            imageHeight = tonumber(cfg.Projection and cfg.Projection.ImageHeight) or 24576,
            topLeftX = tonumber(cfg.Projection and cfg.Projection.TopLeftX) or -4140.0,
            topLeftY = tonumber(cfg.Projection and cfg.Projection.TopLeftY) or 8400.0,
            bottomRightX = tonumber(cfg.Projection and cfg.Projection.BottomRightX) or 4860.0,
            bottomRightY = tonumber(cfg.Projection and cfg.Projection.BottomRightY) or -5100.0,
            nativeMaxZoom = tonumber(cfg.Projection and cfg.Projection.NativeMaxZoom) or 7,
            tileSize = tonumber(cfg.Projection and cfg.Projection.TileSize) or 256,
        },
        updateInterval = tonumber(cfg.UpdateInterval) or 100,
        movementThreshold = tonumber(cfg.MovementThreshold) or 0.05,
        headingThreshold = tonumber(cfg.HeadingThreshold) or 1.0,
        liveShareEnabled = live.Enabled ~= false,
        liveShareDuration = tonumber(live.DefaultDuration) or 900,
        liveShareUpdateInterval = tonumber(live.UpdateInterval) or 1000,
    })
end)

RegisterNUICallback('maps:getCurrentLocation', function(_, cb)
    cb(getCurrentMapPosition())
end)

RegisterNUICallback('maps:startTracking', function(_, cb)
    mapsTracking = true
    lastPosition = nil
    lastHeading = nil
    cb(getCurrentMapPosition())
end)

RegisterNUICallback('maps:stopTracking', function(_, cb)
    mapsTracking = false
    lastPosition = nil
    lastHeading = nil
    cb({ ok = true })
end)

-- ============================================================
-- GTA road-distance endpoint. FiveM exposes the native GPS travel distance,
-- but it does not expose the pause-map GPS polyline to NUI.
-- ============================================================
RegisterNUICallback('maps:getRoutePath', function(data, cb)
    local startX = tonumber(data and data.startX)
    local startY = tonumber(data and data.startY)
    local endX   = tonumber(data and data.endX)
    local endY   = tonumber(data and data.endY)

    if not startX or not startY or not endX or not endY then
        cb({ ok = false, path = {} })
        return
    end

    local ped     = PlayerPedId()
    local pCoords = (ped and ped ~= 0) and GetEntityCoords(ped) or vector3(startX, startY, 0.0)
    local baseZ   = pCoords.z

    -- Calculate actual road distance from GTA
    local roadDist = CalculateTravelDistanceBetweenPoints(
        startX, startY, baseZ,
        endX,   endY,   baseZ
    )
    local straightDist = math.sqrt((endX - startX)^2 + (endY - startY)^2)
    if not roadDist or roadDist <= 0 or roadDist > 200000 then
        roadDist = straightDist
    end

    -- Never fabricate a line from snapped samples: it can cross water or use
    -- impossible turns. A future exported GTA road graph may return `path`.
    cb({ ok = true, roadDistance = roadDist, visualAvailable = false, reason = 'road_graph_not_installed' })
end)

RegisterNUICallback('maps:calculateRouteDistance', function(data, cb)
    local x   = tonumber(data and data.x)
    local y   = tonumber(data and data.y)
    local ped = PlayerPedId()
    if not ped or ped == 0 or not x or not y then
        cb({ ok = false, distance = 0 })
        return
    end

    local pCoords  = GetEntityCoords(ped)
    local distance = CalculateTravelDistanceBetweenPoints(pCoords.x, pCoords.y, pCoords.z, x, y, pCoords.z)
    if not distance or distance <= 0 or distance > 200000 then
        distance = #(vector2(pCoords.x, pCoords.y) - vector2(x, y))
    end

    cb({ ok = true, distance = distance })
end)

RegisterNUICallback('maps:setWaypoint', function(data, cb)
    local x = tonumber(data and data.x)
    local y = tonumber(data and data.y)
    if not x or not y then
        cb({ ok = false, error = 'invalid_coords' })
        return
    end

    SetNewWaypoint(x + 0.0, y + 0.0)

    local ped = PlayerPedId()
    local distance = 0
    if ped and ped ~= 0 then
        local pCoords = GetEntityCoords(ped)
        distance = CalculateTravelDistanceBetweenPoints(pCoords.x, pCoords.y, pCoords.z, x, y, pCoords.z)
        if not distance or distance <= 0 or distance > 100000 then
            distance = #(vector2(pCoords.x, pCoords.y) - vector2(x, y))
        end
    end

    cb({ ok = true, distance = distance })
end)

RegisterNUICallback('maps:clearWaypoint', function(_, cb)
    SetWaypointOff()
    cb({ ok = true })
end)

RegisterNUICallback('maps:getLiveLocations', function(_, cb)
    local list = {}
    local now = nowUnixMs()

    for sessionId, item in pairs(receivedLiveLocations) do
        local copy = {}
        for key, value in pairs(item) do copy[key] = value end
        if copy.expiresAt and tonumber(copy.expiresAt) <= now then copy.active = false end
        copy.sessionId = sessionId
        list[#list + 1] = copy
    end

    -- Saját megosztások is megjelennek a Mapsban, így a küldő is látja az aktív sessiont.
    for sessionId, item in pairs(outgoingLiveShares) do
        if not receivedLiveLocations[sessionId] then
            local copy = {}
            for key, value in pairs(item) do copy[key] = value end
            copy.sessionId = sessionId
            copy.ownerName = copy.ownerName or 'Te'
            copy.active = copy.active ~= false and (not copy.expiresAt or tonumber(copy.expiresAt) > now)
            list[#list + 1] = copy
        end
    end

    cb({ ok = true, locations = list })
end)

RegisterNUICallback('maps:startLiveShare', function(data, cb)
    local live = liveConfig()
    if live.Enabled == false then
        cb({ ok = false, error = 'disabled' })
        return
    end

    local sessionId = type(data) == 'table' and tostring(data.sessionId or '') or ''
    if sessionId == '' or #sessionId > 96 then
        cb({ ok = false, error = 'invalid_session' })
        return
    end

    local targetNumbers = type(data.targetNumbers) == 'table' and data.targetNumbers or {}
    if #targetNumbers < 1 then
        cb({ ok = false, error = 'no_targets' })
        return
    end

    local maxDuration = math.max(60, tonumber(live.MaxDuration) or 3600)
    local duration = math.max(60, math.min(maxDuration, tonumber(data.duration) or tonumber(live.DefaultDuration) or 900))
    local position = getCurrentMapPosition()
    if not position.ok then
        cb({ ok = false, error = 'no_position' })
        return
    end

    local expiresAt = nowUnixMs() + duration * 1000
    outgoingLiveShares[sessionId] = {
        sessionId = sessionId,
        x = position.x,
        y = position.y,
        z = position.z,
        heading = position.heading,
        label = tostring(data.label or position.street or position.zone or 'Élő helyzet'),
        ownerName = 'Te',
        active = true,
        expiresAt = expiresAt,
        updatedAt = nowUnixMs(),
    }

    sendLivePositionToNui(outgoingLiveShares[sessionId])
    pendingLiveStartCallbacks[sessionId] = cb
    TriggerServerEvent('nexus-phone:mapsStartLiveShare', {
        sessionId = sessionId,
        targetNumbers = targetNumbers,
        duration = duration,
        label = outgoingLiveShares[sessionId].label,
        initial = position,
    })

    SetTimeout(3000, function()
        local pending = pendingLiveStartCallbacks[sessionId]
        if not pending then return end
        pendingLiveStartCallbacks[sessionId] = nil
        outgoingLiveShares[sessionId] = nil
        pending({ ok = false, error = 'server_timeout' })
    end)
end)

RegisterNUICallback('maps:stopLiveShare', function(data, cb)
    local sessionId = type(data) == 'table' and tostring(data.sessionId or '') or ''
    if sessionId == '' then
        cb({ ok = false, error = 'invalid_session' })
        return
    end

    if outgoingLiveShares[sessionId] then
        outgoingLiveShares[sessionId].active = false
        outgoingLiveShares[sessionId].expiresAt = nowUnixMs()
    end
    TriggerServerEvent('nexus-phone:mapsStopLiveShare', sessionId)
    sendLiveEndedToNui(sessionId, nowUnixMs())
    cb({ ok = true })
end)

RegisterNetEvent('nexus-phone:mapsLiveShareRejected', function(payload)
    if type(payload) ~= 'table' or not payload.sessionId then return end
    local sessionId = tostring(payload.sessionId)
    outgoingLiveShares[sessionId] = nil
    local pending = pendingLiveStartCallbacks[sessionId]
    if pending then
        pendingLiveStartCallbacks[sessionId] = nil
        pending({ ok = false, error = payload.error or 'rejected' })
    end
end)

RegisterNetEvent('nexus-phone:mapsLiveShareAccepted', function(payload)
    if type(payload) ~= 'table' or not payload.sessionId then return end
    local sessionId = tostring(payload.sessionId)
    local outgoing = outgoingLiveShares[sessionId]
    if not outgoing then return end
    outgoing.ownerNumber = payload.ownerNumber or outgoing.ownerNumber
    outgoing.expiresAt = tonumber(payload.expiresAt) or outgoing.expiresAt
    outgoing.active = payload.active ~= false
    outgoing.updatedAt = nowUnixMs()
    sendLivePositionToNui(outgoing)

    local pending = pendingLiveStartCallbacks[sessionId]
    if pending then
        pendingLiveStartCallbacks[sessionId] = nil
        pending({ ok = true, sessionId = sessionId, expiresAt = outgoing.expiresAt })
    end
end)

RegisterNetEvent('nexus-phone:mapsLiveShareStarted', function(payload)
    if type(payload) ~= 'table' or not payload.sessionId then return end
    local sessionId = tostring(payload.sessionId)
    local initial = type(payload.initial) == 'table' and payload.initial or {}
    local item = {
        sessionId = sessionId,
        x = tonumber(initial.x) or tonumber(payload.x) or 0.0,
        y = tonumber(initial.y) or tonumber(payload.y) or 0.0,
        z = tonumber(initial.z) or tonumber(payload.z),
        heading = tonumber(initial.heading) or tonumber(payload.heading),
        label = payload.label,
        ownerNumber = payload.ownerNumber,
        ownerName = payload.ownerName,
        active = true,
        expiresAt = tonumber(payload.expiresAt),
        updatedAt = nowUnixMs(),
    }
    receivedLiveLocations[sessionId] = item
    sendLivePositionToNui(item)
end)

RegisterNetEvent('nexus-phone:mapsLivePosition', function(payload)
    if type(payload) ~= 'table' or not payload.sessionId then return end
    local sessionId = tostring(payload.sessionId)
    local existing = receivedLiveLocations[sessionId] or {}
    local item = {
        sessionId = sessionId,
        x = tonumber(payload.x) or tonumber(existing.x) or 0.0,
        y = tonumber(payload.y) or tonumber(existing.y) or 0.0,
        z = tonumber(payload.z) or tonumber(existing.z),
        heading = tonumber(payload.heading) or tonumber(existing.heading),
        label = payload.label or existing.label,
        ownerNumber = payload.ownerNumber or existing.ownerNumber,
        ownerName = payload.ownerName or existing.ownerName,
        active = payload.active ~= false,
        expiresAt = tonumber(payload.expiresAt) or tonumber(existing.expiresAt),
        updatedAt = tonumber(payload.updatedAt) or nowUnixMs(),
    }
    receivedLiveLocations[sessionId] = item
    sendLivePositionToNui(item)
end)

RegisterNetEvent('nexus-phone:mapsLiveShareEnded', function(payload)
    if type(payload) ~= 'table' or not payload.sessionId then return end
    local sessionId = tostring(payload.sessionId)
    local expiresAt = tonumber(payload.expiresAt) or nowUnixMs()

    if receivedLiveLocations[sessionId] then
        receivedLiveLocations[sessionId].active = false
        receivedLiveLocations[sessionId].expiresAt = expiresAt
    end
    if outgoingLiveShares[sessionId] then
        outgoingLiveShares[sessionId].active = false
        outgoingLiveShares[sessionId].expiresAt = expiresAt
    end

    sendLiveEndedToNui(sessionId, expiresAt)
end)

CreateThread(function()
    while true do
        local cfg = (Config and Config.Maps) or {}
        local live = liveConfig()
        local hasOutgoing = next(outgoingLiveShares) ~= nil
        local active = mapsTracking or lbCoordinateUpdates

        if (not active and not hasOutgoing) or cfg.Enabled == false then
            Wait(400)
        else
            local current = getCurrentMapPosition()
            if current.ok then
                if active then
                    local moved = true
                    if lastPosition then
                        local dx = current.x - lastPosition.x
                        local dy = current.y - lastPosition.y
                        moved = math.sqrt(dx * dx + dy * dy) >= (tonumber(cfg.MovementThreshold) or 0.05)
                    end

                    local headingChanged = lastHeading == nil
                    if lastHeading ~= nil then
                        local difference = math.abs((current.heading - lastHeading + 180.0) % 360.0 - 180.0)
                        headingChanged = difference >= (tonumber(cfg.HeadingThreshold) or 1.0)
                    end

                    if moved or headingChanged then
                        SendNUIMessage({ action = 'maps:updateCoords', payload = current })
                        SendNUIMessage({ action = 'maps:updatePosition', payload = current })
                        lastPosition = { x = current.x, y = current.y }
                        lastHeading = current.heading
                        debugLog(('position %.2f %.2f heading %.1f'):format(current.x, current.y, current.heading))
                    end
                end

                if hasOutgoing and nowMs() - lastLiveBroadcastAt >= math.max(500, tonumber(live.UpdateInterval) or 1000) then
                    lastLiveBroadcastAt = nowMs()
                    local now = nowUnixMs()
                    for sessionId, item in pairs(outgoingLiveShares) do
                        if item.active == false or (item.expiresAt and tonumber(item.expiresAt) <= now) then
                            item.active = false
                            item.expiresAt = tonumber(item.expiresAt) or now
                            TriggerServerEvent('nexus-phone:mapsStopLiveShare', sessionId)
                            sendLiveEndedToNui(sessionId, item.expiresAt)
                            outgoingLiveShares[sessionId] = nil
                        else
                            item.x = current.x
                            item.y = current.y
                            item.z = current.z
                            item.heading = current.heading
                            item.updatedAt = now
                            sendLivePositionToNui(item)
                            TriggerServerEvent('nexus-phone:mapsLivePosition', sessionId, {
                                x = current.x,
                                y = current.y,
                                z = current.z,
                                heading = current.heading,
                                updatedAt = now,
                            })
                        end
                    end
                end
            end

            local wait = active and math.max(50, tonumber(cfg.UpdateInterval) or 100) or math.max(250, tonumber(live.UpdateInterval) or 1000)
            Wait(wait)
        end
    end
end)

AddEventHandler('onResourceStop', function(resource)
    if resource ~= GetCurrentResourceName() then return end
    mapsTracking = false
    lbCoordinateUpdates = false
    outgoingLiveShares = {}
    receivedLiveLocations = {}
    pendingLiveStartCallbacks = {}
end)
