const scenario = document.querySelector("#scenario");
const login = document.querySelector("#login");
const account = document.querySelector("#account");
const openLogin = document.querySelector("#open-login");
const closeLogin = document.querySelector("#close-login");
const loginStatus = document.querySelector("#login-status");
const logout = document.querySelector("#logout");
const status = document.querySelector("#status");
const festival = scenario.elements.festival;
const plannedExpenseForm = document.querySelector("#planned-expense");
const plannedExpenseList = document.querySelector("#planned-expense-list");
const plannedExpenses = [];
const simulationResults = document.querySelector("#simulation-results");
const simulationPrompt = document.querySelector("#simulation-prompt");
const money = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const ticketCount = new Intl.NumberFormat("en-IE");
let token;
let loginAttempt;

openLogin.addEventListener("click", () => {
    loginStatus.textContent = "";
    account.showModal();
});

closeLogin.addEventListener("click", () => account.close());

account.addEventListener("close", () => {
    loginAttempt?.abort();
    login.reset();
});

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

plannedExpenseForm.addEventListener("submit", event => {
    event.preventDefault();
    const description = plannedExpenseForm.elements.description;
    const name = description.value.trim();
    if (!name) {
        status.textContent = "Enter a description for the planned expense.";
        description.focus();
        return;
    }

    const cents = Math.round(plannedExpenseForm.elements.amount.valueAsNumber * 100);
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = `${name} · ${money.format(cents / 100)}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${name}`);

    // Keep one entry per item, even when two expenses have the same amount.
    const entry = { name, cents };
    plannedExpenses.push(entry);
    remove.addEventListener("click", () => {
        plannedExpenses.splice(plannedExpenses.indexOf(entry), 1);
        item.remove();
        status.textContent = "Planned expense removed. Run the simulation to update the result.";
        description.focus();
    });
    item.append(label, remove);
    plannedExpenseList.append(item);
    plannedExpenseForm.reset();
    status.textContent = "Planned expense added. Run the simulation to update the result.";
    description.focus();
});

function showResult(result, expenses) {
    const expenseCents = expenses.reduce((sum, expense) => sum + expense.cents, 0);
    const bookingCents = Math.round(result.totalBookingFees * 100);
    const totalCosts = (bookingCents + expenseCents) / 100;
    const profitOrLoss = (Math.round(result.projectedRevenue * 100) - bookingCents - expenseCents) / 100;
    const profit = document.querySelector("#profit");
    const isLoss = profitOrLoss < 0;
    const amount = money.format(profitOrLoss);
    const outcome = isLoss
        ? "Projected loss" : profitOrLoss === 0 ? "Break-even" : "Projected profit";
    profit.textContent = amount;
    profit.classList.toggle("loss", isLoss);
    document.querySelector("#profit-label").textContent = outcome;

    document.querySelector("#revenue").textContent = money.format(result.projectedRevenue);
    document.querySelector("#saved-cost-row").hidden = bookingCents === 0;
    document.querySelector("#saved-costs").textContent = money.format(result.totalBookingFees);
    const totalCostRow = document.querySelector("#total-cost-row");
    const breakdown = totalCostRow.parentElement;
    breakdown.querySelectorAll(".planned-expense-result").forEach(row => row.remove());
    for (const expense of expenses) {
        const row = document.createElement("div");
        row.className = "planned-expense-result";
        const description = document.createElement("dt");
        description.textContent = expense.name;
        const value = document.createElement("dd");
        value.textContent = money.format(expense.cents / 100);
        row.append(description, value);
        breakdown.insertBefore(row, totalCostRow);
    }
    document.querySelector("#costs").textContent = money.format(totalCosts);
    document.querySelector("#break-even").textContent = breakEvenTarget(totalCosts, result.ticketPrice);
    showCostCoverage(result.projectedRevenue, totalCosts);
    simulationPrompt.hidden = true;
    simulationResults.hidden = false;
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

function showSample(price, tickets, expenses) {
    const revenueInCents = Math.round(price * 100) * tickets;
    showResult({
        ticketPrice: price,
        projectedRevenue: revenueInCents / 100,
        totalBookingFees: 0
    }, expenses);
}

login.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    loginStatus.textContent = "Signing in…";
    const attempt = new AbortController();
    loginAttempt = attempt;
    try {
        const credentials = Object.fromEntries(new FormData(login));
        const session = await api("/api/Organiser/login", {
            method: "POST",
            body: JSON.stringify(credentials),
            signal: attempt.signal
        });
        const festivals = await api("/api/Festival", { signal: attempt.signal }, session.accessToken);
        if (attempt.signal.aborted || !account.open) return;
        token = session.accessToken;
        for (const item of festivals) festival.add(new Option(item.name, item.id));
        if (festivals.length) festival.selectedIndex = 1;
        account.close();
        openLogin.hidden = true;
        logout.hidden = false;
        status.textContent = festivals.length ? "Choose a festival and run a simulation." : "You have no saved festivals yet.";
        if (!simulationScreen.hidden) logout.focus();
    } catch (error) {
        if (!attempt.signal.aborted && account.open) loginStatus.textContent = error.message;
    } finally {
        loginAttempt = undefined;
        button.disabled = false;
    }
});

logout.addEventListener("click", () => {
    token = undefined;
    festival.length = 1;
    festival.selectedIndex = 0;
    openLogin.hidden = false;
    logout.hidden = true;
    status.textContent = "";
    simulationResults.hidden = true;
    simulationPrompt.hidden = false;
    openLogin.focus();
});

scenario.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    const id = festival.value;
    const accessToken = token;
    const ticketPrice = scenario.elements.price.valueAsNumber;
    const expectedTicketsSold = scenario.elements.tickets.valueAsNumber;
    const expenses = [...plannedExpenses];
    status.textContent = "";
    if (!id) {
        showSample(ticketPrice, expectedTicketsSold, expenses);
        return;
    }

    button.disabled = true;
    status.textContent = "Running simulation…";
    try {
        const [result, savedExpenses] = await Promise.all([
            api(`/api/Festival/${id}/simulate`, {
                method: "POST",
                body: JSON.stringify({ ticketPrice, expectedTicketsSold })
            }, accessToken),
            api("/api/Expense", {}, accessToken)
        ]);
        if (token !== accessToken) return;
        const festivalExpenses = savedExpenses
            .filter(expense => expense.festivalId === result.festivalId)
            .map(expense => ({ name: expense.description, cents: Math.round(expense.amount * 100) }));
        showResult(result, [...festivalExpenses, ...expenses]);
        status.textContent = "";
    } catch (error) {
        if (token === accessToken) status.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});
