Config = Config or {}

Config.Upload = {
    --[[
        Válassz feltöltési szolgáltatót:
        - 'fivemanage'  : Fivemanage Kép/Média API (Legnépszerűbb FiveM felhőtárhely, presigned URL)
        - 'imgur'       : Imgur Képmegosztó API (Ingyenes, egyszerű Client-ID-val)
        - 'discord'     : Discord Webhook közvetlen csatolmányként való tárolás
        - 'custom'      : Bármilyen egyedi REST API (pl. saját VPS szerver, PHP/Node.js backend)
        - 's3'          : AWS S3 / Cloudflare R2 / MinIO / DigitalOcean Spaces
        - 'local'       : Helyi fallback teszteléshez
    ]]
    Provider = 'fivemanage',

    -- Pending upload request lejárati ideje másodpercben
    RequestTimeout = 60,

    -- 1. Fivemanage Beállítások (V3 API + Biztonságos Presigned URL támogatás)
    -- API kulcs server.cfg-ből: set FIVEMANAGE_MEDIA_API_KEY "YOUR_MEDIA_API_KEY"
    Fivemanage = {
        Endpoint = 'https://api.fivemanage.com/api/v3/file',
        PresignedEndpoint = 'https://api.fivemanage.com/api/v3/file/presigned-url',
        DirectClientUpload = true -- Biztonságos ideiglenes presigned URL generálása a kliensnek
    },

    -- 2. Imgur Beállítások
    -- Client ID server.cfg-ből: set NEXUS_IMGUR_CLIENT_ID "YOUR_IMGUR_CLIENT_ID"
    Imgur = {
        ClientId = '', -- Vagy add meg ide közvetlenül, vagy használd a fenti convar-t
        ClientConvar = 'NEXUS_IMGUR_CLIENT_ID'
    },

    -- 3. Discord Webhook Beállítások
    -- Webhook URL server.cfg-ből: set NEXUS_DISCORD_WEBHOOK "https://discord.com/api/webhooks/..."
    Discord = {
        WebhookUrl = '',
        WebhookConvar = 'NEXUS_DISCORD_WEBHOOK'
    },

    -- 4. Custom REST API Beállítások (Bármilyen egyedi szerver vagy webes szolgáltatás)
    -- Token server.cfg-ből: set NEXUS_CUSTOM_UPLOAD_TOKEN "YOUR_SECRET_TOKEN"
    Custom = {
        Endpoint = 'https://api.yourdomain.com/v1/upload',
        AuthHeader = 'Bearer',
        TokenConvar = 'NEXUS_CUSTOM_UPLOAD_TOKEN',
        FileFieldName = 'file',
        JsonUrlPath = 'data.url' -- A JSON válaszban a kép URL elérési útja (pl. 'url' vagy 'data.url')
    },

    -- 5. AWS S3 / Cloudflare R2 / MinIO Beállítások
    S3 = {
        Endpoint = 'https://s3.your-region.amazonaws.com',
        Bucket = 'fivem-phone-photos',
        PublicUrl = 'https://cdn.yourdomain.com/photos',
        TokenConvar = 'NEXUS_S3_SECRET_KEY'
    },

    -- Médiaformátumok engedélyezése
    Images = true,
    Videos = false, -- Későbbi videófelvétel támogatásra előkészítve
    Audio = false,  -- Későbbi hangposta / hangüzenet támogatásra előkészítve

    -- Méretkorlátok (bájtokban)
    MaxImageSize = 10 * 1024 * 1024, -- 10 MB
    MaxVideoSize = 50 * 1024 * 1024, -- 50 MB
    MaxAudioSize = 15 * 1024 * 1024, -- 15 MB

    -- Engedélyezett MIME típusok
    AllowedImageTypes = {
        ['image/jpeg'] = true,
        ['image/png'] = true,
        ['image/webp'] = true
    },

    AllowedVideoTypes = {
        ['video/mp4'] = true,
        ['video/webm'] = true
    }
}

Config.Media = {
    GalleryPageSize = 30, -- Galéria lapozási méret (fotó/oldal)
    MaxGalleryCache = 150 -- Kliens memóriában tartott fotók max száma
}
