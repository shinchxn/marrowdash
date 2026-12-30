import { App } from "./script.js";
import { ChatFollow } from "./chat-follow.js";
import { PARTNER_PAGES, formatMoney, validateQuoteOffer } from "./domain/restaurant-domain.js";
import {
  probeOriginCompliance,
  runLyingQuoteDryRun,
  runPiiLeakDryRun,
  runUnknownOutcomeDryRun
} from "./domain/protocol-lab.js";

/**
 * Boots the browser runtime in #agent-app, installs Little Oven's focus-guarded
 * confirmation dialog for local irreversible checkout, and bridges UnknownOutcome
 * and peer circuit-breaker events into the page UI.
 */
export class AssistantMount {
  static GREETING =
    "I can answer menu, ingredient, and allergen questions, update your pizza cart, request delivery quotes from Kestrel Express and Pelicar Deliveries, and place a simulated restaurant order.";

  static DIALOGS = {
    checkout_demo_order: {
      title: "Place this simulated restaurant order?",
      sentence:
        "This confirms your simulated Little Oven Pizza order below. Delivery couriers are booked separately in their own window.",
      confirm: "Place demo order",
      decline: "Keep editing cart"
    }
  };

  static RECOMMENDED_OPENROUTER_MODEL = "nvidia/nemotron-3.5-lightning:free";

  static OPENROUTER_FREE_FALLBACK_POOL = Object.freeze([
    "nvidia/nemotron-3.5-lightning:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "z-ai/glm-5.3:free",
    "google/gemma-4-26b-a4b-it:free",
    "google/gemma-4-31b-it:free"
  ]);

  static installFetchReasoningOptimizer() {
    if (typeof globalThis.fetch !== "function" || globalThis.fetch.__marrowdashPatched) return;
    const origFetch = globalThis.fetch.bind(globalThis);
    const wrappedFetch = async (input, init) => {
      const url = typeof input === "string" ? input : (input?.url || "");
      if (
        typeof url === "string" &&
        url.includes("openrouter.ai/api/v1/chat/completions") &&
        String(init?.method || "GET").toUpperCase() === "POST" &&
        typeof init?.body === "string"
      ) {
        try {
          const payload = JSON.parse(init.body);
          if (
            typeof payload?.model === "string" &&
            (/nemotron|gemma-4|glm-5|gemini-2\.5|openrouter\/free|:free$/i.test(payload.model)) &&
            payload.reasoning === undefined
          ) {
            const optimizedBody = JSON.stringify({ ...payload, reasoning: { enabled: false } });
            const resp = await origFetch(input, { ...init, body: optimizedBody });
            if (resp.status === 400) {
              const errClone = await resp.clone().text().catch(() => "");
              if (/reasoning/i.test(errClone)) {
                return origFetch(input, init);
              }
            }
            return resp;
          }
        } catch {
          // Non-JSON body; fall through untouched
        }
      }
      return origFetch(input, init);
    };
    wrappedFetch.__marrowdashPatched = true;
    globalThis.fetch = wrappedFetch;
  }

  static patchRuntimeProviders({ OtariConnect, OpenRouterConnect, LlmClient } = {}) {
    if (OtariConnect) {
      OtariConnect.AUTHORIZE_URL = "https://api.otari.ai/api/v1/oauth/apps/authorize";
      OtariConnect.TOKEN_URL = "https://api.otari.ai/api/v1/oauth/apps/token";
    }
    if (OpenRouterConnect) {
      OpenRouterConnect.MODEL = AssistantMount.RECOMMENDED_OPENROUTER_MODEL;
    }
    if (LlmClient) {
      AssistantMount.installLlmSafetyNet(LlmClient);
    }
    AssistantMount.installFetchReasoningOptimizer();
  }

  static installLlmSafetyNet(LlmClient) {
    const proto = LlmClient?.prototype;
    if (!proto || typeof proto.chat !== "function" || proto.chat.__marrowdashGuarded) return;
    const origChat = proto.chat;

    const canonicalArgs = (raw) => {
      if (raw == null) return "";
      if (typeof raw === "string") {
        try { return JSON.stringify(JSON.parse(raw)); } catch { return raw.trim(); }
      }
      try { return JSON.stringify(raw); } catch { return String(raw); }
    };

    const currentTurnSlice = (messages = []) => {
      let lastUserIdx = -1;
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        if (messages[i]?.role === "user") {
          lastUserIdx = i;
          break;
        }
      }
      return lastUserIdx >= 0 ? messages.slice(lastUserIdx + 1) : messages;
    };

    const isPeerToolName = (name) =>
      name === "kestrel" ||
      name === "pelicar" ||
      /(?:^|_)kestrel$/i.test(name) ||
      /(?:^|_)pelicar$/i.test(name);

    const inspectLoopState = (slice) => {
      const priorCalls = new Set();
      const priorPeerNames = new Set();
      let toolRounds = 0;
      let cruseDone = false;
      let courierJsonPayload = null;
      let lastToolText = "";

      for (const m of slice) {
        if (m?.role === "assistant" && Array.isArray(m.tool_calls) && m.tool_calls.length > 0) {
          toolRounds += 1;
          for (const tc of m.tool_calls) {
            const name = tc?.function?.name || tc?.name || "";
            const sig = `${name}:${canonicalArgs(tc?.function?.arguments ?? tc?.args)}`;
            priorCalls.add(sig);
            if (isPeerToolName(name)) priorPeerNames.add(name);
          }
        } else if (m?.role === "tool") {
          const content = String(m.content || "");
          if (content.trim()) lastToolText = content.trim();
          if (m.name === "render_cruse" && content.includes("Widgets are attached")) {
            cruseDone = true;
          }
          if (
            m.name === "website_get_delivery_quote" ||
            m.name === "website_request_delivery" ||
            m.name === "tariff_calculator" ||
            m.name === "zone_pricing_specialist"
          ) {
            try {
              const parsed = JSON.parse(content);
              if (parsed?.quote_offer) {
                courierJsonPayload = JSON.stringify(parsed.quote_offer);
              } else if (parsed?.ok === true && (parsed.quote_ref || parsed.delivery_id || parsed.order_ref)) {
                courierJsonPayload = JSON.stringify(parsed);
              }
            } catch {
              // Ignore non-JSON tool output
            }
          }
        }
      }
      return { priorCalls, priorPeerNames, toolRounds, cruseDone, courierJsonPayload, lastToolText };
    };

    const synthesizeReply = (state, candidateContent) => {
      if (state.courierJsonPayload) return state.courierJsonPayload;
      const trimmed = String(candidateContent || "").trim();
      if (trimmed) return trimmed;
      if (state.cruseDone) return "Your options are displayed above. Select one to continue.";
      return state.lastToolText ? state.lastToolText.slice(0, 600) : "Done.";
    };

