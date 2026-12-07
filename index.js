
const { chromium } = require('playwright');

async function main() {
    console.log('================================');
    console.log('   PRENOTAMI SMART ASSISTANT');
    console.log('================================');

    const context = await chromium.launchPersistentContext(
        './browser-profile',
        {
            headless: false
        }
    );

    const page = context.pages()[0] || await context.newPage();

    await page.goto('https://prenotami.esteri.it/');

    console.log('Browser started successfully!');
    console.log('Please log in manually if requested.');
    console.log('The browser will remain open.');

    await new Promise(() => {});
}

main().catch(error => {
    console.error('Application error:', error);
    process.exit(1);
});
