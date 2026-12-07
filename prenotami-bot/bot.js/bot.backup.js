
const path = require("path");
const { exec } = require("child_process");

require("dotenv").config({
    path: path.resolve(__dirname, "..", "..", ".env")
});

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = String(process.env.TELEGRAM_CHAT_ID);

const api = `https://api.telegram.org/bot${token}`;
const bookingUrl =
    "https://prenotami.esteri.it/Services/Booking/2359";

let offset = 0;

async function sendMessage(text) {
    await fetch(`${api}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            chat_id: chatId,
            text
        })
    });
}

async function handleMessage(message) {
    if (!message.text || String(message.chat.id) !== chatId) {
        return;
    }

    const command = message.text.trim().split(" ")[0];

    if (command === "/start") {
        await sendMessage(
            "🇮🇹 Prenot@mi Assistant\n\n" +
            "Welcome! Your assistant is running.\n\n" +
            "Commands:\n" +
            "/status - Check assistant status\n" +
            "/open - Open legalisation booking page\n" +
            "/help - Show commands"
        );
    }

    else if (command === "/status") {
        await sendMessage(
            "🖥 Prenot@mi Assistant\n\n" +
            "🟢 Telegram connection: Active\n" +
            "📋 Service: Legalizzazioni di documenti\n" +
            "📍 Embassy: Tunis\n" +
            "🔎 Appointment monitoring: Not active yet\n\n" +
            "No appointment availability is currently being checked."
        );
    }

    else if (command === "/open") {
        exec(`start "" "${bookingUrl}"`, async (error) => {
            if (error) {
                await sendMessage("Could not open the booking page.");
                return;
            }

            await sendMessage(
                "🌐 Booking page opened on your computer.\n\n" +
                "Please check availability manually and complete any security verification yourself."
            );
        });
    }

    else if (command === "/help") {
        await sendMessage(
            "Available commands:\n\n" +
            "/start - Start assistant\n" +
            "/status - Show status\n" +
            "/open - Open booking page\n" +
            "/help - Show this help"
        );
    }
}

async function runBot() {
    console.log("Telegram assistant is running...");

    while (true) {
        try {
            const response = await fetch(
                `${api}/getUpdates?timeout=25&offset=${offset}`
            );

            const data = await response.json();

            if (!data.ok) {
                console.log("Telegram error:", data.description);
                await new Promise(resolve => setTimeout(resolve, 5000));
                continue;
            }

            for (const update of data.result) {
                offset = update.update_id + 1;

                if (update.message) {
                    await handleMessage(update.message);
                }
            }
        } catch (error) {
            console.log("Connection error:", error.message);
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
}

if (!token || !process.env.TELEGRAM_CHAT_ID) {
    console.error("Missing Telegram configuration in .env");
    process.exit(1);
}

runBot();