    const guardedChat = async function (opts = {}) {
      if (this.baseUrl === "browser://mock" || this.mock) {
        return origChat.call(this, opts);
      }

      const slice = currentTurnSlice(opts.messages || []);
      const state = inspectLoopState(slice);
      const sysText = String((opts.messages || []).find((m) => m?.role === "system")?.content || "");
      const isLiveHttps = /^https:\/\//i.test(this.baseUrl || "");
      const isCourierAgent =
        !sysText.includes("Little Oven") &&
        (sysText.includes("Kestrel Express") || sysText.includes("Pelicar Deliveries") || sysText.includes("tariff_calculator") || sysText.includes("zone_pricing_specialist"));

      // Skip redundant post-tool echo LLM round-trips on live courier agents once quote/booking JSON is grounded
      if (isLiveHttps && isCourierAgent && state.courierJsonPayload && state.toolRounds >= 1) {
        opts.onContentDelta?.(state.courierJsonPayload);
        return {
          content: state.courierJsonPayload,
          toolCalls: [],
          finishReason: "stop",
          usage: null,
          model: opts.model || ""
        };
      }

      const requestedModel = String(opts.model || "").trim();
      const canFallbackFree =
        String(this.baseUrl || "").includes("openrouter.ai") &&
        (/:free$/i.test(requestedModel) || requestedModel === "openrouter/free");

      let activeTimeoutSig = null;
      const invokeWithTimeout = async (callModel) => {
        let signal = opts.signal;
        activeTimeoutSig = null;
        if (isLiveHttps && typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
          const timeoutMs = canFallbackFree ? 20_000 : 45_000;
          activeTimeoutSig = AbortSignal.timeout(timeoutMs);
          signal = opts.signal && typeof AbortSignal.any === "function"
            ? AbortSignal.any([opts.signal, activeTimeoutSig])
            : (opts.signal || activeTimeoutSig);
        }
        const callOpts = {
          ...opts,
          ...(callModel ? { model: callModel } : {}),
          ...(signal === opts.signal ? {} : { signal })
        };
        const res = await origChat.call(this, callOpts);
        // runtime/llm.js silently ignores mid-stream SSE JSON errors (`if (!choice) return;`)
        if (
          isLiveHttps &&
          !String(res?.content || "").trim() &&
          (!Array.isArray(res?.toolCalls) || res.toolCalls.length === 0) &&
          !res?.finishReason
        ) {
          throw new Error("LLM empty stream / mid-stream upstream error");
        }
        return res;
      };

      const runQueuedIfFree = async (fn) => {
        if (!isLiveHttps || !canFallbackFree) return fn();
        const prev = AssistantMount._freePacingQueue || Promise.resolve();
        const next = prev.then(
          () => fn(),
          () => fn()
        );
        AssistantMount._freePacingQueue = next.then(
          () => new Promise((r) => setTimeout(r, 250)),
          () => new Promise((r) => setTimeout(r, 250))
        );
        return next;
      };

      let res;
      try {
        res = await runQueuedIfFree(() => invokeWithTimeout(requestedModel));
      } catch (primaryErr) {
        const msg = String(primaryErr?.message || primaryErr);
        const timedOut = !opts.signal?.aborted && (Boolean(activeTimeoutSig?.aborted) || /timed out|TimeoutError|AbortError|LLM_NETWORK_ERROR|Failed to fetch|empty stream/i.test(msg));
        const transientRateOrUpstream = timedOut || /HTTP (?:429|502|503|404)\b|rate[- ]limit|temporarily|Provider returned error/i.test(msg);
        if (!canFallbackFree || !transientRateOrUpstream || opts.signal?.aborted) {
          throw primaryErr;
        }
        const alternates = AssistantMount.OPENROUTER_FREE_FALLBACK_POOL
          .filter((m) => m !== requestedModel)
          .slice(0, 3);
        let recovered = null;
        let lastErr = primaryErr;
        for (const altModel of alternates) {
          if (opts.signal?.aborted) break;
          try {
            recovered = await runQueuedIfFree(() => invokeWithTimeout(altModel));
            break;
          } catch (altErr) {
            lastErr = altErr;
          }
        }
        if (!recovered) throw lastErr;
        res = recovered;
      }
      const isObj = (v) => Boolean(v && typeof v === "object" && !Array.isArray(v));

      const sanitizeCruseArgs = (rawArgs) => {
        let parsed = null;
        if (isObj(rawArgs)) {
          parsed = rawArgs;
        } else if (typeof rawArgs === "string") {
          try { parsed = JSON.parse(rawArgs); } catch { return rawArgs; }
        } else {
          return rawArgs;
        }
        let pres = isObj(parsed.presentation) ? parsed.presentation : parsed;
        if (!Array.isArray(pres?.components)) {
          pres = { version: 1, components: isObj(pres) ? [pres] : [] };
        }
        const reserved = new Set(["id", "kind", "title", "display", "fields", "data", "details"]);
        const repairedComponents = [];
        for (const rawComp of pres.components) {
          if (!isObj(rawComp)) continue;
          const comp = { ...rawComp };
          if (!comp.kind) {
            if (Array.isArray(comp.options || comp.choices)) comp.kind = "choice";
            else if (Array.isArray(comp.columns) && Array.isArray(comp.rows)) comp.kind = "table";
            else if (isObj(comp.schema?.properties)) comp.kind = "form";
            else if (typeof comp.markdown === "string") comp.kind = "report";
            else if (typeof comp.html === "string") comp.kind = "html";
            else if (typeof comp.action === "string") comp.kind = "action";
            else comp.kind = "info";
          }
          if (comp.kind === "info" && !isObj(comp.fields)) {
            const fields = {};
            const nested = isObj(comp.data) ? comp.data : (isObj(comp.details) ? comp.details : null);
            if (nested) {
              for (const [k, v] of Object.entries(nested)) {
                fields[k] = typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v);
              }
            }
            for (const [k, v] of Object.entries(comp)) {
              if (reserved.has(k) || v === undefined || v === null) continue;
              if (Array.isArray(v)) {
                v.forEach((item, idx) => {
                  if (isObj(item) && item.label && item.value !== undefined) {
                    fields[String(item.label)] = String(item.value);
                  } else if (isObj(item)) {
                    fields[item.name || item.title || `${k} ${idx + 1}`] = JSON.stringify(item);
                  } else {
                    fields[`${k} ${idx + 1}`] = String(item);
                  }
                });
              } else {
                const label = k === "content" || k === "text" || k === "description" || k === "summary" ? "Details" : k;
                fields[label] = isObj(v) ? JSON.stringify(v) : String(v);
              }
            }
            if (Object.keys(fields).length === 0) {
              fields.Summary = String(comp.title || "Updated");
            }
            comp.fields = fields;
          } else if (comp.kind === "choice") {
            const rawOpts = Array.isArray(comp.options) ? comp.options : (Array.isArray(comp.choices) ? comp.choices : comp.items);
            if (Array.isArray(rawOpts) && rawOpts.length) {
              comp.options = rawOpts.map((o, idx) =>
                isObj(o) ? o : { title: String(o || `Option ${idx + 1}`), value: String(o || `option_${idx + 1}`) }
              );
            }
          } else if (comp.kind === "table" && Array.isArray(comp.columns) && Array.isArray(comp.rows)) {
            comp.columns = comp.columns.map((c) => String(c));
            const width = comp.columns.length;
            comp.rows = comp.rows
              .filter((r) => Array.isArray(r) || isObj(r))
              .map((r) => {
                const cells = Array.isArray(r) ? r : comp.columns.map((col) => r[col] ?? "");
                return comp.columns.map((_, i) => {
                  const v = cells[i] ?? null;
                  return v === null || ["string", "number", "boolean"].includes(typeof v) ? v : JSON.stringify(v);
                }).slice(0, width);
              });
          } else if (comp.kind === "report" && typeof comp.markdown !== "string") {
            comp.markdown = String(comp.content || comp.text || comp.title || "");
          }
          repairedComponents.push(comp);
        }
        const nextPayload = {
          presentation: {
            version: 1,
            components: repairedComponents.length ? repairedComponents : [{ id: "summary", kind: "info", fields: { Status: "Ready" } }]
          }
        };
        return isObj(rawArgs) ? nextPayload : JSON.stringify(nextPayload);
      };

