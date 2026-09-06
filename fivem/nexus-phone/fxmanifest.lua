fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'nexus-phone'
author 'Nexus'
description 'NexusPhone – Production FiveM Phone Resource (React + NUI)'
version '2.0.0'

ui_page 'html/index.html'

dependencies {
    'oxmysql'
}

shared_scripts {
    'config/config.lua',
    'config/camera.lua',
    'config/media.lua',
    'config/maps.lua',
    'config/match.lua',
    'config.lua',
    'bridge/framework.lua'
}

client_scripts {
    'client/camera.lua',
    'client/gallery.lua',
    'client/nui.lua',
    'client.lua',
    'client/calls.lua',
    'client/instasnap.lua',
    'client/banking.lua',
    'client/garage.lua',
    'client/maps.lua',
    'client/match.lua',
    'client/productivity.lua',
    'client/live_activities.lua'
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/uploads/fivemanage.lua',
    'server/uploads/imgur.lua',
    'server/uploads/discord.lua',
    'server/uploads/s3.lua',
    'server/uploads/custom.lua',
    'server/uploads/local.lua',
    'server/uploads/index.lua',
    'server/gallery.lua',
    'server/camera.lua',
    'server.lua',
    'server/instasnap.lua',
    'server/banking.lua',
    'server/garage.lua',
    'server/match.lua',
    'server/productivity.lua'
}

files {
    'html/index.html',
    'html/assets/**',
    'html/**/*.js',
    'html/**/*.css',
    'html/**/*.png',
    'html/**/*.jpg',
    'html/**/*.svg',
    'html/**/*.ogg',
    'html/**/*.woff2',
}
