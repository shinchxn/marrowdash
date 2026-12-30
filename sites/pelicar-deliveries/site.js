import { ChatFollow } from "./chat-follow.js";

export class AssistantMount {
  static GREETING =
    "I am Pelicar Deliveries Dispatch. Ask about zone-tiered cargo bike rates, delivery quotes, or order status.";

  static PROVIDER_PROFILES = [
    { id: "otari_eu", prefixes: ["otk_v1_eu_"], routerHost: "eu.api.otari.ai", router: "https://eu.api.otari.ai/api/v1", defaultModel: "alibaba/qwen3.8-flash", nativeModels: ["alibaba/qwen3.8-flash"] },
    { id: "otari_us", prefixes: ["otk_"], routerHost: "api.otari.ai", router: "https://api.otari.ai/api/v1", defaultModel: "alibaba/qwen3.8-flash", nativeModels: ["alibaba/qwen3.8-flash"] },
    { id: "openrouter", prefixes: ["sk-or-"], routerHost: "openrouter.ai", router: "https://openrouter.ai/api/v1", defaultModel: "nvidia/nemotron-3.5-lightning:free", nativeModels: ["nvidia/nemotron-3.5-lightning:free", "nvidia/nemotron-3.5-super-vl:free", "z-ai/glm-5.3:free", "google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it:free", "meta-llama/llama-3.1-8b-instruct:free", "google/gemini-2.5-flash-lite"] },
    { id: "google", prefixes: ["AIza"], routerHost: "generativelanguage.googleapis.com", router: "https://generativelanguage.googleapis.com/v1beta/openai", defaultModel: "models/gemini-2.5-flash", nativeModels: ["models/gemini-2.5-flash", "models/gemini-2.5-pro"] },
    { id: "groq", prefixes: ["gsk_"], routerHost: "api.groq.com", router: "https://api.groq.com/openai/v1", defaultModel: "openai/gpt-oss-120b", nativeModels: ["openai/gpt-oss-120b"] },
    { id: "anthropic", prefixes: ["sk-ant-"], routerHost: "api.anthropic.com", router: "https://api.anthropic.com/v1", defaultModel: "claude-sonnet-4-6", nativeModels: ["claude-sonnet-4-6"] },
    { id: "openai", prefixes: ["sk-proj-", "sk-svcacct-"], routerHost: "api.openai.com", router: "https://api.openai.com/v1", defaultModel: "gpt-5.5", nativeModels: ["gpt-5.5"] }
  ];

