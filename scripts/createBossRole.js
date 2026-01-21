const { Client, GatewayIntentBits, PermissionFlagsBits } = require('discord.js');
const config = require('../src/config.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
    ]
});

// Channel IDs to hide from the new Boss role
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
        
        // Create new Boss role with all powers EXCEPT Administrator
        console.log('\n🔧 Creating new "Boss" role...');
        
        const newBossRole = await guild.roles.create({
            name: '👑 Boss',
            color: '#FFD700', // Gold color
            hoist: true, // Show separately in member list
            permissions: [
                PermissionFlagsBits.KickMembers,
                PermissionFlagsBits.BanMembers,
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.ManageGuild,
                PermissionFlagsBits.AddReactions,
                PermissionFlagsBits.ViewAuditLog,
                PermissionFlagsBits.PrioritySpeaker,
                PermissionFlagsBits.Stream,
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.SendTTSMessages,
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
                PermissionFlagsBits.UseEmbeddedActivities,
                PermissionFlagsBits.ModerateMembers,
                PermissionFlagsBits.UseSoundboard,
                PermissionFlagsBits.CreateGuildExpressions,
                PermissionFlagsBits.CreateEvents,
                PermissionFlagsBits.UseExternalSounds,
                PermissionFlagsBits.SendVoiceMessages,
                PermissionFlagsBits.SendPolls,
                // NO Administrator - this is the key!
            ],
            reason: 'New Boss role with restricted channel access'
        });
        
        console.log(`✅ Created role: ${newBossRole.name} (ID: ${newBossRole.id})`);
        
        // Now hide channels from this new role
        console.log('\n🔒 Setting channel restrictions...');
        for (const channelId of CHANNELS_TO_HIDE) {
            const channel = guild.channels.cache.get(channelId);
            
            if (!channel) {
                console.log(`⚠️  Channel ID "${channelId}" not found, skipping...`);
                continue;
            }
            
            console.log(`Hiding channel: ${channel.name}`);
            
            await channel.permissionOverwrites.edit(newBossRole, {
                ViewChannel: false,
                Connect: false,
            });
            
            console.log(`✅ Hidden "${channel.name}" from 👑 Boss role`);
        }
        
        console.log('\n========================================');
        console.log('✅ SUCCESS! New "👑 Boss" role created!');
        console.log('');
        console.log('Powers INCLUDED:');
        console.log('   ✓ Kick/Ban members');
        console.log('   ✓ Mute/Deafen/Move members');
        console.log('   ✓ Manage channels, roles, messages');
        console.log('   ✓ View audit log');
        console.log('   ✓ All other mod powers');
        console.log('');
        console.log('Powers EXCLUDED:');
        console.log('   ✗ Administrator (allows channel hiding to work)');
        console.log('');
        console.log('Hidden channels:');
        console.log('   ✗ 👑 Owner Zone (VC)');
        console.log('   ✗ 📝-activity-logs (Text)');
        console.log('');
        console.log('NEXT STEPS:');
        console.log('   1. Remove old @boss role from users');
        console.log('   2. Assign new "👑 Boss" role to them');
        console.log('   3. (Optional) Delete old @boss role');
        console.log('========================================');
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    client.destroy();
    process.exit(0);
});

client.login(config.token);
