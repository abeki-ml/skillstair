// Sample data for demo mode. Names and numbers are examples only.
// Empty text ('') means: Faridat must fill it in (video links, deadlines, official links).

export const user = {
  name: 'Aisha Bello',
  firstName: 'Aisha',
  initials: 'AB',
  track: 'Data Analysis',
  role: 'Data Analyst',
  location: 'Ilorin, Nigeria',
  streak: 5,
  studyDays: [true, true, true, false, false], // Monday to Friday
}

export const tracks = [
  { id: 'marketing', title: 'Digital Marketing with AI', level: 'Beginner', device: 'Phone is enough', skills: 'Social media, content, ads, AI writing' },
  { id: 'data', title: 'Data Analysis', level: 'Beginner', device: 'Phone to start', skills: 'Excel, SQL, Power BI, Python' },
  { id: 'automation', title: 'AI Automation & Agents', level: 'Intermediate', device: 'Laptop is best', skills: 'No-code workflows, simple AI agents' },
  { id: 'ai', title: 'AI Engineering', level: 'Intermediate', device: 'Laptop needed', skills: 'LLM apps, RAG, FastAPI' },
  { id: 'ml', title: 'Machine Learning Engineering', level: 'Advanced', device: 'Laptop needed', skills: 'Build, test and serve models' },
]

export const progress = { done: 35, total: 70, needed: 56 }

// Learning path: status is done, current, project, or locked
export const path = [
  { title: 'Getting started', note: 'Completed', status: 'done' },
  { title: 'SQL basics', note: 'Completed', status: 'done' },
  { title: 'Excel for analysis', note: 'Chapter 36 · Pivot tables', status: 'current' },
  { title: 'Project 2: SQL customer analysis', note: 'Unlocks after chapter 40', status: 'project' },
  { title: 'Power BI dashboards', note: 'Upcoming', status: 'locked' },
  { title: 'Python for analysis', note: 'Upcoming', status: 'locked' },
  { title: 'Certificate', note: '80% of chapters, quiz and capstone', status: 'certificate' },
]

export const lesson = {
  module: 'Excel for analysis',
  number: 36,
  title: 'Pivot tables in Excel',
  summary: 'Summarise thousands of rows in a few clicks.',
  videoUrl: '',
  duration: '12:40',
  practice: 'Make a pivot table of sales by region.',
  practiceFile: '',
  question: 'Where do you drag "Region" to get one row per region?',
  options: ['Values', 'Rows', 'Filters'],
  answer: 1,
  explanation: 'Rows gives one row for each region.',
}

export const projects = [
  { level: 'Project 1 · Beginner', title: 'Retail sales dashboard', note: 'Case study added to your portfolio', status: 'done', skills: 'Excel, Power BI' },
  { level: 'Project 2 · Intermediate', title: 'SQL customer analysis', note: 'Milestone 3 of 6 · Clean the data', status: 'progress', skills: 'SQL' },
  { level: 'Project 3 · Capstone', title: 'Market price trends', note: 'Starts after chapter 56', status: 'locked', skills: 'Python · Capstone' },
]

export const project = {
  title: 'SQL customer analysis',
  brief: 'Brief: which customers of an online shop buy again?',
  milestones: ['Understand the brief', 'Load and clean the data', 'Find repeat customers', 'Revenue by month', 'Write your findings', 'Submit for review'],
  current: 2, // index of the milestone being worked on
  chat: [
    { from: 'coach', text: 'Count the orders for each customer. Which SQL words group rows together?' },
    { from: 'me', text: 'GROUP BY?' },
    { from: 'coach', text: "Yes. Try it on the orders table, then paste your query here and I'll check it." },
  ],
}

export const opportunities = [
  { id: 1, type: 'Job', place: 'Remote, Nigeria', title: 'Digital Marketing & Content Associate', org: 'MamaAlert', deadline: '', link: '', kind: 'Full-time / part-time', track: 'Digital Marketing', note: 'Fits your track', color: 'bg-[#F3DCE3] text-[#7A2942]' },
  { id: 2, type: 'Internship', place: 'Remote', title: 'HNG Internship', org: 'HNG', deadline: '', link: '', kind: 'Internship', track: 'Data Analysis', note: 'Fits your skills: SQL, Excel', color: 'bg-accent-tint text-accent-text' },
  { id: 3, type: 'Tech event', place: 'Ilorin', title: 'DevFest Ilorin', org: 'DevFest', deadline: '', link: '', kind: 'Event', track: 'All tracks', note: 'Register on the official page', color: 'bg-accent-tint text-accent-text' },
]

