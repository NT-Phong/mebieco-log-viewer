<div align="center">
  <img src="./public/logo.svg" alt="Mebieco Logo" width="80" height="80" />
  <h1>Mebieco Log Viewer</h1>
  <p><strong>A high-performance telemetry & log monitoring dashboard for MebiOne infrastructure.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/React-19.2-00d8ff?style=flat-square&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.x-3178c6?style=flat-square&logo=typescript" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-6.x-646cff?style=flat-square&logo=vite" alt="Vite" />
    <img src="https://img.shields.io/badge/TailwindCSS-4.x-38b2ac?style=flat-square&logo=tailwind-css" alt="Tailwind 4" />
    <img src="https://img.shields.io/badge/GSAP-Animation-88ce02?style=flat-square&logo=greensock" alt="GSAP" />
  </p>
</div>

<br />

## Overview

**Mebieco Log Viewer** is a professional, enterprise-grade frontend application designed to interface with the MebiOne Azure backend. It provides real-time telemetry monitoring, log analysis, and status tracking for device hubs across multiple zones. Built with a focus on speed, precision, and modern aesthetics, it translates complex raw data into actionable insights through both raw and visual consumption modes.

## Highlights

*   **Real-time Telemetry:** Live polling and history tracking of device hubs.
*   **Dual Consumption Modes:** Toggle instantly between `Raw Data` for deep debugging and `Visual Mode` for high-level monitoring.
*   **High-End Motion:** Utilizes GSAP for smooth, hardware-accelerated transitions and interactions.
*   **Zero-Slop Architecture:** Strict TypeScript enforcement and Oxc-powered linting ensure a bulletproof codebase.

## Design Philosophy

The UI/UX direction embraces a **Premium Structuralism** aesthetic:
*   **Visual Direction:** Clean, data-dense, and utilitarian without feeling overwhelming.
*   **Color Palette:** Controlled monochromatic scales with highly intentional semantic accent colors (e.g., fault states).
*   **Typography:** Optimized for readability in high-density data tables and log streams.
*   **Interactions:** Micro-animations (powered by GSAP) guide the user's eye to incoming logs and state changes without causing cognitive fatigue.

## Tech Stack

| Category | Technology |
| :--- | :--- |
| **Frontend** | React 19, React Router v7 |
| **Animation** | GSAP 3.15, `@gsap/react` |
| **Styling** | Tailwind CSS v4, `clsx`, `tailwind-merge` |
| **Networking** | Axios (configured for Azure Backend API) |
| **Tooling** | Vite, TypeScript, Oxlint |
| **Icons** | Phosphor Icons (`@phosphor-icons/react`) |

## Core Features

*   **Zone & Hub Filtering:** Drill down into specific operational zones and target individual device hubs.
*   **Live Log Stream:** Auto-refreshing log history tracking with highlighting for newly ingested log IDs.
*   **Fault Detection:** Instant filtering by `status='fault'` to isolate failing devices.
*   **Analytics Dashboard:** Computes running counts, total devices, and operational health directly from the latest telemetry packets.
*   **Secure Authentication:** OTP-based auth flow protecting sensitive backend data endpoints.

## Motion & Interaction System

Animation in this project is strictly functional, leveraging **GSAP**.
*   **Staggered Ingress:** Incoming log entries fade and slide in, minimizing jarring UI jumps when the interval polling fetches new data.
*   **State Transitions:** Smooth interpolation when switching between visual and raw data modes.
*   `useGSAP` hook is globally registered and utilized across pages (e.g., `Logs.tsx`) to bind animations safely to the React component lifecycle.

## Architecture

The application follows a strictly decoupled API-to-UI flow:

```mermaid
graph TD
    A[Azure Backend API] -->|Axios| B(API Layer)
    B --> C{State & Logic}
    C --> D[Logs View]
    C --> E[Analytics View]
    C --> F[Auth/OTP Flow]
    style A fill:#0078D4,stroke:#fff,stroke-width:2px,color:#fff
```

## Project Structure

```text
/src
 ├── /api           # Axios client & endpoint modules (zoneApi, telemetryApi, authApi)
 ├── /assets        # Static images, SVGs, and brand assets
 ├── /components    # Reusable UI primitives (e.g., Dropdown)
 ├── /features      # Domain-specific logic and complex components
 ├── /layouts       # Structural wrappers (MainLayout)
 ├── /lib           # Utilities and helpers (utils.ts)
 └── /pages         # Top-level route components (Logs, Analytics, Login)
```

## Getting Started

### Prerequisites
*   [Node.js](https://nodejs.org/) (v20+ recommended)
*   NPM or Yarn

### Installation
1.  Clone the repository.
2.  Install dependencies:
    ```bash
    npm install
    ```

### Development
Start the Vite dev server with HMR:
```bash
npm run dev
```

### Build & Preview
Compile the TypeScript and bundle via Vite:
```bash
npm run build
npm run preview
```

## Environment Variables

To run the project locally, copy the example environment file or create a `.env` file in the root directory. These variables override the default URLs in `src/config/apiServers.ts`:

```env
VITE_API_DEV_URL=https://dev-api.mebieco.vn
VITE_API_STG_URL=https://acc-api.mebieco.vn
VITE_API_PROD_URL=https://acc-api.mebieco.vn
VITE_API_LOCAL_URL=http://localhost:5000
```

> **Note:** On first visit (before a user manually switches servers), the app automatically selects the default environment based on the frontend domain (`portal.mebieco.vn` → `production`, `dev-portal.mebieco.vn` / `localhost` → `dev`).

## Performance & Optimization

*   **Tree Shaking:** Vite and Tailwind v4 automatically eliminate unused CSS and JS.
*   **Interval Management:** Polling intervals (`useRef` in Logs) are strictly managed and cleared on component unmount to prevent memory leaks.
*   **Data Memoization:** Running counts and analytics are derived locally from the latest packet rather than over-fetching from the server.

## Deployment

The project builds to a standard static `dist` folder. It is designed for CI/CD deployment to standard hosting platforms (e.g., Azure Static Web Apps, Vercel, or AWS S3).
1.  Configure `VITE_API_DEV_URL`, `VITE_API_STG_URL`, and `VITE_API_PROD_URL` in your deployment environment variables if you need to override the defaults.
2.  Run `npm run build`.
3.  Deploy the generated `/dist` directory.

## Author

Developed and maintained by the **Mebieco Development Team** ([NT-Phong](https://github.com/NT-Phong)).
