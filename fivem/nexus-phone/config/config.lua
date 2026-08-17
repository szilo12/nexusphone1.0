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

--- Banki integracio
--- Provider: 'auto', 'pefcl', 'qbox', 'qbcore', 'esx' vagy 'custom'.
--- Az auto mod felismeri a kulso banki UI-t, de a szemelyes bankszamlat mindig
--- annak hiteles framework/PEFCL egyenlegebol terheli.
Config.Banking = {
    Provider = 'auto',
    Debug = false,
    RecordTransactions = true,
    MaxTransfer = 10000000,
    MaxCashOperation = 1000000,
    RequestCooldown = 350,
    NexusResource = 'banking', -- Nexus Premier Banking resource mappaneve
    PopularResources = {
        'banking', 'Renewed-Banking', 'qb-banking', 'okokBankingV2',
        'okokBanking', 'fd_banking', 'tgg-banking', 'wasabi_banking',
        'ps-banking', 'pefcl'
    },
    -- Egyedi bankhoz opcionális, szabványos export adapter:
    -- GetBalance(source), RemoveMoney(source, amount, reason), AddMoney(source, amount, reason)
    Custom = {
        Enabled = false,
        Resource = '',
        GetBalance = 'GetBalance',
        RemoveMoney = 'RemoveMoney',
        AddMoney = 'AddMoney',
    }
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

--- Zart telefonos reszleges elonezet.
--- A teljes telefon nem nyilik ki: csak a felso resze csuszik fel az
--- ertesitessel vagy a bejovo hivas fogadas/elutasitas gombjaival.
Config.HiddenPeek = {
    Enabled = true,
    ShowNotifications = true,
    NotificationDuration = 3000, -- ms
    ShowIncomingCalls = true,
    IncomingCallDuration = 0,    -- ms; 0 = a hivas vegeig lathato
    AllowCallActions = true,
}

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

--- Hivasrendszer es VOIP integracio.
--- VoiceProvider: 'auto', 'pma-voice', 'mumble-voip', 'saltychat',
--- 'tokovoip_script', 'native' vagy 'custom'. Auto modban az elso futot valasztja.
Config.Calls = {
    Enabled = true,
    VoiceProvider = 'auto',
    RingTimeout = 30000,
    HistoryLimit = 100,
    AutoOpenIncoming = true,
    DefaultCallVolume = 60,
    SpeakerCallVolume = 100,
    Debug = false,
    VoiceResources = {
        'pma-voice', 'mumble-voip', 'saltychat', 'tokovoip_script', 'toko-voip'
    },
    -- Ismeretlen/egyedi VOIP resource-hoz szerver exporttal lehet csatlakozni.
    -- A Join/Leave export parameterei: (playerSource, callChannel, callId, peerSource)
    Custom = {
        Resource = '',
        JoinServerExport = '',
        LeaveServerExport = '',
        SpeakerServerExport = '',
    }
}

--- InstaSnap tesztkornyezet
--- Ideiglenesen bekapcsolva: a szerver minden resource-indulaskor letrehoz egy
--- friss, valodi adatbazisbol mukodo teszt Live-ot. A teszt utan allitsd false-ra.
Config.InstaSnap = {
    EnableTestLive = true,
    TestLive = {
        StreamerIdentifier = 'nexus_test_live_host',
        PhoneNumber = '555-LIVE',
        Username = 'nexus_live',
        Name = 'Nexus Live Studio',
        AvatarUrl = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
        PreviewUrl = 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&auto=format&fit=crop&q=85',
        Title = 'TESZT ELO - chat, ajandekok es egyenleg proba',
        Category = 'Nexus tesztstudio',
        Viewers = 247,
    }
}
