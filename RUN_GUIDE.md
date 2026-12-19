# Run CloudWise in VS Code (5 minutes)

1. Install Node.js 18+ from nodejs.org. Check: `node -v`
2. Unzip, then `File > Open Folder` -> the `cloudwise` folder in VS Code
3. Open the terminal (Ctrl + `) and run:

```bash
npm install
npm test          # 7 tests should pass
npm run dev
```
4. Open http://localhost:3000  (dashboard)  and  http://localhost:3000/health

Locally no database setup is needed: scenarios are saved to `.data/scenarios.json`.

## Deploy (free, no card)
1. Create a free Neon account (college email) -> new project -> copy the connection string.
2. Push the project to your PUBLIC GitHub repo (commit every few hours!):
   `git init && git add . && git commit -m "init" && git remote add origin <url> && git push -u origin main`
3. vercel.com -> Add New Project -> import the repo. Add environment variables:
   `DATABASE_URL` (Neon string), `ROLL_NO` (your roll number), optional `HF_TOKEN`.
4. Deploy. Open `<url>/health` -> should show your roll_no and commit.
5. Open the app once a day for 7 days after the deadline.

## Try the API
```bash
curl -X POST http://localhost:3000/api/estimate -H "Content-Type: application/json" -d '{"template":"college-erp","users":800,"storageGb":100,"dataOutGb":50,"dataOnCampus":true}'
```
