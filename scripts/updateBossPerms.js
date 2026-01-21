const { Client, GatewayIntentBits, PermissionFlagsBits } = require('discord.js');
const config = require('../src/config.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
    ]
});

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    
    try {
        const guild = client.guilds.cache.first();
        console.log(`Working on guild: ${guild.name}`);
        
        const bossRole = guild.roles.cache.find(r => r.name === 'Boss');
        if (!bossRole) {
            console.error('Could not find 👑 Boss role!');
            process.exit(1);
        }
        
        console.log(`Found role: ${bossRole.name}`);
        console.log(`\nCurrent permissions:`);
        console.log(bossRole.permissions.toArray().join(', '));
        
        // Set new permissions - REMOVE dangerous ones
        const newPermissions = [
            // Moderation powers (keep these)
            PermissionFlagsBits.KickMembers,
            PermissionFlagsBits.BanMembers,
            PermissionFlagsBits.MuteMembers,
            PermissionFlagsBits.DeafenMembers,
            PermissionFlagsBits.MoveMembers,
            PermissionFlagsBits.ModerateMembers,  // Timeout
            
            // General permissions (keep these)
            PermissionFlagsBits.ViewAuditLog,
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.UseExternalEmojis,
            PermissionFlagsBits.AddReactions,
            PermissionFlagsBits.UseApplicationCommands,
            
            // Voice permissions (keep these)
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.Stream,
            PermissionFlagsBits.UseVAD,
            PermissionFlagsBits.PrioritySpeaker,
            
            // Nickname (keep)
            PermissionFlagsBits.ChangeNickname,
            PermissionFlagsBits.ManageNicknames,
            
            // REMOVED:
            // - ManageChannels (can't rename/delete channels)
            // - ManageMessages (can't delete others' messages)
            // - ManageRoles (can't change roles)
            // - ManageGuild (can't change server settings)
            // - ManageWebhooks
            // - MentionEveryone
            // - Administrator
        ];
        
        console.log('\n🔧 Updating Boss role permissions...');
        await bossRole.setPermissions(newPermissions);
        
        console.log('\n========================================');
        console.log('✅ Boss role permissions updated!');
        console.log('');
        console.log('✅ CAN do:');
        console.log('   - Kick/Ban members');
        console.log('   - Mute/Deafen/Move members in VC');
        console.log('   - Timeout members');
        console.log('   - Change nicknames');
        console.log('   - View audit log');
        console.log('');
        console.log('❌ CANNOT do:');
        console.log('   - Delete messages');
        console.log('   - Rename/delete channels');
        console.log('   - Change roles');
        console.log('   - Change server settings');
        console.log('========================================');
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    client.destroy();
    process.exit(0);
});

client.login(config.token);
