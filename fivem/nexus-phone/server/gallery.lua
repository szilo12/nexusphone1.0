local function getMySQL()
    return exports.oxmysql
end

--- Fotók lekérdezése lapozással
--- @param phoneId string A telefon egyedi azonosítója
--- @param page number Oldalszám (1-től indul)
--- @param pageSize number Oldalankénti fotók száma
--- @param filterFavourites boolean Csak a kedvencek lekérése
function GetPhonePhotos(phoneId, page, pageSize, filterFavourites, cb)
    page = math.max(1, tonumber(page) or 1)
    pageSize = math.min(100, math.max(5, tonumber(pageSize) or ((Config.Media and Config.Media.GalleryPageSize) or 30)))
    local offset = (page - 1) * pageSize

    local query = 'SELECT `id`, `phone_id` AS `phoneId`, `owner_identifier` AS `ownerIdentifier`, `url`, `provider_file_id` AS `providerFileId`, `provider`, `media_type` AS `mediaType`, `mime_type` AS `mimeType`, `size`, `width`, `height`, `is_favourite` AS `isFavourite`, `metadata`, UNIX_TIMESTAMP(`created_at`)*1000 AS `createdAt` FROM `nexus_phone_photos` WHERE `phone_id` = ?'
    local params = { phoneId }

    if filterFavourites then
        query = query .. ' AND `is_favourite` = 1'
    end

    query = query .. ' ORDER BY `created_at` DESC LIMIT ? OFFSET ?'
    table.insert(params, pageSize + 1)
    table.insert(params, offset)

    getMySQL():execute(query, params, function(rows)
        local photos = rows or {}
        local hasMore = false

        if #photos > pageSize then
            hasMore = true
            table.remove(photos, #photos)
        end

        -- Boolean és JSON konvertálás
        for _, photo in ipairs(photos) do
            photo.isFavourite = (photo.isFavourite == 1 or photo.isFavourite == true)
            if photo.metadata and type(photo.metadata) == 'string' then
                local ok, meta = pcall(json.decode, photo.metadata)
                photo.metadata = ok and meta or {}
            end
        end

        if cb then
            cb({
                photos = photos,
                phoneId = phoneId,
                page = page,
                hasMore = hasMore
            })
        end
    end)
end

--- Új fotó mentése az adatbázisba
--- @param data table { phoneId, ownerIdentifier, url, providerFileId, provider, mediaType, mimeType, size, width, height, isFavourite, metadata }
function SavePhoneMedia(data, cb)
    if not data or not data.phoneId or not data.url then
        if cb then cb({ success = false, error = 'missing_data' }) end
        return
    end

    local query = [[
        INSERT INTO `nexus_phone_photos` 
        (`phone_id`, `owner_identifier`, `url`, `provider_file_id`, `provider`, `media_type`, `mime_type`, `size`, `width`, `height`, `is_favourite`, `metadata`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ]]

    local metadataStr = nil
    if data.metadata then
        if type(data.metadata) == 'table' then
            metadataStr = json.encode(data.metadata)
        else
            metadataStr = tostring(data.metadata)
        end
    end

    local params = {
        data.phoneId,
        data.ownerIdentifier or 'unknown',
        data.url,
        data.providerFileId or nil,
        data.provider or (Config.Upload and Config.Upload.Provider) or 'fivemanage',
        data.mediaType or 'image',
        data.mimeType or 'image/jpeg',
        tonumber(data.size) or nil,
        tonumber(data.width) or nil,
        tonumber(data.height) or nil,
        data.isFavourite and 1 or 0,
        metadataStr
    }

    getMySQL():insert(query, params, function(insertId)
        if insertId and insertId > 0 then
            local newPhoto = {
                id = insertId,
                phoneId = data.phoneId,
                ownerIdentifier = data.ownerIdentifier,
                url = data.url,
                providerFileId = data.providerFileId,
                provider = data.provider,
                mediaType = data.mediaType or 'image',
                mimeType = data.mimeType or 'image/jpeg',
                size = data.size,
                width = data.width,
                height = data.height,
                isFavourite = data.isFavourite == true,
                metadata = data.metadata,
                createdAt = os.time() * 1000
            }
            if cb then cb({ success = true, photo = newPhoto }) end
        else
            if cb then cb({ success = false, error = 'insert_failed' }) end
        end
    end)
end

--- Fotó törlése jogosultság ellenőrzéssel
function DeletePhonePhoto(photoId, phoneId, ownerIdentifier, cb)
    -- Jogosultsagot kizarolag az aktualis telefonprofil phone_id-ja ad.
    -- Az owner_identifier audit adat; kulon fizikai telefon eladasa/atadasa utan
    -- a korabbi tulajdonos nem torolheti tavolrol a keszuleken maradt kepeket.
    local selectQuery = 'SELECT `id`, `provider_file_id`, `provider` FROM `nexus_phone_photos` WHERE `id` = ? AND `phone_id` = ?'
    
    getMySQL():execute(selectQuery, { photoId, phoneId }, function(rows)
        if not rows or #rows == 0 then
            if cb then cb({ success = false, error = 'photo_not_found_or_unauthorized' }) end
            return
        end

        local photo = rows[1]
        local deleteQuery = 'DELETE FROM `nexus_phone_photos` WHERE `id` = ?'
        getMySQL():execute(deleteQuery, { photoId }, function(affected)
            if affected and affected > 0 then
                -- Opcionális távoli törlés
                if photo.provider_file_id then
                    DeleteMedia(photo.provider_file_id, photo.provider)
                end
                if cb then cb({ success = true }) end
            else
                if cb then cb({ success = false, error = 'delete_failed' }) end
            end
        end)
    end)
end

--- Fotó kedvencnek jelölése / visszavonása
function TogglePhonePhotoFavourite(photoId, phoneId, cb)
    local query = 'UPDATE `nexus_phone_photos` SET `is_favourite` = IF(`is_favourite` = 1, 0, 1) WHERE `id` = ? AND `phone_id` = ?'
    getMySQL():execute(query, { photoId, phoneId }, function(affected)
        if affected and affected > 0 then
            getMySQL():scalar('SELECT `is_favourite` FROM `nexus_phone_photos` WHERE `id` = ?', { photoId }, function(isFav)
                if cb then cb({ success = true, isFavourite = (isFav == 1) }) end
            end)
        else
            if cb then cb({ success = false, error = 'not_found' }) end
        end
    end)
end

--- Net Event Handlers a NUI-hoz
RegisterNetEvent('nexus-phone:gallery:getPhotos', function(page, pageSize, filterFavourites)
    local src = source
    local phoneId = GetActivePhoneId(src)
    if not phoneId then return end

    GetPhonePhotos(phoneId, page, pageSize, filterFavourites, function(result)
        TriggerClientEvent('nexus-phone:gallery:photosResult', src, result)
    end)
end)

RegisterNetEvent('nexus-phone:gallery:deletePhoto', function(photoId)
    local src = source
    local phoneId = GetActivePhoneId(src)
    local identifier = Bridge.GetIdentifier(src)
    if not phoneId then return end

    DeletePhonePhoto(photoId, phoneId, identifier, function(res)
        TriggerClientEvent('nexus-phone:gallery:deleteResult', src, { photoId = photoId, success = res.success })
    end)
end)

RegisterNetEvent('nexus-phone:gallery:toggleFavourite', function(photoId)
    local src = source
    local phoneId = GetActivePhoneId(src)
    if not phoneId then return end

    TogglePhonePhotoFavourite(photoId, phoneId, function(res)
        TriggerClientEvent('nexus-phone:gallery:favouriteResult', src, { photoId = photoId, success = res.success, isFavourite = res.isFavourite })
    end)
end)

-- Publikus exportok
exports('GetPhonePhotos', GetPhonePhotos)
exports('SavePhoneMedia', SavePhoneMedia)
exports('DeletePhonePhoto', DeletePhonePhoto)
exports('TogglePhonePhotoFavourite', TogglePhonePhotoFavourite)
