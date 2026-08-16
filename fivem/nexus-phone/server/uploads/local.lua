local LocalProvider = {}

function LocalProvider.IsConfigured()
    return true
end

function LocalProvider.Upload(payload, mimeType, cb)
    -- Local/fallback provider for testing and development
    cb({
        success = true,
        url = payload, -- ha közvetlen URL-t kapott
        id = 'local_' .. tostring(os.time()),
        provider = 'local',
        mimeType = mimeType or 'image/jpeg'
    })
end

function LocalProvider.DeleteFile(fileId, cb)
    if cb then cb(true) end
end

UploadProviders = UploadProviders or {}
UploadProviders['local'] = LocalProvider
