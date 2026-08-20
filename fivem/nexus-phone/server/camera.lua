local PendingUploads = {}
local lastPlayerPhotoTime = {}
local lastPlayerPhotoRequestTime = {}

local function getActiveDevice(src)
    return activeDevices and activeDevices[src]
end

function GetActivePhoneId(src)
    local dev = getActiveDevice(src)
    return dev and (dev.phoneId or dev.deviceId) or nil
end

--- Biztonságos, nehezen kitalálható requestId generátor
local function generateRequestId()
    local charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    local randomPart = ''
    for _ = 1, 24 do
        local r = math.random(1, #charset)
        randomPart = randomPart .. charset:sub(r, r)
    end
    return ('req_%d_%04d_%s'):format(os.time(), math.random(1000, 9999), randomPart)
end

--- URL biztonsági validáció
local function clampNumber(value, minValue, maxValue, fallback)
    value = tonumber(value)
    if not value then return fallback end
    if value < minValue then return minValue end
    if value > maxValue then return maxValue end
    return value
end

local function sanitizePhotoLocation(value)
    if type(value) ~= 'table' then return nil end
    local x, y, z = tonumber(value.x), tonumber(value.y), tonumber(value.z)
    if not x or not y then return nil end
    local function shortString(input, maxLen)
        input = type(input) == 'string' and input or nil
        if not input or input == '' then return nil end
        return input:sub(1, maxLen)
    end
    return {
        x = x,
        y = y,
        z = z,
        street = shortString(value.street, 96),
        crossing = shortString(value.crossing, 96),
        zone = shortString(value.zone, 64),
    }
end

local function sanitizePhotoEditor(value)
    if type(value) ~= 'table' then return nil end
    local allowedPresets = {
        original = true, vivid = true, warm = true, cool = true,
        mono = true, noir = true, vintage = true, cinema = true,
    }
    local preset = tostring(value.preset or 'original'):lower()
    if not allowedPresets[preset] then preset = 'original' end
    local rotation = tonumber(value.rotation) or 0
    if rotation ~= 90 and rotation ~= 180 and rotation ~= 270 then rotation = 0 end
    return {
        preset = preset,
        exposure = clampNumber(value.exposure, -55, 55, 0),
        contrast = clampNumber(value.contrast, -55, 70, 0),
        saturation = clampNumber(value.saturation, -100, 100, 0),
        warmth = clampNumber(value.warmth, -70, 70, 0),
        fade = clampNumber(value.fade, 0, 60, 0),
        vignette = clampNumber(value.vignette, 0, 75, 0),
        rotation = rotation,
        mirror = value.mirror == true,
    }
end

local function isValidMediaUrl(url)
    if type(url) ~= 'string' or #url < 10 or #url > 2048 then
        return false
    end

    local lower = url:lower()

    -- Tiltott sémák azonnali elutasítása
    if lower:find('javascript:') or lower:find('data:') or lower:find('file:') or lower:find('ftp:') or lower:find('vbscript:') then
        return false
    end

    -- Csak engedélyezett protokollok
    local allowedProtocols = (Config.Security and Config.Security.AllowedUrlProtocols) or { 'https://' }
    local hasValidProtocol = false
    for _, proto in ipairs(allowedProtocols) do
        if lower:sub(1, #proto) == proto then
            hasValidProtocol = true
            break
        end
    end

    return hasValidProtocol
end

--- 1. Új Presigned Upload kérés kezdeményezése a klienstől
RegisterNetEvent('nexus-phone:camera:requestUpload', function(payload)
    local src = source
    local now = GetGameTimer()
    local cooldown = (Config.Security and Config.Security.PhotoCooldown) or 1500

    -- A) Szerveroldali Cooldown / Rate Limit ellenőrzés
    if lastPlayerPhotoRequestTime[src] and (now - lastPlayerPhotoRequestTime[src]) < cooldown then
        if Config.Debug then
            print(('^3[NEXUS PHONE] Rate limit: Player %d photo requested too fast.^7'):format(src))
        end
        return TriggerClientEvent('nexus-phone:camera:uploadRequestResult', src, {
            success = false,
            error = 'photo_cooldown'
        })
    end

    -- B) Készülék és tulajdonos ellenőrzése
    local phoneId = GetActivePhoneId(src)
    local ownerIdentifier = Bridge and Bridge.GetIdentifier and Bridge.GetIdentifier(src)

    if not phoneId or not ownerIdentifier then
        return TriggerClientEvent('nexus-phone:camera:uploadRequestResult', src, {
            success = false,
            error = 'no_active_phone'
        })
    end

    -- Már a request elfogadásakor zároljuk a cooldownot, így párhuzamos
    -- presigned kérésekkel sem kerülhető meg a szerveroldali rate limit.
    lastPlayerPhotoRequestTime[src] = now

    -- C) Galéria limit ellenőrzése (MaxPhotosPerPhone)
    local maxPhotos = (Config.Security and Config.Security.MaxPhotosPerPhone) or 500
    local providerName = (Config.Upload and Config.Upload.Provider) or 'fivemanage'

    local function proceedWithUploadRequest()
        -- D) Egyedi, nehezen kitalálható requestId létrehozása
        local requestId = generateRequestId()
        local timeoutSec = (Config.Upload and Config.Upload.RequestTimeout) or 60
        local expiresAt = os.time() + timeoutSec

        -- E) PendingUpload rekord rögzítése a szerver memóriában
        PendingUploads[src] = PendingUploads[src] or {}
        PendingUploads[src][requestId] = {
            requestId = requestId,
            phoneId = phoneId,
            ownerIdentifier = ownerIdentifier,
            provider = providerName,
            mediaType = 'image',
            createdAt = os.time(),
            expiresAt = expiresAt,
            used = false
        }

        if Config.Debug then
            print(('^2[NEXUS PHONE DEBUG] Upload request created: %s (Player: %d, Phone: %s)^7'):format(requestId, src, tostring(phoneId)))
        end

        -- F) Presigned URL kérése a kiválasztott providertől (pl. Fivemanage V3 API)
        CreateUploadRequest(src, { provider = providerName, mediaType = 'image', mimeType = 'image/jpeg' }, function(res)
            if res and res.success and res.uploadUrl then
                TriggerClientEvent('nexus-phone:camera:uploadRequestResult', src, {
                    success = true,
                    requestId = requestId,
                    uploadUrl = res.uploadUrl,
                    provider = res.provider or providerName
                })
            else
                -- Sikertelen presigned URL esetén töröljük a pending kérést
                if PendingUploads[src] then
                    PendingUploads[src][requestId] = nil
                end
                TriggerClientEvent('nexus-phone:camera:uploadRequestResult', src, {
                    success = false,
                    error = res and res.error or 'presigned_failed'
                })
            end
        end)
    end

    if maxPhotos and maxPhotos > 0 then
        exports.oxmysql:scalar('SELECT COUNT(*) FROM `nexus_phone_photos` WHERE `phone_id` = ?', { phoneId }, function(count)
            local currentCount = tonumber(count) or 0
            if currentCount >= maxPhotos then
                if Config.Debug then
                    print(('^3[NEXUS PHONE] Gallery limit reached for phone %s (%d/%d photos)^7'):format(tostring(phoneId), currentCount, maxPhotos))
                end
                return TriggerClientEvent('nexus-phone:camera:uploadRequestResult', src, {
                    success = false,
                    error = 'gallery_limit_reached'
                })
            end
            proceedWithUploadRequest()
        end)
    else
        proceedWithUploadRequest()
    end
