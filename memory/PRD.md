# X Monitor — PRD

## Problem Statement
Build an app that monitors X (Twitter) for posts matching user-defined keywords and sends reports with new relevant posts.

## User
Single-user personal tool (no authentication needed).

## Architecture
- **Backend**: FastAPI + MongoDB + APScheduler
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **APIs**: Twitter/X API v2 (search), OpenAI GPT-4.1-mini via Emergent Universal Key, Gmail SMTP

## Core Requirements (Static)
1. Monitor X for posts matching up to 5 keywords
2. Daily scheduled monitoring (configurable time, default 08:00 UTC)
3. Manual "Run Monitor Now" trigger
4. AI-powered analysis/summary of fetched posts (OpenAI)
5. Email reports via Gmail SMTP
6. Report history with expandable AI summaries
7. Settings: schedule time, email on/off, recipient

## What's Been Implemented (2026-04-08)
### Backend (server.py)
- Keyword CRUD: GET/POST/PUT/DELETE /api/keywords (max 5 limit)
- Post collection: GET /api/posts (deduplication by tweet_id)
- Monitor: POST /api/monitor/run (background task), GET /api/monitor/status
- Reports: GET /api/reports, GET /api/reports/{id}, POST /api/reports/{id}/send
- Settings: GET/PUT /api/settings
- Scheduler: APScheduler AsyncIOScheduler, CronTrigger daily, GET /api/scheduler/status
- Twitter integration: tweepy.Client with Bearer Token, search_recent_tweets
- AI summary: emergentintegrations LlmChat with gpt-4.1-mini
- Email: smtplib SMTP_SSL Gmail, HTML email template

### Frontend (React)
- Dashboard: stat cards, post feed, AI summary panel, keyword status, Run Monitor button
- Keywords page: add/toggle/delete keywords, 5-keyword limit, status badges
- Reports page: report history table, Generate Report Now, expandable AI summary, Send Email per report
- Settings page: schedule time, email enabled toggle, recipient, scheduler status display
- Layout: dark sidebar navigation (Chivo font), light main area (IBM Plex Sans)

## Test Results (iteration_1.json)
- Backend: 100% (13/13 tests passed)
- Frontend: 90% — all pages functional

## Backlog / Next Tasks
### P0
- None (all core features working)

### P1
- Keyword-level "last fetched" timestamp display
- Filter posts by date range in dashboard
- Show per-keyword post count in keywords table

### P2
- Export reports as CSV/PDF
- Multiple email recipients
- Search within collected posts
- Webhook notifications (Slack, Telegram)
- Twitter user filtering (only from specific accounts)
