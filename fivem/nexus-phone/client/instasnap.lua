local function registerInstaSnapCallback(name, serverEvent)
    RegisterNUICallback(name, function(data, cb)
        local payload = type(data) == 'table' and data or {}
        local active = NexusPhoneGetActiveDeviceContext and NexusPhoneGetActiveDeviceContext() or nil
        if not active then
            cb({ ok = false, error = 'Nincs aktív telefon.' })
            return
        end

        payload.deviceId = active.deviceId
        payload.phoneId = active.phoneId
        TriggerServerEvent(serverEvent, payload)
        cb({ ok = true })
    end)
end

registerInstaSnapCallback('instasnap_getPosts', 'nexus-phone:instasnap:getFeed')
registerInstaSnapCallback('instasnap_createPost', 'nexus-phone:instasnap:createPost')
registerInstaSnapCallback('instasnap_likePost', 'nexus-phone:instasnap:toggleLike')
registerInstaSnapCallback('instasnap_toggleSave', 'nexus-phone:instasnap:toggleSave')
registerInstaSnapCallback('instasnap_addComment', 'nexus-phone:instasnap:addComment')
registerInstaSnapCallback('instasnap_toggleFollow', 'nexus-phone:instasnap:toggleFollow')
registerInstaSnapCallback('instasnap_sharePost', 'nexus-phone:instasnap:sharePost')
registerInstaSnapCallback('instasnap_saveHashtag', 'nexus-phone:instasnap:saveHashtag')
registerInstaSnapCallback('instasnap_saveProfile', 'nexus-phone:instasnap:saveProfile')
registerInstaSnapCallback('instasnap_postStory', 'nexus-phone:instasnap:createStory')
registerInstaSnapCallback('instasnap_likeStory', 'nexus-phone:instasnap:toggleStoryLike')
registerInstaSnapCallback('instasnap_viewStory', 'nexus-phone:instasnap:viewStory')
registerInstaSnapCallback('instasnap_replyStory', 'nexus-phone:instasnap:replyStory')
registerInstaSnapCallback('instasnap_shareStory', 'nexus-phone:instasnap:shareStory')
registerInstaSnapCallback('instasnap_startLive', 'nexus-phone:instasnap:startLive')
registerInstaSnapCallback('instasnap_endLive', 'nexus-phone:instasnap:endLive')
registerInstaSnapCallback('instasnap_joinLive', 'nexus-phone:instasnap:joinLive')
registerInstaSnapCallback('instasnap_sendLiveComment', 'nexus-phone:instasnap:liveComment')
registerInstaSnapCallback('instasnap_sendTip', 'nexus-phone:instasnap:sendTip')
registerInstaSnapCallback('instasnap_topUpWallet', 'nexus-phone:instasnap:topUpWallet')

RegisterNetEvent('nexus-phone:instasnap:feed', function(payload)
    if type(payload) == 'table' and NexusPhoneMatchesActiveDevice
        and not NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId) then
        return
    end
    SendNUIMessage({ action = 'instasnap:feed', payload = payload or {} })
end)

RegisterNetEvent('nexus-phone:instasnap:changed', function(payload)
    SendNUIMessage({ action = 'instasnap:changed', payload = payload or {} })
end)

RegisterNetEvent('nexus-phone:instasnap:error', function(message)
    SendNUIMessage({ action = 'instasnap:error', payload = { message = message or 'Ismeretlen InstaSnap hiba.' } })
end)

RegisterNetEvent('nexus-phone:instasnap:walletResult', function(payload)
    if type(payload) == 'table' and NexusPhoneMatchesActiveDevice
        and not NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId) then
        return
    end
    SendNUIMessage({ action = 'instasnap:walletResult', payload = payload or {} })
end)
