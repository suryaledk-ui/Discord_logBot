const { theme, getFont } = require('./theme');
const components = require('./components');

const charts = {
    // Draw horizontal bar chart
    drawBarChart(ctx, data, x, y, width, height, options = {}) {
        const {
            barHeight = 20,
            barGap = 8,
            showLabels = true,
            showValues = true,
            maxBars = 10,
            valueFormatter = (v) => v.toString()
        } = options;

        const items = data.slice(0, maxBars);
        const maxValue = Math.max(...items.map(d => d.value), 1);
        const labelWidth = showLabels ? 100 : 0;
        const valueWidth = showValues ? 60 : 0;
        const barWidth = width - labelWidth - valueWidth - 20;

        let currentY = y;

        items.forEach((item, index) => {
            const barY = currentY;
            
            // Label
            if (showLabels) {
                ctx.font = getFont(theme.fontSizes.small);
                ctx.fillStyle = theme.colors.textSecondary;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                components.drawTextWithEllipsis(
                    ctx,
                    item.label,
                    x,
                    barY + barHeight / 2,
                    labelWidth - 10,
                    getFont(theme.fontSizes.small),
                    theme.colors.textSecondary
                );
            }

            // Bar background
            const barX = x + labelWidth;
            components.fillRoundedRect(
                ctx,
                barX,
                barY,
                barWidth,
                barHeight,
                4,
                theme.colors.cardBgLight
            );

            // Bar fill
            const fillWidth = Math.max(8, (item.value / maxValue) * barWidth);
            const barColor = item.color || theme.colors.chartColors[index % theme.colors.chartColors.length];
            components.fillRoundedRect(
                ctx,
                barX,
                barY,
                fillWidth,
                barHeight,
                4,
                barColor
            );

            // Value
            if (showValues) {
                ctx.font = getFont(theme.fontSizes.small, 'bold');
                ctx.fillStyle = theme.colors.textPrimary;
                ctx.textAlign = 'right';
                ctx.textBaseline = 'middle';
                ctx.fillText(valueFormatter(item.value), x + width, barY + barHeight / 2);
            }

            currentY += barHeight + barGap;
        });

        return currentY - y; // Return total height used
    },

    // Draw pie/donut chart
    drawDonutChart(ctx, data, centerX, centerY, outerRadius, innerRadius = 0, options = {}) {
        const { showLabels = false, startAngle = -Math.PI / 2 } = options;

        const total = data.reduce((sum, d) => sum + d.value, 0);
        if (total === 0) return;

        let currentAngle = startAngle;

        data.forEach((item, index) => {
            const sliceAngle = (item.value / total) * Math.PI * 2;
            const color = item.color || theme.colors.chartColors[index % theme.colors.chartColors.length];

            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, outerRadius, currentAngle, currentAngle + sliceAngle);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();

            currentAngle += sliceAngle;
        });

        // Draw inner circle for donut
        if (innerRadius > 0) {
            ctx.beginPath();
            ctx.arc(centerX, centerY, innerRadius, 0, Math.PI * 2);
            ctx.fillStyle = theme.colors.cardBg;
            ctx.fill();
        }
    },

    // Draw legend
    drawLegend(ctx, data, x, y, options = {}) {
        const {
            direction = 'vertical',
            itemWidth = 120,
            itemHeight = 20,
            columns = 1,
            maxItems = 10
        } = options;

        const items = data.slice(0, maxItems);
        let currentX = x;
        let currentY = y;
        let col = 0;

        items.forEach((item, index) => {
            const color = item.color || theme.colors.chartColors[index % theme.colors.chartColors.length];

            // Color box
            components.fillRoundedRect(ctx, currentX, currentY + 4, 12, 12, 2, color);

            // Label
            ctx.font = getFont(theme.fontSizes.small);
            ctx.fillStyle = theme.colors.textSecondary;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            components.drawTextWithEllipsis(
                ctx,
                item.label,
                currentX + 18,
                currentY + 3,
                itemWidth - 25,
                getFont(theme.fontSizes.small),
                theme.colors.textSecondary
            );

            if (direction === 'vertical') {
                col++;
                if (col >= columns) {
                    col = 0;
                    currentY += itemHeight;
                    currentX = x;
                } else {
                    currentX += itemWidth;
                }
            } else {
                currentX += itemWidth;
            }
        });

        return direction === 'vertical' 
            ? (Math.ceil(items.length / columns) * itemHeight)
            : itemHeight;
    },

    // Draw mini sparkline
    drawSparkline(ctx, data, x, y, width, height, color = theme.colors.accent) {
        if (data.length < 2) return;

        const maxVal = Math.max(...data);
        const minVal = Math.min(...data);
        const range = maxVal - minVal || 1;
        const stepX = width / (data.length - 1);

        ctx.beginPath();
        ctx.moveTo(x, y + height - ((data[0] - minVal) / range) * height);

        data.forEach((val, i) => {
            const px = x + i * stepX;
            const py = y + height - ((val - minVal) / range) * height;
            ctx.lineTo(px, py);
        });

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Fill area under line
        ctx.lineTo(x + width, y + height);
        ctx.lineTo(x, y + height);
        ctx.closePath();
        ctx.fillStyle = color + '20'; // Add transparency
        ctx.fill();
    },

    // Draw activity heatmap (simplified)
    drawHeatmap(ctx, data, x, y, cellSize = 15, gap = 2) {
        // data is array of { hour: 0-23, value: number }
        const maxValue = Math.max(...data.map(d => d.value), 1);
        
        // Draw 24 cells for hours
        data.forEach((item) => {
            const cellX = x + item.hour * (cellSize + gap);
            const intensity = item.value / maxValue;
            const color = this.interpolateColor(theme.colors.cardBgLight, theme.colors.accentGreen, intensity);
            
            components.fillRoundedRect(ctx, cellX, y, cellSize, cellSize, 2, color);
        });

        // Hour labels (every 6 hours)
        ctx.font = getFont(theme.fontSizes.tiny);
        ctx.fillStyle = theme.colors.textMuted;
        ctx.textAlign = 'center';
        [0, 6, 12, 18].forEach(hour => {
            const labelX = x + hour * (cellSize + gap) + cellSize / 2;
            ctx.fillText(`${hour}:00`, labelX, y + cellSize + 12);
        });

        return cellSize + 20; // Return height used
    },

    // Color interpolation helper
    interpolateColor(color1, color2, factor) {
        const hex = (c) => parseInt(c.slice(1), 16);
        const r = (h) => (h >> 16) & 255;
        const g = (h) => (h >> 8) & 255;
        const b = (h) => h & 255;

        const h1 = hex(color1);
        const h2 = hex(color2);

        const ri = Math.round(r(h1) + (r(h2) - r(h1)) * factor);
        const gi = Math.round(g(h1) + (g(h2) - g(h1)) * factor);
        const bi = Math.round(b(h1) + (b(h2) - b(h1)) * factor);

        return `rgb(${ri}, ${gi}, ${bi})`;
    }
};

module.exports = charts;
