const { Client, GatewayIntentBits } = require('discord.js');
const config = require('../src/config.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
    ]
});

// Log channels to make silent
const LOG_CHANNELS = [
    '1462376467101913239',  // activity-logs
    // Add audit-logs channel ID if you want
];

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    
    try {
        const guild = client.guilds.cache.first();
        console.log(`Working on guild: ${guild.name}`);
        
        const everyoneRole = guild.roles.everyone;
        
        for (const channelId of LOG_CHANNELS) {
            const channel = guild.channels.cache.get(channelId);
            if (!channel) {
                console.log(`⚠️ Channel ${channelId} not found`);
                continue;
            }
            
            // Deny @everyone from mentioning and viewing (suppresses notifications)
            await channel.permissionOverwrites.edit(everyoneRole, {
                ViewChannel: false,        // Can't see channel
                SendMessages: false,       // Can't send messages
                MentionEveryone: false,    // Can't @everyone/@here
            });
            
            console.log(`✅ "${channel.name}" - @everyone blocked, no notifications possible`);
        }
        
        console.log('\n========================================');
        console.log('✅ Log channels are now silent!');
        console.log('   - @everyone cannot see them');
        console.log('   - No notification sounds will occur');
        console.log('   - Only roles with explicit access can view');
        console.log('========================================');
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    client.destroy();
    process.exit(0);
});

client.login(config.token);