      const sanitizeRequestDeliveryArgs = (rawArgs) => {
        let parsed = null;
        if (isObj(rawArgs)) parsed = { ...rawArgs };
        else if (typeof rawArgs === "string") {
          try { parsed = JSON.parse(rawArgs); } catch { return rawArgs; }
        } else {
          return rawArgs;
        }
        if (!isObj(parsed)) return rawArgs;
        const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (typeof parsed.client_order_id !== "string" || !uuidRe.test(parsed.client_order_id)) {
          let fallbackCid = "";
          try { fallbackCid = sessionStorage.getItem("lo_default_client_order_id") || ""; } catch {}
          if (!uuidRe.test(fallbackCid)) {
            fallbackCid = typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : "550e8400-e29b-41d4-a716-446655440000";
          }
          parsed.client_order_id = fallbackCid;
        }
        if (typeof parsed.currency !== "string" || parsed.currency.length !== 3) parsed.currency = "USD";
        if (typeof parsed.pickup !== "string" || !parsed.pickup.trim()) parsed.pickup = "Little Oven - Downtown";
        parsed.contact_mode = "visitor-types-in-window";
        const zm = /^\s*zone[\s_-]*([abc])\s*$/i.exec(String(parsed.dropoff_zone || parsed.dropoff || ""));
        if (zm) parsed.dropoff_zone = `Zone-${zm[1].toUpperCase()}`;
        delete parsed.dropoff;
        if (typeof parsed.expected_price_minor === "string" && /^\d+$/.test(parsed.expected_price_minor.trim())) {
          parsed.expected_price_minor = Number(parsed.expected_price_minor.trim());
        }
        return isObj(rawArgs) ? parsed : JSON.stringify(parsed);
      };

      const rawToolCalls = Array.isArray(res?.toolCalls) ? res.toolCalls : [];
      let mutatedCalls = false;
      const filteredCalls = [];
      const seenPeerInBatch = new Set();
      for (const tc of rawToolCalls) {
        const fnName = tc?.function?.name || tc?.name || "";
        if (isPeerToolName(fnName) && (state.priorPeerNames.has(fnName) || (isLiveHttps && seenPeerInBatch.has(fnName)))) {
          mutatedCalls = true;
          continue;
        }
        if (isPeerToolName(fnName)) seenPeerInBatch.add(fnName);
        if (fnName !== "render_cruse" && fnName !== "website_request_delivery") {
          filteredCalls.push(tc);
          continue;
        }
        const sanitizer = fnName === "render_cruse" ? sanitizeCruseArgs : sanitizeRequestDeliveryArgs;
        mutatedCalls = true;
        if (tc.function) {
          filteredCalls.push({
            ...tc,
            function: {
              ...tc.function,
              arguments: sanitizer(tc.function.arguments)
            }
          });
        } else {
          filteredCalls.push({ ...tc, args: sanitizer(tc.args) });
        }
      }
      const toolCalls = filteredCalls;
      if (rawToolCalls.length === 0) return res;

      const allFilteredAsDupPeer = rawToolCalls.length > 0 && toolCalls.length === 0;
      const allRepeated = toolCalls.length > 0 && toolCalls.every((tc) => {
        const name = tc?.function?.name || tc?.name || "";
        const sig = `${name}:${canonicalArgs(tc?.function?.arguments ?? tc?.args)}`;
        return state.priorCalls.has(sig);
      });
      const postCruseLoop = state.cruseDone;
      const courierPostSuccess = Boolean(state.courierJsonPayload && state.toolRounds >= 1);
      const roundLimitReached = state.toolRounds >= 4;

