# Community 2

> 229 nodes · cohesion 0.02

## Key Concepts

- [mountApp()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/ui.js#L331) (44 connections)
- [WriteWindow](file:///D:/projects/marrowdash/templates/bridge/write-window.js#L20) (28 connections)
- [.addEventListener()](file:///D:/projects/marrowdash/tests/sites/little-oven-actions.test.mjs#L57) (27 connections)
- [.append()](file:///D:/projects/marrowdash/tests/sites/little-oven-actions.test.mjs#L45) (26 connections)
- [ui.js](file:///D:/projects/marrowdash/runtime/ui.js#L1) (23 connections)
- [ui.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/ui.js#L1) (23 connections)
- [ui.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/ui.js#L1) (23 connections)
- [ui.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/ui.js#L1) (23 connections)
- [describe()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/form-actions.js#L41) (23 connections)
- [boot()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/index.js#L22) (23 connections)
- [.createElement()](file:///D:/projects/marrowdash/tests/linking/example_web.mjs#L280) (22 connections)
- [renderMarkdown()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/cruse-render.js#L55) (19 connections)
- [renderWidget()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/ui.js#L1648) (18 connections)
- [script.js](file:///D:/projects/marrowdash/sites/little-oven/script.js#L1) (17 connections)
- [register()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L301) (16 connections)
- [StubElement](file:///D:/projects/marrowdash/tests/sites/little-oven-actions.test.mjs#L14) (16 connections)
- [.querySelector()](file:///D:/projects/marrowdash/tests/sites/little-oven-actions.test.mjs#L74) (16 connections)
- [.setAttribute()](file:///D:/projects/marrowdash/tests/sites/little-oven-actions.test.mjs#L51) (16 connections)
- [.showForm()](file:///D:/projects/marrowdash/templates/bridge/write-window.js#L140) (15 connections)
- [loadActionModule()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/action-transport.js#L12) (14 connections)
- [renderChart()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/cruse-render.js#L149) (14 connections)
- [form-actions.js](file:///D:/projects/marrowdash/runtime/form-actions.js#L1) (14 connections)
- [form-actions.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/form-actions.js#L1) (14 connections)
- [form-actions.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/form-actions.js#L1) (14 connections)
- [form-actions.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/form-actions.js#L1) (14 connections)
- *... and 204 more nodes in this community*

## Class Diagram

```mermaid
classDiagram
    class ActionBridgeClient {
        +action-transport.js()
        +.constructor()
        +.connect()
        +.request()
        +.dispose()
        +action-transport.js()
        +action-transport.js()
        +action-transport.js()
    }
    class BridgeActions {
        +bridge-actions.js()
        +.registerActions()
        +.readStateAction()
        +.readState()
        +.readPage()
    }
    class KestrelBridgeActions {
        +bridge-actions.js()
        +.createReadStore()
        +.registerActions()
    }
    class PelicarBridgeActions {
        +bridge-actions.js()
        +.createReadStore()
        +.registerActions()
    }
    class ChatFollow {
        +chat-follow.js()
        +.start()
        +.remember()
        +.barOnScreen()
        +.gap()
        +.isAtEnd()
        +.follow()
        +chat-follow.js()
        +chat-follow.js()
    }
    class StubElement {
        +little-oven-actions.test.mjs()
        +.constructor()
        +.append()
        +.replaceChildren()
        +.setAttribute()
        +.getAttribute()
        +.addEventListener()
        +.setCustomValidity()
        +.contains()
        +.querySelectorAll()
    }
    class RestaurantActions {
        +restaurant-actions.js()
        +.registerActions()
    }
    class SiteActions {
        +site-actions.js()
        +.registerActions()
        +.readStateAction()
        +.readState()
        +.addItemAction()
        +.addItem()
        +.submitOrderAction()
        +.submitOrder()
        +site-actions.js()
        +site-actions.js()
    }
    class WriteWindow {
        +write-window.js()
        +.createStore()
        +.requestDeliveryDefinition()
        +.cancelDeliveryDefinition()
        +.startRequestDelivery()
        +.startCancelDelivery()
        +.showForm()
        +.showCancelForm()
        +.showErrors()
        +.addStyles()
    }
```

## Relationships

- No strong cross-community connections detected

## Source Files

- [D:\projects\marrowdash\runtime\action-transport.js](file:///D:/projects/marrowdash/runtime/action-transport.js)
- [D:\projects\marrowdash\runtime\cruse-render.js](file:///D:/projects/marrowdash/runtime/cruse-render.js)
- [D:\projects\marrowdash\runtime\form-actions.js](file:///D:/projects/marrowdash/runtime/form-actions.js)
- [D:\projects\marrowdash\runtime\index.js](file:///D:/projects/marrowdash/runtime/index.js)
- [D:\projects\marrowdash\runtime\ui.js](file:///D:/projects/marrowdash/runtime/ui.js)
- [D:\projects\marrowdash\sites\kestrel-express\bridge\bridge-actions.js](file:///D:/projects/marrowdash/sites/kestrel-express/bridge/bridge-actions.js)
- [D:\projects\marrowdash\sites\kestrel-express\bridge\write-window.js](file:///D:/projects/marrowdash/sites/kestrel-express/bridge/write-window.js)
- [D:\projects\marrowdash\sites\kestrel-express\chat-follow.js](file:///D:/projects/marrowdash/sites/kestrel-express/chat-follow.js)
- [D:\projects\marrowdash\sites\kestrel-express\domain\kestrel-domain.js](file:///D:/projects/marrowdash/sites/kestrel-express/domain/kestrel-domain.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\action-transport.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/action-transport.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\cruse-render.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/cruse-render.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\form-actions.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/form-actions.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\index.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/index.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\ui.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/ui.js)
- [D:\projects\marrowdash\sites\kestrel-express\script.js](file:///D:/projects/marrowdash/sites/kestrel-express/script.js)
- [D:\projects\marrowdash\sites\kestrel-express\site-actions.js](file:///D:/projects/marrowdash/sites/kestrel-express/site-actions.js)
- [D:\projects\marrowdash\sites\little-oven\chat-follow.js](file:///D:/projects/marrowdash/sites/little-oven/chat-follow.js)
- [D:\projects\marrowdash\sites\little-oven\domain\restaurant-domain.js](file:///D:/projects/marrowdash/sites/little-oven/domain/restaurant-domain.js)
- [D:\projects\marrowdash\sites\little-oven\restaurant-actions.js](file:///D:/projects/marrowdash/sites/little-oven/restaurant-actions.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\action-transport.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/action-transport.js)

## Audit Trail

- EXTRACTED: 1005 (66%)
- INFERRED: 514 (34%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*