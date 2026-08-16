local CustomProvider = {}

function CustomProvider.IsConfigured()
    local customCfg = Config.Upload and Config.Upload.Custom
    return customCfg and customCfg.Endpoint and customCfg.Endpoint ~= ''
end

function CustomProvider.Upload(payload, mimeType, cb)
    local customCfg = Config.Upload.Custom
    if not CustomProvider.IsConfigured() then
        return cb({ success = false, error = 'custom_provider_not_configured' })
    end

    local token = GetConvar(customCfg.TokenConvar or 'NEXUS_CUSTOM_UPLOAD_TOKEN', '')
    local headers = {
        ['Content-Type'] = mimeType or 'image/jpeg'
    }

    if token ~= '' then
        headers['Authorization'] = (customCfg.AuthHeader or 'Bearer') .. ' ' .. token
    end

    PerformHttpRequest(customCfg.Endpoint, function(statusCode, responseText)
        if statusCode == 200 or statusCode == 201 then
            local ok, data = pcall(json.decode, responseText)
            local url = ok and data and (data.url or (data.data and data.data.url)) or nil
            if url then
                cb({
                    success = true,
                    url = url,
                    id = data.id or nil,
                    provider = 'custom',
                    mimeType = mimeType or 'image/jpeg'
                })
            else
                cb({ success = false, error = 'invalid_custom_json' })
            end
        else
            cb({ success = false, error = 'custom_upload_failed', statusCode = statusCode })
        end
    end, 'POST', payload, headers)
end

function CustomProvider.DeleteFile(fileId, cb)
    if cb then cb(true) end
end

UploadProviders = UploadProviders or {}
UploadProviders['custom'] = CustomProvider
