# 🛵 RideGuard – An AI-Powered Scooter Condition Companion

### Intelligent Vehicle Health Monitoring & Rider Safety Platform

RideGuard is an AI-powered scooter condition monitoring and rider safety platform designed to help riders understand vehicle health, identify potential problems, and improve road safety through intelligent assistance.

## 🚀 Key Features

### 1. Interactive 3D Scooter
- Interactive 3D scooter visualization.
- Inspection of 17 scooter components.
- Component selection and health visualization.
- Full vehicle health scan.

### 2. Kavi – AI Vehicle Assistant
- AI-powered vehicle diagnostics using Gemini.
- Natural-language interaction.
- Multilingual support.
- Voice assistance where configured.
- Built-in diagnostic fallback.

### 3. 17-Part Vehicle Health Monitoring
Monitors:
- Headlight and taillight
- Indicators
- Front and rear tyres
- Brakes
- Battery
- Engine
- Belt
- Spark plug
- Air filter
- Carburettor
- Oil
- Horn
- Mirrors

### 4. Rider Authentication & Profile
- Supabase authentication.
- Email verification.
- Rider profile management.
- Scooter registration details.
- Device biometric authentication support.
- Camera-based face verification.

### 5. Rider Safety
- Parking Guard.
- Browser-based GPS tracking.
- SOS assistance.
- Family Safety dashboard.
- Nearby Riders functionality.

## 🧰 Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript |
| Development | Vite |
| Application Framework | TanStack Start |
| 3D Visualization | WebGL |
| Backend | TanStack Start server |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| AI | Google Gemini API |
| Device Authentication | WebAuthn |
| Voice | Text-to-Speech integration |

## 🏗️ Architecture

```text
             RIDER
               |
               v
       REACT FRONTEND
               |
       +-------+-------+
       |       |       |
       v       v       v
    DASHBOARD  3D     KAVI AI
             SCOOTER
       |       |       |
       +-------+-------+
               |
               v
        BACKEND SERVER
               |
       +-------+-------+
       |       |       |
       v       v       v
    SUPABASE GEMINI  TTS
       |
       v
    POSTGRESQL
       |
       v
 RIDER PROFILES
 AUTH DATA
 VEHICLE DATA
```

## ⚙️ Getting Started

### Prerequisites
- Node.js
- npm
- Supabase project
- Gemini API key

### Installation

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd rideguard-condition-companion
npm install
```

### Environment Configuration

Configure the required environment variables securely:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=

SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=

GEMINI_API_KEY=
WEBAUTHN_CHALLENGE_SECRET=
```

Never expose service-role keys or private credentials in frontend code or public repositories.

### Run Development Server

```bash
npm run dev
```

### Run Tests

```bash
npm test
```

### Production Build

```bash
npm run build
```

## 🧪 Development & Testing

The current development report records:
- Successful production build.
- TypeScript checks passed.
- 86 automated tests passed.
- Authentication and profile integration tests.
- Vehicle health and Kavi diagnostic tests.

Live API and physical hardware functionality require separate verification.

## ⚠️ Current Demonstration Limitations

- Vehicle telemetry currently uses simulated application state rather than physical scooter sensors.
- GPS features depend on browser location permissions.
- Camera panorama uses a sample feed.
- SOS prepares emergency actions but does not automatically dial emergency services or send SMS.
- Physical scooter immobilizer and OBD integration remain future development.

## 🔮 Future Scope

- Physical scooter sensor integration.
- IoT-based vehicle diagnostics.
- Real-time scooter telemetry.
- Advanced digital twin integration using Cyberwave.
- Predictive vehicle maintenance.
- Expanded emergency and family safety integration.

## 🎯 Project Vision

Our vision is to make intelligent scooter health monitoring and rider safety accessible through one unified digital platform.

**RideGuard – Know Your Scooter. Protect Your Ride.**
