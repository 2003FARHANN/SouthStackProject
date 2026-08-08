<<<<<<< HEAD
# SouthStack Studio — Clean Submit Build


A university-friendly distributed agentic AI coding system inspired by SouthStack-style browser IDEs.

## What it does

- Host creates a room and receives the user's high-level software prompt
- Host decomposes the prompt into file-level coding subtasks
- Some tasks are executed by the Host itself
- Other tasks are assigned to Peer laptops
- Each Peer runs a local WebLLM model in the browser
- Host monitors live status and merges results into the final project tree
- Host can speak the project prompt with the browser mic button
- WebLLM assistant chat supports both text and voice
- Multiple WebLLM models can be selected depending on device strength
- The app shell now bundles Monaco, JSZip, and the WebLLM runtime locally and caches visited assets for offline reuse
- The planner is stronger: if the host model is loaded, a planner agent first proposes a structured JSON task graph, with heuristic fallback

## Architecture

- **Backend:** Node.js + Express + WebSocket signaling server
- **Frontend:** Browser IDE with locally bundled Monaco Editor
- **Peer transport:** WebRTC data channels for host/peer agent traffic
- **Local LLM:** Multi-model WebLLM in browser workers
- **Task protocol:** JSON messages over WebRTC with WebSocket signaling fallback
- **Voice prompt + chat mic:** Web Speech API in supported browsers
- **Code execution:** Browser runtime for JS/HTML/Python plus optional local compiler or self-hosted Piston runner for many more languages

## Project structure

```text
southstack-distributed-agentic/
├─ package.json
├─ server.js
├─ compiler.js
├─ README.md
└─ public/
   ├─ index.html
   ├─ style.css
   ├─ app.js
   └─ webllm-worker.js
```

## Run

```bash
npm install
npm start
```

Open on the host laptop:

```text
https://localhost:3443
```

For peer laptops on hotspot/LAN, open the HTTPS LAN URL shown in the server terminal, for example:

```text
https://192.168.137.1:3443
```

Notes:
- The app also starts an HTTP listener on port 3000, but app pages are redirected to HTTPS so peer devices can use WebGPU/WebLLM more reliably.
- The bundled certificate is self-signed. The first time you open the HTTPS URL, choose **Advanced -> Proceed** once in the browser.

## How to demo

1. Open the app on the main laptop
2. Click **Create Room**
3. Open the HTTPS LAN URL from the host terminal on peer laptops
4. On peers:
   - choose role **Peer**
   - click **Load Model**
5. On the host:
   - keep role **Host**
   - click **Load Model** if you want host-side generation too
   - either type the project prompt or click **🎤 Voice Prompt** and speak it
   - click **Start Distributed Build**
6. Watch the task dashboard and merged files

## Execution support

### Built in now

- **JavaScript** runs in the browser worker
- **HTML** opens in a preview tab
- **Python** runs in the browser with Pyodide

### Optional broader language support

The **Run** button can also execute many other languages through one of these optional runners:

1. **Local compiler microservice** for C, C++, and Java
2. **Self-hosted Piston runner** for many languages such as C, C++, Java, Go, Rust, PHP, Ruby, C#, Kotlin, Swift, Scala, Lua, Perl, Haskell, Dart, and TypeScript

Start the included local compiler helper if you want C/C++/Java:

```bash
node compiler.js
```

Then set **Local Compiler URL** in the UI, for example:

```text
http://localhost:2000
```

For many more languages, run your own Piston instance and put its base URL in **Runner URL**. The official Piston project is open source and self-hostable. The public EMKC Piston API is no longer freely open and requires authorization as of February 15, 2026, so for a university demo you should plan on self-hosting instead.

## Notes

- Voice prompt and chat mic depend on browser support for the Web Speech API
- The UI shell is bundled locally and a service worker caches visited assets, so the app becomes much more offline-friendly after the first online load
- WebLLM model weights are still downloaded on first load and then reused from browser caches/IndexedDB
- Room state and signaling still use the lightweight WebSocket server, but task traffic and snapshot sync now prefer direct WebRTC channels
- Peers should load the WebLLM model before the host starts assigning tasks
- If a peer fails or disconnects, the host requeues the task
- “All languages runnable” is not realistic entirely offline in a browser app; this project now supports the practical hybrid model above

## Suggested report wording

> The system uses a Host-Peer distributed architecture. The Host decomposes a software request into file-level tasks and distributes them across multiple browser-based peer agents. Each peer runs a local WebLLM model to generate code autonomously, while the Host monitors progress, handles retries, and aggregates the generated outputs into a final project structure. The system also supports voice-based project prompting and hybrid code execution, combining browser-native runtimes with optional external runners for broader programming language support.


## Clean install

Use Command Prompt or PowerShell with `npm.cmd`:

```cmd
npm.cmd install
npm.cmd start
```

Open `https://localhost:3443` on the host and `https://HOST-IP:3443` on peers. Accept the self-signed certificate once on each laptop.

## Model loading notes

- Start with **Qwen2.5 Coder 0.5B** on every laptop.
- Use **Diagnostics** if model loading stalls.
- Use **Cancel** then **Retry** if the first load hangs.
- First-time model download still requires internet access on each laptop.
=======
# SouthStackProject
>>>>>>> 88b2a63f84c783f616c9f45e0108d529793a6ad6
