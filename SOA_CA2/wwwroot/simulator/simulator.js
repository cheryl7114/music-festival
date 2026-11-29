const scenario = document.querySelector("#scenario");
const login = document.querySelector("#login");
const account = document.querySelector("#account");
const logout = document.querySelector("#logout");
const status = document.querySelector("#status");
const festival = scenario.elements.festival;
const money = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const ticketCount = new Intl.NumberFormat("en-IE");
let token;

const startScreen = document.querySelector("#start-screen");
const simulationScreen = document.querySelector("#simulation-screen");
const startButton = document.querySelector("#start-simulation");
const closeButton = document.querySelector("#close-simulation");
const fullscreenButton = document.querySelector("#fullscreen-simulation");

if (document.fullscreenEnabled && simulationScreen.requestFullscreen) {
    fullscreenButton.hidden = false;
    fullscreenButton.addEventListener("click", async () => {
        try {
            if (document.fullscreenElement === simulationScreen) {
                await document.exitFullscreen();
            } else {
                await simulationScreen.requestFullscreen();
            }
        } catch {
            status.textContent = "Could not switch full-screen mode.";
        }
    });

    document.addEventListener("fullscreenchange", () => {
        fullscreenButton.textContent = document.fullscreenElement === simulationScreen
            ? "Exit full screen" : "Full screen";
    });
}

startButton.addEventListener("click", () => {
    startScreen.hidden = true;
    simulationScreen.hidden = false;
    document.querySelector("#planning").focus();
});

closeButton.addEventListener("click", async () => {
    if (document.fullscreenElement === simulationScreen) {
        try {
            await document.exitFullscreen();
        } catch {
            status.textContent = "Could not exit full screen. Try pressing Escape.";
            return;
        }
    }

    simulationScreen.hidden = true;
    startScreen.hidden = false;
    startButton.focus();
});

async function api(path, options = {}, accessToken = token) {
    const headers = new Headers(options.headers);
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    if (options.body) headers.set("Content-Type", "application/json");
    const response = await fetch(path, { ...options, headers });
    if (response.status === 401) throw new Error("Sign-in failed or expired. Sign in again to use your festivals.");
    if (!response.ok) throw new Error("The request could not be completed. Check your details and try again.");
    return response.json();
}

function showResult(name, result) {
    document.querySelector("#result-scenario").textContent = name;
    const profit = document.querySelector("#profit");
    const isLoss = result.projectedProfitOrLoss < 0;
    const amount = money.format(result.projectedProfitOrLoss);
    const outcome = isLoss
        ? "Projected loss" : result.projectedProfitOrLoss === 0 ? "Break-even" : "Projected profit";
    profit.textContent = amount;
    profit.classList.toggle("loss", isLoss);
    document.querySelector("#profit-label").textContent = outcome;

    document.querySelector("#revenue").textContent = money.format(result.projectedRevenue);
    document.querySelector("#fees").textContent = money.format(result.totalBookingFees);
    document.querySelector("#expenses").textContent = money.format(result.totalExpenses);
    document.querySelector("#costs").textContent = money.format(result.totalCosts);
    document.querySelector("#break-even").textContent = breakEvenTarget(result.totalCosts, result.ticketPrice);
    showCostCoverage(result.projectedRevenue, result.totalCosts);
}

function showCostCoverage(revenue, costs) {
    const coverage = document.querySelector("#cost-coverage");
    coverage.hidden = costs === 0;
    if (coverage.hidden) return;

    const percent = Math.min(100, Math.floor(revenue / costs * 100));
    document.querySelector("#cost-progress").value = percent;
    document.querySelector("#cost-coverage-text").textContent = `${percent}% covered`;
}

function breakEvenTarget(totalCosts, ticketPrice) {
    if (totalCosts === 0) return "0";
    if (ticketPrice === 0) return "Unavailable with free tickets";

    const costInCents = BigInt(Math.round(totalCosts * 100));
    const priceInCents = BigInt(Math.round(ticketPrice * 100));
    return ticketCount.format((costInCents + priceInCents - 1n) / priceInCents);
}

function showSample(price, tickets) {
    const revenueInCents = Math.round(price * 100) * tickets;
    showResult("Sample festival · example costs", {
        ticketPrice: price,
        projectedRevenue: revenueInCents / 100,
        totalBookingFees: 6000,
        totalExpenses: 3000,
        totalCosts: 9000,
        projectedProfitOrLoss: (revenueInCents - 900000) / 100
    });
}

login.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    status.textContent = "Signing in…";
    try {
        const credentials = Object.fromEntries(new FormData(login));
        const session = await api("/api/Organiser/login", { method: "POST", body: JSON.stringify(credentials) });
        const festivals = await api("/api/Festival", {}, session.accessToken);
        token = session.accessToken;
        for (const item of festivals) festival.add(new Option(item.name, item.id));
        if (festivals.length) festival.selectedIndex = 1;
        login.reset();
        account.hidden = true;
        logout.hidden = false;
        status.textContent = festivals.length ? "Choose a festival and run a simulation." : "You have no saved festivals yet.";
        if (!simulationScreen.hidden) logout.focus();
    } catch (error) {
        status.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

logout.addEventListener("click", () => {
    token = undefined;
    festival.length = 1;
    festival.selectedIndex = 0;
    account.hidden = false;
    logout.hidden = true;
    status.textContent = "";
    showSample(scenario.elements.price.valueAsNumber || 0, scenario.elements.tickets.valueAsNumber || 0);
    account.querySelector("summary").focus();
});

scenario.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    const id = festival.value;
    const selectedName = festival.selectedOptions[0].text;
    const accessToken = token;
    const ticketPrice = scenario.elements.price.valueAsNumber;
    const expectedTicketsSold = scenario.elements.tickets.valueAsNumber;
    status.textContent = "";
    if (!id) {
        showSample(ticketPrice, expectedTicketsSold);
        return;
    }

    button.disabled = true;
    status.textContent = "Running simulation…";
    try {
        const result = await api(`/api/Festival/${id}/simulate`, {
            method: "POST",
            body: JSON.stringify({ ticketPrice, expectedTicketsSold })
        }, accessToken);
        if (token !== accessToken) return;
        showResult(selectedName, result);
        status.textContent = "";
    } catch (error) {
        if (token === accessToken) status.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

showSample(30, 500);
