export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.65 "DM Sans", system-ui, -apple-system, sans-serif; background: #FAF7F0; color: #171614; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2.5rem 2rem; border: 1px solid #DCD3C4; border-radius: 1.75rem; background: #FAF7F0; box-shadow: 0 28px 56px -28px rgba(46, 34, 29, 0.28); }
      h1 { font-family: "Playfair Display", Georgia, serif; font-size: 1.6rem; font-weight: 500; color: #3A2E26; margin: 0 0 0.5rem; }
      p { color: #6B6257; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.7rem 1.5rem; border-radius: 999px; font: inherit; font-size: 12px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #2E221D; color: #FAF7F0; }
      .secondary { background: transparent; color: #171614; border-color: #2E221D; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
