/* Plain one-liners for each project, shared by the home grid and the project pages. */
window.ONE_LINERS = {
  digitwin: "Central London rebuilt from OpenStreetMap. Break a water main and watch which buildings go dry.",
  signalops: "Takes a pile of messy store feedback and turns it into a weekly to-do list for each region.",
  atlas: "My own productivity app: tasks, a calendar and a board, synced through Supabase and installable as a PWA.",
  winspark: "Drives Windows apps for you by reading their UI Automation tree, with a desktop console to run it.",
  quantum: "Build a quantum circuit in the browser and watch the state vector and Bloch sphere change as you go.",
  mantis: "Record a browser task once, then replay it on a schedule with new inputs, retries and logs.",
};
/* Project pages as lessons, in Varshith's voice. Every fact here comes from the project data and repos. */
window.LESSONS = {
  digitwin: {
    hook: "I rebuilt central London in a browser so I could break its water pipes on purpose.",
    numbers: [["183", "buildings go dry when one trunk main bursts"], ["79", "trips rerouted when Blackfriars Bridge closes"], ["50", "mm of rain an hour in the storm scenario"], ["10", "features working today"]],
    chapters: [
      { t: "The problem", p: [
        "Infrastructure fails in chains. One pipe bursts, and suddenly it’s buildings without water, a road that has to close, and a repair crew that needs the fastest way in.",
        "Nobody sees that chain until it’s already happening. I wanted to watch it happen first, on a map that’s actually the city." ],
        q: "One burst pipe is never one event." },
      { t: "How it works", p: [
        "The city is real. Cesium draws the terrain and the buildings, and the roads and water mains come straight from OpenStreetMap through the Overpass API.",
        "A FastAPI backend turns the water network into a NetworkX graph and pushes pressure out from the source nodes. Tell it which pipes are broken and it hands back a new pressure for every segment, and the viewer recolours the city in place." ],
        flow: ["OpenStreetMap", "Overpass API", "GeoJSON", "NetworkX graph", "Pressure solve", "3D city"] },
      { t: "The hard part", p: [
        "Drawing London was the easy bit. The work was all in the middle.",
        "Overpass goes down, so everything caches and falls back to local GeoJSON. Map data is messy, so it gets cleaned until the graph is honest enough to simulate. And the 3D scene has to follow the simulation without redrawing the whole city every time something changes." ],
        q: "Drawing London was the easy bit. The work was all in the middle." },
      { t: "Then it kept growing", p: [
        "Once water worked, everything else wanted in. Traffic that reroutes around closed roads. An incident timeline that plays a burst through isolation, repair and the road reopening. Storm drainage that floods streets to a real depth. A* routing for the repair crew.",
        "And a street view, so you can stand on the bridge you just closed." ] },
    ],
    caps: ["A trunk main bursts. Pressure drops around it and 183 buildings go dry.", "Central London from local OpenStreetMap data. No token, no internet.", "Close Blackfriars Bridge and 79 trips have to find another way.", "Standing on the closed bridge, with simulated traffic around me.", "50 mm of rain in an hour. Streets flood, roads close, drains fill up."],
    takeaways: ["Use the real city, not a stand-in. The bugs you find are the real bugs.", "Most of the engineering lives in the boring middle: caching, fallbacks, cleanup.", "Let the 3D view follow the simulation, never the other way round."],
  },

  signalops: {
    hook: "1,500 messy messages a week, in four languages. One short to-do list per region.",
    numbers: [["60", "stores across five regions"], ["1,500", "messages a week to read"], ["0.945", "classification score, against a 0.579 baseline"], ["64", "tests on synthetic data"]],
    chapters: [
      { t: "The problem", p: [
        "A grocery chain with 60 stores gets about 1,500 messages a week. Reviews, app comments, staff shift notes, call-centre transcripts. In English, Hinglish, and Tamil and Marathi typed in Latin letters, with typos and emojis everywhere.",
        "Somewhere in that pile is a broken freezer, a mislabelled allergen, a rude billing counter. Head office hears about it weeks later." ],
        q: "The value is a short list that somebody owns, with a deadline on it." },
      { t: "How it works", p: [
        "Every message gets three labels: what kind of issue it is, how bad it is, and whether anyone can actually act on it.",
        "Actionable ones go to the team that owns them, with an escalation level and a deadline. The same incident reported through three channels becomes one. Every week, each region gets a one-page brief: the top five issues, real quotes as evidence, and which way the trend is heading." ],
        flow: ["Reviews, notes, calls", "Type, severity, actionable", "Merge duplicates", "Route to an owner", "Weekly brief"] },
      { t: "No peeking at the future", p: [
        "The early-warning detector is the part I’m proudest of. For any week, it only looks at feedback up to that Sunday. No borrowing from data it couldn’t have had.",
        "It compares each store with its own normal, pulled toward the chain average, and only raises a flag on a small, sharp rise with at least two messages behind it." ],
        q: "A detector that sees the future in testing is lying to you." },
      { t: "Keeping it honest", p: [
        "On the hackathon data, cross-validated classification scored 0.945 against a 0.579 baseline, and 97% of the messages it called actionable really were.",
        "The dashboard is FastAPI with a Leaflet map of the stores, and it holds zero analysis logic. Every threshold, window and deadline lives in one config file, and 64 tests run against small synthetic data." ] },
    ],
    caps: ["One region’s week, on a synthetic demo dataset.", "Who has to act this week, and when it escalates.", "Every store on the map: this week’s problems and the last one fixed."],
    takeaways: ["Make the output a short list with an owner and a deadline.", "Never let a detector see the future while you test it.", "Keep logic out of the UI and every number in one config file."],
  },

  atlas: {
    hook: "A productivity app that works exactly the same with an account or without one.",
    numbers: [["2", "backends behind one interface"], ["0", "accounts needed in local mode"], ["3", "views: today, board, calendar"], ["9", "features shipped"]],
    chapters: [
      { t: "Why another to-do app", p: [
        "Fair question. I wanted somewhere quiet for tasks, notes and time. Keyboard first, no notifications fighting for attention, and fast enough that writing something down costs nothing.",
        "The to-do list wasn’t the interesting part, though." ] },
      { t: "One app, two backends", p: [
        "Atlas runs entirely on your device with no account, or on Supabase with realtime sync. The interface can’t tell the difference.",
        "That’s one store abstraction sitting over two backends, with Zustand holding the UI state." ],
        flow: ["React UI", "Zustand state", "Store layer", "Local storage or Supabase"],
        q: "The interface doesn’t know which backend it’s talking to. That’s the point." },
      { t: "Never wait on the network", p: [
        "Every change applies instantly and reconciles with the server afterwards. Realtime subscriptions keep your other sessions up to date.",
        "The surface is Radix primitives, dnd-kit for dragging things around and FullCalendar for time. It installs as a PWA, works offline, and has shortcuts for everything I do often." ] },
    ],
    caps: ["Today, in local mode, with example data.", "The board.", "The calendar, with a tray for things that don’t have a time yet."],
    takeaways: ["Put the abstraction exactly where the backend might change.", "Optimistic updates are what make an app feel instant.", "Keyboard first is a feature, not a nice-to-have."],
  },

  winspark: {
    hook: "Software that drives other software. WhatsApp Desktop, no API, no screenshots.",
    numbers: [["3", "second poll loop"], ["121", "pytest tests"], ["1", "thread owns every UI Automation call"], ["0", "screenshots or OCR in the loop"]],
    chapters: [
      { t: "The problem", p: [
        "A lot of real work still lives in desktop apps with no API. Automating them means fighting an interface that was never meant to be automated.",
        "And the failure cases matter more than the happy path. Sending a message twice is worse than missing one." ],
        q: "A duplicate message costs more than a missed one." },
      { t: "How it works", p: [
        "WinSpark reads WhatsApp Desktop’s chat list through the Windows UI Automation tree, the same tree screen readers use. It registers every chat it finds, and for the ones you switch on, it runs a webhook loop.",
        "Every three seconds: save, call the webhook, save, send the reply, check it actually went. A send only counts once WhatsApp clears the compose box." ],
        flow: ["Chat list via UIA", "Save", "Webhook", "Save", "Send", "Verify"] },
      { t: "Failure first", p: [
        "State is written before every step that can’t be undone, so after a crash it knows exactly what the outside world has already seen. A crash halfway through a webhook parks the message instead of retrying it blind.",
        "MongoDB is the source of truth, with a JSON mirror written atomically beside it. If the database goes down, WinSpark slows down instead of stopping." ] },
      { t: "Proving it", p: [
        "121 pytest tests cover the row parser against strings captured from a live window, the webhook retry rules, the storage guarantees, the whole pipeline against a real HTTP server, and restart recovery." ],
        q: "If you can’t prove the message went, it didn’t." },
    ],
    caps: ["The main window, with demo contacts from the project’s docs."],
    takeaways: ["Write state down before anything you can’t take back.", "Prove a side effect happened. Never assume it.", "One thread owns the UI. Everything else waits its turn."],
  },

  quantum: {
    hook: "Drag a gate onto a wire and watch the quantum state change while you do it.",
    numbers: [["6", "qubits"], ["200", "gates per circuit"], ["16", "thousand shots in the measurement lab"], ["19", "API tests"]],
    chapters: [
      { t: "Why equations weren’t enough", p: [
        "Quantum states are hard to feel from equations alone. I wanted to see them.",
        "Like watching a CNOT take two independent Bloch spheres and pull both dots inside, while the entanglement reading climbs from 0 to 1." ],
        q: "I wanted to see the state change, not just read about it." },
      { t: "How it works", p: [
        "Build circuits up to six qubits and 200 gates. Drag a gate onto a wire, or pick one and click. Everything updates together: probabilities, the statevector written out as kets with phases, a Bloch sphere per qubit, and the density matrix as a heatmap with purity and entanglement.",
        "Underneath, a Flask API wraps Qiskit. Every change returns the whole new circuit state, so the React frontend stays a thin view." ],
        flow: ["Drag a gate", "Flask API", "Qiskit", "Full state back", "Kets, charts, Bloch"] },
      { t: "Making it a tool", p: [
        "A slider replays the circuit one gate at a time. A measurement lab samples 256 to 16k shots, with optional depolarizing noise. OpenQASM import and export, share links that keep the circuit in the URL instead of on my server, a PDF report, a command palette, and a phone layout." ] },
      { t: "What broke", p: [
        "Before putting it here, I audited it and found two real bugs. An absurd angle like 1e308 was accepted, then crashed the PDF report. And a stats label was getting clipped.",
        "Angles are now capped at ±100π, for typed gates and imported QASM alike, with regression tests. Every input is checked at the door, and angle expressions are parsed without eval." ],
        q: "Audit it before you show it off. That’s how I found both bugs." },
    ],
    caps: ["Three qubits, live: kets with phases, purity and entanglement.", "Exact probabilities next to a noisy 1,024-shot run.", "A Bloch sphere per qubit. Pure states sit on the surface, entangled ones fall inside."],
    takeaways: ["Return the whole state from every change and the UI stays simple.", "Parse user maths yourself. Never eval it.", "Audit before you publish. I found two bugs that way."],
  },

  mantis: {
    hook: "Record a browser task once. Replay it on a schedule, with a paper trail.",
    numbers: [["1", "recording serves many inputs"], ["24", "hour live schedule timeline"], ["2", "API bugs found by rebuilding the UI"], ["0", "Node tooling needed in production"]],
    chapters: [
      { t: "The problem", p: [
        "A one-off browser script works until it doesn’t, and nobody notices when it breaks.",
        "Driving a browser is the easy part. Making it last is the real job: knowing which runs failed and why, retrying without doing the work twice, and handing it to someone who didn’t write it." ],
        q: "Driving a browser is easy. Making it last is the job." },
      { t: "How it works", p: [
        "You record a browser session. Mantis wraps Playwright’s codegen and turns that recording into a runnable test, parameterised so one recording works for many inputs, with fallbacks and retries for the selectors that will drift.",
        "An Express server runs the dashboard, Socket.IO streams progress live, and SQLite keeps the run history, the audit log and the analytics." ],
        flow: ["Record a session", "Playwright codegen", "Parameterised workflow", "Schedule and retry", "Audit log"] },
      { t: "A console people can run", p: [
        "The console is React and TypeScript, built straight into Express’s static folder, so production needs no Node tooling. Schedules sit on a live 24-hour timeline, routine scheduler noise stays out of the activity feed, and there’s a command palette and a dark theme." ] },
      { t: "What broke", p: [
        "Rebuilding the console exposed two bugs in the old page. The run-test call was sending the wrong field names, and the test list was reading the wrong response key. Both are fixed." ],
        q: "Rewrite the UI and you’ll find the API bugs." },
    ],
    caps: ["Overview: a live day timeline, a countdown to the next run, and the activity feed.", "SDS automation: paste products, or run a saved list.", "Schedules, sorted by next run and plotted on the day."],
    takeaways: ["Record once, parameterise everything.", "If nobody can see the failures, the automation isn’t finished.", "Make it something other people can operate."],
  },
};
