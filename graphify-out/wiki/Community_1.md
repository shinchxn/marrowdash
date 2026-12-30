# Community 1

> 337 nodes · cohesion 0.02

## Key Concepts

- [.replace()](file:///D:/projects/marrowdash/tests/linking/example_web.mjs#L92) (109 connections)
- [AgentifiedSiteTest](file:///D:/projects/marrowdash/templates/tests/agentified.test.mjs#L53) (38 connections)
- [little-oven-actions.test.mjs](file:///D:/projects/marrowdash/tests/sites/little-oven-actions.test.mjs#L1) (37 connections)
- [dispatchToolCall()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/runner.js#L347) (35 connections)
- [LinkingTest](file:///D:/projects/marrowdash/tests/linking/linking.test.mjs#L32) (33 connections)
- [main()](file:///D:/projects/marrowdash/scripts/run_conformance_checks.mjs#L91) (30 connections)
- [ok()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L49) (29 connections)
- [Engine](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/engine.js#L111) (28 connections)
- [.fetch()](file:///D:/projects/marrowdash/tests/linking/example_web.mjs#L165) (25 connections)
- [runAgent()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/runner.js#L494) (25 connections)
- [buildToolTable()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/runner.js#L159) (24 connections)
- [runner.js](file:///D:/projects/marrowdash/runtime/runner.js#L1) (23 connections)
- [runner.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/runner.js#L1) (23 connections)
- [runner.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/runner.js#L1) (23 connections)
- [runner.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/runner.js#L1) (23 connections)
- [toUpperCase()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L285) (21 connections)
- [.findFrontMan()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/kernel.js#L190) (21 connections)
- [end()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L199) (20 connections)
- [Jue()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L342) (20 connections)
- [text()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L37) (20 connections)
- [runAgentLangChain()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/langchain-runner.mjs#L25) (20 connections)
- [.runTurn()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/engine.js#L530) (19 connections)
- [.getAgentSpec()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/kernel.js#L185) (19 connections)
- [kernel.js](file:///D:/projects/marrowdash/runtime/kernel.js#L1) (18 connections)
- [kernel.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/kernel.js#L1) (18 connections)
- *... and 312 more nodes in this community*

## Class Diagram

```mermaid
classDiagram
    class AgentifiedSiteTest {
        +agentified.test.mjs()
        +.load()
        +.scope()
        +.registry()
        +.context()
        +.tool()
        +.readState()
        +.ref()
        +.approve()
        +.decline()
    }
    class Engine {
        +engine.js()
        +.constructor()
        +.resetHistory()
        +.requestConsent()
        +.enableLangChain()
        +.loadTop()
        +._compile()
        +._assertAllowedPeer()
        +._loadPublishedLinks()
        +._linkKey()
    }
    class Session {
        +engine.js()
        +.constructor()
        +.func()
        +.invoke()
        +engine.js()
        +engine.js()
        +engine.js()
    }
    class AgentNetwork {
        +kernel.js()
        +.constructor()
        +.getAgentSpec()
        +.findFrontMan()
        +.classifyTool()
        +.getLink()
        +.setLink()
        +.metadata()
        +kernel.js()
        +kernel.js()
    }
    class LinkingTest {
        +linking.test.mjs()
        +.sites()
        +.serveAll()
        +.toolName()
        +.readSite()
        +.skipReason()
        +.lists()
        +.setUp()
        +.sharedWith()
        +.readFor()
    }
    class LlmClient {
        +llm.js()
        +.constructor()
        +.chat()
        +._readSse()
        +.toolCallSlot()
        +llm.js()
        +llm.js()
        +llm.js()
    }
    class McpClient {
        +mcp.js()
        +.constructor()
        +._rpc()
        +.ensureInit()
        +.listTools()
        +.callTool()
        +mcp.js()
        +mcp.js()
        +mcp.js()
    }
    class RemoteRegistry {
        +remote.js()
        +.constructor()
        +.cacheKey()
        +.get()
        +.set()
        +.checkCycle()
        +remote.js()
        +remote.js()
        +remote.js()
    }
    class AssistantMount {
        +site.js()
        +.start()
        +site.js()
        +.handleTraceEvent()
        +.greet()
        +.review()
        +.consent()
        +.focusConsentCard()
        +.dialogContent()
        +.reviewDetails()
    }
    class TurnControl {
        +turn-control.js()
        +.constructor()
        +.attach()
        +._traceReceived()
        +.steer()
        +.drain()
        +.watch()
        +.applied()
        +.close()
        +turn-control.js()
    }
```

## Relationships

- No strong cross-community connections detected

## Source Files

- [D:\projects\marrowdash\runtime\engine.js](file:///D:/projects/marrowdash/runtime/engine.js)
- [D:\projects\marrowdash\runtime\kernel.js](file:///D:/projects/marrowdash/runtime/kernel.js)
- [D:\projects\marrowdash\runtime\langchain-runner.mjs](file:///D:/projects/marrowdash/runtime/langchain-runner.mjs)
- [D:\projects\marrowdash\runtime\llm.js](file:///D:/projects/marrowdash/runtime/llm.js)
- [D:\projects\marrowdash\runtime\mcp.js](file:///D:/projects/marrowdash/runtime/mcp.js)
- [D:\projects\marrowdash\runtime\model.js](file:///D:/projects/marrowdash/runtime/model.js)
- [D:\projects\marrowdash\runtime\remote.js](file:///D:/projects/marrowdash/runtime/remote.js)
- [D:\projects\marrowdash\runtime\runner.js](file:///D:/projects/marrowdash/runtime/runner.js)
- [D:\projects\marrowdash\runtime\turn-control.js](file:///D:/projects/marrowdash/runtime/turn-control.js)
- [D:\projects\marrowdash\scripts\run_conformance_checks.mjs](file:///D:/projects/marrowdash/scripts/run_conformance_checks.mjs)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\engine.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/engine.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\kernel.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/kernel.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\langchain-runner.mjs](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/langchain-runner.mjs)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\llm.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/llm.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\mcp.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/mcp.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\model.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/model.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\remote.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/remote.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\runner.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/runner.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\turn-control.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/turn-control.js)
- [D:\projects\marrowdash\sites\kestrel-express\site.js](file:///D:/projects/marrowdash/sites/kestrel-express/site.js)

## Audit Trail

- EXTRACTED: 1603 (64%)
- INFERRED: 887 (36%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*