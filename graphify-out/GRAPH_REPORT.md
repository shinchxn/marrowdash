# Graph Report - D:\projects\marrowdash  (2026-11-26)

## Corpus Check
- 203 files · ~1,184,393 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 3446 nodes · 18213 edges · 46 communities detected
- Extraction: 90% EXTRACTED · 10% INFERRED · 0% AMBIGUOUS · INFERRED: 1766 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 16|Community 16]]
- [[_COMMUNITY_Community 17|Community 17]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 19|Community 19]]
- [[_COMMUNITY_Community 20|Community 20]]
- [[_COMMUNITY_Community 21|Community 21]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 23|Community 23]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 28|Community 28]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]
- [[_COMMUNITY_Community 45|Community 45]]

## God Nodes (most connected - your core abstractions)
1. `push()` - 297 edges
2. `call()` - 202 edges
3. `get()` - 189 edges
4. `filter()` - 159 edges
5. `entries` - 155 edges
6. `parse()` - 152 edges
7. `includes()` - 149 edges
8. `resolve()` - 139 edges
9. `then()` - 130 edges
10. `set()` - 130 edges

## Surprising Connections (you probably didn't know these)
- `parse()` --calls--> `loadJson()`  [INFERRED]
  D:\projects\marrowdash\sites\pelicar-deliveries\runtime\generated\agent-runner.bundle.js → D:\projects\marrowdash\tests\contracts\schema-validation.test.mjs
- `end()` --calls--> `sseResponse()`  [INFERRED]
  D:\projects\marrowdash\sites\pelicar-deliveries\runtime\generated\agent-runner.bundle.js → D:\projects\marrowdash\tests\browser\cross-origin.spec.mjs
- `sameOriginAsset()` --calls--> `includes()`  [INFERRED]
  D:\projects\marrowdash\sites\pelicar-deliveries\runtime\action-transport.js → D:\projects\marrowdash\sites\pelicar-deliveries\runtime\generated\agent-runner.bundle.js
- `loadActionModule()` --calls--> `loadDiscoveredActions()`  [INFERRED]
  D:\projects\marrowdash\sites\pelicar-deliveries\runtime\action-transport.js → D:\projects\marrowdash\sites\pelicar-deliveries\runtime\discovered-actions.js
- `loadActionModule()` --calls--> `filter()`  [INFERRED]
  D:\projects\marrowdash\sites\pelicar-deliveries\runtime\action-transport.js → D:\projects\marrowdash\sites\pelicar-deliveries\runtime\generated\agent-runner.bundle.js

## Communities

### Community 0 - "Community 0"
_Handles generating, managing, and aggregating OpenAI chat completions and related sandboxed interactions._
Cohesion: 0.01
Nodes (125): actionBindings(), actionContext(), ActionRegistry, badKeys, checkSchema(), cloneData(), keywords, plain() (+117 more)

### Community 1 - "Community 1"

Cohesion: 0.02
Nodes (145): attach(), bindTools(), c7(), end(), G7(), _getResponse(), hse(), Jue() (+137 more)

### Community 2 - "Community 2"

Cohesion: 0.02
Nodes (109): ActionBridgeClient, actionWindowPrompt, discoverRemoteActions(), loadActionModule(), openActionWindow(), protocol, registerRemoteActions(), reviewActions() (+101 more)

### Community 3 - "Community 3"

Cohesion: 0.02
Nodes (206): _3(), _8(), a(), a8(), AD(), add(), aM(), Ao() (+198 more)

### Community 4 - "Community 4"

Cohesion: 0.02
Nodes (172): a9(), Aae(), agents(), allChatCompletions(), Ap(), ase(), asResponse(), b5() (+164 more)

### Community 5 - "Community 5"

Cohesion: 0.04
Nodes (154): ab(), accept(), activate(), aH(), assign(), aV(), Bb(), bh() (+146 more)

### Community 6 - "Community 6"

Cohesion: 0.02
Nodes (156): $1(), _9(), Aa(), addAll(), audioSpeeches(), audioTranscriptions(), b6(), __betaTransformIterator() (+148 more)

### Community 7 - "Community 7"

