from typing import Any, Dict, List

EXPERIENCE_LEVELS: List[Dict[str, Any]] = [
    {
        "id": "beginner",
        "label": "Beginner / Student",
        "short_label": "Beginner",
        "description": "Learning core concepts and building foundational projects.",
        "difficulty_note": "Focus on fundamentals, intuition, and explaining basic concepts clearly. Keep follow-ups encouraging and practical.",
        "required_skill_tier": "core",
    },
    {
        "id": "internship",
        "label": "Looking for Internship",
        "short_label": "Internship",
        "description": "Preparing for technical internship rounds with project deep-dives.",
        "difficulty_note": "Probe core fundamentals, hands-on project choices, debugging mindset, and willingness to learn quickly.",
        "required_skill_tier": "core",
    },
    {
        "id": "entry",
        "label": "Entry-Level / New Grad",
        "short_label": "Entry-Level",
        "description": "Targeting junior full-time roles and production readiness.",
        "difficulty_note": "Test solid fundamentals, practical engineering tradeoffs, testing, API design, and end-to-end project ownership.",
        "required_skill_tier": "standard",
    },
    {
        "id": "experienced",
        "label": "Full-Time Job (Experienced)",
        "short_label": "Full-Time",
        "description": "Ready for deeper system design, scale, evaluation, and tradeoffs.",
        "difficulty_note": "Ask about architecture tradeoffs, latency/cost optimization, reliability, observability, evaluation rigor, and failure handling.",
        "required_skill_tier": "advanced",
    },
]