end)

--- 2. Kliens által végrehajtott feltöltés validálása és mentése
RegisterNetEvent('nexus-phone:camera:confirmUpload', function(requestId, uploadResult)
    local src = source

    if not requestId or type(requestId) ~= 'string' then
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'invalid_upload_request'
        })
    end

    local playerPending = PendingUploads[src]
    local pending = playerPending and playerPending[requestId]

    -- A) Validáció: létezik-e a requestId ehhez a játékoshoz
    if not pending then
        if Config.Debug then
            print(('^1[NEXUS PHONE] Rejected confirmUpload from player %d: Request ID not found or already used: %s^7'):format(src, tostring(requestId)))
        end
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'invalid_upload_request'
        })
    end

    -- B) Validáció: csak egyszer használható
    if pending.used then
        PendingUploads[src][requestId] = nil
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'request_already_used'
        })
    end

    -- C) Validáció: lejárati idő ellenőrzése
    if os.time() > pending.expiresAt then
        PendingUploads[src][requestId] = nil
        if Config.Debug then
            print(('^1[NEXUS PHONE] Upload request expired for player %d (Request: %s)^7'):format(src, tostring(requestId)))
        end
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'upload_request_expired'
        })
    end

    -- D) Validáció: a játékosnak még mindig ugyanaz a telefonja és azonosítója
    local currentPhoneId = GetActivePhoneId(src)
    local currentOwner = Bridge and Bridge.GetIdentifier and Bridge.GetIdentifier(src)

    if currentPhoneId ~= pending.phoneId or currentOwner ~= pending.ownerIdentifier then
        PendingUploads[src][requestId] = nil
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'device_mismatch'
        })
    end

    -- E) Feltöltési válasz feldolgozása és URL ellenőrzése
    if not uploadResult or type(uploadResult) ~= 'table' then
        PendingUploads[src][requestId] = nil
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'invalid_upload_result'
        })
    end

    local finalUrl = uploadResult.url or uploadResult.fileUrl
    local finalFileId = uploadResult.fileId or uploadResult.id or uploadResult.providerFileId

    if not isValidMediaUrl(finalUrl) then
        PendingUploads[src][requestId] = nil
        if Config.Debug then
            print(('^1[NEXUS PHONE] Blocked unsafe or invalid media URL from player %d: %s^7'):format(src, tostring(finalUrl)))
        end
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
            success = false,
            error = 'invalid_url'
        })
    end

    -- Azonnal zároljuk a requestet az esetleges versenyhelyzetek (race condition) megelőzésére
    pending.used = true

    if Config.Debug then
        print('^2[NEXUS PHONE DEBUG] Upload completed^7')
        print('^2[NEXUS PHONE DEBUG] Saving media to database^7')
    end

    local mediaRecord = {
        phoneId = pending.phoneId,
        ownerIdentifier = pending.ownerIdentifier,
        url = finalUrl,
        providerFileId = finalFileId,
        provider = pending.provider or 'fivemanage',
        mediaType = 'image',
        mimeType = uploadResult.mimeType or 'image/jpeg',
        size = tonumber(uploadResult.size) or nil,
        width = tonumber(uploadResult.width) or nil,
        height = tonumber(uploadResult.height) or nil,
        isFavourite = false,
        metadata = {
            cameraMode = uploadResult.mode == 'selfie' and 'selfie' or 'rear',
            fov = clampNumber(uploadResult.fov, 10, 120, nil),
            orientation = uploadResult.orientation == 'landscape' and 'landscape' or 'portrait',
            location = sanitizePhotoLocation(uploadResult.location),
            editor = sanitizePhotoEditor(uploadResult.editor),
        }
    }

    -- F) MySQL mentés végrehajtása
    SavePhoneMedia(mediaRecord, function(dbRes)
        -- Sikeres vagy sikertelen mentés után is takarítjuk a pending rekordot
        if PendingUploads[src] then
            PendingUploads[src][requestId] = nil
        end

        if dbRes and dbRes.success and dbRes.photo then
            lastPlayerPhotoTime[src] = GetGameTimer()

            if Config.Debug then
                print(('^2[NEXUS PHONE DEBUG] Photo saved: %s^7'):format(tostring(dbRes.photo.id)))
            end

            -- Csak a sikeres adatbázis INSERT után küldünk siker eventet
            TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
                success = true,
                photo = dbRes.photo
            })

            -- Azonnali Galéria szinkronizáció
            TriggerClientEvent('nexus-phone:gallery:addPhoto', src, dbRes.photo)
        else
            if Config.Debug then
                print(('^1[NEXUS PHONE] Database save failed for photo (Player: %d)^7'):format(src))
            end
            TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
                success = false,
                error = 'database_error'
            })
        end
    end)