Cohesion: 0.03
Nodes (148): abort(), aborted(), _addChatCompletion(), _addMessage(), _addRun(), adminAPIKeyAuth(), adoptRequestHeaders(), apiKeyAuth() (+140 more)

### Community 8 - "Community 8"

Cohesion: 0.02
Nodes (151): _6(), Ae(), aee(), args(), aS(), _assembleMessage(), assert(), boe() (+143 more)

### Community 9 - "Community 9"

Cohesion: 0.02
Nodes (143): accumulateDelta(), activateSandbox(), aggregateStats(), annotationQueues(), Ar(), archive(), Aue(), bO() (+135 more)

### Community 10 - "Community 10"

Cohesion: 0.03
Nodes (133): _4(), a6(), A7(), _addCheck(), array(), AX(), bA(), base64() (+125 more)

### Community 11 - "Community 11"

Cohesion: 0.04
Nodes (125): _addChildRun(), addHandler(), addMetadata(), _addRunToRunMap(), addTags(), batch(), _batchWithConfig(), bp() (+117 more)

### Community 12 - "Community 12"

Cohesion: 0.06
Nodes (45): canUseByokCookie(), clearTabByokSetup(), COOKIE_MAX_AGE, COOKIE_NAME, COOKIE_VALUE_LIMIT, deleteByokProfile(), emptyStore(), getSelectedByokProfile() (+37 more)

### Community 13 - "Community 13"

Cohesion: 0.05
Nodes (82): $7(), a5(), BM(), bU(), _callApiKey(), ce(), deepPartial(), defaultIdempotencyKey() (+74 more)

### Community 14 - "Community 14"

Cohesion: 0.04
Nodes (77): active(), _applyReplicaWorkspace(), awaitPendingTraceBatches(), batchIngestRuns(), BV(), _canBatchFeedback(), _checkFeedbackSessionId(), _cloneCurrentOTELContext() (+69 more)

### Community 15 - "Community 15"

Cohesion: 0.03
Nodes (71): added, booked, cid, COURIERS, details, __dirname, expiredNow, first (+63 more)

### Community 16 - "Community 16"

Cohesion: 0.05
Nodes (61): addRunsToAnnotationQueue(), append(), clonePublicDataset(), createComparativeExperiment(), createDataset(), createExample(), createExamples(), createLLMExample() (+53 more)

### Community 17 - "Community 17"

Cohesion: 0.05
Nodes (55): _addVersion(), B4(), bL(), CI(), constructor(), _consume(), _convertCompletionsDeltaToBaseMessageChunk(), _createRepo() (+47 more)

### Community 18 - "Community 18"

Cohesion: 0.09
Nodes (55): ane(), Are(), bt(), cne(), da(), dne(), Dp(), ene() (+47 more)

### Community 19 - "Community 19"

Cohesion: 0.06
Nodes (42): An(), Bf(), callWithOptions(), callWithRetries(), cG(), close(), createChatExample(), _createNodeFetchBody() (+34 more)

### Community 20 - "Community 20"

Cohesion: 0.11
Nodes (36): ac, { ActionBridgeClient }, callPromise, client, __dirname, execFileAsync, { fetchManifest }, origFetch (+28 more)

### Community 21 - "Community 21"

Cohesion: 0.09
Nodes (38): agentExists(), and(), createCommit(), _createCommitTags(), createPrompt(), _currentTenantIsOwner(), deleteAgent(), _deleteDirectory() (+30 more)

### Community 22 - "Community 22"

Cohesion: 0.09
Nodes (38): $, aQ(), asTool(), _callerHeaders(), Cc(), exactOptional(), fromSerializableSchema(), fromZodSchema() (+30 more)

### Community 23 - "Community 23"

Cohesion: 0.15
Nodes (29): Af(), aJ(), CD(), dJ(), G8(), If(), jD(), Lj() (+21 more)

### Community 24 - "Community 24"

Cohesion: 0.1
Nodes (7): clear(), release(), terminate(), CdpClient, assertNoExternalImports(), ToolSandbox, verifyIntegrity()

### Community 25 - "Community 25"

Cohesion: 0.25
Nodes (5): coerceScalar(), deepMerge(), HoconParser, isPlainObject(), parseHocon()

