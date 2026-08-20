local productivitySchemaReady = false

-- Namespaced Nexus tables are intentionally used here. A number of FiveM resources
-- create a generic `phone_notes` table with an incompatible schema. Reusing that
-- name causes CREATE TABLE IF NOT EXISTS to succeed without adding the Nexus fields.
-- Keeping these tables under the nexus_phone_* namespace avoids destructive schema
-- migrations and leaves any pre-existing notes table owned by another resource intact.

local PRODUCTIVITY_SCHEMA = {
    [[CREATE TABLE IF NOT EXISTS `nexus_phone_calendar_events` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        `phone_id` VARCHAR(96) NOT NULL,
        `owner_identifier` VARCHAR(96) NOT NULL,
        `title` VARCHAR(120) NOT NULL,
        `description` VARCHAR(1200) NOT NULL DEFAULT '',
        `location` VARCHAR(180) NOT NULL DEFAULT '',
        `start_ts` BIGINT NOT NULL,
        `end_ts` BIGINT NULL DEFAULT NULL,
        `all_day` TINYINT(1) NOT NULL DEFAULT 0,
        `color` VARCHAR(16) NOT NULL DEFAULT '#ef4444',
        `reminder_minutes` INT NULL DEFAULT 15,
        `recurrence` VARCHAR(16) NOT NULL DEFAULT 'none',
        `last_reminder_key` VARCHAR(64) NULL DEFAULT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        KEY `idx_nexus_calendar_phone_start` (`phone_id`,`start_ts`),
        KEY `idx_nexus_calendar_reminders` (`phone_id`,`reminder_minutes`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `nexus_phone_note_folders` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        `phone_id` VARCHAR(96) NOT NULL,
        `name` VARCHAR(64) NOT NULL,
        `color` VARCHAR(16) NOT NULL DEFAULT '#f59e0b',
        `sort_order` INT NOT NULL DEFAULT 0,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        KEY `idx_nexus_note_folders_phone` (`phone_id`,`sort_order`,`id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
    [[CREATE TABLE IF NOT EXISTS `nexus_phone_notes` (
        `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        `phone_id` VARCHAR(96) NOT NULL,
        `owner_identifier` VARCHAR(96) NOT NULL,
        `folder_id` BIGINT UNSIGNED NULL DEFAULT NULL,
        `title` VARCHAR(160) NOT NULL DEFAULT '',
        `content` LONGTEXT NOT NULL,
        `pinned` TINYINT(1) NOT NULL DEFAULT 0,
        `is_checklist` TINYINT(1) NOT NULL DEFAULT 0,
        `checklist` LONGTEXT NULL DEFAULT NULL,
        `color` VARCHAR(16) NOT NULL DEFAULT '#f59e0b',
        `deleted_at` BIGINT NULL DEFAULT NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        KEY `idx_nexus_notes_phone` (`phone_id`,`deleted_at`,`pinned`,`updated_at`),
        KEY `idx_nexus_notes_folder` (`phone_id`,`folder_id`,`deleted_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci]],
}

local function cleanText(value, maxLength)
    if type(value) ~= 'string' and type(value) ~= 'number' then return '' end
    local out = tostring(value):gsub('[%z\1-\8\11\12\14-\31]', '')
    maxLength = tonumber(maxLength) or 255
    if #out > maxLength then out = out:sub(1, maxLength) end
    return out
end

local function cleanColor(value, fallback)
    local color = cleanText(value, 16)
    if color:match('^#%x%x%x%x%x%x$') then return color end
    return fallback or '#ef4444'
end

local function asBool(value)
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

local function ownerIdentifier(src)
    if Bridge and Bridge.GetIdentifier then
        local identifier = Bridge.GetIdentifier(src)
        if identifier and tostring(identifier) ~= 'unknown' then return tostring(identifier) end
    end
    return GetPlayerIdentifierByType(src, 'license') or ('player-' .. tostring(src))
end

local function contextPayload(active)
    return { deviceId = active and active.deviceId or nil, phoneId = active and active.phoneId or nil }
end

local function sendError(src, active, channel, message, code)
    local payload = contextPayload(active)
    payload.message = message or 'Ismeretlen hiba.'
    payload.code = code or 'unknown'
    TriggerClientEvent(('nexus-phone:%s:error'):format(channel), src, payload)
end

local function decodeChecklist(value)
    if type(value) == 'table' then return value end
    if type(value) ~= 'string' or value == '' then return {} end
    local ok, decoded = pcall(json.decode, value)
    return ok and type(decoded) == 'table' and decoded or {}
end

local function sanitizeChecklist(value)
    local out = {}
    for i, item in ipairs(type(value) == 'table' and value or {}) do
        if i > 100 then break end
        if type(item) == 'table' then
            local label = cleanText(item.text or item.label, 240)
            if label ~= '' then
                out[#out + 1] = {
                    id = cleanText(item.id, 64) ~= '' and cleanText(item.id, 64) or ('item-' .. tostring(i)),
                    text = label,
                    done = asBool(item.done),
                }
            end
        end
    end
    return out
end

local function normalizeRecurrence(value)
    value = cleanText(value, 16):lower()
    if value == 'daily' or value == 'weekly' or value == 'monthly' or value == 'yearly' then return value end
    return 'none'
end

local function loadCalendar(phoneId)
    local rows = MySQL.query.await([[
        SELECT `id`,`title`,`description`,`location`,`start_ts`,`end_ts`,`all_day`,`color`,`reminder_minutes`,`recurrence`
        FROM `nexus_phone_calendar_events`
        WHERE `phone_id` = ?
        ORDER BY `start_ts` ASC, `id` ASC
    ]], { phoneId }) or {}

    local events = {}
    for _, row in ipairs(rows) do
        events[#events + 1] = {
            id = tostring(row.id),
            title = row.title or '',
            description = row.description or '',
            location = row.location or '',
            startAt = tonumber(row.start_ts) and tonumber(row.start_ts) * 1000 or 0,
            endAt = tonumber(row.end_ts) and tonumber(row.end_ts) * 1000 or nil,
            allDay = tonumber(row.all_day) == 1,
            color = row.color or '#ef4444',
            reminderMinutes = row.reminder_minutes ~= nil and tonumber(row.reminder_minutes) or nil,
            recurrence = row.recurrence or 'none',
        }
    end
    return events
end

local function sendCalendarState(src, active)
    local payload = contextPayload(active)
    payload.events = loadCalendar(active.phoneId)
    TriggerClientEvent('nexus-phone:calendar:state', src, payload)
end

local function loadNotes(phoneId)
    local folderRows = MySQL.query.await([[
        SELECT `id`,`name`,`color`,`sort_order` FROM `nexus_phone_note_folders`
        WHERE `phone_id` = ? ORDER BY `sort_order` ASC, `id` ASC
    ]], { phoneId }) or {}
    local noteRows = MySQL.query.await([[
        SELECT `id`,`folder_id`,`title`,`content`,`pinned`,`is_checklist`,`checklist`,`color`,`deleted_at`,
               UNIX_TIMESTAMP(`created_at`)*1000 AS `created_ms`, UNIX_TIMESTAMP(`updated_at`)*1000 AS `updated_ms`
        FROM `nexus_phone_notes`
        WHERE `phone_id` = ?
        ORDER BY `pinned` DESC, `updated_at` DESC, `id` DESC
    ]], { phoneId }) or {}

    local folders, notes = {}, {}
    for _, row in ipairs(folderRows) do
        folders[#folders + 1] = {
            id = tostring(row.id), name = row.name or 'Mappa', color = row.color or '#f59e0b', sortOrder = tonumber(row.sort_order) or 0,
        }
    end
    for _, row in ipairs(noteRows) do
        notes[#notes + 1] = {
            id = tostring(row.id),
            folderId = row.folder_id and tostring(row.folder_id) or nil,
            title = row.title or '',
            content = row.content or '',
            pinned = tonumber(row.pinned) == 1,
            isChecklist = tonumber(row.is_checklist) == 1,
            checklist = decodeChecklist(row.checklist),
            color = row.color or '#f59e0b',
            deletedAt = tonumber(row.deleted_at) and tonumber(row.deleted_at) * 1000 or nil,
            createdAt = tonumber(row.created_ms) or 0,
            updatedAt = tonumber(row.updated_ms) or 0,
        }
    end
    return folders, notes
end

local function sendNotesState(src, active)
    local folders, notes = loadNotes(active.phoneId)
    local payload = contextPayload(active)
    payload.folders = folders
    payload.notes = notes
    TriggerClientEvent('nexus-phone:notes:state', src, payload)
end

CreateThread(function()
    for _, statement in ipairs(PRODUCTIVITY_SCHEMA) do
        local ok, err = pcall(function() MySQL.query.await(statement) end)
        if not ok then
            print(('^1[nexus-phone]^7 Productivity schema error: %s'):format(tostring(err)))
            return
        end
    end
    productivitySchemaReady = true
    print('^2[nexus-phone]^7 Calendar + Notes database ready.')
end)

RegisterNetEvent('nexus-phone:calendar:getState', function(data)
    local src = source
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    sendCalendarState(src, active)
end)

RegisterNetEvent('nexus-phone:calendar:saveEvent', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end

    local title = cleanText(data.title, 120):gsub('^%s+', ''):gsub('%s+$', '')
    local startMs = tonumber(data.startAt)
    if title == '' or not startMs or startMs <= 0 then
        return sendError(src, active, 'calendar', 'Adj meg címet és érvényes időpontot.', 'invalid_event')
    end

    local startTs = math.floor(startMs / 1000)
    local endTs = tonumber(data.endAt) and math.floor(tonumber(data.endAt) / 1000) or nil
    if endTs and endTs < startTs then endTs = startTs end
    local reminder = data.reminderMinutes
    if reminder == nil or reminder == false then reminder = nil else reminder = math.max(0, math.min(10080, math.floor(tonumber(reminder) or 0))) end

    local eventId = tonumber(data.id)
    if eventId then
        MySQL.update.await([[
            UPDATE `nexus_phone_calendar_events`
            SET `title`=?,`description`=?,`location`=?,`start_ts`=?,`end_ts`=?,`all_day`=?,`color`=?,`reminder_minutes`=?,`recurrence`=?,`last_reminder_key`=NULL
            WHERE `id`=? AND `phone_id`=?
        ]], {
            title, cleanText(data.description, 1200), cleanText(data.location, 180), startTs, endTs,
            asBool(data.allDay) and 1 or 0, cleanColor(data.color, '#ef4444'), reminder, normalizeRecurrence(data.recurrence),
            eventId, active.phoneId,
        })
    else
        MySQL.insert.await([[
            INSERT INTO `nexus_phone_calendar_events`
            (`phone_id`,`owner_identifier`,`title`,`description`,`location`,`start_ts`,`end_ts`,`all_day`,`color`,`reminder_minutes`,`recurrence`)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)
        ]], {
            active.phoneId, ownerIdentifier(src), title, cleanText(data.description, 1200), cleanText(data.location, 180), startTs, endTs,
            asBool(data.allDay) and 1 or 0, cleanColor(data.color, '#ef4444'), reminder, normalizeRecurrence(data.recurrence),
        })
    end
    sendCalendarState(src, active)
end)

RegisterNetEvent('nexus-phone:calendar:deleteEvent', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local eventId = tonumber(data.id)
    if eventId then MySQL.update.await('DELETE FROM `nexus_phone_calendar_events` WHERE `id`=? AND `phone_id`=?', { eventId, active.phoneId }) end
    sendCalendarState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:getState', function(data)
    local src = source
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:saveNote', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end

    local noteId = tonumber(data.id)
    local folderId = tonumber(data.folderId)
    if folderId then
        local validFolder = MySQL.scalar.await('SELECT `id` FROM `nexus_phone_note_folders` WHERE `id`=? AND `phone_id`=? LIMIT 1', { folderId, active.phoneId })
        if not validFolder then folderId = nil end
    end
    local checklist = sanitizeChecklist(data.checklist)
    local encodedChecklist = #checklist > 0 and json.encode(checklist) or nil

    if noteId then
        MySQL.update.await([[
            UPDATE `nexus_phone_notes`
            SET `folder_id`=?,`title`=?,`content`=?,`pinned`=?,`is_checklist`=?,`checklist`=?,`color`=?
            WHERE `id`=? AND `phone_id`=?
        ]], {
            folderId, cleanText(data.title, 160), cleanText(data.content, 20000), asBool(data.pinned) and 1 or 0,
            asBool(data.isChecklist) and 1 or 0, encodedChecklist, cleanColor(data.color, '#f59e0b'), noteId, active.phoneId,
        })
    else
        noteId = MySQL.insert.await([[
            INSERT INTO `nexus_phone_notes`
            (`phone_id`,`owner_identifier`,`folder_id`,`title`,`content`,`pinned`,`is_checklist`,`checklist`,`color`)
            VALUES (?,?,?,?,?,?,?,?,?)
        ]], {
            active.phoneId, ownerIdentifier(src), folderId, cleanText(data.title, 160), cleanText(data.content, 20000),
            asBool(data.pinned) and 1 or 0, asBool(data.isChecklist) and 1 or 0, encodedChecklist, cleanColor(data.color, '#f59e0b'),
        })
    end
    local saved = contextPayload(active)
    saved.id = noteId and tostring(noteId) or nil
    saved.clientKey = cleanText(data.clientKey, 64)
    TriggerClientEvent('nexus-phone:notes:saved', src, saved)
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:trashNote', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local noteId = tonumber(data.id)
    if noteId then MySQL.update.await('UPDATE `nexus_phone_notes` SET `deleted_at`=? WHERE `id`=? AND `phone_id`=?', { os.time(), noteId, active.phoneId }) end
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:restoreNote', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local noteId = tonumber(data.id)
    if noteId then MySQL.update.await('UPDATE `nexus_phone_notes` SET `deleted_at`=NULL WHERE `id`=? AND `phone_id`=?', { noteId, active.phoneId }) end
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:deleteNote', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local noteId = tonumber(data.id)
    if noteId then MySQL.update.await('DELETE FROM `nexus_phone_notes` WHERE `id`=? AND `phone_id`=? AND `deleted_at` IS NOT NULL', { noteId, active.phoneId }) end
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:togglePin', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local noteId = tonumber(data.id)
    if noteId then MySQL.update.await('UPDATE `nexus_phone_notes` SET `pinned`=IF(`pinned`=1,0,1) WHERE `id`=? AND `phone_id`=?', { noteId, active.phoneId }) end
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:saveFolder', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local name = cleanText(data.name, 64):gsub('^%s+', ''):gsub('%s+$', '')
    if name == '' then return sendError(src, active, 'notes', 'A mappa neve nem lehet üres.', 'invalid_folder') end
    local folderId = tonumber(data.id)
    if folderId then
        MySQL.update.await('UPDATE `nexus_phone_note_folders` SET `name`=?,`color`=? WHERE `id`=? AND `phone_id`=?', { name, cleanColor(data.color, '#f59e0b'), folderId, active.phoneId })
    else
        MySQL.insert.await('INSERT INTO `nexus_phone_note_folders` (`phone_id`,`name`,`color`) VALUES (?,?,?)', { active.phoneId, name, cleanColor(data.color, '#f59e0b') })
    end
    sendNotesState(src, active)
end)

RegisterNetEvent('nexus-phone:notes:deleteFolder', function(data)
    local src = source
    data = type(data) == 'table' and data or {}
    local active = activeContext(src, data)
    if not active or not productivitySchemaReady then return end
    local folderId = tonumber(data.id)
    if folderId then
        MySQL.update.await('UPDATE `nexus_phone_notes` SET `folder_id`=NULL WHERE `folder_id`=? AND `phone_id`=?', { folderId, active.phoneId })
        MySQL.update.await('DELETE FROM `nexus_phone_note_folders` WHERE `id`=? AND `phone_id`=?', { folderId, active.phoneId })
    end
    sendNotesState(src, active)
end)

local function daysInMonth(year, month)
    return tonumber(os.date('%d', os.time({ year = year, month = month + 1, day = 0, hour = 12 }))) or 28
end

local function monthCandidate(startTs, year, month)
    local base = os.date('*t', startTs)
    local day = math.min(base.day, daysInMonth(year, month))
    return os.time({ year = year, month = month, day = day, hour = base.hour, min = base.min, sec = base.sec })
end

local function occurrenceForReminder(startTs, recurrence, now, reminderSeconds)
    if recurrence == 'none' then return startTs end
    local target = now + reminderSeconds
    if target < startTs then return startTs end
    if recurrence == 'daily' or recurrence == 'weekly' then
        local period = recurrence == 'daily' and 86400 or 604800
        local index = math.floor((target - startTs) / period)
        if index < 0 then index = 0 end
        return startTs + index * period
    end

    local base = os.date('*t', startTs)
    local t = os.date('*t', target)
    if recurrence == 'monthly' then
        local totalBase = base.year * 12 + (base.month - 1)
        local totalNow = t.year * 12 + (t.month - 1)
        local diff = math.max(0, totalNow - totalBase)
        local total = totalBase + diff
        local year = math.floor(total / 12)
        local month = (total % 12) + 1
        local candidate = monthCandidate(startTs, year, month)
        if candidate > target and diff > 0 then
            total = total - 1
            year = math.floor(total / 12)
            month = (total % 12) + 1
            candidate = monthCandidate(startTs, year, month)
        end
        return candidate
    end

    if recurrence == 'yearly' then
        local year = math.max(base.year, t.year)
        local candidate = monthCandidate(startTs, year, base.month)
        if candidate > target and year > base.year then candidate = monthCandidate(startTs, year - 1, base.month) end
        return candidate
    end
    return startTs
end

CreateThread(function()
    while true do
        Wait(30000)
        if productivitySchemaReady then
            local now = os.time()
            for _, player in ipairs(GetPlayers()) do
                local src = tonumber(player)
                local active = src and GetActivePhoneDevice and GetActivePhoneDevice(src) or nil
                if active and active.phoneId then
                    local rows = MySQL.query.await([[
                        SELECT `id`,`title`,`location`,`start_ts`,`reminder_minutes`,`recurrence`,`last_reminder_key`
                        FROM `nexus_phone_calendar_events`
                        WHERE `phone_id`=? AND `reminder_minutes` IS NOT NULL
                    ]], { active.phoneId }) or {}
                    for _, row in ipairs(rows) do
                        local startTs = tonumber(row.start_ts) or 0
                        local reminderSeconds = math.max(0, tonumber(row.reminder_minutes) or 0) * 60
                        local occurrence = occurrenceForReminder(startTs, row.recurrence or 'none', now, reminderSeconds)
                        local reminderAt = occurrence - reminderSeconds
                        local reminderKey = tostring(occurrence)
                        if occurrence > 0 and now >= reminderAt and now <= occurrence + 300 and tostring(row.last_reminder_key or '') ~= reminderKey then
                            local location = cleanText(row.location, 180)
                            local body = location ~= '' and ('Hamarosan: ' .. location) or 'Közelgő naptáresemény.'
                            if NexusPhonePushNotification then
                                NexusPhonePushNotification(src, {
                                    appId = 'calendar',
                                    title = cleanText(row.title, 120),
                                    body = body,
                                    tile = 'bg-app-red',
                                    payload = { eventId = tostring(row.id) },
                                    persist = true,
                                })
                            end
                            MySQL.update.await('UPDATE `nexus_phone_calendar_events` SET `last_reminder_key`=? WHERE `id`=? AND `phone_id`=?', { reminderKey, row.id, active.phoneId })
                        end
                    end
                end
            end
        end
    end
end)
