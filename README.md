# Weather App (OpenWeatherMap)

A modern, responsive, **fully static** weather web app built with HTML/CSS/JavaScript.

## Features

- Search weather by **city name**
- Optional **Use location** (Geolocation API)
- Displays **temperature (°C)**, condition, humidity, wind speed, feels-like, visibility
- **Dynamic themes** based on weather condition + day/night
- Robust error handling (invalid city, API key issues, API failures)

## Setup

1. Create a free API key at https://openweathermap.org/api
2. Choose one of the options:

### Option A (recommended): Save key in the app

- Open the app and click the **⚙ API settings** button.
- Paste your API key and click **Save key**.

The key is stored in your browser’s `localStorage`.

### Option B: Runtime config (demo-friendly)

- Put your API key into `config.js` (`window.__OWM_API_KEY = '...'`).

This still exposes the key in the browser, so it’s best for demos.

> Note: This is a client-side app. If you need to keep your key private, use a proxy/serverless function.

## Run locally

- Open `index.html` directly in a browser, or
- Use a static server (recommended):

  - VS Code Live Server extension, or
  - Any simple static server

## Deploy (Netlify / Vercel)

Because this is a plain static site, deploy the folder as-is:

- Build command: **none**
- Output/public directory: **root** (the folder containing `index.html`)

## Project structure

- `index.html` — layout and dialog
- `styles.css` — glassmorphism UI + responsive styles
- `app.js` — OpenWeatherMap integration + theming + error handling