      if (allFilteredAsDupPeer || allRepeated || postCruseLoop || courierPostSuccess || roundLimitReached) {
        const content = synthesizeReply(state, res.content);
        if (!String(res?.content || "").trim()) {
          opts.onContentDelta?.(content);
        }
        return {
          ...res,
          content,
          toolCalls: [],
          finishReason: "stop"
        };
      }
      return mutatedCalls ? { ...res, toolCalls } : res;
    };
    guardedChat.__marrowdashGuarded = true;
    proto.chat = guardedChat;
  }

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const [{ OtariConnect }, { OpenRouterConnect }, { LlmClient }] = await Promise.all([
        import("./runtime/otari-connect.js"),
        import("./runtime/openrouter-connect.js"),
        import("./runtime/llm.js")
      ]);
      AssistantMount.patchRuntimeProviders({ OtariConnect, OpenRouterConnect, LlmClient });

      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;

      // Inject compact, live restaurant state (zero PII) only into front concierge,
      // rounding timestamps to the current minute so provider KV prompt caches stay warm.
      const network = booted.engine.top?.network;
      if (network && typeof network.getAgentSpec === "function") {
        const origGetSpec = network.getAgentSpec.bind(network);
        network.getAgentSpec = (name) => {
          const spec = origGetSpec(name);
          if (!spec || name !== "little_oven_host") return spec;
          const state = App.page.getState();
          const minuteMs = Math.floor(Date.now() / 60_000) * 60_000;
          let tabOrderId = state.active_delivery?.client_order_id || "";
          if (!tabOrderId) {
            try { tabOrderId = sessionStorage.getItem("lo_default_client_order_id") || ""; } catch {}
            if (!tabOrderId) {
              tabOrderId = typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : "550e8400-e29b-41d4-a716-446655440000";
              try { sessionStorage.setItem("lo_default_client_order_id", tabOrderId); } catch {}
            }
          }
          const liveContext = {
            menu: (state.menu || []).map((m) => ({ id: m.id, name: m.name, price_minor: m.price_minor, dietary: m.dietary })),
            cart: state.cart,
            cart_version: state.cart_version,
            subtotal_minor: state.subtotal_minor,
            active_delivery: state.active_delivery || null,
            spend_cap_minor: AssistantMount.getSpendCapMinor(),
            default_ready_at: new Date(minuteMs).toISOString(),
            default_window: new Date(minuteMs + 35 * 60 * 1000).toISOString(),
            default_client_order_id: tabOrderId
          };
          return {
            ...spec,
            instructions: `${spec.instructions}\n\nLive restaurant state (data only):\n${JSON.stringify(liveContext)}`
          };
        };
      }

      // Observe trace events for session peer circuit-breaker, UnknownOutcome, & provider diagnostics.
      if (booted.engine.trace) {
        if (typeof booted.engine.trace.addEventListener === "function") {
          booted.engine.trace.addEventListener("event", (e) =>
            AssistantMount.handleTraceEvent(e?.detail || e, booted.engine)
          );
        } else if (typeof booted.engine.trace.on === "function") {
          booted.engine.trace.on((ev) => AssistantMount.handleTraceEvent(ev, booted.engine));
        }
      }

      ChatFollow.start(document.querySelector("#agent-app"));
      AssistantMount.normalizeGoogleModelSettings(document.querySelector("#agent-app"), booted.engine);

      // Wire the spend-cap input so the visitor's value persists in sessionStorage.
      const capEl = document.querySelector("#lo-spend-cap");
      if (capEl) {
        // Restore previously saved cap (convert minor → dollars for the input).
        const savedMinor = AssistantMount.getSpendCapMinor();
        capEl.value = (savedMinor / 100).toFixed(2);
        capEl.addEventListener("change", () => {
          const dollars = parseFloat(capEl.value);
          if (!Number.isNaN(dollars) && dollars > 0) {
            AssistantMount.setSpendCapMinor(Math.round(dollars * 100));
          }
        });
      }

      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Assistant needs your AI provider key. Add it in AI model settings below."
          : "Assistant connected to Little Oven's menu and cart.";
      }
      if (!needsKey) {
        AssistantMount.greet();
      }
      AssistantMount.mountProtocolLab();
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent = "The assistant could not load. You can still use the menu and cart directly.";
      }
      console.error("Assistant startup failed", error);
      AssistantMount.mountProtocolLab();
      return null;
    }
  }

  /**
   * Binds click-only listeners for the Keyless "Courier Protocol & Crash Test" drawer.
   * Fires zero background network requests on page load so E2E-02 and L3 stay green.
   */
  static mountProtocolLab(root = document) {
    const lab = root?.querySelector?.("#protocol-crash-lab");
    if (!lab) return;

    const tabProbe = root.querySelector("#lab-tab-probe");
    const tabCrash = root.querySelector("#lab-tab-crash");
    const panelProbe = root.querySelector("#lab-panel-probe");
    const panelCrash = root.querySelector("#lab-panel-crash");
    const probeResults = root.querySelector("#lab-probe-results");
    const crashResults = root.querySelector("#lab-crash-results");

    const switchTab = (mode) => {
      const showProbe = mode === "probe";
      if (tabProbe) {
        tabProbe.setAttribute("aria-selected", String(showProbe));
        tabProbe.classList?.toggle?.("is-active", showProbe);
      }
      if (tabCrash) {
        tabCrash.setAttribute("aria-selected", String(!showProbe));
        tabCrash.classList?.toggle?.("is-active", !showProbe);
      }
      if (panelProbe) panelProbe.hidden = !showProbe;
      if (panelCrash) panelCrash.hidden = showProbe;
    };

    const renderResultCard = (container, { title, badge, isOk, summary, payload }) => {
      if (!container) return;
      const card = document.createElement("article");
      card.className = "lab-card";
      const head = document.createElement("div");
      head.className = "lab-card-head";
      const heading = document.createElement("strong");
      heading.textContent = title;
      const pill = document.createElement("span");
      pill.className = isOk ? "lab-badge is-ok" : "lab-badge";
      pill.textContent = badge;
      head.append(heading, pill);
      card.append(head);
      if (summary) {
        const p = document.createElement("p");
        p.textContent = summary;
        card.append(p);
      }
      if (payload !== undefined) {
        const pre = document.createElement("pre");
        pre.textContent = JSON.stringify(payload, null, 2);
        card.append(pre);
      }
      container.append(card);
    };

    tabProbe?.addEventListener?.("click", () => switchTab("probe"));
    tabCrash?.addEventListener?.("click", () => switchTab("crash"));

    root.querySelector("#lab-run-probe")?.addEventListener?.("click", async () => {
      if (!probeResults) return;
      const loading = document.createElement("p");
      loading.className = "demo-note";
      loading.textContent = "Probing declared origins and schemas…";
      probeResults.replaceChildren(loading);

      const pageOrigin = typeof globalThis.location?.origin === "string" && globalThis.location.origin.startsWith("http")
        ? globalThis.location.origin
        : new URL(document.URL).origin;
      const targets = [
        { label: "Little Oven Pizza (Caller)", baseUrl: pageOrigin },
        { label: "Kestrel Express (Courier A)", baseUrl: new URL(PARTNER_PAGES.kestrel.page_url).origin },
        { label: "Pelicar Deliveries (Courier B)", baseUrl: new URL(PARTNER_PAGES.pelicar.page_url).origin }
      ];
      const includeComm = root.querySelector("#lab-include-community");
      const commSel = root.querySelector("#lab-community-select");
      if (includeComm?.checked && commSel?.value) {
        targets.push({ label: `Community Peer (${commSel.value})`, baseUrl: commSel.value });
      }

      const cards = [];
      for (const t of targets) {
        try {
          const res = await probeOriginCompliance(t);
          cards.push({
            title: res.label,
            badge: res.ok ? `PASS · ${res.internalAgents} agents` : `WARN · HTTP ${res.status}`,
            isOk: res.ok,
            summary: `manifest=${res.status} (ACAO=${res.acao}), network=${res.networkName || "?"} (${res.networkStatus || "?"}), links=${res.linksStatus}`,
            payload: res
          });
        } catch (err) {
          cards.push({
            title: t.label,
            badge: "ERROR",
            isOk: false,
            summary: String(err?.message || err),
            payload: { baseUrl: t.baseUrl }
          });
        }
      }
      probeResults.replaceChildren();
      for (const c of cards) renderResultCard(probeResults, c);
    });

    const showDryRun = (result) => {
      if (!crashResults) return;
      crashResults.replaceChildren();
      renderResultCard(crashResults, {
        title: result.scenario,
        badge: result.verdict,
        isOk: result.verdict !== "FAILED",
        summary: result.summary,
        payload: result.payload
      });
    };

    root.querySelector("#lab-crash-lying")?.addEventListener?.("click", () => showDryRun(runLyingQuoteDryRun()));
    root.querySelector("#lab-crash-pii")?.addEventListener?.("click", () => showDryRun(runPiiLeakDryRun()));
    root.querySelector("#lab-crash-unknown")?.addEventListener?.("click", () => showDryRun(runUnknownOutcomeDryRun()));
  }

  static handleTraceEvent(ev, engine = AssistantMount.engine) {
    if (!ev || typeof ev !== "object") return;
    if ((ev.type === "remote_end" || (ev.kind === "remote_fetch" && ev.phase === "end")) && (ev.origin || ev.peerOrigin)) {
      const targetOrigin = ev.peerOrigin ? `https://${ev.peerOrigin}` : ev.origin;
      if (typeof ev.origin === "string" && ev.origin.startsWith("http")) {
        App.page.recordPeerOutcome(ev.origin, !ev.error && ev.status !== "error");
      } else if (ev.peerOrigin) {
        App.page.recordPeerOutcome(targetOrigin, !ev.error && ev.status !== "error");
      }
    }
    if (ev.type === "action_result" && ev.action === "request_delivery") {
      // Legacy / fallback path (some trace adapters still emit this shape)
      const clientOrderId = ev.arguments?.client_order_id;
      const courierOrigin = ev.origin || "";
      if (ev.status === "unknown" && courierOrigin && clientOrderId) {
        App.page.markDeliveryUnknownOutcome(courierOrigin, clientOrderId);
      } else if (ev.status === "succeeded" && ev.result?.order_ref) {
        App.page.markDeliveryConfirmed(ev.result);
      }
    }
    if (ev.kind === "action_receipts" && Array.isArray(ev.receipts)) {
      const presentation = engine?.actionPresentations?.get?.(ev.turnId);
      const components = presentation?.components ?? [];
      let matchedOrderId = null;
      let matchedCourierOrigin = "";
      for (const comp of components) {
        if ((comp.kind === "action" || comp.action) && comp.arguments?.client_order_id) {
          matchedOrderId = comp.arguments.client_order_id;
          const ref = comp.action ?? "";
          const scopeBase = typeof ref === "string" ? ref.split("/").slice(0, 3).join("/") : "";
          matchedCourierOrigin =
            scopeBase.startsWith("http") ? scopeBase : (comp.arguments?.courier_origin ?? "");
          break;
        }
      }
      for (const r of ev.receipts) {
        if (r?.status === "succeeded" && r?.result?.order_ref) {
          App.page.markDeliveryConfirmed(r.result);
        } else if (r?.status === "unknown") {
          // Bridge closed / timed-out before returning a receipt — UnknownOutcome.
          if (matchedOrderId) {
            App.page.markDeliveryUnknownOutcome(matchedCourierOrigin, matchedOrderId);
          }
        } else if (r?.status === "cancelled") {
          // Visitor cancelled on openActionWindow before write execution; clear "Confirming" state.
          App.page.markDeliveryCancelled(matchedOrderId);
        }
      }
    }
    if (ev.kind === "model_call" && ev.phase === "end" && ev.status === "error" && ev.error) {
      const info = AssistantMount.classifyProviderError(ev.error, {
        router: ev.routerHost || engine?.top?.llm?.baseUrl || "",
        model: ev.model || engine?.modelOverride || ""
      });
      if (engine?.trace?.note) {
        engine.trace.note("provider_guidance", {
          category: info.category,
          label: info.label,
          routerHost: ev.routerHost || "",
          model: ev.model || "",
          guidance: info.guidance
        });
      }
      if (typeof document !== "undefined") {
        const statusEl = document.querySelector("#assistant-status");
        if (statusEl) statusEl.textContent = info.guidance;
        const hintEl = document.querySelector("#ns-profile-hint");
        if (hintEl) hintEl.textContent = info.guidance;
      }
    } else if (ev.kind === "model_call" && ev.phase === "end" && ev.status !== "error") {
      if (typeof document !== "undefined") {
        const statusEl = document.querySelector("#assistant-status");
        if (statusEl && /Rate limit|Provider error|API key issue/i.test(statusEl.textContent || "")) {
          statusEl.textContent = "Assistant connected to Little Oven's menu and cart.";
        }
      }
    }
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Returns the visitor-configured spend cap in minor currency units (cents).
   * Default: 1500 (USD $15.00). Stored in sessionStorage under "lo_spend_cap_minor".
   */
  static getSpendCapMinor() {
    try {
      const raw = sessionStorage.getItem("lo_spend_cap_minor");
      const v = Number(raw);
      return Number.isInteger(v) && v > 0 ? v : 1500;
    } catch {
      return 1500;
    }
  }

  static setSpendCapMinor(value) {
    const v = Number(value);
    const clamped = Number.isInteger(v) && v > 0 && v <= 1000000 ? v : 1500;
    try {
      sessionStorage.setItem("lo_spend_cap_minor", String(clamped));
    } catch {
      // Ignore quota errors
    }
    return clamped;
  }

  /**
   * Validates partner request_delivery arguments at the CRUSE review() boundary using
   * validateQuoteOffer() before opening any top-level courier window.
   */
  static validateQuoteArguments(item, nowMs = Date.now()) {
    const args = item?.arguments || {};
    let validUntil = new Date(nowMs + 15 * 60 * 1000).toISOString();
    const expiryMatch = typeof args.quote_ref === "string" && /^(?:KES|PEL)-(\d{10,})-\d+$/.exec(args.quote_ref);
    if (expiryMatch) {
      validUntil = new Date(Number(expiryMatch[1]) * 1000).toISOString();
    }
    const probeOffer = {
      quote_ref: args.quote_ref,
      courier: item.origin,
      currency: args.currency,
      price_minor: args.expected_price_minor,
      eta_minutes: 30,
      window: validUntil,
      valid_until: validUntil,
      constraints: []
    };
    return validateQuoteOffer(probeOffer, { expectedOrigin: item.origin, nowMs });
  }

  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(
            `Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`
          );
        }
      }
    }

    // CRUSE Review Boundary: validate quote offer schema/expiry & enforce visitor Spend-Cap Guard.
    for (const item of items) {
      if (item.action === "request_delivery" && item.origin !== pageOrigin) {
        const quoteCheck = AssistantMount.validateQuoteArguments(item);
        if (!quoteCheck.ok) {
          throw new Error(`Blocked invalid delivery quote before write window: ${quoteCheck.message}`);
        }
        const priceMinor = item.arguments?.expected_price_minor;
        const capMinor = AssistantMount.getSpendCapMinor();
        if (Number.isInteger(priceMinor) && priceMinor > capMinor) {
          const { formatMoney } = await import("./domain/restaurant-domain.js");
          const capStr = formatMoney(capMinor);
          const quoteStr = formatMoney(priceMinor);
          const proceed = await new Promise((resolve) => {
            const dialog = document.createElement("dialog");
            dialog.className = "assistant-review spend-cap-warning";
            dialog.setAttribute("aria-labelledby", "spend-cap-title");
            const h2 = document.createElement("h2");
            h2.id = "spend-cap-title";
            h2.textContent = "⚠ Quote exceeds your delivery spend cap";
            h2.tabIndex = -1;
            h2.autofocus = true;
            const msg = document.createElement("p");
            const sQuote = document.createElement("strong");
            sQuote.textContent = quoteStr;
            const sCap = document.createElement("strong");
            sCap.textContent = capStr;
            const emLabel = document.createElement("em");
            emLabel.textContent = "Delivery spend cap";
            msg.append(
              document.createTextNode("The courier quoted "),
              sQuote,
              document.createTextNode(", which exceeds your spend cap of "),
              sCap,
              document.createTextNode("."),
              document.createElement("br"),
              document.createTextNode("You can update your spend cap in the "),
              emLabel,
              document.createTextNode(" field above the assistant. Do you want to proceed anyway?")
            );
            const btnOk = document.createElement("button");
            btnOk.textContent = `Proceed (${quoteStr})`;
            btnOk.addEventListener("click", dialog.close.bind(dialog, "confirm"));
            const btnCancel = document.createElement("button");
            btnCancel.className = "assistant-decline";
            btnCancel.textContent = "Cancel — keep editing";
            btnCancel.addEventListener("click", dialog.close.bind(dialog, "decline"));
            dialog.addEventListener("close", () => {
              dialog.remove();
              resolve(dialog.returnValue === "confirm");
            });
            dialog.append(h2, msg, btnOk, btnCancel);
            document.body.append(dialog);
            dialog.showModal();
          });
          if (!proceed) {
            AssistantMount.keepFocusInChat();
            return false;
          }
        }
      }
    }

    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    if (confirmed) {
      for (const item of items) {
        if (item.action === "request_delivery" && item.origin !== pageOrigin && item.arguments?.client_order_id) {
          const partner = Object.values(PARTNER_PAGES).find((p) => {
            try { return new URL(p.page_url).origin === item.origin; } catch { return false; }
          });
          App.page.beginDeliveryTracking({
            courierOrigin: item.origin,
            courierName: partner?.name || item.origin,
            clientOrderId: item.arguments.client_order_id,
            quoteRef: item.arguments.quote_ref || null,
            expectedPriceMinor: item.arguments.expected_price_minor ?? null
          });
        }
      }
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) return;
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    title.tabIndex = -1;
    title.focus();
  }

  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`
    };
  }

  static reviewDetails(action, args) {
    if (action === "checkout_demo_order") {
      const check = App.page.checkCheckout(args);
      if (!check.ok) {
        return { refusal: check.message };
      }
      const itemSummary = check.cart.map((c) => `${c.qty}x ${c.name}`).join(", ");
      const details = {
        Items: itemSummary,
        Subtotal: formatMoney(check.subtotal_minor, check.currency),
        Fulfillment: check.fulfillment_type,
        "Cart Version": check.cart_version
      };
      if (check.dropoff_zone) details["Delivery Zone"] = check.dropoff_zone;
      if (check.order_time) details["Requested Time"] = check.order_time;
      return details;
    }
    return {};
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Focus heading first so a stray Enter key cannot accidentally confirm.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);

    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);

    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }

    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }

  static PROVIDER_PROFILES = [
    {
      id: "otari_eu",
      prefixes: ["otk_v1_eu_"],
      routerHost: "eu.api.otari.ai",
      router: "https://eu.api.otari.ai/api/v1",
      defaultModel: "alibaba/qwen3.8-flash",
      nativeModels: ["alibaba/qwen3.8-flash"]
    },
    {
      id: "otari_us",
      prefixes: ["otk_"],
      routerHost: "api.otari.ai",
      router: "https://api.otari.ai/api/v1",
      defaultModel: "alibaba/qwen3.8-flash",
      nativeModels: ["alibaba/qwen3.8-flash"]
    },
    {
      id: "openrouter",
      prefixes: ["sk-or-"],
      routerHost: "openrouter.ai",
      router: "https://openrouter.ai/api/v1",
      defaultModel: "nvidia/nemotron-3.5-lightning:free",
      nativeModels: [
        "nvidia/nemotron-3.5-lightning:free",
        "nvidia/nemotron-3.5-super-vl:free",
        "z-ai/glm-5.3:free",
        "google/gemma-4-26b-a4b-it:free",
        "google/gemma-4-31b-it:free",
        "meta-llama/llama-3.1-8b-instruct:free",
        "google/gemini-2.5-flash-lite"
      ]
    },
    {
      id: "google",
      prefixes: ["AIza"],
      routerHost: "generativelanguage.googleapis.com",
      router: "https://generativelanguage.googleapis.com/v1beta/openai",
      defaultModel: "models/gemini-2.5-flash",
      nativeModels: ["models/gemini-2.5-flash", "models/gemini-2.5-pro"]
    },
    {
      id: "groq",
      prefixes: ["gsk_"],
      routerHost: "api.groq.com",
      router: "https://api.groq.com/openai/v1",
      defaultModel: "openai/gpt-oss-120b",
      nativeModels: ["openai/gpt-oss-120b"]
    },
    {
      id: "anthropic",
      prefixes: ["sk-ant-"],
      routerHost: "api.anthropic.com",
      router: "https://api.anthropic.com/v1",
      defaultModel: "claude-sonnet-4-6",
      nativeModels: ["claude-sonnet-4-6"]
    },
    {
      id: "openai",
      prefixes: ["sk-proj-", "sk-svcacct-"],
      routerHost: "api.openai.com",
      router: "https://api.openai.com/v1",
      defaultModel: "gpt-5.5",
      nativeModels: ["gpt-5.5"]
    }
  ];

  /**
   * Classifies raw provider errors into clear user-facing categories (API key, credit limit,
   * rate limit, model/tool support, or provider URL/CORS) without exposing credentials.
   */
  static classifyProviderError(rawError, { router = "", model = "" } = {}) {
    const msg = String(rawError || "");
    const targetRouter = router || "the configured Provider URL";
    const targetModel = model || "the selected model";
    if (/HTTP 401\b|invalid api key|incorrect api key|unauthorized/i.test(msg)) {
      return {
        category: "api_key",
        label: "API key",
        guidance: `API key issue (HTTP 401): Key rejected by ${targetRouter}. Check your API key matches the Provider URL in ⚙ AI model settings (e.g., otk_ for Otari US, otk_v1_eu_ for Otari EU, sk-or- for OpenRouter, AIza for Google AI Studio).`
      };
    }
    if (/HTTP 402\b|insufficient credits|payment required|credit limit|billing/i.test(msg)) {
      return {
        category: "credits",
        label: "Credits / billing",
        guidance: `Provider credit limit exhausted (HTTP 402) on ${targetRouter}. Add credits to your key or switch to google/gemma-4-26b-a4b-it:free or another provider in ⚙ AI model settings.`
      };
    }
    if (/HTTP 429\b|rate[- ]limit|too many requests/i.test(msg)) {
      return {
        category: "rate_limit",
        label: "Rate limit",
        guidance: `Rate limit reached (HTTP 429) for model "${targetModel}" on ${targetRouter}. Wait briefly, decline one courier to halve calls, or switch Model (e.g., nvidia/nemotron-3.5-lightning:free) in ⚙ AI model settings.`
      };
    }
    if (
      /does not support tool|tool_choice|tool use|tool calling|not published by this upstream|model_not_found|not a valid model|HTTP 404\b/i.test(msg)
      || (/HTTP 400\b/i.test(msg) && /model|tool|function/i.test(msg))
    ) {
      return {
        category: "model_id",
        label: "Model ID / tool support",
        guidance: `Model ID or tool-support issue for "${targetModel}" on ${targetRouter}. Pick a tool-capable model in ⚙ AI model settings (e.g., alibaba/qwen3.8-flash on Otari, nvidia/nemotron-3.5-lightning:free on OpenRouter, or models/gemini-2.5-flash on Google AI Studio).`
      };
    }
    if (/wrong_host|does not serve the api/i.test(msg)) {
      return {
        category: "provider_url",
        label: "Provider URL / Host",
        guidance: `Wrong Otari API host (${targetRouter}). Set Provider URL to https://api.otari.ai/api/v1 (or https://eu.api.otari.ai/api/v1 for EU otk_v1_eu_ keys) in ⚙ AI model settings.`
      };
    }
    if (/signal timed out|TimeoutError|timed out/i.test(msg)) {
      return {
        category: "timeout",
        label: "Request timeout",
        guidance: `Request timed out after 20s for "${targetModel}" on ${targetRouter}. Verify the Model ID is valid (e.g., models/gemini-2.5-flash on Google AI Studio, nvidia/nemotron-3.5-lightning:free on OpenRouter, alibaba/qwen3.8-flash on Otari) or click Verify connection.`
      };
    }
    if (/LLM_NETWORK_ERROR|Couldn.?t connect|CORS|Failed to fetch|networkerror/i.test(msg)) {
      return {
        category: "provider_url",
        label: "Provider URL / CORS",
        guidance: `Provider URL or CORS issue connecting to ${targetRouter}. Verify the URL supports HTTPS and browser CORS from this origin.`
      };
    }
    return {
      category: "provider_error",
      label: "Provider error",
      guidance: `Provider error on ${targetRouter} (${targetModel}): ${msg.slice(0, 180)}`
    };
  }

  /**
   * Resolves a paired (router, model) tuple cleanly across providers so Otari, OpenRouter,
   * Google AI Studio, Groq, and local dev relay models never cross-pollinate.
   */
  static resolveProviderPair({ key = "", router = "", model = "", isLoopback = false } = {}) {
    const trimmedKey = String(key || "").trim();
    const rawRouter = String(router || "").trim();
    const isBareOtari = /^https?:\/\/otari\.ai(?:$|[:/])/i.test(rawRouter);
    const trimmedRouter = isBareOtari
      ? (trimmedKey.startsWith("otk_v1_eu_") ? "https://eu.api.otari.ai/api/v1" : "https://api.otari.ai/api/v1")
      : rawRouter;
    const trimmedModel = String(model || "").trim();
    const unpublishedGoogle = new Set([
      "models/gemini-3.8-flash",
      "gemini-3.8-flash",
      "gemini-4-hydrogen"
    ]);

    let matchedByKey = null;
    for (const p of AssistantMount.PROVIDER_PROFILES) {
      if (p.prefixes.some((pre) => trimmedKey.startsWith(pre))) {
        matchedByKey = p;
        break;
      }
    }
    const matchedByRouter = AssistantMount.PROVIDER_PROFILES.find(
      (p) => trimmedRouter.includes(p.routerHost)
    );
    const target = matchedByKey || matchedByRouter || null;

    let nextRouter = trimmedRouter;
    let nextModel = trimmedModel;
    let note = "";

    const isRelayKey = trimmedKey.startsWith("AQ.") || trimmedKey.startsWith("nvapi-");
    if (isRelayKey) {
      const hasCustomRelayRouter = Boolean(trimmedRouter) && !trimmedRouter.includes("api.otari.ai") && !trimmedRouter.includes("integrate.api.nvidia.com");
      if (!isLoopback || !hasCustomRelayRouter) {
        // AQ. and nvapi- keys are unsupported by Hosted Otari; clear api.otari.ai so callers
        // fail closed or use a visitor-supplied local relay URL instead of sending 401s.
        if (!hasCustomRelayRouter) {
          nextRouter = "";
        }
        note = isLoopback
          ? "Enter your OpenAI-compatible local relay Provider URL for AQ./nvapi- keys, or use an otk_/sk-or-/AIza key."
          : "AQ./nvapi- keys cannot run directly against Hosted Otari. Use an otk_, sk-or-, or AIza key on live sites.";
      }
      if (!trimmedModel || trimmedModel === "alibaba/qwen3.8-flash") {
        nextModel = trimmedKey.startsWith("AQ.") ? "gemini-flash-latest" : "meta/llama-3.3-70b-instruct";
      }
      return { nextRouter, nextModel, note, providerId: trimmedKey.startsWith("AQ.") ? "relay_google" : "relay_nvidia" };
    }

    if (target) {
      const routerBelongsToOtherKnown = AssistantMount.PROVIDER_PROFILES.some(
        (p) => p.id !== target.id && trimmedRouter.includes(p.routerHost) && p.routerHost !== target.routerHost
      );
      if (matchedByKey && (!trimmedRouter || routerBelongsToOtherKnown || trimmedRouter.includes("integrate.api.nvidia.com"))) {
        nextRouter = target.router;
      }

      const isForeignModel =
        !trimmedModel
        || unpublishedGoogle.has(trimmedModel)
        || (target.id === "openrouter" && trimmedModel === "openrouter/free")
        || (target.id !== "openrouter" && /:free$/i.test(trimmedModel))
        || (target.id !== "google" && target.id !== "local_google_aq" && /^models\/gemini|^gemini-/i.test(trimmedModel))
        || AssistantMount.PROVIDER_PROFILES.some(
          (p) => p.id !== target.id && p.nativeModels.includes(trimmedModel) && !target.nativeModels.includes(trimmedModel)
        );

      if (isForeignModel) {
        nextModel = target.defaultModel;
      }
      if (nextRouter !== trimmedRouter || nextModel !== trimmedModel) {
        note = `${target.id.replace("_", " ")} configured (${nextModel}).`;
      }
    } else if (unpublishedGoogle.has(trimmedModel)) {
      nextModel = "models/gemini-2.5-flash";
    }

    return { nextRouter, nextModel, note, providerId: target?.id || "" };
  }

  /**
   * Keeps provider base URLs and model IDs synchronized in settings without mutating runtime/.
   */
  static normalizeGoogleModelSettings(root, engine) {
    if (!root) return;
    const providerModelFixes = {
      "Google AI Studio": "models/gemini-2.5-flash",
      OpenRouter: AssistantMount.RECOMMENDED_OPENROUTER_MODEL
    };
    for (const [providerName, preferredModel] of Object.entries(providerModelFixes)) {
      const link = root.querySelector(`[data-ns-provider="${providerName}"]`);
      if (link) {
        if (link.dataset) link.dataset.model = preferredModel;
        link.setAttribute?.("data-model", preferredModel);
      }
    }

    const keyEl = root.querySelector("#ns-key");
    const routerEl = root.querySelector("#ns-router");
    const modelEl = root.querySelector("#ns-model");
    const hintEl = root.querySelector("#ns-profile-hint");

    const sync = (source = "init") => {
      const isLoopback = typeof globalThis.location !== "undefined"
        && ["127.0.0.1", "localhost", "::1", "[::1]"].includes(globalThis.location.hostname);
      const key = String(keyEl ? keyEl.value : (engine?.byokKey || "")).trim();
      const router = String(routerEl ? routerEl.value : (engine?.routerOverride || "")).trim();
      const model = String(modelEl ? modelEl.value : (engine?.modelOverride || "")).trim();
      const { nextRouter, nextModel, note } = AssistantMount.resolveProviderPair({
        key,
        router,
        model,
        isLoopback
      });

      const allowRouterRewrite =
        source !== "router" &&
        source !== "model" &&
        (source !== "router_change" || /^https?:\/\/otari\.ai(?:$|[:/])/i.test(router));
      const allowModelRewrite =
        source !== "router" && source !== "router_change" && source !== "model";

      let changed = false;
      if (allowRouterRewrite && routerEl && nextRouter !== router) {
        routerEl.value = nextRouter;
        changed = true;
      }
      if (allowModelRewrite && modelEl && nextModel !== model) {
        modelEl.value = nextModel;
        changed = true;
      }
      if (engine) {
        const effectiveRouter = allowRouterRewrite ? nextRouter : router;
        const effectiveModel = allowModelRewrite ? nextModel : model;
        if (effectiveRouter !== undefined && effectiveRouter !== engine.routerOverride && (routerEl ? allowRouterRewrite : true)) {
          engine.routerOverride = effectiveRouter;
          if (engine.top?.llm && effectiveRouter) engine.top.llm.baseUrl = effectiveRouter;
          if (engine.userRouter && effectiveRouter) engine.userRouter.baseUrl = effectiveRouter;
        }
        if (effectiveModel && effectiveModel !== engine.modelOverride && allowModelRewrite) {
          engine.modelOverride = effectiveModel;
        }
      }
      if (changed && hintEl && note) {
        hintEl.textContent = note;
      }
      return changed;
    };

    sync("init");
    keyEl?.addEventListener?.("input", () => sync("key"));
    keyEl?.addEventListener?.("change", () => sync("key"));
    routerEl?.addEventListener?.("input", () => sync("router"));
    routerEl?.addEventListener?.("change", () => sync("router_change"));
    modelEl?.addEventListener?.("input", () => sync("model"));
    root.querySelector("#ns-profile")?.addEventListener?.("change", () => sync("profile"));
    root.querySelectorAll?.("[data-ns-provider]")?.forEach?.((btn) =>
      btn.addEventListener?.("click", () => sync("provider"))
    );

    const presetButtons = (typeof document !== "undefined" ? document : root).querySelectorAll?.("[data-preset-model]") || [];
    const inUseEl = root.querySelector("#ns-in-use");
    const statusBannerEl = typeof document !== "undefined" ? document.querySelector("#assistant-status") : null;
    const updateInUseLabel = (routerUrl, modelId, keyStr) => {
      if (!inUseEl) return;
      const tail = keyStr && keyStr.length > 4 ? `…${keyStr.slice(-4)}` : "not set";
      const providerName = String(routerUrl || "").includes("openrouter.ai")
        ? "OpenRouter"
        : String(routerUrl || "").includes("otari.ai")
          ? "Otari"
          : String(routerUrl || "").includes("googleapis.com")
            ? "Google AI Studio"
            : "Custom provider";
      inUseEl.textContent = `${providerName} · ${modelId || "default"} · key ending ${tail}`;
    };

    presetButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosenModel = btn.getAttribute("data-preset-model") || "";
        if (!chosenModel) return;
        const currentKey = String(keyEl ? keyEl.value : (engine?.byokKey || "")).trim();
        const openRouterUrl = "https://openrouter.ai/api/v1";
        const activeRouter = routerEl && (!routerEl.value.trim() || routerEl.value.includes("otari.ai") || currentKey.startsWith("sk-or-"))
          ? openRouterUrl
          : (routerEl?.value?.trim() || openRouterUrl);
        if (routerEl) routerEl.value = activeRouter;
        if (modelEl) modelEl.value = chosenModel;
        if (engine) {
          if (currentKey.startsWith("sk-or-") || !engine.routerOverride || engine.routerOverride.includes("otari.ai")) {
            engine.routerOverride = openRouterUrl;
            if (engine.top?.llm) engine.top.llm.baseUrl = openRouterUrl;
            if (engine.userRouter) engine.userRouter.baseUrl = openRouterUrl;
          }
          engine.modelOverride = chosenModel;
        }
        try {
          if (typeof sessionStorage !== "undefined") {
            sessionStorage.setItem("nsweb-byok-model", chosenModel);
            if (currentKey.startsWith("sk-or-")) {
              sessionStorage.setItem("nsweb-byok-router", openRouterUrl);
            }
          }
        } catch {
          // Ignore storage quota errors
        }
        updateInUseLabel(activeRouter, chosenModel, currentKey);
        if (statusBannerEl) {
          statusBannerEl.textContent = `Switched active model to ${chosenModel}.`;
        }
        if (hintEl) {
          hintEl.textContent = `OpenRouter preset selected: ${chosenModel}.`;
        }
      });
    });

    const verifyBtn = (typeof document !== "undefined" ? document : root).querySelector?.("#lo-verify-llm");
    verifyBtn?.addEventListener("click", async () => {
      const activeKey = String(keyEl ? keyEl.value : (engine?.byokKey || "")).trim();
      const activeRouter = String(routerEl ? routerEl.value : (engine?.routerOverride || engine?.top?.llm?.baseUrl || "")).trim().replace(/\/$/, "");
      const activeModel = String(modelEl ? modelEl.value : (engine?.modelOverride || "alibaba/qwen3.8-flash")).trim();
      if (!activeKey || !activeRouter) {
        if (statusBannerEl) statusBannerEl.textContent = "Enter an API key and Provider URL in AI model settings first.";
        return;
      }
      verifyBtn.disabled = true;
      const t0 = Date.now();
      if (statusBannerEl) statusBannerEl.textContent = `Verifying ${activeModel} on ${activeRouter}…`;
      try {
        const resp = await fetch(`${activeRouter}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${activeKey}`
          },
          body: JSON.stringify({
            model: activeModel,
            messages: [{ role: "user", content: "OK" }],
            max_tokens: 1,
            stream: false
          }),
          signal: AbortSignal.timeout(10_000)
        });
        const elapsed = Date.now() - t0;
        if (!resp.ok) {
          const errTxt = await resp.text().catch(() => "");
          const info = AssistantMount.classifyProviderError(`LLM HTTP ${resp.status}: ${errTxt.slice(0, 200)}`, { router: activeRouter, model: activeModel });
          if (statusBannerEl) statusBannerEl.textContent = info.guidance;
          if (hintEl) hintEl.textContent = info.guidance;
        } else {
          updateInUseLabel(activeRouter, activeModel, activeKey);
          const okMsg = `Verified live: ${activeModel} responded in ${elapsed} ms.`;
          if (statusBannerEl) statusBannerEl.textContent = okMsg;
          if (hintEl) hintEl.textContent = okMsg;
        }
      } catch (err) {
        const info = AssistantMount.classifyProviderError(err?.message || err, { router: activeRouter, model: activeModel });
        if (statusBannerEl) statusBannerEl.textContent = info.guidance;
        if (hintEl) hintEl.textContent = info.guidance;
      } finally {
        verifyBtn.disabled = false;
      }
    });
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}

