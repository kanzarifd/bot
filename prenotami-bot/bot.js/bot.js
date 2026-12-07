
const path = require("path");
const { spawn } = require("child_process");

require("dotenv").config({
    path: path.resolve(__dirname, "..", "..", ".env")
});

// Telegram configuration
const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

if (!token || !chatId) {
    console.error("Missing Telegram configuration!");
    process.exit(1);
}

const api = `https://api.telegram.org/bot${token}`;

// Prenot@mi configuration
const bookingUrl =
    "https://prenotami.esteri.it/Services/Booking/2359";

// Google Chrome configuration
const chromePath =
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const chromeProfile =
    "C:\\Users\\fedy2\\prenotami-bot\\chrome-profile";

// Security settings
const RATE_LIMIT = 10;
const WINDOW_MS = 60 * 1000;
const OPEN_COOLDOWN = 60 * 1000;

let offset = 0;
let lastOpenAt = 0;
let opening = false;
let lastRateWarningAt = 0;
let recentCommands = [];

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

// Telegram notification
async function sendMessage(text) {
    const response = await fetch(`${api}/sendMessage`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            chat_id: chatId,
            text
        })
    });

    if (!response.ok) {
        throw new Error(`Telegram HTTP error: ${response.status}`);
    }

    const result = await response.json();

    if (!result.ok) {
        throw new Error(result.description);
    }
}

// Rate limiting
function checkRateLimit() {
    const now = Date.now();

    recentCommands = recentCommands.filter(
        time => now - time < WINDOW_MS
    );

    if (recentCommands.length >= RATE_LIMIT) {
        if (now - lastRateWarningAt >= WINDOW_MS) {
            lastRateWarningAt = now;

            sendMessage(
                "⚠️ Security Alert\n\n" +
                "Too many commands received.\n" +
                "Please wait before sending more commands."
            ).catch(error => {
                console.error("Alert error:", error.message);
            });
        }

        return false;
    }

    recentCommands.push(now);
    return true;
}

// Open Google Chrome
async function openChrome() {
    if (opening) {
        await sendMessage(
            "⏳ Chrome is currently opening. Please wait."
        );
        return;
    }

    const now = Date.now();

    if (now - lastOpenAt < OPEN_COOLDOWN) {
        const remaining = Math.ceil(
            (OPEN_COOLDOWN - (now - lastOpenAt)) / 1000
        );

        await sendMessage(
            `⏳ Please wait ${remaining} seconds before using /open again.`
        );
        return;
    }

    opening = true;

    const browser = spawn(chromePath, [
        `--user-data-dir=${chromeProfile}`,
        bookingUrl
    ], {
        detached: true,
        stdio: "ignore"
    });

    browser.once("error", async error => {
        opening = false;

        console.error("Chrome error:", error.message);

        try {
            await sendMessage(
                "❌ Could not launch Google Chrome.\n" +
                error.message
            );
        } catch (e) {
            console.error("Telegram error:", e.message);
        }
    });

    browser.once("spawn", async () => {
        opening = false;
        lastOpenAt = Date.now();

        console.log("Google Chrome launched successfully.");

        try {
            await sendMessage(
                "🌐 Google Chrome opened successfully!\n\n" +
                "🇮🇹 Prenot@mi booking page is ready.\n\n" +
                "Please check availability and complete security verification manually."
            );
        } catch (e) {
            console.error("Telegram error:", e.message);
        }

        browser.unref();
    });
}

// Handle Telegram messages
async function handleMessage(message) {
    if (
        !message.text ||
        String(message.chat.id) !== String(chatId)
    ) {
        return;
    }

    const command = message.text.trim().split(/\s+/)[0];

    if (!command.startsWith("/")) {
        return;
    }

    if (!checkRateLimit()) {
        return;
    }

    if (command === "/start") {
        await sendMessage(
            "🇮🇹 Prenot@mi Assistant\n\n" +
            "Your assistant is running safely.\n\n" +
            "/status - Check assistant status\n" +
            "/open - Open booking page\n" +
            "/help - Show commands"
        );
    }

    else if (command === "/status") {
        await sendMessage(
            "🖥 Prenot@mi Assistant\n\n" +
            "🟢 Telegram: Active\n" +
            "🛡 Rate limiting: Active\n" +
            "⏱ Open cooldown: 60 seconds\n" +
            "🌐 Browser: Google Chrome\n" +
            "📋 Service: Legalizzazioni di documenti\n" +
            "🔎 Availability monitoring: Not active"
        );
    }

    else if (command === "/open") {
        await openChrome();
    }

    else if (command === "/help") {
        await sendMessage(
            "Available commands:\n\n" +
            "/start - Start assistant\n" +
            "/status - Show status\n" +
            "/open - Open booking page\n" +
            "/help - Show commands"
        );
    }
}

// Main Telegram bot
async function runBot() {
    console.log("🛡 Secure Telegram assistant started.");
    console.log("Rate limit:", RATE_LIMIT, "commands/minute");
    console.log("Open cooldown:", OPEN_COOLDOWN / 1000, "seconds");
    console.log("Browser: Google Chrome");

    let retryDelay = 2000;

    while (true) {
        try {
            const response = await fetch(
                `${api}/getUpdates?timeout=25&offset=${offset}`
            );

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();

            if (!data.ok) {
                throw new Error(data.description);
            }

            retryDelay = 2000;

            for (const update of data.result) {
                offset = update.update_id + 1;

                if (update.message) {
                    try {
                        await handleMessage(update.message);
                    } catch (error) {
                        console.error(
                            "Message handling error:",
                            error.message
                        );
                    }
                }
            }

        } catch (error) {
            console.error("Connection error:", error.message);

            await sleep(retryDelay);

            retryDelay = Math.min(retryDelay * 2, 60000);
        }
    }
}

runBot();