export const guideChat = [
  { from: 'bot', text: 'Hi Aisha. Ask me about your track, your projects or opportunities.' },
  { from: 'me', text: 'Any data internships open?' },
  { from: 'bot', text: 'I found one in our listings that fits your skills:', opportunityId: 2 },
]

export const guideChips = ['How do I apply?', 'What should I learn next?']

export const certificate = {
  id: '',
  date: '',
  rules: [
    { label: 'Chapters finished', need: '80% needed' },
    { label: 'Final quiz passed', need: '60% needed' },
    { label: 'Capstone project', need: '70% needed' },
  ],
}

export const skills = ['Excel', 'SQL', 'Power BI', 'Python', 'Data cleaning', 'Dashboards']

// ---------- Demo mode: answers shaped like the backend's answers ----------

// The real module and lesson titles from content.json (demo mode only)
const modules: [string, string[]][] = [
  ['Getting started', ['What is machine learning?', 'Where ML is used around us', 'Types of ML: supervised and unsupervised', 'The ML workflow, from question to model', 'Setting up: Google Colab, free and in the browser']],
  ['Python and data tools', ['Python basics you need for ML', 'NumPy: working with numbers', 'pandas: loading and exploring data', 'Cleaning data: missing values and duplicates', 'Charts with matplotlib', 'Statistics you need for ML', 'Exploring a dataset step by step (EDA)']],
  ['Predicting numbers (regression)', ['What regression is', 'Train and test split: why we hide some data', 'Linear regression', 'Measuring errors: MAE, RMSE, R²', 'Overfitting and underfitting', 'Project 1: House price prediction']],
  ['Predicting categories (classification)', ['What classification is', 'Logistic regression', 'Decision trees', 'Random forests', 'Measuring results: accuracy, precision, recall, F1', 'Unbalanced data', 'Project 2: Customer churn prediction']],
  ['Finding patterns without labels (unsupervised)', ['What unsupervised learning is', 'Clustering with k-means', 'Reducing dimensions with PCA', 'Finding unusual data (anomaly detection)']],
  ['Better models', ['Feature engineering', 'Cross-validation', 'Tuning a model (hyperparameters)', 'Gradient boosting', 'Pipelines: clean, repeatable steps', 'Capstone: Credit risk prediction']],
  ['From notebook to product', ['Saving and loading a model', 'Serving a model with FastAPI', 'Putting your model online', 'Responsible ML: bias and fairness', 'Your portfolio: GitHub and a strong README', 'Final review, quiz and certificate']],
]

// The two lessons that already have a practice task and quick check in content.json
const realLessons = [
  {
    "practice": "Write down 3 apps or services you use that might use machine learning. For ONE of them, write: (1) what data it learns from, and (2) what it predicts. Example: a keyboard app learns from words people type, and predicts your next word.",
    "duration": 5,
    "quiz": [
      {
        "question": "What is the main difference between machine learning and normal programming?",
        "options": [
          "In machine learning, the computer learns patterns from examples instead of following rules a person wrote",
          "Machine learning does not need any data",
          "Machine learning is just a faster way to type code"
        ],
        "correct": 0,
        "explanation": "In normal programming a person writes the rules. In machine learning the computer finds the rules (patterns) from many examples."
      },
      {
        "question": "A model predicts house prices from size, location and number of rooms. What is the label?",
        "options": [
          "The number of rooms",
          "The price of the house",
          "The location"
        ],
        "correct": 1,
        "explanation": "The label is the answer we want to predict: the price. Size, location and rooms are the features (the clues)."
      },
      {
        "question": "What does it mean to train a model?",
        "options": [
          "Write every rule by hand",
          "Delete old data so the model is fast",
          "Show it many past examples so it can learn patterns"
        ],
        "correct": 2,
        "explanation": "Training is like a student practising past questions: the model studies examples with answers, then uses what it learned on new ones."
      }
    ]
  },
  {
    "practice": "Pick one business near you (a shop, school, clinic, farm or transport business). Write one prediction machine learning could help it make, what data it would learn from, and how the prediction would help the business.",
    "duration": 5,
    "quiz": [
      {
        "question": "Your bank app warns you that a payment looks unusual. What is machine learning most likely doing?",
        "options": [
          "Spotting a payment that does not match your usual pattern",
          "Deleting your account",
          "Increasing your account balance"
        ],
        "correct": 0,
        "explanation": "Fraud alerts learn what your normal payments look like and flag ones that look very different."
      },
      {
        "question": "An online shop shows you items similar to what you viewed before. This is called a:",
        "options": [
          "Password",
          "Recommendation",
          "Receipt"
        ],
        "correct": 1,
        "explanation": "Recommendation systems learn from what you and similar people viewed or bought, and suggest items you may like."
      },
      {
        "question": "A farmer takes a photo of a sick leaf and an app names the disease. What did the model learn from?",
        "options": [
          "The farmer's phone number",
          "Weather news",
          "Many photos of leaves labelled with their disease"
        ],
        "correct": 2,
        "explanation": "The model was trained on many labelled leaf photos, so it can recognise the pattern of each disease in a new photo."
      }
    ]
  }
]

