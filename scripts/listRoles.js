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
        
        console.log('\n📋 All roles:');
        guild.roles.cache.forEach(r => {
            console.log(`   "${r.name}" (ID: ${r.id})`);
        });
        
    } catch (error) {
        console.error('Error:', error);
    }
    
    client.destroy();
    process.exit(0);
});

client.login(config.token);
