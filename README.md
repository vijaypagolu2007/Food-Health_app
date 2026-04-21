# ContextCrave 🧠🍱

Welcome to **ContextCrave**, an intelligent, context-aware AI co-pilot designed to combat decision fatigue and hyper-optimize your dietary habits. Built specifically to conquer hackathons with state-of-the-art tech.

![ContextCrave Dashboard Mockup](https://via.placeholder.com/800x400?text=ContextCrave+Dashboard)

## 🌟 The Vision

Choosing what to eat is often dictated by invisible context variables—how tired you are, what the weather is doing, and how much money you have left to spend. **ContextCrave** seamlessly merges your real-time bio-context (energy, cravings, budget) with environmental state data (time, weather) and feeds it to **Google's Gemini 2.5 Flash** (via OpenRouter). 

The AI dynamically generates incredibly accurate, personalized options that fit your exact constraints and utilizes behavioral nudge psychology to guide you toward healthier, cost-effective decisions.

## ✨ Features

- **Live Context Sensors:** Integrates real-time weather, location, and time heuristics directly into decision-making.
- **Parametric Sliders:** Rapidly input your current Energy Level and Target Budget.
- **Biometric Neural Generation:** Uses advanced Language Models via OpenRouter to yield `Zero-Effort`, `Low-Effort`, and `Medium-Effort` options dynamically.
- **Firebase Ecosystem:** Features complete serverless infrastructure with:
  - Email & Password Authentication.
  - Native Google OAuth Single Sign-On (SSO).
  - Cloud Firestore synchronization for logging accepted habits.
- **Glassmorphism UI:** Stunning, reactive modern UI leveraging `framer-motion` for buttery smooth transitions.

## 🛠 Tech Stack

- **Frontend:** React + Vite + Vanilla CSS
- **Design:** Framer Motion + Lucide React Icons
- **Backend / DB / Auth:** Google Firebase (Auth, Firestore)
- **AI Brain:** Gemini 2.5 Flash API (routed via OpenRouter)

## 🚀 How to Run Locally

### 1. Clone & Install
Ensure you have Node.js installed, then clone the repository and install all dependencies:
```bash
npm install
```

### 2. Configure Environment Variables
You need a valid OpenRouter API key to power the AI functionality. Create a `.env.local` file in the root directory:
```env
VITE_GEMINI_API_KEY=your_openrouter_api_key_here
```

### 3. Firebase Configuration
The application connects automatically to the `contextcrave-2026` Firebase project. For Google SSO to work seamlessly, ensure Google authentication is toggled **Active** in the Firebase Console.

### 4. Start the Application
Boot up the lightning-fast Vite development server:
```bash
npm run dev
```

Visit `http://localhost:5173` to see ContextCrave in action!

---
*Built with ❤️ during the ultimate hackathon sprint.*
