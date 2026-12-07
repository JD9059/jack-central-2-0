
import {
  createAccount,
  signIn,
  signOut,
  resetPassword,
  watchAuth,
  saveUserPreferences,
  getUserPreferences
} from "./app.js";

const $ = (selector) => document.querySelector(selector);

const authScreen = $("#authScreen");
const appShell = $("#appShell");
const authMessage = $("#authMessage");
const appMessage = $("#appMessage");

let currentUser = null;
let weatherData = null;

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.style.color = isError ? "#ff9292" : "#69aaff";
}

function safeRead(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function setAuthTab(tab) {
  document.querySelectorAll("[data-auth-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.authTab === tab);
  });

  $("#loginForm").classList.toggle("hidden", tab !== "login");
  $("#signupForm").classList.toggle("hidden", tab !== "signup");
  showMessage(authMessage, "");
}

document.querySelectorAll("[data-auth-tab]").forEach((button) => {
  button.addEventListener("click", () => setAuthTab(button.dataset.authTab));
});

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("#loginEmail").value.trim();
  const password = $("#loginPassword").value;

  try {
    showMessage(authMessage, "Logging in...");
    await signIn(email, password);
    showMessage(authMessage, "Login successful.");
  } catch (error) {
    showMessage(authMessage, readableAuthError(error), true);
  }
});

$("#signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = $("#signupName").value.trim();
  const email = $("#signupEmail").value.trim();
  const password = $("#signupPassword").value;

  if (!name) {
    showMessage(authMessage, "Please enter a display name.", true);
    return;
  }

  try {
    showMessage(authMessage, "Creating your account...");
    await createAccount(email, password, name);
    showMessage(authMessage, "Account created.");
  } catch (error) {
    showMessage(authMessage, readableAuthError(error), true);
  }
});

$("#forgotPassword").addEventListener("click", async () => {
  const email = $("#loginEmail").value.trim();

  if (!email) {
    showMessage(authMessage, "Enter your email address first.", true);
    return;
  }

  try {
    await resetPassword(email);
    showMessage(authMessage, "If an account exists for that email, a reset email will be sent.");
  } catch (error) {
    showMessage(authMessage, readableAuthError(error), true);
  }
});

function readableAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "That email already has an account. Try logging in.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/weak-password": "Choose a stronger password with at least 6 characters.",
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/user-not-found": "No account was found with those details.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network problem. Check your internet connection.",
    "auth/operation-not-allowed": "Email and password sign-in is not enabled in Firebase yet."
  };

  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}

function showPage(pageName) {
  const page = document.querySelector(`#page-${pageName}`);
  if (!page) return;

  document.querySelectorAll(".page").forEach((section) => {
    section.classList.remove("active-page");
  });

  page.classList.add("active-page");

  document.querySelectorAll(".nav-link[data-page]").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === pageName);
  });

  const names = {
    dashboard: "Dashboard",
    weather: "Weather Central",
    ai: "AI Central",
    music: "Music Central",
    social: "Social Central",
    shop: "Shop Central",
    food: "Food Central",
    health: "Health Central",
    settings: "Settings"
  };

  $("#pageHeading").textContent = names[pageName] || "Jack Central";
  appMessage.textContent = "";

  if (pageName === "settings") updateSettingsPage();
}

document.querySelectorAll("[data-page]").forEach((button) => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

async function logOut() {
  try {
    await signOut();
  } catch (error) {
    showMessage(appMessage, error.message, true);
  }
}

$("#logoutButton").addEventListener("click", logOut);
$("#settingsLogout").addEventListener("click", logOut);

watchAuth(async (user) => {
  currentUser = user;

  if (user) {
    authScreen.classList.add("hidden");
    appShell.classList.remove("hidden");

    $("#userDisplayName").textContent =
      user.displayName || user.email || "Account";

    $("#settingsEmail").textContent = user.email || "Signed in";

    try {
      const preferences = await getUserPreferences(user.uid);
      if (preferences?.weatherLocation) {
        $("#weatherLocation").value = preferences.weatherLocation;
      }
      if (preferences?.temperatureUnit) {
        $("#weatherUnit").value = preferences.temperatureUnit;
      }
    } catch (error) {
      showMessage(appMessage, "Your account is signed in, but preferences could not be loaded.", true);
    }

    updateSettingsPage();
  } else {
    appShell.classList.add("hidden");
    authScreen.classList.remove("hidden");
    currentUser = null;
  }
});

async function savePreferences() {
  if (!currentUser) return;

  try {
    await saveUserPreferences(currentUser.uid, {
      weatherLocation: $("#weatherLocation").value.trim(),
      temperatureUnit: $("#weatherUnit").value
    });
  } catch (error) {
    showMessage(appMessage, "Could not save account preferences: " + error.message, true);
  }
}

function updateSettingsPage() {
  const location = localStorage.getItem("jc_weather_location");
  const unit = localStorage.getItem("jc_weather_unit");

  $("#savedWeatherPreference").textContent = location
    ? `${location} • ${unit === "celsius" ? "Celsius" : "Fahrenheit"}`
    : "No saved weather location yet.";
}

$("#clearWeatherPreference").addEventListener("click", async () => {
  localStorage.removeItem("jc_weather_location");
  localStorage.removeItem("jc_weather_unit");
  $("#weatherLocation").value = "";
  $("#savedWeatherPreference").textContent = "No saved weather location yet.";

  if (currentUser) {
    try {
      await saveUserPreferences(currentUser.uid, {
        weatherLocation: "",
        temperatureUnit: $("#weatherUnit").value
      });
    } catch (error) {
      showMessage(appMessage, "Could not update your account preferences.", true);
    }
  }
});

const weatherDescriptions = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Rime fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Heavy freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Heavy freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Rain showers",
  81: "Heavy rain showers",
  82: "Violent rain showers",
  85: "Snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Severe thunderstorm with hail"
};

