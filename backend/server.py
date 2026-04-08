from fastapi import FastAPI, APIRouter, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone
from urllib.parse import unquote
import os
import logging
import uuid
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path

import tweepy
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Config
MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
TWITTER_BEARER_TOKEN = unquote(os.environ.get('TWITTER_BEARER_TOKEN', ''))
GMAIL_SENDER = os.environ.get('GMAIL_SENDER', '')
GMAIL_APP_PASSWORD = os.environ.get('GMAIL_APP_PASSWORD', '').replace(' ', '')
GMAIL_RECIPIENT = os.environ.get('GMAIL_RECIPIENT', '')
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

mongo_client = AsyncIOMotorClient(MONGO_URL)
db = mongo_client[DB_NAME]
scheduler = AsyncIOScheduler()


# ---- MODELS ----

class Keyword(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    keyword: str
    active: bool = True
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class KeywordCreate(BaseModel):
    keyword: str

class KeywordUpdate(BaseModel):
    keyword: Optional[str] = None
    active: Optional[bool] = None

class Post(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    keyword: str
    tweet_id: str
    text: str
    author_name: str
    author_username: str
    created_at: str
    likes: int = 0
    retweets: int = 0
    url: str
    fetched_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class Report(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str = "manual"
    keywords_covered: List[str] = []
    total_posts: int = 0
    new_posts: int = 0
    summary: str = ""
    email_sent: bool = False
    errors: List[str] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class Settings(BaseModel):
    id: str = "default"
    schedule_time: str = "08:00"
    email_enabled: bool = True
    email_recipient: str = ""
    schedule_active: bool = True
    twitter_bearer_token: Optional[str] = None

class SettingsUpdate(BaseModel):
    schedule_time: Optional[str] = None
    email_enabled: Optional[bool] = None
    email_recipient: Optional[str] = None
    schedule_active: Optional[bool] = None
    twitter_bearer_token: Optional[str] = None


# ---- HELPERS ----

async def search_twitter_posts(keyword: str, max_results: int = 10) -> List[dict]:
    # Allow runtime token override from settings
    settings_doc = await db.settings.find_one({"id": "default"}, {"_id": 0})
    bearer = (settings_doc or {}).get("twitter_bearer_token") or TWITTER_BEARER_TOKEN
    try:
        client = tweepy.Client(bearer_token=bearer, wait_on_rate_limit=False)
        query = f'{keyword} lang:en -is:retweet'
        tweets = client.search_recent_tweets(
            query=query,
            max_results=max_results,
            tweet_fields=['created_at', 'public_metrics', 'author_id'],
            expansions=['author_id'],
            user_fields=['name', 'username']
        )

        posts = []
        users = {}
        if tweets.includes and 'users' in tweets.includes:
            for user in tweets.includes['users']:
                users[user.id] = user

        if tweets.data:
            for tweet in tweets.data:
                user = users.get(tweet.author_id)
                posts.append({
                    'tweet_id': str(tweet.id),
                    'text': tweet.text,
                    'author_name': user.name if user else 'Unknown',
                    'author_username': user.username if user else 'unknown',
                    'created_at': tweet.created_at.isoformat() if tweet.created_at else datetime.now(timezone.utc).isoformat(),
                    'likes': tweet.public_metrics.get('like_count', 0) if tweet.public_metrics else 0,
                    'retweets': tweet.public_metrics.get('retweet_count', 0) if tweet.public_metrics else 0,
                    'url': f'https://twitter.com/{user.username if user else "i"}/status/{tweet.id}'
                })
        return posts
    except tweepy.TooManyRequests:
        logger.error(f"Twitter rate limit hit for '{keyword}'")
        raise HTTPException(status_code=429, detail="Twitter API rate limit exceeded. Try again later.")
    except tweepy.Forbidden as e:
        logger.error(f"Twitter API forbidden for '{keyword}': {e}")
        raise HTTPException(status_code=403, detail=f"Twitter API access denied. Check your API access level: {str(e)}")
    except Exception as e:
        logger.error(f"Twitter search error for '{keyword}': {e}")
        raise HTTPException(status_code=500, detail=f"Twitter API error: {str(e)}")


async def generate_ai_summary(posts: List[dict], keywords: List[str]) -> str:
    if not posts:
        return "No new posts found for the monitored keywords in this run."

    posts_text = "\n\n".join([
        f"[{p['keyword']}] @{p['author_username']}: {p['text']}"
        for p in posts[:20]
    ])

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"summary-{uuid.uuid4()}",
            system_message="You are a social media analyst. Analyze X/Twitter posts and provide a structured, insightful summary."
        ).with_model("openai", "gpt-4.1-mini")

        response = await chat.send_message(UserMessage(
            text=f"Analyze these X/Twitter posts for keywords: {', '.join(keywords)}\n\n{posts_text}\n\nProvide a structured analysis:\n1) Key Themes\n2) Sentiment Overview\n3) Notable Findings\n4) Brief Summary"
        ))
        return response
    except Exception as e:
        logger.error(f"AI summary error: {e}")
        return f"AI summary unavailable: {str(e)}"


def build_email_html(report: dict, posts: List[dict], summary: str) -> str:
    posts_html = ""
    for p in posts[:30]:
        posts_html += f"""
        <div style="border:1px solid #E5E7EB;padding:16px;margin-bottom:12px;background:#fff;">
            <div style="font-size:12px;color:#6B7280;margin-bottom:6px;">
                <strong style="color:#002FA7;">#{p['keyword']}</strong> &bull;
                @{p.get('author_username','?')} &bull;
                {p.get('likes',0)} likes &bull; {p.get('retweets',0)} retweets
            </div>
            <div style="color:#0A0F1A;font-size:14px;line-height:1.6;">{p['text']}</div>
            <a href="{p.get('url','#')}" style="color:#002FA7;font-size:12px;display:inline-block;margin-top:6px;">View on X &rarr;</a>
        </div>"""

    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;background:#F9FAFB;color:#0A0F1A;max-width:700px;margin:0 auto;padding:24px;">
  <div style="background:#002FA7;padding:24px;margin-bottom:24px;">
    <h1 style="color:#fff;margin:0;font-size:24px;font-weight:900;">X Monitor Report</h1>
    <p style="color:#93C5FD;margin:8px 0 0;font-size:14px;">Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}</p>
  </div>
  <div style="background:#F0F4FF;border:1px solid #BFDBFE;padding:20px;margin-bottom:24px;">
    <h2 style="color:#002FA7;font-size:15px;margin:0 0 12px;text-transform:uppercase;letter-spacing:0.1em;">AI Analysis</h2>
    <div style="white-space:pre-line;font-size:14px;line-height:1.7;color:#1e3a8a;">{summary}</div>
  </div>
  <div style="padding:12px;background:#fff;border:1px solid #E5E7EB;margin-bottom:20px;">
    <strong>New posts:</strong> {report.get('new_posts',0)} &bull;
    <strong>Keywords:</strong> {', '.join(report.get('keywords_covered',[]))}
  </div>
  <h2 style="font-size:14px;text-transform:uppercase;letter-spacing:0.1em;color:#6B7280;">Recent Posts</h2>
  {posts_html}
  <div style="margin-top:24px;padding-top:16px;border-top:1px solid #E5E7EB;font-size:12px;color:#9CA3AF;">
    Sent by X Monitor &bull; {report.get('created_at','')[:10]}
  </div>
</body></html>"""


def send_email_report(subject: str, html_body: str, recipient: str = None) -> bool:
    try:
        to_addr = recipient or GMAIL_RECIPIENT
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = GMAIL_SENDER
        msg['To'] = to_addr
        msg.attach(MIMEText(html_body, 'html', 'utf-8'))

        with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
            server.login(GMAIL_SENDER, GMAIL_APP_PASSWORD)
            server.sendmail(GMAIL_SENDER, to_addr, msg.as_string())

        logger.info(f"Email sent to {to_addr}")
        return True
    except Exception as e:
        logger.error(f"Email send error: {e}")
        return False


async def run_monitoring_job(report_type: str = "scheduled") -> dict:
    logger.info(f"Running monitoring job (type={report_type})")

    keywords_docs = await db.keywords.find({"active": True}, {"_id": 0}).to_list(10)
    if not keywords_docs:
        logger.info("No active keywords")
        return {"status": "skipped", "reason": "No active keywords"}

    keywords = [k['keyword'] for k in keywords_docs]
    all_new_posts = []
    job_errors = []

    for keyword in keywords:
        try:
            raw_posts = await search_twitter_posts(keyword, max_results=10)
            for post_data in raw_posts:
                existing = await db.posts.find_one({"tweet_id": post_data['tweet_id']})
                if not existing:
                    post = Post(keyword=keyword, **post_data)
                    await db.posts.insert_one(post.model_dump())
                    all_new_posts.append(post.model_dump())
        except HTTPException as e:
            err_msg = f"[{keyword}] {e.detail}"
            logger.error(f"Error fetching '{keyword}': {e.detail}")
            job_errors.append(err_msg)
        except Exception as e:
            err_msg = f"[{keyword}] {str(e)}"
            logger.error(f"Error fetching '{keyword}': {e}")
            job_errors.append(err_msg)

    summary = await generate_ai_summary(all_new_posts, keywords)

    settings_doc = await db.settings.find_one({"id": "default"}, {"_id": 0})

    report = Report(
        type=report_type,
        keywords_covered=keywords,
        total_posts=len(all_new_posts),
        new_posts=len(all_new_posts),
        summary=summary,
        email_sent=False,
        errors=job_errors
    )
    await db.reports.insert_one(report.model_dump())

    if settings_doc and settings_doc.get('email_enabled', True):
        recipient = settings_doc.get('email_recipient', GMAIL_RECIPIENT)
        html = build_email_html(report.model_dump(), all_new_posts, summary)
        email_sent = send_email_report(
            subject=f"X Monitor Report — {len(all_new_posts)} new posts — {datetime.now(timezone.utc).strftime('%Y-%m-%d')}",
            html_body=html,
            recipient=recipient
        )
        if email_sent:
            await db.reports.update_one({"id": report.id}, {"$set": {"email_sent": True}})
            report.email_sent = True

    logger.info(f"Monitoring job done: {len(all_new_posts)} new posts")
    return {"status": "success", "new_posts": len(all_new_posts), "keywords": keywords, "report_id": report.id}


def setup_scheduler(schedule_time: str, active: bool = True):
    try:
        scheduler.remove_job("daily_monitoring")
    except Exception:
        pass

    if active:
        try:
            hour, minute = schedule_time.split(":")
            scheduler.add_job(
                run_monitoring_job,
                CronTrigger(hour=int(hour), minute=int(minute)),
                id="daily_monitoring",
                replace_existing=True,
                kwargs={"report_type": "scheduled"}
            )
            logger.info(f"Scheduled monitoring at {schedule_time}")
        except Exception as e:
            logger.error(f"Scheduler setup error: {e}")


# ---- LIFESPAN ----

@asynccontextmanager
async def lifespan(app: FastAPI):
    settings_doc = await db.settings.find_one({"id": "default"})
    if not settings_doc:
        default_settings = Settings(email_recipient=GMAIL_RECIPIENT).model_dump()
        await db.settings.insert_one(default_settings)
        settings_doc = default_settings

    schedule_time = settings_doc.get("schedule_time", "08:00")
    schedule_active = settings_doc.get("schedule_active", True)
    setup_scheduler(schedule_time, schedule_active)
    scheduler.start()
    logger.info("Scheduler started")

    yield

    scheduler.shutdown()
    mongo_client.close()


# ---- APP ----

app = FastAPI(lifespan=lifespan)
api_router = APIRouter(prefix="/api")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---- ROUTES ----

@api_router.get("/")
async def root():
    return {"message": "X Monitor API"}


# Keywords
@api_router.get("/keywords")
async def get_keywords():
    keywords = await db.keywords.find({}, {"_id": 0}).to_list(10)
    return keywords


@api_router.post("/keywords", response_model=Keyword)
async def create_keyword(data: KeywordCreate):
    count = await db.keywords.count_documents({})
    if count >= 5:
        raise HTTPException(status_code=400, detail="Maximum 5 keywords allowed")
    kw_stripped = data.keyword.strip()
    if not kw_stripped:
        raise HTTPException(status_code=400, detail="Keyword cannot be empty")
    existing = await db.keywords.find_one({"keyword": {"$regex": f"^{kw_stripped}$", "$options": "i"}})
    if existing:
        raise HTTPException(status_code=400, detail="Keyword already exists")
    keyword = Keyword(keyword=kw_stripped)
    await db.keywords.insert_one(keyword.model_dump())
    return keyword


@api_router.put("/keywords/{keyword_id}", response_model=Keyword)
async def update_keyword(keyword_id: str, data: KeywordUpdate):
    kw = await db.keywords.find_one({"id": keyword_id}, {"_id": 0})
    if not kw:
        raise HTTPException(status_code=404, detail="Keyword not found")
    update = data.model_dump(exclude_unset=True)
    if update:
        await db.keywords.update_one({"id": keyword_id}, {"$set": update})
    updated = await db.keywords.find_one({"id": keyword_id}, {"_id": 0})
    return updated


@api_router.delete("/keywords/{keyword_id}")
async def delete_keyword(keyword_id: str):
    result = await db.keywords.delete_one({"id": keyword_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Keyword not found")
    return {"deleted": True}


# Posts
@api_router.get("/posts")
async def get_posts(keyword: Optional[str] = None, limit: int = 50):
    query = {"keyword": keyword} if keyword else {}
    posts = await db.posts.find(query, {"_id": 0}).sort("fetched_at", -1).to_list(limit)
    return posts


# Monitor
@api_router.post("/monitor/run")
async def manual_monitor(background_tasks: BackgroundTasks):
    background_tasks.add_task(run_monitoring_job, "manual")
    return {"status": "started", "message": "Monitoring job started in background"}


@api_router.get("/monitor/status")
async def monitor_status():
    last_report = await db.reports.find({}, {"_id": 0}).sort("created_at", -1).limit(1).to_list(1)
    job = scheduler.get_job("daily_monitoring")
    next_run = job.next_run_time.isoformat() if job and job.next_run_time else None
    return {
        "last_run": last_report[0] if last_report else None,
        "next_run": next_run,
        "scheduler_running": scheduler.running
    }


# Reports
@api_router.get("/reports")
async def get_reports(limit: int = 20):
    reports = await db.reports.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return reports


@api_router.get("/reports/{report_id}")
async def get_report(report_id: str):
    report = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    posts = await db.posts.find(
        {"keyword": {"$in": report.get("keywords_covered", [])}},
        {"_id": 0}
    ).sort("fetched_at", -1).to_list(50)
    return {"report": report, "posts": posts}


@api_router.post("/reports/{report_id}/send")
async def send_report(report_id: str):
    report = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    settings_doc = await db.settings.find_one({"id": "default"}, {"_id": 0})
    recipient = settings_doc.get('email_recipient', GMAIL_RECIPIENT) if settings_doc else GMAIL_RECIPIENT
    posts = await db.posts.find(
        {"keyword": {"$in": report.get("keywords_covered", [])}},
        {"_id": 0}
    ).sort("fetched_at", -1).to_list(30)
    html = build_email_html(report, posts, report.get('summary', ''))
    sent = send_email_report(
        subject=f"X Monitor Report — {report['created_at'][:10]}",
        html_body=html,
        recipient=recipient
    )
    if sent:
        await db.reports.update_one({"id": report_id}, {"$set": {"email_sent": True}})
    return {"sent": sent}


# Settings
@api_router.get("/settings")
async def get_settings():
    settings = await db.settings.find_one({"id": "default"}, {"_id": 0})
    if not settings:
        settings = Settings(email_recipient=GMAIL_RECIPIENT).model_dump()
        await db.settings.insert_one(settings)
    return settings


@api_router.put("/settings")
async def update_settings(data: SettingsUpdate):
    update = data.model_dump(exclude_unset=True)
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")
    await db.settings.update_one({"id": "default"}, {"$set": update})
    if 'schedule_time' in update or 'schedule_active' in update:
        settings = await db.settings.find_one({"id": "default"}, {"_id": 0})
        setup_scheduler(settings['schedule_time'], settings.get('schedule_active', True))
    settings = await db.settings.find_one({"id": "default"}, {"_id": 0})
    return settings


@api_router.get("/scheduler/status")
async def scheduler_status_endpoint():
    job = scheduler.get_job("daily_monitoring")
    return {
        "running": scheduler.running,
        "next_run": job.next_run_time.isoformat() if job and job.next_run_time else None,
        "job_active": job is not None
    }


app.include_router(api_router)
