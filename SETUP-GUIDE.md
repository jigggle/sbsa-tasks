# Setup guide: put the Singapore Baseball task tracker online

This guide takes about 30 minutes. You do not need to write any code. You will use three free websites:

1. **Supabase** keeps the data (the tasks and steps).
2. **GitHub** holds a copy of the project files so Vercel can read them.
3. **Vercel** runs the website and gives you a web address.

Button names below are written in **bold**. Websites change their screens now and then. If a button is named slightly differently, look for the closest match. The screens were described from memory, not checked live.

Before you start: unzip the project zip into a folder on your computer. Keep that folder open.

---

## Part 1: Create the database (Supabase)

1. Go to **supabase.com** and click **Start your project**. Sign up (the **Continue with GitHub** or email option is fine).
2. Click **New project**. If it asks for an organization, accept the default one.
3. Fill in:
   - **Name**: `sbsa-tasks`
   - **Database password**: click **Generate a password**, then **copy it and save it somewhere safe** (a notes app is fine). You need it in Part 2.
   - **Region**: pick **Southeast Asia (Singapore)**.
   - Plan: **Free**.
4. Click **Create new project**. Wait 1 to 2 minutes until the dashboard appears.
5. In the left bar click **SQL Editor**, then **New query**.
6. Open the file `db/schema.sql` from the unzipped folder with Notepad. Select all (Ctrl+A), copy (Ctrl+C), paste into the Supabase editor, then click **Run**. You should see "Success. No rows returned".
7. Click **New query** again. Open `db/seed.sql`, copy everything, paste, click **Run**. This adds the groups (U10, U12 and so on) and three sample tasks. You will delete the samples later.
8. Check: in the left bar click **Table Editor**. You should see the tables `categories`, `tasks`, `task_steps` and `task_events`. Click `categories`: ten rows.

## Part 2: Copy the database address

1. At the top of the Supabase page click **Connect**.
2. Find the **Transaction pooler** option (it may be under **Connection string** then **Method**). Choose it.
3. Copy the long address that starts with `postgresql://`. It contains the text `[YOUR-PASSWORD]`.
4. Paste it into a notes app and replace `[YOUR-PASSWORD]` (including the square brackets) with the database password you saved in Part 1, step 3.
   - If the password has symbols like `@` or `#`, the address may break. Easiest fix: in Supabase go to **Project Settings**, then **Database**, click **Reset database password**, choose a password with only letters and numbers, and use that.
5. Keep this finished address. It is a secret: do not send it to anyone or put it in a chat. Call it **your database address**.

## Part 3: Put the files on GitHub

1. Go to **github.com** and sign up or sign in.
2. Click the **+** at the top right, then **New repository**.
3. **Repository name**: `sbsa-tasks`. Choose **Private**. Click **Create repository**.
4. On the next page click the link **uploading an existing file**.
5. Open your unzipped folder. Select **everything inside it** (all files and folders, but not the folder itself) and drag them into the GitHub page. Wait for the upload bars to finish.
6. Scroll down and click **Commit changes**.
7. Check the repository page: you should see `package.json`, `src`, `db` and `README.md` at the top level (not inside another folder).

## Part 4: Put the website online (Vercel)

1. Go to **vercel.com** and click **Sign Up**. Choose **Continue with GitHub** and allow it.
2. Click **Add New...**, then **Project**.
3. Find `sbsa-tasks` in the list and click **Import**. (If it is not listed, click **Adjust GitHub App Permissions** and allow that repository.)
4. Leave **Framework Preset** as **Next.js**. Do not change the other build settings.
5. Open the **Environment Variables** section and add one:
   - **Name**: `DATABASE_URL`
   - **Value**: paste **your database address** from Part 2.
   - Click **Add**.
6. Click **Deploy**. Wait 1 to 3 minutes. When you see the confetti page, click **Continue to Dashboard**.
7. Click **Visit**. This is your website address (it ends in `.vercel.app`).

## Part 5: Check it works

1. The page should show the group buttons (U10, U12 and so on) and three sample tasks. There must be **no yellow "Demo mode" bar** at the top. If you see it, go to Part 6.
2. Click **+ New task**, type a title, click **Create task**. Refresh the page: the task is still there. That means the database is connected.
3. Open a sample task, click **Remove task**, and confirm. Do the same for the other two samples when you are ready.

## Part 6: If something is wrong

- **Yellow "Demo mode" bar shows**: the `DATABASE_URL` variable is missing. In Vercel open your project, click **Settings**, then **Environment Variables**, add it, then go to **Deployments**, click the three dots on the top one, click **Redeploy**.
- **"Something went wrong" or a blank page after setup**: the database address is probably wrong (usually the password). Redo Part 2 and replace the value in Vercel (**Settings**, **Environment Variables**, **Edit**), then **Redeploy**.
- **No groups appear**: you skipped step 7 in Part 1. Run `db/seed.sql` again. It is safe to run twice.

## Part 7: Turn on accounts and sign-in

Do these in order. Never type a password into a chat, email or any file in the project.

1. **Update the database.** In Supabase open **SQL Editor**, then **New query**. Open `db/migrations/001_accounts.sql`, copy everything, paste, click **Run**. It is safe to run twice.
2. **Add two settings in Vercel.** Open your project, click **Settings**, then **Environment Variables**. Add:
   - `SESSION_SECRET`: a long random text, at least 32 characters. To make one, open a terminal in the project folder and run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, then copy the result. Keep it private.
   - `ADMIN_SETUP_TOKEN`: a temporary setup code only you know: at least 16 letters and numbers, no spaces or quotes (for example, 16 random letters and numbers). If it is shorter, setup will not work.
   Then go to **Deployments**, click the three dots on the top one, click **Redeploy**.
3. **Create the first admin.** Open your website address followed by `/setup`. Type the setup code, your details, and choose your own password right there.
4. **Remove the setup token.** In Vercel delete `ADMIN_SETUP_TOKEN` from **Environment Variables** and **Redeploy**. The setup page stops working.
5. **Add staff.** Make a CSV file with the columns `name,email,role` (and optionally `group`). Save it outside the project folder, or in a folder called `private`. Sign in, open **Admin**, then **Import**, and click **Preview**. Check the list, then click **Apply**. Hand out each one-time password privately (in person or a private message), and ask people to change it at first sign-in.

## Good to know

- **Sign-in**: everyone uses their own account (see Part 7). Only signed-in staff can see tasks.
- **Changing the website later**: edit files on GitHub (or upload new ones). Vercel redeploys by itself.
- **Free plans** are enough for a small team. Supabase pauses free projects after a week with no use. If that happens, open Supabase and click **Restore project**.
- **Never share** your database password or database address.
