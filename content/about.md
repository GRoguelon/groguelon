---
title: About me
layout: about
description: "CTO and software engineer with 14+ years building scalable platforms and engineering teams in healthcare and fintech, now focused on AI and agentic systems. Elixir enthusiast."

# Written for recruiters and non-engineers: outcomes first, technology second.

hero:
  eyebrow: "Hi, I'm Geoffrey 👋"
  headline: "I build reliable platforms, and the teams behind them."
  lead: "I'm a CTO and software engineer with 14+ years of experience. I've scaled a healthcare platform to millions of records, built APIs for the largest U.S. banks, and grown engineering teams from a handful of people to dozens, while staying hands-on with the code. Today I focus on AI-native and agentic systems, and the reliable infrastructure they need in production."
  # availability: "Open to new opportunities"   # uncomment to show the green badge
  # photo: "/images/geoffrey.jpg"              # put the file in static/images/
  cv: "/files/Geoffrey_Roguelon.pdf"

highlights:
  - value: "14+"
    label: "years of professional software engineering"
  - value: "2×"
    label: "CTO, in healthcare and fintech"
  - value: "20"
    label: "engineers led in a single department"
  - value: "Millions"
    label: "of records on a platform I built from day one"

services_intro: "In plain terms, here's how I help companies."
services:
  - title: "Build platforms that scale"
    text: "I design and build software that stays fast and reliable as the business grows, from the first line of code to millions of users' data."
    example: "At CoreCare, I built the platform from day one and scaled it to millions of resident records, keeping response times under a second through exponential growth."
  - title: "Build and lead engineering teams"
    text: "I hire, structure and lead engineering teams, set the technical direction, and manage budgets so the team delivers what the business needs."
    example: "I built CoreCare's 15-person engineering team, led a 20-engineer department at Arcus, and helped Nubank Mexico grow from a few engineers to several dozen."
  - title: "Ship safely in regulated industries"
    text: "Healthcare and finance demand security and trust. I build compliance into the product from the start instead of bolting it on later."
    example: "HIPAA compliance and SOC 2 certification at CoreCare; PCI DSS Level 1 and SOC 1 at Arcus."
  - title: "Connect complex systems"
    text: "I make products talk to the systems they depend on, such as banks, payment networks and health record systems, reliably and at volume."
    example: "Integrations with health record systems, Medicaid and Medicare across U.S. states, Mastercard's bill-payment network, and 30,000+ biller integrations."

experience:
  - period: "2026 — Present"
    role: "Creator"
    company: "Ascently · Side project"
    summary: "An AI platform I'm building on my own time, at ascently.ai."
    achievements:
      - "Built a document anonymization pipeline that detects and redacts personal and sensitive data before it reaches an AI model."
      - "Built multi-provider AI conversations: switch between providers, such as Claude and OpenAI, within a single conversation."
      - "Built an agentic platform where AI agents use tools under a permission model and act in a sandbox; now adding multi-agent orchestration, where agents spawn sub-agents as a dynamic graph."
  - period: "2020 — Present"
    role: "CTO & Co-Founder"
    company: "CoreCare · Remote"
    summary: "Healthcare software for U.S. care providers. I co-founded the company and have led engineering since day one."
    achievements:
      - "Designed and scaled the platform from scratch to millions of resident records, with real-time data accuracy."
      - "Built an AI admin console that answers questions and generates reports, plus natural-language and voice filtering of large data tables."
      - "Built a retrieval (RAG) pipeline that feeds the most relevant context to AI workflows, and use AI-assisted development daily to ship features."
      - "Connected it to electronic health record systems, Medicaid and Medicare providers across several U.S. states."
      - "Achieved SOC 2 certification and HIPAA compliance with strong data security and audit practices."
      - "Led delivery of the resident management dashboard, improving care coordination and claims approval rates."
      - "Built and lead a 15-person engineering team, owning hiring, technical direction and budget."
      - "Kept response times under one second despite exponential user growth."
  - period: "2019 — 2020"
    role: "Engineering Manager"
    company: "Nubank Mexico · Mexico City"
    summary: "The digital bank's launch in Mexico. Nubank later went public."
    achievements:
      - "Helped grow the engineering team from a few engineers to several dozen, leading international hiring and onboarding with the Brazilian teams."
      - "Adapted existing Brazilian products to the Mexican market and launched them, working with Product on estimation, planning and delivery."
      - "Kept cloud costs under control across successive launches, working with AWS."
  - period: "2017 — 2019"
    role: "Senior Engineer → VP of Engineering → CTO"
    company: "Arcus (acquired by Mastercard) · Mexico City"
    summary: "Payments technology for U.S. banks. Promoted twice in two years."
    achievements:
      - "As CTO, led a 20-engineer department building APIs that handle millions of requests per month, while keeping costs low and margins high."
      - "Architected the xChange API, built to serve the five largest U.S. banks, and met with those banks on sales engineering, compliance and customer success."
      - "As VP of Engineering, led a team of 6 and drove PCI DSS Level 1 and SOC 1 compliance."
      - "Integrated Mastercard's bill-payment network (up to 10,000 transactions per day) and delivered over 30,000 biller integrations, normalized into a single format."
  - period: "2015 — 2016"
    role: "Software Engineer → Senior Software Engineer"
    company: "Ezakus & NP6 · Bordeaux, France"
    summary: "Ad tech and marketing software. Ezakus was acquired by NP6."
    achievements:
      - "Led a team of 3 engineers building an event platform that sends 15 million emails per day."
      - "Built an ad bidding system answering Google Ad Exchange in under 50 milliseconds."
      - "Ran a big-data platform ingesting over 40 TB of data per month, with reporting of up to 35 GB of metrics per customer."
      - "Integrated the Ezakus data management platform into NP6's products."
      - "Migrated a Microsoft-based infrastructure to Google Cloud and Kubernetes to reduce costs."
  - period: "2012 — 2015"
    role: "Software Engineer"
    company: "Snapp' · Bordeaux, France"
    summary: "Mobile app studio."
    achievements:
      - "Built the backend APIs, admin back-offices and user engagement dashboards behind mobile apps."

