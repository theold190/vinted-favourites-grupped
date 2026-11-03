const statusElement = document.querySelector("#status");
const loginsElement = document.querySelector("#logins");
const footerElement = document.querySelector("#footer");
const tooltipElement = document.querySelector("#item-tooltip");
const refreshButton = document.querySelector("#refresh");
const sortSelect = document.querySelector("#sort-by");
let sellerData = [];

refreshButton.addEventListener("click", loadFavourites);
sortSelect.addEventListener("change", () => {
  loginsElement.replaceChildren();
  renderLogins(sortSellers(sellerData, sortSelect.value));
  updateSortNote();
});
loadFavourites();

async function loadFavourites() {
  loginsElement.replaceChildren();
  footerElement.hidden = true;
  statusElement.classList.remove("error");
  statusElement.textContent = "Loading favourites…";
  refreshButton.disabled = true;
  sortSelect.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || new URL(tab.url).origin !== "https://www.vinted.es") {
      throw new Error("Open a page on www.vinted.es to view your favourites.");
    }

    const response = await chrome.tabs.sendMessage(tab.id, { type: "GET_FAVOURITES" });
    if (!response?.ok) throw new Error(response?.error || "Could not read favourites.");

    sellerData = response.logins;
    sortSelect.disabled = false;
    renderLogins(sortSellers(sellerData, sortSelect.value));
    statusElement.textContent = `${response.total} favourite${response.total === 1 ? "" : "s"} · ${response.logins.length} seller${response.logins.length === 1 ? "" : "s"}`;
    updateSortNote();
    footerElement.hidden = false;
  } catch (error) {
    sellerData = [];
    sortSelect.disabled = true;
    statusElement.textContent = error.message?.includes("Receiving end does not exist")
      ? "Reload this Vinted tab, then open the extension again."
      : error.message || "Could not load favourites.";
    statusElement.classList.add("error");
  } finally {
    refreshButton.disabled = false;
  }
}

function sortSellers(sellers, sortBy) {
  const sorted = [...sellers];
  const tieByLogin = (left, right) => left.login.localeCompare(right.login);

  if (sortBy === "total") {
    sorted.sort((left, right) => right.totalPriceCents - left.totalPriceCents || tieByLogin(left, right));
  } else if (sortBy === "average") {
    sorted.sort((left, right) => right.averagePriceCents - left.averagePriceCents || tieByLogin(left, right));
  } else if (sortBy === "login") {
    sorted.sort(tieByLogin);
  } else {
    sorted.sort((left, right) => right.count - left.count || tieByLogin(left, right));
  }

  return sorted;
}

function updateSortNote() {
  const selectedOption = sortSelect.selectedOptions[0];
  footerElement.textContent = `Sorted by ${selectedOption.textContent.toLowerCase()}`;
}

function renderLogins(logins) {
  const fragment = document.createDocumentFragment();
  for (const entry of logins) {
    const row = document.createElement("div");
    row.className = "login-row";
    row.tabIndex = 0;
    row.setAttribute("role", "group");
    row.setAttribute("aria-describedby", "item-tooltip");
    const login = document.createElement("a");
    login.className = "login-name";
    login.textContent = entry.login;
    if (/^\d+$/.test(String(entry.userId))) {
      login.href = `https://www.vinted.es/member/${entry.userId}`;
      login.target = "_blank";
      login.rel = "noreferrer";
    } else {
      login.removeAttribute("href");
    }
    const totals = document.createElement("span");
    totals.className = "seller-totals";
    const count = document.createElement("span");
    count.className = "login-count";
    count.textContent = entry.count;
    count.setAttribute("aria-label", `${entry.count} favourite${entry.count === 1 ? "" : "s"}`);
    const price = document.createElement("span");
    price.className = "login-price";
    price.textContent = formatPrice(entry.totalPriceCents, entry.currencyCode);
    price.title = "Total price of favourited items";
    const average = document.createElement("span");
    average.className = "login-average";
    average.textContent = formatPrice(entry.averagePriceCents, entry.currencyCode);
    average.title = "Average price per favourited item";
    average.setAttribute("aria-label", `Average ${average.textContent} per item`);
    totals.append(count, price, average);
    row.append(login, totals);
    row.addEventListener("mouseenter", () => showTitles(row, entry));
    row.addEventListener("mouseleave", hideTitles);
    row.addEventListener("focusin", () => showTitles(row, entry));
    row.addEventListener("focusout", (event) => {
      if (!row.contains(event.relatedTarget)) hideTitles();
    });
    fragment.append(row);
  }
  loginsElement.append(fragment);
}

function formatPrice(amountCents, currencyCode) {
  try {
    return new Intl.NumberFormat("es-ES", {
      style: "currency",
      currency: currencyCode || "EUR"
    }).format((amountCents || 0) / 100);
  } catch {
    return `${((amountCents || 0) / 100).toFixed(2)} ${currencyCode || "EUR"}`;
  }
}

function showTitles(row, entry) {
  tooltipElement.replaceChildren();
  const heading = document.createElement("strong");
  heading.className = "tooltip-heading";
  heading.textContent = `${entry.login} · ${entry.count} item${entry.count === 1 ? "" : "s"}`;
  const list = document.createElement("ul");
  const titles = entry.titles.length ? entry.titles : ["No item titles available"];
  for (const titleText of titles) {
    const item = document.createElement("li");
    item.textContent = titleText;
    list.append(item);
  }
  tooltipElement.append(heading, list);
  tooltipElement.hidden = false;
  tooltipElement.setAttribute("aria-label", `Items favourited from ${entry.login}`);

  const rowBounds = row.getBoundingClientRect();
  const tooltipBounds = tooltipElement.getBoundingClientRect();
  const left = Math.max(12, Math.min(rowBounds.left, window.innerWidth - tooltipBounds.width - 12));
  const top = rowBounds.bottom + tooltipBounds.height + 12 <= window.innerHeight
    ? rowBounds.bottom + 8
    : Math.max(12, rowBounds.top - tooltipBounds.height - 8);
  tooltipElement.style.left = `${left}px`;
  tooltipElement.style.top = `${top}px`;
}

function hideTitles() {
  tooltipElement.hidden = true;
}