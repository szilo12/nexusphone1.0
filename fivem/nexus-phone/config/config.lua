Config = Config or {}

--- Alap nyelv: 'hu' vagy 'en'
Config.Locale = 'hu'

--- Framework beállítás: 'auto', 'qbox', 'qbcore', 'esx', 'standalone'
--- 'auto' esetén a resource automatikusan felismeri az elindított frameworköt.
Config.Framework = 'auto'

--- Debug mód: true esetén részletes szerver/kliens logok (API kulcsot SOHA nem logol)
Config.Debug = false

--- Adatbázis illesztő
Config.Database = {
    Driver = 'oxmysql'
}

--- Biztonsági és Anti-Spam korlátok
Config.Security = {
    PhotoCooldown = 1500, -- milliszekundum játékosonkénti fotókészítés között (szerveroldali ellenőrzés)
    MaxPhotosPerPhone = 500, -- maximum fotó telefononként (0 = végtelen)
    AllowedUrlProtocols = { 'https://', 'http://' }
}

--- Készülék és keret konfiguráció (lásd src/phone/frames.ts)
Config.DefaultFrame = 'samsung-s25'
Config.AllowFrameChange = true
Config.OpenKey = 'F1'

--- Inventory integráció
Config.RequireItem = true
Config.ItemName = 'phone'
Config.UseModelItems = true
Config.PhoneItems = {
    ['phone_iphone_15_pro'] = 'iphone-15-pro',
    ['phone_iphone_16_pro_max'] = 'iphone-16-pro-max',
    ['phone_samsung_s25'] = 'samsung-s25',
    ['phone_samsung_s25_ultra'] = 'samsung-s25-ultra',
    ['phone_pixel_9_pro'] = 'pixel-9-pro',
}
Config.Inventory = 'auto'
Config.ItemExport = 'nexus-phone.usePhone'
Config.NumberPrefix = '555-'

--- Telefonprofil kezeles
--- true  = minden fizikai inventory telefon teljesen kulon keszulek.
---         Saját phone_id, Galeria, kepek, kontaktok, uzenetek, appok, layout,
---         settings, frame, setup es telefonszam tartozik minden itemhez.
--- false = a karakter osszes Nexus telefoniteme egy kozos telefonprofilt hasznal.
---         A fizikai phoneDeviceId-k megmaradnak az itemben, de az adatkulcs/phone_id
---         karakterhez kotott; a frame a Settingsben valtoztathato.
Config.SeparatePhones = true

--- Fizikai telefonazonosítás. Egy konkrét item phoneDeviceId-ja nem változhat
--- slotváltás, átadás, inventory újrarendezés vagy resource restart miatt.
Config.DeviceIdentity = {
    AssignOnCreate = true,          -- ox_inventory createItem hookkal már létrehozáskor kapjon ID-t/számot
    RepairDuplicateMetadata = true, -- valódi metadata-klónozás esetén csak a duplikált példány kap új ID-t
    ClearActiveOnClose = true,      -- telefon bezárásakor ne maradjon szerveroldali aktív készülék-state
}

--- Zenelejátszó & Kihangosító konfiguráció
Config.Music = {
    enableSpeaker = true,
    maxSpeakerDistance = 15.0,
    defaultVolume = 75,
    useXSound = true,
}
