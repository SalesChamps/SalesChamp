<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=12,14,18&height=220&section=header&text=SalesChamp&fontSize=68&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Autonomous%20Multi-Agent%20Sales%20Automation%20Platform&descSize=20&descAlignY=58" alt="SalesChamp Banner" width="100%"/>

<img src="frontend/public/assets/Logo.png" alt="SalesChamp Logo" width="140"/>

<a href="https://github.com/legendSirUmer/SalesChamp">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&pause=1200&color=2563EB&center=true&vCenter=true&width=760&lines=Autonomous+Sales+Development+Representative;Multi-Agent+Swarm+with+Human-in-the-Loop+Gates;Salesforce+%7C+Dynamics+365+%7C+SAP+S%2F4HANA;From+Lead+Discovery+to+Order+Fulfillment" alt="Typing animation" />
</a>

<br/>

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Django](https://img.shields.io/badge/Django-5.2-092E20?style=for-the-badge&logo=django&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/License-Apache_2.0-blue?style=for-the-badge)

<p>
  <a href="#key-highlights-and-architecture">Architecture</a> &nbsp;|&nbsp;
  <a href="#core-enterprise-modules">Modules</a> &nbsp;|&nbsp;
  <a href="#tech-stack">Tech Stack</a> &nbsp;|&nbsp;
  <a href="#quick-start-guide">Quick Start</a> &nbsp;|&nbsp;
  <a href="#design-and-engineering-principles">Principles</a> &nbsp;|&nbsp;
  <a href="#license">License</a>
</p>

</div>

---

## Overview

> **SalesChamp** is an AI-powered, multi-agent sales automation platform designed to manage the entire sales lifecycle. Instead of functioning as a simple chatbot, it acts as an autonomous Sales Development Representative (SDR) capable of reasoning and executing complex business workflows. The platform seamlessly integrates with Salesforce CRM, Microsoft Dynamics 365 Sales, and SAP S/4HANA ERP.

---

## Key Highlights and Architecture

SalesChamp replaces brittle single-prompt chatbots with an enterprise **Multi-Agent Swarm** coordinated by an orchestrator DAG with deterministic Human-in-the-Loop (HITL) safety gates.

| # | Agent | Identifier | Responsibility |
|:-:|-------|------------|----------------|
| 1 | **Manager Orchestrator Agent** | `agent-manager` | Coordinates the sequential execution DAG, handles inter-agent state passing, and enforces RevOps approval gates. |
| 2 | **Lead Discovery Agent** | `agent-discovery` | Mines high-ICP prospects across Google Maps, LinkedIn, and corporate registries. |
| 3 | **Business Research Agent** | `agent-research` | Analyzes 10-K filings, maps enterprise tech stacks (Salesforce, SAP, Azure), and synthesizes friction dossiers. |
| 4 | **Autonomous Proposal Agent** | `agent-proposal` | Executes Retrieval-Augmented Generation (RAG) over indexed pricing catalogs and SLAs to generate itemized deliverables. |
| 5 | **Multi-CRM Interoperability Agent** | `agent-crm` | Reconciles pipeline changes between Salesforce Sales Cloud and Microsoft Dynamics 365 with automated deduplication and field conflict resolution. |
| 6 | **Communication Agent** | `agent-comm` | Drives autonomous AI voice phone calls with dynamic objection trees, real-time sentiment telemetry, and follow-up cadences. |
| 7 | **SAP ERP Fulfillment Agent** | `agent-sap` | Interfaces with SAP S/4HANA OData/BAPI services for ATP material availability checks, credit verifications, and sales invoices. |
| 8 | **Executive Analytics Agent** | `agent-analytics` | Synthesizes pipeline velocity telemetry and provides natural language executive query answers. |

---

## Core Enterprise Modules

| Module | Name | Route | Description |
|:------:|------|-------|-------------|
| 1 | **Executive Sales Analytics Dashboard** | `/dashboard` | Real-time pipeline velocity, 8-stage conversion funnel, multi-agent execution feeds, and natural language query engine (⌘J). |
| 2 | **Multi-Agent Workflow Orchestrator Studio** | `/workflow-studio` | Interactive 7-stage DAG canvas, model parameter inspector, and live pod telemetry. |
| 3 | **Lead Discovery & Intelligence Dossier Hub** | `/lead-dossier-hub` | Target account roster with circular match gauges, tech stack topology, and operational friction cards. |
| 4 | **Autonomous Proposal Studio & HITL Review** | `/proposal-studio` | Indexed RAG grounding citations, personalization directive sliders, SKU canvas, and side-by-side RevOps diff-checker. |
| 5 | **AI Voice Agent Console & Omnichannel Center** | `/voice-outreach` | Active phone session banner, dynamic objection-handling tree, hardware-accelerated dual audio waveforms, full-duplex live transcripts, and 1-click CRM follow-up cadences. |
| 6 | **Dual CRM Interoperability & Deduplication Hub** | `/crm-interoperability` | Tri-pane canvas (Salesforce Sales Cloud, Schema Bridge, Microsoft Dynamics 365) with 1-click delta resolution. |
| 7 | **SAP ERP Operations & Order Fulfillment Desk** | `/sap-erp-operations` | 6-stage Order-to-Cash stepper, Business Partner master data, ATP stock verification, and BAPI sales order commit. |
| 8 | **Enterprise Admin Console & Governance** | `/admin-governance` | Connected gateway status matrix, live latency roundtrip pings, and immutable audit logs. |

---

## Tech Stack

<div align="center">

| Layer | Technologies |
|:-----:|--------------|
| **Frontend** | Next.js 16 (App Router), React 19, Vanilla CSS Design System + Tailwind CSS, Material Symbols Icons, JetBrains Mono & Plus Jakarta Sans typography |
| **Backend** | Python 3.12+, Django 5.2, Django REST Framework, Django Channels (WebSockets), SQLite/PostgreSQL |
| **Integrations** | Salesforce REST API, Microsoft Dynamics 365 Web API, SAP S/4HANA OData / BAPI, Twilio Voice SIP, ElevenLabs, OpenAI GPT-4o, Google Gemini |

</div>

---

## Quick Start Guide

### Prerequisites
- Node.js 18+ & npm
- Python 3.10+ & pip
- Git

### 1. Clone Repository
```bash
git clone https://github.com/legendSirUmer/SalesChamp.git
cd SalesChamp
```

### 2. Backend Setup (Django REST Framework)
```bash
cd backend

# Create and activate virtual environment
python -m venv venv
# Windows:
.\venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install django djangorestframework django-cors-headers channels daphne

# Run migrations and seed sample enterprise database
python manage.py migrate
python manage.py seed_saleschamp

# Run backend development server
python manage.py runserver 127.0.0.1:8000
```
Backend will be available at: `http://127.0.0.1:8000/api/`

### 3. Frontend Setup (Next.js)
```bash
cd ../frontend

# Install dependencies
npm install

# Start development server
npm run dev
```
Frontend will be available at: `http://localhost:3000`

---

## Design and Engineering Principles

| Principle | Description |
|-----------|-------------|
| **SOLID Principles** | Domain-driven encapsulation across Django apps (`leads`, `proposals`, `crm`, `erp`, `agents`, `governance`). |
| **DRY Architecture** | Reusable UI components, centralized API service layers, and unified state management. |
| **Enterprise Accessibility** | Proper form field identifiers (`id`, `name`), paired `<label htmlFor>`, and ARIA attributes across all inputs. |
| **Zero-Deprecation Animations** | Hardware-accelerated CSS animations replacing legacy main-thread SVG animations. |

---

## License

This project is licensed under the Apache 2.0 License - see the [LICENSE](LICENSE) file for details.

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=12,14,18&height=120&section=footer" alt="Footer" width="100%"/>
