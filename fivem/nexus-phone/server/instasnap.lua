local instaSchemaReady = false
local instaTestLiveId = ('nexus_test_live_%d'):format(os.time())

local INSTA_SCHEMA = {
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_users` (
        `identifier` VARCHAR(64) NOT NULL,
        `phone_number` VARCHAR(32) NOT NULL,
        `username` VARCHAR(64) NOT NULL,
        `name` VARCHAR(96) NOT NULL,
        `avatar_url` VARCHAR(512) DEFAULT NULL,
        `bio` TEXT DEFAULT NULL,
        `verified` TINYINT(1) NOT NULL DEFAULT 0,
        `is_business` TINYINT(1) NOT NULL DEFAULT 0,
        `business_category` VARCHAR(64) DEFAULT NULL,
        `business_hours` VARCHAR(128) DEFAULT NULL,
        `business_phone` VARCHAR(32) DEFAULT NULL,
        `followers_count` INT NOT NULL DEFAULT 0,
        `following_count` INT NOT NULL DEFAULT 0,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`identifier`), UNIQUE KEY `idx_username` (`username`), KEY `idx_phone` (`phone_number`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_posts` (
        `id` VARCHAR(64) NOT NULL,
        `author_identifier` VARCHAR(64) NOT NULL,
        `caption` TEXT NOT NULL,
        `media_url` VARCHAR(512) NOT NULL,
        `media_type` ENUM('image','video','reel') NOT NULL DEFAULT 'image',
        `location_name` VARCHAR(128) DEFAULT NULL,
        `location_x` FLOAT DEFAULT NULL,
        `location_y` FLOAT DEFAULT NULL,
        `is_business_promo` TINYINT(1) NOT NULL DEFAULT 0,
        `promo_deal` VARCHAR(255) DEFAULT NULL,
        `likes_count` INT NOT NULL DEFAULT 0,
        `comments_count` INT NOT NULL DEFAULT 0,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_author` (`author_identifier`), KEY `idx_created` (`created_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_post_likes` (
        `post_id` VARCHAR(64) NOT NULL, `user_identifier` VARCHAR(64) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`post_id`,`user_identifier`), KEY `idx_user` (`user_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_comments` (
        `id` VARCHAR(64) NOT NULL, `post_id` VARCHAR(64) NOT NULL,
        `author_identifier` VARCHAR(64) NOT NULL, `comment_text` TEXT NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_post` (`post_id`), KEY `idx_author` (`author_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_stories` (
        `id` VARCHAR(64) NOT NULL, `author_identifier` VARCHAR(64) NOT NULL,
        `media_url` VARCHAR(512) NOT NULL, `caption` TEXT DEFAULT NULL,
        `filter_type` VARCHAR(32) NOT NULL DEFAULT 'normal', `location_name` VARCHAR(128) DEFAULT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, `expires_at` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (`id`), KEY `idx_author` (`author_identifier`), KEY `idx_expires` (`expires_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_lives` (
        `id` VARCHAR(64) NOT NULL, `streamer_identifier` VARCHAR(64) NOT NULL,
        `title` VARCHAR(255) NOT NULL, `category` VARCHAR(128) DEFAULT 'Los Santos Vibe',
        `viewers_count` INT NOT NULL DEFAULT 1, `is_live` TINYINT(1) NOT NULL DEFAULT 1,
        `started_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, `ended_at` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (`id`), KEY `idx_streamer` (`streamer_identifier`), KEY `idx_live` (`is_live`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_post_meta` (
        `post_id` VARCHAR(64) NOT NULL, `metadata` LONGTEXT NOT NULL,
        PRIMARY KEY (`post_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_post_saves` (
        `post_id` VARCHAR(64) NOT NULL, `user_identifier` VARCHAR(64) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`post_id`,`user_identifier`), KEY `idx_user` (`user_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_post_shares` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `post_id` VARCHAR(64) NOT NULL,
        `user_identifier` VARCHAR(64) NOT NULL, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_post` (`post_id`), KEY `idx_user` (`user_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_follows` (
        `follower_identifier` VARCHAR(64) NOT NULL, `following_identifier` VARCHAR(64) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`follower_identifier`,`following_identifier`), KEY `idx_following` (`following_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_story_likes` (
        `story_id` VARCHAR(64) NOT NULL, `user_identifier` VARCHAR(64) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`story_id`,`user_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_story_views` (
        `story_id` VARCHAR(64) NOT NULL, `user_identifier` VARCHAR(64) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`story_id`,`user_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_story_replies` (
        `id` VARCHAR(64) NOT NULL, `story_id` VARCHAR(64) NOT NULL,
        `author_identifier` VARCHAR(64) NOT NULL, `reply_text` VARCHAR(500) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_story` (`story_id`), KEY `idx_author` (`author_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_story_shares` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `story_id` VARCHAR(64) NOT NULL,
        `user_identifier` VARCHAR(64) NOT NULL, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_story` (`story_id`), KEY `idx_user` (`user_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_live_messages` (
        `id` VARCHAR(64) NOT NULL, `live_id` VARCHAR(64) NOT NULL,
        `author_identifier` VARCHAR(64) NOT NULL, `message_text` VARCHAR(500) NOT NULL,
        `is_tip` TINYINT(1) NOT NULL DEFAULT 0, `tip_amount` INT NOT NULL DEFAULT 0,
        `tip_gift` VARCHAR(96) DEFAULT NULL, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_live` (`live_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_hashtags` (
        `tag` VARCHAR(64) NOT NULL, `usage_count` INT NOT NULL DEFAULT 0,
        `created_by` VARCHAR(64) DEFAULT NULL, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`tag`), KEY `idx_usage` (`usage_count`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_profile_settings` (
        `identifier` VARCHAR(64) NOT NULL, `profile_completed` TINYINT(1) NOT NULL DEFAULT 0,
        `anonymous_mode` TINYINT(1) NOT NULL DEFAULT 0, `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_story_meta` (
        `story_id` VARCHAR(64) NOT NULL, `metadata` LONGTEXT NOT NULL,
        PRIMARY KEY (`story_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_wallets` (
        `identifier` VARCHAR(64) NOT NULL, `balance` BIGINT NOT NULL DEFAULT 0,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_instasnap_wallet_transactions` (
        `id` VARCHAR(64) NOT NULL, `identifier` VARCHAR(64) NOT NULL,
        `amount` BIGINT NOT NULL, `transaction_type` VARCHAR(32) NOT NULL,
        `description` VARCHAR(255) NOT NULL, `counterparty_identifier` VARCHAR(64) DEFAULT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`), KEY `idx_wallet_user` (`identifier`,`created_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]]
}

local function instaText(value, maxLength)
    if type(value) ~= 'string' and type(value) ~= 'number' then return '' end
    local text = tostring(value):gsub('[%z\1-\8\11\12\14-\31]', '')
    if #text > maxLength then text = text:sub(1, maxLength) end
    return text
end

local function instaId(value)
    local valueText = instaText(value, 64)
    return valueText:match('^[%w%-%._:]+$') and valueText or nil
end

local function instaUrl(value)
    local url = instaText(value, 512)
    if url:match('^https?://') then return url end
    return nil
end

local function instaBool(value)
    return value == true or value == 1 or value == '1'
end

local function instaNumber(value, fallback)
    local number = tonumber(value)
    return number or fallback or 0
end

local function instaDecode(value)
    if type(value) == 'table' then return value end
    if type(value) ~= 'string' or value == '' then return {} end
    local ok, decoded = pcall(json.decode, value)
    return ok and type(decoded) == 'table' and decoded or {}
end

local function instaArray(value, sanitizer, maxItems)
    local output, seen = {}, {}
    if type(value) ~= 'table' then return output end
    for _, item in ipairs(value) do
        local clean = sanitizer(item)
        if clean and clean ~= '' and not seen[clean] then
            seen[clean] = true
            output[#output + 1] = clean
            if #output >= maxItems then break end
        end
    end
    return output
end

local function instaRandomId(prefix)
    return ('%s_%d_%06d'):format(prefix, os.time(), math.random(0, 999999))
end

local function instaWaitForSchema()
    for _ = 1, 100 do
        if instaSchemaReady then return true end
        Wait(50)
    end
    return instaSchemaReady
end

local function instaTestLiveSettings()
    local root = type(Config.InstaSnap) == 'table' and Config.InstaSnap or {}
    local settings = type(root.TestLive) == 'table' and root.TestLive or {}
    return root.EnableTestLive == true, {
        streamerIdentifier = instaId(settings.StreamerIdentifier) or 'nexus_test_live_host',
        phoneNumber = instaText(settings.PhoneNumber or '555-LIVE', 32),
        username = instaText(settings.Username or 'nexus_live', 42),
        name = instaText(settings.Name or 'Nexus Live Studio', 96),
        avatarUrl = instaUrl(settings.AvatarUrl),
        previewUrl = instaUrl(settings.PreviewUrl),
        title = instaText(settings.Title or 'TESZT ELO - chat es ajandek proba', 255),
        category = instaText(settings.Category or 'Nexus tesztstudio', 128),
        viewers = math.max(1, math.floor(instaNumber(settings.Viewers, 247))),
    }
end

local function instaInitializeTestLive()
    local enabled, test = instaTestLiveSettings()

    -- A korabbi, resource-restart elotti tesztadast mindig lezarjuk. Igy minden
    -- inditas tiszta chatet es friss kezdési idot kap, torles nelkul.
    MySQL.update.await([[
        UPDATE `phone_instasnap_lives`
        SET `is_live` = 0, `ended_at` = COALESCE(`ended_at`, NOW())
        WHERE `streamer_identifier` = ? AND `is_live` = 1
    ]], { test.streamerIdentifier })

    if not enabled then return end

    MySQL.prepare.await([[
        INSERT INTO `phone_instasnap_users`
            (`identifier`,`phone_number`,`username`,`name`,`avatar_url`,`bio`,`verified`,`is_business`,`followers_count`,`following_count`)
        VALUES (?, ?, ?, ?, ?, ?, 1, 0, 12840, 84)
        ON DUPLICATE KEY UPDATE
            `phone_number` = VALUES(`phone_number`), `username` = VALUES(`username`),
            `name` = VALUES(`name`), `avatar_url` = VALUES(`avatar_url`),
            `bio` = VALUES(`bio`), `verified` = 1, `is_business` = 0
    ]], {
        test.streamerIdentifier, test.phoneNumber, test.username, test.name, test.avatarUrl,
        'Ideiglenes Nexus teszt Live. A chat, az egyenlegfeltoltes es az ajandekanimaciok itt biztonsagosan kiprobalhatok.'
    })
    MySQL.prepare.await([[
        INSERT INTO `phone_instasnap_profile_settings` (`identifier`,`profile_completed`,`anonymous_mode`)
        VALUES (?, 1, 0) ON DUPLICATE KEY UPDATE `profile_completed` = 1, `anonymous_mode` = 0
    ]], { test.streamerIdentifier })
    MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_wallets` (`identifier`,`balance`) VALUES (?, 0)', { test.streamerIdentifier })
    MySQL.insert.await([[
        INSERT INTO `phone_instasnap_lives`
            (`id`,`streamer_identifier`,`title`,`category`,`viewers_count`,`is_live`,`started_at`,`ended_at`)
        VALUES (?, ?, ?, ?, ?, 1, NOW(), NULL)
    ]], { instaTestLiveId, test.streamerIdentifier, test.title, test.category, test.viewers })

    local welcomeMessages = {
        'Sziasztok! Ez a kapcsolhato Nexus tesztadas.',
        'Irjatok a chatbe, kuldjetek sziveket vagy nyissatok meg az ajandekpanelt.',
        'Ha nincs Live-egyenleg, a feltoltesi ablak automatikusan megjelenik.',
    }
    for index, message in ipairs(welcomeMessages) do
        MySQL.insert.await([[
            INSERT INTO `phone_instasnap_live_messages`
                (`id`,`live_id`,`author_identifier`,`message_text`,`created_at`)
            VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))
        ]], {
            ('%s_welcome_%d'):format(instaTestLiveId, index), instaTestLiveId,
            test.streamerIdentifier, message, index - 3
        })
    end
end

CreateThread(function()
    while GetResourceState('oxmysql') ~= 'started' do Wait(250) end
    local ok, err = pcall(function()
        for _, statement in ipairs(INSTA_SCHEMA) do
            MySQL.query.await(statement)
        end
        for _, tag in ipairs({ '#LosSantos', '#InstaSnap', '#CarMeet', '#NightDrive', '#CasinoVIP', '#Roleplay', '#LSPD' }) do
            MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_hashtags` (`tag`) VALUES (?)', { tag })
        end
        instaInitializeTestLive()
    end)
    instaSchemaReady = ok
    if ok then
        print('^2[NEXUS PHONE]^7 InstaSnap database ready ✓')
    else
        print(('^1[NEXUS PHONE]^7 InstaSnap database error: %s'):format(tostring(err)))
    end
end)

local function instaActive(src)
    if GetActivePhoneDevice then return GetActivePhoneDevice(src) end
    return activeDevices and activeDevices[src] or nil
end

local function instaRequestMatchesActive(active, data)
    if not active or type(data) ~= 'table' then return false end
    if data.deviceId and tostring(data.deviceId) ~= tostring(active.deviceId) then return false end
    if data.phoneId and tostring(data.phoneId) ~= tostring(active.phoneId) then return false end
    return true
end

local function instaSameDevice(left, right)
    return left and right
        and tostring(left.deviceId) == tostring(right.deviceId)
        and tostring(left.phoneId) == tostring(right.phoneId)
end

local function instaProfileFrom(data)
    if type(data) ~= 'table' then return {} end
    if type(data.profile) == 'table' then return data.profile end
    if type(data.author) == 'table' then return data.author end
    if type(data.currentUser) == 'table' then return data.currentUser end
    return {}
end

local function instaUsername(value, identifier)
    local username = instaText(value, 42):lower():gsub('%s+', '_'):gsub('[^%w_%.]', '')
    if username == '' then
        username = 'nexus_' .. tostring(identifier):gsub('[^%w]', ''):sub(-8)
    end
    if #username < 3 then username = username .. '_rp' end
    return username:sub(1, 42)
end

local function instaEnsureUser(src, data)
    local active = instaActive(src)
    if not active then return nil end
    local identifier = instaId(active.phoneId)
    if not identifier then return nil end
    MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_wallets` (`identifier`,`balance`) VALUES (?, 0)', { identifier })

    local profile = instaProfileFrom(data)
    local existing = MySQL.single.await([[
        SELECT u.`identifier`, u.`username`, COALESCE(s.`profile_completed`, 0) AS profile_completed
        FROM `phone_instasnap_users` u
        LEFT JOIN `phone_instasnap_profile_settings` s ON s.identifier = u.identifier
        WHERE u.`identifier` = ? LIMIT 1
    ]], { identifier })
    local username = existing and existing.username or instaUsername(profile.username, identifier)

    if existing and instaBool(existing.profile_completed) then
        MySQL.update.await('UPDATE `phone_instasnap_users` SET `phone_number` = ? WHERE `identifier` = ?', {
            instaText(active.phoneNumber, 32), identifier
        })
        return identifier
    end

    if not existing then
        local collision = MySQL.single.await('SELECT `identifier` FROM `phone_instasnap_users` WHERE `username` = ? LIMIT 1', { username })
        if collision and collision.identifier ~= identifier then
            username = (username:sub(1, 32) .. '_' .. identifier:gsub('[^%w]', ''):sub(-7)):sub(1, 42)
        end
    end

    local name = instaText(profile.name or profile.displayName, 96)
    if name == '' then name = username end
    local avatar = instaUrl(profile.avatar or profile.avatarUrl) or ''
    local bio = instaText(profile.bio, 1000)
    local category = instaText(profile.businessCategory, 64)
    local hours = instaText(profile.businessHours, 128)
    local businessPhone = instaText(profile.phone, 32)

    MySQL.prepare.await([[
        INSERT INTO `phone_instasnap_users`
            (`identifier`,`phone_number`,`username`,`name`,`avatar_url`,`bio`,`is_business`,`business_category`,`business_hours`,`business_phone`)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''))
        ON DUPLICATE KEY UPDATE
            `phone_number` = VALUES(`phone_number`), `name` = VALUES(`name`),
            `avatar_url` = VALUES(`avatar_url`), `bio` = VALUES(`bio`),
            `is_business` = VALUES(`is_business`), `business_category` = VALUES(`business_category`),
            `business_hours` = VALUES(`business_hours`), `business_phone` = VALUES(`business_phone`)
    ]], {
        identifier, instaText(active.phoneNumber, 32), username, name, avatar, bio,
        instaBool(profile.isBusiness) and 1 or 0, category, hours, businessPhone
    })
    MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_profile_settings` (`identifier`) VALUES (?)', { identifier })
    return identifier
end

local function instaUserFromRow(row)
    if not row then return nil end
    return {
        id = tostring(row.identifier), username = row.username, handle = '@' .. tostring(row.username),
        name = row.name, avatar = row.avatar_url, bio = row.bio or '',
        verified = instaBool(row.verified), isBusiness = instaBool(row.is_business),
        businessCategory = row.business_category, businessHours = row.business_hours,
        phone = row.business_phone or row.phone_number,
        followersCount = instaNumber(row.followers_count), followingCount = instaNumber(row.following_count),
        postsCount = instaNumber(row.posts_count), isFollowing = instaBool(row.is_following),
        profileComplete = instaBool(row.profile_completed), anonymousMode = instaBool(row.anonymous_mode)
    }
end

local function instaLoadFeed(src, profileData)
    profileData = type(profileData) == 'table' and profileData or {}
    local requestDevice = instaActive(src)
    if not instaRequestMatchesActive(requestDevice, profileData) then return end

    if not instaWaitForSchema() then
        TriggerClientEvent('nexus-phone:instasnap:error', src, 'Az InstaSnap adatbázis nem érhető el.')
        return
    end

    local viewer = instaEnsureUser(src, profileData)
    if not viewer then
        TriggerClientEvent('nexus-phone:instasnap:error', src, 'Nincs aktív telefon az InstaSnap megnyitásához.')
        return
    end

    local testLiveEnabled, testLive = instaTestLiveSettings()
    local userRows = MySQL.query.await([[
        SELECT u.*, COALESCE(ps.profile_completed, 0) AS profile_completed,
            COALESCE(ps.anonymous_mode, 0) AS anonymous_mode,
            (SELECT COUNT(*) FROM `phone_instasnap_posts` p WHERE p.author_identifier = u.identifier) AS posts_count,
            EXISTS(SELECT 1 FROM `phone_instasnap_follows` f WHERE f.follower_identifier = ? AND f.following_identifier = u.identifier) AS is_following
        FROM `phone_instasnap_users` u
        LEFT JOIN `phone_instasnap_profile_settings` ps ON ps.identifier = u.identifier
        WHERE u.identifier NOT IN ('faction_lspd', 'faction_casino', 'biz_burgershot', 'biz_bennys')
            AND (? = 1 OR u.identifier <> ?)
        ORDER BY u.verified DESC, u.followers_count DESC, u.created_at DESC LIMIT 250
    ]], { viewer, testLiveEnabled and 1 or 0, testLive.streamerIdentifier }) or {}

    local users, userMap = {}, {}
    for _, row in ipairs(userRows) do
        local user = instaUserFromRow(row)
        users[#users + 1] = user
        userMap[user.id] = user
    end

    local postRows = MySQL.query.await([[
        SELECT p.*, m.metadata,
            DATE_FORMAT(p.created_at, '%Y.%m.%d. %H:%i') AS created_at_text,
            EXISTS(SELECT 1 FROM `phone_instasnap_post_likes` l WHERE l.post_id = p.id AND l.user_identifier = ?) AS is_liked,
            EXISTS(SELECT 1 FROM `phone_instasnap_post_saves` s WHERE s.post_id = p.id AND s.user_identifier = ?) AS is_saved,
            (SELECT COUNT(*) FROM `phone_instasnap_post_saves` s2 WHERE s2.post_id = p.id) AS saves_count,
            (SELECT COUNT(*) FROM `phone_instasnap_post_shares` sh WHERE sh.post_id = p.id) AS shares_count
        FROM `phone_instasnap_posts` p
        LEFT JOIN `phone_instasnap_post_meta` m ON m.post_id = p.id
        ORDER BY p.created_at DESC LIMIT 80
    ]], { viewer, viewer }) or {}

    local posts, postMap = {}, {}
    for _, row in ipairs(postRows) do
        local meta = instaDecode(row.metadata)
        local mediaUrls = instaArray(meta.mediaUrls, instaUrl, 5)
        if #mediaUrls == 0 then mediaUrls = { row.media_url } end
        local taggedPeople = {}
        for _, taggedId in ipairs(instaArray(meta.taggedUserIds, instaId, 20)) do
            if userMap[taggedId] then taggedPeople[#taggedPeople + 1] = userMap[taggedId] end
        end
        local action = type(meta.businessAction) == 'table' and meta.businessAction or nil
        if not action and instaBool(row.is_business_promo) then
            action = { type = 'promo', label = 'Ajánlat megnyitása', deal = row.promo_deal }
        end
        local template = meta.template == 'advertisement' and 'advertisement' or 'standard'
        local mediaType = meta.mediaType or row.media_type
        if #mediaUrls > 1 then mediaType = 'carousel' end
        local isAnonymous = instaBool(meta.anonymous)
        local publicAuthor = userMap[tostring(row.author_identifier)]
        if isAnonymous then
            publicAuthor = {
                id = 'instasnap_dark', username = 'dark', handle = '@dark', name = 'Dark', avatar = '',
                bio = 'Névtelen InstaSnap-bejegyzés', verified = false, isBusiness = false,
                followersCount = 0, followingCount = 0, postsCount = 0, isFollowing = false
            }
        end
        local post = {
            id = tostring(row.id), author = publicAuthor, ownerId = tostring(row.author_identifier), anonymous = isAnonymous,
            mediaType = mediaType, mediaUrls = mediaUrls, coverUrl = meta.coverUrl,
            caption = row.caption or '', tags = instaArray(meta.tags, function(v) return instaText(v, 64) end, 30),
            taggedPeople = taggedPeople, postTemplate = template, isAdvertisement = template == 'advertisement',
            advertisement = type(meta.advertisement) == 'table' and meta.advertisement or nil,
            location = row.location_name and { name = row.location_name, x = row.location_x, y = row.location_y } or nil,
            timestamp = row.created_at_text or 'Most', likesCount = instaNumber(row.likes_count),
            isLiked = instaBool(row.is_liked), commentsCount = instaNumber(row.comments_count), comments = {},
            isSaved = instaBool(row.is_saved), savesCount = instaNumber(row.saves_count),
            sharesCount = instaNumber(row.shares_count), audioTitle = meta.audioTitle, audioArtist = meta.audioArtist,
            businessAction = action
        }
        if post.author then
            posts[#posts + 1] = post
            postMap[post.id] = post
        end
    end

    local commentRows = MySQL.query.await([[
        SELECT c.*, DATE_FORMAT(c.created_at, '%Y.%m.%d. %H:%i') AS created_at_text
        FROM `phone_instasnap_comments` c ORDER BY c.created_at ASC LIMIT 600
    ]]) or {}
    for _, row in ipairs(commentRows) do
        local post = postMap[tostring(row.post_id)]
        local author = userMap[tostring(row.author_identifier)]
        if post and author then
            post.comments[#post.comments + 1] = {
                id = tostring(row.id), author = author, text = row.comment_text,
                timestamp = row.created_at_text or 'Most', likesCount = 0, isLiked = false
            }
        end
    end

    local storyRows = MySQL.query.await([[
        SELECT s.*, sm.metadata, UNIX_TIMESTAMP(s.created_at) * 1000 AS created_at_ms,
            UNIX_TIMESTAMP(s.expires_at) * 1000 AS expires_at_ms,
            EXISTS(SELECT 1 FROM `phone_instasnap_story_likes` l WHERE l.story_id = s.id AND l.user_identifier = ?) AS is_liked,
            EXISTS(SELECT 1 FROM `phone_instasnap_story_views` v WHERE v.story_id = s.id AND v.user_identifier = ?) AS is_viewed,
            (SELECT COUNT(*) FROM `phone_instasnap_story_views` v2 WHERE v2.story_id = s.id) AS views_count,
            (SELECT COUNT(*) FROM `phone_instasnap_story_likes` l2 WHERE l2.story_id = s.id) AS likes_count,
            (SELECT COUNT(*) FROM `phone_instasnap_story_replies` r WHERE r.story_id = s.id) AS replies_count,
            (SELECT COUNT(*) FROM `phone_instasnap_story_shares` sh WHERE sh.story_id = s.id) AS shares_count
        FROM `phone_instasnap_stories` s
        LEFT JOIN `phone_instasnap_story_meta` sm ON sm.story_id = s.id
        WHERE s.expires_at IS NULL OR s.expires_at > NOW()
        ORDER BY s.created_at DESC LIMIT 100
    ]], { viewer, viewer }) or {}
    local stories = {}
    for _, row in ipairs(storyRows) do
        local storyMeta = instaDecode(row.metadata)
        local isAnonymous = instaBool(storyMeta.anonymous)
        local author = userMap[tostring(row.author_identifier)]
        if isAnonymous then
            author = {
                id = 'instasnap_dark', username = 'dark', handle = '@dark', name = 'Dark', avatar = '',
                bio = 'Névtelen InstaSnap-sztori', verified = false, isBusiness = false,
                followersCount = 0, followingCount = 0, postsCount = 0, isFollowing = false
            }
        end
        if author then
            stories[#stories + 1] = {
                id = tostring(row.id), userId = isAnonymous and 'instasnap_dark' or tostring(row.author_identifier),
                ownerId = tostring(row.author_identifier), anonymous = isAnonymous, author = author,
                mediaUrl = row.media_url, mediaType = 'image', filter = row.filter_type or 'normal',
                caption = row.caption, location = row.location_name,
                createdAt = instaNumber(row.created_at_ms, os.time() * 1000),
                expiresAt = instaNumber(row.expires_at_ms, (os.time() + 86400) * 1000),
                viewsCount = instaNumber(row.views_count), likesCount = instaNumber(row.likes_count),
                repliesCount = instaNumber(row.replies_count), sharesCount = instaNumber(row.shares_count),
                isLiked = instaBool(row.is_liked), isViewed = instaBool(row.is_viewed)
            }
        end
    end

    local liveRows = MySQL.query.await([[
        SELECT l.*, DATE_FORMAT(l.started_at, '%Y.%m.%d. %H:%i') AS started_at_text,
            COALESCE((SELECT SUM(m.tip_amount) FROM `phone_instasnap_live_messages` m WHERE m.live_id = l.id AND m.is_tip = 1), 0) AS total_tips
        FROM `phone_instasnap_lives` l WHERE l.is_live = 1 ORDER BY l.started_at DESC LIMIT 30
    ]]) or {}
    local lives, liveMap = {}, {}
    for _, row in ipairs(liveRows) do
        local streamer = userMap[tostring(row.streamer_identifier)]
        if streamer then
            local isTestLive = testLiveEnabled and tostring(row.streamer_identifier) == testLive.streamerIdentifier
            local live = {
                id = tostring(row.id), streamer = streamer, title = row.title, category = row.category,
                viewersCount = instaNumber(row.viewers_count, 1), isLive = true, chatMessages = {},
                totalTips = instaNumber(row.total_tips), startedAt = row.started_at_text or 'Most',
                isTest = isTestLive, streamPreviewUrl = isTestLive and testLive.previewUrl or nil
            }
            lives[#lives + 1] = live
            liveMap[live.id] = live
        end
    end

    local hashtagRows = MySQL.query.await([[
        SELECT `tag` FROM `phone_instasnap_hashtags` ORDER BY `usage_count` DESC, `created_at` DESC LIMIT 80
    ]]) or {}
    local hashtags = {}
    for _, row in ipairs(hashtagRows) do hashtags[#hashtags + 1] = row.tag end

    local messageRows = MySQL.query.await([[
        SELECT m.*, DATE_FORMAT(m.created_at, '%H:%i') AS created_at_text
        FROM `phone_instasnap_live_messages` m
        INNER JOIN `phone_instasnap_lives` l ON l.id = m.live_id AND l.is_live = 1
        ORDER BY m.created_at ASC LIMIT 500
    ]]) or {}
    for _, row in ipairs(messageRows) do
        local live = liveMap[tostring(row.live_id)]
        local author = userMap[tostring(row.author_identifier)]
        if live and author then
            live.chatMessages[#live.chatMessages + 1] = {
                id = tostring(row.id), user = author, text = row.message_text,
                timestamp = row.created_at_text or 'Most', isTip = instaBool(row.is_tip),
                tipAmount = instaNumber(row.tip_amount), tipGift = row.tip_gift
            }
        end
    end

    local walletBalance = MySQL.scalar.await('SELECT `balance` FROM `phone_instasnap_wallets` WHERE `identifier` = ? LIMIT 1', { viewer })
    local bankBalance, bankProvider = 0, 'Bankszámla'
    if Bridge and Bridge.GetBankBalance then
        bankBalance, bankProvider = Bridge.GetBankBalance(src)
        bankBalance = bankBalance or 0
    end
    local walletTransactionRows = MySQL.query.await([[
        SELECT t.*, u.`username` AS counterparty_username,
            DATE_FORMAT(t.created_at, '%Y.%m.%d. %H:%i') AS created_at_text
        FROM `phone_instasnap_wallet_transactions` t
        LEFT JOIN `phone_instasnap_users` u ON u.identifier = t.counterparty_identifier
        WHERE t.identifier = ? ORDER BY t.created_at DESC LIMIT 30
    ]], { viewer }) or {}
    local walletTransactions = {}
    for _, transaction in ipairs(walletTransactionRows) do
        walletTransactions[#walletTransactions + 1] = {
            id = tostring(transaction.id), amount = instaNumber(transaction.amount),
            type = transaction.transaction_type, description = transaction.description,
            counterparty = transaction.counterparty_username,
            timestamp = transaction.created_at_text or 'Most'
        }
    end
    local walletSummaryRow = MySQL.single.await([[
        SELECT
            COALESCE(SUM(CASE WHEN transaction_type = 'gift_sent' THEN ABS(amount) ELSE 0 END), 0) AS total_sent,
            COALESCE(SUM(CASE WHEN transaction_type = 'gift_received' THEN amount ELSE 0 END), 0) AS total_received,
            COALESCE(SUM(CASE WHEN transaction_type = 'topup' THEN amount ELSE 0 END), 0) AS total_topped_up
        FROM `phone_instasnap_wallet_transactions` WHERE identifier = ?
    ]], { viewer }) or {}

    if not instaSameDevice(requestDevice, instaActive(src)) then return end

    TriggerClientEvent('nexus-phone:instasnap:feed', src, {
        posts = posts, stories = stories, lives = lives, users = users, hashtags = hashtags,
        currentUser = userMap[viewer], phoneId = viewer, deviceId = requestDevice.deviceId,
        walletBalance = instaNumber(walletBalance), bankBalance = instaNumber(bankBalance),
        bankProvider = bankProvider or (Bridge and Bridge.GetBankProviderName and Bridge.GetBankProviderName()) or 'Bankszámla',
        walletTransactions = walletTransactions,
        walletSummary = {
            totalSent = instaNumber(walletSummaryRow.total_sent),
            totalReceived = instaNumber(walletSummaryRow.total_received),
            totalToppedUp = instaNumber(walletSummaryRow.total_topped_up)
        }
    })
end

local function instaBroadcastChanged(reason)
    for playerSrc in pairs(activeDevices or {}) do
        TriggerClientEvent('nexus-phone:instasnap:changed', playerSrc, { reason = reason })
    end
end

local function instaSourceForIdentifier(identifier)
    for playerSrc, device in pairs(activeDevices or {}) do
        if device and tostring(device.phoneId) == tostring(identifier) then return playerSrc end
    end
    return nil
end

local function instaWalletResult(src, success, message, balance, bankBalance, bankProvider, requestDevice)
    local payload = {
        success = success == true,
        message = message,
        balance = instaNumber(balance)
    }
    if requestDevice then
        payload.deviceId = requestDevice.deviceId
        payload.phoneId = requestDevice.phoneId
    end
    if bankBalance ~= nil then payload.bankBalance = instaNumber(bankBalance) end
    if bankProvider then payload.bankProvider = bankProvider end
    TriggerClientEvent('nexus-phone:instasnap:walletResult', src, payload)
end

local function instaRun(src, data, callback)
    data = type(data) == 'table' and data or {}
    local requestDevice = instaActive(src)
    if not instaRequestMatchesActive(requestDevice, data) then return end

    if not instaWaitForSchema() then
        TriggerClientEvent('nexus-phone:instasnap:error', src, 'Az InstaSnap adatbázis nem indult el.')
        return
    end
    local ok, err = pcall(function()
        local identifier = instaEnsureUser(src, data)
        if not identifier then error('Nincs aktív telefon.') end
        if not instaSameDevice(requestDevice, instaActive(src)) then return end
        callback(identifier, requestDevice)
    end)
    if not ok then
        print(('^1[NEXUS PHONE]^7 InstaSnap action failed for %s: %s'):format(tostring(src), tostring(err)))
        TriggerClientEvent('nexus-phone:instasnap:error', src, 'Az InstaSnap művelet nem sikerült.')
    end
end

RegisterNetEvent('nexus-phone:instasnap:getFeed', function(data)
    local src = source
    local ok, err = pcall(instaLoadFeed, src, data or {})
    if not ok then
        print(('^1[NEXUS PHONE]^7 InstaSnap feed failed for %s: %s'):format(tostring(src), tostring(err)))
        TriggerClientEvent('nexus-phone:instasnap:error', src, 'A hírfolyam betöltése nem sikerült.')
    end
end)

RegisterNetEvent('nexus-phone:instasnap:createPost', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local mediaUrls = instaArray(data.mediaUrls, instaUrl, 5)
        local singleMedia = instaUrl(data.mediaUrl or data.media_url)
        if #mediaUrls == 0 and singleMedia then mediaUrls = { singleMedia } end
        if #mediaUrls == 0 then error('Érvénytelen média URL.') end

        local postId = instaRandomId('post')
        local caption = instaText(data.caption, 2200)
        local mediaType = data.mediaType == 'reel' and 'reel' or (data.mediaType == 'video' and 'video' or 'image')
        local location = type(data.location) == 'table' and data.location or {}
        local locationName = instaText(data.locationName or location.name, 128)
        local businessAction = type(data.businessAction) == 'table' and data.businessAction or nil
        local template = data.postTemplate == 'advertisement' or instaBool(data.isAdvertisement) or instaBool(data.isBusinessPromo)
        local promoDeal = instaText(data.promoDeal or (businessAction and businessAction.deal), 255)
        local tags = instaArray(data.tags, function(value)
            local tag = instaText(value, 64):gsub('%s+', '')
            if tag ~= '' and tag:sub(1, 1) ~= '#' then tag = '#' .. tag end
            return tag
        end, 30)
        local taggedIds = instaArray(data.taggedUserIds, instaId, 20)
        local anonymousMode = MySQL.scalar.await('SELECT `anonymous_mode` FROM `phone_instasnap_profile_settings` WHERE `identifier` = ? LIMIT 1', { identifier })
        local cleanAction = nil
        if businessAction then
            local actionType = ({ gps = true, call = true, menu = true, promo = true })[businessAction.type] and businessAction.type or 'promo'
            local coords = type(businessAction.coords) == 'table' and {
                x = instaNumber(businessAction.coords.x), y = instaNumber(businessAction.coords.y)
            } or nil
            cleanAction = {
                type = actionType, label = instaText(businessAction.label, 80),
                deal = instaText(businessAction.deal, 255), coords = coords,
                phone = instaText(businessAction.phone, 32)
            }
        elseif template then
            cleanAction = { type = 'promo', label = 'Ajánlat megnyitása', deal = promoDeal }
        end

        local meta = {
            mediaUrls = mediaUrls, mediaType = #mediaUrls > 1 and 'carousel' or mediaType,
            tags = tags, taggedUserIds = taggedIds,
            anonymous = instaBool(anonymousMode),
            template = template and 'advertisement' or 'standard',
            advertisement = type(data.advertisement) == 'table' and {
                headline = instaText(data.advertisement.headline, 120),
                description = instaText(data.advertisement.description, 300),
                sponsorLabel = instaText(data.advertisement.sponsorLabel, 64)
            } or nil,
            businessAction = cleanAction,
            audioTitle = instaText(data.audioTitle, 128), audioArtist = instaText(data.audioArtist, 96)
        }

        MySQL.insert.await([[
            INSERT INTO `phone_instasnap_posts`
                (`id`,`author_identifier`,`caption`,`media_url`,`media_type`,`location_name`,`location_x`,`location_y`,`is_business_promo`,`promo_deal`)
            VALUES (?, ?, ?, ?, ?, NULLIF(?, ''), ?, ?, ?, NULLIF(?, ''))
        ]], {
            postId, identifier, caption, mediaUrls[1], mediaType, locationName,
            tonumber(location.x) or 0, tonumber(location.y) or 0, template and 1 or 0, promoDeal
        })
        MySQL.insert.await('INSERT INTO `phone_instasnap_post_meta` (`post_id`,`metadata`) VALUES (?, ?)', { postId, json.encode(meta) })
        for _, tag in ipairs(tags) do
            MySQL.prepare.await([[
                INSERT INTO `phone_instasnap_hashtags` (`tag`,`usage_count`,`created_by`) VALUES (?, 1, ?)
                ON DUPLICATE KEY UPDATE `usage_count` = `usage_count` + 1
            ]], { tag, identifier })
        end
        instaBroadcastChanged('post-created')
        TriggerClientEvent('nexus-phone:notification', -1, {
            appId = 'instasnap', title = template and 'Új InstaSnap hirdetés' or 'Új InstaSnap poszt',
            body = 'Új tartalom jelent meg a hírfolyamban.', time = os.date('%H:%M')
        })
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:saveHashtag', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local tag = instaText(data.tag, 64):gsub('%s+', ''):gsub('^#+', '')
        if tag == '' then return end
        tag = '#' .. tag
        MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_hashtags` (`tag`,`created_by`) VALUES (?, ?)', { tag, identifier })
        TriggerClientEvent('nexus-phone:instasnap:changed', src, { reason = 'hashtag-saved' })
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:saveProfile', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local username = instaUsername(data.username, identifier)
        local name = instaText(data.name, 96)
        local avatar = instaUrl(data.avatar or data.avatarUrl)
        local bio = instaText(data.bio, 1000)
        if #username < 3 or name == '' or not avatar then error('Hiányos profiladatok.') end

        local collision = MySQL.single.await('SELECT `identifier` FROM `phone_instasnap_users` WHERE `username` = ? AND `identifier` <> ? LIMIT 1', { username, identifier })
        if collision then
            TriggerClientEvent('nexus-phone:instasnap:error', src, 'Ez a felhasználónév már foglalt.')
            TriggerClientEvent('nexus-phone:instasnap:changed', src, { reason = 'profile-rejected' })
            return
        end

        MySQL.update.await([[
            UPDATE `phone_instasnap_users`
            SET `username` = ?, `name` = ?, `avatar_url` = ?, `bio` = ?, `is_business` = ?
            WHERE `identifier` = ?
        ]], { username, name, avatar, bio, instaBool(data.isBusiness) and 1 or 0, identifier })
        MySQL.prepare.await([[
            INSERT INTO `phone_instasnap_profile_settings` (`identifier`,`profile_completed`,`anonymous_mode`)
            VALUES (?, 1, ?)
            ON DUPLICATE KEY UPDATE `profile_completed` = 1, `anonymous_mode` = VALUES(`anonymous_mode`)
        ]], { identifier, instaBool(data.anonymousMode) and 1 or 0 })
        instaBroadcastChanged('profile-saved')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:toggleLike', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local postId = instaId(data.postId)
        if not postId then error('Érvénytelen poszt.') end
        local exists = MySQL.scalar.await('SELECT 1 FROM `phone_instasnap_post_likes` WHERE `post_id` = ? AND `user_identifier` = ? LIMIT 1', { postId, identifier })
        if exists then
            MySQL.update.await('DELETE FROM `phone_instasnap_post_likes` WHERE `post_id` = ? AND `user_identifier` = ?', { postId, identifier })
        else
            MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_post_likes` (`post_id`,`user_identifier`) VALUES (?, ?)', { postId, identifier })
        end
        MySQL.update.await('UPDATE `phone_instasnap_posts` SET `likes_count` = (SELECT COUNT(*) FROM `phone_instasnap_post_likes` l WHERE l.post_id = ?) WHERE `id` = ?', { postId, postId })
        instaBroadcastChanged('post-liked')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:toggleSave', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local postId = instaId(data.postId)
        if not postId then error('Érvénytelen poszt.') end
        local exists = MySQL.scalar.await('SELECT 1 FROM `phone_instasnap_post_saves` WHERE `post_id` = ? AND `user_identifier` = ? LIMIT 1', { postId, identifier })
        if exists then
            MySQL.update.await('DELETE FROM `phone_instasnap_post_saves` WHERE `post_id` = ? AND `user_identifier` = ?', { postId, identifier })
        else
            MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_post_saves` (`post_id`,`user_identifier`) VALUES (?, ?)', { postId, identifier })
        end
        TriggerClientEvent('nexus-phone:instasnap:changed', src, { reason = 'post-saved' })
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:addComment', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local postId, text = instaId(data.postId), instaText(data.text, 500)
        if not postId or text == '' then error('Érvénytelen hozzászólás.') end
        MySQL.insert.await('INSERT INTO `phone_instasnap_comments` (`id`,`post_id`,`author_identifier`,`comment_text`) VALUES (?, ?, ?, ?)', {
            instaRandomId('comment'), postId, identifier, text
        })
        MySQL.update.await('UPDATE `phone_instasnap_posts` SET `comments_count` = (SELECT COUNT(*) FROM `phone_instasnap_comments` c WHERE c.post_id = ?) WHERE `id` = ?', { postId, postId })
        instaBroadcastChanged('comment-added')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:toggleFollow', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local target = instaId(data.userId)
        if not target or target == identifier then return end
        local exists = MySQL.scalar.await('SELECT 1 FROM `phone_instasnap_follows` WHERE `follower_identifier` = ? AND `following_identifier` = ? LIMIT 1', { identifier, target })
        if exists then
            MySQL.update.await('DELETE FROM `phone_instasnap_follows` WHERE `follower_identifier` = ? AND `following_identifier` = ?', { identifier, target })
        else
            MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_follows` (`follower_identifier`,`following_identifier`) VALUES (?, ?)', { identifier, target })
        end
        MySQL.update.await('UPDATE `phone_instasnap_users` SET `following_count` = (SELECT COUNT(*) FROM `phone_instasnap_follows` f WHERE f.follower_identifier = ?) WHERE `identifier` = ?', { identifier, identifier })
        MySQL.update.await('UPDATE `phone_instasnap_users` SET `followers_count` = (SELECT COUNT(*) FROM `phone_instasnap_follows` f WHERE f.following_identifier = ?) WHERE `identifier` = ?', { target, target })
        instaBroadcastChanged('follow-changed')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:sharePost', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local postId = instaId(data.postId)
        if not postId then error('Érvénytelen poszt.') end
        MySQL.insert.await('INSERT INTO `phone_instasnap_post_shares` (`post_id`,`user_identifier`) VALUES (?, ?)', { postId, identifier })
        instaBroadcastChanged('post-shared')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:createStory', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local mediaUrl = instaUrl(data.mediaUrl)
        if not mediaUrl then error('Érvénytelen sztori média.') end
        local storyId = instaRandomId('story')
        local anonymousMode = MySQL.scalar.await('SELECT `anonymous_mode` FROM `phone_instasnap_profile_settings` WHERE `identifier` = ? LIMIT 1', { identifier })
        MySQL.insert.await([[
            INSERT INTO `phone_instasnap_stories`
                (`id`,`author_identifier`,`media_url`,`caption`,`filter_type`,`location_name`,`expires_at`)
            VALUES (?, ?, ?, NULLIF(?, ''), ?, NULLIF(?, ''), DATE_ADD(NOW(), INTERVAL 24 HOUR))
        ]], {
            storyId, identifier, mediaUrl, instaText(data.caption, 500),
            instaText(data.filter, 32) ~= '' and instaText(data.filter, 32) or 'normal', instaText(data.location, 128)
        })
        MySQL.insert.await('INSERT INTO `phone_instasnap_story_meta` (`story_id`,`metadata`) VALUES (?, ?)', {
            storyId, json.encode({ anonymous = instaBool(anonymousMode) })
        })
        instaBroadcastChanged('story-created')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:toggleStoryLike', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local storyId = instaId(data.storyId)
        if not storyId then return end
        local exists = MySQL.scalar.await('SELECT 1 FROM `phone_instasnap_story_likes` WHERE `story_id` = ? AND `user_identifier` = ? LIMIT 1', { storyId, identifier })
        if exists then
            MySQL.update.await('DELETE FROM `phone_instasnap_story_likes` WHERE `story_id` = ? AND `user_identifier` = ?', { storyId, identifier })
        else
            MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_story_likes` (`story_id`,`user_identifier`) VALUES (?, ?)', { storyId, identifier })
        end
        instaBroadcastChanged('story-liked')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:viewStory', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local storyId = instaId(data.storyId)
        if storyId then
            MySQL.insert.await('INSERT IGNORE INTO `phone_instasnap_story_views` (`story_id`,`user_identifier`) VALUES (?, ?)', { storyId, identifier })
        end
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:replyStory', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local storyId, replyText = instaId(data.storyId), instaText(data.message, 500)
        if not storyId or replyText == '' then return end
        local story = MySQL.single.await('SELECT `author_identifier` FROM `phone_instasnap_stories` WHERE `id` = ? AND (`expires_at` IS NULL OR `expires_at` > NOW()) LIMIT 1', { storyId })
        if not story then return end
        MySQL.insert.await('INSERT INTO `phone_instasnap_story_replies` (`id`,`story_id`,`author_identifier`,`reply_text`) VALUES (?, ?, ?, ?)', {
            instaRandomId('story_reply'), storyId, identifier, replyText
        })
        local targetSrc = instaSourceForIdentifier(story.author_identifier)
        if targetSrc and tostring(story.author_identifier) ~= tostring(identifier) then
            local senderName = MySQL.scalar.await('SELECT `username` FROM `phone_instasnap_users` WHERE `identifier` = ? LIMIT 1', { identifier }) or 'Valaki'
            TriggerClientEvent('nexus-phone:notification', targetSrc, {
                appId = 'instasnap', title = 'InstaSnap sztoriválasz',
                body = tostring(senderName) .. ': ' .. replyText, time = os.date('%H:%M')
            })
        end
        instaBroadcastChanged('story-replied')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:shareStory', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local storyId = instaId(data.storyId)
        if not storyId then return end
        local exists = MySQL.scalar.await('SELECT 1 FROM `phone_instasnap_stories` WHERE `id` = ? AND (`expires_at` IS NULL OR `expires_at` > NOW()) LIMIT 1', { storyId })
        if not exists then return end
        MySQL.insert.await('INSERT INTO `phone_instasnap_story_shares` (`story_id`,`user_identifier`) VALUES (?, ?)', { storyId, identifier })
        instaBroadcastChanged('story-shared')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:startLive', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        MySQL.update.await('UPDATE `phone_instasnap_lives` SET `is_live` = 0, `ended_at` = NOW() WHERE `streamer_identifier` = ? AND `is_live` = 1', { identifier })
        local liveId = instaId(data.id) or instaRandomId('live')
        MySQL.insert.await('INSERT INTO `phone_instasnap_lives` (`id`,`streamer_identifier`,`title`,`category`) VALUES (?, ?, ?, ?)', {
            liveId, identifier, instaText(data.title, 255), instaText(data.category, 128)
        })
        instaBroadcastChanged('live-started')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:endLive', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local liveId = instaId(data.liveId)
        if not liveId then return end
        MySQL.update.await('UPDATE `phone_instasnap_lives` SET `is_live` = 0, `ended_at` = NOW() WHERE `id` = ? AND `streamer_identifier` = ?', { liveId, identifier })
        instaBroadcastChanged('live-ended')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:joinLive', function(data)
    local src = source
    instaRun(src, data, function()
        local liveId = instaId(data.liveId)
        if liveId then MySQL.update.await('UPDATE `phone_instasnap_lives` SET `viewers_count` = `viewers_count` + 1 WHERE `id` = ? AND `is_live` = 1', { liveId }) end
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:liveComment', function(data)
    local src = source
    instaRun(src, data, function(identifier)
        local liveId, message = instaId(data.liveId), instaText(data.message, 500)
        if not liveId or message == '' then return end
        local activeLive = MySQL.scalar.await('SELECT 1 FROM `phone_instasnap_lives` WHERE `id` = ? AND `is_live` = 1 LIMIT 1', { liveId })
        if not activeLive then return end
        MySQL.insert.await('INSERT INTO `phone_instasnap_live_messages` (`id`,`live_id`,`author_identifier`,`message_text`) VALUES (?, ?, ?, ?)', {
            instaRandomId('live_message'), liveId, identifier, message
        })
        instaBroadcastChanged('live-comment')
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:topUpWallet', function(data)
    local src = source
    instaRun(src, data, function(identifier, requestDevice)
        local amount = math.floor(instaNumber(data.amount))
        local allowed = amount == 500 or amount == 1000 or amount == 2500 or amount == 5000 or amount == 10000
        local currentBalance = MySQL.scalar.await('SELECT `balance` FROM `phone_instasnap_wallets` WHERE `identifier` = ?', { identifier })
        if not allowed then
            instaWalletResult(src, false, 'Érvénytelen feltöltési összeg.', currentBalance, nil, nil, requestDevice)
            return
        end

        local bankBalance, bankProvider = nil, nil
        if Bridge and Bridge.GetBankBalance then
            bankBalance, bankProvider = Bridge.GetBankBalance(src)
        end
        if bankBalance == nil then
            instaWalletResult(src, false, 'A banki kapcsolat nem érhető el. Próbáld újra, vagy szólj egy adminnak.', currentBalance, nil, bankProvider, requestDevice)
            return
        end
        if bankBalance < amount then
            instaWalletResult(src, false, ('Nincs elegendő banki fedezet. Elérhető: $%d, szükséges: $%d.'):format(bankBalance, amount), currentBalance, bankBalance, bankProvider, requestDevice)
            return
        end
        if not Bridge.RemoveBankMoney(src, amount, 'InstaSnap Live feltöltés') then
            local refreshedBalance = Bridge.GetBankBalance(src)
            instaWalletResult(src, false, 'A bank engedélyezte az egyenleget, de a terhelés nem sikerült. Próbáld újra.', currentBalance, refreshedBalance, bankProvider, requestDevice)
            return
        end

        local updated = MySQL.update.await('UPDATE `phone_instasnap_wallets` SET `balance` = `balance` + ? WHERE `identifier` = ?', { amount, identifier })
        if instaNumber(updated) < 1 then
            if Bridge.AddBankMoney then Bridge.AddBankMoney(src, amount, 'InstaSnap feltöltés visszatérítés') end
            error('A Live-egyenleg jóváírása nem sikerült.')
        end

        local newBalance = MySQL.scalar.await('SELECT `balance` FROM `phone_instasnap_wallets` WHERE `identifier` = ?', { identifier })
        MySQL.insert.await([[
            INSERT INTO `phone_instasnap_wallet_transactions`
                (`id`,`identifier`,`amount`,`transaction_type`,`description`)
            VALUES (?, ?, ?, 'topup', ?)
        ]], { instaRandomId('wallet_topup'), identifier, amount, 'Live-egyenleg feltöltés' })
        TriggerClientEvent('nexus-phone:bankTransaction', src, {
            id = instaRandomId('instasnap_topup'), label = 'InstaSnap Live egyenleg feltöltés', amount = -amount
        })
        local remainingBankBalance = Bridge.GetBankBalance(src)
        instaWalletResult(src, true, ('Sikeres feltöltés: $%d'):format(amount), newBalance, remainingBankBalance, bankProvider, requestDevice)
    end)
end)

RegisterNetEvent('nexus-phone:instasnap:sendTip', function(data)
    local src = source
    instaRun(src, data, function(identifier, requestDevice)
        local liveId = instaId(data.liveId)
        local amount = math.max(0, math.min(1000000, math.floor(instaNumber(data.amount))))
        if not liveId or amount <= 0 then return end
        local gift = instaText(data.giftName, 96)
        local messageId = instaId(data.messageId) or instaRandomId('live_tip')

        local live = MySQL.single.await('SELECT `streamer_identifier` FROM `phone_instasnap_lives` WHERE `id` = ? AND `is_live` = 1 LIMIT 1', { liveId })
        local currentBalance = MySQL.scalar.await('SELECT `balance` FROM `phone_instasnap_wallets` WHERE `identifier` = ?', { identifier })
        if not live then
            instaWalletResult(src, false, 'Ez az élő adás már befejeződött.', currentBalance, nil, nil, requestDevice)
            return
        end
        if tostring(live.streamer_identifier) == tostring(identifier) then
            instaWalletResult(src, false, 'A saját élő adásodnak nem küldhetsz ajándékot.', currentBalance, nil, nil, requestDevice)
            return
        end

        local debited = MySQL.update.await('UPDATE `phone_instasnap_wallets` SET `balance` = `balance` - ? WHERE `identifier` = ? AND `balance` >= ?', { amount, identifier, amount })
        if instaNumber(debited) < 1 then
            instaWalletResult(src, false, 'Nincs elegendő InstaSnap Live-egyenleged.', currentBalance, nil, nil, requestDevice)
            return
        end

        local inserted, insertError = pcall(function()
            MySQL.insert.await([[
                INSERT INTO `phone_instasnap_live_messages`
                    (`id`,`live_id`,`author_identifier`,`message_text`,`is_tip`,`tip_amount`,`tip_gift`)
                VALUES (?, ?, ?, ?, 1, ?, NULLIF(?, ''))
            ]], { messageId, liveId, identifier, 'Ajándékot küldött: ' .. gift, amount, gift })
            MySQL.prepare.await([[
                INSERT INTO `phone_instasnap_wallets` (`identifier`,`balance`) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE `balance` = `balance` + VALUES(`balance`)
            ]], { tostring(live.streamer_identifier), amount })
            MySQL.insert.await([[
                INSERT INTO `phone_instasnap_wallet_transactions`
                    (`id`,`identifier`,`amount`,`transaction_type`,`description`,`counterparty_identifier`)
                VALUES (?, ?, ?, 'gift_sent', ?, ?)
            ]], { instaRandomId('gift_sent'), identifier, -amount, gift ~= '' and gift or 'Live-ajándék', tostring(live.streamer_identifier) })
            MySQL.insert.await([[
                INSERT INTO `phone_instasnap_wallet_transactions`
                    (`id`,`identifier`,`amount`,`transaction_type`,`description`,`counterparty_identifier`)
                VALUES (?, ?, ?, 'gift_received', ?, ?)
            ]], { instaRandomId('gift_received'), tostring(live.streamer_identifier), amount, gift ~= '' and gift or 'Live-ajándék', identifier })
        end)
        if not inserted then
            MySQL.update.await('UPDATE `phone_instasnap_wallets` SET `balance` = `balance` + ? WHERE `identifier` = ?', { amount, identifier })
            MySQL.update.await('UPDATE `phone_instasnap_wallets` SET `balance` = GREATEST(0, `balance` - ?) WHERE `identifier` = ?', { amount, tostring(live.streamer_identifier) })
            error(insertError)
        end

        local newBalance = MySQL.scalar.await('SELECT `balance` FROM `phone_instasnap_wallets` WHERE `identifier` = ?', { identifier })
        instaWalletResult(src, true, ('%s elküldve.'):format(gift ~= '' and gift or 'Ajándék'), newBalance, nil, nil, requestDevice)
        local streamerSrc = instaSourceForIdentifier(live.streamer_identifier)
        if streamerSrc then
            TriggerClientEvent('nexus-phone:notification', streamerSrc, {
                appId = 'instasnap', title = 'Új Live ajándék',
                body = ('$%d értékben ajándékot kaptál.'):format(amount), time = os.date('%H:%M')
            })
        end
        instaBroadcastChanged('live-tip')
    end)
end)
