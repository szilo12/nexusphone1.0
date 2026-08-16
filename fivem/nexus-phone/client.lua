local phoneOpen = false
local phoneNumber = nil
local activeProfile = nil

local function setPhoneVisible(state)
    local wasOpen = phoneOpen
    phoneOpen = state

    if not state then
        if CleanupCamera then
            CleanupCamera('phone_closed')
        end

        -- A szerver ne tartson aktívként egy már bezárt készüléket.
        -- Következő megnyitáskor mindig az inventoryból kiválasztott fizikai item
        -- phoneDeviceId-ja lesz az aktuális telefon.
        if wasOpen then
            SendNUIMessage({ action = 'phone:deviceClosed' })
            TriggerServerEvent('nexus-phone:deviceClosed')
        end
    end

    SetNuiFocus(state, state)
    SendNUIMessage({ action = 'setVisible', visible = state })
end

--- a NUI kéri az induló adatokat (nyelv, keret, szám, névjegyek, stb.)
RegisterNUICallback('getPhoneData', function(_, cb)
    cb(activeProfile or {
        locale = Config.Locale,
        defaultFrame = Config.DefaultFrame,
        allowFrameChange = (not Config.UseModelItems) and Config.AllowFrameChange,
        phoneNumber = phoneNumber or (Config.NumberPrefix .. '0199'),
    })
end)

--- első beállítás állapota (új telefon = nincs mentett adat)
local setupCb = nil

RegisterNetEvent('nexus-phone:setupState', function(payload)
    if setupCb then
        setupCb(payload or { completed = false, owner = '', completedAt = nil })
        setupCb = nil
    end
end)

RegisterNUICallback('getSetupState', function(data, cb)
    setupCb = cb
    TriggerServerEvent('nexus-phone:getSetupState')
    -- ha a szerver nem válaszol, új telefonként kezeljük
    SetTimeout(3000, function()
        if setupCb then
            setupCb({ completed = false, owner = '', completedAt = nil })
            setupCb = nil
        end
    end)
end)

RegisterNUICallback('saveSetupState', function(data, cb)
    TriggerServerEvent('nexus-phone:saveSetupState', data)
    cb('ok')
end)

RegisterNUICallback('getInstalledApps', function(data, cb)
    TriggerServerEvent('nexus-phone:getInstalledApps', data.phoneNumber)
    cb('ok')
end)

RegisterNUICallback('saveInstalledApps', function(data, cb)
    TriggerServerEvent('nexus-phone:saveInstalledApps', data)
    cb('ok')
end)

RegisterNUICallback('getAppLayout', function(_, cb)
    TriggerServerEvent('nexus-phone:getAppLayout')
    cb('ok')
end)

RegisterNUICallback('saveAppLayout', function(data, cb)
    TriggerServerEvent('nexus-phone:saveAppLayout', data or {})
    cb('ok')
end)

RegisterNUICallback('getMusicLibrary', function(_, cb)
    TriggerServerEvent('nexus-phone:getMusicLibrary')
    cb('ok')
end)

RegisterNUICallback('saveMusicLibrary', function(data, cb)
    TriggerServerEvent('nexus-phone:saveMusicLibrary', data or {})
    cb('ok')
end)

--- Zenelejátszó & FiveM Kihangosító (3D Térhatás xsound / pma integrációval)
local activeMusicSoundId = nil
local activeMusicPlaying = false
local activeMusicSpeaker = false
local activeMusicVolume = 0.75

local function stopSpatialMusic()
    if activeMusicSoundId and GetResourceState('xsound') == 'started' then
        pcall(function()
            exports.xsound:Destroy(activeMusicSoundId)
        end)
    end
    activeMusicSoundId = nil
    activeMusicPlaying = false
end

RegisterNUICallback('musicPlay', function(data, cb)
    local track = data.track
    activeMusicSpeaker = data.isSpeaker == true
    activeMusicVolume = ((tonumber(data.volume) or 75) / 100)
    activeMusicPlaying = true

    if activeMusicSpeaker and track and track.url and GetResourceState('xsound') == 'started' and Config.Music and Config.Music.useXSound then
        stopSpatialMusic()
        local ped = PlayerPedId()
        local coords = GetEntityCoords(ped)
        activeMusicSoundId = 'nexus_music_' .. GetPlayerServerId(PlayerId())
        pcall(function()
            local distance = Config.Music.maxSpeakerDistance or 15.0
            exports.xsound:PlayUrlPos(activeMusicSoundId, track.url, activeMusicVolume, coords, false)
            exports.xsound:Distance(activeMusicSoundId, distance)
        end)
    else
        stopSpatialMusic()
    end
    cb('ok')
end)

RegisterNUICallback('musicPause', function(_, cb)
    activeMusicPlaying = false
    if activeMusicSoundId and GetResourceState('xsound') == 'started' then
        pcall(function() exports.xsound:Pause(activeMusicSoundId) end)
    end
    cb('ok')
end)

