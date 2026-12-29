# Pulseboard frontend

Pulseboard is a campus polling app I built for the Hatchdev Docker and deployment assessment. It gives students a quick way to ask a question, send it to a group chat, and see how people voted.

[Open Pulseboard](https://pulseboard-debbybaks.vercel.app/) · [Backend repository](https://github.com/Debbybaks/pulseboard-api)

## What I built

The landing screen introduces the app. Poll browsing, poll creation, voting history, and the guide each have a dedicated view. A voter selects an answer before casting it and can open the results independently. Each poll has a shareable link that opens directly to it.

I built the interface with HTML, CSS, and JavaScript and deployed it to Vercel. It reads and writes poll data through the Render API. A browser ID associates votes with the current browser. The optional local profile stores a display name on that device.

## Run locally

Start the backend from its repository, then point `apiBase` in `config.js` to `http://localhost:10000`. Serve this directory with:

```sh
python3 -m http.server 5173
```

Open http://localhost:5173. For deployment, set the frontend’s API URL to the hosted backend and set the backend’s `FRONTEND_ORIGIN` to the exact frontend origin.

## Design reference

Vivian Ogbonna’s [SaySo](https://sayso-orpin.vercel.app/) was a reference for the polling workflow, particularly the separate vote, results, and share actions. Pulseboard uses its own layout, wording, visual design, and implementation.

**Deborah Oluwatosin Bakare** · [Debbybaks](https://github.com/Debbybaks)
