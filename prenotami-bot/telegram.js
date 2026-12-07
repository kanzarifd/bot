
require("dotenv").config();

const token = process.env.TELEGRAM_BOT_TOKEN;
const api = `https://api.telegram.org/bot${token}`;

async function main() {
    try {
        // Find the latest message sent to the bot
        const updatesResponse = await fetch(`${api}/getUpdates`);
        const updates = await updatesResponse.json();

        if (!updates.ok) {
            throw new Error(updates.description);
        }

        const messages = updates.result.filter(
            update => update.message?.chat?.type === "private"
        );

        if (messages.length === 0) {
            console.log("No private message found. Send Hello to your bot first.");
            return;
        }

        const chatId = messages[messages.length - 1].message.chat.id;

        // Send a test notification
        const sendResponse = await fetch(`${api}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text:
                    "🔔 Prenot@mi Assistant\n\n" +
                    "✅ Telegram notifications are working!\n\n" +
                    "🇮🇹 Service: Legalizzazioni di documenti\n" +
                    "📍 Embassy of Italy in Tunis\n\n" +
                    "Your appointment assistant is being prepared."
            })
        });

        const result = await sendResponse.json();

        if (!result.ok) {
            throw new Error(result.description);
        }

        console.log("SUCCESS! Test notification sent.");
        console.log("Chat ID:", chatId);

    } catch (error) {
        console.error("Error:", error.message);
    }
}

if (!token) {
    console.error("Missing Telegram token in .env");
    process.exit(1);
}

main();
