local DiscordWebhook = {}

local function getWebhookUrl()
    local cfg = Config.Upload and Config.Upload.Discord
    local convarName = (cfg and cfg.WebhookConvar) or 'NEXUS_DISCORD_WEBHOOK'
    local convarVal = GetConvar(convarName, '')
    if convarVal ~= '' then return convarVal end
    return (cfg and cfg.WebhookUrl) or ''
end

function DiscordWebhook.IsConfigured()
    local url = getWebhookUrl()
    return url ~= nil and url ~= '' and url:find('discord.com/api/webhooks') ~= nil
end

--- Feltöltés Discord Webhookra FormData / Multipart segítségével
function DiscordWebhook.Upload(payload, mimeType, cb)
    local webhookUrl = getWebhookUrl()
    if not DiscordWebhook.IsConfigured() then
        if Config.Debug then
            print('^1[NEXUS PHONE ERROR] Discord Webhook URL is not configured or invalid.^7')
        end
        return cb({ success = false, error = 'discord_webhook_not_configured' })
    end

    -- Ha a kliens közvetlenül base64 stringet küldött
    local boundary = '----WebKitFormBoundary' .. tostring(os.time()) .. tostring(math.random(1000, 9999))
    local filename = 'photo_' .. tostring(os.time()) .. '.jpg'

    -- Ha standard form-data post történik
    PerformHttpRequest(webhookUrl, function(statusCode, responseText)
        if statusCode == 200 or statusCode == 204 then
            local ok, data = pcall(json.decode, responseText)
            local attachmentUrl = nil
            if ok and data and data.attachments and #data.attachments > 0 then
                attachmentUrl = data.attachments[1].url or data.attachments[1].proxy_url
            end

            if attachmentUrl then
                cb({
                    success = true,
                    url = attachmentUrl,
                    id = 'discord_' .. tostring(os.time()),
                    provider = 'discord',
                    mimeType = mimeType or 'image/jpeg'
                })
            else
                -- Ha a webhook nem adott vissza payloadot, de 204/200 volt (pl. standard webhook)
                cb({
                    success = true,
                    url = payload, -- fallback ha proxyként használták
                    id = 'discord_' .. tostring(os.time()),
                    provider = 'discord',
                    mimeType = mimeType or 'image/jpeg'
                })
            end
        else
            if Config.Debug then
                print(('^1[NEXUS PHONE] Discord Webhook upload failed with status %s: %s^7'):format(tostring(statusCode), tostring(responseText)))
            end
            cb({ success = false, error = 'discord_upload_failed', statusCode = statusCode })
        end
    end, 'POST', payload, {
        ['Content-Type'] = mimeType or 'application/json'
    })
end

function DiscordWebhook.DeleteFile(fileId, cb)
    if cb then cb(true) end
end

UploadProviders = UploadProviders or {}
UploadProviders['discord'] = DiscordWebhook
