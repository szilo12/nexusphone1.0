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
    },

    -- Automatikus telefonos banki értesítések. Qbox/QBCore alatt a core hivatalos
    -- OnMoneyChange eseményét használja; külső bankokhoz opcionális balance-poll fallback van.
    Notifications = {
        Enabled = true,
        Bank = true,
        Cash = false,
        Crypto = false,
        MinimumAmount = 1,
        DedupeMs = 900,
        Persist = true,
        HistoryLimit = 50,
        RefreshBankApp = true,
        ShowBalance = true,
        -- FONTOS: az ismeretlen okú banki jóváírást NE tekintsük automatikusan fizetésnek.
        -- A Qbox /givemoney parancsa jelenleg ok (reason) nélkül hívja az AddMoney-t,
        -- ezért annak eseménye is "unknown" lehet. Ha ezt true-ra állítod, az admin
        -- jóváírásokat is tévesen munkabérnek jelölheti.
        TreatUnknownBankIncomeAsSalary = false,

        -- Ha egy "unknown" banki jóváírás összege PONTOSAN megegyezik a karakter
        -- aktuális job payment értékével, a Nexus ezt opcionálisan munkabérnek veheti.
        -- Így a reason nélküli paycheck még felismerhető, de egy tetszőleges /givemoney
        -- összeg nem lesz automatikusan "Mentőszolgálat fizetés".
        DetectUnknownSalaryByJobPayment = true,

        -- A NexusRP Qbox a munkafokozat alapfizeteset ezzel szorozza meg.
        -- Erre azert van szukseg, mert a gyari sendPaycheck nem ad reason erteket.
        PaycheckMultiplier = 250,

        -- Bővíthető ok-listák. A saját scriptjeid AddMoney/RemoveMoney hívásainál
        -- érdemes mindig beszédes reason-t átadni (pl. "paycheck", "vehicle-purchase").
        SalaryReasons = {
            'paycheck', 'salary', 'payroll', 'wage',
            'job-paycheck', 'job_paycheck', 'job salary',
            'munkabér', 'munkaber'
        },
        AdminReasons = {
            'admin', 'admin-givemoney', 'admin_givemoney',
            'givemoney', 'give money', 'addmoney', 'setmoney'
        },
        -- 'set' műveletnél csak akkor jelez, ha már ismert volt az előző egyenleg,
        -- így login/resource start közben nem kap a játékos hamis banki értesítést.
        NotifySetOperations = true,
        FallbackPoll = {
            Enabled = true,
            Interval = 2500, -- ms; főleg PEFCL/custom/külső bankokhoz
        },
        IgnoreReasons = {
            'nexus-phone-balance-sync',
            'player-loaded',
            'character-loaded',
        },
    }
}

--- Garázs alkalmazás (READ-ONLY)
--- A telefonból NEM lehet járművet kivenni/spawnolni/elrakni.
--- Csak tulajdonosi lista, állapot, garázs/lefoglaló és GPS információ.
Config.Garage = {
    Enabled = true,
    Provider = 'auto', -- auto / qbx_garages / jg-advancedgarages / qb-garages / cd_garage / okokGarage / qs-advancedgarages / database
    Debug = false,
    -- Ha egy migralt / egyedi player_vehicles tablabban a citizenid nincs kitoltve,
    -- a rendszer masodlagosan a framework license mezovel is megprobalhatja.
    AllowLicenseFallback = true,
    RefreshCooldown = 500, -- ms
    LocateCooldown = 250,  -- ms

    -- Kint lévő, ténylegesen spawnolt saját jármű helyének megjelölése.
    LiveTracking = true,
    AllowVehicleTracking = true,
    AllowGarageRouting = true,

    -- Automatikus járműképek. A {model} helyére a spawn/model név kerül.
    -- Custom/add-on autóknál az Overrides táblában lehet pontos képet megadni.
    VehicleImages = {
        Enabled = true,
        BaseUrl = 'https://cdn.jsdelivr.net/gh/Stuyk/gtav-image-archive/vehicles/{model}.webp',
        Overrides = {
            -- ['custommodel'] = 'https://sajat-cdn.hu/vehicles/custommodel.webp',
        },
    },

    -- qbx_garages és jg-advancedgarages helyszínei automatikusan olvashatók.
    -- Escrowolt / export nélküli garage scripteknél itt lehet a garage ID-k GPS pontját megadni.
    Locations = {
        -- ['pillboxgarage'] = { label = 'Pillbox Garage', coords = vec3(215.0, -809.0, 30.7) },
        -- ['impound'] = { label = 'Városi lefoglaló', coords = vec3(408.6, -1625.5, 29.3), isImpound = true },
    },

    DefaultImpound = {
        label = 'Városi lefoglaló',
        coords = nil, -- pl. vec3(408.6, -1625.5, 29.3)
    },

    -- Egyedi / escrowolt rendszerhez opcionális szerveroldali adapter.
    -- GetVehicles(src) egy vehicle listát adjon vissza a server/garage.lua normalizált mezőivel.
    CustomProvider = {
        Enabled = false,
        Name = 'custom',
        GetVehicles = nil,
    },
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
    -- Jármű-karosszéria és ablakok hangerőcsillapítása. Ha nem tetszik,
    -- állítsd false-ra; ehhez nem kell fájlokat visszamásolni.
    vehicleAcoustics = true,
}

--- Hivasrendszer es VOIP integracio.
--- VoiceProvider: 'auto', 'pma-voice', 'mumble-voip', 'saltychat',
--- 'tokovoip_script', 'native' vagy 'custom'. Auto modban az elso futot valasztja.
Config.Calls = {
    Enabled = true,
    -- true: SeparatePhones modban a jatekos a nala levo masik fizikai telefon
    -- szamat is hivhatja. Az aktualisan hasznalt keszulek sajat szama mindig tiltott.
    -- false: a jatekos inventoryjaban levo osszes sajat telefonszam tiltott.
    AllowCallingOwnOtherPhones = true,
    VoiceProvider = 'auto',
    RingTimeout = 30000,
    -- Minimal click-spam protection only. Call session/request IDs handle rapid hangup -> redial safely.
    RapidRecallCooldown = 120,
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

-- LB Phone-szerű WebRTC videóhívás. A TURN szervert a szerver tulajdonosa
-- állítja be; a klienshez soha ne kerüljön API token.
Config.WebRTC = {
    Enabled = true,
    IceServers = {
        { urls = 'stun:stun.l.google.com:19302' },
        -- { urls = 'turn:turn.example.com:3478', username = 'USER', credential = 'PASSWORD' },
    },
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
