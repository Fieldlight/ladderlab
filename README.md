# LadderLab Logix Trainer (web version)

A Logix-style ladder logic editor and simulator with six trainer modes (switch them with the Mode menu):
- Ladder Logic: 300 graded exercises in 12 levels
- Virtual Machines: 37 exercises on animated machines (conveyor, tank, cylinders, door, traffic lights, oven, elevator), each with a 3D view you can rotate and zoom
- Troubleshooting: 28 fault-finding exercises with I/O module LEDs, forces and trends
- HMI Programming: 20 exercises building PanelView-style operator screens
- Factory Builder: build your own conveyor lines on a factory floor (conveyors, box emitters, photo-eyes and colour/metal/height sensors, pushers, stoppers, bins, stack lights, operator panel), name their I/O tags and program them in ladder, with a 3D view; a free sandbox (empty floor, example line, sorting yard) with no grader
- Robot Programming: 32 exercises programming a 6-axis robot arm in a 3D cell, each in a FANUC-style teach pendant language (TP) or a KUKA-style KRL: jogging and teaching, motion, gripper, loops and I/O, palletizing, user and tool frames, machine tending and PLC handshakes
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


The robot arm is a generic 6-axis teaching robot: its dimensions, axis zero positions, limits and speeds are not those of any real model. The robot languages are simplified teaching subsets modelled on FANUC TP and KUKA KRL; this is not FANUC or KUKA software and is not affiliated with either company. FANUC and KUKA are trademarks of their owners.

The 3D views use three.js (three.min.js, MIT licence, Copyright 2010-2023 three.js authors).