skills:
  - group: "AI & Agents"
    plain: "Putting AI to work in real products, reliably."
    items: ["LLM application design", "Agentic workflows & tool calling", "MCP", "RAG & semantic search (Elasticsearch / pgvector)", "Prompt & eval design", "Claude / OpenAI APIs", "AI-assisted development (Claude Code, Cursor)"]
  - group: "Programming"
    plain: "The languages I write the product in."
    items: ["Elixir", "Zig", "Ruby", "TypeScript / JavaScript", "Clojure", "Java", "SQL"]
  - group: "Frameworks"
    plain: "The engine of the product: fast, reliable, scalable."
    items: ["Phoenix", "LiveView", "Ecto", "Oban", "Ruby on Rails"]
  - group: "Data"
    plain: "Storing and searching data at scale."
    items: ["PostgreSQL", "Elasticsearch", "CockroachDB", "SQL Server", "Redis", "MongoDB", "Hadoop"]
  - group: "Cloud & Infra"
    plain: "Running it all securely and cost-effectively."
    items: ["AWS", "GCP", "OpenTofu / Terraform", "Kubernetes", "Docker", "CI/CD"]
  - group: "Compliance"
    plain: "Earning trust in regulated industries."
    items: ["HIPAA", "SOC 2", "SOC 1", "PCI DSS"]
  - group: "Leadership"
    plain: "Building teams and the way they work."
    items: ["Hiring & team building (0 → 20)", "Technical strategy", "Budget ownership", "Cross-border teams", "Product partnership"]

facts:
  - label: "Education"
    value: "Master's in Engineering, Networks & Information Systems, ENSEIRB-MATMECA (Bordeaux, 2012)"
  - label: "Programming since"
    value: "2008"
  - label: "Favorite stack"
    value: "Elixir, Phoenix and LiveView"
  - label: "Languages"
    value: "French (native), English (fluent), Spanish (fluent)"
  - label: "Open source"
    value: "github.com/GRoguelon"
    url: "https://github.com/GRoguelon"
  - label: "zprov"
    value: "Zig CLI that provisions macOS, Linux and Windows from one YAML file"
    url: "https://github.com/GRoguelon/zprov"
  - label: "Dowser"
    value: "Elixir Elasticsearch / OpenSearch client for hybrid and vector search in RAG pipelines"
    url: "https://github.com/GRoguelon/dowser_client"
  - label: "Hackathon"
    value: "3 category wins with Bobby, a commute companion app (2014 – 2015)"

# Hidden for now: uncomment to show the "What people say" section.
# testimonials:
#   - quote: "Replace with a short quote from a former manager, colleague or client."
#     name: "Jorge"
#     role: "Role, Company"
#
#   - quote: "Replace with a short quote from a former manager, colleague or client."
#     name: "Alberto"
#     role: "Role, Company"

contact:
  title: "Let's work together"
  text: "Whether you're hiring, starting a project, or want to talk about engineering leadership, Elixir or scaling a platform, drop me a message. I usually reply within a day or two."
---

I wrote my first program about 18 years ago, and turned that passion into a career in 2012 after a Master's in Engineering, specializing in networks and information systems, at ENSEIRB-MATMECA in Bordeaux, France.

I started in Bordeaux building mobile backends, ad tech and big-data systems. In 2017 I moved to Mexico City, where I joined a fintech serving the largest U.S. banks and grew from senior engineer to CTO, then helped Nubank launch in Mexico. Since 2020, I've been the co-founder and CTO of CoreCare, where I built the platform and the engineering team from scratch. On the side, I'm building Ascently, a platform for safe, multi-provider AI conversations and sandboxed AI agents.

What I enjoy most is turning complex problems into clean, simple solutions, and building teams that do the same. My language of choice is Elixir: its supervision trees, lightweight processes and fault tolerance make it a natural fit for orchestrating long-running, concurrent AI agents. I maintain open-source libraries for it [on GitHub](https://github.com/GRoguelon).

A fun fact: Bobby, a side project of mine from 2014 – 2015 that combined more than 50 open-data sources into a commute companion, won three categories at a hackathon.
