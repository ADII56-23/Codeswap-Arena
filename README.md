# CodeSwap Arena

### Create. Swap. Debug. Win.

CodeSwap Arena is a multiplayer coding competition platform where teams challenge each other by creating, swapping, and debugging intentionally modified programs.

Organizers can host multiple contests, manage teams, control competition rounds, and track results, while students can join directly using a contest code without creating an account.

##  How It Works

The competition follows a simple process:

1. **Join a Contest:** Students enter a contest code or PIN, provide their name or team name, and select an allowed programming language. No student account is required.

2. **Get Your Code:** Each team receives a ready-made program of approximately 40 lines, prepared by the contest organizer.

3. **Introduce Bugs:** Teams modify the given program by introducing up to 6 intentional errors. The platform validates the changes and ensures the original function signatures remain intact.

4. **Swap Anonymously:** Once submissions are ready, the platform anonymously exchanges modified programs between teams. A team never receives its own submission.

5. **Debug and Compete:** Teams inspect the received code, identify the errors, fix them, and submit their solutions for evaluation through automated test cases and organizer verification.

6. **Advance Through Rounds:** The competition runs across four rounds, each with a shorter time limit. Teams that successfully fix all errors have priority. If no team achieves a complete solution, advancement is based on the number of errors correctly fixed.

##  Key Features

###  Multiplayer Coding Competitions
- Multiple organizers can create and manage their own contests.
- Students can participate individually or as teams.
- Anonymous code swapping creates a competitive debugging experience.
- Four-round tournament progression with decreasing time limits.

###  Contest and Organizer Management
- Organizer registration and secure login.
- Role-based access control (RBAC).
- Support for multiple organizers and co-organizers.
- Granular permissions for contest management.
- Public contests and private PIN-protected contests.
  
###  Interactive Coding Environment
- Monaco Editor for an enhanced coding experience.
- Support for C, C++, Java, Python, and JavaScript.
- Ready-made programs supplied by organizers.
- Line-level change validation using LCS diff analysis.
- Maximum of 6 intentional modifications per submission.

###  Real-Time Competition
- Live communication powered by Socket.IO.
- Server-controlled countdown timers.
- Pause and resume controls for organizers.
- Automated anonymous team swapping.
- Organizer-controlled advancement between rounds.

###  Code Execution and Evaluation
- Judge0 API integration for online code execution.
- Local fallback runner for supported languages.
- Automated hidden test-case evaluation.
- Organizer verification of submitted solutions.
- Performance-based team advancement.

## Interface

### Dashboard
<img width="956" height="441" alt="image" src="https://github.com/user-attachments/assets/ab201421-d349-41a3-98f3-cc9eb55ce1f3" />

### Student code Arena
<img width="947" height="457" alt="image" src="https://github.com/user-attachments/assets/f8357bdb-35a5-4f84-94a7-fc9b3f4241a0" />

### Organizer Dashboard
<img width="957" height="466" alt="image" src="https://github.com/user-attachments/assets/26c15e8d-afa1-4590-a375-601805d3ffd0" />

### Code Swap management
<img width="957" height="447" alt="image" src="https://github.com/user-attachments/assets/1394a6ec-a905-425f-87cc-99d2c652a5c3" />

### Code Library
<img width="945" height="448" alt="image" src="https://github.com/user-attachments/assets/a9942331-915e-4ba1-9f36-30a7753bb7d3" />




## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS |
| Routing | React Router DOM |
| Code Editor | Monaco Editor |
| Backend | Node.js, Express.js |
| Real-Time Communication | Socket.IO |
| Authentication | JWT, bcryptjs |
| Database | PostgreSQL, Neon |
| Local Database | PGlite |
| Code Execution | Judge0 API |
| HTTP Client | Axios |
| Icons | Lucide React |

## ⚙️ Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm

### 1. Clone the Repository

```bash
git clone https://github.com/ADII56-23/Codeswap-Arena.git

cd Codeswap-Arena
```

### 2. Install Dependencies

Install the dependencies for the project:

```bash
npm run install:all
```

### 3. Configure Environment Variables

For local development, the application can use its embedded PGlite database.

For remote PostgreSQL and Judge0 integration, create a `.env` file inside the `backend` directory using the provided example:

```env
PORT=5000
DATABASE_URL=your_neon_postgresql_url
JWT_SECRET=your_secure_jwt_secret
JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
JUDGE0_API_KEY=your_rapidapi_key
```

Keep your actual credentials private. don't commit your `.env` file to GitHub.

### 4. Run Database Migrations and Seed Data

```bash
cd backend

node database/migrate.js

node database/seed.js
```

### 5. Start the Application

Return to the project root and start the development servers:

```bash
cd ..

npm run dev
```

The backend runs on port `5000`, while the frontend uses the configured Vite development server.

## demo 

### Student / Team Access

Students can join directly through the contest entry page without creating an account.

| Access Type | Code |
|---|---|
| Public Contest | `BUG2026` |
| Alternate Public Contest | `WEB2026` |
| Private Contest PIN | `889900` |

### Organizer Accounts

| Email | Password |
|---|---|
| alex@university.edu | Organizer@123 |
| sarah@techclub.org | Organizer@123 |

### Platform Administrator

| Email | Password |
|---|---|
| admin@codeswaparena.com | Admin@123456 |

**Note:** These are demonstration credentials for seeded environments. Do not use them in production.

## 🧪 Automated Testing

CodeSwap Arena includes an automated simulation script for testing competition workflows.

With the backend running on port `5000`, execute:

```bash
cd backend

node test/simulation.js
```

This can be used to verify the competition flow and identify issues during development.

## 🔮 Future Improvements

- Enhanced competition analytics and performance reports.
- More advanced debugging challenges.
- Improved leaderboard and ranking system.
- Additional programming language support.
- More detailed organizer dashboards.

## 👨‍💻 Author

**Aditya Kumar Nayak**

GitHub: [ADII56-23](https://github.com/ADII56-23)

## 📄 License

This project is licensed under the MIT License. See the `LICENSE` file for details.

---

**CodeSwap Arena — Create. Swap. Debug. Win.**
