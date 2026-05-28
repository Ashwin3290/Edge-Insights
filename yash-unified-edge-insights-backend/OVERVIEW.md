# Industrial IoT — Conversational Data Assistant

> Ask questions about your machines in plain English. Get answers backed by real data.

---

## What It Is

The **Industrial IoT Conversational Data Assistant** is an intelligent query interface built on top of a live industrial machine monitoring database. It allows operators, engineers, and decision-makers to retrieve insights from complex operational data using natural language — no SQL knowledge required.

Users can ask anything from "Which machines have unresolved critical alerts?" to "What is the failure risk trend for the CNC Spindle?" and receive accurate, data-driven answers in seconds. The system handles everything from simple lookups to multi-table analytical queries, all through a conversational interface.

---

## Key Capabilities

- **Natural language querying** — Ask questions the way you'd ask a colleague. The system figures out the rest.
- **Full database coverage** — Understands machines, sensor readings, alerts, ML predictions, reports, documents, and users — all in one place.
- **Conversation memory** — Remembers the context of recent exchanges, enabling follow-up questions without repeating yourself.
- **Scope awareness** — Questions unrelated to the industrial monitoring domain are automatically detected and gracefully declined, keeping interactions focused and safe.
- **Structured + unstructured data** — Handles both tabular sensor data and document content (maintenance manuals, SOPs, alert logs) in the same interface.
- **Live data** — Every answer is generated from a fresh query against the live database, not cached summaries.
- **Transparent results** — The underlying SQL query and raw data table are surfaced alongside the natural language answer, so answers are always verifiable.

---

## How It Works

When a user submits a question, it passes through three stages:

**1. Intent & Scope Validation**
The system first determines whether the question is relevant to the industrial monitoring domain. Questions outside this scope are gracefully declined without touching the database.

**2. Intelligent Query Engine**
Valid questions are processed by a proprietary engine powered by a large language model. The engine interprets the user's intent, reasons about the database schema and relationships, and automatically generates an optimized database query to answer the question. Domain-specific knowledge — including table semantics, data relationships, and operational context — is embedded into this process. The internal methodology is not disclosed.

**3. Answer Generation**
The query is executed against the live database. Results are interpreted and returned as a clear, business-friendly natural language answer alongside the raw data and the executed query for full transparency.

```
User question
     │
     ▼
Scope validation
     │
     ▼
Intelligent Query Engine  (LLM-powered, proprietary)
     │
     ▼
Database query execution
     │
     ▼
Natural language answer + raw data + SQL
```

**Conversation memory** is maintained across exchanges, so follow-up questions work naturally without repeating context.

**UI:** A split-panel Streamlit interface presents the chat on the left and the live query result table with executed SQL on the right.

---

## Database & Connectivity

The system is designed to operate against a **PostgreSQL + TimescaleDB** instance running on an **NVIDIA Jetson** edge device — the primary data store for live sensor ingestion and time-series storage.

In production, the backend connects to this database via an **SSH tunnel** to the Jetson, keeping the database off the public network while still making it queryable through the assistant.

For demonstration and development purposes, the system runs against a **local DuckDB snapshot** of the same dataset, which requires no network connectivity and starts instantly.

---

## Data Coverage

The assistant has full awareness of the following operational domains:

| Domain | Description |
| --- | --- |
| **Machines** | Master registry of all monitored industrial machines, locations, types, and operational status |
| **Sensor Data** | Raw time-series readings — temperature, vibration, RPM, power consumption, pressure — with anomaly flags |
| **Alerts** | Triggered alerts with severity levels (info / warning / critical) and resolution tracking |
| **ML Predictions** | Machine health scores, failure risk, remaining useful life (RUL), and fault type predictions |
| **Reports** | Generated health summaries, predictive maintenance reports, and fleet overviews |
| **Documents** | Technical manuals, maintenance guides, and standard operating procedures linked to machines |
| **Users** | Application user accounts with role-based access (admin, tech staff, non-tech staff) |
| **Chat History** | Historical conversation records per user |

---


## Highlights

- **Zero SQL required** — non-technical staff can query operational data as easily as sending a message
- **Verifiable answers** — every response includes the exact query that produced it, enabling full auditability
- **Domain-safe** — the system will not answer questions outside its operational scope, preventing misuse or confusion
- **Handles complex queries** — multi-table joins, aggregations, JSON field extraction, and time-series filtering all work through natural language
- **Edge-native** — designed to connect directly to an on-device database running on Jetson hardware, with no cloud database dependency
- **Production-ready structure** — the backend is built on FastAPI with production middleware (authentication, tracing, event logging) already in place for deployment
