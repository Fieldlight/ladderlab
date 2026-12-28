# LadderLab Logix Trainer (web version)

A Logix-style ladder logic editor and simulator with 300 graded exercises.
It is a static website: plain HTML, CSS and JavaScript, with no server code and no build step.
Progress is saved in the visitor's browser (localStorage). File > Back Up Progress downloads a copy.

## Run it locally
Open a terminal in this folder and run `python -m http.server 8000`, then visit http://localhost:8000

## Host it on Render (free static site)
1. Put these files in a GitHub repository (the files at the top level, not inside a sub-folder).
2. On render.com: New > Static Site, and connect the repository.
3. Leave the Build Command empty and set the Publish Directory to `.`
   (or use New > Blueprint, which reads render.yaml and fills these in for you).
4. Click Create Static Site. Render gives you an address like https://ladderlab.onrender.com

It also works on any other static host: GitHub Pages, Netlify (drag the folder onto app.netlify.com/drop) or Cloudflare Pages.