end)

--- Sikertelen NUI/canvas feltöltés azonnali megszakítása és pending cleanup
RegisterNetEvent('nexus-phone:camera:cancelUpload', function(requestId, errorCode)
    local src = source
    local playerPending = PendingUploads[src]
    local pending = playerPending and playerPending[requestId]

    if pending then
        playerPending[requestId] = nil
        if next(playerPending) == nil then
            PendingUploads[src] = nil
        end
    end

    local allowedErrors = {
        upload_failed = true,
        camera_frame_unavailable = true,
        canvas_to_blob_failed = true,
        canvas_upload_failed = true
    }
    local safeError = allowedErrors[errorCode] and errorCode or 'upload_failed'

    TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
        success = false,
        error = safeError
    })
end)

--- 3. Visszafelé kompatibilitás: Közvetlen Base64 feltöltési esemény (Fallback)
RegisterNetEvent('nexus-phone:camera:uploadPhoto', function(payload)
    local src = source
    local now = GetGameTimer()
    local cooldown = (Config.Security and Config.Security.PhotoCooldown) or 1500

    if lastPlayerPhotoTime[src] and (now - lastPlayerPhotoTime[src]) < cooldown then
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, { success = false, error = 'photo_cooldown' })
    end

    local phoneId = GetActivePhoneId(src)
    local ownerIdentifier = Bridge and Bridge.GetIdentifier and Bridge.GetIdentifier(src)

    if not phoneId or not ownerIdentifier or not payload or not payload.data then
        return TriggerClientEvent('nexus-phone:camera:photoSaved', src, { success = false, error = 'invalid_params' })
    end

    local mediaParams = {
        type = 'image',
        data = payload.data,
        player = src,
        mimeType = payload.mimeType or 'image/jpeg',
        size = payload.size or 0
    }

    UploadMedia(mediaParams, function(uploadRes)
        if not uploadRes or not uploadRes.success or not isValidMediaUrl(uploadRes.url) then
            return TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
                success = false,
                error = uploadRes and uploadRes.error or 'upload_failed'
            })
        end

        local mediaRecord = {
            phoneId = phoneId,
            ownerIdentifier = ownerIdentifier,
            url = uploadRes.url,
            providerFileId = uploadRes.id,
            provider = uploadRes.provider or (Config.Upload and Config.Upload.Provider) or 'fivemanage',
            mediaType = 'image',
            mimeType = uploadRes.mimeType or 'image/jpeg',
            size = uploadRes.size or payload.size,
            width = payload.width,
            height = payload.height,
            isFavourite = false,
            metadata = {
                location = payload.location or nil,
                cameraMode = payload.mode or 'rear'
            }
        }

        SavePhoneMedia(mediaRecord, function(dbRes)
            if dbRes and dbRes.success and dbRes.photo then
                lastPlayerPhotoTime[src] = GetGameTimer()
                TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
                    success = true,
                    photo = dbRes.photo
                })
                TriggerClientEvent('nexus-phone:gallery:addPhoto', src, dbRes.photo)
            else
                TriggerClientEvent('nexus-phone:camera:photoSaved', src, {
                    success = false,
                    error = 'database_error'
                })
            end
        end)
    end)
