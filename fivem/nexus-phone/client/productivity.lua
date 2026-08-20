local function productivityContext()
    return NexusPhoneGetActiveDeviceContext and NexusPhoneGetActiveDeviceContext() or nil
end

local function registerProductivityCallback(name, serverEvent)
    RegisterNUICallback(name, function(data, cb)
        local active = productivityContext()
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

registerProductivityCallback('calendar:getState', 'nexus-phone:calendar:getState')
registerProductivityCallback('calendar:saveEvent', 'nexus-phone:calendar:saveEvent')
registerProductivityCallback('calendar:deleteEvent', 'nexus-phone:calendar:deleteEvent')

registerProductivityCallback('notes:getState', 'nexus-phone:notes:getState')
registerProductivityCallback('notes:saveNote', 'nexus-phone:notes:saveNote')
registerProductivityCallback('notes:trashNote', 'nexus-phone:notes:trashNote')
registerProductivityCallback('notes:restoreNote', 'nexus-phone:notes:restoreNote')
registerProductivityCallback('notes:deleteNote', 'nexus-phone:notes:deleteNote')
registerProductivityCallback('notes:togglePin', 'nexus-phone:notes:togglePin')
registerProductivityCallback('notes:saveFolder', 'nexus-phone:notes:saveFolder')
registerProductivityCallback('notes:deleteFolder', 'nexus-phone:notes:deleteFolder')

local function forward(eventName, action)
    RegisterNetEvent(eventName, function(payload)
        payload = type(payload) == 'table' and payload or {}
        if payload.deviceId and payload.phoneId and NexusPhoneMatchesActiveDevice
            and not NexusPhoneMatchesActiveDevice(payload.deviceId, payload.phoneId) then
            return
        end
        SendNUIMessage({ action = action, payload = payload })
    end)
end

forward('nexus-phone:calendar:state', 'calendar:state')
forward('nexus-phone:calendar:error', 'calendar:error')
forward('nexus-phone:notes:state', 'notes:state')
forward('nexus-phone:notes:saved', 'notes:saved')
forward('nexus-phone:notes:error', 'notes:error')