RegisterNUICallback('musicResume', function(_, cb)
    activeMusicPlaying = true
    if activeMusicSoundId and GetResourceState('xsound') == 'started' then
        pcall(function() exports.xsound:Resume(activeMusicSoundId) end)
    end
    cb('ok')
end)

RegisterNUICallback('musicStop', function(_, cb)
    stopSpatialMusic()
    cb('ok')
end)

RegisterNUICallback('musicSpeaker', function(data, cb)
    activeMusicSpeaker = data.isSpeaker == true
    activeMusicVolume = ((tonumber(data.volume) or 75) / 100)
    if not activeMusicSpeaker then
        stopSpatialMusic()
    end
    cb('ok')
end)

--- Pozíció frissítése a kihangosított 3D zenéhez mozgás közben
CreateThread(function()
    while true do
        if activeMusicSoundId and activeMusicPlaying and activeMusicSpeaker and GetResourceState('xsound') == 'started' then
            local ped = PlayerPedId()
            local coords = GetEntityCoords(ped)
            pcall(function()
                exports.xsound:Position(activeMusicSoundId, coords)
            end)
            Wait(250)
        else
            Wait(1000)
        end
    end
end)

RegisterNUICallback('callAudioSettings', function(data, cb)
    if GetResourceState('pma-voice') == 'started' then
        pcall(function() exports['pma-voice']:setCallVolume(data.speaker and 100 or 60) end)
    end
    NetworkSetVoiceActive(data.muted ~= true)
    cb('ok')
end)

RegisterNUICallback('saveSettings', function(data, cb)
    TriggerServerEvent('nexus-phone:saveSettings', data.settings or {})
    cb('ok')
end)

RegisterNUICallback('close', function(_, cb)
    setPhoneVisible(false)
    cb('ok')
end)

RegisterNetEvent('nexus-phone:setNumber', function(number)
    phoneNumber = number
    SendNUIMessage({ action = 'setPhoneNumber', payload = number })
end)

RegisterNetEvent('nexus-phone:openDevice', function(profile)
    activeProfile = profile or {}
    phoneNumber = activeProfile.phoneNumber
    SendNUIMessage({
        action = 'phone:deviceReady',
        payload = {
            deviceId = activeProfile.deviceId,
            phoneNumber = phoneNumber
        }
    })
    SendNUIMessage({ action = 'setPhoneNumber', payload = phoneNumber })
    SendNUIMessage({ action = 'hydrateSettings', payload = activeProfile.settings or {} })
    SendNUIMessage({ action = 'setContacts', payload = activeProfile.contacts or {} })
    SendNUIMessage({ action = 'setConversations', payload = activeProfile.conversations or {} })
    SendNUIMessage({ action = 'setCallHistory', payload = activeProfile.callHistory or {} })
    SendNUIMessage({ action = 'setNotifications', payload = activeProfile.notifications or {} })
    SendNUIMessage({ action = 'setBankData', payload = activeProfile.bankData or {} })
    SendNUIMessage({ action = 'setBadges', payload = activeProfile.badges or {} })
    setPhoneVisible(true)
end)

RegisterNetEvent('nexus-phone:noPhoneItem', function()
    TriggerEvent('chat:addMessage', { args = { '^1NexusPhone', 'Nincs hasznĂˇlhatĂł telefon item nĂˇlad.' } })
end)

RegisterNetEvent('nexus-phone:installedApps', function(payload)
    SendNUIMessage({ action = 'setInstalledApps', payload = payload })
end)

RegisterNetEvent('nexus-phone:appLayout', function(payload)
    SendNUIMessage({ action = 'setAppLayout', payload = payload or {} })
end)

RegisterNetEvent('nexus-phone:musicLibrary', function(payload)
    SendNUIMessage({ action = 'setMusicLibrary', payload = payload or { playlists = {} } })
end)

RegisterNetEvent('nexus-phone:callAnswered', function()
    SendNUIMessage({ action = 'callAnswered' })
end)

RegisterNetEvent('nexus-phone:endCall', function(payload)
    NetworkSetVoiceActive(true)
    if GetResourceState('pma-voice') == 'started' then
        pcall(function() exports['pma-voice']:setCallVolume(60) end)
    end
    SendNUIMessage({ action = 'endCall', payload = payload })
end)

RegisterNetEvent('nexus-phone:notification', function(payload)
    SendNUIMessage({ action = 'notification', payload = payload })
end)

RegisterNetEvent('nexus-phone:receiveMessage', function(payload)
    SendNUIMessage({ action = 'receiveMessage', payload = payload })
end)

RegisterNetEvent('nexus-phone:receiveCall', function(payload)
    SendNUIMessage({ action = 'receiveCall', payload = payload })
end)

RegisterNetEvent('nexus-phone:missedCall', function(payload)
    SendNUIMessage({ action = 'missedCall', payload = payload })
end)

RegisterNetEvent('nexus-phone:bankTransaction', function(payload)
    SendNUIMessage({ action = 'bankTransaction', payload = payload })
end)

RegisterNetEvent('nexus-phone:setBadge', function(appId, count)
    SendNUIMessage({ action = 'setBadge', payload = { appId = appId, count = count } })
end)