function displayNumber(value, suffix = "") {
  return Number.isFinite(value) ? `${Math.round(value)}${suffix}` : "--";
}

function formatDay(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date);
}

$("#weatherForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const location = $("#weatherLocation").value.trim();
  const unit = $("#weatherUnit").value;

  if (!location) {
    showMessage($("#weatherStatus"), "Please enter a location.", true);
    return;
  }

  localStorage.setItem("jc_weather_location", location);
  localStorage.setItem("jc_weather_unit", unit);

  await savePreferences();
  await loadWeather(location, unit);
  updateSettingsPage();
});

async function loadWeather(location, unit) {
  const status = $("#weatherStatus");
  const results = $("#weatherResults");

  results.classList.add("hidden");
  showMessage(status, "Finding location and loading live weather...");

  try {
    const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geoUrl.search = new URLSearchParams({
      name: location,
      count: "1",
      language: "en",
      format: "json"
    });

    const geoResponse = await fetch(geoUrl);
    if (!geoResponse.ok) throw new Error("Could not look up that location.");

    const geoData = await geoResponse.json();
    const place = geoData.results?.[0];

    if (!place) {
      throw new Error("Location not found. Try adding a state or country.");
    }

    const isFahrenheit = unit === "fahrenheit";

    const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
    weatherUrl.search = new URLSearchParams({
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "weather_code",
        "wind_speed_10m",
        "uv_index"
      ].join(","),
      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min"
      ].join(","),
      temperature_unit: unit,
      wind_speed_unit: isFahrenheit ? "mph" : "kmh",
      timezone: "auto",
      forecast_days: "7"
    });

    const weatherResponse = await fetch(weatherUrl);
    if (!weatherResponse.ok) throw new Error("Weather data could not be loaded.");

    const data = await weatherResponse.json();
    if (!data.current || !data.daily) {
      throw new Error("The weather provider returned incomplete data.");
    }

    weatherData = { place, data, unit };
    renderWeather(weatherData);
    showMessage(status, "Weather successfully updated.");
    $("#dashboardWeather").textContent =
      `${displayNumber(data.current.temperature_2m, isFahrenheit ? "°F" : "°C")} • ${weatherDescriptions[data.current.weather_code] || "Conditions unavailable"}`;
    $("#dashboardWeatherDetail").textContent =
      `${place.name}${place.admin1 ? ", " + place.admin1 : ""} • Humidity ${displayNumber(data.current.relative_humidity_2m, "%")}`;
  } catch (error) {
    showMessage(status, error.message || "Weather could not be loaded.", true);
  }
}

function renderWeather({ place, data, unit }) {
  const current = data.current;
  const daily = data.daily;
  const degree = unit === "fahrenheit" ? "°F" : "°C";
  const windUnit = unit === "fahrenheit" ? "mph" : "km/h";

  const placeParts = [place.name, place.admin1, place.country].filter(Boolean);

  $("#weatherPlace").textContent = placeParts.join(", ");
  $("#weatherCondition").textContent =
    weatherDescriptions[current.weather_code] || "Conditions unavailable";
  $("#weatherTemperature").textContent = displayNumber(current.temperature_2m, degree);
  $("#weatherFeels").textContent = displayNumber(current.apparent_temperature, degree);
  $("#weatherHumidity").textContent = displayNumber(current.relative_humidity_2m, "%");
  $("#weatherWind").textContent = displayNumber(current.wind_speed_10m, ` ${windUnit}`);
  $("#weatherUv").textContent = displayNumber(current.uv_index);
  $("#weatherHigh").textContent = displayNumber(daily.temperature_2m_max?.[0], degree);
  $("#weatherLow").textContent = displayNumber(daily.temperature_2m_min?.[0], degree);

  const updated = current.time
    ? new Date(current.time).toLocaleString()
    : "Time unavailable";

  $("#weatherUpdated").textContent = `Updated: ${updated}`;
  $("#forecastList").replaceChildren();

  daily.time.forEach((day, index) => {
    const card = document.createElement("div");
    card.className = "forecast-day";

    const weekday = document.createElement("span");
    weekday.textContent = index === 0 ? "Today" : formatDay(day);

    const condition = document.createElement("small");
    condition.textContent =
      weatherDescriptions[daily.weather_code[index]] || "Unknown";

    const high = document.createElement("strong");
    high.textContent = displayNumber(daily.temperature_2m_max[index], degree);

    const low = document.createElement("small");
    low.textContent = `Low ${displayNumber(daily.temperature_2m_min[index], degree)}`;

    card.append(weekday, high, condition, low);
    $("#forecastList").append(card);
  });

  $("#weatherResults").classList.remove("hidden");
}

