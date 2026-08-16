UploadProviders = UploadProviders or {}

local playerUploadCooldowns = {}

--- Upload provider lekérése
function GetUploadProvider(providerName)
    providerName = providerName or (Config.Upload and Config.Upload.Provider) or 'fivemanage'
    local provider = UploadProviders[providerName]
    if not provider then
        if Config.Debug then
            print(('^1[NEXUS PHONE] Upload provider "%s" not found! Falling back to fivemanage/local.^7'):format(tostring(providerName)))
        end
        provider = UploadProviders['fivemanage'] or UploadProviders['local']
    end
    return provider, providerName
end

--- Központi Presigned Upload kérés létrehozása a kiválasztott providerhez
--- @param src number A játékos source azonosítója
--- @param options table|nil { mediaType = 'image', mimeType = 'image/jpeg' }
--- @param cb function Callback ({ success, uploadUrl, fileUrl, fileId, provider, error })
function CreateUploadRequest(src, options, cb)
    options = options or {}
    local provider, providerName = GetUploadProvider(options.provider)

    if not provider then
        return cb({ success = false, error = 'provider_not_found' })
    end

    if provider.GetPresignedUrl then
        provider.GetPresignedUrl(options, function(res)
            if res and res.success then
                res.provider = res.provider or providerName
            end
            cb(res)
        end)
    else
        cb({ success = false, error = 'presigned_not_supported', provider = providerName })
    end
end

--- Központi médiafeltöltési függvény (Szerveroldali Base64 fallback)
--- @param params table { type: string, data: string, player: number, mimeType: string, size: number }
--- @param cb function Callback ({ success, url, id, provider, mimeType, size, error })
function UploadMedia(params, cb)
    if not params or type(params) ~= 'table' then
        return cb({ success = false, error = 'invalid_params' })
    end

    local src = params.player
    local mediaType = params.type or 'image'
    local mimeType = params.mimeType or 'image/jpeg'
    local size = tonumber(params.size) or 0

    -- 1. Játékos cooldown ellenőrzés (Rate-limiting)
    if src and src > 0 then
        local now = GetGameTimer()
        local cooldown = (Config.Security and Config.Security.PhotoCooldown) or 1500
        if playerUploadCooldowns[src] and (now - playerUploadCooldowns[src]) < cooldown then
            if Config.Debug then
                print(('^3[NEXUS PHONE] Rate limit: Player %d tried to upload too fast.^7'):format(src))
            end
            return cb({ success = false, error = 'photo_cooldown' })
        end
        playerUploadCooldowns[src] = now
    end

    -- 2. Mérettípus ellenőrzés
    if mediaType == 'image' then
        local maxImgSize = (Config.Upload and Config.Upload.MaxImageSize) or (10 * 1024 * 1024)
        if size > 0 and size > maxImgSize then
            return cb({ success = false, error = 'image_too_large' })
        end
        if Config.Upload and Config.Upload.AllowedImageTypes and not Config.Upload.AllowedImageTypes[mimeType] then
            return cb({ success = false, error = 'invalid_image_mime' })
        end
    elseif mediaType == 'video' then
        if not (Config.Upload and Config.Upload.Videos) then
            return cb({ success = false, error = 'video_upload_disabled' })
        end
        local maxVidSize = (Config.Upload and Config.Upload.MaxVideoSize) or (50 * 1024 * 1024)
        if size > 0 and size > maxVidSize then
            return cb({ success = false, error = 'video_too_large' })
        end
    end

    -- 3. Szolgáltató kiválasztása
    local provider, providerName = GetUploadProvider(params.provider)
    if not provider then
        return cb({ success = false, error = 'provider_not_available' })
    end

    -- 4. Feltöltés végrehajtása
    provider.Upload(params.data, mimeType, function(res)
        if res and res.success then
            if Config.Debug then
                print(('^2[NEXUS PHONE DEBUG] Media uploaded successfully via %s^7'):format(res.provider or providerName))
            end
        else
            if Config.Debug then
                print(('^1[NEXUS PHONE DEBUG] Upload failed: %s^7'):format(tostring(res and res.error)))
            end
        end
        cb(res)
    end)
end

--- Fájl törlése a tárhelyről
function DeleteMedia(fileId, providerName, cb)
    local provider = GetUploadProvider(providerName)
    if provider and provider.DeleteFile then
        provider.DeleteFile(fileId, cb)
    else
        if cb then cb(true) end
    end
end
