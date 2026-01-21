const fs = require('fs');
const https = require('https');
const path = require('path');

const fonts = [
    { name: 'Poppins-Bold.ttf', url: 'https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-Bold.ttf' },
    { name: 'Poppins-Regular.ttf', url: 'https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-Regular.ttf' },
    { name: 'Poppins-Medium.ttf', url: 'https://github.com/google/fonts/raw/main/ofl/poppins/Poppins-Medium.ttf' }
];

const dir = path.join(__dirname, '../assets/fonts');
if (!fs.existsSync(dir)){
    fs.mkdirSync(dir, { recursive: true });
}

fonts.forEach(font => {
    const filePath = path.join(dir, font.name);
    const file = fs.createWriteStream(filePath);
    https.get(font.url, function(response) {
        response.pipe(file);
        file.on('finish', () => {
            file.close();
            console.log(`Downloaded ${font.name}`);
        });
    }).on('error', (err) => {
        fs.unlink(filePath); 
        console.error(`Error downloading ${font.name}: ${err.message}`);
    });
});