// The 3 projects from content.json (demo mode only)
const projectContent = [
  {
    "title": "House price prediction",
    "brief": "A property company wants to estimate what a house will sell for from its features (size, rooms, location, age). Build a model that predicts the sale price and explain which features matter most.",
    "suggested_data": "Kaggle: House Prices - Advanced Regression Techniques (check the licence before use)",
    "milestones": [
      "Understand the brief and the data",
      "Clean the data and explore it (5 findings)",
      "Build a baseline and a linear regression model",
      "Improve it (new features, a tree-based model)",
      "Evaluate with MAE, RMSE and R² and explain the results",
      "Write the README and submit"
    ],
    "marking": null,
    "pass_percent": null,
    "unlockChapter": 17,
    "afterModule": "Predicting numbers (regression)"
  },
  {
    "title": "Customer churn prediction",
    "brief": "A telecom company is losing customers. Predict which customers are likely to leave (churn) and recommend who the company should contact first, explaining the cost of each type of mistake.",
    "suggested_data": "Telco Customer Churn sample dataset (IBM, on Kaggle; check the licence before use)",
    "milestones": [
      "Understand the brief and the cost of each type of error",
      "Clean the data and explore churn patterns",
      "Build a baseline and a logistic regression model",
      "Try a random forest and handle the unbalanced classes",
      "Choose a threshold and turn results into a list of customers to contact",
      "Write the README and submit"
    ],
    "marking": null,
    "pass_percent": null,
    "unlockChapter": 24,
    "afterModule": "Predicting categories (classification)"
  },
  {
    "title": "Credit risk prediction (capstone)",
    "brief": "A lender wants to estimate how likely an applicant is to fail to repay a loan. Build a well-tested model, check that it treats groups fairly, explain its decisions, and serve it as an API.",
    "suggested_data": "Statlog (German Credit Data) from UCI, or Kaggle: Give Me Some Credit (check the licence before use)",
    "milestones": [
      "Understand the brief and the possible harm to applicants",
      "Clean the data and explore it",
      "Build a pipeline and a baseline model",
      "Improve it with gradient boosting, tuning and cross-validation",
      "Check fairness across groups and explain the model's decisions",
      "Save the model, serve it as an API, write the README and submit"
    ],
    "marking": {
      "Data cleaning and exploration": 20,
      "Modelling and improvement": 25,
      "Evaluation (right metrics, fair test)": 20,
      "Responsible ML (fairness, limits)": 15,
      "README and communication": 20
    },
    "pass_percent": 70,
    "unlockChapter": 34,
    "afterModule": "Better models"
  }
]

const doneCount = 7
const chapters = modules
  .flatMap(([module, titles]) => titles.map((title) => ({ module, title })))
  .map((c, i) => ({ ...c, id: i + 1 }))

// The learning path, as the backend would send it
function demoLearn() {
  const steps = modules.map(([title]) => {
    const list = chapters.filter((c) => c.module === title).map((c) => ({ id: c.id, title: c.title, position: c.id, done: c.id <= doneCount, open: c.id <= doneCount + 1, duration_min: null }))
    const done = list.filter((c) => c.done).length
    const status = done === list.length ? 'done' : list.some((c) => c.id === doneCount + 1) ? 'current' : 'locked'
    return { kind: 'module', title, chapters: list, done, total: list.length, status }
  })
  projectContent.forEach((p, i) => {
    const at = steps.findIndex((s) => s.title === p.afterModule)
    steps.splice(at + 1 + i, 0, { kind: 'project', ...demoProjects()[i] } as never)
  })
  const next = chapters[doneCount]
  return {
    track: { id: 'machine-learning', title: 'Machine Learning' },
    done: doneCount, total: chapters.length, needed: Math.ceil(chapters.length * 0.8), percent: Math.round((doneCount / chapters.length) * 100),
    streak: 5, week: [true, true, true, false, false],
    next: { id: next.id, title: next.title, module: next.module, position: next.id },
    steps,
  }
}

