# Discord Card Minting System - Environment Setup

## Required Environment Variables

Add these to your `.env` file in the root of your project:

```
# Imgur API Configuration
IMGUR_CLIENT_ID=your_imgur_client_id_here

# Optional: If you want to use a different upload service
UPLOAD_SERVICE=imgur  # Can be 'imgur' or 'local'
LOCAL_UPLOAD_PATH=/path/to/card/images  # If using local storage
```

## Getting Imgur Client ID

1. Visit https://api.imgur.com/oauth2/addclient
2. Fill in the form:
   - Application name: Your Bot Name Card System
   - Authorization type: OAuth 2 authorization without a callback URL
   - Email: Your email
   - Description: Discord bot card minting system
3. Submit and copy your Client ID
4. Add it to your .env file

## Loading Environment Variables

Make sure your main bot file loads the environment variables:

```javascript
require('dotenv').config();
```

## Testing the Setup

Create a test file `testCardSystem.js`:

```javascript
require('dotenv').config();
const { mintCard } = require('./cardSystem/cardMinter');

// Test if environment is set up correctly
console.log('Imgur Client ID set:', !!process.env.IMGUR_CLIENT_ID);

// You can add more tests here
```

Run: `node testCardSystem.js`
