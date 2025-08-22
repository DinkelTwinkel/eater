// Add these dependencies to your package.json file
// Run: npm install canvas uuid form-data node-fetch@2

{
  "dependencies": {
    // ... your existing dependencies ...
    
    // Required for card minting system:
    "canvas": "^2.11.2",      // For rendering card images
    "uuid": "^9.0.1",          // For generating unique card IDs
    "form-data": "^4.0.0",     // For Imgur uploads
    "node-fetch": "^2.7.0",    // For API requests (use v2 for CommonJS)
    "sharp": "^0.33.0"         // Already in your project for image processing
  }
}

// Installation command:
// npm install canvas uuid form-data node-fetch@2

// Note: Canvas requires additional system dependencies on some platforms
// On Ubuntu/Debian: sudo apt-get install build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
// On macOS: brew install pkg-config cairo pango libpng jpeg giflib librsvg
// On Windows: Should work out of the box with npm

// To use Imgur API:
// 1. Go to https://api.imgur.com/oauth2/addclient
// 2. Register your application (choose "Anonymous usage without user authorization")
// 3. Get your Client ID
// 4. Set environment variable: IMGUR_CLIENT_ID=your_client_id_here
// 5. Or update cardSystem/config.js with your client ID