### Community 26 - "Community 26"

Cohesion: 0.08
Nodes (22): callerManifest, consentCards, declineMode, declineReply, __dirname, engine, engineDecline, execFileAsync (+14 more)

### Community 27 - "Community 27"

Cohesion: 0.08
Nodes (24): added1, added2, badItem, badQtyFloat, badQtyLow, badSetArray, badSetEntry, badSetItem (+16 more)

### Community 28 - "Community 28"

Cohesion: 0.09
Nodes (24): addEdge(), addNode(), Aw(), bG(), e2(), fromRunLogPatch(), getGraph(), getName() (+16 more)

### Community 29 - "Community 29"

Cohesion: 0.29
Nodes (16): diffDatasetVersions(), readFeedback(), agent_names(), classify_tool(), _contains(), find_front_man(), _get(), is_external_agent() (+8 more)

### Community 30 - "Community 30"

Cohesion: 0.09
Nodes (23): bc(), dump(), eB(), fc(), HM(), hp(), Ii(), jP() (+15 more)

### Community 31 - "Community 31"

Cohesion: 0.11
Nodes (10): { AssistantMount }, BASE, CALL_BUDGET, IRREVERSIBLE_ACTION, NETWORK_NAME, READ_ACTION, { registerActions }, WRITE_ACTION (+2 more)

### Community 32 - "Community 32"

Cohesion: 0.09
Nodes (20): badStorage, baseOrder, cancelled, cid, details, dispatchedMap, dispatchedStore, freshStore (+12 more)

### Community 33 - "Community 33"

Cohesion: 0.12
Nodes (15): baseOrder, cancelled, cid, details, freshStore, nowMs, q, quoteB (+7 more)

### Community 34 - "Community 34"

Cohesion: 0.15
Nodes (16): c2(), _diff(), gc(), hg(), Kf(), nx(), qG(), Qk() (+8 more)

### Community 35 - "Community 35"

Cohesion: 0.13
Nodes (14): checkoutExecuted, checkoutRef, config, ctxDeclined, ctxNoConfirm, declined, __dirname, LITTLE_OVEN_DIR (+6 more)

### Community 36 - "Community 36"

Cohesion: 0.24
Nodes (2): SEQ, TraceBus

### Community 37 - "Community 37"

Cohesion: 0.17
Nodes (11): clientOrderId, engine, executeCalls, firstReceipts, interaction, ref, registry, scope (+3 more)

### Community 38 - "Community 38"

Cohesion: 0.2
Nodes (9): kestrel, kOffer, kRes, nowMs, orderReqBase, pelicar, pOffer, pRes (+1 more)

### Community 39 - "Community 39"

Cohesion: 0.39
Nodes (8): getNextPage(), getPaginatedItems(), hasNextPage(), Hf(), iterPages(), nextPageRequestOptions(), [(Ty=new WeakMap,Symbol.asyncIterator)](), [(Uv=new WeakMap,Symbol.asyncIterator)]()

### Community 40 - "Community 40"
_Handles serving static files from the project's root directory._
Cohesion: 0.29
Nodes (5): children, __dirname, ROOT, SERVE, sites

### Community 41 - "Community 41"

Cohesion: 0.33
Nodes (1): EnterKey

### Community 42 - "Community 42"

Cohesion: 1.0
Nodes (0): 

### Community 43 - "Community 43"
_Unable to determine domain due to missing code entities._
Cohesion: 1.0
Nodes (0): 

### Community 44 - "Community 44"
_Unable to determine domain due to missing code entities._
Cohesion: 1.0
Nodes (0): 

### Community 45 - "Community 45"
_Unable to determine domain due to missing code entities._
Cohesion: 1.0
Nodes (0): 

## Knowledge Gaps
- **285 isolated node(s):** `UUID_RE`, `ISO_DATETIME_RE`, `PII_PATTERNS`, `FORBIDDEN_HOCON_KEYS`, `__dirname` (+280 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **Thin community `Community 42`** (1 nodes): `action-bridge.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 43`** (1 nodes): `action-bridge.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 44`** (1 nodes): `action-bridge.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 45`** (1 nodes): `action-bridge.js`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.