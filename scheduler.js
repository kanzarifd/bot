
const { spawn } = require("child_process");
const path = require("path");

const TIME_ZONE = "Europe/Rome";
const node = process.execPath;
const bookingScript = path.join(__dirname, "open-booking.js");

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
            .filter(part => part.type !== "literal")
            .map(part => [part.type, Number(part.value)])
    );
}

function getNextMidnight() {
    const p = getParts(new Date());

    const currentDate = Date.UTC(
        p.year,
        p.month - 1,
        p.day
    );

    const nextDay = new Date(currentDate + 86400000);

    const year = nextDay.getUTCFullYear();
    const month = nextDay.getUTCMonth() + 1;
    const day = nextDay.getUTCDate();

    let target = Date.UTC(year, month - 1, day);

    for (let i = 0; i < 3; i++) {
        const q = getParts(new Date(target));

        const representedAsUTC = Date.UTC(
            q.year,
            q.month - 1,
            q.day,
            q.hour,
            q.minute,
            q.second
        );

        target = Date.UTC(year, month - 1, day)
            - (representedAsUTC - target);
    }

    return target;
}

function scheduleNext() {
    const midnight = getNextMidnight();
    const target = midnight - 10 * 1000;
    const delay = Math.max(0, target - Date.now());

    console.log(
        "Next session:",
        new Date(target).toLocaleString("en-GB", {
            timeZone: TIME_ZONE,
            timeZoneName: "short"
        })
    );

    setTimeout(() => {
        console.log("Starting Prenot@mi session...");

        const child = spawn(node, [bookingScript], {
            cwd: __dirname,
            stdio: "inherit"
        });

        child.on("error", error => {
            console.error("Could not start monitor:", error.message);
        });

        child.once("close", (code) => {
            console.log("Session ended. Exit code:", code);
            console.log("Scheduling the next daily session...");
            scheduleNext();
        });

    }, delay);
}

console.log("Prenot@mi daily scheduler started.");
console.log("Timezone:", TIME_ZONE);
console.log("Browser preparation: 23:59:50");
console.log("Booking page opening: 00:00:00");
console.log("Session closing: 00:15:00");

scheduleNext();
