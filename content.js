chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "GET_FAVOURITES") return;

  readSellerCounts()
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});

async function readSellerCounts() {
  const payloads = readEmbeddedPayloads();
  const firstPageUrls = [...new Set(performance
    .getEntriesByType("resource")
    .map((entry) => getFirstPageUrl(entry.name))
    .filter(Boolean))];

  let paginatedPayloads;
  if (firstPageUrls.length === 0) {
    const userId = findCurrentUserId(payloads);
    if (userId) {
      paginatedPayloads = await fetchFavouriteEndpointCandidates(userId);
    }
  }

  if (!paginatedPayloads) {
    paginatedPayloads = await Promise.all(firstPageUrls.map(fetchAllFavouritePages));
  }
  payloads.push(...paginatedPayloads.flat());

  const items = payloads.flatMap(findFavouriteItems);
  const uniqueItems = [...new Map(items.map((item, index) => [item.id ?? item.url ?? `item-${index}`, item])).values()]
    .filter((item) => item.is_closed !== true);
  const counts = new Map();

  for (const item of uniqueItems) {
    const login = item.user?.login?.trim();
    if (!login) continue;
    const seller = counts.get(login) || {
      count: 0,
      userId: item.user.id,
      titles: [],
      totalPriceCents: 0,
      currencyCode: item.price?.currency_code || "EUR"
    };
    seller.count += 1;
    const amount = Number.parseFloat(item.price?.amount);
    if (Number.isFinite(amount)) seller.totalPriceCents += Math.round(amount * 100);
    const title = item.title?.trim();
    if (title) seller.titles.push(title);
    counts.set(login, seller);
  }

  if (counts.size === 0) {
    throw new Error("No favourite seller data found. Open your Vinted favourites page and try again.");
  }

  const logins = [...counts.entries()]
    .map(([login, seller]) => ({
      login,
      ...seller,
      averagePriceCents: seller.count ? seller.totalPriceCents / seller.count : 0,
      titles: [...new Set(seller.titles)].sort((left, right) => left.localeCompare(right))
    }))
    .sort((left, right) => right.count - left.count || left.login.localeCompare(right.login));

  return { logins, total: uniqueItems.length };
}

function getFirstPageUrl(url) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.origin !== location.origin || !/^\/api\/v2\/users\/\d+\/items\/favourites\/?$/i.test(parsedUrl.pathname)) {
      return null;
    }
    parsedUrl.searchParams.delete("next_page_token");
    return parsedUrl.href;
  } catch {
    return null;
  }
}

function findCurrentUserId(payloads) {
  const initialUserMatch = document.documentElement.innerHTML.match(
    /initialUserState.{0,300}?(?:\\?"?)user(?:\\?"?)\s*:.{0,300}?(?:\\?"?)id(?:\\?"?)\s*:\s*(\d+)/i
  ) || document.documentElement.innerHTML.match(
    /["\\]?initialUserState["\\]?\s*:\s*\{.{0,300}?["\\]?id["\\]?\s*:\s*(\d+)/i
  );
  if (initialUserMatch) return Number(initialUserMatch[1]);

  for (const payload of payloads) {
    const initialUser = findObjectValue(payload, (value) =>
      typeof value?.initialUserState?.user?.id === "number"
    );
    if (initialUser) return initialUser.initialUserState.user.id;
  }
  return null;
}

function findObjectValue(value, predicate, visited = new Set()) {
  if (!value || typeof value !== "object" || visited.has(value)) return null;
  visited.add(value);
  if (predicate(value)) return value;
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findObjectValue(child, predicate, visited);
    if (found) return found;
  }
  return null;
}

async function fetchFavouriteEndpointCandidates(userId) {
  return fetchAllFavouritePages(
    `${location.origin}/api/v2/users/${userId}/items/favourites`
  );
}

async function fetchAllFavouritePages(firstPageUrl) {
  const payloads = [];
  const seenTokens = new Set();
  let nextPageToken = null;

  for (let pageNumber = 0; pageNumber < 1000; pageNumber += 1) {
    const pageUrl = new URL(firstPageUrl);
    if (nextPageToken) pageUrl.searchParams.set("next_page_token", nextPageToken);

    try {
      const response = await fetch(pageUrl.href, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });
      if (!response.ok) {
        throw new Error(`Vinted favourites request failed (${response.status}) while loading pages.`);
      }

      const payload = await response.json();
      if (!Array.isArray(payload.items)) {
        throw new Error("Vinted returned an unexpected favourites page format.");
      }
      payloads.push(payload);
      const token = payload.pagination?.next_page_token
        ?? payload.pagination?.next_page_cursor
        ?? payload.next_page_token
        ?? payload.next_page_cursor;
      if (token === null || token === undefined || token === "") {
        nextPageToken = null;
        break;
      }

      nextPageToken = String(token);
      if (seenTokens.has(nextPageToken)) {
        throw new Error("Vinted repeated a pagination token; favourites may be incomplete.");
      }
      seenTokens.add(nextPageToken);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Vinted ")) throw error;
      throw new Error("Could not load every page of Vinted favourites. Try again.");
    }
  }

  if (nextPageToken) {
    throw new Error("Vinted favourites exceeded the pagination safety limit; results may be incomplete.");
  }

  return payloads;
}

function readEmbeddedPayloads() {
  const payloads = [];
  for (const script of document.querySelectorAll('script[type="application/json"], script#__NEXT_DATA__')) {
    try {
      payloads.push(JSON.parse(script.textContent));
    } catch {
      continue;
    }
  }
  return payloads;
}

function findFavouriteItems(payload) {
  const items = [];
  const visited = new Set();

  function visit(value) {
    if (!value || typeof value !== "object" || visited.has(value)) return;
    visited.add(value);

    if (!Array.isArray(value) && typeof value.user?.login === "string" && (value.id || value.url)) {
      items.push(value);
      return;
    }

    for (const child of Array.isArray(value) ? value : Object.values(value)) visit(child);
  }

  visit(payload);
  return items;
}