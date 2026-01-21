# LogBot - Discord Server Logging Bot

A comprehensive Discord server logging bot that creates beautiful, visual logs with Canvas-generated images. Track server activity, moderation actions, and get daily summaries - all in a clean, organized format visible only to your admin team.

## Features

### Audit Logs Channel
Tracks server-level events with beautiful visual cards:
- Member joins/leaves
- Bans/unbans/kicks
- Role create/delete/update
- Channel create/delete/update
- Server settings changes
- Emoji create/delete
- Thread creation
- Invite creation
- Server boosts
- Member timeouts

### Activity Logs Channel
Tracks user activity:
- Message deleted (shows content, who deleted)
- Message edited (before/after comparison)
- Voice channel activity (join, leave, duration)
- Voice mute/deafen/screen share
- Nickname changes
- Emoji usage tracking

### Daily Summary Channel
Posted at midnight (IST) with:
- Voice activity leaderboard
- Message statistics
- Top emojis used
- Moderation summary
- Beautiful dashboard image

### Security Features
- All log channels are **hidden from regular users**
- Only `@boss` role can view the channels
- Channels are **silent** (no notifications, no unread indicators)
- Boss role users can view but **cannot send messages**

## Setup

### Prerequisites
- Node.js 18+ installed
- A Discord bot token
- A server where you have admin permissions

### 1. Create Discord Bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click "New Application" and give it a name
3. Go to "Bot" section and click "Add Bot"
4. Enable these **Privileged Gateway Intents**:
   - PRESENCE INTENT
   - SERVER MEMBERS INTENT
   - MESSAGE CONTENT INTENT
5. Copy the bot token (you'll need this later)

### 2. Invite Bot to Server

Generate an invite URL with these permissions:
- View Channels
- Manage Channels
- Read Message History
- Send Messages
- Attach Files
- Embed Links
- Manage Roles
- View Audit Log

Or use this permission integer: `1100586254416`

Invite URL format:
```
https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=1100586254416&scope=bot
```

### 3. Install and Configure

```bash
# Clone or download the bot
cd logbot

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit .env with your settings
```

### 4. Configure Environment Variables

Edit `.env` file:

```env
# Required: Your bot token from Discord Developer Portal
DISCORD_TOKEN=your_bot_token_here

# Required: Your bot's client ID
CLIENT_ID=your_client_id_here

# Optional: Name of the boss role (default: boss)
BOSS_ROLE_NAME=boss

# Optional: Timezone for daily summary (default: Asia/Kolkata)
TIMEZONE=Asia/Kolkata

# Optional: How many days to keep logs (default: 90)
DATA_RETENTION_DAYS=90

# Optional: Hour to post daily summary (0-23, default: 0 = midnight)
SUMMARY_HOUR=0
```

### 5. Start the Bot

```bash
# Production
npm start

# Development (auto-restart on changes)
npm run dev
```

## How It Works

### First Run
When the bot joins a server (or starts up), it will:
1. Find or create a `@boss` role
2. Create a log category called "Server Logs"
3. Create 3 channels:
   - `#audit-logs` - Server administration events
   - `#activity-logs` - User activity tracking
   - `#daily-summary` - Daily statistics
4. Configure permissions so only `@boss` role can view

### Assigning Access
To give someone access to the logs:
1. Go to Server Settings > Roles
2. Find the `@boss` role
3. Assign it to the user

### Channel Permissions
All log channels have these permissions:
- `@everyone`: Cannot see the channels
- `@boss`: Can view and read history, cannot send messages
- Bot: Can send messages and attach files

## Configuration Options

### Timezone
The bot uses `Asia/Kolkata` (IST) by default. Change this in `.env`:
```env
TIMEZONE=America/New_York
TIMEZONE=Europe/London
TIMEZONE=Asia/Tokyo
```

### Data Retention
By default, logs are kept for 90 days. Change this in `.env`:
```env
DATA_RETENTION_DAYS=30   # Keep for 30 days
DATA_RETENTION_DAYS=365  # Keep for 1 year
```

### Boss Role Name
If you want to use a different role name:
```env
BOSS_ROLE_NAME=admin
BOSS_ROLE_NAME=moderator
BOSS_ROLE_NAME=staff
```

## File Structure

```
logbot/
├── src/
│   ├── index.js              # Bot entry point
│   ├── config.js             # Configuration
│   ├── database/
│   │   ├── db.js             # SQLite setup
│   │   └── queries.js        # Database operations
│   ├── events/
│   │   ├── ready.js          # Bot startup
│   │   ├── guildCreate.js    # New server joined
│   │   ├── audit/            # Audit log events
│   │   └── activity/         # Activity log events
│   ├── graphics/
│   │   ├── theme.js          # Colors, fonts
│   │   ├── components.js     # Reusable UI elements
│   │   ├── charts.js         # Chart drawing
│   │   ├── auditCard.js      # Audit event cards
│   │   ├── activityCard.js   # Activity event cards
│   │   └── summaryDashboard.js # Daily summary
│   ├── services/
│   │   ├── channelManager.js # Channel setup
│   │   ├── scheduler.js      # Cron jobs
│   │   └── auditFetcher.js   # Discord audit log
│   └── utils/
│       ├── formatters.js     # Text/date formatting
│       ├── logger.js         # Console logging
│       └── avatarCache.js    # Avatar caching
├── data/
│   └── logbot.db             # SQLite database
├── package.json
├── .env                      # Environment variables
└── README.md
```

## Troubleshooting

### Bot doesn't respond
- Check if the bot is online in Discord
- Verify your `DISCORD_TOKEN` is correct
- Check console for error messages

### Channels not created
- Ensure bot has "Manage Channels" permission
- Ensure bot has "Manage Roles" permission
- Check if there's an existing category with the same name

### Can't see log channels
- Ensure you have the `@boss` role
- Try re-assigning the role
- Check channel permissions manually

### Missing message content in logs
- Ensure "MESSAGE CONTENT INTENT" is enabled in Discord Developer Portal
- Restart the bot after enabling

### Daily summary not posting
- Check timezone configuration
- Verify the bot was running at midnight
- Check console for scheduler errors

## Support

For issues and feature requests, please open an issue on GitHub.

## License

MIT License - Feel free to modify and use for your own servers!
"# Discord_logBot" 
