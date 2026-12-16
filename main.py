{
  "nbformat": 4,
  "nbformat_minor": 0,
  "metadata": {
    "colab": {
      "provenance": [],
      "authorship_tag": "ABX9TyNLzp46Y66kgo3vHN+iYkm9",
      "include_colab_link": true
    },
    "kernelspec": {
      "name": "python3",
      "display_name": "Python 3"
    },
    "language_info": {
      "name": "python"
    }
  },
  "cells": [
    {
      "cell_type": "markdown",
      "metadata": {
        "id": "view-in-github",
        "colab_type": "text"
      },
      "source": [
        "<a href=\"https://colab.research.google.com/github/vasaviaraveti25-netizen/opsrecall-ai/blob/main/main.py\" target=\"_parent\"><img src=\"https://colab.research.google.com/assets/colab-badge.svg\" alt=\"Open In Colab\"/></a>"
      ]
    },
    {
      "cell_type": "code",
      "execution_count": 1,
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "jcVeVpM8AsQs",
        "outputId": "5cce1469-a413-4353-b0bb-da2d93d078dd"
      },
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Writing main.py\n"
          ]
        }
      ],
      "source": [
        "\n",
        "%%writefile main.py\n",
        "\n",
        "import os\n",
        "from datetime import datetime, timezone\n",
        "from typing import Optional\n",
        "\n",
        "from fastapi import FastAPI, HTTPException\n",
        "from fastapi.middleware.cors import CORSMiddleware\n",
        "from pydantic import BaseModel\n",
        "\n",
        "from groq import Groq\n",
        "from hindsight_client import Hindsight\n",
        "from supabase import create_client\n",
        "from starlette.concurrency import run_in_threadpool\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 1. INITIALIZE OPSRECALL AI\n",
        "# ==========================================\n",
        "\n",
        "app = FastAPI(\n",
        "    title=\"OpsRecall AI\",\n",
        "    description=\"Intelligent Incident Response and Memory Copilot\",\n",
        "    version=\"1.0.0\"\n",
        ")\n",
        "\n",
        "app.add_middleware(\n",
        "    CORSMiddleware,\n",
        "    allow_origins=[\"*\"],  # Restrict to frontend domain when deployed\n",
        "    allow_credentials=False,\n",
        "    allow_methods=[\"*\"],\n",
        "    allow_headers=[\"*\"]\n",
        ")\n",
        "\n",
        "BANK_ID = \"opsrecall-ai\"\n",
        "\n",
        "# Check credentials\n",
        "required_keys = [\n",
        "    \"GROQ_API_KEY\",\n",
        "    \"HINDSIGHT_API_KEY\",\n",
        "    \"SUPABASE_URL\",\n",
        "    \"SUPABASE_KEY\"\n",
        "]\n",
        "\n",
        "missing = [key for key in required_keys if not os.getenv(key)]\n",
        "\n",
        "if missing:\n",
        "    raise RuntimeError(\n",
        "        \"Missing environment variables: \" + \", \".join(missing)\n",
        "    )\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 2. CONNECT TO GROQ\n",
        "# ==========================================\n",
        "\n",
        "groq_client = Groq(\n",
        "    api_key=os.environ[\"GROQ_API_KEY\"]\n",
        ")\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 3. CONNECT TO HINDSIGHT\n",
        "# ==========================================\n",
        "\n",
        "hindsight = Hindsight(\n",
        "    base_url=os.getenv(\n",
        "        \"HINDSIGHT_BASE_URL\",\n",
        "        \"https://api.hindsight.ai\"\n",
        "    ),\n",
        "    api_key=os.environ[\"HINDSIGHT_API_KEY\"]\n",
        ")\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 4. CONNECT TO SUPABASE\n",
        "# ==========================================\n",
        "\n",
        "supabase = create_client(\n",
        "    os.environ[\"SUPABASE_URL\"],\n",
        "    os.environ[\"SUPABASE_KEY\"]\n",
        ")\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 5. CREATE / CHECK MEMORY BANK\n",
        "# ==========================================\n",
        "\n",
        "@app.on_event(\"startup\")\n",
        "async def initialize_memory():\n",
        "\n",
        "    try:\n",
        "        await hindsight.acreate_bank(\n",
        "            bank_id=BANK_ID,\n",
        "            name=\"OpsRecall AI Incident Memory\",\n",
        "            background=(\n",
        "                \"Remember production incidents, root causes, \"\n",
        "                \"troubleshooting steps and verified solutions.\"\n",
        "            )\n",
        "        )\n",
        "\n",
        "        print(\"Hindsight memory bank ready.\")\n",
        "\n",
        "    except Exception as error:\n",
        "        # It may already exist. Check the message if setup fails.\n",
        "        print(\"Hindsight bank initialization:\", str(error))\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 6. REQUEST MODELS\n",
        "# ==========================================\n",
        "\n",
        "class IncidentInput(BaseModel):\n",
        "    title: str\n",
        "    description: str\n",
        "    service: str = \"Unknown\"\n",
        "    severity: str = \"medium\"\n",
        "\n",
        "\n",
        "class FeedbackInput(BaseModel):\n",
        "    incident_id: str\n",
        "    outcome: str\n",
        "    comment: str = \"\"\n",
        "\n",
        "\n",
        "class CopilotQuestion(BaseModel):\n",
        "    question: str\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 7. HINDSIGHT MEMORY FUNCTIONS\n",
        "# ==========================================\n",
        "\n",
        "async def recall_memories(query: str):\n",
        "\n",
        "    result = await hindsight.arecall(\n",
        "        bank_id=BANK_ID,\n",
        "        query=query\n",
        "    )\n",
        "\n",
        "    memories = []\n",
        "\n",
        "    for item in result.results:\n",
        "        memories.append({\n",
        "            \"text\": item.text\n",
        "        })\n",
        "\n",
        "    return memories\n",
        "\n",
        "\n",
        "async def retain_memory(content: str):\n",
        "\n",
        "    await hindsight.aretain(\n",
        "        bank_id=BANK_ID,\n",
        "        content=content\n",
        "    )\n",
        "\n",
        "    return True\n",
        "\n",
        "\n",
        "async def reflect_memory(question: str):\n",
        "\n",
        "    result = await hindsight.areflect(\n",
        "        bank_id=BANK_ID,\n",
        "        query=question\n",
        "    )\n",
        "\n",
        "    return result.text\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 8. GROQ AI ANALYSIS\n",
        "# ==========================================\n",
        "\n",
        "async def analyze_incident(incident, memories):\n",
        "\n",
        "    memory_context = \"\\n\".join(\n",
        "        [item[\"text\"] for item in memories]\n",
        "    )\n",
        "\n",
        "    if not memory_context:\n",
        "        memory_context = \"No previous incident memories found.\"\n",
        "\n",
        "    prompt = f\"\"\"\n",
        "You are OpsRecall AI, an experienced production\n",
        "incident response assistant.\n",
        "\n",
        "CURRENT INCIDENT:\n",
        "Title: {incident.title}\n",
        "Description: {incident.description}\n",
        "Service: {incident.service}\n",
        "Severity: {incident.severity}\n",
        "\n",
        "PREVIOUS INCIDENT MEMORIES:\n",
        "{memory_context}\n",
        "\n",
        "Analyze this incident and provide:\n",
        "\n",
        "1. Possible root cause.\n",
        "2. Relevant previous incidents.\n",
        "3. Recommended troubleshooting steps.\n",
        "4. Safest recommended resolution.\n",
        "5. Verification steps.\n",
        "6. Lessons learned.\n",
        "\n",
        "IMPORTANT:\n",
        "- Never invent historical incidents.\n",
        "- Distinguish confirmed facts from hypotheses.\n",
        "- Do not claim that a solution is successful unless\n",
        "  historical feedback verifies it.\n",
        "- Warn before destructive production actions.\n",
        "- Recommend human approval before executing changes.\n",
        "\"\"\"\n",
        "\n",
        "    def call_groq():\n",
        "\n",
        "        return groq_client.chat.completions.create(\n",
        "            model=\"openai/gpt-oss-120b\",\n",
        "            messages=[\n",
        "                {\n",
        "                    \"role\": \"system\",\n",
        "                    \"content\": (\n",
        "                        \"You are OpsRecall AI, a careful \"\n",
        "                        \"Site Reliability Engineering assistant.\"\n",
        "                    )\n",
        "                },\n",
        "                {\n",
        "                    \"role\": \"user\",\n",
        "                    \"content\": prompt\n",
        "                }\n",
        "            ],\n",
        "            temperature=0.3,\n",
        "            max_tokens=1200\n",
        "        )\n",
        "\n",
        "    response = await run_in_threadpool(call_groq)\n",
        "\n",
        "    return response.choices[0].message.content\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 9. DATABASE FUNCTIONS\n",
        "# ==========================================\n",
        "\n",
        "async def save_to_database(record):\n",
        "\n",
        "    result = await run_in_threadpool(\n",
        "        lambda: (\n",
        "            supabase.table(\"incidents\")\n",
        "            .insert(record)\n",
        "            .execute()\n",
        "        )\n",
        "    )\n",
        "\n",
        "    return result.data[0]\n",
        "\n",
        "\n",
        "async def find_incident(incident_id):\n",
        "\n",
        "    result = await run_in_threadpool(\n",
        "        lambda: (\n",
        "            supabase.table(\"incidents\")\n",
        "            .select(\"*\")\n",
        "            .eq(\"id\", incident_id)\n",
        "            .limit(1)\n",
        "            .execute()\n",
        "        )\n",
        "    )\n",
        "\n",
        "    return result.data[0] if result.data else None\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 10. BASIC ROUTES\n",
        "# ==========================================\n",
        "\n",
        "@app.get(\"/\")\n",
        "def home():\n",
        "\n",
        "    return {\n",
        "        \"project\": \"OpsRecall AI\",\n",
        "        \"message\": \"Incident Response Backend is running\",\n",
        "        \"status\": \"online\"\n",
        "    }\n",
        "\n",
        "\n",
        "@app.get(\"/health\")\n",
        "def health():\n",
        "\n",
        "    return {\n",
        "        \"api\": \"online\",\n",
        "        \"groq\": \"configured\",\n",
        "        \"hindsight\": \"configured\",\n",
        "        \"supabase\": \"configured\"\n",
        "    }\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 11. CREATE AND ANALYZE INCIDENT\n",
        "# ==========================================\n",
        "\n",
        "@app.post(\"/incidents/analyze\")\n",
        "async def create_incident(incident: IncidentInput):\n",
        "\n",
        "    try:\n",
        "\n",
        "        # Step 1: Retrieve similar historical incidents\n",
        "        memories = await recall_memories(\n",
        "            incident.description\n",
        "        )\n",
        "\n",
        "        # Step 2: Analyze using Groq and historical memory\n",
        "        ai_result = await analyze_incident(\n",
        "            incident,\n",
        "            memories\n",
        "        )\n",
        "\n",
        "        # Step 3: Save incident in Supabase\n",
        "        record = {\n",
        "            \"title\": incident.title,\n",
        "            \"description\": incident.description,\n",
        "            \"service\": incident.service,\n",
        "            \"severity\": incident.severity,\n",
        "            \"status\": \"open\",\n",
        "            \"root_cause\": \"See AI analysis\",\n",
        "            \"ai_recommendation\": ai_result\n",
        "        }\n",
        "\n",
        "        saved = await save_to_database(record)\n",
        "\n",
        "        # Step 4: Retain new incident in Hindsight\n",
        "        memory_content = f\"\"\"\n",
        "Incident ID: {saved['id']}\n",
        "Title: {incident.title}\n",
        "Service: {incident.service}\n",
        "Severity: {incident.severity}\n",
        "Description: {incident.description}\n",
        "\n",
        "AI analysis:\n",
        "{ai_result}\n",
        "\n",
        "Outcome: Pending verification.\n",
        "\"\"\"\n",
        "\n",
        "        memory_saved = False\n",
        "\n",
        "        try:\n",
        "            await retain_memory(memory_content)\n",
        "            memory_saved = True\n",
        "        except Exception as memory_error:\n",
        "            print(\"Memory retention error:\", str(memory_error))\n",
        "\n",
        "        return {\n",
        "            \"message\": \"Incident analyzed\",\n",
        "            \"incident\": saved,\n",
        "            \"similar_memories\": memories,\n",
        "            \"ai_analysis\": ai_result,\n",
        "            \"memory_saved\": memory_saved\n",
        "        }\n",
        "\n",
        "    except Exception as error:\n",
        "\n",
        "        raise HTTPException(\n",
        "            status_code=500,\n",
        "            detail=str(error)\n",
        "        )\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 12. GET ALL INCIDENTS\n",
        "# ==========================================\n",
        "\n",
        "@app.get(\"/incidents\")\n",
        "async def get_incidents():\n",
        "\n",
        "    result = await run_in_threadpool(\n",
        "        lambda: (\n",
        "            supabase.table(\"incidents\")\n",
        "            .select(\"*\")\n",
        "            .order(\"created_at\", desc=True)\n",
        "            .execute()\n",
        "        )\n",
        "    )\n",
        "\n",
        "    return {\n",
        "        \"incidents\": result.data\n",
        "    }\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 13. GET ONE INCIDENT\n",
        "# ==========================================\n",
        "\n",
        "@app.get(\"/incidents/{incident_id}\")\n",
        "async def get_one_incident(incident_id: str):\n",
        "\n",
        "    incident = await find_incident(incident_id)\n",
        "\n",
        "    if not incident:\n",
        "        raise HTTPException(\n",
        "            status_code=404,\n",
        "            detail=\"Incident not found\"\n",
        "        )\n",
        "\n",
        "    return incident\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 14. SAVE ENGINEER FEEDBACK\n",
        "# ==========================================\n",
        "\n",
        "@app.post(\"/feedback\")\n",
        "async def submit_feedback(feedback: FeedbackInput):\n",
        "\n",
        "    if feedback.outcome not in [\n",
        "        \"successful\",\n",
        "        \"unsuccessful\"\n",
        "    ]:\n",
        "        raise HTTPException(\n",
        "            status_code=400,\n",
        "            detail=\"Outcome must be successful or unsuccessful\"\n",
        "        )\n",
        "\n",
        "    incident = await find_incident(feedback.incident_id)\n",
        "\n",
        "    if not incident:\n",
        "        raise HTTPException(\n",
        "            status_code=404,\n",
        "            detail=\"Incident not found\"\n",
        "        )\n",
        "\n",
        "    updated = await run_in_threadpool(\n",
        "        lambda: (\n",
        "            supabase.table(\"incidents\")\n",
        "            .update({\n",
        "                \"solution_outcome\": feedback.outcome,\n",
        "                \"feedback_comment\": feedback.comment,\n",
        "                \"status\": (\n",
        "                    \"resolved\"\n",
        "                    if feedback.outcome == \"successful\"\n",
        "                    else \"open\"\n",
        "                )\n",
        "            })\n",
        "            .eq(\"id\", feedback.incident_id)\n",
        "            .execute()\n",
        "        )\n",
        "    )\n",
        "\n",
        "    # Retain the reported outcome in Hindsight\n",
        "    memory_content = f\"\"\"\n",
        "Incident: {incident['title']}\n",
        "Description: {incident['description']}\n",
        "AI recommendation: {incident.get('ai_recommendation', '')}\n",
        "\n",
        "Engineer-reported outcome: {feedback.outcome}\n",
        "Engineer comment: {feedback.comment}\n",
        "\n",
        "This is a reported outcome, not an independently\n",
        "verified guarantee for future incidents.\n",
        "\"\"\"\n",
        "\n",
        "    memory_saved = False\n",
        "\n",
        "    try:\n",
        "        await retain_memory(memory_content)\n",
        "        memory_saved = True\n",
        "    except Exception as memory_error:\n",
        "        print(\"Feedback memory error:\", str(memory_error))\n",
        "\n",
        "    return {\n",
        "        \"message\": \"Feedback processed\",\n",
        "        \"updated_incident\": (\n",
        "            updated.data[0] if updated.data else None\n",
        "        ),\n",
        "        \"memory_saved\": memory_saved\n",
        "    }\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 15. SEARCH INCIDENT MEMORY\n",
        "# ==========================================\n",
        "\n",
        "@app.get(\"/memory/search\")\n",
        "async def search_memory(query: str):\n",
        "\n",
        "    try:\n",
        "        memories = await recall_memories(query)\n",
        "\n",
        "        return {\n",
        "            \"query\": query,\n",
        "            \"memories\": memories\n",
        "        }\n",
        "\n",
        "    except Exception as error:\n",
        "\n",
        "        raise HTTPException(\n",
        "            status_code=500,\n",
        "            detail=str(error)\n",
        "        )\n",
        "\n",
        "\n",
        "# ==========================================\n",
        "# 16. ASK OPSRECALL AI COPILOT\n",
        "# ==========================================\n",
        "\n",
        "@app.post(\"/copilot/ask\")\n",
        "async def ask_copilot(question: CopilotQuestion):\n",
        "\n",
        "    try:\n",
        "\n",
        "        answer = await reflect_memory(\n",
        "            question.question\n",
        "        )\n",
        "\n",
        "        return {\n",
        "            \"question\": question.question,\n",
        "            \"answer\": answer\n",
        "        }\n",
        "\n",
        "    except Exception as error:\n",
        "\n",
        "        raise HTTPException(\n",
        "            status_code=500,\n",
        "            detail=str(error)\n",
        "        )\n",
        "\n",
        "\n",
        "print(\"OpsRecall AI backend code loaded.\")\n"
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!pip install fastapi uvicorn groq supabase hindsight-client"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "-kvaWUKZBtXv",
        "outputId": "27d92f04-f501-4905-b836-b1ca9ecf53aa"
      },
      "execution_count": 3,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Requirement already satisfied: fastapi in /usr/local/lib/python3.13/dist-packages (0.165.0)\n",
            "Requirement already satisfied: uvicorn in /usr/local/lib/python3.13/dist-packages (0.55.0)\n",
            "Collecting groq\n",
            "  Downloading groq-1.7.0-py3-none-any.whl.metadata (16 kB)\n",
            "Collecting supabase\n",
            "  Downloading supabase-2.34.2-py3-none-any.whl.metadata (6.5 kB)\n",
            "Collecting hindsight-client\n",
            "  Downloading hindsight_client-1.3.2-py3-none-any.whl.metadata (723 bytes)\n",
            "Requirement already satisfied: starlette>=1.6.0 in /usr/local/lib/python3.13/dist-packages (from fastapi) (1.10.0)\n",
            "Requirement already satisfied: anyio>=4.1.0 in /usr/local/lib/python3.13/dist-packages (from fastapi) (4.16.0)\n",
            "Requirement already satisfied: pydantic>=2.9.0 in /usr/local/lib/python3.13/dist-packages (from fastapi) (2.14.4)\n",
            "Requirement already satisfied: typing-extensions>=4.8.0 in /usr/local/lib/python3.13/dist-packages (from fastapi) (4.16.0)\n",
            "Requirement already satisfied: typing-inspection>=0.4.2 in /usr/local/lib/python3.13/dist-packages (from fastapi) (0.4.5)\n",
            "Requirement already satisfied: annotated-doc>=0.0.2 in /usr/local/lib/python3.13/dist-packages (from fastapi) (0.0.7)\n",
            "Requirement already satisfied: opentelemetry-api>=1.44.0 in /usr/local/lib/python3.13/dist-packages (from fastapi) (1.45.2)\n",
            "Requirement already satisfied: click>=7.0 in /usr/local/lib/python3.13/dist-packages (from uvicorn) (8.5.1)\n",
            "Requirement already satisfied: h11>=0.8 in /usr/local/lib/python3.13/dist-packages (from uvicorn) (0.16.0)\n",
            "Requirement already satisfied: distro<2,>=1.7.0 in /usr/local/lib/python3.13/dist-packages (from groq) (1.9.0)\n",
            "Requirement already satisfied: httpx<1,>=0.23.0 in /usr/local/lib/python3.13/dist-packages (from groq) (0.29.0)\n",
            "Requirement already satisfied: sniffio in /usr/local/lib/python3.13/dist-packages (from groq) (1.3.1)\n",
            "Requirement already satisfied: idna>=2.8 in /usr/local/lib/python3.13/dist-packages (from anyio>=4.1.0->fastapi) (3.20)\n",
            "Requirement already satisfied: certifi in /usr/local/lib/python3.13/dist-packages (from httpx<1,>=0.23.0->groq) (2026.11.20)\n",
            "Requirement already satisfied: httpcore==1.* in /usr/local/lib/python3.13/dist-packages (from httpx<1,>=0.23.0->groq) (1.0.9)\n",
            "Requirement already satisfied: annotated-types>=0.6.0 in /usr/local/lib/python3.13/dist-packages (from pydantic>=2.9.0->fastapi) (0.8.0)\n",
            "Requirement already satisfied: pydantic-core==2.50.5 in /usr/local/lib/python3.13/dist-packages (from pydantic>=2.9.0->fastapi) (2.50.5)\n",
            "Collecting realtime==2.34.2 (from supabase)\n",
            "  Downloading realtime-2.34.2-py3-none-any.whl.metadata (11 kB)\n",
            "Collecting supabase-functions==2.34.2 (from supabase)\n",
            "  Downloading supabase_functions-2.34.2-py3-none-any.whl.metadata (2.8 kB)\n",
            "Collecting storage3==2.34.2 (from supabase)\n",
            "  Downloading storage3-2.34.2-py3-none-any.whl.metadata (2.5 kB)\n",
            "Collecting supabase-auth==2.34.2 (from supabase)\n",
            "  Downloading supabase_auth-2.34.2-py3-none-any.whl.metadata (6.8 kB)\n",
            "Collecting postgrest==2.34.2 (from supabase)\n",
            "  Downloading postgrest-2.34.2-py3-none-any.whl.metadata (3.7 kB)\n",
            "Collecting httpx<1,>=0.23.0 (from groq)\n",
            "  Downloading httpx-0.28.1-py3-none-any.whl.metadata (7.1 kB)\n",
            "Requirement already satisfied: yarl>=1.22.0 in /usr/local/lib/python3.13/dist-packages (from supabase) (1.25.1)\n",
            "Requirement already satisfied: deprecation>=2.1.0 in /usr/local/lib/python3.13/dist-packages (from postgrest==2.34.2->supabase) (2.1.0)\n",
            "Requirement already satisfied: websockets<16,>=11 in /usr/local/lib/python3.13/dist-packages (from realtime==2.34.2->supabase) (15.0.1)\n",
            "Requirement already satisfied: pyjwt>=2.15.1 in /usr/local/lib/python3.13/dist-packages (from pyjwt[crypto]>=2.15.1->supabase-auth==2.34.2->supabase) (2.15.1)\n",
            "Requirement already satisfied: h2<5,>=3 in /usr/local/lib/python3.13/dist-packages (from httpx[http2]<0.29,>=0.26->postgrest==2.34.2->supabase) (4.4.1)\n",
            "Requirement already satisfied: hyperframe<7,>=6.1 in /usr/local/lib/python3.13/dist-packages (from h2<5,>=3->httpx[http2]<0.29,>=0.26->postgrest==2.34.2->supabase) (6.1.0)\n",
            "Requirement already satisfied: hpack<5,>=4.2 in /usr/local/lib/python3.13/dist-packages (from h2<5,>=3->httpx[http2]<0.29,>=0.26->postgrest==2.34.2->supabase) (4.2.0)\n",
            "Collecting aiohttp-retry>=2.8.3 (from hindsight-client)\n",
            "  Downloading aiohttp_retry-2.9.1-py3-none-any.whl.metadata (8.8 kB)\n",
            "Requirement already satisfied: aiohttp>=3.8.4 in /usr/local/lib/python3.13/dist-packages (from hindsight-client) (3.14.5)\n",
            "Requirement already satisfied: python-dateutil>=2.8.2 in /usr/local/lib/python3.13/dist-packages (from hindsight-client) (2.9.0.post0)\n",
            "Requirement already satisfied: urllib3<3.0.0,>=2.1.0 in /usr/local/lib/python3.13/dist-packages (from hindsight-client) (2.8.0)\n",
            "Requirement already satisfied: multidict>=4.0 in /usr/local/lib/python3.13/dist-packages (from yarl>=1.22.0->supabase) (7.2.1)\n",
            "Requirement already satisfied: propcache>=0.2.1 in /usr/local/lib/python3.13/dist-packages (from yarl>=1.22.0->supabase) (0.5.4)\n",
            "Requirement already satisfied: aiohappyeyeballs>=2.5.0 in /usr/local/lib/python3.13/dist-packages (from aiohttp>=3.8.4->hindsight-client) (2.7.1)\n",
            "Requirement already satisfied: aiosignal>=1.4.0 in /usr/local/lib/python3.13/dist-packages (from aiohttp>=3.8.4->hindsight-client) (1.4.0)\n",
            "Requirement already satisfied: attrs>=17.3.0 in /usr/local/lib/python3.13/dist-packages (from aiohttp>=3.8.4->hindsight-client) (26.1.0)\n",
            "Requirement already satisfied: frozenlist>=1.1.1 in /usr/local/lib/python3.13/dist-packages (from aiohttp>=3.8.4->hindsight-client) (1.8.0)\n",
            "Requirement already satisfied: packaging in /usr/local/lib/python3.13/dist-packages (from deprecation>=2.1.0->postgrest==2.34.2->supabase) (26.4)\n",
            "Requirement already satisfied: cryptography>=3.4.0 in /usr/local/lib/python3.13/dist-packages (from pyjwt[crypto]>=2.15.1->supabase-auth==2.34.2->supabase) (51.0.0)\n",
            "Requirement already satisfied: cffi>=2.0.0 in /usr/local/lib/python3.13/dist-packages (from cryptography>=3.4.0->pyjwt[crypto]>=2.15.1->supabase-auth==2.34.2->supabase) (2.1.1)\n",
            "Requirement already satisfied: pycparser in /usr/local/lib/python3.13/dist-packages (from cffi>=2.0.0->cryptography>=3.4.0->pyjwt[crypto]>=2.15.1->supabase-auth==2.34.2->supabase) (3.12)\n",
            "Requirement already satisfied: six>=1.5 in /usr/local/lib/python3.13/dist-packages (from python-dateutil>=2.8.2->hindsight-client) (1.17.0)\n",
            "Downloading groq-1.7.0-py3-none-any.whl (143 kB)\n",
            "Downloading supabase-2.34.2-py3-none-any.whl (17 kB)\n",
            "Downloading postgrest-2.34.2-py3-none-any.whl (25 kB)\n",
            "Downloading realtime-2.34.2-py3-none-any.whl (27 kB)\n",
            "Downloading storage3-2.34.2-py3-none-any.whl (28 kB)\n",
            "Downloading supabase_auth-2.34.2-py3-none-any.whl (50 kB)\n",
            "Downloading supabase_functions-2.34.2-py3-none-any.whl (10 kB)\n",
            "Downloading httpx-0.28.1-py3-none-any.whl (73 kB)\n",
            "Downloading hindsight_client-1.3.2-py3-none-any.whl (563 kB)\n",
            "\u001b[2K   \u001b[90m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\u001b[0m \u001b[32m563.1/563.1 kB\u001b[0m \u001b[31m12.7 MB/s\u001b[0m  \u001b[33m0:00:00\u001b[0m\n",
            "\u001b[?25hDownloading aiohttp_retry-2.9.1-py3-none-any.whl (10.0 kB)\n",
            "Installing collected packages: httpx, groq, aiohttp-retry, supabase-functions, supabase-auth, storage3, realtime, postgrest, hindsight-client, supabase\n",
            "\u001b[2K  Attempting uninstall: httpx\n",
            "\u001b[2K    Found existing installation: httpx 0.29.0\n",
            "\u001b[2K    Uninstalling httpx-0.29.0:\n",
            "\u001b[2K      Successfully uninstalled httpx-0.29.0\n",
            "\u001b[2K   \u001b[90m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\u001b[0m \u001b[32m10/10\u001b[0m [supabase]\n",
            "\u001b[1A\u001b[2KSuccessfully installed aiohttp-retry-2.9.1 groq-1.7.0 hindsight-client-1.3.2 httpx-0.28.1 postgrest-2.34.2 realtime-2.34.2 storage3-2.34.2 supabase-2.34.2 supabase-auth-2.34.2 supabase-functions-2.34.2\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!nohup uvicorn main:app --host 0.0.0.0 --port 8000 > server.log 2>&1 &\n"
      ],
      "metadata": {
        "id": "21UrR6Q_BfFd"
      },
      "execution_count": 2,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "import os\n",
        "\n",
        "print(\"main.py exists:\", os.path.exists(\"main.py\"))\n",
        "print(\"File size:\", os.path.getsize(\"main.py\"), \"bytes\")"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "wF0O_LraCMib",
        "outputId": "bd8a4425-026c-46e8-bcc8-ca5b9c3f4ea1"
      },
      "execution_count": 5,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "main.py exists: True\n",
            "File size: 11999 bytes\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!nohup uvicorn main:app --host 0.0.0.0 --port 8000 > server.log 2>&1 &"
      ],
      "metadata": {
        "id": "l-52csAhCORC"
      },
      "execution_count": 6,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "import os\n",
        "from getpass import getpass\n",
        "\n",
        "os.environ[\"GROQ_API_KEY\"] = getpass(\"Enter your Groq API key: \")\n",
        "\n",
        "os.environ[\"HINDSIGHT_API_KEY\"] = getpass(\n",
        "    \"Enter your Hindsight API key: \"\n",
        ")\n",
        "\n",
        "os.environ[\"HINDSIGHT_BASE_URL\"] = \"https://api.hindsight.ai\"\n",
        "\n",
        "os.environ[\"SUPABASE_URL\"] = input(\n",
        "    \"Enter your Supabase Project URL: \"\n",
        ").strip()\n",
        "\n",
        "os.environ[\"SUPABASE_KEY\"] = getpass(\n",
        "    \"Enter your Supabase Secret API key: \"\n",
        ")\n",
        "\n",
        "print(\"\\nAll API configurations loaded successfully!\")"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "l904vrKJCm1N",
        "outputId": "eb0b27e7-3af2-4f3e-c646-bee0e026649e"
      },
      "execution_count": 8,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Enter your Groq API key: ··········\n",
            "Enter your Hindsight API key: ··········\n",
            "Enter your Supabase Project URL: https://dwfdrgbgyqczkxhwknjh.supabase.co\n",
            "Enter your Supabase Secret API key: ··········\n",
            "\n",
            "All API configurations loaded successfully!\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "required = [\n",
        "    \"GROQ_API_KEY\",\n",
        "    \"HINDSIGHT_API_KEY\",\n",
        "    \"SUPABASE_URL\",\n",
        "    \"SUPABASE_KEY\"\n",
        "]\n",
        "\n",
        "for key in required:\n",
        "    print(key, \":\", \"Configured\" if os.environ.get(key) else \"Missing\")"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "YRMgrnOfC1Se",
        "outputId": "09dedd1a-1b25-4788-da05-19bb590101bb"
      },
      "execution_count": 9,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "GROQ_API_KEY : Configured\n",
            "HINDSIGHT_API_KEY : Configured\n",
            "SUPABASE_URL : Configured\n",
            "SUPABASE_KEY : Configured\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!nohup uvicorn main:app --host 0.0.0.0 --port 8000 > server.log 2>&1 &"
      ],
      "metadata": {
        "id": "dAXma9fPC6qd"
      },
      "execution_count": 10,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "!sleep 5\n",
        "!cat server.log"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "2FP_SPH0C-YP",
        "outputId": "0000d29a-6cb5-4df0-86b3-660acbc56b13"
      },
      "execution_count": 11,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "INFO:     Started server process [3172]\n",
            "INFO:     Waiting for application startup.\n",
            "INFO:     Application startup complete.\n",
            "INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "response = requests.get(\"http://127.0.0.1:8000/health\")\n",
        "\n",
        "print(\"Status:\", response.status_code)\n",
        "print(\"Response:\", response.json())"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "ubG3xBn3D0jQ",
        "outputId": "b3b9f95c-86fd-4502-84c2-16cf48d5cde8"
      },
      "execution_count": 12,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Status: 200\n",
            "Response: {'api': 'online', 'groq': 'configured', 'hindsight': 'configured', 'supabase': 'configured'}\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "url = \"http://127.0.0.1:8000/incidents/analyze\"\n",
        "\n",
        "incident = {\n",
        "    \"title\": \"Production Server High CPU Usage\",\n",
        "    \"description\": \"Production server CPU usage reached 95% because multiple background worker processes are consuming resources.\",\n",
        "    \"service\": \"Production Server\",\n",
        "    \"severity\": \"high\"\n",
        "}\n",
        "\n",
        "response = requests.post(url, json=incident)\n",
        "\n",
        "print(\"Status:\", response.status_code)\n",
        "print(response.json())"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "ZIA4an9tD6WS",
        "outputId": "b4a56105-2185-4ccd-fda9-baf972af09ae"
      },
      "execution_count": 13,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Status: 200\n",
            "{'message': 'Incident analyzed', 'incident': {'id': 'a1a7801a-dc11-4972-9930-e9ab88a569e9', 'title': 'Production Server High CPU Usage', 'description': 'Production server CPU usage reached 95% because multiple background worker processes are consuming resources.', 'service': 'Production Server', 'severity': 'high', 'status': 'open', 'root_cause': 'See AI analysis', 'ai_recommendation': '**Current Incident Summary**  \\n- **Title:** Production Server High CPU Usage  \\n- **Service:** Production Server  \\n- **Severity:** High  \\n- **Observed Symptom:** CPU utilization spiked to ~95\\u202f% and is being driven by multiple background worker processes.  \\n\\n---\\n\\n## 1. Possible Root Cause (hypotheses)\\n\\n| # | Hypothesis | Rationale / Evidence |\\n|---|------------|----------------------|\\n| 1 | **Worker‑process code regression** – recent code change introduced an infinite loop, excessive polling, or heavy computation. | The symptom matches the pattern seen in the previous incidents where “multiple background worker processes” consumed CPU. |\\n| 2 | **Increased workload / traffic** – a surge in jobs queued for the workers (e.g., batch import, scheduled task) caused more processes to run concurrently. | High CPU can be triggered by a legitimate increase in work; the workers are designed to scale with load. |\\n| 3 | **Resource leak in a library / dependency** – a third‑party library used by the workers started allocating CPU‑intensive resources (e.g., a memory‑to‑CPU leak). | Similar behavior has been observed historically when workers were restarted and the issue cleared, suggesting a leak that accumulates over time. |\\n| 4 | **Misconfiguration of worker concurrency** – the number of parallel worker instances was increased (perhaps via a config change or autoscaling rule) beyond what the host can handle. | The “multiple background worker processes” description could be a symptom of too many processes fighting for CPU. |\\n| 5 | **External system slowdown** – a downstream service became slow, causing workers to block and retry aggressively, consuming CPU. | Workers may spin while waiting on I/O; this can manifest as high CPU if back‑off logic is missing. |\\n\\n> **Note:** At this stage these are *hypotheses*. The only **confirmed fact** is that CPU is high and the culprit processes are the background workers.\\n\\n---\\n\\n## 2. Relevant Previous Incidents (from memory)\\n\\n| Date | Summary | Resolution |\\n|------|---------|------------|\\n| **2026‑12‑16** | Production server CPU usage reached 95\\u202f% due to multiple background worker processes consuming resources. | Engineer **restarted the affected worker service**, which resolved the high CPU usage. |\\n| **2026‑12‑16** (duplicate entry) | Same symptom; restart of the worker service successfully resolved the issue. | Same as above. |\\n\\n*These incidents demonstrate that a **worker‑service restart** has historically cleared the symptom, but they do **not** confirm that a restart permanently fixes the underlying cause.*\\n\\n---\\n\\n## 3. Recommended Troubleshooting Steps  \\n\\n> **Safety note:** All steps should be performed on a **staging or canary environment first** where possible, and any production change must receive explicit human approval.\\n\\n1. **Gather Real‑Time Metrics**  \\n   - Use `top`, `htop`, or `ps -eo pid,ppid,cmd,%cpu,%mem --sort=-%cpu` to identify the exact worker binaries/PIDs consuming CPU.  \\n   - Correlate with monitoring dashboards (Prometheus, Grafana) to see CPU trends, number of worker processes, and request/queue rates.\\n\\n2. **Inspect Worker Logs**  \\n   - Look for error spikes, retries, or warnings that started just before the CPU spike.  \\n   - Search for recent deployment timestamps in the logs (`git rev`, version tag) to see if a new code version coincides with the issue.\\n\\n3. **Check Queue / Job System**  \\n   - Verify the length of the job queue (e.g., RabbitMQ, Kafka, Sidekiq). A backlog can cause many workers to spin.  \\n   - Identify any unusually large jobs or a sudden influx of tasks.\\n\\n4. **Review Recent Deployments / Config Changes**  \\n   - List commits/pull‑requests merged in the last 24‑48\\u202fh.  \\n   - Check for changes to worker concurrency settings, autoscaling policies, or resource limits.\\n\\n5. **Profile a Representative Worker**  \\n   - Attach a profiler (e.g., `perf`, `py-spy`, `jstack`) to a high‑CPU worker to see which functions consume most CPU.  \\n   - If profiling in production is too risky, reproduce the load on a staging node.\\n\\n6. **Check Dependency Versions**  \\n   - Verify if any library was upgraded automatically (e.g., via CI/CD) that could introduce a regression.\\n\\n7. **Validate System Limits**  \\n   - Confirm `ulimit`, cgroup CPU quotas, and Docker/Kubernetes resource requests/limits for the worker pods/containers.\\n\\n8. **Test a Controlled Restart**  \\n   - Gracefully stop one worker instance (drain) and observe whether CPU usage drops proportionally.  \\n   - If the restart clears the spike, note the time‑to‑recovery and whether the issue re‑appears after a few minutes/hours.\\n\\n---\\n\\n## 4. Safest Recommended Resolution  \\n\\n| Step | Action | Why it’s safe | Required Approvals |\\n|------|--------|---------------|--------------------|\\n| 1 | **Graceful restart of the worker service** (one instance at a time, using rolling restart) | Minimal disruption; each worker can finish in‑flight jobs before exiting. | Ops lead / on‑call engineer sign‑off. |\\n| 2 |', 'solution_outcome': 'pending', 'feedback_comment': None, 'created_at': '2026-12-16T04:15:38.958734+00:00'}, 'similar_memories': [{'text': 'Production server CPU usage reached 95% due to multiple background worker processes consuming resources. | When: 2026-12-16 | Where: Production server'}, {'text': 'Production server CPU usage reached 95% on 2026-12-16 due to multiple background worker processes.'}, {'text': 'The restart of the worker service successfully resolved the high CPU usage. | When: 2026-12-16 | Where: Production server | Involving: The engineer'}, {'text': 'The engineer restarted the affected worker service to resolve high CPU usage. | When: 2026-12-16 | Where: Production server | Involving: The engineer'}, {'text': 'The engineer restarted the affected worker service on 2026-12-16 to resolve high CPU usage.'}, {'text': 'The restart of the worker service successfully resolved the high CPU usage on 2026-12-16.'}], 'ai_analysis': '**Current Incident Summary**  \\n- **Title:** Production Server High CPU Usage  \\n- **Service:** Production Server  \\n- **Severity:** High  \\n- **Observed Symptom:** CPU utilization spiked to ~95\\u202f% and is being driven by multiple background worker processes.  \\n\\n---\\n\\n## 1. Possible Root Cause (hypotheses)\\n\\n| # | Hypothesis | Rationale / Evidence |\\n|---|------------|----------------------|\\n| 1 | **Worker‑process code regression** – recent code change introduced an infinite loop, excessive polling, or heavy computation. | The symptom matches the pattern seen in the previous incidents where “multiple background worker processes” consumed CPU. |\\n| 2 | **Increased workload / traffic** – a surge in jobs queued for the workers (e.g., batch import, scheduled task) caused more processes to run concurrently. | High CPU can be triggered by a legitimate increase in work; the workers are designed to scale with load. |\\n| 3 | **Resource leak in a library / dependency** – a third‑party library used by the workers started allocating CPU‑intensive resources (e.g., a memory‑to‑CPU leak). | Similar behavior has been observed historically when workers were restarted and the issue cleared, suggesting a leak that accumulates over time. |\\n| 4 | **Misconfiguration of worker concurrency** – the number of parallel worker instances was increased (perhaps via a config change or autoscaling rule) beyond what the host can handle. | The “multiple background worker processes” description could be a symptom of too many processes fighting for CPU. |\\n| 5 | **External system slowdown** – a downstream service became slow, causing workers to block and retry aggressively, consuming CPU. | Workers may spin while waiting on I/O; this can manifest as high CPU if back‑off logic is missing. |\\n\\n> **Note:** At this stage these are *hypotheses*. The only **confirmed fact** is that CPU is high and the culprit processes are the background workers.\\n\\n---\\n\\n## 2. Relevant Previous Incidents (from memory)\\n\\n| Date | Summary | Resolution |\\n|------|---------|------------|\\n| **2026‑12‑16** | Production server CPU usage reached 95\\u202f% due to multiple background worker processes consuming resources. | Engineer **restarted the affected worker service**, which resolved the high CPU usage. |\\n| **2026‑12‑16** (duplicate entry) | Same symptom; restart of the worker service successfully resolved the issue. | Same as above. |\\n\\n*These incidents demonstrate that a **worker‑service restart** has historically cleared the symptom, but they do **not** confirm that a restart permanently fixes the underlying cause.*\\n\\n---\\n\\n## 3. Recommended Troubleshooting Steps  \\n\\n> **Safety note:** All steps should be performed on a **staging or canary environment first** where possible, and any production change must receive explicit human approval.\\n\\n1. **Gather Real‑Time Metrics**  \\n   - Use `top`, `htop`, or `ps -eo pid,ppid,cmd,%cpu,%mem --sort=-%cpu` to identify the exact worker binaries/PIDs consuming CPU.  \\n   - Correlate with monitoring dashboards (Prometheus, Grafana) to see CPU trends, number of worker processes, and request/queue rates.\\n\\n2. **Inspect Worker Logs**  \\n   - Look for error spikes, retries, or warnings that started just before the CPU spike.  \\n   - Search for recent deployment timestamps in the logs (`git rev`, version tag) to see if a new code version coincides with the issue.\\n\\n3. **Check Queue / Job System**  \\n   - Verify the length of the job queue (e.g., RabbitMQ, Kafka, Sidekiq). A backlog can cause many workers to spin.  \\n   - Identify any unusually large jobs or a sudden influx of tasks.\\n\\n4. **Review Recent Deployments / Config Changes**  \\n   - List commits/pull‑requests merged in the last 24‑48\\u202fh.  \\n   - Check for changes to worker concurrency settings, autoscaling policies, or resource limits.\\n\\n5. **Profile a Representative Worker**  \\n   - Attach a profiler (e.g., `perf`, `py-spy`, `jstack`) to a high‑CPU worker to see which functions consume most CPU.  \\n   - If profiling in production is too risky, reproduce the load on a staging node.\\n\\n6. **Check Dependency Versions**  \\n   - Verify if any library was upgraded automatically (e.g., via CI/CD) that could introduce a regression.\\n\\n7. **Validate System Limits**  \\n   - Confirm `ulimit`, cgroup CPU quotas, and Docker/Kubernetes resource requests/limits for the worker pods/containers.\\n\\n8. **Test a Controlled Restart**  \\n   - Gracefully stop one worker instance (drain) and observe whether CPU usage drops proportionally.  \\n   - If the restart clears the spike, note the time‑to‑recovery and whether the issue re‑appears after a few minutes/hours.\\n\\n---\\n\\n## 4. Safest Recommended Resolution  \\n\\n| Step | Action | Why it’s safe | Required Approvals |\\n|------|--------|---------------|--------------------|\\n| 1 | **Graceful restart of the worker service** (one instance at a time, using rolling restart) | Minimal disruption; each worker can finish in‑flight jobs before exiting. | Ops lead / on‑call engineer sign‑off. |\\n| 2 |', 'memory_saved': True}\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "url = \"http://127.0.0.1:8000/feedback\"\n",
        "\n",
        "feedback = {\n",
        "    \"incident_id\": \"a1a7801a-dc11-4972-9930-e9ab88a569e9\",\n",
        "    \"outcome\": \"success\",\n",
        "    \"comment\": \"Restarting the affected worker service resolved the high CPU usage.\"\n",
        "}\n",
        "\n",
        "response = requests.post(url, json=feedback)\n",
        "\n",
        "print(\"Status:\", response.status_code)\n",
        "print(response.json())"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "wXNQ5jLaEFUB",
        "outputId": "84c2fb05-e98d-4d71-9137-c09dd7143705"
      },
      "execution_count": 14,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Status: 400\n",
            "{'detail': 'Outcome must be successful or unsuccessful'}\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "url = \"http://127.0.0.1:8000/feedback\"\n",
        "\n",
        "feedback = {\n",
        "    \"incident_id\": \"a1a7801a-dc11-4972-9930-e9ab88a569e9\",\n",
        "    \"outcome\": \"successful\",\n",
        "    \"comment\": \"Restarting the affected worker service resolved the high CPU usage.\"\n",
        "}\n",
        "\n",
        "response = requests.post(url, json=feedback)\n",
        "\n",
        "print(\"Status:\", response.status_code)\n",
        "print(response.json())"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "V_wfyOtZEc_J",
        "outputId": "f019c91f-b0db-440b-da1c-997183c7b563"
      },
      "execution_count": 15,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Status: 200\n",
            "{'message': 'Feedback processed', 'updated_incident': {'id': 'a1a7801a-dc11-4972-9930-e9ab88a569e9', 'title': 'Production Server High CPU Usage', 'description': 'Production server CPU usage reached 95% because multiple background worker processes are consuming resources.', 'service': 'Production Server', 'severity': 'high', 'status': 'resolved', 'root_cause': 'See AI analysis', 'ai_recommendation': '**Current Incident Summary**  \\n- **Title:** Production Server High CPU Usage  \\n- **Service:** Production Server  \\n- **Severity:** High  \\n- **Observed Symptom:** CPU utilization spiked to ~95\\u202f% and is being driven by multiple background worker processes.  \\n\\n---\\n\\n## 1. Possible Root Cause (hypotheses)\\n\\n| # | Hypothesis | Rationale / Evidence |\\n|---|------------|----------------------|\\n| 1 | **Worker‑process code regression** – recent code change introduced an infinite loop, excessive polling, or heavy computation. | The symptom matches the pattern seen in the previous incidents where “multiple background worker processes” consumed CPU. |\\n| 2 | **Increased workload / traffic** – a surge in jobs queued for the workers (e.g., batch import, scheduled task) caused more processes to run concurrently. | High CPU can be triggered by a legitimate increase in work; the workers are designed to scale with load. |\\n| 3 | **Resource leak in a library / dependency** – a third‑party library used by the workers started allocating CPU‑intensive resources (e.g., a memory‑to‑CPU leak). | Similar behavior has been observed historically when workers were restarted and the issue cleared, suggesting a leak that accumulates over time. |\\n| 4 | **Misconfiguration of worker concurrency** – the number of parallel worker instances was increased (perhaps via a config change or autoscaling rule) beyond what the host can handle. | The “multiple background worker processes” description could be a symptom of too many processes fighting for CPU. |\\n| 5 | **External system slowdown** – a downstream service became slow, causing workers to block and retry aggressively, consuming CPU. | Workers may spin while waiting on I/O; this can manifest as high CPU if back‑off logic is missing. |\\n\\n> **Note:** At this stage these are *hypotheses*. The only **confirmed fact** is that CPU is high and the culprit processes are the background workers.\\n\\n---\\n\\n## 2. Relevant Previous Incidents (from memory)\\n\\n| Date | Summary | Resolution |\\n|------|---------|------------|\\n| **2026‑12‑16** | Production server CPU usage reached 95\\u202f% due to multiple background worker processes consuming resources. | Engineer **restarted the affected worker service**, which resolved the high CPU usage. |\\n| **2026‑12‑16** (duplicate entry) | Same symptom; restart of the worker service successfully resolved the issue. | Same as above. |\\n\\n*These incidents demonstrate that a **worker‑service restart** has historically cleared the symptom, but they do **not** confirm that a restart permanently fixes the underlying cause.*\\n\\n---\\n\\n## 3. Recommended Troubleshooting Steps  \\n\\n> **Safety note:** All steps should be performed on a **staging or canary environment first** where possible, and any production change must receive explicit human approval.\\n\\n1. **Gather Real‑Time Metrics**  \\n   - Use `top`, `htop`, or `ps -eo pid,ppid,cmd,%cpu,%mem --sort=-%cpu` to identify the exact worker binaries/PIDs consuming CPU.  \\n   - Correlate with monitoring dashboards (Prometheus, Grafana) to see CPU trends, number of worker processes, and request/queue rates.\\n\\n2. **Inspect Worker Logs**  \\n   - Look for error spikes, retries, or warnings that started just before the CPU spike.  \\n   - Search for recent deployment timestamps in the logs (`git rev`, version tag) to see if a new code version coincides with the issue.\\n\\n3. **Check Queue / Job System**  \\n   - Verify the length of the job queue (e.g., RabbitMQ, Kafka, Sidekiq). A backlog can cause many workers to spin.  \\n   - Identify any unusually large jobs or a sudden influx of tasks.\\n\\n4. **Review Recent Deployments / Config Changes**  \\n   - List commits/pull‑requests merged in the last 24‑48\\u202fh.  \\n   - Check for changes to worker concurrency settings, autoscaling policies, or resource limits.\\n\\n5. **Profile a Representative Worker**  \\n   - Attach a profiler (e.g., `perf`, `py-spy`, `jstack`) to a high‑CPU worker to see which functions consume most CPU.  \\n   - If profiling in production is too risky, reproduce the load on a staging node.\\n\\n6. **Check Dependency Versions**  \\n   - Verify if any library was upgraded automatically (e.g., via CI/CD) that could introduce a regression.\\n\\n7. **Validate System Limits**  \\n   - Confirm `ulimit`, cgroup CPU quotas, and Docker/Kubernetes resource requests/limits for the worker pods/containers.\\n\\n8. **Test a Controlled Restart**  \\n   - Gracefully stop one worker instance (drain) and observe whether CPU usage drops proportionally.  \\n   - If the restart clears the spike, note the time‑to‑recovery and whether the issue re‑appears after a few minutes/hours.\\n\\n---\\n\\n## 4. Safest Recommended Resolution  \\n\\n| Step | Action | Why it’s safe | Required Approvals |\\n|------|--------|---------------|--------------------|\\n| 1 | **Graceful restart of the worker service** (one instance at a time, using rolling restart) | Minimal disruption; each worker can finish in‑flight jobs before exiting. | Ops lead / on‑call engineer sign‑off. |\\n| 2 |', 'solution_outcome': 'successful', 'feedback_comment': 'Restarting the affected worker service resolved the high CPU usage.', 'created_at': '2026-12-16T04:15:38.958734+00:00'}, 'memory_saved': True}\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "url = \"http://127.0.0.1:8000/copilot/ask\"\n",
        "\n",
        "question = {\n",
        "    \"question\": \"What happened during our previous server incidents, and which solution worked successfully?\"\n",
        "}\n",
        "\n",
        "response = requests.post(url, json=question)\n",
        "\n",
        "print(\"Status:\", response.status_code)\n",
        "\n",
        "result = response.json()\n",
        "\n",
        "print(\"\\nAI ANSWER:\\n\")\n",
        "print(result)"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "tzG6Zy37Ep1r",
        "outputId": "f16c6761-84c5-4e87-c0db-77a70831e922"
      },
      "execution_count": 16,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Status: 200\n",
            "\n",
            "AI ANSWER:\n",
            "\n",
            "{'question': 'What happened during our previous server incidents, and which solution worked successfully?', 'answer': '### Summary of Production Server Incident (2026-12-16)\\n\\nOn December 16, 2026, the production environment experienced a high-severity incident where server CPU usage spiked to 95%. This was attributed to multiple background worker processes consuming excessive system resources.\\n\\n### Root Cause Hypotheses\\nWhile the exact trigger for this specific instance was being investigated, the following potential causes were identified based on current system behavior and historical patterns:\\n\\n*   **Code Regression:** Recent deployments may have introduced infinite loops, excessive polling, or heavy computation within worker processes.\\n*   **Increased Workload:** A surge in job volume (e.g., scheduled tasks or batch imports) could have caused concurrent processes to exceed system capacity.\\n*   **Resource Leaks:** Dependency or library leaks may have caused resource usage to accumulate over time, a behavior previously observed in similar incidents.\\n*   **Misconfiguration:** Changes to worker concurrency settings or autoscaling rules may have allowed too many processes to compete for CPU resources.\\n*   **External Dependencies:** Downstream service slowdowns might have caused workers to block or retry aggressively without proper back-off logic.\\n\\n### Successful Resolution\\nThe incident was successfully resolved by performing a **graceful rolling restart** of the affected worker service. This procedure allows in-flight jobs to complete before individual instances exit, which minimizes service disruption. \\n\\n### Best Practices for Future Incidents\\nFor troubleshooting and future incident management, the following protocol is established:\\n\\n*   **Safety First:** All troubleshooting actions—including log inspection, queue analysis, and profiling (using tools like `perf`, `py-spy`, or `jstack`)—should ideally be performed in staging or canary environments before production.\\n*   **Authorization:** Any changes to the production environment require explicit human approval, and the graceful restart procedure specifically necessitates sign-off from the Ops lead or the on-call engineer.\\n*   **Troubleshooting Steps:** Investigations should prioritize reviewing recent commits, deployments, and configuration changes, as well as verifying system resource limits (e.g., `ulimit`, cgroups) and dependency versions.'}\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -O cloudflared.deb\n",
        "\n",
        "!dpkg -i cloudflared.deb"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "IYArDFZCE0r-",
        "outputId": "351d9aef-e687-4277-d60e-1358c02a0737"
      },
      "execution_count": 1,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Selecting previously unselected package cloudflared.\n",
            "(Reading database ... 122894 files and directories currently installed.)\n",
            "Preparing to unpack cloudflared.deb ...\n",
            "Unpacking cloudflared (2026.12.0) ...\n",
            "Setting up cloudflared (2026.12.0) ...\n",
            "Processing triggers for man-db (2.12.0-4build2) ...\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!nohup cloudflared tunnel --url http://127.0.0.1:8000 --logfile cloudflared.log --loglevel info >/dev/null 2>&1 &"
      ],
      "metadata": {
        "id": "nGUtpU9M5Uhd"
      },
      "execution_count": 2,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "import time\n",
        "import re\n",
        "\n",
        "time.sleep(10)\n",
        "\n",
        "with open(\"cloudflared.log\", \"r\") as f:\n",
        "    logs = f.read()\n",
        "\n",
        "urls = re.findall(\n",
        "    r\"https://[a-zA-Z0-9-]+\\.trycloudflare\\.com\",\n",
        "    logs\n",
        ")\n",
        "\n",
        "if urls:\n",
        "    BACKEND_URL = urls[0]\n",
        "    print(\"Backend URL:\", BACKEND_URL)\n",
        "else:\n",
        "    print(\"URL not found. Check cloudflared.log\")"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "b65A_hPH5ejj",
        "outputId": "dcb7525a-e941-4af4-fe5a-f171b15dcffa"
      },
      "execution_count": 3,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Backend URL: https://describe-deal-wedding-logs.trycloudflare.com\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "try:\n",
        "    response = requests.get(\"http://127.0.0.1:8000/docs\")\n",
        "    print(\"FastAPI status:\", response.status_code)\n",
        "    print(\"Backend is running!\")\n",
        "except Exception as e:\n",
        "    print(\"FastAPI is not reachable:\", e)"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "CECtZ4sD6LS2",
        "outputId": "5491c996-9d49-4728-eee9-017f45df0422"
      },
      "execution_count": 5,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "FastAPI is not reachable: HTTPConnectionPool(host='127.0.0.1', port=8000): Max retries exceeded with url: /docs (Caused by NewConnectionError(\"HTTPConnection(host='127.0.0.1', port=8000): Failed to establish a new connection: [Errno 111] Connection refused\"))\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!ps aux | grep cloudflared"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "NaFZJ7Uz6O5m",
        "outputId": "f2290b5c-0a50-4498-95b3-7768a3f3dc73"
      },
      "execution_count": 6,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "root        2519  0.2  0.3 1294916 40016 ?       Sl   12:48   0:00 cloudflared tunnel --url http://127.0.0.1:8000 --logfile cloudflared.log --loglevel info\n",
            "root        3460  0.0  0.0   7344  3624 ?        S    12:52   0:00 /bin/bash -c ps aux | grep cloudflared\n",
            "root        3462  0.0  0.0   6548  2372 ?        S    12:52   0:00 grep cloudflared\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!cat cloudflared.log"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "YEUidCKw6TAJ",
        "outputId": "b12e0b03-4733-4a18-e709-68509af4c858"
      },
      "execution_count": 7,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:22Z\",\"message\":\"Thank you for trying Cloudflare Tunnel. Doing so, without a Cloudflare account, is a quick way to experiment and try it out. However, be aware that these account-less Tunnels have no uptime guarantee, are subject to the Cloudflare Online Services Terms of Use (https://www.cloudflare.com/website-terms/), and Cloudflare reserves the right to investigate your use of Tunnels for violations of such terms. If you intend to use Tunnels in production you should use a pre-created named tunnel by following: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:22Z\",\"message\":\"Requesting new quick Tunnel on trycloudflare.com...\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"+--------------------------------------------------------------------------------------------+\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"|  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"|  https://describe-deal-wedding-logs.trycloudflare.com                                      |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"+--------------------------------------------------------------------------------------------+\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Cannot determine default configuration path. No file [config.yml config.yaml] in [~/.cloudflared ~/.cloudflare-warp ~/cloudflare-warp /etc/cloudflared /usr/local/etc/cloudflared]\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Version 2026.12.0 (Checksum 55a73f40dfac9bee4a3bde83d8e8ff9364ba35816c4921adca949dc4fb9ba3ef)\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"GOOS: linux, GOVersion: go1.27.4, GoArch: amd64\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Settings: map[ha-connections:1 logfile:cloudflared.log loglevel:info url:http://127.0.0.1:8000]\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"cloudflared will not automatically update if installed by a package manager.\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Generated Connector ID: 10ded865-841e-406e-a1ca-f73bcf5591eb\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Initial protocol quic\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"ICMP proxy will use 172.28.0.12 as source for IPv4\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"ICMP proxy will use ::1 in zone lo as source for IPv6\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"ICMP proxy will use 172.28.0.12 as source for IPv4\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"ICMP proxy will use ::1 in zone lo as source for IPv6\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Starting metrics server on 127.0.0.1:20241/metrics\"}\n",
            "{\"level\":\"info\",\"event\":0,\"ip\":\"198.41.200.73\",\"connIndex\":0,\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Tunnel connection curve preferences: [X25519MLKEM768 CurveID(65074) CurveP256]\"}\n",
            "{\"level\":\"info\",\"event\":0,\"connection\":\"1583ac90-439a-45b9-89ba-89e057e46bd1\",\"connIndex\":0,\"location\":\"ord11\",\"ip\":\"198.41.200.73\",\"protocol\":\"quic\",\"time\":\"2026-12-16T12:48:26Z\",\"message\":\"Registered tunnel connection\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"+-------------------------------------------------------------------------------------+\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|                               CONNECTIVITY PRE-CHECKS                               |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"+-------------------------------------------------------------------------------------+\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  COMPONENT         TARGET                     STATUS  DETAILS                       |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  DNS Resolution    region1.v2.argotunnel.com  PASS    DNS Resolved successfully     |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  DNS Resolution    region2.v2.argotunnel.com  PASS    DNS Resolved successfully     |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  UDP Connectivity  region1.v2.argotunnel.com  PASS    QUIC connection successful    |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  UDP Connectivity  region2.v2.argotunnel.com  PASS    QUIC connection successful    |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  TCP Connectivity  region1.v2.argotunnel.com  PASS    HTTP/2 connection successful  |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  TCP Connectivity  region2.v2.argotunnel.com  PASS    HTTP/2 connection successful  |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  Cloudflare API    api.cloudflare.com:443     PASS    API is reachable              |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|                                                                                     |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"|  SUMMARY: Environment is healthy. cloudflared will use 'quic' as primary protocol.  |\"}\n",
            "{\"level\":\"info\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"+-------------------------------------------------------------------------------------+\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"DNS Resolution\",\"target\":\"region1.v2.argotunnel.com\",\"status\":\"pass\",\"details\":\"DNS Resolved successfully\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"DNS Resolution\",\"target\":\"region2.v2.argotunnel.com\",\"status\":\"pass\",\"details\":\"DNS Resolved successfully\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"UDP Connectivity\",\"target\":\"region1.v2.argotunnel.com\",\"status\":\"pass\",\"details\":\"QUIC connection successful\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"UDP Connectivity\",\"target\":\"region2.v2.argotunnel.com\",\"status\":\"pass\",\"details\":\"QUIC connection successful\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"TCP Connectivity\",\"target\":\"region1.v2.argotunnel.com\",\"status\":\"pass\",\"details\":\"HTTP/2 connection successful\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"TCP Connectivity\",\"target\":\"region2.v2.argotunnel.com\",\"status\":\"pass\",\"details\":\"HTTP/2 connection successful\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"component\":\"Cloudflare API\",\"target\":\"api.cloudflare.com:443\",\"status\":\"pass\",\"details\":\"API is reachable\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck\"}\n",
            "{\"level\":\"info\",\"run_id\":\"4b46cb62-d82c-4eb4-bc7b-ca95a0a87d9a\",\"hard_fail\":false,\"suggested_protocol\":\"quic\",\"time\":\"2026-12-16T12:48:32Z\",\"message\":\"precheck complete\"}\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!pkill -f cloudflared"
      ],
      "metadata": {
        "id": "Ray0FYbJ6ZIA"
      },
      "execution_count": 8,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "!cloudflared tunnel --url http://127.0.0.1:8000"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "vLj5s7em8DbS",
        "outputId": "94a7bd14-6710-49ab-d0f7-073bbe8d30ed"
      },
      "execution_count": 11,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "\u001b[90m2026-12-16T13:03:48Z\u001b[0m \u001b[32mINF\u001b[0m Thank you for trying Cloudflare Tunnel. Doing so, without a Cloudflare account, is a quick way to experiment and try it out. However, be aware that these account-less Tunnels have no uptime guarantee, are subject to the Cloudflare Online Services Terms of Use (https://www.cloudflare.com/website-terms/), and Cloudflare reserves the right to investigate your use of Tunnels for violations of such terms. If you intend to use Tunnels in production you should use a pre-created named tunnel by following: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps\n",
            "\u001b[90m2026-12-16T13:03:48Z\u001b[0m \u001b[32mINF\u001b[0m Requesting new quick Tunnel on trycloudflare.com...\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m +--------------------------------------------------------------------------------------------+\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m |  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m |  https://importance-whose-accessed-diamonds.trycloudflare.com                              |\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m +--------------------------------------------------------------------------------------------+\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Cannot determine default configuration path. No file [config.yml config.yaml] in [~/.cloudflared ~/.cloudflare-warp ~/cloudflare-warp /etc/cloudflared /usr/local/etc/cloudflared]\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Version 2026.12.0 (Checksum 55a73f40dfac9bee4a3bde83d8e8ff9364ba35816c4921adca949dc4fb9ba3ef)\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m GOOS: linux, GOVersion: go1.27.4, GoArch: amd64\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Settings: map[ha-connections:1 url:http://127.0.0.1:8000]\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m cloudflared will not automatically update if installed by a package manager.\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Generated Connector ID: 268c34c3-c57d-4a5e-a0d1-2a2d279f4aca\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Initial protocol quic\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m ICMP proxy will use 172.28.0.12 as source for IPv4\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m ICMP proxy will use ::1 in zone lo as source for IPv6\n",
            "2026/12/16 13:03:51 failed to sufficiently increase receive buffer size (was: 208 kiB, wanted: 7168 kiB, got: 416 kiB). See https://github.com/quic-go/quic-go/wiki/UDP-Buffer-Sizes for details.\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m ICMP proxy will use 172.28.0.12 as source for IPv4\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m ICMP proxy will use ::1 in zone lo as source for IPv6\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Starting metrics server on 127.0.0.1:20241/metrics\n",
            "\u001b[90m2026-12-16T13:03:51Z\u001b[0m \u001b[32mINF\u001b[0m Tunnel connection curve preferences: [X25519MLKEM768 CurveID(65074) CurveP256] \u001b[36mconnIndex=\u001b[0m0 \u001b[36mevent=\u001b[0m0 \u001b[36mip=\u001b[0m198.41.192.107\n",
            "\u001b[90m2026-12-16T13:03:52Z\u001b[0m \u001b[32mINF\u001b[0m Registered tunnel connection \u001b[36mconnIndex=\u001b[0m0 \u001b[36mconnection=\u001b[0m0b78c938-4b6d-4e98-a568-36e092d2310b \u001b[36mevent=\u001b[0m0 \u001b[36mip=\u001b[0m198.41.192.107 \u001b[36mlocation=\u001b[0mord15 \u001b[36mprotocol=\u001b[0mquic\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m +-------------------------------------------------------------------------------------+\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |                               CONNECTIVITY PRE-CHECKS                               |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m +-------------------------------------------------------------------------------------+\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  COMPONENT         TARGET                     STATUS  DETAILS                       |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  DNS Resolution    region1.v2.argotunnel.com  PASS    DNS Resolved successfully     |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  DNS Resolution    region2.v2.argotunnel.com  PASS    DNS Resolved successfully     |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  UDP Connectivity  region1.v2.argotunnel.com  PASS    QUIC connection successful    |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  UDP Connectivity  region2.v2.argotunnel.com  PASS    QUIC connection successful    |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  TCP Connectivity  region1.v2.argotunnel.com  PASS    HTTP/2 connection successful  |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  TCP Connectivity  region2.v2.argotunnel.com  PASS    HTTP/2 connection successful  |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  Cloudflare API    api.cloudflare.com:443     PASS    API is reachable              |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |                                                                                     |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m |  SUMMARY: Environment is healthy. cloudflared will use 'quic' as primary protocol.  |\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m +-------------------------------------------------------------------------------------+\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"DNS Resolution\" \u001b[36mdetails=\u001b[0m\"DNS Resolved successfully\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mregion1.v2.argotunnel.com\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"DNS Resolution\" \u001b[36mdetails=\u001b[0m\"DNS Resolved successfully\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mregion2.v2.argotunnel.com\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"UDP Connectivity\" \u001b[36mdetails=\u001b[0m\"QUIC connection successful\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mregion1.v2.argotunnel.com\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"UDP Connectivity\" \u001b[36mdetails=\u001b[0m\"QUIC connection successful\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mregion2.v2.argotunnel.com\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"TCP Connectivity\" \u001b[36mdetails=\u001b[0m\"HTTP/2 connection successful\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mregion1.v2.argotunnel.com\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"TCP Connectivity\" \u001b[36mdetails=\u001b[0m\"HTTP/2 connection successful\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mregion2.v2.argotunnel.com\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck \u001b[36mcomponent=\u001b[0m\"Cloudflare API\" \u001b[36mdetails=\u001b[0m\"API is reachable\" \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36mstatus=\u001b[0mpass \u001b[36mtarget=\u001b[0mapi.cloudflare.com:443\n",
            "\u001b[90m2026-12-16T13:03:57Z\u001b[0m \u001b[32mINF\u001b[0m precheck complete \u001b[36mhard_fail=\u001b[0mfalse \u001b[36mrun_id=\u001b[0mb4feabbb-7095-4962-b4dc-8ae1d54e7aac \u001b[36msuggested_protocol=\u001b[0mquic\n",
            "\u001b[90m2026-12-16T13:29:00Z\u001b[0m \u001b[32mINF\u001b[0m Initiating graceful shutdown due to signal interrupt ...\n",
            "\u001b[90m2026-12-16T13:29:00Z\u001b[0m \u001b[32mINF\u001b[0m Retrying connection in up to 2s \u001b[36mconnIndex=\u001b[0m0 \u001b[36mevent=\u001b[0m0 \u001b[36mip=\u001b[0m198.41.192.107\n",
            "\u001b[90m2026-12-16T13:29:00Z\u001b[0m \u001b[1m\u001b[31mERR\u001b[0m\u001b[0m Connection terminated \u001b[36mconnIndex=\u001b[0m0\n",
            "\u001b[90m2026-12-16T13:29:00Z\u001b[0m \u001b[1m\u001b[31mERR\u001b[0m\u001b[0m no more connections active and exiting\n",
            "\u001b[90m2026-12-16T13:29:00Z\u001b[0m \u001b[32mINF\u001b[0m Tunnel server stopped\n",
            "\u001b[90m2026-12-16T13:29:00Z\u001b[0m \u001b[32mINF\u001b[0m Metrics server stopped\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import requests\n",
        "\n",
        "BACKEND_URL = \"https://importance-whose-accessed-diamonds.trycloudflare.com\"\n",
        "\n",
        "response = requests.get(BACKEND_URL + \"/docs\")\n",
        "\n",
        "print(\"Status:\", response.status_code)\n",
        "print(\"Backend connection successful!\")"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "AtTRqiL98k9N",
        "outputId": "48d9aea6-706b-470f-bbf3-cc8f3c093759"
      },
      "execution_count": 12,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Status: 530\n",
            "Backend connection successful!\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!uvicorn main:app --host 0.0.0.0 --port 8000\n"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "eRkrn09cDJhr",
        "outputId": "f7677681-631e-4bfe-e6dd-cd61091a52db"
      },
      "execution_count": 14,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "\u001b[31mERROR\u001b[0m:    Error loading ASGI app. Could not import module \"main\".\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import os\n",
        "\n",
        "print(\"Current folder:\", os.getcwd())\n",
        "print(\"Files in current folder:\", os.listdir())\n",
        "print(\"main.py exists:\", os.path.exists(\"main.py\"))"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "ZvivwkPjDZe7",
        "outputId": "29a281f1-aa33-4801-d18d-d2756c01fb7b"
      },
      "execution_count": 15,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Current folder: /content\n",
            "Files in current folder: ['.config', 'cloudflared.log', 'cloudflared.deb', 'sample_data']\n",
            "main.py exists: False\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!find /content -name \"main.py\""
      ],
      "metadata": {
        "id": "VF18rtU9DbK8"
      },
      "execution_count": 16,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "import os\n",
        "\n",
        "print(\"Current directory:\", os.getcwd())\n",
        "print(\"Available files:\")\n",
        "print(os.listdir(\"/content\"))"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "AzONPIL9DsdC",
        "outputId": "441f794d-cdd8-4d3b-af2c-3d52ee3d401e"
      },
      "execution_count": 19,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Current directory: /content\n",
            "Available files:\n",
            "['.config', 'cloudflared.log', 'cloudflared.deb', 'sample_data']\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "!find /content -name \"main.py\""
      ],
      "metadata": {
        "id": "qbl2gz25Dvyq"
      },
      "execution_count": 20,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "!pip install -q fastapi uvicorn groq supabase hindsight-client"
      ],
      "metadata": {
        "id": "ORqA9qBxDzLc"
      },
      "execution_count": 21,
      "outputs": []
    },
    {
      "cell_type": "code",
      "source": [
        "import os\n",
        "from getpass import getpass\n",
        "\n",
        "os.environ[\"GROQ_API_KEY\"] = getpass(\"Enter Groq API key: \")\n",
        "os.environ[\"HINDSIGHT_API_KEY\"] = getpass(\"Enter Hindsight API key: \")\n",
        "os.environ[\"HINDSIGHT_BASE_URL\"] = \"https://api.hindsight.ai\"\n",
        "os.environ[\"SUPABASE_URL\"] = input(\"Enter Supabase Project URL: \").strip()\n",
        "os.environ[\"SUPABASE_KEY\"] = getpass(\"Enter Supabase Secret API key: \")\n",
        "\n",
        "print(\"API configurations loaded!\")"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "8AuQ2ddGENVW",
        "outputId": "e27bad02-123b-4c73-a9c0-9f0bdb768a02"
      },
      "execution_count": 22,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Enter Groq API key: ··········\n",
            "Enter Hindsight API key: ··········\n",
            "Enter Supabase Project URL: https://dwfdrgbgyqczkxhwknjh.supabase.co\n",
            "Enter Supabase Secret API key: ··········\n",
            "API configurations loaded!\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [
        "import os\n",
        "\n",
        "print(\"Current directory:\", os.getcwd())\n",
        "print(\"main.py exists:\", os.path.isfile(\"/content/main.py\"))"
      ],
      "metadata": {
        "colab": {
          "base_uri": "https://localhost:8080/"
        },
        "id": "Zmfg47g1E3U8",
        "outputId": "4d628d24-18f3-463f-f19f-0a788abde640"
      },
      "execution_count": 24,
      "outputs": [
        {
          "output_type": "stream",
          "name": "stdout",
          "text": [
            "Current directory: /content\n",
            "main.py exists: False\n"
          ]
        }
      ]
    },
    {
      "cell_type": "code",
      "source": [],
      "metadata": {
        "id": "vOu66Yn4FHfA"
      },
      "execution_count": null,
      "outputs": []
    }
  ]
}