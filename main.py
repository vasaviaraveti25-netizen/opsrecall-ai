"""
OpsRecall AI - FastAPI backend
Run locally:
    uvicorn main:app --reload --host 0.0.0.0 --port 8000

Set the environment variables listed in .env.example before using integrations.
"""

import logging
import os
from contextlib import asynccontextmanager
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from groq import Groq
from hindsight_client import Hindsight
from supabase import create_client

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("opsrecall")

BANK_ID = os.getenv("HINDSIGHT_BANK_ID", "opsrecall-ai")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

# Initialize integrations only when credentials are present. This lets the API
# start and expose /health even if a service has not been configured yet.
groq_client = (
    Groq(api_key=os.environ["GROQ_API_KEY"])
    if os.getenv("GROQ_API_KEY")
    else None
)

supabase = (
    create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
    if os.getenv("SUPABASE_URL") and os.getenv("SUPABASE_KEY")
    else None
)

hindsight = (
    Hindsight(
        base_url=os.getenv("HINDSIGHT_BASE_URL", "https://api.hindsight.ai"),
        api_key=os.environ["HINDSIGHT_API_KEY"],
    )
    if os.getenv("HINDSIGHT_API_KEY")
    else None
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if hindsight is not None:
        try:
            # Keep the SDK call used by the original project. Confirm this
            # method/signature against the version installed in your account.
            await hindsight.acreate_bank(
                bank_id=BANK_ID,
                name="OpsRecall AI Incident Memory",
                background=(
                    "Remember production incidents, root causes, "
                    "troubleshooting steps and verified solutions."
                ),
            )
            logger.info("Hindsight memory bank initialized.")
        except Exception:
            # The bank may already exist. Do not hide the error from logs.
            logger.exception(
                "Could not initialize Hindsight bank. "
                "Check the installed SDK version and bank configuration."
            )
    yield


app = FastAPI(
    title="OpsRecall AI",
    description="Intelligent Incident Response and Memory Copilot",
    version="1.1.0",
    lifespan=lifespan,
)

# CORS configuration.
# FRONTEND_ORIGIN may contain one origin or a comma-separated list of origins.
# Always include the current Google AI Studio frontend so the deployed frontend
# can call this API even if the Render environment variable is not yet set.
configured_origins = os.getenv("FRONTEND_ORIGIN", "")
allowed_origins = {
    origin.strip().rstrip("/")
    for origin in configured_origins.split(",")
    if origin.strip()
}
allowed_origins.update(
    {
        "https://opsrecall-ai.ai.studio",
        "http://localhost:5173",
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(allowed_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class IncidentInput(BaseModel):
    title: str = Field(min_length=1, max_length=250)
    description: str = Field(min_length=1, max_length=12000)
    service: str = Field(default="Unknown", max_length=150)
    severity: Literal["low", "medium", "high", "critical"] = "medium"


class FeedbackInput(BaseModel):
    incident_id: str = Field(min_length=1)
    outcome: Literal["successful", "unsuccessful"]
    comment: str = Field(default="", max_length=5000)


class CopilotQuestion(BaseModel):
    question: str = Field(min_length=1, max_length=8000)


def require_hindsight():
    if hindsight is None:
        raise HTTPException(
            status_code=503,
            detail="Hindsight is not configured. Set HINDSIGHT_API_KEY.",
        )
    return hindsight


def require_groq():
    if groq_client is None:
        raise HTTPException(
            status_code=503,
            detail="Groq is not configured. Set GROQ_API_KEY.",
        )
    return groq_client


def require_supabase():
    if supabase is None:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured. Set SUPABASE_URL and SUPABASE_KEY.",
        )
    return supabase


async def recall_memories(query: str):
    client = require_hindsight()
    result = await client.arecall(bank_id=BANK_ID, query=query)

    memories = []
    for item in (getattr(result, "results", None) or []):
        memories.append({"text": str(getattr(item, "text", ""))})
    return memories


async def retain_memory(content: str):
    client = require_hindsight()
    await client.aretain(bank_id=BANK_ID, content=content)
    return True


async def reflect_memory(question: str):
    client = require_hindsight()
    result = await client.areflect(bank_id=BANK_ID, query=question)
    return str(getattr(result, "text", "") or "")


async def analyze_incident(incident: IncidentInput, memories: list):
    client = require_groq()
    memory_context = "\n".join(
        item.get("text", "") for item in memories if item.get("text")
    )
    if not memory_context:
        memory_context = "No previous incident memories were retrieved."

    prompt = f"""
You are OpsRecall AI, a careful production incident response assistant.

CURRENT INCIDENT
Title: {incident.title}
Description: {incident.description}
Service: {incident.service}
Severity: {incident.severity}

PREVIOUS INCIDENT MEMORIES
{memory_context}

Provide:
1. Possible root cause (clearly label hypotheses).
2. Relevant previous incidents, if any.
3. Recommended troubleshooting steps.
4. Safest recommended resolution.
5. Verification steps.
6. Lessons learned.

Never invent historical incidents. Do not claim a fix is successful without
engineer feedback. Warn before destructive production actions and require
human approval before any production change. Do not execute commands.
"""

    def call_groq():
        return client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are OpsRecall AI, a careful Site Reliability "
                        "Engineering assistant."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.3,
            max_tokens=1200,
        )

    response = await run_in_threadpool(call_groq)
    if not response.choices:
        raise RuntimeError("Groq returned an empty response.")
    return response.choices[0].message.content or ""


async def save_to_database(record: dict):
    client = require_supabase()
    result = await run_in_threadpool(
        lambda: client.table("incidents").insert(record).execute()
    )
    if not result.data:
        raise RuntimeError(
            "Supabase inserted no row. Check the incidents table and its policies."
        )
    return result.data[0]


async def find_incident(incident_id: str):
    client = require_supabase()
    result = await run_in_threadpool(
        lambda: (
            client.table("incidents")
            .select("*")
            .eq("id", incident_id)
            .limit(1)
            .execute()
        )
    )
    return result.data[0] if result.data else None


@app.get("/")
async def home():
    return {
        "project": "OpsRecall AI",
        "message": "Incident Response Backend is running",
        "status": "online",
    }


@app.get("/health")
async def health():
    # This reports configuration, not a live connectivity test.
    return {
        "api": "online",
        "groq": "configured" if groq_client else "not_configured",
        "hindsight": "configured" if hindsight else "not_configured",
        "supabase": "configured" if supabase else "not_configured",
        "note": "Configured does not guarantee that a provider is reachable.",
    }


@app.post("/incidents/analyze")
async def create_incident(incident: IncidentInput):
    try:
        memories = await recall_memories(incident.description)
        ai_result = await analyze_incident(incident, memories)

        record = {
            "title": incident.title,
            "description": incident.description,
            "service": incident.service,
            "severity": incident.severity,
            "status": "open",
            "root_cause": "See AI analysis",
            "ai_recommendation": ai_result,
        }
        saved = await save_to_database(record)

        memory_content = f"""
Incident ID: {saved.get('id', 'unknown')}
Title: {incident.title}
Service: {incident.service}
Severity: {incident.severity}
Description: {incident.description}

AI analysis:
{ai_result}

Outcome: Pending engineer verification.
"""
        memory_saved = False
        try:
            await retain_memory(memory_content)
            memory_saved = True
        except Exception:
            logger.exception("Incident saved, but Hindsight retention failed.")

        return {
            "message": "Incident analyzed",
            "incident": saved,
            "similar_memories": memories,
            "ai_analysis": ai_result,
            "memory_saved": memory_saved,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Incident analysis failed.")
        raise HTTPException(
            status_code=500,
            detail="Incident analysis failed. Check backend logs for details.",
        )


@app.get("/incidents")
async def get_incidents():
    try:
        client = require_supabase()
        result = await run_in_threadpool(
            lambda: (
                client.table("incidents")
                .select("*")
                .order("created_at", desc=True)
                .execute()
            )
        )
        return {"incidents": result.data or []}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Could not retrieve incidents.")
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve incidents. Check the table and backend logs.",
        )


@app.get("/incidents/{incident_id}")
async def get_one_incident(incident_id: str):
    try:
        incident = await find_incident(incident_id)
        if not incident:
            raise HTTPException(status_code=404, detail="Incident not found")
        return incident
    except HTTPException:
        raise
    except Exception:
        logger.exception("Could not retrieve incident.")
        raise HTTPException(status_code=500, detail="Could not retrieve incident.")


@app.post("/feedback")
async def submit_feedback(feedback: FeedbackInput):
    try:
        client = require_supabase()
        incident = await find_incident(feedback.incident_id)
        if not incident:
            raise HTTPException(status_code=404, detail="Incident not found")

        updated = await run_in_threadpool(
            lambda: (
                client.table("incidents")
                .update(
                    {
                        "solution_outcome": feedback.outcome,
                        "feedback_comment": feedback.comment,
                        "status": (
                            "resolved"
                            if feedback.outcome == "successful"
                            else "open"
                        ),
                    }
                )
                .eq("id", feedback.incident_id)
                .execute()
            )
        )

        memory_content = f"""
Incident: {incident.get('title', '')}
Description: {incident.get('description', '')}
AI recommendation: {incident.get('ai_recommendation', '')}

Engineer-reported outcome: {feedback.outcome}
Engineer comment: {feedback.comment}

This is an engineer-reported outcome, not an independently verified guarantee.
"""
        memory_saved = False
        try:
            await retain_memory(memory_content)
            memory_saved = True
        except Exception:
            logger.exception("Feedback saved, but Hindsight retention failed.")

        return {
            "message": "Feedback processed",
            "updated_incident": updated.data[0] if updated.data else None,
            "memory_saved": memory_saved,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Feedback submission failed.")
        raise HTTPException(
            status_code=500,
            detail="Feedback submission failed. Check backend logs.",
        )


@app.get("/memory/search")
async def search_memory(query: str = Query(min_length=1, max_length=8000)):
    try:
        return {"query": query, "memories": await recall_memories(query)}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Memory search failed.")
        raise HTTPException(status_code=500, detail="Memory search failed.")


@app.post("/copilot/ask")
async def ask_copilot(question: CopilotQuestion):
    try:
        answer = await reflect_memory(question.question)
        return {"question": question.question, "answer": answer}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Copilot request failed.")
        raise HTTPException(status_code=500, detail="Copilot request failed.")
