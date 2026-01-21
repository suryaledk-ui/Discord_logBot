const https = require('https');
const http = require('http');

// Simple in-memory cache for avatar images
const avatarCache = new Map();
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

async function fetchImage(url) {
    return new Promise((resolve, reject) => {
        const protocol = url.startsWith('https') ? https : http;
        
        const request = protocol.get(url, { timeout: 5000 }, (response) => {
            // Handle redirects
            if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
                fetchImage(response.headers.location).then(resolve).catch(reject);
                return;
            }

            if (response.statusCode !== 200) {
                reject(new Error(`Failed to fetch image: ${response.statusCode}`));
                return;
            }

            const chunks = [];
            response.on('data', chunk => chunks.push(chunk));
            response.on('end', () => resolve(Buffer.concat(chunks)));
            response.on('error', reject);
        });

        request.on('error', reject);
        request.on('timeout', () => {
            request.destroy();
            reject(new Error('Request timeout'));
        });
    });
}

const avatarUtils = {
    // Get avatar URL for a user
    getAvatarUrl(user, size = 128) {
        if (!user) return null;
        
        // Discord only accepts these sizes: 16, 32, 64, 128, 256, 512, 1024, 2048, 4096
        const validSizes = [16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
        const validSize = validSizes.find(s => s >= size) || 128;
        
        // Discord.js User objects have displayAvatarURL method
        if (typeof user.displayAvatarURL === 'function') {
            try {
                // Discord.js v14 format
                const url = user.displayAvatarURL({ 
                    size: validSize, 
                    format: 'png',
                    dynamic: false 
                });
                return url;
            } catch (e) {
                // Try alternative format for different discord.js versions
                try {
                    const url = user.displayAvatarURL({ size: validSize });
                    return url;
                } catch (e2) {
                    // Fall through to manual
                }
            }
        }
        
        // Manual avatar URL construction
        if (user.avatar) {
            const format = user.avatar.startsWith('a_') ? 'gif' : 'png';
            return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${format}?size=${validSize}`;
        }
        
        // Default avatar - new Discord avatar system
        try {
            const index = (!user.discriminator || user.discriminator === '0')
                ? Number((BigInt(user.id) >> 22n) % 6n)
                : parseInt(user.discriminator) % 5;
            return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
        } catch {
            return `https://cdn.discordapp.com/embed/avatars/0.png`;
        }
    },

    // Get guild icon URL
    getGuildIconUrl(guild, size = 128) {
        if (!guild || !guild.icon) return null;
        const format = guild.icon.startsWith('a_') ? 'gif' : 'png';
        return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${format}?size=${size}`;
    },

    // Fetch avatar as buffer (with caching)
    async fetchAvatar(user, size = 128) {
        if (!user) return null;

        const cacheKey = `${user.id}-${size}`;
        const cached = avatarCache.get(cacheKey);
        
        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
            return cached.buffer;
        }

        try {
            const url = this.getAvatarUrl(user, size);
            if (!url) return null;

            const buffer = await fetchImage(url);
            
            avatarCache.set(cacheKey, {
                buffer,
                timestamp: Date.now()
            });

            // Cleanup old cache entries periodically
            if (avatarCache.size > 500) {
                const now = Date.now();
                for (const [key, value] of avatarCache) {
                    if (now - value.timestamp > CACHE_TTL) {
                        avatarCache.delete(key);
                    }
                }
            }

            return buffer;
        } catch (error) {
            // Avatar fetch failed, placeholder will be used
            return null;
        }
    },

    // Clear cache for a specific user
    clearCache(userId) {
        for (const key of avatarCache.keys()) {
            if (key.startsWith(userId)) {
                avatarCache.delete(key);
            }
        }
    },

    // Clear entire cache
    clearAllCache() {
        avatarCache.clear();
    }
};

module.exports = avatarUtils;