end)

--- 4. Visszafelé kompatibilitás régebbi presigned event nevekkel
RegisterNetEvent('nexus-phone:camera:getPresignedUrl', function(clientReqId)
    local src = source
    TriggerEvent('nexus-phone:camera:requestUpload')
end)

--- 5. Játékos lecsatlakozás (Disconnect) takarítás
AddEventHandler('playerDropped', function()
    local src = source
    PendingUploads[src] = nil
    lastPlayerPhotoTime[src] = nil
    lastPlayerPhotoRequestTime[src] = nil
end)

--- 6. Resource leállás (Stop) takarítás
AddEventHandler('onResourceStop', function(resourceName)
    if resourceName == GetCurrentResourceName() then
        PendingUploads = {}
        lastPlayerPhotoTime = {}
        lastPlayerPhotoRequestTime = {}
    end
end)

--- 7. Időzített memóriatisztítás: Lejárt pending kérések automatikus törlése (minden 60 mp-ben)
CreateThread(function()
    while true do
        Wait(60000)
        local now = os.time()
        for src, requests in pairs(PendingUploads) do
            for reqId, item in pairs(requests) do
                if item.expiresAt and now > item.expiresAt then
                    requests[reqId] = nil
                end
            end
            if next(requests) == nil then
                PendingUploads[src] = nil
            end
        end
    end
end)