RegisterNetEvent('nexus-phone:clearBadge', function(appId)
    SendNUIMessage({ action = 'clearBadge', payload = { appId = appId } })
end)

RegisterNetEvent('nexus-phone:setBadges', function(badges)
    SendNUIMessage({ action = 'setBadges', payload = badges })
end)

RegisterNetEvent('nexus-phone:openApp', function(appId, payload)
    SendNUIMessage({ action = 'openApp', payload = { appId = appId, payload = payload } })
end)

RegisterNUICallback('clearBadge', function(data, cb)
    TriggerServerEvent('nexus-phone:clearBadge', data)
    cb('ok')
end)

RegisterNUICallback('markReadConversation', function(data, cb)
    TriggerServerEvent('nexus-phone:markReadConversation', data)
    cb('ok')
end)

RegisterNUICallback('appOpened', function(data, cb)
    TriggerServerEvent('nexus-phone:appOpened', data)
    cb('ok')
end)

-- Az induláskor lekért opcionális modulok üres állapotban is mindig érvényes
-- JSON választ adnak, így a NUI fetch nem próbál üres response body-t parse-olni.
RegisterNUICallback('auth_getAccounts', function(_, cb)
    cb({ accounts = {}, activeAccountId = nil })
end)

local forwardedCallbacks = {
    'addContact', 'editContact', 'removeContact', 'toggleFavoriteContact',
    'blockNumber', 'unblockNumber', 'sendMessage', 'addReaction',
    'startCall', 'answerCall', 'endCall', 'takePhoto', 'addPhoto', 'deletePhoto',
    'sendServiceCall', 'showWalletCard', 'garageAction', 'bankTransfer', 'transferMoney',
    'phone:getPlayerData', 'phone:sendSMS', 'phone:transferBank', 'phone:callNumber'
}

for _, callbackName in ipairs(forwardedCallbacks) do
    local actionName = callbackName
    RegisterNUICallback(actionName, function(data, cb)
        TriggerServerEvent('nexus-phone:nuiAction', actionName, data or {})
        cb({ ok = true })
    end)
end

RegisterNUICallback('setWaypoint', function(data, cb)
    local x, y = tonumber(data.x), tonumber(data.y)
    if x and y then SetNewWaypoint(x + 0.0, y + 0.0) end
    cb({ ok = x ~= nil and y ~= nil })
end)

--- Kliens oldali FiveM exportok
exports('SetAppBadge', function(appId, count)
    SendNUIMessage({ action = 'setBadge', payload = { appId = appId, count = count } })
end)

exports('ClearAppBadge', function(appId)
    SendNUIMessage({ action = 'clearBadge', payload = { appId = appId } })
end)

exports('SendNotification', function(data)
    SendNUIMessage({ action = 'notification', payload = data })
end)

exports('OpenApp', function(appId, payload)
    SendNUIMessage({ action = 'openApp', payload = { appId = appId, payload = payload } })
end)

--- ox_inventory item export: client.export = 'nexus-phone.usePhone'
--- Az ox_inventory hivatalos useItem flow-jat hasznaljuk, majd a szerver GetSlot-tal
--- ujra ellenorzi a tenyleges fizikai itemet. Ettol az item-kattintas megbizhato marad,
--- mikozben azonos modellbol tobb teljesen kulon telefon is biztonsagosan kezelheto.
exports('usePhone', function(data, slot)
    local function requestOpen(usedData)
        usedData = type(usedData) == 'table' and usedData or data

        local itemSlot = nil
        if type(usedData) == 'table' then itemSlot = tonumber(usedData.slot) end
        if not itemSlot and type(slot) == 'number' then itemSlot = tonumber(slot) end
        if not itemSlot and type(slot) == 'table' then itemSlot = tonumber(slot.slot) end
        if not itemSlot and type(data) == 'table' then itemSlot = tonumber(data.slot) end

        local itemName = type(usedData) == 'table' and usedData.name or nil
        local metadata = type(usedData) == 'table' and usedData.metadata or nil
        if not itemName and type(slot) == 'table' then itemName = slot.name end
        if not metadata and type(slot) == 'table' then metadata = slot.metadata end
        if not itemName and type(data) == 'table' then itemName = data.name end
        if not metadata and type(data) == 'table' then metadata = data.metadata end

        TriggerServerEvent('nexus-phone:requestOpen', itemSlot, metadata, itemName, true)
    end

    if GetResourceState('ox_inventory') == 'started' then
        exports.ox_inventory:useItem(data, function(usedData)
            if usedData then requestOpen(usedData) end
        end)
    else
        requestOpen(data)
    end
end)

RegisterCommand('phone', function()
    if phoneOpen then setPhoneVisible(false) else TriggerServerEvent('nexus-phone:requestOpen') end
end, false)

RegisterKeyMapping('phone', 'Telefon megnyitása', 'keyboard', Config.OpenKey)

AddEventHandler('onResourceStop', function(resource)
    if resource == GetCurrentResourceName() then
        stopSpatialMusic()
        if phoneOpen then
            SetNuiFocus(false, false)
        end
    end
end)
