const { Client, GatewayIntentBits, PermissionFlagsBits } = require('discord.js');
const config = require('../src/config.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
    ]
});

// Channel IDs to hide from @boss role
const CHANNELS_TO_HIDE = [
    '1450893241174982686',  // Voice channel - Owner Zone
    '1462376467101913239',  // Text channel - activity-logs
];

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    
    try {
        const guild = client.guilds.cache.first();
        if (!guild) {
            console.error('No guild found!');
            process.exit(1);
        }
        
        console.log(`Working on guild: ${guild.name}`);
        
        // Find the @boss role
        const bossRole = guild.roles.cache.find(r => r.name.toLowerCase() === 'boss');
        if (!bossRole) {
            console.error('Could not find @boss role!');
            process.exit(1);
        }
        
        console.log(`Found @boss role: ${bossRole.name} (ID: ${bossRole.id})`);
        
        // Remove Administrator but keep ALL other permissions
        // This is necessary because Administrator bypasses channel overwrites
        const newPermissions = bossRole.permissions.remove(PermissionFlagsBits.Administrator);
        
        // Add all the powerful permissions individually (so they still have full power except Admin)
        const fullPowerPermissions = newPermissions.add([
            PermissionFlagsBits.KickMembers,
            PermissionFlagsBits.BanMembers,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.ManageGuild,
            PermissionFlagsBits.ViewAuditLog,
            PermissionFlagsBits.PrioritySpeaker,
            PermissionFlagsBits.Stream,
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ManageMessages,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.MentionEveryone,
            PermissionFlagsBits.UseExternalEmojis,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.MuteMembers,
            PermissionFlagsBits.DeafenMembers,
            PermissionFlagsBits.MoveMembers,
            PermissionFlagsBits.UseVAD,
            PermissionFlagsBits.ChangeNickname,
            PermissionFlagsBits.ManageNicknames,
            PermissionFlagsBits.ManageRoles,
            PermissionFlagsBits.ManageWebhooks,
            PermissionFlagsBits.ManageGuildExpressions,
            PermissionFlagsBits.UseApplicationCommands,
            PermissionFlagsBits.ManageEvents,
            PermissionFlagsBits.ManageThreads,
            PermissionFlagsBits.CreatePublicThreads,
            PermissionFlagsBits.CreatePrivateThreads,
            PermissionFlagsBits.UseExternalStickers,
            PermissionFlagsBits.SendMessagesInThreads,
            PermissionFlagsBits.ModerateMembers,
            PermissionFlagsBits.SendVoiceMessages,
        ]);
        
        console.log('\n🔧 Removing Administrator permission (it bypasses channel overwrites)...');
        await bossRole.setPermissions(fullPowerPermissions);
        console.log('✅ Administrator removed, all other powers kept!');
        
        // Now set channel overwrites
        console.log('\n🔒 Setting channel overwrites...');
        for (const channelId of CHANNELS_TO_HIDE) {
            const channel = guild.channels.cache.get(channelId);
            
            if (!channel) {
                console.log(`⚠️  Channel ID "${channelId}" not found, skipping...`);
                continue;
            }
            
            console.log(`Hiding channel: ${channel.name}`);
            
            await channel.permissionOverwrites.edit(bossRole, {
                ViewChannel: false,
                Connect: false,
            });
            
            console.log(`✅ Hidden "${channel.name}" from @boss role`);
        }
        
        console.log('\n========================================');
        console.log('✅ Done! @boss role updated:');
        console.log('   - Removed: Administrator (was bypassing everything)');
        console.log('   - Kept: Kick, Ban, Mute, Move, Manage Channels, etc.');
        console.log('   - Hidden channels: Owner Zone, activity-logs');
        console.log('========================================');
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    client.destroy();
    process.exit(0);
});

client.login(config.token);
