local Fivemanage = {}

local FIVEMANAGE_API_V3_URL = 'https://api.fivemanage.com/api/v3/file'
local FIVEMANAGE_API_V3_PRESIGNED = 'https://api.fivemanage.com/api/v3/file/presigned-url'
local FIVEMANAGE_LEGACY_API_URL = 'https://api.fivemanage.com/api/image'
local FIVEMANAGE_LEGACY_PRESIGNED = 'https://api.fivemanage.com/api/image/presigned'

local function getApiKey()
    local key = GetConvar('FIVEMANAGE_MEDIA_API_KEY', '')
    if not key or key == '' or key == 'YOUR_MEDIA_API_KEY' then
        key = GetConvar('NEXUS_FIVEMANAGE_API_KEY', '')
    end
    if (not key or key == '' or key == 'YOUR_MEDIA_API_KEY') and Config.Upload and Config.Upload.Fivemanage and Config.Upload.Fivemanage.ApiKey then
        key = Config.Upload.Fivemanage.ApiKey
    end
    return key
end

--- Fivemanage API kulcs létezésének ellenőrzése
function Fivemanage.IsConfigured()
    local key = getApiKey()
    return key ~= nil and key ~= '' and key ~= 'YOUR_MEDIA_API_KEY'
end

--- API kulcs hiányakor figyelmeztetés kiírása
function Fivemanage.PrintMissingKeyWarning()
    print('^1[NEXUS PHONE] ERROR: Fivemanage Media API key is missing.^7')
    print('^3Add this to server.cfg:^7')
    print('^3set FIVEMANAGE_MEDIA_API_KEY "YOUR_MEDIA_API_KEY"^7')
end

--- Közvetlen képfeltöltés Fivemanage API-ra szerveroldalról (Base64 fallback)
--- @param imageBase64 string A kép Base64 tartalma vagy form-data payload
--- @param mimeType string Pl. 'image/jpeg' vagy 'image/png'
--- @param cb function Callback függvény ({ success, url, id, error })
function Fivemanage.Upload(imageBase64, mimeType, cb)
    local apiKey = getApiKey()
    if not Fivemanage.IsConfigured() then
        Fivemanage.PrintMissingKeyWarning()
        return cb({ success = false, error = 'missing_api_key' })
    end

    local endpoint = (Config.Upload and Config.Upload.Fivemanage and Config.Upload.Fivemanage.Endpoint) or FIVEMANAGE_API_V3_URL

    PerformHttpRequest(endpoint, function(statusCode, responseText, headers)
        if statusCode == 200 or statusCode == 201 then
            local ok, data = pcall(json.decode, responseText)
            local url = ok and data and (data.url or data.fileUrl or (data.data and data.data.url))
            local fileId = ok and data and (data.id or data.fileId or (data.data and data.data.id))
            if ok and url then
                cb({
                    success = true,
                    url = url,
                    id = fileId,
                    provider = 'fivemanage',
                    mimeType = mimeType or 'image/jpeg'
                })
            else
                cb({ success = false, error = 'invalid_response_json' })
            end
        else
            if Config.Debug then
                print(('^1[NEXUS PHONE] Fivemanage Upload failed with status code %s^7'):format(tostring(statusCode)))
            end
            cb({ success = false, error = 'upload_failed', statusCode = statusCode })
        end
    end, 'POST', imageBase64, {
        ['Authorization'] = apiKey,
        ['Content-Type'] = mimeType or 'image/jpeg'
    })
end

