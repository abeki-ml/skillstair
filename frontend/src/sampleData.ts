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

const demo: Record<string, unknown> = {
  '/api/me': { id: 'demo', full_name: user.name, track_id: 'machine-learning', is_admin: false, portfolio_public: false },
  '/api/tracks': [
    { id: 'machine-learning', title: 'Machine Learning', status: 'active', level: 'Beginner (a little Python helps)', device: 'Laptop recommended; a phone is fine for videos', summary: 'Learn to build models that make predictions from data, from your first dataset to a model running in an app.' },
    { id: 'digital-marketing-ai', title: 'Digital Marketing with AI', status: 'coming_soon' },
    { id: 'data-analysis', title: 'Data Analysis', status: 'coming_soon' },
    { id: 'ai-automation-agents', title: 'AI Automation & Agents', status: 'coming_soon' },
    { id: 'ai-engineering', title: 'AI Engineering', status: 'coming_soon' },
  ],
}

// Finds the demo answer for a backend path (numbers in the path become :id)
export function demoData(path: string) {
  const key = path.split('?')[0].replace(/\/\d+/g, '/:id')
  if (!(key in demo)) throw new Error('This page has no demo yet. Create an account to see it.')
  return demo[key]
}
