from database import Chapter, Project, QuizQuestion, SessionLocal, Track, create_tables

# The 5 tracks (from the design)
TRACKS = [
    ("marketing", "Digital Marketing with AI", "Beginner", "Phone is enough", "Social media, content, ads, AI writing"),
    ("data", "Data Analysis", "Beginner", "Phone to start", "Excel, SQL, Power BI, Python"),
    ("automation", "AI Automation & Agents", "Intermediate", "Laptop is best", "No-code workflows, simple AI agents"),
    ("ai", "AI Engineering", "Intermediate", "Laptop needed", "LLM apps, RAG, FastAPI"),
    ("ml", "Machine Learning Engineering", "Advanced", "Laptop needed", "Build, test and serve models"),
]

# Data Analysis: module name -> chapter titles (an outline for Faridat to review)
MODULES = {
    "Getting started": ["What data analysts do", "The tools you need", "Types of data", "Asking good questions"],
    "SQL basics": ["What is a database?", "SELECT and FROM", "Filtering with WHERE", "Sorting and limiting", "Counting with GROUP BY", "Joining tables"],
    "Excel for analysis": ["Spreadsheet basics", "Cleaning data in Excel", "Formulas and functions", "Lookups", "Pivot tables in Excel", "Charts in Excel"],
    "Power BI dashboards": ["Power BI overview", "Loading data", "Simple visuals", "Building a dashboard", "Sharing your report"],
    "Python for analysis": ["Python basics", "Intro to pandas", "Cleaning data with pandas", "Charts in Python", "Putting it together"],
}

STEPS = ["Understand the brief", "Prepare the data", "Do the analysis", "Build the result", "Write your findings", "Submit for review"]

# position, level, title, brief, milestones, unlock_after (chapter number)
PROJECTS = [
    (1, "Beginner", "Retail sales dashboard", "", STEPS, 10),
    (2, "Intermediate", "SQL customer analysis", "Which customers of an online shop buy again?",
     ["Understand the brief", "Load and clean the data", "Find repeat customers", "Revenue by month", "Write your findings", "Submit for review"], 16),
    (3, "Capstone", "Market price trends", "", STEPS, 21),
]


# Fills the database with starting data (does nothing if it is already filled)
def seed():
    create_tables()
    with SessionLocal() as db:
        if db.query(Track).first():
            return
        db.add_all([Track(id=i, title=t, level=lv, device=d, skills=s) for i, t, lv, d, s in TRACKS])
        db.flush()

        number = 0
        for module, titles in MODULES.items():
            for title in titles:
                number += 1
                db.add(Chapter(track_id="data", module=module, position=number, title=title))
        db.flush()

        for position, level, title, brief, steps, unlock in PROJECTS:
            db.add(Project(track_id="data", position=position, level=level, title=title, brief=brief, milestones=steps, unlock_after=unlock))

        # The one quick check question we know from the design
        pivot = db.query(Chapter).filter_by(title="Pivot tables in Excel").one()
        db.add(QuizQuestion(track_id="data", chapter_id=pivot.id, question='Where do you drag "Region" to get one row per region?',
                            options=["Values", "Rows", "Filters"], correct=1, explanation="Rows gives one row for each region."))
        db.commit()


if __name__ == "__main__":
    seed()
    print("Seed done.")
