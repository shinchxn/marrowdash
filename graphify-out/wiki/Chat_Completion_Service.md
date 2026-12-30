# Chat Completion Service

> 422 nodes · cohesion 0.01

## Key Concepts

- [push()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L165) (297 connections)
- [parse()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L8) (152 connections)
- [includes()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L285) (149 connections)
- [trim()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L285) (87 connections)
- [test()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L23) (85 connections)
- [startsWith()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L285) (72 connections)
- [LinkingCheck](file:///D:/projects/marrowdash/tests/linking/chrome/run_linking_check.mjs#L40) (57 connections)
- [NetworkBuilder](file:///D:/projects/marrowdash/scripts/build_network.mjs#L30) (36 connections)
- [catch()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L8) (31 connections)
- [endsWith()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L285) (30 connections)
- [.run()](file:///D:/projects/marrowdash/tests/linking/chrome/run_linking_check.mjs#L369) (30 connections)
- [error()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L23) (29 connections)
- [PartnerCheck](file:///D:/projects/marrowdash/scripts/check_partner.mjs#L26) (29 connections)
- [ExampleWeb](file:///D:/projects/marrowdash/tests/linking/example_web.mjs#L22) (29 connections)
- [main()](file:///D:/projects/marrowdash/tests/browser/cross-origin.spec.mjs#L412) (27 connections)
- [MockRouter](file:///D:/projects/marrowdash/tests/linking/chrome/mock_router.mjs#L27) (27 connections)
- [.run()](file:///D:/projects/marrowdash/scripts/build_network.mjs#L167) (24 connections)
- [LinkCallRun](file:///D:/projects/marrowdash/tests/linking/chrome/link_call_run.mjs#L20) (24 connections)
- [StubElement](file:///D:/projects/marrowdash/templates/tests/stub_element.mjs#L12) (23 connections)
- [buildURL()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L33) (21 connections)
- [.note()](file:///D:/projects/marrowdash/tests/linking/chrome/link_call_run.mjs#L82) (21 connections)
- [cross-origin.spec.mjs](file:///D:/projects/marrowdash/tests/browser/cross-origin.spec.mjs#L1) (18 connections)
- [.casePartnerWrite()](file:///D:/projects/marrowdash/tests/linking/chrome/run_linking_check.mjs#L1508) (18 connections)
- [.visitorTurn()](file:///D:/projects/marrowdash/tests/linking/chrome/run_linking_check.mjs#L1028) (17 connections)
- [.caseBridgePage()](file:///D:/projects/marrowdash/tests/linking/chrome/run_linking_check.mjs#L1668) (16 connections)
- *... and 397 more nodes in this community*

## Class Diagram

```mermaid
classDiagram
    class ActionRegistry {
        +actions.js()
        +.constructor()
        +.register()
        +.catalog()
        +.validatePresentation()
        +.prepare()
        +.execute()
        +actions.js()
        +actions.js()
        +actions.js()
    }
    class NetworkBuilder {
        +build_network.mjs()
        +.constructor()
        +.parseArgs()
        +.main()
        +.run()
        +.runtimeContextSizes()
        +.websiteToolNames()
        +.offeredTools()
        +.otherToolNames()
        +.checkReachable()
    }
    class PartnerCheck {
        +check_partner.mjs()
        +.constructor()
        +.parseArgs()
        +.main()
        +.isScript()
        +.run()
        +.checkUrl()
        +.checkPartner()
        +.get()
        +.corsProblem()
    }
    class ChromeLauncher {
        +chrome_launcher.mjs()
        +.constructor()
        +.locate()
        +.flags()
        +.start()
        +.answers()
        +.stop()
        +.forceKill()
        +.killNow()
        +.sleep()
    }
    class BrowserSession {
        +cross-origin.spec.mjs()
        +.constructor()
        +.onEvent()
        +.open()
        +.waitFor()
        +.evalPage()
        +.close()
    }
    class ExampleWeb {
        +example_web.mjs()
        +.constructor()
        +.setPage()
        +.serve()
        +.replace()
        +.readJson()
        +.install()
        +.restore()
        +.putGlobal()
        +.fetch()
    }
    class InUseLine {
        +in-use-line.js()
        +.text()
        +.providerLabel()
        +.modelLabel()
        +.keyLabel()
        +.comparableUrl()
        +in-use-line.js()
        +in-use-line.js()
        +in-use-line.js()
    }
    class LinkCallRun {
        +link_call_run.mjs()
        +.constructor()
        +.scrub()
        +.note()
        +.open()
        +.prepareSession()
        +.prepareChild()
        +.ignore()
        +.ours()
        +.onEvent()
    }
    class MockRouter {
        +mock_router.mjs()
        +.constructor()
        +.watch()
        +.read()
        +.aim()
        +.nest()
        +.use()
        +.respond()
        +.chat()
        +.decide()
    }
    class PageScripts {
        +page_scripts.mjs()
        +.ready()
        +.keyApplied()
        +.engineState()
        +.applySetup()
        +.send()
        +.poll()
        +.frames()
        +.answerConsent()
        +.answerWindowPrompt()
    }
    class ProviderError {
        +provider-error.js()
        +.constructor()
        +.friendly()
        +.isNetworkFailure()
        +.parseUrl()
        +.isLocalAddress()
        +provider-error.js()
        +provider-error.js()
        +provider-error.js()
    }
    class LinkingCheck {
        +run_linking_check.mjs()
        +.constructor()
        +.parseArgs()
        +.main()
        +.say()
        +.run()
        +.resolveSites()
        +.directionNames()
        +.readSite()
        +.skipReason()
    }
    class ScriptedModel {
        +scripted_model.mjs()
        +.constructor()
        +.chat()
        +.toolNames()
        +.toolResults()
    }
    class SiteServer {
        +serve_site.mjs()
        +.constructor()
        +.parseArgs()
        +.main()
        +.start()
        +.openUrl()
        +.handle()
        +.answer()
        +.resolveFile()
        +.inside()
    }
    class StubElement {
        +stub_element.mjs()
        +.constructor()
        +.provide()
        +.append()
        +.appendChild()
        +.prepend()
        +.replaceChildren()
        +.setAttribute()
        +.getAttribute()
        +.removeAttribute()
    }
```

## Relationships

- No strong cross-community connections detected

## Source Files

- [D:\projects\marrowdash\runtime\actions.js](file:///D:/projects/marrowdash/runtime/actions.js)
- [D:\projects\marrowdash\runtime\cruse.js](file:///D:/projects/marrowdash/runtime/cruse.js)
- [D:\projects\marrowdash\runtime\discovered-actions.js](file:///D:/projects/marrowdash/runtime/discovered-actions.js)
- [D:\projects\marrowdash\runtime\in-use-line.js](file:///D:/projects/marrowdash/runtime/in-use-line.js)
- [D:\projects\marrowdash\runtime\provider-error.js](file:///D:/projects/marrowdash/runtime/provider-error.js)
- [D:\projects\marrowdash\runtime\turn-status.js](file:///D:/projects/marrowdash/runtime/turn-status.js)
- [D:\projects\marrowdash\scripts\build_network.mjs](file:///D:/projects/marrowdash/scripts/build_network.mjs)
- [D:\projects\marrowdash\scripts\check_partner.mjs](file:///D:/projects/marrowdash/scripts/check_partner.mjs)
- [D:\projects\marrowdash\scripts\check_runtime_integrity.mjs](file:///D:/projects/marrowdash/scripts/check_runtime_integrity.mjs)
- [D:\projects\marrowdash\scripts\serve_site.mjs](file:///D:/projects/marrowdash/scripts/serve_site.mjs)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\actions.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/actions.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\cruse.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/cruse.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\discovered-actions.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/discovered-actions.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\in-use-line.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/in-use-line.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\provider-error.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/provider-error.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\turn-status.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/turn-status.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\actions.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/actions.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\cruse.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/cruse.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\discovered-actions.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/discovered-actions.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\in-use-line.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/in-use-line.js)

## Audit Trail

- EXTRACTED: 2325 (68%)
- INFERRED: 1107 (32%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*