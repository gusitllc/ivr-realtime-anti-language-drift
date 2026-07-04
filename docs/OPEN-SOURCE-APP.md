# Planned Open-Source Reference App

*The eventual goal: one runnable open-source application per article. This document
sketches the app that demonstrates the IVR-to-realtime anti-language-drift method
end to end.*

---

## 1. What it does

**Anti-Drift Voice-Handoff Sandbox** — a small, self-contained web application
that lets anyone:

1. **Simulate a DTMF IVR** — choose a "caller number" and press a language digit
   (1 = English, 2 = French, 3 = German, …), mimicking the IVR digit handler.
2. **Watch the carrier** — see the selection recorded in a caller-keyed,
   single-consumption carrier **and** appended to a simulated stateless redirect.
3. **Simulate a session open** — trigger the realtime bridge, which reads and
   **consumes** the carrier entry (read-once-then-delete).
4. **Configure fallbacks** — set a returning-caller stored preference, a persona
   default, and the platform default, then watch the **precedence resolver**
   choose the effective language.
5. **See the injected instruction** — the app displays the **exact** composed
   anti-drift instruction string, highlighting the imperative single-language
   clause and the explicit anti-mirroring clause.
6. **Replay edge cases** — restart (carrier loss → query-param fallback), a second
   call from the same number (single-consumption → no stale leakage), and a
   greeting-only vs. persistent-instruction comparison.

Its single most important demonstration: prove that a **one-shot greeting** drifts
while a **persistent anti-mirroring instruction** does not, and that the selection
**survives a stateless handoff** and is **consumed exactly once**.

## 2. Minimal architecture

```mermaid
flowchart LR
    UI["Static UI<br/>(vanilla JS + fetch)"] -- HTTP/JSON --> API["HTTP API<br/>(Node http server)"]
    API --> ENGINE["Handoff engine<br/>(src/anti-drift.js, this repo)"]
    ENGINE --> CAR[("Carrier<br/>in-memory or Postgres<br/>(src/schema.sql)")]
    API --> RESOLVE["/resolve<br/>precedence + trace"]
    API --> INJECT["/instruction<br/>composed directive"]
```

- **Engine** — the clean-room `src/anti-drift.js` from this repository, unchanged.
- **API** — a thin Node HTTP layer (no framework) exposing `POST /select`,
  `POST /open`, `POST /resolve`, `GET /instruction`, `POST /memory`.
- **Store** — in-memory by default; an optional Postgres adapter backed by
  `src/schema.sql` for the carrier and caller-memory tables.
- **UI** — a single static page (vanilla JS + `fetch`, no CDN, no framework) with
  a keypad, a fallback-config panel, and an instruction/trace panel.

## 3. How it maps to the invention

| App element | Whitepaper section | Requirement |
|-------------|--------------------|-------------|
| Keypad "press digit" | §7.1 record at DTMF selection | R1 |
| Carrier + simulated redirect param | §7.2 carry across stateless boundary | R2, R8 |
| "Open session" consumes carrier | §7.2 single-consumption | R3 |
| Fallback-config panel | §7.3 precedence sources | R4, R9 |
| Resolver trace panel | §7.3 precedence resolution | R4, R10 |
| Injected-instruction panel | §7.4 anti-drift instruction | R5, R6, R7 |
| Greeting-vs-persistent toggle | §7.5 persistence | R7 |
| Caller-memory editor | §7.6 update preference | R9 |

## 4. Deployment sketch (generic Kubernetes / AKS)

The app ships as a single container. The manifests below are **generic templates** —
no cluster-specific identifiers. Replace `REGISTRY`, image tag, and host as needed.

```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev || true
COPY . .
EXPOSE 8080
CMD ["node", "server.js"]
```

```yaml
# k8s/deployment.yaml (generic — fill in your own registry and host)
apiVersion: apps/v1
kind: Deployment
metadata:
  name: anti-drift-sandbox
  labels: { app: anti-drift-sandbox }
spec:
  replicas: 2
  selector: { matchLabels: { app: anti-drift-sandbox } }
  template:
    metadata: { labels: { app: anti-drift-sandbox } }
    spec:
      containers:
        - name: anti-drift-sandbox
          image: REGISTRY/anti-drift-sandbox:1.0
          ports: [ { containerPort: 8080 } ]
          env:
            - name: STORE_MODE
              value: "memory"        # or "postgres"
            - name: PLATFORM_DEFAULT_LANG
              value: "English"
          readinessProbe:
            httpGet: { path: /instruction, port: 8080 }
            initialDelaySeconds: 3
          resources:
            requests: { cpu: "50m", memory: "64Mi" }
            limits:   { cpu: "250m", memory: "128Mi" }
---
apiVersion: v1
kind: Service
metadata: { name: anti-drift-sandbox }
spec:
  selector: { app: anti-drift-sandbox }
  ports: [ { port: 80, targetPort: 8080 } ]
```

```bash
# Build, push, deploy (generic; substitute your registry/host)
docker build -t REGISTRY/anti-drift-sandbox:1.0 .
docker push REGISTRY/anti-drift-sandbox:1.0
kubectl apply -f k8s/deployment.yaml
kubectl rollout status deployment/anti-drift-sandbox
```

A Helm chart (`helm/anti-drift-sandbox`) would template the registry, image tag,
host, replica count, `STORE_MODE`, and `PLATFORM_DEFAULT_LANG` as values. No
secrets are required for the default in-memory mode; the Postgres mode reads its
connection string from a Kubernetes Secret you provide (never committed).

## 5. Roadmap

| Phase | Deliverable |
|-------|-------------|
| P0 | Wrap `src/anti-drift.js` in the Node HTTP API; in-memory carrier. |
| P1 | Static UI with keypad, fallback config, and instruction/trace panels. |
| P2 | Postgres adapter backed by `src/schema.sql`; `STORE_MODE=postgres`. |
| P3 | Greeting-vs-persistent drift comparison view. |
| P4 | Containerize; publish generic K8s/Helm manifests. |
| P5 | Property tests for single-consumption and precedence correctness. |

The app is intentionally dependency-light and framework-free so it remains a clear,
auditable demonstration of the disclosed method rather than a production product.
It contains **no** real telephony or LLM integration — it simulates both so the
**method** is what is on display.
