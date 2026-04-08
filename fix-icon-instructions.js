const fs = require('fs');
const path = require('path');

// This is a simple helper script to remind the user how to get an .ico
console.log('--- ICON CONVERSION UTILITY ---');
console.log('To fix the Windows icon properly, you need a real .ico file.');
console.log('1. Go to: https://cloudconvert.com/png-to-ico');
console.log('2. Upload: build/icon.png');
console.log('3. Download the result as: build/icon.ico');
console.log('4. Delete the "dist" folder.');
console.log('5. Close AJ-Minibot and run "npm run dist:win" again.');
console.log('-------------------------------');
