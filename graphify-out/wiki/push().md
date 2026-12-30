# push()

> God node · 297 connections · [D:\projects\marrowdash\sites\pelicar-deliveries\runtime\generated\agent-runner.bundle.js](file:///D:/projects/marrowdash/sites/pelicar-deliveries/runtime/generated/agent-runner.bundle.js#L165)

## Call Trace Diagram

```mermaid
sequenceDiagram
    participant P0 as push()
    participant P1 as parse()
    participant P2 as get()
    participant P3 as resolve()
    participant P4 as set()
    participant P5 as h()
    participant P6 as list()
    participant P7 as delete()
    participant P8 as constructor()
    participant P9 as retrieve()
    participant P10 as f9()
    participant P11 as X()
    participant P12 as n
    participant P13 as mountApp()
    participant P14 as be()
    participant P15 as dispatchToolCall()
    participant P16 as or()
    participant P17 as P()
    participant P18 as decode()
    participant P19 as buildRequest()
    participant P20 as main()
    participant P21 as getRunById()
    participant P22 as QH()
    participant P23 as ga()
    participant P24 as Ae()
    participant P25 as toJSON()
    participant P26 as describe()
    participant P27 as boot()
    participant P28 as YN()
    participant P29 as _getPaginated()
    participant P30 as Yy()
    participant P31 as w1()
    participant P32 as Zb()
    participant P33 as ut()
    participant P34 as ct()
    participant P35 as hn()
    participant P36 as .getAgentSpec()
    participant P37 as retryRequest()
    participant P38 as Cc()
    participant P39 as encode()
    participant P40 as .resolveRemote()
    participant P41 as .chat()
    participant P42 as stream()
    participant P43 as VU()
    participant P44 as wI()
    participant P45 as zre()
    participant P46 as readJsonRpcResponse()
    participant P47 as kK()
    participant P48 as HV()
    participant P49 as parseResponseWithTimeout()
    participant P50 as ha()
    participant P51 as qse()
    participant P52 as gae()
    participant P53 as qV()
    participant P54 as buildBody()
    participant P55 as onLLMEnd()
    participant P56 as PF()
    participant P57 as .startServer()
    participant P58 as zt()
    participant P59 as fh()
    participant P60 as prepare()
    participant P61 as fetchWithTimeout()
    participant P62 as SS()
    participant P63 as aQ()
    participant P64 as onChainEnd()
    participant P65 as onToolEnd()
    participant P66 as onToolError()
    participant P67 as onRetrieverEnd()
    participant P68 as content()
    participant P69 as methodRequest()
    participant P70 as r2()
    participant P71 as listThreads()
    participant P72 as sendEndEvent()
    participant P73 as Ay()
    participant P74 as rt()
    participant P75 as pageDocument()
    participant P76 as submitNativeForm()
    participant P77 as .classifyTool()
    participant P78 as .checkPartnerRef()
    participant P79 as .load()
    participant P80 as .caseNoBridge()
    participant P81 as U3()
    participant P82 as WW()
    participant P83 as ng()
    participant P84 as pullPromptCommit()
    participant P85 as tapOutputIterable()
    participant P86 as qZ()
    participant P87 as hae()
    participant P88 as registerRemoteActions()
    participant P89 as .submitActions()
    participant P90 as ._rpc()
    participant P91 as .testActionsMatchManifest()
    participant P92 as Py()
    participant P93 as bindRequest()
    participant P94 as RV()
    participant P95 as BV()
    participant P96 as Ao()
    participant P97 as exportBatch()
    participant P98 as updateSpanForRun()
    participant P99 as Fm()
    participant P100 as CI()
    participant P101 as hz()
    participant P102 as jD()
    participant P103 as fetchWithAuth()
    participant P104 as listRuns()
    participant P105 as eT()
    participant P106 as zne()
    participant P107 as zc()
    participant P108 as vae()
    participant P109 as ._bundleSource()
    participant P110 as .tool()
    participant P111 as withResponse()
    participant P112 as h5()
    participant P113 as J5()
    participant P114 as _buildWebSocketHeaders()
    participant P115 as validateHeaders()
    participant P116 as shouldRetry()
    participant P117 as _getResponse()
    participant P118 as fromHeaders()
    participant P119 as getRunTreeWithTracingConfig()
    participant P120 as onLLMNewToken()
    participant P121 as VV()
    participant P122 as off()
    participant P123 as W8()
    participant P124 as downloadContent()
    participant P125 as mM()
    participant P126 as getProfileManagedAuthorizationHeader()
    participant P127 as hasExplicitAuthHeader()
    participant P128 as getParents()
    participant P129 as ute()
    participant P130 as meta()
    participant P131 as .finish()
    participant P132 as .finish()
    participant P133 as consumeRemoteBudget()
    participant P134 as .checkReachable()
    participant P135 as .servePartnerOnOtherModel()
    participant P136 as audioSpeeches()
    participant P137 as audioTranscriptions()
    participant P138 as codeInterpreterSessions()
    participant P139 as completions()
    participant P140 as costs()
    participant P141 as decisions()
    participant P142 as embeddings()
    participant P143 as fileSearchCalls()
    participant P144 as images()
    participant P145 as moderations()
    participant P146 as vectorStores()
    participant P147 as webSearchCalls()
    participant P148 as canHandle()
    participant P149 as downloadRecording()
    participant P150 as getCharacter()
    participant P151 as getRun()
    participant P152 as handleCustomEvent()
    participant P153 as De()
    participant P154 as remove()
    participant P155 as lookup()
    participant P156 as .report()
    participant P157 as fetchJsonWithOrigin()
    participant P158 as initLookupPage()
    participant P159 as .querySelector()
    participant P160 as .getElementById()
    participant P161 as .querySelectorAll()
    participant P162 as .loadModule()
    participant P163 as .receive()
    participant P164 as retrieveCount()
    participant P165 as retrievePlacement()
    participant P166 as retrieveQueues()
    participant P167 as retrieveRun()
    participant P168 as retrieveSize()
    participant P169 as retrieveTotalArchived()
    participant P170 as retrieveTotalSize()
    participant P171 as spend()
    participant P172 as getURL()
    participant P173 as retrieveV2()
    participant P174 as getStatus()
    participant P175 as retrieveByName()
    participant P176 as stats()
    participant P177 as description()
    participant P178 as .resolveMcp()
    participant P179 as .end()
    participant P180 as .request()
    participant P181 as .servePartnerAgain()
    participant P182 as .update()
    participant P183 as .querySelectorAll()
    participant P184 as .expire()
    participant P185 as .readJson()
    participant P186 as .keepOutput()
    participant P187 as filter()
    participant P188 as entries
    participant P189 as includes()
    participant P190 as then()
    participant P191 as has()
    participant P192 as create()
    participant P193 as .replace()
    participant P194 as trim()
    participant P195 as test()
    participant P196 as startsWith()
    participant P197 as toLowerCase()
    participant P198 as Values()
    participant P199 as transform()
    participant P200 as from()
    participant P201 as i
    participant P202 as catch()
    participant P203 as fromReadableStream()
    participant P204 as endsWith()
    participant P205 as isFinite()
    participant P206 as a()
    participant P207 as main()
    participant P208 as s
    participant P209 as toUpperCase()
    participant P210 as iS()
    participant P211 as tn()
    participant P212 as pW()
    participant P213 as wX()
    participant P214 as qQ()
    participant P215 as .casePartnerWrite()
    participant P216 as l
    participant P217 as validate()
    participant P218 as .caseOwnPage()
    participant P219 as fromSSEResponse()
    participant P220 as .turn()
    participant P221 as refreshToken()
    participant P222 as hb()
    participant P223 as Rm()
    participant P224 as finally()
    participant P225 as eg()
    participant P226 as validateData()
    participant P227 as .casePartnerRead()
    participant P228 as kG()
    participant P229 as createCommit()
    participant P230 as Oy()
    participant P231 as pi()
    participant P232 as _thenUnwrap()
    participant P233 as rg()
    participant P234 as mX()
    participant P235 as safeParse()
    participant P236 as _getType()
    participant P237 as Kb()
    participant P238 as Df()
    participant P239 as parsePartialResult()
    participant P240 as cloneData()
    participant P241 as apiRequest()
    participant P242 as w5()
    participant P243 as qj()
    participant P244 as yv()
    participant P245 as JX()
    participant P246 as parseResult()
    participant P247 as jc()
    participant P248 as loadDiscoveredActions()
    participant P249 as responseEvidence()
    participant P250 as ._readSse()
    participant P251 as .testPartnerRead()
    participant P252 as .prepareChild()
    participant P253 as load()
    participant P254 as te()
    participant P255 as apply()
    participant P256 as .load()
    participant P257 as .readSite()
    participant P258 as .driveWindow()
    participant P259 as .chat()
    participant P260 as main()
    participant P261 as unwrap()
    participant P262 as _parseSync()
    participant P263 as _parseAsync()
    participant P264 as readCookieStore()
    participant P265 as evidence()
    participant P266 as parseMaybeSse()
    participant P267 as .applySetup()
    participant P268 as F4()
    participant P269 as reloadProfile()
    participant P270 as fromHeader()
    participant P271 as sF()
    participant P272 as sx()
    participant P273 as yie()
    participant P274 as _getOrReturnCtx()
    participant P275 as dirty()
    participant P276 as vie()
    participant P277 as _getInvalidInput()
    participant P278 as mergeArray()
    participant P279 as mergeObjectSync()
    participant P280 as mergeObjectAsync()
    participant P281 as b9()
    participant P282 as GY()
    participant P283 as readLocalStore()
    participant P284 as progressValue()
    participant P285 as tolerantParse()
    participant P286 as .finish()
    participant P287 as .readSite()
    participant P288 as tH()
    participant P289 as ue()
    participant P290 as gie()
    participant P291 as _ie()
    participant P292 as bie()
    participant P293 as _processInputParams()
    participant P294 as _getCached()
    participant P295 as SM()
    participant P296 as nue()
    participant P297 as parseJson()
    participant P298 as deepClone()
    participant P299 as checkFormat()
    participant P300 as .readLinks()
    participant P301 as main()
    participant P302 as .publicPaths()
    participant P303 as .sharedWith()
    participant P304 as .sharedWith()
    participant P305 as .serverLog()
    participant P306 as implement()
    participant P307 as strictImplement()
    participant P308 as parseWithPrompt()
    participant P309 as .parseJson()
    participant P310 as .bridgeActions()
    participant P311 as .answerBridge()
    participant P312 as .bridgeActionNames()
    participant P313 as .loadManifest()
    participant P314 as validateQuoteOffer()
    participant P315 as .toolResults()
    participant P316 as .resultSummary()
    participant P317 as .partnerText()
    participant P318 as .takePending()
    participant P319 as .takePending()
    participant P320 as loadJson()
    participant P321 as toString()
    participant P322 as f
    participant P323 as r
    participant P324 as .run()
    participant P325 as vb()
    participant P326 as generate()
    participant P327 as .log()
    participant P328 as .append()
    participant P329 as nN()
    participant P330 as buildToolTable()
    participant P331 as .run()
    participant P332 as tj()
    participant P333 as _generateUncached()
    participant P334 as .note()
    participant P335 as W4()
    participant P336 as pop()
    participant P337 as Jue()
    participant P338 as runAgentLangChain()
    participant P339 as zO()
    participant P340 as lz()
    participant P341 as renderMarkdown()
    participant P342 as .runTurn()
    participant P343 as c()
    participant P344 as hW()
    participant P345 as runAgentManual()
    participant P346 as gX()
    participant P347 as vt()
    participant P348 as nZ()
    participant P349 as gR()
    participant P350 as kc()
    participant P351 as .caseBridgePage()
    participant P352 as processRunOperation()
    participant P353 as ff()
    participant P354 as qP()
    participant P355 as Xt()
    participant P356 as Qb()
    participant P357 as pz()
    participant P358 as normalizePresentation()
    participant P359 as TI()
    participant P360 as _listenForAbort()
    participant P361 as once()
    participant P362 as EV()
    participant P363 as fL()
    participant P364 as createChild()
    participant P365 as c2()
    participant P366 as Of()
    participant P367 as one()
    participant P368 as uQ()
    participant P369 as d
    participant P370 as loadActionModule()
    participant P371 as AD()
    participant P372 as rJ()
    participant P373 as _G()
    participant P374 as multipartIngestRuns()
    participant P375 as handleChainError()
    participant P376 as onRunUpdate()
    participant P377 as .get()
    participant P378 as .onEvent()
    participant P379 as .allowedChecks()
    participant P380 as Fae()
    participant P381 as _addMessage()
    participant P382 as uJ()
    participant P383 as Sl()
    participant P384 as Q
    participant P385 as drainAutoBatchQueue()
    participant P386 as batchIngestRuns()
    participant P387 as handleChainEnd()
    participant P388 as updateFromRunTree()
    participant P389 as addHandler()
    participant P390 as xW()
    participant P391 as cQ()
    participant P392 as _reduceChatOpenAITools()
    participant P393 as validateNetwork()
    participant P394 as .record()
    participant P395 as .caseAllowed()
    participant P396 as .querySelectorAll()
    participant P397 as on()
    participant P398 as _addChatCompletion()
    participant P399 as Du()
    participant P400 as lL()
    participant P401 as pk()
    participant P402 as VK()
    participant P403 as $b()
    participant P404 as kp()
    participant P405 as If()
    participant P406 as hp()
    participant P407 as nae()
    participant P408 as discoverRemoteActions()
    participant P409 as .checkPartners()
    participant P410 as .evidence()
    participant P411 as $v()
    participant P412 as _serializeRunParts()
    participant P413 as handleLLMError()
    participant P414 as handleToolError()
    participant P415 as _write()
    participant P416 as Np()
    participant P417 as Wr()
    participant P418 as Mae()
    participant P419 as kt()
    participant P420 as read()
    participant P421 as renderNodes()
    participant P422 as bU()
    participant P423 as Bs()
    participant P424 as fg()
    participant P425 as pg()
    participant P426 as X4()
    participant P427 as handleLLMEnd()
    participant P428 as handleToolEnd()
    participant P429 as handleRetrieverError()
    participant P430 as addTags()
    participant P431 as wf()
    participant P432 as gN()
    participant P433 as consolidateIntakePresentations()
    participant P434 as parseAgentResponse()
    participant P435 as validate_network()
    participant P436 as .printReach()
    participant P437 as .describeTool()
    participant P438 as .testPolicyRefusal()
    participant P439 as .expect()
    participant P440 as .requestsTo()
    participant P441 as Bae()
    participant P442 as PD()
    participant P443 as eL()
    participant P444 as ES()
    participant P445 as contentBlocks()
    participant P446 as Ik()
    participant P447 as getStaleEntries()
    participant P448 as _sendBatchToOTELTranslator()
    participant P449 as handleRetrieverEnd()
    participant P450 as handleLLMNewToken()
    participant P451 as ZW()
    participant P452 as iB()
    participant P453 as flatten()
    participant P454 as Si()
    participant P455 as _consume()
    participant P456 as .parseArray()
    participant P457 as validate_missing_nodes()
    participant P458 as validateNode()
    participant P459 as .checkManifest()
    participant P460 as .checkUrl()
    participant P461 as .readNetwork()
    participant P462 as .checkBridge()
    participant P463 as .say()
    participant P464 as .chats()
    participant P465 as enqueue()
    participant P466 as RD()
    participant P467 as yM()
    participant P468 as writeParts()
    participant P469 as _loadChildRuns()
    participant P470 as _logEvaluationFeedback()
    participant P471 as toHeader()
    participant P472 as handleAgentAction()
    participant P473 as K
    participant P474 as Gw()
    participant P475 as Hf()
    participant P476 as due()
    participant P477 as agent_names()
    participant P478 as validate_shape()
    participant P479 as validate_front_man()
    participant P480 as .checkNetwork()
    participant P481 as .checkAgent()
    participant P482 as .search()
    participant P483 as .appendChild()
    participant P484 as .onEvent()
    participant P485 as wue()
    participant P486 as uL()
    participant P487 as _createNodeFetchBody()
    participant P488 as _addChildRun()
    participant P489 as handleAgentEnd()
    participant P490 as handleText()
    participant P491 as lF()
    participant P492 as gF()
    participant P493 as yF()
    participant P494 as alloc()
    participant P495 as attach()
    participant P496 as addEdge()
    participant P497 as .execute()
    participant P498 as ._emit()
    participant P499 as .steer()
    participant P500 as .checkPlaceholders()
    participant P501 as .run()
    participant P502 as .readManifest()
    participant P503 as .checkBridgeScripts()
    participant P504 as .checkBridgeManifest()
    participant P505 as .respond()
    participant P506 as .websiteTools()
    participant P507 as addEvent()
    participant P508 as _2()
    participant P509 as _0()
    participant P510 as guard()
    participant P511 as path()
    participant P512 as .checkSubset()
    participant P513 as .loadTemplateRules()
    participant P514 as .checkAgentTools()
    participant P515 as .allowedOrigins()
    participant P516 as .checkScript()
    participant P517 as .paths()
    participant P518 as .events()
    participant P519 as .chats()
    participant P520 as .readBody()
    participant P521 as .filesWithKey()
    participant P522 as validateFlatHoconParameters()
    participant P523 as .websiteToolNames()
    participant P524 as .offeredTools()
    participant P525 as .checkComments()
    participant P526 as .checkTemplateRules()
    participant P527 as .checkModels()
    participant P528 as .checkReplacementStrings()
    participant P529 as .checkDiscovery()
    participant P530 as .compareOutputs()
    participant P531 as .moduleScripts()
    participant P532 as walkFiles()
    participant P533 as .words()
    participant P534 as .focusedIds()
    participant P535 as .appendToBody()
    participant P536 as .frameMessage()
    participant P537 as .answerCard()
    participant P538 as .traceSummary()
    participant P539 as .busyPorts()
    participant P540 as .checkBridge()
    participant P541 as .findNetwork()
    participant P542 as .records()
    participant P543 as .chat()
    participant P544 as .toolNames()
    participant P545 as .describe()
    participant P546 as .filesUnder()
    participant P547 as .buildCheck()
    participant P548 as .argText()
    participant P549 as .modelList()
    participant P550 as .routerSince()
    participant P551 as .recordRuntimeReview()
    participant P552 as .append()
    participant P553 as .addEventListener()
    participant P554 as .insertRow()
    participant P555 as .insertCell()
    participant P556 as .appendChildren()
    participant P557 as .showDialog()
    participant P558 as .addListener()
    participant P559 as .requestsTo()
    participant P560 as .onEvent()
    P0->>+ P1: calls
    P1-->>- P0: return
    P1->>+ P0: calls
    P0-->>- P1: return
    P1->>+ P2: calls
    P2-->>- P1: return
    P2->>+ P1: calls
    P1-->>- P2: return
    P2->>+ P3: calls
    P3-->>- P2: return
    P2->>+ P4: calls
    P4-->>- P2: return
    P2->>+ P5: calls
    P5-->>- P2: return
    P2->>+ P6: calls
    P6-->>- P2: return
    P2->>+ P7: calls
    P7-->>- P2: return
    P2->>+ P8: calls
    P8-->>- P2: return
    P2->>+ P9: calls
    P9-->>- P2: return
    P2->>+ P10: calls
    P10-->>- P2: return
    P2->>+ P11: calls
    P11-->>- P2: return
    P2->>+ P12: calls
    P12-->>- P2: return
    P2->>+ P13: calls
    P13-->>- P2: return
    P2->>+ P14: calls
    P14-->>- P2: return
    P2->>+ P15: calls
    P15-->>- P2: return
    P2->>+ P16: calls
    P16-->>- P2: return
    P2->>+ P17: calls
    P17-->>- P2: return
    P2->>+ P18: calls
    P18-->>- P2: return
    P2->>+ P19: calls
    P19-->>- P2: return
    P2->>+ P20: calls
    P20-->>- P2: return
    P2->>+ P21: calls
    P21-->>- P2: return
    P2->>+ P22: calls
    P22-->>- P2: return
    P2->>+ P23: calls
    P23-->>- P2: return
    P2->>+ P24: calls
    P24-->>- P2: return
    P2->>+ P25: calls
    P25-->>- P2: return
    P2->>+ P26: calls
    P26-->>- P2: return
    P2->>+ P27: calls
    P27-->>- P2: return
    P2->>+ P28: calls
    P28-->>- P2: return
    P2->>+ P29: calls
    P29-->>- P2: return
    P2->>+ P30: calls
    P30-->>- P2: return
    P2->>+ P31: calls
    P31-->>- P2: return
    P2->>+ P32: calls
    P32-->>- P2: return
    P2->>+ P33: calls
    P33-->>- P2: return
    P2->>+ P34: calls
    P34-->>- P2: return
    P2->>+ P35: calls
    P35-->>- P2: return
    P2->>+ P36: calls
    P36-->>- P2: return
    P2->>+ P37: calls
    P37-->>- P2: return
    P2->>+ P38: calls
    P38-->>- P2: return
    P2->>+ P39: calls
    P39-->>- P2: return
    P2->>+ P40: calls
    P40-->>- P2: return
    P2->>+ P41: calls
    P41-->>- P2: return
    P2->>+ P42: calls
    P42-->>- P2: return
    P2->>+ P43: calls
    P43-->>- P2: return
    P2->>+ P44: calls
    P44-->>- P2: return
    P2->>+ P45: calls
    P45-->>- P2: return
    P2->>+ P46: calls
    P46-->>- P2: return
    P2->>+ P47: calls
    P47-->>- P2: return
    P2->>+ P48: calls
    P48-->>- P2: return
    P2->>+ P49: calls
    P49-->>- P2: return
    P2->>+ P50: calls
    P50-->>- P2: return
    P2->>+ P51: calls
    P51-->>- P2: return
    P2->>+ P52: calls
    P52-->>- P2: return
    P2->>+ P53: calls
    P53-->>- P2: return
    P2->>+ P54: calls
    P54-->>- P2: return
    P2->>+ P55: calls
    P55-->>- P2: return
    P2->>+ P56: calls
    P56-->>- P2: return
    P2->>+ P57: calls
    P57-->>- P2: return
    P2->>+ P58: calls
    P58-->>- P2: return
    P2->>+ P59: calls
    P59-->>- P2: return
    P2->>+ P60: calls
    P60-->>- P2: return
    P2->>+ P61: calls
    P61-->>- P2: return
    P2->>+ P62: calls
    P62-->>- P2: return
    P2->>+ P63: calls
    P63-->>- P2: return
    P2->>+ P64: calls
    P64-->>- P2: return
    P2->>+ P65: calls
    P65-->>- P2: return
    P2->>+ P66: calls
    P66-->>- P2: return
    P2->>+ P67: calls
    P67-->>- P2: return
    P2->>+ P68: calls
    P68-->>- P2: return
    P2->>+ P69: calls
    P69-->>- P2: return
    P2->>+ P70: calls
    P70-->>- P2: return
    P2->>+ P71: calls
    P71-->>- P2: return
    P2->>+ P72: calls
    P72-->>- P2: return
    P2->>+ P73: calls
    P73-->>- P2: return
    P2->>+ P74: calls
    P74-->>- P2: return
    P2->>+ P75: calls
    P75-->>- P2: return
    P2->>+ P76: calls
    P76-->>- P2: return
    P2->>+ P77: calls
    P77-->>- P2: return
    P2->>+ P78: calls
    P78-->>- P2: return
    P2->>+ P79: calls
    P79-->>- P2: return
    P2->>+ P80: calls
    P80-->>- P2: return
    P2->>+ P81: calls
    P81-->>- P2: return
    P2->>+ P82: calls
    P82-->>- P2: return
    P2->>+ P83: calls
    P83-->>- P2: return
    P2->>+ P84: calls
    P84-->>- P2: return
    P2->>+ P85: calls
    P85-->>- P2: return
    P2->>+ P86: calls
    P86-->>- P2: return
    P2->>+ P87: calls
    P87-->>- P2: return
    P2->>+ P88: calls
    P88-->>- P2: return
    P2->>+ P89: calls
    P89-->>- P2: return
    P2->>+ P90: calls
    P90-->>- P2: return
    P2->>+ P91: calls
    P91-->>- P2: return
    P2->>+ P92: calls
    P92-->>- P2: return
    P2->>+ P93: calls
    P93-->>- P2: return
    P2->>+ P94: calls
    P94-->>- P2: return
    P2->>+ P95: calls
    P95-->>- P2: return
    P2->>+ P96: calls
    P96-->>- P2: return
    P2->>+ P97: calls
    P97-->>- P2: return
    P2->>+ P98: calls
    P98-->>- P2: return
    P2->>+ P99: calls
    P99-->>- P2: return
    P2->>+ P100: calls
    P100-->>- P2: return
    P2->>+ P101: calls
    P101-->>- P2: return
    P2->>+ P102: calls
    P102-->>- P2: return
    P2->>+ P103: calls
    P103-->>- P2: return
    P2->>+ P104: calls
    P104-->>- P2: return
    P2->>+ P105: calls
    P105-->>- P2: return
    P2->>+ P106: calls
    P106-->>- P2: return
    P2->>+ P107: calls
    P107-->>- P2: return
    P2->>+ P108: calls
    P108-->>- P2: return
    P2->>+ P109: calls
    P109-->>- P2: return
    P2->>+ P110: calls
    P110-->>- P2: return
    P2->>+ P111: calls
    P111-->>- P2: return
    P2->>+ P112: calls
    P112-->>- P2: return
    P2->>+ P113: calls
    P113-->>- P2: return
    P2->>+ P114: calls
    P114-->>- P2: return
    P2->>+ P115: calls
    P115-->>- P2: return
    P2->>+ P116: calls
    P116-->>- P2: return
    P2->>+ P117: calls
    P117-->>- P2: return
    P2->>+ P118: calls
    P118-->>- P2: return
    P2->>+ P119: calls
    P119-->>- P2: return
    P2->>+ P120: calls
    P120-->>- P2: return
    P2->>+ P121: calls
    P121-->>- P2: return
    P2->>+ P122: calls
    P122-->>- P2: return
    P2->>+ P123: calls
    P123-->>- P2: return
    P2->>+ P124: calls
    P124-->>- P2: return
    P2->>+ P125: calls
    P125-->>- P2: return
    P2->>+ P126: calls
    P126-->>- P2: return
    P2->>+ P127: calls
    P127-->>- P2: return
    P2->>+ P128: calls
    P128-->>- P2: return
    P2->>+ P129: calls
    P129-->>- P2: return
    P2->>+ P130: calls
    P130-->>- P2: return
    P2->>+ P131: calls
    P131-->>- P2: return
    P2->>+ P132: calls
    P132-->>- P2: return
    P2->>+ P133: calls
    P133-->>- P2: return
    P2->>+ P134: calls
    P134-->>- P2: return
    P2->>+ P135: calls
    P135-->>- P2: return
    P2->>+ P136: calls
    P136-->>- P2: return
    P2->>+ P137: calls
    P137-->>- P2: return
    P2->>+ P138: calls
    P138-->>- P2: return
    P2->>+ P139: calls
    P139-->>- P2: return
    P2->>+ P140: calls
    P140-->>- P2: return
    P2->>+ P141: calls
    P141-->>- P2: return
    P2->>+ P142: calls
    P142-->>- P2: return
    P2->>+ P143: calls
    P143-->>- P2: return
    P2->>+ P144: calls
    P144-->>- P2: return
    P2->>+ P145: calls
    P145-->>- P2: return
    P2->>+ P146: calls
    P146-->>- P2: return
    P2->>+ P147: calls
    P147-->>- P2: return
    P2->>+ P148: calls
    P148-->>- P2: return
    P2->>+ P149: calls
    P149-->>- P2: return
    P2->>+ P150: calls
    P150-->>- P2: return
    P2->>+ P151: calls
    P151-->>- P2: return
    P2->>+ P152: calls
    P152-->>- P2: return
    P2->>+ P153: calls
    P153-->>- P2: return
    P2->>+ P154: calls
    P154-->>- P2: return
    P2->>+ P155: calls
    P155-->>- P2: return
    P2->>+ P156: calls
    P156-->>- P2: return
    P2->>+ P157: calls
    P157-->>- P2: return
    P2->>+ P158: calls
    P158-->>- P2: return
    P2->>+ P159: calls
    P159-->>- P2: return
    P2->>+ P160: calls
    P160-->>- P2: return
    P2->>+ P161: calls
    P161-->>- P2: return
    P2->>+ P162: calls
    P162-->>- P2: return
    P2->>+ P163: calls
    P163-->>- P2: return
    P2->>+ P164: calls
    P164-->>- P2: return
    P2->>+ P165: calls
    P165-->>- P2: return
    P2->>+ P166: calls
    P166-->>- P2: return
    P2->>+ P167: calls
    P167-->>- P2: return
    P2->>+ P168: calls
    P168-->>- P2: return
    P2->>+ P169: calls
    P169-->>- P2: return
    P2->>+ P170: calls
    P170-->>- P2: return
    P2->>+ P171: calls
    P171-->>- P2: return
    P2->>+ P172: calls
    P172-->>- P2: return
    P2->>+ P173: calls
    P173-->>- P2: return
    P2->>+ P174: calls
    P174-->>- P2: return
    P2->>+ P175: calls
    P175-->>- P2: return
    P2->>+ P176: calls
    P176-->>- P2: return
    P2->>+ P177: calls
    P177-->>- P2: return
    P2->>+ P178: calls
    P178-->>- P2: return
    P2->>+ P179: calls
    P179-->>- P2: return
    P2->>+ P180: calls
    P180-->>- P2: return
    P2->>+ P181: calls
    P181-->>- P2: return
    P2->>+ P182: calls
    P182-->>- P2: return
    P2->>+ P183: calls
    P183-->>- P2: return
    P2->>+ P184: calls
    P184-->>- P2: return
    P2->>+ P185: calls
    P185-->>- P2: return
    P2->>+ P186: calls
    P186-->>- P2: return
    P1->>+ P187: calls
    P187-->>- P1: return
    P1->>+ P188: calls
    P188-->>- P1: return
    P1->>+ P189: calls
    P189-->>- P1: return
    P1->>+ P3: calls
    P3-->>- P1: return
    P1->>+ P190: calls
    P190-->>- P1: return
    P1->>+ P4: calls
    P4-->>- P1: return
    P1->>+ P191: calls
    P191-->>- P1: return
    P1->>+ P192: calls
    P192-->>- P1: return
    P1->>+ P193: calls
    P193-->>- P1: return
    P1->>+ P194: calls
    P194-->>- P1: return
    P1->>+ P195: calls
    P195-->>- P1: return
    P1->>+ P196: calls
    P196-->>- P1: return
    P1->>+ P197: calls
    P197-->>- P1: return
    P1->>+ P12: calls
    P12-->>- P1: return
    P1->>+ P198: calls
    P198-->>- P1: return
    P1->>+ P199: calls
    P199-->>- P1: return
    P1->>+ P200: calls
    P200-->>- P1: return
    P1->>+ P201: calls
    P201-->>- P1: return
    P1->>+ P202: calls
    P202-->>- P1: return
    P1->>+ P203: calls
    P203-->>- P1: return
    P1->>+ P204: calls
    P204-->>- P1: return
    P1->>+ P20: calls
    P20-->>- P1: return
    P1->>+ P205: calls
    P205-->>- P1: return
    P1->>+ P206: calls
    P206-->>- P1: return
    P1->>+ P207: calls
    P207-->>- P1: return
    P1->>+ P208: calls
    P208-->>- P1: return
    P1->>+ P23: calls
    P23-->>- P1: return
    P1->>+ P209: calls
    P209-->>- P1: return
    P1->>+ P210: calls
    P210-->>- P1: return
    P1->>+ P211: calls
    P211-->>- P1: return
    P1->>+ P212: calls
    P212-->>- P1: return
    P1->>+ P37: calls
    P37-->>- P1: return
    P1->>+ P213: calls
    P213-->>- P1: return
    P1->>+ P214: calls
    P214-->>- P1: return
    P1->>+ P215: calls
    P215-->>- P1: return
    P1->>+ P216: calls
    P216-->>- P1: return
    P1->>+ P217: calls
    P217-->>- P1: return
    P1->>+ P218: calls
    P218-->>- P1: return
    P1->>+ P219: calls
    P219-->>- P1: return
    P1->>+ P220: calls
    P220-->>- P1: return
    P1->>+ P221: calls
    P221-->>- P1: return
    P1->>+ P222: calls
    P222-->>- P1: return
    P1->>+ P223: calls
    P223-->>- P1: return
    P1->>+ P224: calls
    P224-->>- P1: return
    P1->>+ P225: calls
    P225-->>- P1: return
    P1->>+ P226: calls
    P226-->>- P1: return
    P1->>+ P227: calls
    P227-->>- P1: return
    P1->>+ P228: calls
    P228-->>- P1: return
    P1->>+ P229: calls
    P229-->>- P1: return
    P1->>+ P230: calls
    P230-->>- P1: return
    P1->>+ P80: calls
    P80-->>- P1: return
    P1->>+ P231: calls
    P231-->>- P1: return
    P1->>+ P232: calls
    P232-->>- P1: return
    P1->>+ P233: calls
    P233-->>- P1: return
    P1->>+ P234: calls
    P234-->>- P1: return
    P1->>+ P235: calls
    P235-->>- P1: return
    P1->>+ P236: calls
    P236-->>- P1: return
    P1->>+ P237: calls
    P237-->>- P1: return
    P1->>+ P238: calls
    P238-->>- P1: return
    P1->>+ P239: calls
    P239-->>- P1: return
    P1->>+ P240: calls
    P240-->>- P1: return
    P1->>+ P241: calls
    P241-->>- P1: return
    P1->>+ P242: calls
    P242-->>- P1: return
    P1->>+ P243: calls
    P243-->>- P1: return
    P1->>+ P244: calls
    P244-->>- P1: return
    P1->>+ P245: calls
    P245-->>- P1: return
    P1->>+ P246: calls
    P246-->>- P1: return
    P1->>+ P247: calls
    P247-->>- P1: return
    P1->>+ P248: calls
    P248-->>- P1: return
    P1->>+ P249: calls
    P249-->>- P1: return
    P1->>+ P250: calls
    P250-->>- P1: return
    P1->>+ P251: calls
    P251-->>- P1: return
    P1->>+ P252: calls
    P252-->>- P1: return
    P1->>+ P253: calls
    P253-->>- P1: return
    P1->>+ P254: calls
    P254-->>- P1: return
    P1->>+ P255: calls
    P255-->>- P1: return
    P1->>+ P256: calls
    P256-->>- P1: return
    P1->>+ P257: calls
    P257-->>- P1: return
    P1->>+ P258: calls
    P258-->>- P1: return
    P1->>+ P259: calls
    P259-->>- P1: return
    P1->>+ P260: calls
    P260-->>- P1: return
    P1->>+ P111: calls
    P111-->>- P1: return
    P1->>+ P261: calls
    P261-->>- P1: return
    P1->>+ P262: calls
    P262-->>- P1: return
    P1->>+ P263: calls
    P263-->>- P1: return
    P1->>+ P264: calls
    P264-->>- P1: return
    P1->>+ P265: calls
    P265-->>- P1: return
    P1->>+ P266: calls
    P266-->>- P1: return
    P1->>+ P267: calls
    P267-->>- P1: return
    P1->>+ P268: calls
    P268-->>- P1: return
    P1->>+ P269: calls
    P269-->>- P1: return
    P1->>+ P270: calls
    P270-->>- P1: return
    P1->>+ P271: calls
    P271-->>- P1: return
    P1->>+ P272: calls
    P272-->>- P1: return
    P1->>+ P273: calls
    P273-->>- P1: return
    P1->>+ P274: calls
    P274-->>- P1: return
    P1->>+ P275: calls
    P275-->>- P1: return
    P1->>+ P276: calls
    P276-->>- P1: return
    P1->>+ P277: calls
    P277-->>- P1: return
    P1->>+ P278: calls
    P278-->>- P1: return
    P1->>+ P279: calls
    P279-->>- P1: return
    P1->>+ P280: calls
    P280-->>- P1: return
    P1->>+ P281: calls
    P281-->>- P1: return
    P1->>+ P282: calls
    P282-->>- P1: return
    P1->>+ P283: calls
    P283-->>- P1: return
    P1->>+ P284: calls
    P284-->>- P1: return
    P1->>+ P285: calls
    P285-->>- P1: return
    P1->>+ P286: calls
    P286-->>- P1: return
    P1->>+ P287: calls
    P287-->>- P1: return
    P1->>+ P135: calls
    P135-->>- P1: return
    P1->>+ P288: calls
    P288-->>- P1: return
    P1->>+ P289: calls
    P289-->>- P1: return
    P1->>+ P290: calls
    P290-->>- P1: return
    P1->>+ P291: calls
    P291-->>- P1: return
    P1->>+ P292: calls
    P292-->>- P1: return
    P1->>+ P293: calls
    P293-->>- P1: return
    P1->>+ P294: calls
    P294-->>- P1: return
    P1->>+ P295: calls
    P295-->>- P1: return
    P1->>+ P296: calls
    P296-->>- P1: return
    P1->>+ P297: calls
    P297-->>- P1: return
    P1->>+ P298: calls
    P298-->>- P1: return
    P1->>+ P299: calls
    P299-->>- P1: return
    P1->>+ P300: calls
    P300-->>- P1: return
    P1->>+ P301: calls
    P301-->>- P1: return
    P1->>+ P157: calls
    P157-->>- P1: return
    P1->>+ P302: calls
    P302-->>- P1: return
    P1->>+ P303: calls
    P303-->>- P1: return
    P1->>+ P163: calls
    P163-->>- P1: return
    P1->>+ P304: calls
    P304-->>- P1: return
    P1->>+ P305: calls
    P305-->>- P1: return
    P1->>+ P306: calls
    P306-->>- P1: return
    P1->>+ P307: calls
    P307-->>- P1: return
    P1->>+ P308: calls
    P308-->>- P1: return
    P1->>+ P309: calls
    P309-->>- P1: return
    P1->>+ P310: calls
    P310-->>- P1: return
    P1->>+ P311: calls
    P311-->>- P1: return
    P1->>+ P312: calls
    P312-->>- P1: return
    P1->>+ P313: calls
    P313-->>- P1: return
    P1->>+ P314: calls
    P314-->>- P1: return
    P1->>+ P315: calls
    P315-->>- P1: return
    P1->>+ P316: calls
    P316-->>- P1: return
    P1->>+ P317: calls
    P317-->>- P1: return
    P1->>+ P318: calls
    P318-->>- P1: return
    P1->>+ P319: calls
    P319-->>- P1: return
    P1->>+ P185: calls
    P185-->>- P1: return
    P1->>+ P320: calls
    P320-->>- P1: return
    P0->>+ P8: calls
    P8-->>- P0: return
    P0->>+ P321: calls
    P321-->>- P0: return
    P0->>+ P10: calls
    P10-->>- P0: return
    P0->>+ P322: calls
    P322-->>- P0: return
    P0->>+ P323: calls
    P323-->>- P0: return
    P0->>+ P15: calls
    P15-->>- P0: return
    P0->>+ P18: calls
    P18-->>- P0: return
    P0->>+ P20: calls
    P20-->>- P0: return
    P0->>+ P324: calls
    P324-->>- P0: return
    P0->>+ P325: calls
    P325-->>- P0: return
    P0->>+ P326: calls
    P326-->>- P0: return
    P0->>+ P327: calls
    P327-->>- P0: return
    P0->>+ P207: calls
    P207-->>- P0: return
    P0->>+ P328: calls
    P328-->>- P0: return
    P0->>+ P23: calls
    P23-->>- P0: return
    P0->>+ P329: calls
    P329-->>- P0: return
    P0->>+ P330: calls
    P330-->>- P0: return
    P0->>+ P331: calls
    P331-->>- P0: return
    P0->>+ P332: calls
    P332-->>- P0: return
    P0->>+ P26: calls
    P26-->>- P0: return
    P0->>+ P27: calls
    P27-->>- P0: return
    P0->>+ P333: calls
    P333-->>- P0: return
    P0->>+ P334: calls
    P334-->>- P0: return
    P0->>+ P335: calls
    P335-->>- P0: return
    P0->>+ P336: calls
    P336-->>- P0: return
    P0->>+ P337: calls
    P337-->>- P0: return
    P0->>+ P338: calls
    P338-->>- P0: return
    P0->>+ P339: calls
    P339-->>- P0: return
    P0->>+ P210: calls
    P210-->>- P0: return
    P0->>+ P32: calls
    P32-->>- P0: return
    P0->>+ P340: calls
    P340-->>- P0: return
    P0->>+ P341: calls
    P341-->>- P0: return
    P0->>+ P342: calls
    P342-->>- P0: return
    P0->>+ P343: calls
    P343-->>- P0: return
    P0->>+ P344: calls
    P344-->>- P0: return
    P0->>+ P214: calls
    P214-->>- P0: return
    P0->>+ P212: calls
    P212-->>- P0: return
    P0->>+ P39: calls
    P39-->>- P0: return
    P0->>+ P345: calls
    P345-->>- P0: return
    P0->>+ P215: calls
    P215-->>- P0: return
    P0->>+ P346: calls
    P346-->>- P0: return
    P0->>+ P347: calls
    P347-->>- P0: return
    P0->>+ P348: calls
    P348-->>- P0: return
    P0->>+ P44: calls
    P44-->>- P0: return
    P0->>+ P349: calls
    P349-->>- P0: return
    P0->>+ P350: calls
    P350-->>- P0: return
    P0->>+ P218: calls
    P218-->>- P0: return
    P0->>+ P351: calls
    P351-->>- P0: return
    P0->>+ P47: calls
    P47-->>- P0: return
    P0->>+ P352: calls
    P352-->>- P0: return
    P0->>+ P353: calls
    P353-->>- P0: return
    P0->>+ P354: calls
    P354-->>- P0: return
    P0->>+ P355: calls
    P355-->>- P0: return
    P0->>+ P356: calls
    P356-->>- P0: return
    P0->>+ P357: calls
    P357-->>- P0: return
    P0->>+ P358: calls
    P358-->>- P0: return
    P0->>+ P220: calls
    P220-->>- P0: return
    P0->>+ P359: calls
    P359-->>- P0: return
    P0->>+ P360: calls
    P360-->>- P0: return
    P0->>+ P361: calls
    P361-->>- P0: return
    P0->>+ P362: calls
    P362-->>- P0: return
    P0->>+ P363: calls
    P363-->>- P0: return
    P0->>+ P364: calls
    P364-->>- P0: return
    P0->>+ P365: calls
    P365-->>- P0: return
    P0->>+ P366: calls
    P366-->>- P0: return
    P0->>+ P56: calls
    P56-->>- P0: return
    P0->>+ P367: calls
    P367-->>- P0: return
    P0->>+ P368: calls
    P368-->>- P0: return
    P0->>+ P369: calls
    P369-->>- P0: return
    P0->>+ P370: calls
    P370-->>- P0: return
    P0->>+ P371: calls
    P371-->>- P0: return
    P0->>+ P372: calls
    P372-->>- P0: return
    P0->>+ P373: calls
    P373-->>- P0: return
    P0->>+ P374: calls
    P374-->>- P0: return
    P0->>+ P375: calls
    P375-->>- P0: return
    P0->>+ P376: calls
    P376-->>- P0: return
    P0->>+ P377: calls
    P377-->>- P0: return
    P0->>+ P378: calls
    P378-->>- P0: return
    P0->>+ P379: calls
    P379-->>- P0: return
    P0->>+ P227: calls
    P227-->>- P0: return
    P0->>+ P380: calls
    P380-->>- P0: return
    P0->>+ P381: calls
    P381-->>- P0: return
    P0->>+ P382: calls
    P382-->>- P0: return
    P0->>+ P383: calls
    P383-->>- P0: return
    P0->>+ P384: calls
    P384-->>- P0: return
    P0->>+ P385: calls
    P385-->>- P0: return
    P0->>+ P386: calls
    P386-->>- P0: return
    P0->>+ P71: calls
    P71-->>- P0: return
    P0->>+ P387: calls
    P387-->>- P0: return
    P0->>+ P388: calls
    P388-->>- P0: return
    P0->>+ P389: calls
    P389-->>- P0: return
    P0->>+ P390: calls
    P390-->>- P0: return
    P0->>+ P391: calls
    P391-->>- P0: return
    P0->>+ P392: calls
    P392-->>- P0: return
    P0->>+ P393: calls
    P393-->>- P0: return
    P0->>+ P78: calls
    P78-->>- P0: return
    P0->>+ P79: calls
    P79-->>- P0: return
    P0->>+ P394: calls
    P394-->>- P0: return
    P0->>+ P395: calls
    P395-->>- P0: return
    P0->>+ P396: calls
    P396-->>- P0: return
    P0->>+ P397: calls
    P397-->>- P0: return
    P0->>+ P398: calls
    P398-->>- P0: return
    P0->>+ P399: calls
    P399-->>- P0: return
    P0->>+ P400: calls
    P400-->>- P0: return
    P0->>+ P401: calls
    P401-->>- P0: return
    P0->>+ P402: calls
    P402-->>- P0: return
    P0->>+ P403: calls
    P403-->>- P0: return
    P0->>+ P404: calls
    P404-->>- P0: return
    P0->>+ P238: calls
    P238-->>- P0: return
    P0->>+ P405: calls
    P405-->>- P0: return
    P0->>+ P406: calls
    P406-->>- P0: return
    P0->>+ P237: calls
    P237-->>- P0: return
    P0->>+ P407: calls
    P407-->>- P0: return
    P0->>+ P239: calls
    P239-->>- P0: return
    P0->>+ P408: calls
    P408-->>- P0: return
    P0->>+ P89: calls
    P89-->>- P0: return
    P0->>+ P409: calls
    P409-->>- P0: return
    P0->>+ P410: calls
    P410-->>- P0: return
    P0->>+ P95: calls
    P95-->>- P0: return
    P0->>+ P411: calls
    P411-->>- P0: return
    P0->>+ P412: calls
    P412-->>- P0: return
    P0->>+ P413: calls
    P413-->>- P0: return
    P0->>+ P414: calls
    P414-->>- P0: return
    P0->>+ P415: calls
    P415-->>- P0: return
    P0->>+ P416: calls
    P416-->>- P0: return
    P0->>+ P417: calls
    P417-->>- P0: return
    P0->>+ P418: calls
    P418-->>- P0: return
    P0->>+ P419: calls
    P419-->>- P0: return
    P0->>+ P420: calls
    P420-->>- P0: return
    P0->>+ P421: calls
    P421-->>- P0: return
    P0->>+ P252: calls
    P252-->>- P0: return
    P0->>+ P422: calls
    P422-->>- P0: return
    P0->>+ P423: calls
    P423-->>- P0: return
    P0->>+ P424: calls
    P424-->>- P0: return
    P0->>+ P425: calls
    P425-->>- P0: return
    P0->>+ P426: calls
    P426-->>- P0: return
    P0->>+ P104: calls
    P104-->>- P0: return
    P0->>+ P427: calls
    P427-->>- P0: return
    P0->>+ P428: calls
    P428-->>- P0: return
    P0->>+ P429: calls
    P429-->>- P0: return
    P0->>+ P430: calls
    P430-->>- P0: return
    P0->>+ P431: calls
    P431-->>- P0: return
    P0->>+ P254: calls
    P254-->>- P0: return
    P0->>+ P432: calls
    P432-->>- P0: return
    P0->>+ P433: calls
    P433-->>- P0: return
    P0->>+ P434: calls
    P434-->>- P0: return
    P0->>+ P435: calls
    P435-->>- P0: return
    P0->>+ P436: calls
    P436-->>- P0: return
    P0->>+ P437: calls
    P437-->>- P0: return
    P0->>+ P438: calls
    P438-->>- P0: return
    P0->>+ P259: calls
    P259-->>- P0: return
    P0->>+ P439: calls
    P439-->>- P0: return
    P0->>+ P440: calls
    P440-->>- P0: return
    P0->>+ P260: calls
    P260-->>- P0: return
    P0->>+ P441: calls
    P441-->>- P0: return
    P0->>+ P442: calls
    P442-->>- P0: return
    P0->>+ P443: calls
    P443-->>- P0: return
    P0->>+ P444: calls
    P444-->>- P0: return
    P0->>+ P445: calls
    P445-->>- P0: return
    P0->>+ P446: calls
    P446-->>- P0: return
    P0->>+ P447: calls
    P447-->>- P0: return
    P0->>+ P448: calls
    P448-->>- P0: return
    P0->>+ P449: calls
    P449-->>- P0: return
    P0->>+ P450: calls
    P450-->>- P0: return
    P0->>+ P451: calls
    P451-->>- P0: return
    P0->>+ P452: calls
    P452-->>- P0: return
    P0->>+ P453: calls
    P453-->>- P0: return
    P0->>+ P454: calls
    P454-->>- P0: return
    P0->>+ P455: calls
    P455-->>- P0: return
    P0->>+ P456: calls
    P456-->>- P0: return
    P0->>+ P457: calls
    P457-->>- P0: return
    P0->>+ P458: calls
    P458-->>- P0: return
    P0->>+ P459: calls
    P459-->>- P0: return
    P0->>+ P460: calls
    P460-->>- P0: return
    P0->>+ P461: calls
    P461-->>- P0: return
    P0->>+ P462: calls
    P462-->>- P0: return
    P0->>+ P463: calls
    P463-->>- P0: return
    P0->>+ P464: calls
    P464-->>- P0: return
    P0->>+ P465: calls
    P465-->>- P0: return
    P0->>+ P466: calls
    P466-->>- P0: return
    P0->>+ P467: calls
    P467-->>- P0: return
    P0->>+ P468: calls
    P468-->>- P0: return
    P0->>+ P469: calls
    P469-->>- P0: return
    P0->>+ P470: calls
    P470-->>- P0: return
    P0->>+ P471: calls
    P471-->>- P0: return
    P0->>+ P472: calls
    P472-->>- P0: return
    P0->>+ P128: calls
    P128-->>- P0: return
    P0->>+ P473: calls
    P473-->>- P0: return
    P0->>+ P474: calls
    P474-->>- P0: return
    P0->>+ P475: calls
    P475-->>- P0: return
    P0->>+ P278: calls
    P278-->>- P0: return
    P0->>+ P280: calls
    P280-->>- P0: return
    P0->>+ P476: calls
    P476-->>- P0: return
    P0->>+ P477: calls
    P477-->>- P0: return
    P0->>+ P478: calls
    P478-->>- P0: return
    P0->>+ P479: calls
    P479-->>- P0: return
    P0->>+ P134: calls
    P134-->>- P0: return
    P0->>+ P480: calls
    P480-->>- P0: return
    P0->>+ P481: calls
    P481-->>- P0: return
    P0->>+ P482: calls
    P482-->>- P0: return
    P0->>+ P483: calls
    P483-->>- P0: return
    P0->>+ P484: calls
    P484-->>- P0: return
    P0->>+ P485: calls
    P485-->>- P0: return
    P0->>+ P486: calls
    P486-->>- P0: return
    P0->>+ P487: calls
    P487-->>- P0: return
    P0->>+ P488: calls
    P488-->>- P0: return
    P0->>+ P489: calls
    P489-->>- P0: return
    P0->>+ P490: calls
    P490-->>- P0: return
    P0->>+ P491: calls
    P491-->>- P0: return
    P0->>+ P492: calls
    P492-->>- P0: return
    P0->>+ P493: calls
    P493-->>- P0: return
    P0->>+ P494: calls
    P494-->>- P0: return
    P0->>+ P495: calls
    P495-->>- P0: return
    P0->>+ P496: calls
    P496-->>- P0: return
    P0->>+ P497: calls
    P497-->>- P0: return
    P0->>+ P498: calls
    P498-->>- P0: return
    P0->>+ P499: calls
    P499-->>- P0: return
    P0->>+ P299: calls
    P299-->>- P0: return
    P0->>+ P500: calls
    P500-->>- P0: return
    P0->>+ P156: calls
    P156-->>- P0: return
    P0->>+ P501: calls
    P501-->>- P0: return
    P0->>+ P502: calls
    P502-->>- P0: return
    P0->>+ P300: calls
    P300-->>- P0: return
    P0->>+ P503: calls
    P503-->>- P0: return
    P0->>+ P504: calls
    P504-->>- P0: return
    P0->>+ P161: calls
    P161-->>- P0: return
    P0->>+ P162: calls
    P162-->>- P0: return
    P0->>+ P303: calls
    P303-->>- P0: return
    P0->>+ P505: calls
    P505-->>- P0: return
    P0->>+ P304: calls
    P304-->>- P0: return
    P0->>+ P305: calls
    P305-->>- P0: return
    P0->>+ P506: calls
    P506-->>- P0: return
    P0->>+ P507: calls
    P507-->>- P0: return
    P0->>+ P508: calls
    P508-->>- P0: return
    P0->>+ P509: calls
    P509-->>- P0: return
    P0->>+ P510: calls
    P510-->>- P0: return
    P0->>+ P511: calls
    P511-->>- P0: return
    P0->>+ P512: calls
    P512-->>- P0: return
    P0->>+ P513: calls
    P513-->>- P0: return
    P0->>+ P514: calls
    P514-->>- P0: return
    P0->>+ P515: calls
    P515-->>- P0: return
    P0->>+ P309: calls
    P309-->>- P0: return
    P0->>+ P516: calls
    P516-->>- P0: return
    P0->>+ P311: calls
    P311-->>- P0: return
    P0->>+ P517: calls
    P517-->>- P0: return
    P0->>+ P518: calls
    P518-->>- P0: return
    P0->>+ P519: calls
    P519-->>- P0: return
    P0->>+ P520: calls
    P520-->>- P0: return
    P0->>+ P312: calls
    P312-->>- P0: return
    P0->>+ P521: calls
    P521-->>- P0: return
    P0->>+ P522: calls
    P522-->>- P0: return
    P0->>+ P523: calls
    P523-->>- P0: return
    P0->>+ P524: calls
    P524-->>- P0: return
    P0->>+ P525: calls
    P525-->>- P0: return
    P0->>+ P526: calls
    P526-->>- P0: return
    P0->>+ P527: calls
    P527-->>- P0: return
    P0->>+ P528: calls
    P528-->>- P0: return
    P0->>+ P313: calls
    P313-->>- P0: return
    P0->>+ P529: calls
    P529-->>- P0: return
    P0->>+ P530: calls
    P530-->>- P0: return
    P0->>+ P531: calls
    P531-->>- P0: return
    P0->>+ P532: calls
    P532-->>- P0: return
    P0->>+ P533: calls
    P533-->>- P0: return
    P0->>+ P534: calls
    P534-->>- P0: return
    P0->>+ P315: calls
    P315-->>- P0: return
    P0->>+ P535: calls
    P535-->>- P0: return
    P0->>+ P536: calls
    P536-->>- P0: return
    P0->>+ P537: calls
    P537-->>- P0: return
    P0->>+ P538: calls
    P538-->>- P0: return
    P0->>+ P316: calls
    P316-->>- P0: return
    P0->>+ P539: calls
    P539-->>- P0: return
    P0->>+ P540: calls
    P540-->>- P0: return
    P0->>+ P541: calls
    P541-->>- P0: return
    P0->>+ P542: calls
    P542-->>- P0: return
    P0->>+ P543: calls
    P543-->>- P0: return
    P0->>+ P544: calls
    P544-->>- P0: return
    P0->>+ P545: calls
    P545-->>- P0: return
    P0->>+ P546: calls
    P546-->>- P0: return
    P0->>+ P547: calls
    P547-->>- P0: return
    P0->>+ P548: calls
    P548-->>- P0: return
    P0->>+ P549: calls
    P549-->>- P0: return
    P0->>+ P550: calls
    P550-->>- P0: return
    P0->>+ P551: calls
    P551-->>- P0: return
    P0->>+ P552: calls
    P552-->>- P0: return
    P0->>+ P553: calls
    P553-->>- P0: return
    P0->>+ P554: calls
    P554-->>- P0: return
    P0->>+ P555: calls
    P555-->>- P0: return
    P0->>+ P556: calls
    P556-->>- P0: return
    P0->>+ P557: calls
    P557-->>- P0: return
    P0->>+ P558: calls
    P558-->>- P0: return
    P0->>+ P559: calls
    P559-->>- P0: return
    P0->>+ P560: calls
    P560-->>- P0: return
```

## Connections by Relation

### calls
- [[parse()]] `EXTRACTED`
- [[constructor()]] `EXTRACTED`
- [[toString()]] `EXTRACTED`
- [[f9()]] `EXTRACTED`
- [[f]] `EXTRACTED`
- [[r]] `EXTRACTED`
- [[dispatchToolCall()]] `INFERRED`
- [[decode()]] `EXTRACTED`
- [[main()]] `INFERRED`
- [[.run()]] `INFERRED`
- [[vb()]] `EXTRACTED`
- [[generate()]] `EXTRACTED`
- [[.log()]] `INFERRED`
- [[main()]] `INFERRED`
- [[.append()]] `INFERRED`
- [[ga()]] `EXTRACTED`
- [[nN()]] `EXTRACTED`
- [[buildToolTable()]] `INFERRED`
- [[.run()]] `INFERRED`
- [[tj()]] `EXTRACTED`

### contains
- [[agent-runner.bundle.js]] `EXTRACTED`
- [[agent-runner.bundle.js]] `EXTRACTED`
- [[agent-runner.bundle.js]] `EXTRACTED`
- [[agent-runner.bundle.js]] `EXTRACTED`

---

*Part of the graphify knowledge wiki. See [[index]] to navigate.*