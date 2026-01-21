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
    '1450893241174982686',  // Voice channel
    '1462376467101913239',  // Text channel (activity_log)
];

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}`);
    
    try {
        // Get the first guild (or specify guild ID)
        const guild = client.guilds.cache.first();
        if (!guild) {
            console.error('No guild found!');
            process.exit(1);
        }
        
        console.log(`Working on guild: ${guild.name}`);
        
        // List all channels
        console.log('\n📋 All channels in server:');
        guild.channels.cache.forEach(c => {
            const type = c.type === 2 ? '🔊 VC' : c.type === 0 ? '💬 Text' : `Type ${c.type}`;
            console.log(`   ${type}: "${c.name}"`);
        });
        
        // Find the @boss role
        const bossRole = guild.roles.cache.find(r => r.name.toLowerCase() === 'boss');
        if (!bossRole) {
            console.error('Could not find @boss role!');
            process.exit(1);
        }
        
        console.log(`Found @boss role: ${bossRole.name} (ID: ${bossRole.id})`);
        console.log(`Current permissions: ${bossRole.permissions.toArray().join(', ')}`);
        
        // Find and update channels by ID
        for (const channelId of CHANNELS_TO_HIDE) {
            const channel = guild.channels.cache.get(channelId);
            
            if (!channel) {
                console.log(`⚠️  Channel ID "${channelId}" not found, skipping...`);
                continue;
            }
            
            console.log(`\nUpdating channel: ${channel.name} (${channel.type === 2 ? 'Voice' : 'Text'})`);
            
            // Set permission overwrite to deny View Channel for @boss
            await channel.permissionOverwrites.edit(bossRole, {
                ViewChannel: false,
                Connect: false,  // Also deny connect for VCs
            });
            
            console.log(`✅ Hidden "${channel.name}" from @boss role`);
        }
        
        console.log('\n========================================');
        console.log('✅ Done! @boss role updated:');
        console.log('   - Still has kick/move/drag powers');
        console.log('   - Cannot see: ' + CHANNELS_TO_HIDE.join(', '));
        console.log('========================================');
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    // Disconnect after done
    client.destroy();
    process.exit(0);
});

client.login(config.token);
