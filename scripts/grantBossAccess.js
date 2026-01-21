const { Client, GatewayIntentBits, PermissionFlagsBits } = require('discord.js');
const config = require('../src/config.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
    ]
});

// Channel IDs to HIDE from Boss role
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
        
        // Find the Boss role
        const bossRole = guild.roles.cache.find(r => r.name === 'Boss');
        if (!bossRole) {
            console.error('Could not find 👑 Boss role!');
            process.exit(1);
        }
        
        console.log(`Found role: ${bossRole.name} (ID: ${bossRole.id})`);
        
        // Go through ALL channels
        console.log('\n🔧 Updating channel permissions...\n');
        
        for (const [channelId, channel] of guild.channels.cache) {
            // Skip category channels (type 4)
            if (channel.type === 4) {
                console.log(`📁 Skipping category: ${channel.name}`);
                continue;
            }
            
            const channelType = channel.type === 2 ? '🔊 VC' : '💬 Text';
            
            if (CHANNELS_TO_HIDE.includes(channelId)) {
                // HIDE these channels
                await channel.permissionOverwrites.edit(bossRole, {
                    ViewChannel: false,
                    Connect: false,
                });
                console.log(`❌ HIDDEN: ${channelType} "${channel.name}"`);
            } else {
                // ALLOW access to all other channels
                await channel.permissionOverwrites.edit(bossRole, {
                    ViewChannel: true,
                    Connect: true,
                    SendMessages: true,
                    Speak: true,
                });
                console.log(`✅ ACCESS: ${channelType} "${channel.name}"`);
            }
        }
        
        console.log('\n========================================');
        console.log('✅ Done! 👑 Boss role updated:');
        console.log('   - Can see ALL channels');
        console.log('   - EXCEPT: Owner Zone & activity-logs');
        console.log('========================================');
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    client.destroy();
    process.exit(0);
});

client.login(config.token);
