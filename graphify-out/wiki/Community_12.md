# Community 12

> 95 nodes · cohesion 0.06

## Key Concepts

- [byok.js](file:///D:/projects/marrowdash/runtime/byok.js#L1) (31 connections)
- [byok.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/byok.js#L1) (31 connections)
- [byok.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/byok.js#L1) (31 connections)
- [byok.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L1) (31 connections)
- [OpenRouterConnect](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/openrouter-connect.js#L20) (20 connections)
- [OtariConnect](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/otari-connect.js#L21) (18 connections)
- [loadByokStore()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L25) (14 connections)
- [restaurant-domain.js](file:///D:/projects/marrowdash/sites/little-oven/domain/restaurant-domain.js#L1) (12 connections)
- [upsertByokProfile()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L36) (11 connections)
- [randomUuid()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/web-crypto.js#L5) (11 connections)
- [resolveByokRouter()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L87) (10 connections)
- [normalizeProfile()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L220) (9 connections)
- [saveByokStore()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L170) (9 connections)
- [newProfileId()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L240) (8 connections)
- [normalizeStore()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L205) (8 connections)
- [readCookieStore()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L180) (8 connections)
- [canUseByokCookie()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L109) (7 connections)
- [deleteByokProfile()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L57) (7 connections)
- [guessByokProfileName()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L78) (7 connections)
- [loadTabByokSetup()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L149) (7 connections)
- [readLocalStore()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L176) (7 connections)
- [saveTabByokSetup()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js#L118) (7 connections)
- [.finish()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/openrouter-connect.js#L185) (7 connections)
- [.start()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/openrouter-connect.js#L149) (7 connections)
- [.finish()](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/otari-connect.js#L200) (7 connections)
- *... and 70 more nodes in this community*

## Class Diagram

```mermaid
classDiagram
    class OpenRouterConnect {
        +openrouter-connect.js()
        +.isAvailable()
        +.isOpenRouterKey()
        +.keyLabel()
        +.connect()
        +.start()
        +.finish()
        +.failure()
        +.takePending()
        +.restoreAddress()
    }
    class OtariConnect {
        +otari-connect.js()
        +.isAvailable()
        +.routerFor()
        +.connect()
        +.start()
        +.finish()
        +.failure()
        +.takePending()
        +.restoreAddress()
        +.exchange()
    }
```

## Relationships

- No strong cross-community connections detected

## Source Files

- [D:\projects\marrowdash\runtime\byok.js](file:///D:/projects/marrowdash/runtime/byok.js)
- [D:\projects\marrowdash\runtime\openrouter-connect.js](file:///D:/projects/marrowdash/runtime/openrouter-connect.js)
- [D:\projects\marrowdash\runtime\otari-connect.js](file:///D:/projects/marrowdash/runtime/otari-connect.js)
- [D:\projects\marrowdash\runtime\web-crypto.js](file:///D:/projects/marrowdash/runtime/web-crypto.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\byok.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/byok.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\openrouter-connect.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/openrouter-connect.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\otari-connect.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/otari-connect.js)
- [D:\projects\marrowdash\sites\kestrel-express\runtime\web-crypto.js](file:///D:/projects/marrowdash/sites/kestrel-express/runtime/web-crypto.js)
- [D:\projects\marrowdash\sites\little-oven\domain\restaurant-domain.js](file:///D:/projects/marrowdash/sites/little-oven/domain/restaurant-domain.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\byok.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/byok.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\openrouter-connect.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/openrouter-connect.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\otari-connect.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/otari-connect.js)
- [D:\projects\marrowdash\sites\little-oven\runtime\web-crypto.js](file:///D:/projects/marrowdash/sites/little-oven/runtime/web-crypto.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\byok.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/byok.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\openrouter-connect.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/openrouter-connect.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\otari-connect.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/otari-connect.js)
- [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\web-crypto.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/web-crypto.js)

## Audit Trail

- EXTRACTED: 477 (84%)
- INFERRED: 92 (16%)
- AMBIGUOUS: 0 (0%)

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*