const FormData = require('form-data');
const fetch = require('node-fetch');

// You'll need to get a Client ID from https://api.imgur.com/oauth2/addclient
// Store it in your environment variables
const IMGUR_CLIENT_ID = process.env.IMGUR_CLIENT_ID || 'YOUR_IMGUR_CLIENT_ID';

/**
 * Upload an image buffer to Imgur
 * @param {Buffer} imageBuffer - The image buffer to upload
 * @param {string} title - Optional title for the image
 * @param {string} description - Optional description
 * @returns {Promise<string|null>} - The Imgur URL or null if failed
 */
async function uploadImage(imageBuffer, title = 'Discord Card', description = 'Minted from the void') {
    try {
        // Convert buffer to base64
        const base64Image = imageBuffer.toString('base64');
        
        // Create form data
        const formData = new FormData();
        formData.append('image', base64Image);
        formData.append('type', 'base64');
        formData.append('title', title);
        formData.append('description', description);
        
        // Upload to Imgur
        const response = await fetch('https://api.imgur.com/3/image', {
            method: 'POST',
            headers: {
                'Authorization': `Client-ID ${IMGUR_CLIENT_ID}`,
                ...formData.getHeaders()
            },
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            console.log(`✅ Image uploaded to Imgur: ${data.data.link}`);
            return data.data.link;
        } else {
            console.error('❌ Imgur upload failed:', data);
            
            // Fallback: Try alternative upload method
            return await uploadImageAlternative(imageBuffer);
        }
        
    } catch (error) {
        console.error('❌ Error uploading to Imgur:', error);
        
        // Try alternative method
        return await uploadImageAlternative(imageBuffer);
    }
}

/**
 * Alternative upload method using different approach
 */
async function uploadImageAlternative(imageBuffer) {
    try {
        const base64Image = imageBuffer.toString('base64');
        
        const response = await fetch('https://api.imgur.com/3/image', {
            method: 'POST',
            headers: {
                'Authorization': `Client-ID ${IMGUR_CLIENT_ID}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                image: base64Image,
                type: 'base64'
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            console.log(`✅ Image uploaded via alternative method: ${data.data.link}`);
            return data.data.link;
        }
        
        console.error('❌ Alternative upload also failed:', data);
        return null;
        
    } catch (error) {
        console.error('❌ Alternative upload error:', error);
        return null;
    }
}

/**
 * Upload multiple images in batch
 */
async function uploadBatch(imageBuffers) {
    const uploadPromises = imageBuffers.map((buffer, index) => 
        uploadImage(buffer, `Card ${index + 1}`)
    );
    
    try {
        const results = await Promise.allSettled(uploadPromises);
        return results.map(result => 
            result.status === 'fulfilled' ? result.value : null
        );
    } catch (error) {
        console.error('Batch upload error:', error);
        return [];
    }
}

/**
 * Delete an image from Imgur (requires delete hash)
 */
async function deleteImage(deleteHash) {
    try {
        const response = await fetch(`https://api.imgur.com/3/image/${deleteHash}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Client-ID ${IMGUR_CLIENT_ID}`
            }
        });
        
        const data = await response.json();
        return data.success;
        
    } catch (error) {
        console.error('Error deleting from Imgur:', error);
        return false;
    }
}

module.exports = {
    uploadImage,
    uploadBatch,
    deleteImage,
    IMGUR_CLIENT_ID
};