@echo off
echo ========================================
echo Canvas Module Fix Script for Windows
echo ========================================
echo.

echo Step 1: Cleaning old canvas installation...
call npm uninstall canvas
echo.

echo Step 2: Clearing npm cache...
call npm cache clean --force
echo.

echo Step 3: Installing node-gyp globally...
call npm install -g node-gyp
echo.

echo Step 4: Installing canvas with build from source...
call npm install canvas@2.11.2 --build-from-source
echo.

echo Step 5: Testing canvas installation...
node -e "try { require('canvas'); console.log('✅ Canvas installed successfully!'); } catch(e) { console.log('❌ Canvas installation failed:', e.message); }"
echo.

echo ========================================
echo Fix attempt complete!
echo.
echo If this didn't work, try:
echo 1. Install Visual Studio Build Tools
echo 2. Run: npm install --global windows-build-tools
echo 3. Use Node.js version 18 or 16
echo ========================================
pause