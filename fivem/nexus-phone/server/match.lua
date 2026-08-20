local matchSchemaReady = false
local matchMessageCooldown = {}

local MATCH_SCHEMA = {
    [[CREATE TABLE IF NOT EXISTS `phone_match_profiles` (
        `identifier` VARCHAR(64) NOT NULL,
        `username` VARCHAR(32) NOT NULL,
        `display_name` VARCHAR(96) NOT NULL,
        `age` TINYINT UNSIGNED NOT NULL,
        `gender` VARCHAR(16) NOT NULL DEFAULT 'other',
        `interested_in` VARCHAR(16) NOT NULL DEFAULT 'everyone',
        `bio` VARCHAR(700) NOT NULL DEFAULT '',
        `job_label` VARCHAR(96) NOT NULL DEFAULT 'Munkanélküli',
        `avatar_url` VARCHAR(1024) NOT NULL,
        `photos` LONGTEXT NOT NULL,
        `interests` LONGTEXT NOT NULL,
        `max_distance` FLOAT NOT NULL DEFAULT 15,
        `discoverable` TINYINT(1) NOT NULL DEFAULT 1,
        `verified` TINYINT(1) NOT NULL DEFAULT 0,
        `last_seen` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`identifier`),
        UNIQUE KEY `idx_match_username` (`username`),
        KEY `idx_match_discoverable` (`discoverable`,`last_seen`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_match_swipes` (
        `from_identifier` VARCHAR(64) NOT NULL,
        `to_identifier` VARCHAR(64) NOT NULL,
        `action` VARCHAR(16) NOT NULL,
        `active` TINYINT(1) NOT NULL DEFAULT 1,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`from_identifier`,`to_identifier`),
        KEY `idx_match_swipes_target` (`to_identifier`,`action`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_match_matches` (
        `id` VARCHAR(64) NOT NULL,
        `user_a` VARCHAR(64) NOT NULL,
        `user_b` VARCHAR(64) NOT NULL,
        `active` TINYINT(1) NOT NULL DEFAULT 1,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `last_message_at` TIMESTAMP NULL DEFAULT NULL,
        `ended_at` TIMESTAMP NULL DEFAULT NULL,
        `ended_by` VARCHAR(64) NULL DEFAULT NULL,
        `end_reason` VARCHAR(24) NULL DEFAULT NULL,
        PRIMARY KEY (`id`),
        UNIQUE KEY `idx_match_pair` (`user_a`,`user_b`),
        KEY `idx_match_user_a` (`user_a`,`active`),
        KEY `idx_match_user_b` (`user_b`,`active`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_match_messages` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        `match_id` VARCHAR(64) NOT NULL,
        `sender_identifier` VARCHAR(64) NOT NULL,
        `message_text` VARCHAR(500) NOT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `read_at` TIMESTAMP NULL DEFAULT NULL,
        PRIMARY KEY (`id`),
        KEY `idx_match_messages` (`match_id`,`id`),
        KEY `idx_match_unread` (`match_id`,`sender_identifier`,`read_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_match_blocks` (
        `blocker_identifier` VARCHAR(64) NOT NULL,
        `blocked_identifier` VARCHAR(64) NOT NULL,
        `active` TINYINT(1) NOT NULL DEFAULT 1,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`blocker_identifier`,`blocked_identifier`),
        KEY `idx_match_blocked` (`blocked_identifier`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `phone_match_activity` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        `actor_identifier` VARCHAR(64) NOT NULL,
        `target_identifier` VARCHAR(64) NULL DEFAULT NULL,
        `match_id` VARCHAR(64) NULL DEFAULT NULL,
        `event_type` VARCHAR(32) NOT NULL,
        `event_data` LONGTEXT NULL DEFAULT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        KEY `idx_match_activity_actor` (`actor_identifier`,`id`),
        KEY `idx_match_activity_target` (`target_identifier`,`id`),
        KEY `idx_match_activity_match` (`match_id`,`id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[ALTER TABLE `phone_match_swipes` ADD COLUMN IF NOT EXISTS `active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `action`]],
    [[ALTER TABLE `phone_match_matches` ADD COLUMN IF NOT EXISTS `ended_at` TIMESTAMP NULL DEFAULT NULL AFTER `last_message_at`]],
    [[ALTER TABLE `phone_match_matches` ADD COLUMN IF NOT EXISTS `ended_by` VARCHAR(64) NULL DEFAULT NULL AFTER `ended_at`]],
    [[ALTER TABLE `phone_match_matches` ADD COLUMN IF NOT EXISTS `end_reason` VARCHAR(24) NULL DEFAULT NULL AFTER `ended_by`]],
    [[ALTER TABLE `phone_match_blocks` ADD COLUMN IF NOT EXISTS `active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `blocked_identifier`]],
    [[ALTER TABLE `phone_match_blocks` ADD COLUMN IF NOT EXISTS `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`]],
}

local function cfg()
    return type(Config.Match) == 'table' and Config.Match or {}
end

local function text(value, maxLength)
    if type(value) ~= 'string' and type(value) ~= 'number' then return '' end
    local clean = tostring(value):gsub('[%z\1-\8\11\12\14-\31]', '')
    clean = clean:gsub('^%s+', ''):gsub('%s+$', '')
    maxLength = tonumber(maxLength) or 128
    if #clean > maxLength then clean = clean:sub(1, maxLength) end
    return clean
end

local function safeIdentifier(value)
    local clean = text(value, 64)
    return clean ~= '' and clean or nil
end

local function username(value)
    local clean = text(value, 32):lower():gsub('%s+', '_'):gsub('[^%w_%.]', '')
    clean = clean:gsub('^[%._]+', ''):gsub('[%._]+$', '')
    if #clean < 3 then return nil end
    return clean:sub(1, 32)
end

local function imageUrl(value)
    local clean = text(value, 1024)
    if clean:match('^https?://') then return clean end
    return nil
end

local function decodeArray(value)
    if type(value) == 'table' then return value end
    if type(value) ~= 'string' or value == '' then return {} end
    local ok, decoded = pcall(json.decode, value)
    return ok and type(decoded) == 'table' and decoded or {}
end

local function sanitizePhotos(value)
    local output, seen = {}, {}
    for _, item in ipairs(type(value) == 'table' and value or {}) do
        local url = imageUrl(item)
        if url and not seen[url] then
            seen[url] = true
            output[#output + 1] = url
            if #output >= (tonumber(cfg().MaxPhotos) or 6) then break end
        end
    end
    return output
end

local function sanitizeInterests(value)
    local output, seen = {}, {}
    for _, item in ipairs(type(value) == 'table' and value or {}) do
        local clean = text(item, 32)
        local key = clean:lower()
        if clean ~= '' and not seen[key] then
            seen[key] = true
            output[#output + 1] = clean
            if #output >= (tonumber(cfg().MaxInterests) or 8) then break end
        end
    end
    return output
end

local function normalizeGender(value, allowEveryone)
    local normalized = text(value, 16):lower()
    if allowEveryone and normalized == 'everyone' then return 'everyone' end
    if normalized == 'male' or normalized == 'female' or normalized == 'other' then return normalized end
    return allowEveryone and 'everyone' or 'other'
end

local function bool(value)
    return value == true or value == 1 or value == '1'
end

local function activeContext(src, request)
    local active = GetActivePhoneDevice and GetActivePhoneDevice(src) or nil
    if not active then return nil, 'no_active_phone' end
    request = type(request) == 'table' and request or {}
    if request.deviceId and tostring(request.deviceId) ~= tostring(active.deviceId) then return nil, 'device_mismatch' end
    if request.phoneId and tostring(request.phoneId) ~= tostring(active.phoneId) then return nil, 'phone_mismatch' end
    return active
end

local function contextPayload(active)
    return {
        deviceId = active and active.deviceId or nil,
        phoneId = active and active.phoneId or nil,
    }
end

local function sendError(src, active, message, code)
    local payload = contextPayload(active)
    payload.message = message or 'Ismeretlen Match hiba.'
    payload.code = code
    TriggerClientEvent('nexus-phone:match:error', src, payload)
end

local function waitForSchema()
    for _ = 1, 100 do
        if matchSchemaReady then return true end
        Wait(50)
    end
    return matchSchemaReady
end

local function logMatchActivity(actorIdentifier, eventType, targetIdentifier, matchId, eventData)
    if not matchSchemaReady then return end
    actorIdentifier = safeIdentifier(actorIdentifier)
    eventType = text(eventType, 32)
    if not actorIdentifier or eventType == '' then return end

    local encoded = nil
    if type(eventData) == 'table' then
        local ok, result = pcall(json.encode, eventData)
        if ok then encoded = result end
    elseif eventData ~= nil then
        encoded = text(eventData, 4000)
    end

    MySQL.insert.await([[
        INSERT INTO `phone_match_activity`
            (`actor_identifier`,`target_identifier`,`match_id`,`event_type`,`event_data`)
        VALUES (?, ?, ?, ?, ?)
    ]], { actorIdentifier, safeIdentifier(targetIdentifier), text(matchId, 64) ~= '' and text(matchId, 64) or nil, eventType, encoded })
end

local function profileDefaults(src)
    if Bridge and Bridge.GetMatchProfileDefaults then
        return Bridge.GetMatchProfileDefaults(src) or {}
    end
    local identifier, name = Bridge.GetPlayerIdentity(src)
    return {
        identifier = identifier,
        displayName = name or GetPlayerName(src) or 'Nexus felhasználó',
        age = nil,
        gender = nil,
        jobName = 'unemployed',
        jobLabel = 'Munkanélküli',
    }
end

local function sourceForIdentifier(identifier)
    identifier = tostring(identifier or '')
    for _, rawSource in ipairs(GetPlayers()) do
        local playerSource = tonumber(rawSource)
        if playerSource and tostring(Bridge.GetIdentifier(playerSource)) == identifier then
            return playerSource
        end
    end
    return nil
end

local function getCoords(src)
    src = tonumber(src)
    if not src then return nil end
    local ped = GetPlayerPed(src)
    if not ped or ped <= 0 or not DoesEntityExist(ped) then return nil end
    local coords = GetEntityCoords(ped)
    if not coords then return nil end
    return { x = coords.x + 0.0, y = coords.y + 0.0, z = coords.z + 0.0 }
end

local function distanceKm(a, b)
    if not a or not b then return nil end
    local dx, dy, dz = a.x - b.x, a.y - b.y, a.z - b.z
    local meters = math.sqrt((dx * dx) + (dy * dy) + (dz * dz))
    return math.floor((meters / 1000.0) * 10 + 0.5) / 10
end

local function profileFromRow(row)
    if not row then return nil end
    local photos = sanitizePhotos(decodeArray(row.photos))
    local avatar = imageUrl(row.avatar_url) or photos[1]
    if avatar and #photos == 0 then photos[1] = avatar end
    return {
        id = tostring(row.identifier),
        username = row.username,
        displayName = row.display_name,
        name = row.display_name,
        age = tonumber(row.age) or 18,
        gender = normalizeGender(row.gender, false),
        interestedIn = normalizeGender(row.interested_in, true),
        bio = row.bio or '',
        job = row.job_label or 'Munkanélküli',
        avatar = avatar,
        photos = photos,
        interests = sanitizeInterests(decodeArray(row.interests)),
        maxDistance = tonumber(row.max_distance) or (tonumber(cfg().DefaultDistanceKm) or 15),
        discoverable = bool(row.discoverable),
        verified = bool(row.verified),
        lastSeen = tonumber(row.last_seen_unix) and tonumber(row.last_seen_unix) * 1000 or nil,
    }
end

local function loadProfile(identifier)
    return profileFromRow(MySQL.single.await([[
        SELECT `identifier`,`username`,`display_name`,`age`,`gender`,`interested_in`,`bio`,`job_label`,
               `avatar_url`,`photos`,`interests`,`max_distance`,`discoverable`,`verified`,
               UNIX_TIMESTAMP(`last_seen`) AS `last_seen_unix`
        FROM `phone_match_profiles` WHERE `identifier` = ? LIMIT 1
    ]], { identifier }))
end

local function commonInterests(left, right)
    local rightSet, common = {}, {}
    for _, item in ipairs(right or {}) do rightSet[tostring(item):lower()] = true end
    for _, item in ipairs(left or {}) do
        if rightSet[tostring(item):lower()] then common[#common + 1] = item end
    end
    return common
end

local function reciprocalPreference(owner, candidate)
    if owner.interestedIn ~= 'everyone' and candidate.gender ~= owner.interestedIn then return false end
    if candidate.interestedIn ~= 'everyone' and owner.gender ~= candidate.interestedIn then return false end
    return true
end

local function decorateProfile(owner, candidate, ownerCoords)
    local targetSource = sourceForIdentifier(candidate.id)
    local online = targetSource ~= nil
    local dist = online and distanceKm(ownerCoords, getCoords(targetSource)) or nil
    local common = commonInterests(owner.interests, candidate.interests)
    local score = 58 + math.min(28, #common * 7)
    if dist then score = score + math.max(0, 12 - math.floor(dist * 1.3)) end
    if online then score = score + 3 end
    if candidate.verified then score = score + 2 end
    score = math.max(55, math.min(99, score))

    candidate.online = online
    candidate.distanceKm = dist
    candidate.commonInterests = common
    candidate.matchRate = score
    candidate.maxDistance = nil
    candidate.interestedIn = nil
    candidate.discoverable = nil
    return candidate
end

local function loadDiscovery(src, identifier, owner)
    if not owner or not owner.discoverable then return {} end
    local limit = math.max(10, math.min(100, tonumber(cfg().DiscoveryLimit) or 60))
    local rows = MySQL.query.await([[
        SELECT p.`identifier`,p.`username`,p.`display_name`,p.`age`,p.`gender`,p.`interested_in`,p.`bio`,p.`job_label`,
               p.`avatar_url`,p.`photos`,p.`interests`,p.`max_distance`,p.`discoverable`,p.`verified`,
               UNIX_TIMESTAMP(p.`last_seen`) AS `last_seen_unix`
        FROM `phone_match_profiles` p
        WHERE p.`identifier` <> ?
          AND p.`discoverable` = 1
          AND NOT EXISTS (
              SELECT 1 FROM `phone_match_blocks` b
              WHERE b.`active` = 1 AND ((b.`blocker_identifier` = ? AND b.`blocked_identifier` = p.`identifier`)
                 OR (b.`blocker_identifier` = p.`identifier` AND b.`blocked_identifier` = ?))
          )
          AND NOT EXISTS (
              SELECT 1 FROM `phone_match_swipes` s
              WHERE s.`from_identifier` = ? AND s.`to_identifier` = p.`identifier` AND s.`active` = 1
          )
          AND NOT EXISTS (
              SELECT 1 FROM `phone_match_matches` m
              WHERE m.`active` = 1 AND ((m.`user_a` = ? AND m.`user_b` = p.`identifier`) OR (m.`user_b` = ? AND m.`user_a` = p.`identifier`))
          )
        ORDER BY p.`last_seen` DESC
        LIMIT ?
    ]], { identifier, identifier, identifier, identifier, identifier, identifier, limit * 3 }) or {}

    local ownerCoords = getCoords(src)
    local output = {}
    for _, row in ipairs(rows) do
        local candidate = profileFromRow(row)
        if candidate and candidate.avatar and reciprocalPreference(owner, candidate) then
            local decorated = decorateProfile(owner, candidate, ownerCoords)
            if not decorated.distanceKm or decorated.distanceKm <= owner.maxDistance then
                output[#output + 1] = decorated
                if #output >= limit then break end
            end
        end
    end

    table.sort(output, function(a, b)
        if a.online ~= b.online then return a.online end
        if (a.matchRate or 0) ~= (b.matchRate or 0) then return (a.matchRate or 0) > (b.matchRate or 0) end
        if a.distanceKm and b.distanceKm and a.distanceKm ~= b.distanceKm then return a.distanceKm < b.distanceKm end
        return (a.displayName or '') < (b.displayName or '')
    end)
    return output
end

local function partnerIdForMatch(row, identifier)
    return tostring(row.user_a) == tostring(identifier) and tostring(row.user_b) or tostring(row.user_a)
end

local function matchRows(identifier)
    return MySQL.query.await([[
        SELECT `id`,`user_a`,`user_b`,UNIX_TIMESTAMP(`created_at`) AS `created_unix`,
               UNIX_TIMESTAMP(`last_message_at`) AS `last_message_unix`
        FROM `phone_match_matches`
        WHERE `active` = 1 AND (`user_a` = ? OR `user_b` = ?)
        ORDER BY COALESCE(`last_message_at`,`created_at`) DESC
        LIMIT 100
    ]], { identifier, identifier }) or {}
end

local function loadMatchSummaries(src, identifier, owner)
    local output, ownerCoords = {}, getCoords(src)
    for _, row in ipairs(matchRows(identifier)) do
        local partnerId = partnerIdForMatch(row, identifier)
        local partner = loadProfile(partnerId)
        if partner then
            partner = decorateProfile(owner, partner, ownerCoords)
            local last = MySQL.single.await([[
                SELECT `sender_identifier`,`message_text`,UNIX_TIMESTAMP(`created_at`) AS `created_unix`
                FROM `phone_match_messages` WHERE `match_id` = ? ORDER BY `id` DESC LIMIT 1
            ]], { row.id })
            local unread = tonumber(MySQL.scalar.await([[
                SELECT COUNT(*) FROM `phone_match_messages`
                WHERE `match_id` = ? AND `sender_identifier` <> ? AND `read_at` IS NULL
            ]], { row.id, identifier })) or 0
            output[#output + 1] = {
                matchId = tostring(row.id),
                matchedAt = tonumber(row.created_unix) and tonumber(row.created_unix) * 1000 or nil,
                partner = partner,
                lastMessage = last and last.message_text or 'Új Match! Köszönj be.',
                lastMessageAt = last and tonumber(last.created_unix) and tonumber(last.created_unix) * 1000 or nil,
                lastMessageMine = last and tostring(last.sender_identifier) == tostring(identifier) or false,
                unreadCount = unread,
            }
        end
    end
    return output
end

local function sendState(src, active)
    if not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    if not identifier then return end
    local defaults = profileDefaults(src)
    local profile = loadProfile(identifier)

    if profile then
        MySQL.update.await('UPDATE `phone_match_profiles` SET `job_label` = ?, `last_seen` = NOW() WHERE `identifier` = ?', {
            text(defaults.jobLabel or defaults.jobName or profile.job, 96), identifier
        })
        profile.job = text(defaults.jobLabel or defaults.jobName or profile.job, 96)
        profile.lastSeen = os.time() * 1000
    end

    local payload = contextPayload(active)
    payload.profileComplete = profile ~= nil and profile.avatar ~= nil
    payload.profile = profile
    payload.defaults = {
        displayName = text(defaults.displayName, 96),
        age = tonumber(defaults.age),
        gender = normalizeGender(defaults.gender, false),
        job = text(defaults.jobLabel or defaults.jobName, 96),
    }
    payload.discovery = profile and loadDiscovery(src, identifier, profile) or {}
    payload.matches = profile and loadMatchSummaries(src, identifier, profile) or {}
    payload.stats = {
        matches = profile and #(payload.matches or {}) or 0,
        likesReceived = profile and (tonumber(MySQL.scalar.await([[
            SELECT COUNT(*) FROM `phone_match_swipes`
            WHERE `to_identifier` = ? AND `action` IN ('like','superlike') AND `active` = 1
        ]], { identifier })) or 0) or 0,
    }
    TriggerClientEvent('nexus-phone:match:state', src, payload)
end

local function notifyMatch(targetSource, title, body, payload)
    if not targetSource then return end
    if NexusPhonePushNotification then
        NexusPhonePushNotification(targetSource, {
            appId = 'match',
            title = title,
            body = body,
            payload = payload or {},
            tile = 'bg-gradient-to-tr from-rose-500 via-pink-500 to-orange-400',
        })
    end
end

local function validMatchFor(identifier, matchId)
    matchId = text(matchId, 64)
    if matchId == '' then return nil end
    return MySQL.single.await([[
        SELECT `id`,`user_a`,`user_b`,`active` FROM `phone_match_matches`
        WHERE `id` = ? AND `active` = 1 AND (`user_a` = ? OR `user_b` = ?) LIMIT 1
    ]], { matchId, identifier, identifier })
end

CreateThread(function()
    while GetResourceState('oxmysql') ~= 'started' do Wait(250) end
    local ok, err = pcall(function()
        for _, statement in ipairs(MATCH_SCHEMA) do MySQL.query.await(statement) end
    end)
    matchSchemaReady = ok
    if ok then
        print('^2[NEXUS PHONE]^7 Match database ready ✓')
    else
        print(('^1[NEXUS PHONE]^7 Match database error: %s'):format(tostring(err)))
    end
end)

RegisterNetEvent('nexus-phone:match:getState', function(data)
    local src = source
    if cfg().Enabled == false then return end
    local active = activeContext(src, data)
    if not active then return end
    sendState(src, active)
end)

RegisterNetEvent('nexus-phone:match:saveProfile', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active, contextError = activeContext(src, data)
    if not active then return end
    if not waitForSchema() then return sendError(src, active, 'A Match adatbázis még nem áll készen.', 'db_not_ready') end

    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    local defaults = profileDefaults(src)
    local user = username(data.username)
    local displayName = text(data.displayName or data.name, 96)
    local minAge = tonumber(cfg().MinAge) or 18
    local maxAge = tonumber(cfg().MaxAge) or 80
    local age = math.floor(tonumber(data.age) or tonumber(defaults.age) or minAge)
    local gender = normalizeGender(data.gender or defaults.gender, false)
    local interestedIn = normalizeGender(data.interestedIn, true)
    local bio = text(data.bio, tonumber(cfg().MaxBioLength) or 600)
    local photos = sanitizePhotos(data.photos)
    local avatar = imageUrl(data.avatar) or photos[1]
    local interests = sanitizeInterests(data.interests)
    local maxDistance = tonumber(data.maxDistance) or tonumber(cfg().DefaultDistanceKm) or 15
    maxDistance = math.max(1, math.min(tonumber(cfg().MaxDistanceKm) or 50, maxDistance))

    if not identifier then return sendError(src, active, 'A karakterazonosító nem kérhető le.', 'identifier_missing') end
    if not user then return sendError(src, active, 'A felhasználónév legalább 3 karakter legyen, és csak betűt, számot, pontot vagy aláhúzást tartalmazhat.', 'invalid_username') end
    if #displayName < 2 then return sendError(src, active, 'Adj meg egy megjelenített nevet.', 'invalid_name') end
    if age < minAge or age > maxAge then return sendError(src, active, ('Az életkor %d és %d között lehet.'):format(minAge, maxAge), 'invalid_age') end
    if not avatar then return sendError(src, active, 'Válassz legalább egy profilképet a Galériából.', 'avatar_required') end
    if photos[1] ~= avatar then
        local nextPhotos = { avatar }
        for _, url in ipairs(photos) do if url ~= avatar then nextPhotos[#nextPhotos + 1] = url end end
        photos = sanitizePhotos(nextPhotos)
    end

    local collision = MySQL.single.await('SELECT `identifier` FROM `phone_match_profiles` WHERE `username` = ? AND `identifier` <> ? LIMIT 1', { user, identifier })
    if collision then return sendError(src, active, 'Ez a felhasználónév már foglalt.', 'username_taken') end

    MySQL.prepare.await([[
        INSERT INTO `phone_match_profiles`
            (`identifier`,`username`,`display_name`,`age`,`gender`,`interested_in`,`bio`,`job_label`,`avatar_url`,`photos`,`interests`,`max_distance`,`discoverable`,`last_seen`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
        ON DUPLICATE KEY UPDATE
            `username` = VALUES(`username`), `display_name` = VALUES(`display_name`), `age` = VALUES(`age`),
            `gender` = VALUES(`gender`), `interested_in` = VALUES(`interested_in`), `bio` = VALUES(`bio`),
            `job_label` = VALUES(`job_label`), `avatar_url` = VALUES(`avatar_url`), `photos` = VALUES(`photos`),
            `interests` = VALUES(`interests`), `max_distance` = VALUES(`max_distance`),
            `discoverable` = VALUES(`discoverable`), `last_seen` = NOW()
    ]], {
        identifier, user, displayName, age, gender, interestedIn, bio,
        text(defaults.jobLabel or defaults.jobName, 96), avatar, json.encode(photos), json.encode(interests),
        maxDistance, data.discoverable == false and 0 or 1
    })

    logMatchActivity(identifier, 'profile_saved', nil, nil, {
        username = user, displayName = displayName, age = age, gender = gender,
        interestedIn = interestedIn, photoCount = #photos, interestCount = #interests,
        maxDistance = maxDistance, discoverable = data.discoverable ~= false
    })

    local payload = contextPayload(active)
    payload.success = true
    payload.username = user
    TriggerClientEvent('nexus-phone:match:profileSaved', src, payload)
    sendState(src, active)
end)

RegisterNetEvent('nexus-phone:match:swipe', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    local target = safeIdentifier(data.targetId)
    local action = text(data.action, 16):lower()
    if not identifier or not target or target == identifier then return end
    if action ~= 'pass' and action ~= 'like' and action ~= 'superlike' then return end
    if not loadProfile(identifier) or not loadProfile(target) then return end

    local blocked = MySQL.scalar.await([[
        SELECT 1 FROM `phone_match_blocks`
        WHERE `active` = 1 AND ((`blocker_identifier` = ? AND `blocked_identifier` = ?)
           OR (`blocker_identifier` = ? AND `blocked_identifier` = ?)) LIMIT 1
    ]], { identifier, target, target, identifier })
    if blocked then return end

    MySQL.prepare.await([[
        INSERT INTO `phone_match_swipes` (`from_identifier`,`to_identifier`,`action`,`active`)
        VALUES (?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE `action` = VALUES(`action`), `active` = 1, `updated_at` = NOW()
    ]], { identifier, target, action })
    logMatchActivity(identifier, action, target, nil, { action = action })

    local matched = false
    local matchId = nil
    if action == 'like' or action == 'superlike' then
        local reciprocal = MySQL.single.await([[
            SELECT `action` FROM `phone_match_swipes`
            WHERE `from_identifier` = ? AND `to_identifier` = ? AND `action` IN ('like','superlike') AND `active` = 1 LIMIT 1
        ]], { target, identifier })
        if reciprocal then
            local userA, userB = identifier, target
            if userA > userB then userA, userB = userB, userA end
            local existing = MySQL.single.await('SELECT `id` FROM `phone_match_matches` WHERE `user_a` = ? AND `user_b` = ? LIMIT 1', { userA, userB })
            matchId = existing and tostring(existing.id) or ('match_%d_%06d'):format(os.time(), math.random(0, 999999))
            MySQL.prepare.await([[
                INSERT INTO `phone_match_matches` (`id`,`user_a`,`user_b`,`active`,`ended_at`,`ended_by`,`end_reason`)
                VALUES (?, ?, ?, 1, NULL, NULL, NULL)
                ON DUPLICATE KEY UPDATE `active` = 1, `ended_at` = NULL, `ended_by` = NULL, `end_reason` = NULL
            ]], { matchId, userA, userB })
            matched = true
            logMatchActivity(identifier, 'match_created', target, matchId, { reciprocalAction = reciprocal.action, action = action })

            local me = loadProfile(identifier)
            local them = loadProfile(target)
            local targetSource = sourceForIdentifier(target)
            notifyMatch(src, '🔥 Új Match!', ('Matcheltél %s felhasználóval!'):format(them and them.displayName or 'valakivel'), { matchId = matchId })
            notifyMatch(targetSource, '🔥 Új Match!', ('Matcheltél %s felhasználóval!'):format(me and me.displayName or 'valakivel'), { matchId = matchId })
            if targetSource then TriggerClientEvent('nexus-phone:match:changed', targetSource, { reason = 'new_match' }) end
        end
    end

    local payload = contextPayload(active)
    payload.matched = matched
    payload.matchId = matchId
    payload.targetId = target
    payload.profile = matched and loadProfile(target) or nil
    TriggerClientEvent('nexus-phone:match:swipeResult', src, payload)
    sendState(src, active)
end)

RegisterNetEvent('nexus-phone:match:resetPasses', function(data)
    local src = source
    local active = activeContext(src, data)
    if not active or not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    if not identifier then return end
    local affected = MySQL.update.await("UPDATE `phone_match_swipes` SET `active` = 0, `updated_at` = NOW() WHERE `from_identifier` = ? AND `action` = 'pass' AND `active` = 1", { identifier })
    logMatchActivity(identifier, 'passes_reset', nil, nil, { affected = tonumber(affected) or 0 })
    sendState(src, active)
end)

RegisterNetEvent('nexus-phone:match:getMessages', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    local row = identifier and validMatchFor(identifier, data.matchId) or nil
    if not row then return sendError(src, active, 'Ez a Match már nem aktív.', 'match_inactive') end

    MySQL.update.await('UPDATE `phone_match_messages` SET `read_at` = NOW() WHERE `match_id` = ? AND `sender_identifier` <> ? AND `read_at` IS NULL', {
        row.id, identifier
    })
    local limit = math.max(20, math.min(150, tonumber(cfg().MessageLimit) or 80))
    local rows = MySQL.query.await([[
        SELECT `id`,`sender_identifier`,`message_text`,UNIX_TIMESTAMP(`created_at`) AS `created_unix`
        FROM `phone_match_messages` WHERE `match_id` = ? ORDER BY `id` DESC LIMIT ?
    ]], { row.id, limit }) or {}
    local messages = {}
    for i = #rows, 1, -1 do
        local item = rows[i]
        messages[#messages + 1] = {
            id = tostring(item.id),
            sender = tostring(item.sender_identifier) == tostring(identifier) and 'me' or 'them',
            text = item.message_text,
            timestamp = tonumber(item.created_unix) and tonumber(item.created_unix) * 1000 or os.time() * 1000,
        }
    end
    local payload = contextPayload(active)
    payload.matchId = tostring(row.id)
    payload.messages = messages
    TriggerClientEvent('nexus-phone:match:messages', src, payload)
end)

RegisterNetEvent('nexus-phone:match:sendMessage', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    local row = identifier and validMatchFor(identifier, data.matchId) or nil
    if not row then return sendError(src, active, 'Ez a Match már nem aktív.', 'match_inactive') end

    local now = GetGameTimer()
    local cooldown = tonumber(cfg().MessageCooldownMs) or 700
    if matchMessageCooldown[src] and now - matchMessageCooldown[src] < cooldown then return end
    matchMessageCooldown[src] = now

    local message = text(data.text, 500)
    if message == '' then return end
    local messageId = MySQL.insert.await('INSERT INTO `phone_match_messages` (`match_id`,`sender_identifier`,`message_text`) VALUES (?, ?, ?)', {
        row.id, identifier, message
    })
    MySQL.update.await('UPDATE `phone_match_matches` SET `last_message_at` = NOW() WHERE `id` = ?', { row.id })

    local targetIdentifier = partnerIdForMatch(row, identifier)
    logMatchActivity(identifier, 'message_sent', targetIdentifier, tostring(row.id), { messageId = tostring(messageId) })
    local targetSource = sourceForIdentifier(targetIdentifier)
    local senderProfile = loadProfile(identifier)
    if targetSource then
        notifyMatch(targetSource, ('Match • %s'):format(senderProfile and senderProfile.displayName or 'Új üzenet'), message, { matchId = row.id })
        TriggerClientEvent('nexus-phone:match:newMessage', targetSource, {
            matchId = tostring(row.id),
            message = {
                id = tostring(messageId), sender = 'them', text = message, timestamp = os.time() * 1000,
            }
        })
        TriggerClientEvent('nexus-phone:match:changed', targetSource, { reason = 'message', matchId = tostring(row.id) })
    end

    local payload = contextPayload(active)
    payload.matchId = tostring(row.id)
    payload.message = { id = tostring(messageId), sender = 'me', text = message, timestamp = os.time() * 1000 }
    TriggerClientEvent('nexus-phone:match:newMessage', src, payload)
end)

RegisterNetEvent('nexus-phone:match:unmatch', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    local row = identifier and validMatchFor(identifier, data.matchId) or nil
    if not row then return end
    local partner = partnerIdForMatch(row, identifier)
    MySQL.update.await([[
        UPDATE `phone_match_matches`
        SET `active` = 0, `ended_at` = NOW(), `ended_by` = ?, `end_reason` = 'unmatch'
        WHERE `id` = ?
    ]], { identifier, row.id })
    MySQL.update.await([[
        UPDATE `phone_match_swipes` SET `active` = 0, `updated_at` = NOW()
        WHERE (`from_identifier` = ? AND `to_identifier` = ?) OR (`from_identifier` = ? AND `to_identifier` = ?)
    ]], { identifier, partner, partner, identifier })
    logMatchActivity(identifier, 'unmatch', partner, tostring(row.id), nil)
    local targetSource = sourceForIdentifier(partner)
    if targetSource then TriggerClientEvent('nexus-phone:match:changed', targetSource, { reason = 'unmatch' }) end
    sendState(src, active)
end)

RegisterNetEvent('nexus-phone:match:block', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not waitForSchema() then return end
    local identifier = safeIdentifier(Bridge.GetIdentifier(src))
    local target = safeIdentifier(data.targetId)
    if not identifier or not target or identifier == target then return end
    MySQL.prepare.await([[
        INSERT INTO `phone_match_blocks` (`blocker_identifier`,`blocked_identifier`,`active`) VALUES (?, ?, 1)
        ON DUPLICATE KEY UPDATE `active` = 1, `updated_at` = NOW()
    ]], { identifier, target })
    MySQL.update.await([[
        UPDATE `phone_match_matches`
        SET `active` = 0, `ended_at` = NOW(), `ended_by` = ?, `end_reason` = 'block'
        WHERE (`user_a` = ? AND `user_b` = ?) OR (`user_a` = ? AND `user_b` = ?)
    ]], { identifier, identifier, target, target, identifier })
    MySQL.update.await([[
        UPDATE `phone_match_swipes` SET `active` = 0, `updated_at` = NOW()
        WHERE (`from_identifier` = ? AND `to_identifier` = ?) OR (`from_identifier` = ? AND `to_identifier` = ?)
    ]], { identifier, target, target, identifier })
    logMatchActivity(identifier, 'block', target, nil, nil)
    local targetSource = sourceForIdentifier(target)
    if targetSource then TriggerClientEvent('nexus-phone:match:changed', targetSource, { reason = 'blocked' }) end
    sendState(src, active)
end)

AddEventHandler('playerDropped', function()
    matchMessageCooldown[source] = nil
end)
