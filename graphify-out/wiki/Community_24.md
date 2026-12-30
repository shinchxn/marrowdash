# Community 24

> 28 nodes · cohesion 0.10

## Key Concepts

- [CdpClient](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L11) (15 connections)
- [clear()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L1) (12 connections)
- [ToolSandbox](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L6) (9 connections)
- [._bundleSource()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L20) (9 connections)
- [release()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L23) (8 connections)
- [terminate()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L165) (7 connections)
- [verifyIntegrity()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L117) (7 connections)
- [assertNoExternalImports()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L107) (6 connections)
- [.invoke()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L63) (6 connections)
- [.failAll()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L119) (4 connections)
- [sandbox.js](file:///D:/projects/marrowdash/runtime/sandbox.js#L1) (3 connections)
- [sandbox.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/sandbox.js#L1) (3 connections)
- [sandbox.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/sandbox.js#L1) (3 connections)
- [sandbox.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L1) (3 connections)
- [.dispose()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L93) (3 connections)
- [.close()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/turn-control.js#L77) (3 connections)
- [.evaluate()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L182) (2 connections)
- [.onEvent()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L158) (2 connections)
- [.send()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L69) (2 connections)
- [.track()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L93) (2 connections)
- [.waitOpen()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L55) (2 connections)
- [.resetHistory()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/engine.js#L137) (2 connections)
- [._ensure()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js#L33) (2 connections)
- [.close()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L199) (1 connections)
- [.constructor()](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs#L22) (1 connections)
- *... and 3 more nodes in this community*

## Class Diagram

```mermaid
classDiagram
    class CdpClient {
        +cdp_client.mjs()
        +.constructor()
        +.connect()
        +.waitOpen()
        +.send()
        +.track()
        +.expire()
        +.failAll()
        +.receive()
        +.onEvent()
    }
    class ToolSandbox {
        +sandbox.js()
        +.constructor()
        +._bundleSource()
        +._ensure()
        +.invoke()
        +.dispose()
        +sandbox.js()
        +sandbox.js()
        +sandbox.js()
    }
```

## Relationships

- No strong cross-community connections detected

## Source Files

- [D:\projects\marrowdash\runtime\sandbox.js](file:///D:/projects/marrowdash/runtime/sandbox.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\sandbox.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/sandbox.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\sandbox.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/sandbox.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\engine.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/engine.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\generated\agent-runner.bundle.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\sandbox.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/sandbox.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\turn-control.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/turn-control.js)
- [D:\projects\marrowdash\tests\linking\chrome\cdp_client.mjs](file:///D:/projects/marrowdash/tests/linking/chrome/cdp_client.mjs)

## Audit Trail

- EXTRACTED: 92 (77%)
- INFERRED: 28 (23%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*