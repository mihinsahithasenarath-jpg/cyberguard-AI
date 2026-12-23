# CyberGuard AI

Real-world cybersecurity web assistant and training hub built for defensive and educational use.

## Features
- Real-world cybersecurity guidance across 13 topics (`phishing_sms`, `impersonation`, `identity_theft`, `sim_swap`, `financial_fraud`, `ransomware`, `spyware`, `ddos`, `cyberbullying`, `doxxing`, `fake_news`, `deepfake`, `password_defense`)
- Risk score indicators, prevention steps, and follow-up questions
- Strict English-only AI output and off-topic redirection
- Google Drive training video mapping (`video_key` and `video_url`)

## Architecture
- **Frontend (`index.html`)**: Interactive UI with topic selector, quick sample chips, safety rules, and results view.
- **Backend (`worker.js`)**: Cloudflare Worker proxy handling CORS, JSON validation, Gemini API calls (`gemini-3.5-flash-lite`), and `VIDEO_LINKS` mapping.

## Security & Rules
- Defensive and educational use only.
- Never enter passwords, OTPs, PINs, card details, or personal IDs.
- Keep `GEMINI_API_KEY` stored only as a Cloudflare Worker secret (never hardcoded in the repository).

## Deployment
1. Push `index.html`, `worker.js`, and `README.md` to a public GitHub repository.
2. Enable **GitHub Pages** from the repository settings to get the live frontend URL.
3. Deploy `worker.js` to Cloudflare Workers and set the `GEMINI_API_KEY` secret in Production.