ROLES: List[Dict[str, Any]] = [
    {
        "id": "genai-engineer",
        "title": "GenAI / LLM Engineer",
        "category": "AI & ML",
        "tagline": "RAG pipelines, AI agents, prompt engineering, evaluation & LLM deployment.",
        "core_skills": [
            "Python",
            "LLM APIs",
            "Prompt Engineering",
            "RAG",
            "Embeddings",
            "Vector Databases",
            "FastAPI",
            "JSON / Structured Outputs",
        ],
        "standard_skills": [
            "LangChain or LlamaIndex",
            "Chunking Strategies",
            "LLM Evaluation",
            "Function Calling / Tools",
            "Streaming Responses",
            "Git",
        ],
        "advanced_skills": [
            "AI Agents & Orchestration",
            "Hybrid Search / Reranking",
            "Guardrails & Hallucination Control",
            "Latency & Token Optimization",
            "Observability / Tracing",
            "Fine-tuning / LoRA",
            "Docker",
        ],
        "demo_questions": [
            "Welcome! To kick things off, could you explain what Retrieval-Augmented Generation (RAG) is and why teams use it instead of relying solely on a base LLM?",
            "When building a RAG pipeline, how do you think about chunk size, overlap, and choosing an embedding model?",
            "How would you handle hallucinations or ensure an LLM returns valid structured JSON every time in production?",
            "Tell me about a GenAI project you built or would like to build—what was the hardest technical challenge?",
        ],
    },
    {
        "id": "ai-engineer",
        "title": "AI Engineer",
        "category": "AI & ML",
        "tagline": "Applied AI systems, model integration, ML pipelines & backend serving.",
        "core_skills": [
            "Python",
            "Machine Learning Fundamentals",
            "Data Preprocessing",
            "REST APIs",
            "FastAPI",
            "PyTorch or Scikit-learn",
            "SQL",
            "Prompt Engineering",
        ],
        "standard_skills": [
            "Model Evaluation Metrics",
            "Feature Engineering",
            "RAG",
            "Docker",
            "Git",
            "Vector Databases",
        ],
        "advanced_skills": [
            "Model Serving & Inference Optimization",
            "MLOps / CI-CD",
            "Monitoring & Drift Detection",
            "System Design for AI",
            "Latency & Cost Tradeoffs",
            "LLM Guardrails",
        ],
        "demo_questions": [
            "Hi there! What's the difference between traditional machine learning and generative AI, and when would you pick one over the other?",
            "If you deploy an AI model behind a FastAPI service and responses start slowing down, how would you diagnose and optimize it?",
            "Which evaluation metrics would you track for a classification model versus a RAG-based Q&A assistant?",
            "Walk me through an AI project you've worked on from raw data to a working demo.",
        ],
    },
    {
        "id": "ml-engineer",
        "title": "Machine Learning Engineer",
        "category": "AI & ML",
        "tagline": "Training pipelines, feature stores, deep learning & scalable inference.",
        "core_skills": [
            "Python",
            "NumPy & Pandas",
            "Scikit-learn",
            "Supervised Learning",
            "Train/Validation/Test Splits",
            "SQL",
            "Linear Algebra & Probability",
        ],
        "standard_skills": [
            "PyTorch or TensorFlow",
            "Feature Engineering",
            "Regularization & Overfitting",
            "Docker",
            "Experiment Tracking",
            "Git",
        ],
        "advanced_skills": [
            "Distributed Training",
            "Quantization & ONNX",
            "Data Drift Monitoring",
            "MLOps Pipelines",
            "Feature Stores",
            "A/B Testing",
        ],
        "demo_questions": [
            "Let's start with fundamentals: how do you detect and fix overfitting in a machine learning model?",
            "How would you handle severe class imbalance—say 1% positive cases—when training a classifier?",
            "What goes into moving a Jupyter notebook model into a reliable production pipeline?",
            "Tell me about a modeling decision or tradeoff you made in a past project.",
        ],
    },
    {
        "id": "data-scientist",
        "title": "Data Scientist",
        "category": "Data",
        "tagline": "Statistics, experimentation, SQL analytics, storytelling & predictive modeling.",
        "core_skills": [
            "Python",
            "SQL",
            "Pandas",
            "Statistics & Probability",
            "Data Visualization",
            "Exploratory Data Analysis",
            "Scikit-learn",
        ],
        "standard_skills": [
            "Hypothesis Testing",
            "A/B Testing",
            "Feature Engineering",
            "Regression & Classification",
            "Data Cleaning",
            "Business Storytelling",
        ],
        "advanced_skills": [
            "Causal Inference",
            "Time Series Forecasting",
            "Bayesian Methods",
            "Experimentation Platform Design",
            "Spark / Big Data",
            "Model Interpretability (SHAP)",
        ],
        "demo_questions": [
            "How would you explain p-values and statistical significance to a non-technical product manager?",
            "Walk me through how you would design an A/B test to measure whether a new feature improves user retention.",
            "When you receive a messy dataset with missing values and outliers, what steps do you take first?",
            "Tell me about an analysis where your data insight changed a decision.",
        ],
    },
    {
        "id": "backend-python",
        "title": "Backend Engineer (Python / FastAPI)",
        "category": "Software",
        "tagline": "REST APIs, async Python, PostgreSQL, auth, caching & clean architecture.",
        "core_skills": [
            "Python",
            "FastAPI",
            "REST APIs",
            "SQL",
            "PostgreSQL",
            "Pydantic",
            "Authentication & JWT",
            "Git",
        ],
        "standard_skills": [
            "SQLAlchemy / ORM",
            "Async / Await",
            "Unit Testing (pytest)",
            "Docker",
            "Database Indexing",
            "Error Handling & Logging",
        ],
        "advanced_skills": [
            "Caching (Redis)",
            "Rate Limiting",
            "Background Jobs / Queues",
            "System Design & Scaling",
            "Observability",
            "CI/CD",
        ],
        "demo_questions": [
            "How does async/await work in FastAPI, and when should you avoid blocking calls inside an async endpoint?",
            "How would you design secure user authentication using JWT tokens and password hashing?",
            "Suppose a PostgreSQL query suddenly becomes slow as your table grows—what would you check first?",
            "Walk me through how you structure a FastAPI backend so it stays maintainable.",
        ],
    },
    {
        "id": "fullstack-react",
        "title": "Full-Stack Engineer (React + Python)",
        "category": "Software",
        "tagline": "Modern React UIs, API contracts, state management, auth & cloud deploys.",
        "core_skills": [
            "JavaScript / TypeScript",
            "React",
            "HTML & CSS",
            "REST APIs",
            "Python",
            "FastAPI",
            "SQL",
            "Git",
        ],
        "standard_skills": [
            "React Hooks & State Management",
            "Tailwind CSS",
            "Authentication & CORS",
            "Form Validation",
            "Error States & UX",
            "PostgreSQL",
        ],
        "advanced_skills": [
            "Performance Optimization",
            "WebSockets / Real-time UI",
            "Automated Testing",
            "Docker & Deployment",
            "Accessibility",
            "Security (XSS / CSRF)",
        ],
        "demo_questions": [
            "How do you structure React components and state so a growing dashboard stays fast and easy to read?",
            "What causes CORS errors between a React frontend and a FastAPI backend, and how do you fix them safely?",
            "How do you handle loading, empty, and error states when fetching data from an API?",
            "Tell me about a full-stack feature you built end-to-end and what you'd improve today.",
        ],
    },
]

def get_role(role_id: str) -> Dict[str, Any]:
    for role in ROLES:
        if role["id"] == role_id:
            return role
    return ROLES[0]


def get_experience_level(level_id: str) -> Dict[str, Any]:
    for lvl in EXPERIENCE_LEVELS:
        if lvl["id"] == level_id:
            return lvl
    return EXPERIENCE_LEVELS[0]


def get_expected_skills(role_id: str, level_id: str) -> List[str]:
    role = get_role(role_id)
    level = get_experience_level(level_id)
    tier = level["required_skill_tier"]
    skills = list(role["core_skills"])
    if tier in ("standard", "advanced"):
        skills.extend(role["standard_skills"])
    if tier == "advanced":
        skills.extend(role["advanced_skills"])
    return skills


def get_all_role_skills(role_id: str) -> List[str]:
    role = get_role(role_id)
    return list(role["core_skills"]) + list(role["standard_skills"]) + list(role["advanced_skills"])
