local ImgurProvider = {}

local IMGUR_API_URL = 'https://api.imgur.com/3/image'

local function getClientId()
    local cfg = Config.Upload and Config.Upload.Imgur
    local convarName = (cfg and cfg.ClientConvar) or 'NEXUS_IMGUR_CLIENT_ID'
    local convarVal = GetConvar(convarName, '')
    if convarVal ~= '' then return convarVal end
    return (cfg and cfg.ClientId) or ''
end

function ImgurProvider.IsConfigured()
    local id = getClientId()
    return id ~= nil and id ~= '' and id ~= 'YOUR_IMGUR_CLIENT_ID'
end

function ImgurProvider.Upload(imageBase64, mimeType, cb)
    local clientId = getClientId()
    if not ImgurProvider.IsConfigured() then
        if Config.Debug then
            print('^1[NEXUS PHONE ERROR] Imgur Client-ID is missing. Set NEXUS_IMGUR_CLIENT_ID in server.cfg.^7')
        end
        return cb({ success = false, error = 'missing_imgur_client_id' })
    end

    -- Tisztítás: ha data:image/jpeg;base64,... formátumú
    local cleanBase64 = imageBase64
    if string.find(cleanBase64, ',') then
        cleanBase64 = string.sub(cleanBase64, string.find(cleanBase64, ',') + 1)
    end

    local payload = json.encode({
        image = cleanBase64,
        type = 'base64'
    })

    PerformHttpRequest(IMGUR_API_URL, function(statusCode, responseText)
        if statusCode == 200 then
            local ok, data = pcall(json.decode, responseText)
            if ok and data and data.data and data.data.link then
                cb({
                    success = true,
                    url = data.data.link,
                    id = data.data.id or data.data.deletehash,
                    provider = 'imgur',
                    mimeType = mimeType or 'image/jpeg'
                })
            else
                cb({ success = false, error = 'invalid_imgur_json' })
            end
        else
            if Config.Debug then
                print(('^1[NEXUS PHONE] Imgur Upload failed status %s: %s^7'):format(tostring(statusCode), tostring(responseText)))
            end
            cb({ success = false, error = 'imgur_upload_failed', statusCode = statusCode })
        end
    end, 'POST', payload, {
        ['Authorization'] = 'Client-ID ' .. clientId,
        ['Content-Type'] = 'application/json'
    })
end

function ImgurProvider.DeleteFile(deleteHash, cb)
    local clientId = getClientId()
    if not ImgurProvider.IsConfigured() or not deleteHash then
        if cb then cb(false) end
        return
    end

    PerformHttpRequest(IMGUR_API_URL .. '/' .. deleteHash, function(statusCode)
        if cb then cb(statusCode == 200 or statusCode == 204) end
    end, 'DELETE', '', {
        ['Authorization'] = 'Client-ID ' .. clientId
    })
end

UploadProviders = UploadProviders or {}
UploadProviders['imgur'] = ImgurProvider