  static classifyProviderError(rawError, { router = "", model = "" } = {}) {
    const msg = String(rawError || "");
    const targetRouter = router || "the configured Provider URL";
    const targetModel = model || "the selected model";
    if (/HTTP 401\b|invalid api key|unauthorized/i.test(msg)) {
      return `API key issue (HTTP 401) on ${targetRouter}. Check key vs Provider URL in settings.`;
    }
    if (/HTTP 402\b|insufficient credits|payment required|credit limit/i.test(msg)) {
      return `Provider credits exhausted (HTTP 402) on ${targetRouter}. Switch to google/gemma-4-26b-a4b-it:free or add credits.`;
    }
    if (/HTTP 429\b|rate[- ]limit|too many requests/i.test(msg)) {
      return `Rate limit reached (HTTP 429) for "${targetModel}" on ${targetRouter}.`;
    }
    if (/does not support tool|tool_choice|model_not_found|HTTP 404\b/i.test(msg)) {
      return `Model or tool-support issue for "${targetModel}" on ${targetRouter}.`;
    }
    if (/signal timed out|TimeoutError|timed out/i.test(msg)) {
      return `Request timed out after 20s for "${targetModel}" on ${targetRouter}. Check Model ID (e.g., models/gemini-2.5-flash or nvidia/nemotron-3.5-lightning:free).`;
    }
    if (/wrong_host|does not serve the api/i.test(msg)) {
      return `Wrong Otari host (${targetRouter}). Use https://api.otari.ai/api/v1 (or https://eu.api.otari.ai/api/v1 for EU keys).`;
    }
    return `Provider issue (${targetModel} on ${targetRouter}): ${msg.slice(0, 180)}`;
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
      OtariConnect.AUTHORIZE_URL = "https://api.otari.ai/api/v1/oauth/apps/authorize";
      OtariConnect.TOKEN_URL = "https://api.otari.ai/api/v1/oauth/apps/token";
      OpenRouterConnect.MODEL = "nvidia/nemotron-3.5-lightning:free";
      const FREE_FALLBACK_POOL = ["nvidia/nemotron-3.5-lightning:free", "nvidia/nemotron-3.5-super-vl:free", "z-ai/glm-5.3:free", "google/gemma-4-26b-a4b-it:free"];
      if (LlmClient?.prototype?.chat && !LlmClient.prototype.chat.__marrowdashGuarded) {
        const origChat = LlmClient.prototype.chat;
        const guardedChat = async function (opts = {}) {
          if (this.baseUrl === "browser://mock" || this.mock) return origChat.call(this, opts);
          const msgs = opts.messages || [];
          let lastU = -1;
          for (let i = msgs.length - 1; i >= 0; i -= 1) if (msgs[i]?.role === "user") { lastU = i; break; }
          const slice = lastU >= 0 ? msgs.slice(lastU + 1) : msgs;
          const prior = new Set();
          let rounds = 0;
          let quoteJson = null;
          for (const m of slice) {
            if (m?.role === "assistant" && Array.isArray(m.tool_calls) && m.tool_calls.length) {
              rounds += 1;
              for (const tc of m.tool_calls) prior.add(`${tc?.function?.name || ""}:${String(tc?.function?.arguments || "")}`);
            } else if (m?.role === "tool" && (m.name === "website_get_delivery_quote" || m.name === "website_request_delivery" || m.name === "zone_pricing_specialist")) {
              try {
                const p = JSON.parse(String(m.content || ""));
                if (p?.quote_offer) quoteJson = JSON.stringify(p.quote_offer);
                else if (p?.ok === true && (p.quote_ref || p.delivery_id || p.order_ref)) quoteJson = JSON.stringify(p);
              } catch {}
            }
          }
          const reqModel = String(opts.model || "").trim();
          const canFallback = String(this.baseUrl || "").includes("openrouter.ai") && (/:free$/i.test(reqModel) || reqModel === "openrouter/free");
          const invokeWithTimeout = async (callModel) => {
            activeTimeout = /^https:\/\//i.test(this.baseUrl || "") && AbortSignal?.timeout ? AbortSignal.timeout(canFallback ? 20_000 : 45_000) : null;
            const sig = activeTimeout
              ? (opts.signal && AbortSignal.any ? AbortSignal.any([opts.signal, activeTimeout]) : (opts.signal || activeTimeout))
              : opts.signal;
            const r = await origChat.call(this, { ...opts, ...(callModel ? { model: callModel } : {}), ...(sig === opts.signal ? {} : { signal: sig }) });
            if (/^https:\/\//i.test(this.baseUrl || "") && !String(r?.content || "").trim() && (!Array.isArray(r?.toolCalls) || !r.toolCalls.length) && !r?.finishReason) {
              throw new Error("LLM empty stream / mid-stream upstream error");
            }
            return r;
          };
          let activeTimeout = null;
          let res;
          try {
            res = await invokeWithTimeout(reqModel);
          } catch (primaryErr) {
            const msg = String(primaryErr?.message || primaryErr);
            const timedOut = !opts.signal?.aborted && (Boolean(activeTimeout?.aborted) || /timed out|TimeoutError|AbortError|LLM_NETWORK_ERROR|Failed to fetch|empty stream/i.test(msg));
            if (!canFallback || (!timedOut && !/HTTP (?:429|502|503|404)\b|rate[- ]limit|temporarily|Provider returned error/i.test(msg)) || opts.signal?.aborted) throw primaryErr;
            let rec = null, lastE = primaryErr;
            for (const alt of FREE_FALLBACK_POOL.filter((m) => m !== reqModel).slice(0, 3)) {
              try { rec = await invokeWithTimeout(alt); break; } catch (e) { lastE = e; }
            }
            if (!rec) throw lastE;
            res = rec;
          }
          const tcs = Array.isArray(res?.toolCalls) ? res.toolCalls : [];
          if (!tcs.length) return res;
          const repeated = tcs.every((tc) => prior.has(`${tc?.function?.name || ""}:${String(tc?.function?.arguments || "")}`));
          if (repeated || (quoteJson && rounds >= 1) || rounds >= 3) {
            const content = quoteJson || String(res.content || "").trim() || "Done.";
            if (!String(res.content || "").trim()) opts.onContentDelta?.(content);
            return { ...res, content, toolCalls: [], finishReason: "stop" };
          }
          return res;
        };
        guardedChat.__marrowdashGuarded = true;
        LlmClient.prototype.chat = guardedChat;
      }

      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href
      });
      ChatFollow.start(document.querySelector("#agent-app"));
      AssistantMount.normalizeGoogleModelSettings(document.querySelector("#agent-app"), booted.engine);
      if (booted.engine.trace?.addEventListener) {
        booted.engine.trace.addEventListener("event", (e) => {
          const ev = e?.detail || e;
          if (ev?.kind === "model_call" && ev?.phase === "end" && ev?.status === "error" && ev?.error && status) {
            status.textContent = AssistantMount.classifyProviderError(ev.error, {
              router: ev.routerHost || "",
              model: ev.model || ""
            });
          }
        });
      }
      const needsKey =
        !booted.engine.mockLLM &&
        (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = needsKey
          ? "Add an AI provider key in settings to chat directly with Pelicar Deliveries."
          : "Pelicar Dispatch connected.";
      }
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
      return booted.engine;
    } catch (error) {
      if (status) {
        status.textContent = "Assistant unavailable. You can still check order status above.";
      }
      console.error("Pelicar assistant startup failed", error);
      return null;
    }
  }

  /**
   * Synchronizes provider base URLs and model IDs without mutating byte-identical runtime/.
   */
  static normalizeGoogleModelSettings(root, engine) {
    if (!root) return;
    const profiles = AssistantMount.PROVIDER_PROFILES;
    const unpublishedGoogle = new Set(["models/gemini-3.8-flash", "gemini-3.8-flash", "gemini-4-hydrogen"]);
    const openRouterLink = root.querySelector('[data-ns-provider="OpenRouter"]');
    if (openRouterLink) openRouterLink.setAttribute?.("data-model", "nvidia/nemotron-3.5-lightning:free");
    const googleLink = root.querySelector('[data-ns-provider="Google AI Studio"]');
    if (googleLink) googleLink.setAttribute?.("data-model", "models/gemini-2.5-flash");

    const keyEl = root.querySelector("#ns-key");
    const routerEl = root.querySelector("#ns-router");
    const modelEl = root.querySelector("#ns-model");
    const hintEl = root.querySelector("#ns-profile-hint");
    const sync = (source = "init") => {
      const isLoopback = typeof globalThis.location !== "undefined"
        && ["127.0.0.1", "localhost", "::1", "[::1]"].includes(globalThis.location.hostname);
      const rawRouter = String(routerEl ? routerEl.value : (engine?.routerOverride || "")).trim();
      const key = String(keyEl ? keyEl.value : (engine?.byokKey || "")).trim();
      const router = /^https?:\/\/otari\.ai(?:$|[:/])/i.test(rawRouter)
        ? (key.startsWith("otk_v1_eu_") ? "https://eu.api.otari.ai/api/v1" : "https://api.otari.ai/api/v1")
        : rawRouter;
      const model = String(modelEl ? modelEl.value : (engine?.modelOverride || "")).trim();
      const byKey = profiles.find((p) => p.prefixes.some((pre) => key.startsWith(pre)));
      const byRouter = profiles.find((p) => router.includes(p.routerHost));
      const target = byKey || byRouter || null;
      let nextRouter = router;
      let nextModel = model;
      let note = "";
      if (key.startsWith("AQ.") || key.startsWith("nvapi-")) {
        const hasRelay = Boolean(router) && !router.includes("api.otari.ai") && !router.includes("integrate.api.nvidia.com");
        if (!hasRelay) {
          nextRouter = "";
          note = isLoopback
            ? "Enter your OpenAI-compatible local relay Provider URL for AQ./nvapi- keys, or use an otk_/sk-or-/AIza key."
            : "AQ./nvapi- keys cannot run directly against Hosted Otari. Use an otk_, sk-or-, or AIza key on live sites.";
        }
        if (!model || model === "alibaba/qwen3.8-flash") {
          nextModel = key.startsWith("AQ.") ? "gemini-flash-latest" : "meta/llama-3.3-70b-instruct";
        }
      } else if (target) {
        const otherRouter = profiles.some((p) => p.id !== target.id && router.includes(p.routerHost) && p.routerHost !== target.routerHost);
        if (byKey && (!router || otherRouter || router.includes("integrate.api.nvidia.com"))) nextRouter = target.router;
        const foreignModel = !model || unpublishedGoogle.has(model)
          || (target.id === "openrouter" && model === "openrouter/free")
          || (target.id !== "openrouter" && /:free$/i.test(model))
          || (target.id !== "google" && /^models\/gemini|^gemini-/i.test(model))
          || profiles.some((p) => p.id !== target.id && p.nativeModels.includes(model) && !target.nativeModels.includes(model));
        if (foreignModel) nextModel = target.defaultModel;
      }
      const allowRouterRewrite =
        source !== "router" &&
        source !== "model" &&
        (source !== "router_change" || /^https?:\/\/otari\.ai(?:$|[:/])/i.test(rawRouter));
      const allowModelRewrite =
        source !== "router" && source !== "router_change" && source !== "model";

      if (allowRouterRewrite && routerEl && nextRouter !== rawRouter) routerEl.value = nextRouter;
      if (allowModelRewrite && modelEl && nextModel !== model) modelEl.value = nextModel;
      if (allowRouterRewrite && hintEl && note) hintEl.textContent = note;
      if (engine) {
        const effectiveRouter = allowRouterRewrite ? nextRouter : rawRouter;
        const effectiveModel = allowModelRewrite ? nextModel : model;
        if (effectiveRouter !== undefined && effectiveRouter !== engine.routerOverride && (routerEl ? allowRouterRewrite : true)) {
          engine.routerOverride = effectiveRouter;
          if (engine.top?.llm && effectiveRouter) engine.top.llm.baseUrl = effectiveRouter;
          if (engine.userRouter && effectiveRouter) engine.userRouter.baseUrl = effectiveRouter;
        }
        if (effectiveModel && effectiveModel !== engine.modelOverride && allowModelRewrite) engine.modelOverride = effectiveModel;
      }
    };
    sync("init");
    keyEl?.addEventListener?.("input", () => sync("key"));
    keyEl?.addEventListener?.("change", () => sync("key"));
    routerEl?.addEventListener?.("input", () => sync("router"));
    routerEl?.addEventListener?.("change", () => sync("router_change"));
    modelEl?.addEventListener?.("input", () => sync("model"));
    root.querySelector("#ns-profile")?.addEventListener?.("change", () => sync("profile"));
    root.querySelectorAll?.("[data-ns-provider]")?.forEach?.((b) => b.addEventListener?.("click", () => sync("provider")));
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