// The projects list: the first is done, the second is in progress, the third is locked
function demoProjects() {
  const status = ['reviewed', 'progress', 'locked']
  return projectContent.map((p, i) => ({
    id: i + 1, position: i + 1, title: p.title, status: status[i], steps_done: [6, 2, 0][i], steps_total: p.milestones.length, score: null,
    pass_percent: p.pass_percent, capstone: p.marking !== null, unlocked: i < 2, unlock_text: `Unlocks after chapter ${p.unlockChapter}`,
  }))
}

// One project in full (no coach chat in the demo)
function demoProject(path: string) {
  const i = Math.min(Math.max(Number(path.split('?')[0].split('/')[3]) - 1, 0), 2)
  const p = projectContent[i]
  const summary = demoProjects()[i]
  const milestones = p.milestones.map((title, n) => ({ title, status: n < summary.steps_done ? 'done' : 'todo', submission: '' }))
  return { ...summary, brief: p.brief, suggested_data: p.suggested_data, marking: p.marking, milestones, current: Math.min(summary.steps_done, 5), messages: [] }
}

// Three clearly fake opportunities, so the demo shows how listings look (not real ones)
const demoOpportunities = [
  { id: 1, title: 'Sample job (demo)', organisation: 'Sample company', type: 'Job', location: 'Remote, Nigeria' },
  { id: 2, title: 'Sample internship (demo)', organisation: 'Sample company', type: 'Internship', location: 'Remote' },
  { id: 3, title: 'Sample event (demo)', organisation: 'Sample organiser', type: 'Event', location: 'Ilorin' },
].map((o) => ({ ...o, deadline: null, deadline_text: '', official_link: '', description: 'This is a sample listing for the demo. Real listings are checked by the Skillstair team.', flyer_url: '', track_id: 'machine-learning', matches_track: true, saved: false }))

// One lesson, as the backend would send it (no video in the demo)
function demoChapter(path: string) {
  const chapter = chapters.find((c) => c.id === Number(path.split('?')[0].split('/')[3])) ?? chapters[0]
  const real = chapter.id <= 2 ? realLessons[chapter.id - 1] : null
  const questions = (real?.quiz ?? []).map((q, i) => ({ id: i + 1, question: q.question, options: q.options, chosen: null, correct_index: null, explanation: null }))
  return {
    id: chapter.id, title: chapter.title, module: chapter.module, position: chapter.id, total: chapters.length, video_url: '',
    duration_min: real?.duration ?? null, practice_task: real?.practice ?? '', done: chapter.id <= doneCount, questions, next_id: chapter.id + 1,
  }
}

const demo: Record<string, unknown> = {
  '/api/me': { id: 'demo', full_name: user.name, track_id: 'machine-learning', is_admin: false, portfolio_public: false },
  '/api/tracks': [
    { id: 'machine-learning', title: 'Machine Learning', status: 'active', level: 'Beginner (a little Python helps)', device: 'Laptop recommended; a phone is fine for videos', summary: 'Learn to build models that make predictions from data, from your first dataset to a model running in an app.' },
    { id: 'digital-marketing-ai', title: 'Digital Marketing with AI', status: 'coming_soon' },
    { id: 'data-analysis', title: 'Data Analysis', status: 'coming_soon' },
    { id: 'ai-automation-agents', title: 'AI Automation & Agents', status: 'coming_soon' },
    { id: 'ai-engineering', title: 'AI Engineering', status: 'coming_soon' },
  ],
  '/api/learn': demoLearn,
  '/api/opportunities': demoOpportunities,
  '/api/opportunities/:id': (path: string) => demoOpportunities[Number(path.split('/')[3]) - 1] ?? demoOpportunities[0],
  '/api/projects': demoProjects,
  '/api/projects/:id': demoProject,
  '/api/chapters/:id': demoChapter,
}

// Finds the demo answer for a backend path (numbers in the path become :id)
export function demoData(path: string) {
  const key = path.split('?')[0].replace(/\/\d+/g, '/:id')
  const value = demo[key]
  if (value === undefined) throw new Error('This page has no demo yet. Create an account to see it.')
  return typeof value === 'function' ? value(path) : value
}
