<p align="center"><img src="client/public/logo-512.png" width="120" alt="Careerpilot logo" /></p>

# Careerpilot

An AI-assisted job hunt toolkit for students. It analyzes your LinkedIn profile, saves it, fetches fresh job listings and ranks them against your profile.

## What it does
- **Profile analyzer:** upload your LinkedIn PDF, get a strength score and specific rewrites for headline, About, skills and projects.
- **Job fetcher:** pulls listings from Remotive and Adzuna into MongoDB (duplicates are skipped) and refreshes daily.
- **Job matcher:** rule-based filters drop senior, non-tech and location-locked roles, then Gemini scores the rest from 0 to 100 and explains why.

Applying stays manual on purpose: automated applications get ignored by recruiters and risk platform bans.

## Stack
React (Vite), Node.js and Express, MongoDB Atlas, Gemini API.

## Run it locally
Server:

    cd server
    copy .env.example .env      (fill in the values)
    npm install
    npm run dev

Client (second terminal):

    cd client
    npm install
    npm run dev

Open http://localhost:5173

## Environment variables (server/.env)
| Name | Purpose |
|---|---|
| GEMINI_API_KEY | Google AI Studio key |
| GEMINI_MODEL | e.g. gemini-2.5-flash |
| MONGODB_URI | MongoDB Atlas connection string |
| ADZUNA_APP_ID, ADZUNA_APP_KEY | Optional, for Adzuna jobs |
| JOB_KEYWORDS | Comma-separated search keywords |

Never commit `.env`.

## Screenshots
![Profile strength and priorities](docs/profile-results.png)
![Headline and About rewrites](docs/headline-and-about.png)
![Upload your profile](docs/profile-upload.png)

## Live demo
https://careerpilot-three-gamma.vercel.app

The demo is protected by an access code to limit API usage. Contact me for the code, or see the screenshots below.
