# Motion Field

A single-page 3D particle instrument controlled with a webcam and hand gestures. The complete site, including Three.js, MediaPipe, fonts, the hand model, and WebAssembly files, is bundled in `public`. No npm install or build step is needed.

## Run locally

From this folder, start Python's static file server:

```powershell
python -m http.server 8000 --directory public
```

Open <http://localhost:8000> and choose **Start hand tracking**. Browsers allow camera access on localhost and HTTPS. Choose **Explore without camera** to use pointer controls instead.

## Deploy to Vercel

Import this folder as a Vercel project. `vercel.json` selects the **Other** framework, skips install and build commands, and serves `public` as the output directory. The site is plain static HTML, CSS, JavaScript, and local assets.

## Gestures

- Move your hand to rotate the form and shift its color.
- Pinch once to move to the next form.
- Close your hand to expand the cloud.
- Hold one finger up to freeze the motion.

The 24,000-particle scene transitions between a sphere, heart, Saturn, flower, and fireworks burst. Hand landmarks are processed in the browser.
