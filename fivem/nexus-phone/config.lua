--[[
    Nexus Phone - Fő konfigurációs belépési pont
    A részletes beállítások a `config/` almappában találhatók:
      - config/config.lua  (Alapbeállítások, Framework, Inventory, Nyelv)
      - config/camera.lua  (FiveM GTA Scripted Camera, FOV, Forgatás, Zoom)
      - config/media.lua   (Fivemanage / Custom Upload, Galéria, Képméret)
]]

Config = Config or {}

-- Ha a szerver nem a config/ mappát tölti be közvetlenül, itt is betölthető:
-- (A moduláris fájlok a fxmanifest.lua shared_scripts részében vannak deklarálva)
