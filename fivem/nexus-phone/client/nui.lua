--[[
    Nexus Phone - NUI Callback Regisztráció
    Tiszta, következetes elnevezésű NUI callbackek
]]

-- 1. Kamera NUI Callbackek
RegisterNUICallback('camera:open', function(data, cb)
    local mode = data and data.mode or 'rear'
    local success = OpenPhoneCamera(mode)
    cb({ ok = success ~= false, mode = mode })
end)

RegisterNUICallback('camera:close', function(_, cb)
    CleanupCamera('nui_close')
    cb({ ok = true })
end)

RegisterNUICallback('camera:switch', function(data, cb)
    SwitchCameraMode(data and data.mode)
    cb({ ok = true })
end)

RegisterNUICallback('camera:zoom', function(data, cb)
    local delta = tonumber(data and data.delta) or 0
    ZoomPhoneCamera(delta)
    cb({ ok = true })
end)

RegisterNUICallback('camera:setZoom', function(data, cb)
    local fov = tonumber(data and (data.fov or data.zoomFov))
    if fov then
        ZoomPhoneCamera(fov)
    else
        local delta = tonumber(data and data.delta) or 0
        ZoomPhoneCamera(delta)
    end
    cb({ ok = true })
end)

RegisterNUICallback('camera:rotate', function(data, cb)
    local x = tonumber(data and data.x) or 0
    local y = tonumber(data and data.y) or 0
    RotatePhoneCamera(x, y)
    cb({ ok = true })
end)

RegisterNUICallback('camera:setOrientation', function(data, cb)
    SetPhoneCameraOrientation(data and data.orientation or 'portrait')
    cb({ success = true })
end)

RegisterNUICallback('camera:beginFreeLook', function(_, cb)
    BeginPhoneCameraFreeLook()
    cb({ success = true })
end)

RegisterNUICallback('camera:takePhoto', function(data, cb)
    TakePhonePhoto(function(res)
        cb(res or { success = false })
    end)
end)

RegisterNUICallback('camera:confirmCanvasUpload', function(data, cb)
    local requestId = data and data.requestId
    local url = data and data.url

    if not requestId or not url then
        cb({ ok = false, error = 'invalid_params' })
        return
    end

    local ped = PlayerPedId()
    local location = nil
    if ped and ped ~= 0 and DoesEntityExist(ped) then
        local coords = GetEntityCoords(ped)
        local streetHash, crossingHash = GetStreetNameAtCoord(coords.x, coords.y, coords.z)
        local street = streetHash and streetHash ~= 0 and GetStreetNameFromHashKey(streetHash) or nil
        local crossing = crossingHash and crossingHash ~= 0 and GetStreetNameFromHashKey(crossingHash) or nil
        local zoneCode = GetNameOfZone(coords.x, coords.y, coords.z)
        local zone = zoneCode and zoneCode ~= '' and GetLabelText(zoneCode) or nil
        if zone == 'NULL' then zone = zoneCode end
        location = {
            x = coords.x + 0.0,
            y = coords.y + 0.0,
            z = coords.z + 0.0,
            street = street,
            crossing = crossing,
            zone = zone,
        }
    end

    local editor = type(data.editor) == 'table' and {
        preset = tostring(data.editor.preset or 'original'):sub(1, 24),
        exposure = tonumber(data.editor.exposure) or 0,
        contrast = tonumber(data.editor.contrast) or 0,
        saturation = tonumber(data.editor.saturation) or 0,
        warmth = tonumber(data.editor.warmth) or 0,
        fade = tonumber(data.editor.fade) or 0,
        vignette = tonumber(data.editor.vignette) or 0,
        rotation = tonumber(data.editor.rotation) or 0,
        mirror = data.editor.mirror == true,
    } or nil

    TriggerServerEvent('nexus-phone:camera:confirmUpload', requestId, {
        url = url,
        fileId = data.fileId,
        mimeType = data.mimeType or 'image/jpeg',
        size = tonumber(data.size),
        width = tonumber(data.width),
        height = tonumber(data.height),
        orientation = data.orientation,
        mode = CameraState and CameraState.mode or 'rear',
        fov = CameraState and CameraState.currentFov or nil,
        location = location,
        editor = editor,
    })

    cb({ ok = true })
end)

RegisterNUICallback('camera:canvasUploadFailed', function(data, cb)
    local requestId = data and data.requestId
    local errorCode = data and data.error or 'upload_failed'

    if requestId then
        TriggerServerEvent('nexus-phone:camera:cancelUpload', requestId, errorCode)
    else
        SendNUIMessage({ action = 'camera:captureFinished' })
        SendNUIMessage({
            action = 'camera:photoSaved',
            payload = { success = false, error = errorCode }
        })
    end

    cb({ ok = true })
end)

-- 2. Galéria NUI Callbackek
RegisterNUICallback('gallery:get', function(data, cb)
    local page = tonumber(data and data.page) or 1
    local pageSize = tonumber(data and data.pageSize) or 30
    local filterFavourites = data and data.favourites == true
    TriggerServerEvent('nexus-phone:gallery:getPhotos', page, pageSize, filterFavourites)
    cb({ ok = true })
end)

RegisterNUICallback('gallery:delete', function(data, cb)
    local photoId = data and (data.photoId or data.id)
    if photoId then
        TriggerServerEvent('nexus-phone:gallery:deletePhoto', photoId)
    end
    cb({ ok = true })
end)

RegisterNUICallback('gallery:favourite', function(data, cb)
    local photoId = data and (data.photoId or data.id)
    if photoId then
        TriggerServerEvent('nexus-phone:gallery:toggleFavourite', photoId)
    end
    cb({ ok = true })
end)

-- Visszafelé kompatibilitás régebbi callback nevekkel
RegisterNUICallback('takePhoto', function(_, cb)
    TakePhonePhoto(function(res)
        cb(res or { success = false })
    end)
end)
RegisterNUICallback('deletePhoto', function(data, cb)
    local photoId = data and (data.photoId or data.id)
    if photoId then
        TriggerServerEvent('nexus-phone:gallery:deletePhoto', photoId)
    end
    cb({ ok = true })
end)


-- 3. Értesítések perzisztens kezelése
RegisterNUICallback('notifications:dismiss', function(data, cb)
    if data and data.id then
        TriggerServerEvent('nexus-phone:notifications:dismiss', data.id)
    end
    cb({ ok = true })
end)

RegisterNUICallback('notifications:clear', function(_, cb)
    TriggerServerEvent('nexus-phone:notifications:clear')
    cb({ ok = true })
end)
