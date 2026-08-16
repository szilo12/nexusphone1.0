local S3Provider = {}

local function getS3Config()
    return (Config.Upload and Config.Upload.S3) or {}
end

function S3Provider.IsConfigured()
    local s3 = getS3Config()
    local endpoint = s3.Endpoint or GetConvar('NEXUS_S3_ENDPOINT', '')
    return endpoint ~= nil and endpoint ~= ''
end

--- S3 / MinIO / Cloudflare R2 kompatibilis feltöltő (Presigned URL vagy direct backend API)
function S3Provider.Upload(payload, mimeType, cb)
    local s3 = getS3Config()
    local endpoint = s3.Endpoint or GetConvar('NEXUS_S3_ENDPOINT', '')
    local apiKey = GetConvar(s3.TokenConvar or 'NEXUS_S3_SECRET_KEY', '')

    if not S3Provider.IsConfigured() then
        return cb({ success = false, error = 's3_not_configured' })
    end

    local filename = 'nexus_' .. tostring(os.time()) .. '_' .. tostring(math.random(1000, 9999)) .. '.jpg'
    local uploadUrl = endpoint .. '/' .. (s3.Bucket or 'phone') .. '/' .. filename

    local headers = {
        ['Content-Type'] = mimeType or 'image/jpeg'
    }

    if apiKey ~= '' then
        headers['Authorization'] = 'Bearer ' .. apiKey
    end

    PerformHttpRequest(uploadUrl, function(statusCode, responseText)
        if statusCode == 200 or statusCode == 201 or statusCode == 204 then
            local publicUrl = (s3.PublicUrl and (s3.PublicUrl .. '/' .. filename)) or uploadUrl
            cb({
                success = true,
                url = publicUrl,
                id = filename,
                provider = 's3',
                mimeType = mimeType or 'image/jpeg'
            })
        else
            if Config.Debug then
                print(('^1[NEXUS PHONE] S3 Upload failed status %s: %s^7'):format(tostring(statusCode), tostring(responseText)))
            end
            cb({ success = false, error = 's3_upload_failed', statusCode = statusCode })
        end
    end, 'PUT', payload, headers)
end

function S3Provider.DeleteFile(fileId, cb)
    if cb then cb(true) end
end

UploadProviders = UploadProviders or {}
UploadProviders['s3'] = S3Provider
