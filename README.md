# 🚀 OpsRecall AI – Intelligent Incident Response & Memory Copilot

**An AI-powered incident response system that learns from past incidents, remembers successful solutions, and helps engineering teams resolve recurring production issues faster.**

## 💡 About the Project

OpsRecall AI is an intelligent incident response and memory copilot designed to help organizations manage technical incidents efficiently.

Unlike traditional AI assistants that may forget previous interactions, OpsRecall AI uses **Hindsight persistent memory** to retain incident history, recall similar incidents, and reflect on past solutions.

It combines AI-powered analysis with organizational knowledge to provide context-aware troubleshooting recommendations.

## 🎯 Problem Statement

Engineering teams frequently encounter recurring production issues such as:
- High CPU and memory usage.
- Application downtime.
- Server performance degradation.
- Background worker failures.
- Database connectivity problems.

Previous troubleshooting knowledge is often scattered across logs, documents and conversations.

As a result, engineers may repeat investigations and troubleshooting steps.

## 💡 Our Solution

OpsRecall AI creates an intelligent incident memory system that:

1. Receives technical incident reports.
2. Searches historical incidents using Hindsight.
3. Uses Groq AI to analyze the current incident.
4. Recommends solutions based on previous experience.
5. Stores incidents and feedback in Supabase.
6. Learns from reported resolution outcomes for future recommendations.

## ✨ Key Features

- **AI Incident Analysis:** Understands technical problems and suggests possible root causes.
- **Persistent Memory:** Retains previous incidents and their outcomes using Hindsight.
- **Similar Incident Retrieval:** Finds relevant historical troubleshooting experiences.
- **Intelligent Recommendations:** Uses previous solutions to generate context-aware recommendations.
- **Feedback Learning:** Stores engineer-reported successful and unsuccessful outcomes.
- **Incident Management:** Tracks incident descriptions, severity and resolution status.
- **Memory Explorer:** Allows users to search historical incident knowledge.
- **AI Copilot:** Answers questions about previous incidents.

## 🧠 Hindsight Memory Architecture

OpsRecall AI uses three core memory operations:

| Operation | Purpose |
|---|---|
| RETAIN | Store new incidents and reported outcomes |
| RECALL | Retrieve relevant historical incidents |
| REFLECT | Generate answers using accumulated memories |

This enables the system to use previous incident experience when analyzing new problems.

## 🏗️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript |
| Frontend Builder | Google AI Studio |
| Backend | Python, FastAPI |
| AI Model | Groq |
| Memory Engine | Hindsight |
| Database | Supabase PostgreSQL |
| API Testing | FastAPI Swagger UI |
| Version Control | GitHub |

## 🔄 System Workflow

1. Engineer submits a production incident.
2. FastAPI receives and processes the incident.
3. Hindsight recalls similar historical incidents.
4. Groq analyzes the issue using the retrieved context.
5. OpsRecall AI generates troubleshooting recommendations.
6. Supabase stores incident information.
7. Engineer provides feedback on the recommended solution.
8. Hindsight retains the reported outcome for future use.

## 🧪 Example Demonstration

**Incident:** Production Server High CPU Usage

**Problem:** CPU utilization reaches 95% because multiple background worker processes consume excessive resources.

**Historical Memory:** A previous incident had the same symptoms.

**Previously Successful Resolution:** Restarting the affected worker service.

**AI Recommendation:** Investigate background worker behavior, verify resource utilization, and confirm system stability after an approved restart.

This demonstrates how historical incident memory can improve future troubleshooting recommendations.

## ⚙️ Backend API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API status |
| GET | `/health` | Service configuration status |
| POST | `/incidents/analyze` | Analyze a new incident |
| GET | `/incidents` | Retrieve all incidents |
| GET | `/incidents/{incident_id}` | Retrieve an incident |
| POST | `/feedback` | Submit incident feedback |
| GET | `/memory/search` | Search historical memories |
| POST | `/copilot/ask` | Ask the AI copilot |

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/vasaviaraveti25-netizen/opsrecall-ai.git
cd opsrecall-ai
```

### 2. Install Dependencies

```bash
pip install fastapi uvicorn groq hindsight-client supabase pydantic python-dotenv httpx
```

### 3. Configure Environment Variables

Create a `.env` file in your backend directory:

```env
GROQ_API_KEY=your_groq_api_key
HINDSIGHT_API_KEY=your_hindsight_api_key
HINDSIGHT_BASE_URL=https://api.hindsight.ai
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_secret_key
```

Never commit `.env` or expose secret keys in the frontend or GitHub.

### 4. Run the Backend

```bash
uvicorn main:app --reload
```

### 5. Open API Documentation

```text
http://127.0.0.1:8000/docs
```

## 🌍 Real-World Applications

- Site Reliability Engineering (SRE)
- IT Operations Management
- Cloud Infrastructure Monitoring
- DevOps Incident Management
- Enterprise Technical Support
- Production System Troubleshooting

## 🔮 Future Enhancements

- Real-time monitoring and automated incident alerts.
- Integration with monitoring platforms.
- Advanced incident clustering and trend analysis.
- Role-based access control.
- Automated incident report generation
