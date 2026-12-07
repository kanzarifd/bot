
const path = require("path");
const { chromium } = require("playwright");

require("dotenv").config({
    path: path.resolve(__dirname, ".env")
});

const TIME_ZONE = "Europe/Rome";

const EDGE_PATH =
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

const PROFILE_PATH =
    path.resolve(__dirname, "edge-profile");

const BOOKING_URL =
    "https://prenotami.esteri.it/Services/Booking/2359";

const SOLD_OUT_MESSAGE =
    "Stante l'elevata richiesta i posti disponibili per il servizio scelto sono esauriti.";

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

const sentNotifications = new Set();

const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
});

function getParts(date) {
    return Object.fromEntries(
        formatter.formatToParts(date)
            .filter(p => p.type !== "literal")
            .map(p => [p.type, Number(p.value)])
    );
}

function getNextMidnight() {
    const p = getParts(new Date());

    const currentDate = Date.UTC(
        p.year, p.month - 1, p.day
    );

    const nextDay = new Date(currentDate + 86400000);

    const year = nextDay.getUTCFullYear();
    const month = nextDay.getUTCMonth() + 1;
    const day = nextDay.getUTCDate();

    let target = Date.UTC(year, month - 1, day);

    for (let i = 0; i < 3; i++) {
        const q = getParts(new Date(target));

        const representedAsUTC = Date.UTC(
            q.year, q.month - 1, q.day,
            q.hour, q.minute, q.second
        );

        target = Date.UTC(year, month - 1, day)
            - (representedAsUTC - target);
    }

    return target;
}

function getNextClosingTime() {
    const midnight = getNextMidnight();
    return midnight + 15 * 60 * 1000;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function notifyOnce(key, message) {
    if (sentNotifications.has(key)) return;

    sentNotifications.add(key);

    try {
        const response = await fetch(
            `https://api.telegram.org/bot${token}/sendMessage`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    chat_id: chatId,
                    text: message
                })
            }
        );

        const result = await response.json();

        if (!result.ok) {
            console.error("Telegram error:", result.description);
        } else {
            console.log("Telegram notification sent:", key);
        }
    } catch (error) {
        console.error("Telegram error:", error.message);
    }
}

async function inspectPage(page) {
    const url = page.url().toLowerCase();

    if (url.includes("validate.perfdrive.com")) {
        await notifyOnce(
            "security",
            "⚠️ PRENOT@MI SECURITY CHECK\n\nA security verification page appeared. Please handle it manually in Chrome. No automatic retries will be made."
        );
        return;
    }

    let pageText = "";

    try {
        pageText = await page.locator("body").innerText({
            timeout: 3000
        });
    } catch {
        return;
    }

    const text = pageText.replace(/\s+/g, " ").toLowerCase();

    if (
        text.includes("captcha") ||
        text.includes("hcaptcha") ||
        text.includes("temporarily restricted") ||
        text.includes("access temporarily restricted")
    ) {
        await notifyOnce(
            "captcha",
            "⚠️ PRENOT@MI VERIFICATION REQUIRED\n\nPlease complete the security verification manually. Automatic navigation is stopped."
        );
        return;
    }

    if (
        url.includes("iam.esteri.it") ||
        url.includes("/signin")
    ) {
        await notifyOnce(
            "login",
            "🔐 PRENOT@MI LOGIN REQUIRED\n\nPlease sign in manually in Chrome."
        );
        return;
    }

    if (url.includes("/services/booking/")) {
        await notifyOnce(
            "booking",
            "🔔 PRENOT@MI BOOKING PAGE OPENED\n\n🇮🇹 Embassy of Italy in Tunis\n📋 Legalizzazioni di documenti\n\nCheck the page and complete the booking manually. This does not confirm appointment availability."
        );

        if (text.includes(SOLD_OUT_MESSAGE.toLowerCase())) {
            await notifyOnce(
                "sold-out",
                "❌ NO APPOINTMENTS AVAILABLE\n\n" + SOLD_OUT_MESSAGE
            );
        }
    }
}

async function main() {
    if (!token || !chatId) {
        throw new Error("Telegram configuration missing in .env");
    }

    console.log("Starting Prenot@mi assistant...");
    console.log("Using normal Google Chrome - Profile 9");

const context = await chromium.launchPersistentContext(
    PROFILE_PATH,
    {
        headless: false,
        executablePath: EDGE_PATH,
        viewport: null,
        args: ["--start-maximized"]
    }
);

const page = context.pages()[0] || await context.newPage();

    console.log("Chrome ready. Waiting for midnight...");

    const openingTime = getNextMidnight();
    const closingTime = getNextClosingTime();

    console.log(
        "Opening:",
        new Date(openingTime).toLocaleString("en-GB", {
            timeZone: TIME_ZONE
        })
    );

    console.log(
        "Closing:",
        new Date(closingTime).toLocaleString("en-GB", {
            timeZone: TIME_ZONE
        })
    );

console.log("TEST MODE: Opening Prenot@mi immediately...");
    console.log("Midnight reached. Opening booking page once.");

    await notifyOnce(
        "opening",
        "⏰ PRENOT@MI: OPENING BOOKING PAGE\n\nThe scheduled time has arrived."
    );

    try {
        await page.goto(BOOKING_URL, {
            waitUntil: "domcontentloaded",
            timeout: 60000
        });
    } catch (error) {
        console.error("Navigation issue:", error.message);

        await notifyOnce(
            "navigation-error",
            "⚠️ PRENOT@MI NAVIGATION ISSUE\n\nPlease inspect Chrome manually. No automatic reload will be attempted."
        );
    }

    console.log("Monitoring the loaded page locally.");
    console.log("No automatic refresh or repeated navigation.");

    while (
        !page.isClosed() &&
        Date.now() < closingTime
    ) {
        await inspectPage(page);
        await sleep(1000);
    }

    console.log("00:15 reached. Closing project browser session.");

    await notifyOnce(
        "closing",
        "ℹ️ PRENOT@MI DAILY SESSION FINISHED\n\nThe monitoring session has ended at 00:15 Rome time."
    );

    await context.close();

    console.log("Project Chrome session closed.");
}

main().catch(error => {
    console.error("Assistant error:", error);
    process.exitCode = 1;
});