--- Ideiglenes presigned upload URL kérése a kliens számára (a valódi API kulcs elrejtésével)
--- @param options table|nil { mimeType = 'image/jpeg' }
--- @param cb function Callback ({ success, uploadUrl, fileUrl, fileId, provider, error })
function Fivemanage.GetPresignedUrl(options, cb)
    if type(options) == 'function' and cb == nil then
        cb = options
        options = {}
    end
    options = options or {}

    local apiKey = getApiKey()
    if not Fivemanage.IsConfigured() then
        Fivemanage.PrintMissingKeyWarning()
        return cb({ success = false, error = 'missing_api_key' })
    end

    if Config.Debug then
        print('^2[NEXUS PHONE DEBUG] Creating Fivemanage upload request^7')
    end

    local completed = false

    local function finish(result)
        if completed then return end
        completed = true
        cb(result)
    end

    local function parsePresignedResponse(responseText)
        local ok, data = pcall(json.decode, responseText or '')
        if not ok or type(data) ~= 'table' then
            return nil
        end

        -- Fivemanage V3 dokumentált válasz:
        -- { status = "ok", data = { presignedUrl = "..." } }
        local payload = type(data.data) == 'table' and data.data or data
        local uploadUrl = payload.presignedUrl or payload.uploadUrl

        if type(uploadUrl) ~= 'string' or uploadUrl == '' then
            return nil
        end

        return {
            success = true,
            uploadUrl = uploadUrl,
            provider = 'fivemanage'
        }
    end

    local function requestLegacyFallback()
        PerformHttpRequest(FIVEMANAGE_LEGACY_PRESIGNED, function(legacyCode, legacyText)
            if legacyCode == 200 or legacyCode == 201 then
                local ok, data = pcall(json.decode, legacyText or '')
                local payload = ok and type(data) == 'table' and (type(data.data) == 'table' and data.data or data) or nil
                local uploadUrl = payload and (payload.presignedUrl or payload.uploadUrl or payload.url)

                if type(uploadUrl) == 'string' and uploadUrl ~= '' then
                    return finish({
                        success = true,
                        uploadUrl = uploadUrl,
                        provider = 'fivemanage'
                    })
                end
            end

            if Config.Debug then
                print(('^1[NEXUS PHONE] Fivemanage presigned request failed after retry (Legacy status: %s)^7'):format(tostring(legacyCode)))
            end

            finish({ success = false, error = 'presigned_failed', statusCode = legacyCode })
        end, 'GET', '', {
            ['Authorization'] = apiKey
        })
    end

    local function requestV3(attempt)
        PerformHttpRequest(FIVEMANAGE_API_V3_PRESIGNED, function(statusCode, responseText)
            if statusCode == 200 or statusCode == 201 then
                local parsed = parsePresignedResponse(responseText)
                if parsed then
                    if Config.Debug and attempt > 1 then
                        print(('^2[NEXUS PHONE DEBUG] Fivemanage presigned request succeeded on retry #%d^7'):format(attempt))
                    end
                    return finish(parsed)
                end
            end

            -- Az első HTTP/TLS/API kérés időnként lehet átmenetileg sikertelen.
            -- Egy rövid automatikus retry megakadályozza, hogy a játékos első fotója
            -- rögtön hibának látszódjon, miközben a következő próbálkozás már működne.
            if attempt < 2 then
                if Config.Debug then
                    print(('^3[NEXUS PHONE DEBUG] Fivemanage presigned request transient failure (status %s), retrying once...^7'):format(tostring(statusCode)))
                end
                return SetTimeout(250, function()
                    requestV3(attempt + 1)
                end)
            end

            requestLegacyFallback()
        end, 'GET', '', {
            ['Authorization'] = apiKey
        })
    end

    requestV3(1)
end

--- Fájl törlése Fivemanage tárhelyről
--- @param fileId string A Fivemanage fájlazonosító
function Fivemanage.DeleteFile(fileId, cb)
    local apiKey = getApiKey()
    if not Fivemanage.IsConfigured() or not fileId then
        if cb then cb(false) end
        return
    end

    PerformHttpRequest(FIVEMANAGE_API_V3_URL .. '/' .. fileId, function(statusCode)
        if cb then cb(statusCode == 200 or statusCode == 204) end
    end, 'DELETE', '', {
        ['Authorization'] = apiKey
    })
end

UploadProviders = UploadProviders or {}
UploadProviders['fivemanage'] = Fivemanage
UploadProviders['fivemanage'] = Fivemanage
