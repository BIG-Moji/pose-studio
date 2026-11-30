# Gray Capture Pose Studio

A web app that turns reference photos (from Pinterest or your own shoots) into flat, faceless pose illustrations,
lets you add directions for each pose, and builds a numbered moodboard you can send to clients.

Everything runs in the browser. Photos are never uploaded anywhere. There is no server to pay for.

## What is in this folder

| File | What it is |
|---|---|
| `index.html` | The whole app. One file, no build step. |
| `worker.js` | Optional. A tiny free Cloudflare helper that lets the app read Pinterest links. |
| `README.md` | This guide. |

## The idea, in four parts

1. **Reference in.** A photo you like, from Pinterest or a past shoot.
2. **Illustrated out.** The photo becomes a flat, softly coloured figure with a blank face and no background,
   so a client looks at the pose, not at the person in the original photo.
3. **Direction attached.** Who does what ("Together / Her / Him") and props needed, written once and kept with the pose.
4. **Session moodboard.** Pick poses for one shoot, add the couple's name and date, and share a numbered image.
   Clients reply with the numbers they love, maybe, or want to skip.

## Put it online (GitHub Pages, same as your website)

1. Create a new GitHub repository, for example `pose-studio`.
2. Upload `index.html` to it (keep the name `index.html`).
3. Repository **Settings > Pages > Build and deployment**: choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then Save.
4. After a minute your app is at `https://<your-username>.github.io/pose-studio/`.
5. On your phone, open that link and use **Add to Home Screen** so it opens like an app.

Firebase Hosting works too: put `index.html` in your `public` folder and run `firebase deploy --only hosting`.

Your poses and sessions are saved in the browser on the device you use. Use **Settings > Download backup**
now and then, and to move to another device.

## Pinterest links (optional, free)

Browsers are not allowed to read Pinterest pages, so a pasted Pinterest link needs a small helper.
Without it the app still works: save the photo from Pinterest (long-press, Save image) and drop it into the app.

1. Make a free account at cloudflare.com (no card needed).
2. **Workers & Pages > Create > Create Worker**, name it `pose-helper`, press Deploy.
3. Press **Edit code**, delete what is there, paste in all of `worker.js`, press **Deploy**.
4. Copy the address it shows, like `https://pose-helper.yourname.workers.dev`.
5. In the app: **Settings > Pinterest link helper**, paste the address, press **Test**.
6. Recommended: in the Worker, **Settings > Variables**, add `ALLOWED_ORIGIN` with your app address
   (for example `https://yourname.github.io`) so only your app can use the helper.

Then paste a pin or board link on the Create tab. For a board you tick which photos to bring in.

Good to know:
- This is best effort. Pinterest has no free import service and changes its pages, so a link can stop working.
  Dropping the photo in always works.
- Private boards cannot be read.
- Pinterest photos belong to the people who made them. The app uses them only as pose references, saves your
  illustrated version, and keeps a link back to the pin. Moodboards show the illustrations, not the original photos.

## How the illustration works

- Smooths the photo while keeping edges, reduces it to a small set of flat colours, then softens those colours
  toward a warm, muted palette (Sand, Sage, Rose, Mono, Natural).
- **AI cutout** (Google MediaPipe, free, runs on the device) finds the people. The app removes the background and
  blanks each face with that person's own skin tone. The first use downloads a model of a few megabytes,
  so it needs an internet connection once per visit.
- If the AI cutout can't load, the app still works: use **Tap faces to blank them** and tap each face in the preview.
- Sliders for the number of colours and soft shading let you go flatter or more detailed.

## Settings you may want to change

At the top of the script in `index.html`:
- `MODEL_URL` and `MP_BASE` point to the AI model and library. To avoid relying on those hosts, download them and
  host them next to `index.html`, then change the two addresses.
- `WORK_MAX` (default 640) is the working size in pixels. Raise it for sharper results on a laptop, lower it if a phone feels slow.

## What was tested and what was not

Tested here: importing photos, the illustration step, blanking faces by hand, an AI-style mask (cutout and automatic
face blanking), saving to the library, sessions, and both moodboard layouts, at phone width.

Not tested here: downloading Google's AI model (this workspace cannot reach those hosts), and real Pinterest links
(the helper was checked against sample pages only). Check both on your first run and tell me what you see.