$("#copyPrompt").addEventListener("click", async () => {
  const text = $("#aiPrompt").value.trim();
  if (!text) {
    showMessage(appMessage, "Write a prompt first.", true);
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    showMessage(appMessage, "Prompt copied.");
  } catch {
    showMessage(appMessage, "Clipboard access was unavailable.", true);
  }
});

$("#clearPrompt").addEventListener("click", () => {
  $("#aiPrompt").value = "";
  showMessage(appMessage, "Prompt cleared.");
});

$("#saveSongNotes").addEventListener("click", () => {
  localStorage.setItem("jc_song_notes", $("#songNotes").value);
  $("#songNotesStatus").textContent = "Song notes saved in this browser.";
});

$("#songNotes").value = localStorage.getItem("jc_song_notes") || "";

function renderSocialPosts() {
  const feed = $("#socialFeed");
  feed.replaceChildren();

  const posts = safeRead("jc_social_posts");

  if (!posts.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No saved posts yet.";
    feed.append(empty);
    return;
  }

  posts.forEach((post, index) => {
    const item = document.createElement("div");
    item.className = "saved-item";

    const content = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = post.text;
    const date = document.createElement("p");
    date.textContent = post.date;
    content.append(title, date);

    const remove = document.createElement("button");
    remove.className = "delete-item";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => {
      const updated = safeRead("jc_social_posts");
      updated.splice(index, 1);
      safeWrite("jc_social_posts", updated);
      renderSocialPosts();
    });

    item.append(content, remove);
    feed.append(item);
  });
}

$("#publishPost").addEventListener("click", () => {
  const text = $("#socialPost").value.trim();

  if (!text) {
    showMessage(appMessage, "Write something before saving.", true);
    return;
  }

  const posts = safeRead("jc_social_posts");
  posts.unshift({
    text,
    date: new Date().toLocaleString()
  });

  safeWrite("jc_social_posts", posts);
  $("#socialPost").value = "";
  renderSocialPosts();
  showMessage(appMessage, "Post saved in this browser.");
});

function renderSavedList(storageKey, containerSelector) {
  const container = $(containerSelector);
  container.replaceChildren();

  const items = safeRead(storageKey);

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "Nothing saved here yet.";
    container.append(empty);
    return;
  }

  items.forEach((entry, index) => {
    const item = document.createElement("div");
    item.className = "saved-item";

    const content = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = entry.name;
    const detail = document.createElement("p");
    detail.textContent = entry.details || "No extra details";
    content.append(title, detail);

    const remove = document.createElement("button");
    remove.className = "delete-item";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => {
      const updated = safeRead(storageKey);
      updated.splice(index, 1);
      safeWrite(storageKey, updated);
      renderSavedList(storageKey, containerSelector);
    });

    item.append(content, remove);
    container.append(item);
  });
}

$("#shoppingForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const name = $("#shoppingItem").value.trim();
  const details = $("#shoppingNotes").value.trim();

  if (!name) return;

  const items = safeRead("jc_shopping_list");
  items.push({ name, details });
  safeWrite("jc_shopping_list", items);

  $("#shoppingItem").value = "";
  $("#shoppingNotes").value = "";
  renderSavedList("jc_shopping_list", "#shoppingList");
});

$("#foodForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const name = $("#foodIdea").value.trim();
  const details = $("#foodDetails").value.trim();

  if (!name) return;

  const items = safeRead("jc_food_list");
  items.push({ name, details });
  safeWrite("jc_food_list", items);

  $("#foodIdea").value = "";
  $("#foodDetails").value = "";
  renderSavedList("jc_food_list", "#foodList");
});

$("#saveHealthNotes").addEventListener("click", () => {
  localStorage.setItem("jc_health_notes", $("#healthNotes").value);
  $("#healthNotesStatus").textContent = "Notes saved in this browser.";
});

$("#healthNotes").value = localStorage.getItem("jc_health_notes") || "";

renderSocialPosts();
renderSavedList("jc_shopping_list", "#shoppingList");
renderSavedList("jc_food_list", "#foodList");

if (localStorage.getItem("jc_weather_location")) {
  $("#weatherLocation").value = localStorage.getItem("jc_weather_location");
}

if (localStorage.getItem("jc_weather_unit")) {
  $("#weatherUnit").value = localStorage.getItem("jc_weather_unit");
}
