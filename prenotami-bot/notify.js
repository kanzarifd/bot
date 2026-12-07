
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "..", ".env")
});

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

async function sendNotification(message) {
    if (!token || !chatId) {
        throw new Error("Missing Telegram configuration in .env");
    }

    const response = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text: message
            })
        }
    );

    const result = await response.json();

    if (!result.ok) {
        throw new Error(result.description);
    }

    console.log("Notification sent successfully!");
}

async function main() {
    try {
        await sendNotification(
            "🔔 PRENOT@MI ASSISTANT\n\n" +
            "✅ Telegram notification system is ready.\n\n" +
            "🇮🇹 Embassy of Italy in Tunis\n" +
            "📋 Legalizzazioni di documenti\n\n" +
            "Appointment monitoring setup is in progress."
        );
    } catch (error) {
        console.error("Notification error:", error.message);
    }
}

main();
