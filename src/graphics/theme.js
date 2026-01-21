const { GlobalFonts } = require('@napi-rs/canvas');
const path = require('path');
const config = require('../config');

// Register Fonts
const fontDir = path.join(__dirname, '../../assets/fonts');
try {
    GlobalFonts.registerFromPath(path.join(fontDir, 'Poppins-Bold.ttf'), 'Poppins-Bold');
    GlobalFonts.registerFromPath(path.join(fontDir, 'Poppins-Regular.ttf'), 'Poppins-Regular');
    GlobalFonts.registerFromPath(path.join(fontDir, 'Poppins-Medium.ttf'), 'Poppins-Medium');
} catch (e) {
    console.error('Failed to load fonts:', e);
}

// Theme configuration for canvas graphics
const theme = {
    // Colors - "Cyber Midnight" Theme
    colors: {
        // Backgrounds
        background: '#050505',      // Pure black backing
        cardBg: '#0a0b10',          // Extremely dark blue-grey
        cardBgLight: '#11131a',     // Slightly lighter for gradient
        cardBorder: '#232634',
        cardBorderLight: '#6c7086', // Lighter border for highlights
        
        // Gradient backgrounds for cards
        gradientStart: '#0f1116',
        gradientEnd: '#000000',
        
        // Text
        textPrimary: '#ffffff',
        textSecondary: '#b4befe', // Soft blue-white
        textMuted: '#6c7086',     // Muted purple-grey
        
        // Hightlight/Sheen
        highlight: 'rgba(255, 255, 255, 0.05)',
        
        // Accents - Neon / Cyberpunk
        accent: '#89b4fa',       // Blue
        accentGreen: '#a6e3a1',  // Green
        accentRed: '#f38ba8',    // Red
        accentYellow: '#f9e2af', // Yellow
        accentPurple: '#cba6f7', // Purple
        accentOrange: '#fab387', // Peach
        accentPink: '#f5c2e7',   // Pink
        accentCyan: '#94e2d5',   // Teal
        
        // Event-specific mappings
        success: '#a6e3a1',
        danger: '#f38ba8',
        warning: '#f9e2af',
        info: '#89b4fa',
        
        // Glass Surface
        surface: 'rgba(255, 255, 255, 0.02)',
        surfaceHighlight: 'rgba(255, 255, 255, 0.07)',
        surfaceBorder: 'rgba(255, 255, 255, 0.08)',
        
        // Glows
        glowGreen: 'rgba(166, 227, 161, 0.2)',
        glowRed: 'rgba(243, 139, 168, 0.2)',
        glowBlue: 'rgba(137, 180, 250, 0.2)',
        glowPurple: 'rgba(203, 166, 247, 0.2)',
    },
    
    // Typography
    fonts: {
        primary: 'Poppins-Regular',
        bold: 'Poppins-Bold',
        medium: 'Poppins-Medium',
        fallback: 'Arial',
    },
    
    fontSizes: {
        title: 20,
        subtitle: 16,
        body: 14, // Slightly larger for readability
        small: 12,
        tiny: 10,
    },
    
    // Spacing
    spacing: {
        xs: 5,
        sm: 10,
        md: 15,
        lg: 20,
        xl: 30,
    },
    
    // Border radius - More curved
    borderRadius: {
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        full: 9999,
    },
    
    // Card dimensions
    card: {
        width: 800, // Wide format
        padding: 24,
        headerHeight: 40,
        avatarSize: 64,  // Standard Large
        avatarSizeSmall: 42, // Standard Small
        iconSize: 22,
    },
    
    // Summary dimensions
    summary: {
        width: 1000, // Extra wide for dashboards
        padding: 40,
        sectionPadding: 20,
    }
};

// Helper to get font string
function getFont(size, weight = 'normal') {
    const family = weight === 'bold' ? theme.fonts.bold : 
                   weight === 'medium' ? theme.fonts.medium : 
                   theme.fonts.primary;
    return `${size}px "${family}", "${theme.fonts.fallback}"`;
}

// Helper to get color by event type
function getEventColor(eventType) {
    if (eventType.toLowerCase().includes('delete') || 
        eventType.toLowerCase().includes('ban') || 
        eventType.toLowerCase().includes('kick') || 
        eventType.toLowerCase().includes('leave') || 
        eventType.toLowerCase().includes('deafen')) {
        return theme.colors.accentRed;
    }
    
    if (eventType.toLowerCase().includes('create') || 
        eventType.toLowerCase().includes('join') || 
        eventType.toLowerCase().includes('add') || 
        eventType.toLowerCase().includes('undeafen')) {
        return theme.colors.accentGreen;
    }
    
    if (eventType.toLowerCase().includes('update') || 
        eventType.toLowerCase().includes('edit') ||
        eventType.toLowerCase().includes('move')) {
        return theme.colors.accent; // Blue
    }
    
    if (eventType.toLowerCase().includes('warn') || 
        eventType.toLowerCase().includes('timeout')) {
        return theme.colors.accentYellow;
    }
    
    return theme.colors.accentPurple; // Default
}

module.exports = { theme, getFont, getEventColor };
