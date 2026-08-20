local function matchContext()
    return NexusPhoneGetActiveDeviceContext and NexusPhoneGetActiveDeviceContext() or nil
end

local function registerMatchCallback(name, serverEvent)
    RegisterNUICallback(name, function(data, cb)
        local active = matchContext()
        if not active then
            cb({ ok = false, error = 'no_active_phone' })
            return
        end

        local payload = type(data) == 'table' and data or {}
        payload.deviceId = active.deviceId
        payload.phoneId = active.phoneId
        TriggerServerEvent(serverEvent, payload)
        cb({ ok = true, pending = true })
    end)
end

registerMatchCallback('match:getState', 'nexus-phone:match:getState')
registerMatchCallback('match:saveProfile', 'nexus-phone:match:saveProfile')
registerMatchCallback('match:swipe', 'nexus-phone:match:swipe')
registerMatchCallback('match:resetPasses', 'nexus-phone:match:resetPasses')
registerMatchCallback('match:getMessages', 'nexus-phone:match:getMessages')
registerMatchCallback('match:sendMessage', 'nexus-phone:match:sendMessage')
registerMatchCallback('match:unmatch', 'nexus-phone:match:unmatch')
registerMatchCallback('match:block', 'nexus-phone:match:block')

local function forwardMatchEvent(eventName, action)
    RegisterNetEvent(eventName, function(payload)
        payload = type(payload) == 'table' and payload or {}
        if payload.deviceId and payload.phoneId and NexusPhoneMatchesActiveDevice
            and not NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId) then
            return
        end
        SendNUIMessage({ action = action, payload = payload })
    end)
end

forwardMatchEvent('nexus-phone:match:state', 'match:state')
forwardMatchEvent('nexus-phone:match:profileSaved', 'match:profileSaved')
forwardMatchEvent('nexus-phone:match:swipeResult', 'match:swipeResult')
forwardMatchEvent('nexus-phone:match:messages', 'match:messages')
forwardMatchEvent('nexus-phone:match:newMessage', 'match:newMessage')
forwardMatchEvent('nexus-phone:match:changed', 'match:changed')
forwardMatchEvent('nexus-phone:match:error', 'match:error')
