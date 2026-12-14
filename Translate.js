// ==UserScript==
// @name         墨译 - AI 网页双语翻译 (油猴版)
// @name:en      MoYi - AI Bilingual Web Translator (Userscript)
// @namespace    moyi-userscript
// @version      0.1.6
// @description  基于大模型的沉浸式网页双语翻译：流式渲染、视口优先、上下文感知；支持 OpenAI 兼容服务商、DeepL、腾讯翻译与微软翻译。适用于 Tampermonkey/Violentmonkey 与 Via 浏览器。
// @description:en  Immersive bilingual web translation powered by LLMs: streamed rendering, viewport-first batching, page-context awareness. Works with OpenAI-compatible providers, DeepL, Tencent TMT and Microsoft Translator.
// @author       墨译
// @license      GPL-3.0
// @match        http://*/*
// @match        https://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      *
// @run-at       document-end
// @noframes
// @downloadURL https://update.greasyfork.org/scripts/592835/%E5%A2%A8%E8%AF%91%20-%20AI%20%E7%BD%91%E9%A1%B5%E5%8F%8C%E8%AF%AD%E7%BF%BB%E8%AF%91%20%28%E6%B2%B9%E7%8C%B4%E7%89%88%29.user.js
// @updateURL https://update.greasyfork.org/scripts/592835/%E5%A2%A8%E8%AF%91%20-%20AI%20%E7%BD%91%E9%A1%B5%E5%8F%8C%E8%AF%AD%E7%BF%BB%E8%AF%91%20%28%E6%B2%B9%E7%8C%B4%E7%89%88%29.meta.js
// ==/UserScript==

"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // chrome-plugin/src/utils/prompts.ts
  var PROMPT_STYLES, STYLE_GUIDANCE, sanitizePromptStyle, buildStyleGuidance;
  var init_prompts = __esm({
    "chrome-plugin/src/utils/prompts.ts"() {
      "use strict";
      PROMPT_STYLES = [
        { id: "general", label: "\u901A\u7528", description: "\u81EA\u7136\u6D41\u7545\uFF0C\u50CF\u539F\u751F\u5199\u4F5C" },
        { id: "academic", label: "\u5B66\u672F", description: "\u672F\u8BED\u7CBE\u786E\u3001\u53E5\u5F0F\u4E25\u8C28\uFF0C\u9002\u5408\u8BBA\u6587\u4E0E\u6587\u6863" },
        { id: "liberal", label: "\u610F\u8BD1", description: "\u4E0D\u62D8\u6CE5\u5B57\u9762\uFF0C\u4F18\u5148\u4F20\u8FBE\u8BED\u6C14\u4E0E\u53EF\u8BFB\u6027" }
      ];
      STYLE_GUIDANCE = {
        general: "Aim for natural, fluent wording that reads like text originally written in the target language. Use idiomatic expressions where appropriate and avoid stiff, word-for-word translation.",
        academic: "Use precise terminology and rigorous sentence structure suitable for academic papers and technical documents. Keep established technical terms consistent throughout the translation, and follow the conventions of the relevant field.",
        liberal: "Prioritize meaning, tone, and readability over word-for-word fidelity. Freely restructure sentences when it improves flow, and adapt expressions to feel natural to readers of the target language while preserving the original intent."
      };
      sanitizePromptStyle = (value) => typeof value === "string" && PROMPT_STYLES.some((style) => style.id === value) ? value : "general";
      buildStyleGuidance = (style, useCustomPrompt, customPrompt) => {
        const custom = typeof customPrompt === "string" ? customPrompt.trim() : "";
        if (useCustomPrompt && custom) {
          return `Follow these additional translation style requirements from the user: ${custom}`;
        }
        return STYLE_GUIDANCE[sanitizePromptStyle(style)];
      };
    }
  });

  // chrome-plugin/src/utils/logger.ts
  var PREFIX, redactUrl, serialize, write, logger;
  var init_logger = __esm({
    "chrome-plugin/src/utils/logger.ts"() {
      "use strict";
      PREFIX = "[PersonalTranslator]";
      redactUrl = (value) => {
        if (typeof value !== "string") return value;
        try {
          const url = new URL(value);
          if (url.username || url.password) {
            url.username = "";
            url.password = "";
          }
          url.search = "";
          url.hash = "";
          return url.toString();
        } catch {
          return value;
        }
      };
      serialize = (value) => {
        if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
        if (typeof value === "string" && value.length > 500) return `${value.slice(0, 500)}\u2026`;
        if (value && typeof value === "object") {
          const result = {};
          for (const [key, item] of Object.entries(value)) {
            if (/^(apiKey|accessToken|refreshToken|authorization|secret|password|clientSecret)$/i.test(key)) result[key] = "[REDACTED]";
            else if (/^(url|endpoint|baseUrl|href|location)$/i.test(key)) result[key] = redactUrl(item);
            else if (/^(text|content|translation|prompt|body)$/i.test(key)) result[key] = "[OMITTED]";
            else result[key] = serialize(item);
          }
          return result;
        }
        return value;
      };
      write = (level, event, data) => {
        const output = data === void 0 ? [PREFIX, event] : [PREFIX, event, serialize(data)];
        console[level](...output);
      };
      logger = {
        debug: (event, data) => write("debug", event, data),
        info: (event, data) => write("info", event, data),
        warn: (event, data) => write("warn", event, data),
        error: (event, data) => write("error", event, data)
      };
    }
  });

  // chrome-plugin/src/utils/providers.ts
  var CUSTOM_PROVIDER_ID, CUSTOM_PROVIDER_NAME_MAX_LENGTH, CUSTOM_PROVIDER_ID_PREFIX, CUSTOM_META, BUILT_IN_PROVIDERS, ALL_PROVIDER_IDS, getProviderMeta, isBuiltInProvider, isCustomProviderId, getCustomProviderIds, createCustomProviderId, getProviderDisplayName, sanitizeProviderId, CUSTOM_PROVIDER_NAME_SAFE_CHARS, sanitizeCustomProviderName, sanitizeProviderSettings, sanitizeProviders, TENCENT_DEFAULT_REGION, resolveProviderSettings, isMtProviderId, NO_KEY_MT_PROVIDER_IDS, isNoKeyMtProviderId, isDeeplProviderId, isProviderConfigured, parseModelsPayload;
  var init_providers = __esm({
    "chrome-plugin/src/utils/providers.ts"() {
      "use strict";
      CUSTOM_PROVIDER_ID = "custom";
      CUSTOM_PROVIDER_NAME_MAX_LENGTH = 24;
      CUSTOM_PROVIDER_ID_PREFIX = "custom-";
      CUSTOM_META = {
        id: CUSTOM_PROVIDER_ID,
        label: "\u81EA\u5B9A\u4E49\u670D\u52A1\u5546",
        endpoint: "",
        color: "#8e8e93",
        mark: "\u81EA",
        fallbackModels: []
      };
      BUILT_IN_PROVIDERS = [
        {
          id: "openai",
          label: "OpenAI",
          endpoint: "https://api.openai.com/v1",
          color: "#10a37f",
          mark: "AI",
          svgPath: "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z",
          fallbackModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "o4-mini"]
        },
        {
          id: "deepseek",
          label: "DeepSeek",
          endpoint: "https://api.deepseek.com",
          color: "#4d6bfe",
          mark: "D",
          svgPath: "M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45",
          fallbackModels: ["deepseek-chat", "deepseek-reasoner"]
        },
        {
          id: "kimi",
          label: "Kimi",
          endpoint: "https://api.moonshot.cn/v1",
          color: "#16161a",
          mark: "K",
          svgPath: "M21.765.351C22.998.351 24 1.353 24 2.586S22.998 4.82 21.765 4.82h-1.974c-.15 0-.26-.12-.26-.26V2.586A2.237 2.237 0 0 1 21.765.35M9.41 13.388l8.447-8.377c.16-.16.07-.471-.14-.471h-4.55s-.1.02-.14.06l-9.099 9.029c-.14.14-.35.02-.35-.21V4.81c0-.15-.1-.27-.221-.27H.22c-.12 0-.22.12-.22.27v18.57c0 .15.1.27.22.27h3.137c.12 0 .22-.12.22-.27v-3.79c0-.08.03-.16.08-.21l2.826-2.796c.07-.07.16-.08.241-.03l7.546 5.551a8.9 8.9 0 0 0 4.018 1.493c.12.01.23-.11.23-.27V19.76c0-.14-.08-.25-.19-.26a5.8 5.8 0 0 1-2.355-.942l-6.533-4.73c-.14-.09-.15-.32-.03-.441",
          fallbackModels: ["kimi-latest", "moonshot-v1-8k", "moonshot-v1-32k"]
        },
        {
          id: "minimax",
          label: "MiniMax",
          endpoint: "https://api.minimaxi.com/v1",
          color: "#f23f5d",
          mark: "M",
          svgPath: "M11.43 3.92a.86.86 0 1 0-1.718 0v14.236a1.999 1.999 0 0 1-3.997 0V9.022a.86.86 0 1 0-1.718 0v3.87a1.999 1.999 0 0 1-3.997 0V11.49a.57.57 0 0 1 1.139 0v1.404a.86.86 0 0 0 1.719 0V9.022a1.999 1.999 0 0 1 3.997 0v9.134a.86.86 0 0 0 1.719 0V3.92a1.998 1.998 0 1 1 3.996 0v11.788a.57.57 0 1 1-1.139 0zm10.572 3.105a2 2 0 0 0-1.999 1.997v7.63a.86.86 0 0 1-1.718 0V3.923a1.999 1.999 0 0 0-3.997 0v16.16a.86.86 0 0 1-1.719 0V18.08a.57.57 0 1 0-1.138 0v2a1.998 1.998 0 0 0 3.996 0V3.92a.86.86 0 0 1 1.719 0v12.73a1.999 1.999 0 0 0 3.996 0V9.023a.86.86 0 1 1 1.72 0v6.686a.57.57 0 0 0 1.138 0V9.022a2 2 0 0 0-1.998-1.997",
          fallbackModels: ["MiniMax-Text-01", "abab6.5s-chat"]
        },
        {
          id: "glm",
          label: "\u667A\u8C31 GLM",
          endpoint: "https://open.bigmodel.cn/api/paas/v4",
          color: "#3859ff",
          mark: "G",
          svgPath: "M11.991 23.503a.24.24 0 0 0-.244.248a.24.24 0 0 0 .244.249a.24.24 0 0 0 .245-.249a.24.24 0 0 0-.22-.247zM9.671 5.365a1.697 1.697 0 0 1 1.099 2.132l-.071.172l-.016.04l-.018.054c-.07.16-.104.32-.104.498c-.035.71.47 1.279 1.186 1.314h.366c1.309.053 2.338 1.173 2.286 2.523c-.052 1.332-1.152 2.38-2.478 2.327h-.174c-.715.018-1.274.64-1.239 1.368c0 .124.018.23.053.337c.209.373.54.658.96.8c.75.23 1.517-.125 1.9-.782l.018-.035c.402-.64 1.17-.96 1.92-.711c.854.284 1.378 1.226 1.099 2.167a1.66 1.66 0 0 1-2.077 1.102a1.7 1.7 0 0 1-.907-.711l-.017-.035c-.2-.323-.463-.58-.851-.711l-.056-.018a1.646 1.646 0 0 0-1.954.746a1.66 1.66 0 0 1-1.065.764a1.677 1.677 0 0 1-1.989-1.279c-.209-.906.332-1.83 1.257-2.043a1.5 1.5 0 0 1 .296-.035h.018c.68-.071 1.151-.622 1.116-1.333a1.3 1.3 0 0 0-.227-.693a2.5 2.5 0 0 1-.366-1.403a2.4 2.4 0 0 1 .366-1.208c.14-.195.21-.444.227-.693c.018-.71-.506-1.261-1.186-1.332l-.07-.018a1.4 1.4 0 0 1-.299-.07l-.05-.019a1.7 1.7 0 0 1-1.047-2.114a1.68 1.68 0 0 1 2.094-1.101m-5.575 10.11c.26-.264.639-.367.994-.27s.633.379.728.74c.095.362-.007.748-.267 1.013c-.402.41-1.053.41-1.455 0a1.06 1.06 0 0 1 0-1.482zm14.845-.294c.359-.09.738.024.992.297c.254.274.344.665.237 1.025s-.396.634-.756.718c-.551.128-1.1-.22-1.23-.781a1.05 1.05 0 0 1 .757-1.26zm-.064-4.39c.314.32.49.753.49 1.206s-.176.886-.49 1.206c-.315.32-.74.5-1.185.5c-.444 0-.87-.18-1.184-.5a1.727 1.727 0 0 1 0-2.412a1.654 1.654 0 0 1 2.369 0m-11.243.163c.364.484.447 1.128.218 1.691a1.665 1.665 0 0 1-2.188.923c-.855-.36-1.26-1.358-.907-2.228a1.68 1.68 0 0 1 1.33-1.038a1.66 1.66 0 0 1 1.547.652m11.545-4.221c.368 0 .708.2.892.524s.184.724 0 1.048a1.03 1.03 0 0 1-.892.524a1.04 1.04 0 0 1-1.03-1.048a1.04 1.04 0 0 1 1.03-1.048m-14.358 0c.368 0 .707.2.891.524s.184.724 0 1.048a1.03 1.03 0 0 1-.891.524a1.04 1.04 0 0 1-1.03-1.048c0-.579.461-1.048 1.03-1.048m10.031-1.475c.925 0 1.675.764 1.675 1.706s-.75 1.705-1.675 1.705s-1.674-.763-1.674-1.705s.75-1.706 1.674-1.706m-2.626-.684c.362-.082.653-.356.761-.718a1.06 1.06 0 0 0-.238-1.028a1.02 1.02 0 0 0-.996-.294c-.547.14-.881.7-.752 1.257c.13.558.675.907 1.225.783m0 16.876c.359-.087.644-.36.75-.72a1.06 1.06 0 0 0-.237-1.019a1.02 1.02 0 0 0-.985-.301a1.04 1.04 0 0 0-.762.717c-.108.361-.017.754.239 1.028c.245.263.606.377.953.305zM17.19 3.5a.63.63 0 0 0 .628-.64a.63.63 0 0 0-.628-.64a.63.63 0 0 0-.628.64c0 .355.28.64.628.64m-10.38 0a.63.63 0 0 0 .628-.64c0-.355-.28-.64-.628-.64a.63.63 0 0 0-.628.64c0 .355.279.64.628.64m-5.182 7.852a.63.63 0 0 0-.628.64c0 .354.28.639.628.639a.63.63 0 0 0 .627-.606l.001-.034a.62.62 0 0 0-.628-.64zm5.182 9.13a.63.63 0 0 0-.628.64c0 .355.279.64.628.64a.63.63 0 0 0 .628-.64c0-.355-.28-.64-.628-.64m10.38.018a.63.63 0 0 0-.628.64c0 .355.28.64.628.64a.63.63 0 0 0 .628-.64a.63.63 0 0 0-.628-.64m5.182-9.148a.63.63 0 0 0-.628.64c0 .354.279.639.628.639a.63.63 0 0 0 .628-.64c0-.355-.28-.64-.628-.64zm-.384-4.992a.24.24 0 0 0 .244-.249a.24.24 0 0 0-.244-.249a.24.24 0 0 0-.244.249c0 .142.122.249.244.249M11.991.497a.24.24 0 0 0 .245-.248A.24.24 0 0 0 11.99 0a.24.24 0 0 0-.244.249c0 .133.108.236.223.247zM2.011 6.36a.24.24 0 0 0 .245-.249a.24.24 0 0 0-.244-.249a.24.24 0 0 0-.244.249a.24.24 0 0 0 .244.249zm0 11.263a.24.24 0 0 0-.243.248a.24.24 0 0 0 .244.249a.24.24 0 0 0 .244-.249a.25.25 0 0 0-.244-.248zm19.995-.018a.24.24 0 0 0-.245.248a.24.24 0 0 0 .245.25a.24.24 0 0 0 .244-.25a.25.25 0 0 0-.244-.248",
          svgPathFillRule: "evenodd",
          fallbackModels: ["glm-4-flash", "glm-4-air", "glm-4-plus"]
        },
        {
          id: "deepl",
          label: "DeepL",
          endpoint: "https://api-free.deepl.com/v2",
          color: "#0d3a8a",
          mark: "DL",
          logoSvg: '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path d="M24 4 41.3 14v20L24 44 6.7 34V14Z" fill="#0d3a8a"/><g fill="#ffffff"><circle cx="14.5" cy="18.6" r="3"/><circle cx="16" cy="29.4" r="3"/><circle cx="30" cy="24.5" r="3.4"/></g><path d="M17.4 19.6 27.3 23.9M18.9 28.4 28 25.1" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" fill="none"/></svg>',
          fallbackModels: [],
          kind: "mt"
        },
        {
          id: "google",
          label: "\u8C37\u6B4C\u7FFB\u8BD1",
          endpoint: "https://translate-pa.googleapis.com/v1/translateHtml",
          color: "#4285f4",
          mark: "\u8C37",
          // 谷歌官方四色 G 标识（Wikimedia Commons 官方矢量：蓝 #4285F4 / 绿 #34A853 / 黄 #FBBC05 / 红 #EA4335）
          logoSvg: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>',
          fallbackModels: [],
          kind: "mt"
        },
        {
          id: "microsoft",
          label: "\u5FAE\u8F6F\u7FFB\u8BD1",
          endpoint: "https://edge.microsoft.com/translate/translatetext",
          color: "#0078d4",
          mark: "\u5FAE",
          // 微软官方四色方块标识（官方几何与品牌色，见 simple-icons microsoft）
          logoSvg: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="11.408" height="11.408" fill="#F25022"/><rect x="12.594" y="0" width="11.406" height="11.408" fill="#7FBA00"/><rect x="0" y="12.594" width="11.408" height="11.406" fill="#00A4EF"/><rect x="12.594" y="12.594" width="11.406" height="11.406" fill="#FFB900"/></svg>',
          fallbackModels: [],
          kind: "mt"
        },
        {
          id: "tencent",
          label: "\u817E\u8BAF\u7FFB\u8BD1",
          endpoint: "https://tmt.tencentcloudapi.com",
          color: "#0052d9",
          mark: "\u817E",
          // 腾讯 QQ 官方图标（simple-icons 单色路径，以服务商品牌色渲染）
          svgPath: "M21.395 15.035a40 40 0 0 0-.803-2.264l-1.079-2.695c.001-.032.014-.562.014-.836C19.526 4.632 17.351 0 12 0S4.474 4.632 4.474 9.241c0 .274.013.804.014.836l-1.08 2.695a39 39 0 0 0-.802 2.264c-1.021 3.283-.69 4.643-.438 4.673.54.065 2.103-2.472 2.103-2.472 0 1.469.756 3.387 2.394 4.771-.612.188-1.363.479-1.845.835-.434.32-.379.646-.301.778.343.578 5.883.369 7.482.189 1.6.18 7.14.389 7.483-.189.078-.132.132-.458-.301-.778-.483-.356-1.233-.646-1.846-.836 1.637-1.384 2.393-3.302 2.393-4.771 0 0 1.563 2.537 2.103 2.472.251-.03.581-1.39-.438-4.673",
          fallbackModels: [],
          kind: "mt"
        }
      ];
      ALL_PROVIDER_IDS = BUILT_IN_PROVIDERS.map((provider) => provider.id);
      getProviderMeta = (id) => BUILT_IN_PROVIDERS.find((provider) => provider.id === id) ?? CUSTOM_META;
      isBuiltInProvider = (id) => BUILT_IN_PROVIDERS.some((provider) => provider.id === id);
      isCustomProviderId = (id) => !isBuiltInProvider(id);
      getCustomProviderIds = (providers) => {
        if (!providers) return [];
        return Object.keys(providers).filter((id) => isCustomProviderId(id));
      };
      createCustomProviderId = () => {
        const timestamp = Date.now().toString(36);
        const random = Math.random().toString(36).slice(2, 8);
        return `${CUSTOM_PROVIDER_ID_PREFIX}${timestamp}-${random}`;
      };
      getProviderDisplayName = (providers, id) => {
        if (isCustomProviderId(id)) {
          const customName = providers?.[id]?.name?.trim();
          if (customName) return customName;
        }
        return getProviderMeta(id).label;
      };
      sanitizeProviderId = (value, providers) => {
        if (typeof value !== "string") return "openai";
        if (isBuiltInProvider(value)) return value;
        if (providers && Object.prototype.hasOwnProperty.call(providers, value)) return value;
        return "openai";
      };
      CUSTOM_PROVIDER_NAME_SAFE_CHARS = /[^\p{L}\p{N}\s._\-/()[\]&+#@%]/gu;
      sanitizeCustomProviderName = (value) => {
        if (typeof value !== "string") return void 0;
        const trimmed = value.trim();
        if (!trimmed) return void 0;
        return trimmed.replace(CUSTOM_PROVIDER_NAME_SAFE_CHARS, "").slice(0, CUSTOM_PROVIDER_NAME_MAX_LENGTH);
      };
      sanitizeProviderSettings = (value) => {
        if (!value || typeof value !== "object") return void 0;
        const record = value;
        const settings = {
          apiKey: typeof record.apiKey === "string" ? record.apiKey : ""
        };
        if (typeof record.endpoint === "string" && record.endpoint.trim()) settings.endpoint = record.endpoint.trim();
        if (typeof record.model === "string" && record.model.trim()) settings.model = record.model.trim();
        const name = sanitizeCustomProviderName(record.name);
        if (name) settings.name = name;
        if (typeof record.apiSecret === "string" && record.apiSecret.trim()) settings.apiSecret = record.apiSecret.trim();
        if (typeof record.region === "string") {
          const region = record.region.trim();
          if (/^[a-z][a-z0-9-]{1,31}$/i.test(region)) settings.region = region;
        }
        return settings;
      };
      sanitizeProviders = (value) => {
        if (!value || typeof value !== "object" || Array.isArray(value)) return {};
        const result = {};
        for (const [id, raw] of Object.entries(value)) {
          const settings = sanitizeProviderSettings(raw);
          if (settings) result[id] = settings;
        }
        return result;
      };
      TENCENT_DEFAULT_REGION = "ap-guangzhou";
      resolveProviderSettings = (config, id) => {
        const meta = getProviderMeta(id);
        const stored = config.providers?.[id];
        return {
          apiKey: stored?.apiKey ?? "",
          apiSecret: stored?.apiSecret ?? "",
          endpoint: stored?.endpoint ?? (isBuiltInProvider(id) ? meta.endpoint : ""),
          model: stored?.model ?? "",
          region: stored?.region ?? (id === "tencent" ? TENCENT_DEFAULT_REGION : "")
        };
      };
      isMtProviderId = (id) => getProviderMeta(id).kind === "mt";
      NO_KEY_MT_PROVIDER_IDS = ["microsoft", "google"];
      isNoKeyMtProviderId = (id) => NO_KEY_MT_PROVIDER_IDS.includes(id);
      isDeeplProviderId = (id) => id === "deepl";
      isProviderConfigured = (settings, id) => {
        if (id && isMtProviderId(id)) {
          if (isNoKeyMtProviderId(id)) return true;
          if (id === "tencent") {
            return Boolean(settings.apiKey.trim() && settings.apiSecret?.trim() && settings.endpoint.trim());
          }
          return Boolean(settings.apiKey.trim() && settings.endpoint.trim());
        }
        return Boolean(settings.apiKey.trim() && settings.endpoint.trim() && settings.model.trim());
      };
      parseModelsPayload = (payload) => {
        const toIds = (list) => Array.isArray(list) ? list.map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const record = item;
            if (typeof record.id === "string") return record.id;
            if (typeof record.model === "string") return record.model;
            if (typeof record.name === "string") return record.name;
          }
          return "";
        }).filter((id) => id.trim().length > 0).map((id) => id.trim()) : [];
        if (Array.isArray(payload)) return toIds(payload);
        if (payload && typeof payload === "object") {
          const record = payload;
          const fromData = toIds(record.data);
          if (fromData.length > 0) return fromData;
          const fromModels = toIds(record.models);
          if (fromModels.length > 0) return fromModels;
        }
        return [];
      };
    }
  });

  // chrome-plugin/src/utils/config.ts
  var TRANSLATION_STYLE_PRESETS, TRANSLATION_FONT_SCALE_MIN, TRANSLATION_FONT_SCALE_MAX, FLOAT_SIZE_MIN, FLOAT_SIZE_MAX, FLOAT_SIZE_DEFAULT, FLOAT_OPACITY_MIN, FLOAT_OPACITY_MAX, FLOAT_OPACITY_DEFAULT, DEFAULT_CONFIG, STORAGE_KEY, sanitizeShortcut, CUSTOM_PROMPT_MAX_LENGTH, sanitizeCustomPrompt, getConfig, saveConfig, CONFIG_STORAGE_KEY, sanitizeTranslationStylePreset, sanitizeTranslationFontSize, sanitizeTranslationColor, sanitizeTranslationFontFamily, TRANSLATION_LINE_HEIGHT_MAX, sanitizeTranslationLineHeight, sanitizeTranslationLetterSpacing, sanitizeFloatSize, sanitizeFloatOpacity;
  var init_config = __esm({
    "chrome-plugin/src/utils/config.ts"() {
      "use strict";
      init_providers();
      init_providers();
      TRANSLATION_STYLE_PRESETS = [
        "ink-line",
        "jade-line",
        "underline",
        "highlight",
        "plain",
        "replace"
      ];
      TRANSLATION_FONT_SCALE_MIN = 0.8;
      TRANSLATION_FONT_SCALE_MAX = 1.15;
      FLOAT_SIZE_MIN = 26;
      FLOAT_SIZE_MAX = 48;
      FLOAT_SIZE_DEFAULT = 32;
      FLOAT_OPACITY_MIN = 0.4;
      FLOAT_OPACITY_MAX = 1;
      FLOAT_OPACITY_DEFAULT = 0.9;
      DEFAULT_CONFIG = {
        endpoint: "https://api.openai.com/v1",
        apiKey: "",
        model: "gpt-4o-mini",
        targetLanguage: "\u7B80\u4F53\u4E2D\u6587",
        disableReasoning: true,
        translationStyle: "ink-line",
        translationColor: "#3f4a56",
        translationFontSize: 0.92,
        translationFontFamily: "",
        translationLineHeight: 0,
        translationLetterSpacing: 0,
        floatSize: FLOAT_SIZE_DEFAULT,
        floatOpacity: FLOAT_OPACITY_DEFAULT,
        promptStyle: "general",
        useCustomPrompt: false,
        customPrompt: "",
        providerId: "openai",
        providers: {},
        shortcuts: { translate: "", restore: "" }
      };
      STORAGE_KEY = "personal-translator-config";
      sanitizeShortcut = (value) => {
        if (typeof value !== "string") return "";
        const trimmed = value.trim();
        if (!trimmed) return "";
        const parts = trimmed.split("+").map((part) => part.trim()).filter(Boolean);
        if (parts.length < 2) return "";
        const validModifiers = /* @__PURE__ */ new Set(["Control", "Meta", "Alt", "Shift"]);
        const modifierCount = parts.filter((part) => validModifiers.has(part)).length;
        const main = parts.filter((part) => !validModifiers.has(part)).join("+");
        if (modifierCount === 0 || !main) return "";
        return parts.join("+");
      };
      CUSTOM_PROMPT_MAX_LENGTH = 500;
      sanitizeCustomPrompt = (value) => {
        if (typeof value !== "string") return "";
        return value.slice(0, CUSTOM_PROMPT_MAX_LENGTH);
      };
      getConfig = async () => {
        const result = await chrome.storage.local.get(STORAGE_KEY);
        const merged = {
          ...DEFAULT_CONFIG,
          ...result[STORAGE_KEY]
        };
        merged.translationStyle = sanitizeTranslationStylePreset(merged.translationStyle);
        merged.translationColor = sanitizeTranslationColor(merged.translationColor);
        merged.translationFontSize = sanitizeTranslationFontSize(merged.translationFontSize);
        merged.translationFontFamily = sanitizeTranslationFontFamily(merged.translationFontFamily);
        merged.translationLineHeight = sanitizeTranslationLineHeight(merged.translationLineHeight);
        merged.translationLetterSpacing = sanitizeTranslationLetterSpacing(merged.translationLetterSpacing);
        merged.floatSize = sanitizeFloatSize(merged.floatSize);
        merged.floatOpacity = sanitizeFloatOpacity(merged.floatOpacity);
        merged.customPrompt = sanitizeCustomPrompt(merged.customPrompt);
        merged.shortcuts = {
          translate: sanitizeShortcut(merged.shortcuts?.translate),
          restore: sanitizeShortcut(merged.shortcuts?.restore)
        };
        const providers = sanitizeProviders(merged.providers);
        let providerId = sanitizeProviderId(merged.providerId, providers);
        if (Object.keys(providers).length === 0 && merged.apiKey.trim()) {
          providers[CUSTOM_PROVIDER_ID] = {
            apiKey: merged.apiKey,
            endpoint: merged.endpoint,
            model: merged.model
          };
          providerId = CUSTOM_PROVIDER_ID;
        }
        merged.providers = providers;
        merged.providerId = providerId;
        const runtime = resolveProviderSettings(merged, providerId);
        merged.apiKey = runtime.apiKey;
        merged.endpoint = runtime.endpoint;
        merged.model = runtime.model;
        return merged;
      };
      saveConfig = async (config) => {
        const sanitized = {
          ...config,
          translationStyle: sanitizeTranslationStylePreset(config.translationStyle),
          translationColor: sanitizeTranslationColor(config.translationColor),
          translationFontSize: sanitizeTranslationFontSize(config.translationFontSize),
          translationFontFamily: sanitizeTranslationFontFamily(config.translationFontFamily),
          translationLineHeight: sanitizeTranslationLineHeight(config.translationLineHeight),
          translationLetterSpacing: sanitizeTranslationLetterSpacing(config.translationLetterSpacing),
          floatSize: sanitizeFloatSize(config.floatSize),
          floatOpacity: sanitizeFloatOpacity(config.floatOpacity),
          customPrompt: sanitizeCustomPrompt(config.customPrompt),
          shortcuts: {
            translate: sanitizeShortcut(config.shortcuts?.translate),
            restore: sanitizeShortcut(config.shortcuts?.restore)
          }
        };
        const stored = { ...DEFAULT_CONFIG, ...sanitized };
        delete stored.apiKey;
        delete stored.endpoint;
        delete stored.model;
        await chrome.storage.local.set({ [STORAGE_KEY]: stored });
      };
      CONFIG_STORAGE_KEY = STORAGE_KEY;
      sanitizeTranslationStylePreset = (value) => typeof value === "string" && TRANSLATION_STYLE_PRESETS.includes(value) ? value : DEFAULT_CONFIG.translationStyle;
      sanitizeTranslationFontSize = (value) => {
        const parsed = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(parsed)) return DEFAULT_CONFIG.translationFontSize;
        return Math.min(TRANSLATION_FONT_SCALE_MAX, Math.max(TRANSLATION_FONT_SCALE_MIN, Math.round(parsed * 100) / 100));
      };
      sanitizeTranslationColor = (value) => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : DEFAULT_CONFIG.translationColor;
      sanitizeTranslationFontFamily = (value) => {
        if (typeof value !== "string") return "";
        const trimmed = value.trim();
        if (trimmed.length > 80) return trimmed.slice(0, 80);
        return trimmed;
      };
      TRANSLATION_LINE_HEIGHT_MAX = 2.5;
      sanitizeTranslationLineHeight = (value) => {
        if (value === null || value === void 0 || value === "") return 0;
        const parsed = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(parsed)) return 0;
        if (parsed <= 0) return 0;
        return Math.min(TRANSLATION_LINE_HEIGHT_MAX, Math.max(1, Math.round(parsed * 100) / 100));
      };
      sanitizeTranslationLetterSpacing = (value) => {
        const parsed = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(parsed)) return 0;
        return Math.min(0.3, Math.max(-0.05, Math.round(parsed * 1e3) / 1e3));
      };
      sanitizeFloatSize = (value) => {
        if (value === null || value === void 0 || value === "") return FLOAT_SIZE_DEFAULT;
        const parsed = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(parsed)) return FLOAT_SIZE_DEFAULT;
        return Math.min(FLOAT_SIZE_MAX, Math.max(FLOAT_SIZE_MIN, Math.round(parsed)));
      };
      sanitizeFloatOpacity = (value) => {
        if (value === null || value === void 0 || value === "") return FLOAT_OPACITY_DEFAULT;
        const parsed = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(parsed)) return FLOAT_OPACITY_DEFAULT;
        return Math.min(FLOAT_OPACITY_MAX, Math.max(FLOAT_OPACITY_MIN, Math.round(parsed * 100) / 100));
      };
    }
  });

  // chrome-plugin/src/entrypoints/content/translationCache.ts
  var TRANSLATION_CACHE_KEY, TTL_MS, MAX_ENTRIES, now, hashText, cacheKey, readTable, writeTable, loadTranslationCache, saveTranslationCache, clearTranslationCache;
  var init_translationCache = __esm({
    "chrome-plugin/src/entrypoints/content/translationCache.ts"() {
      "use strict";
      TRANSLATION_CACHE_KEY = "moyi-translation-cache";
      TTL_MS = 7 * 24 * 60 * 60 * 1e3;
      MAX_ENTRIES = 5e3;
      now = () => Date.now();
      hashText = (text) => {
        let hash = 5381;
        const value = text.trim();
        for (let i = 0; i < value.length; i += 1) {
          hash = (hash << 5) + hash + value.charCodeAt(i) >>> 0;
        }
        return hash.toString(36);
      };
      cacheKey = (language, text) => {
        const trimmed = text.trim();
        return `${language}:${hashText(trimmed)}:${trimmed.length}`;
      };
      readTable = async () => {
        try {
          const stored = await chrome.storage.local.get(TRANSLATION_CACHE_KEY);
          return stored[TRANSLATION_CACHE_KEY] ?? {};
        } catch {
          return {};
        }
      };
      writeTable = async (table) => {
        try {
          await chrome.storage.local.set({ [TRANSLATION_CACHE_KEY]: table });
        } catch {
        }
      };
      loadTranslationCache = async () => {
        const table = await readTable();
        const cutoff = now() - TTL_MS;
        let pruned = false;
        for (const [key, entry] of Object.entries(table)) {
          if (entry.at < cutoff || typeof entry.t !== "string") {
            delete table[key];
            pruned = true;
          }
        }
        if (pruned) await writeTable(table);
        return table;
      };
      saveTranslationCache = async (table, pairs) => {
        if (pairs.length === 0) return;
        const at = now();
        for (const pair of pairs) {
          const translation = pair.translation.trim();
          if (!translation) continue;
          table[cacheKey(pair.language, pair.text)] = { t: translation, at };
        }
        const keys = Object.keys(table);
        if (keys.length > MAX_ENTRIES) {
          const sorted = keys.map((key) => ({ key, at: table[key].at })).sort((a, b) => a.at - b.at);
          const removeCount = keys.length - MAX_ENTRIES;
          for (let i = 0; i < removeCount; i += 1) {
            delete table[sorted[i].key];
          }
        }
        await writeTable(table);
      };
      clearTranslationCache = async () => {
        try {
          await chrome.storage.local.remove(TRANSLATION_CACHE_KEY);
        } catch {
        }
      };
    }
  });

  // chrome-plugin/src/utils/shortcuts.ts
  var describeSingleKey, describeKeyEvent, formatShortcut, RESERVED, MODIFIER_SET, RESERVED_PARSED, validateShortcut, waitForKeyCombo;
  var init_shortcuts = __esm({
    "chrome-plugin/src/utils/shortcuts.ts"() {
      "use strict";
      describeSingleKey = (key) => {
        if (key.length === 1) {
          const lower = key.toLowerCase();
          if (/^[a-z0-9]$/.test(lower)) return lower.toUpperCase();
          if (key === " ") return "Space";
          return null;
        }
        if (/^F\d{1,2}$/.test(key)) return key;
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "Backspace", "Delete", "Home", "End", "PageUp", "PageDown", "Tab", "Escape"].includes(key)) return key;
        return null;
      };
      describeKeyEvent = (event) => {
        const parts = [];
        const isModifierKey = ["Control", "Meta", "Alt", "Shift"].includes(event.key);
        if (event.ctrlKey) parts.push("Control");
        if (event.metaKey) parts.push("Meta");
        if (event.altKey) parts.push("Alt");
        if (event.shiftKey) parts.push("Shift");
        if (isModifierKey) return null;
        const main = describeSingleKey(event.key);
        if (!main) return null;
        parts.push(main);
        return parts.join("+");
      };
      formatShortcut = (shortcut, isMac = false) => {
        if (!shortcut) return "\u672A\u8BBE\u7F6E";
        return shortcut.split("+").map((part) => {
          if (part === "Meta") return isMac ? "\u2318" : "Win";
          if (part === "Control") return isMac ? "\u2303" : "Ctrl";
          if (part === "Alt") return "\u2325";
          if (part === "Shift") return "\u21E7";
          if (part === "ArrowUp") return "\u2191";
          if (part === "ArrowDown") return "\u2193";
          if (part === "ArrowLeft") return "\u2190";
          if (part === "ArrowRight") return "\u2192";
          if (part === "Space") return "\u7A7A\u683C";
          if (part === "Escape") return "Esc";
          return part;
        }).join(" ");
      };
      RESERVED = [
        "Control+W",
        // 关闭标签
        "Control+Shift+W",
        // 关闭窗口
        "Control+T",
        // 新标签
        "Control+Shift+T",
        // 恢复关闭标签
        "Control+N",
        // 新窗口
        "Control+Shift+N",
        // 隐身窗口
        "Control+O",
        // 打开文件
        "Control+R",
        // 刷新
        "Control+Shift+R",
        // 强制刷新
        "Control+F5",
        // 强制刷新（历史变体）
        "Control+Z",
        // 撤销
        "Control+Y",
        // 重做
        "Control+C",
        "Control+V",
        "Control+X",
        "Control+A",
        // 剪贴板/全选
        "Control+P",
        // 打印
        "Control+S",
        // 保存页面
        "Control+F",
        // 页面查找
        "Control+K",
        "Control+L",
        "Control+E",
        // 地址栏/搜索
        "Control+H",
        // 历史
        "Control+J",
        // 下载
        "Control+Q",
        // 退出
        "Control+D",
        // 书签
        "Control+U",
        // 查看源码
        "Control+0",
        "Control+Plus",
        "Control+Minus",
        // 缩放
        "Control+Shift+J",
        "Control+Shift+I",
        // 开发者工具
        "Control+Shift+C",
        // 检查元素
        "Control+Shift+Delete",
        // 清除浏览数据
        "Control+Tab",
        "Control+PageUp",
        "Control+PageDown",
        // 切换标签
        "Alt+W",
        "Alt+F4",
        "Alt+Tab",
        "Alt+Left",
        "Alt+Right",
        // 窗口/导航
        "Alt+ArrowLeft",
        "Alt+ArrowRight",
        "F5",
        "F12",
        "F11",
        "F1",
        // 刷新/开发者工具/全屏/帮助
        "Meta+Q",
        "Meta+W",
        "Meta+T",
        "Meta+H",
        // macOS 系统保留
        "Meta+Space",
        "Meta+Tab",
        "Meta+ArrowUp",
        "Meta+ArrowDown"
      ];
      MODIFIER_SET = /* @__PURE__ */ new Set(["Control", "Meta", "Alt", "Shift"]);
      RESERVED_PARSED = RESERVED.map((combo) => {
        const parts = combo.split("+");
        return {
          mods: new Set(parts.filter((part) => MODIFIER_SET.has(part))),
          main: parts.filter((part) => !MODIFIER_SET.has(part)).join("+"),
          label: combo
        };
      });
      validateShortcut = (shortcut) => {
        const parts = shortcut.split("+");
        const mods = parts.filter((part) => MODIFIER_SET.has(part));
        const main = parts.filter((part) => !MODIFIER_SET.has(part)).join("+");
        if (mods.length === 0 || !["Control", "Meta", "Alt"].some((strong) => mods.includes(strong))) {
          return "\u8BF7\u5305\u542B Ctrl / \u2318 / Alt \u4E4B\u4E00\uFF0C\u907F\u514D\u4E0E\u6253\u5B57\u51B2\u7A81\u3002";
        }
        if (!main) return "\u7F3A\u5C11\u4E3B\u952E\u3002";
        for (const reserved of RESERVED_PARSED) {
          if (main !== reserved.main) continue;
          if (mods.length === reserved.mods.size && [...reserved.mods].every((mod) => mods.includes(mod))) {
            return `\u8BE5\u7EC4\u5408\u88AB\u6D4F\u89C8\u5668\u6216\u7CFB\u7EDF\u5FEB\u6377\u952E\u5360\u7528\uFF08${reserved.label}\uFF09\uFF0C\u8BF7\u6362\u4E00\u4E2A\u7EC4\u5408\u3002`;
          }
        }
        return null;
      };
      waitForKeyCombo = () => new Promise((resolve) => {
        const onKeyDown = (event) => {
          if (event.key === "Escape") {
            cleanup();
            resolve(null);
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const combo = describeKeyEvent(event);
          if (combo) {
            cleanup();
            resolve(combo);
          }
        };
        const cleanup = () => {
          window.removeEventListener("keydown", onKeyDown, true);
        };
        window.addEventListener("keydown", onKeyDown, true);
      });
    }
  });

  // chrome-plugin/src/entrypoints/content/floatLogo.ts
  var FLOAT_LOGO_DATA_URI;
  var init_floatLogo = __esm({
    "chrome-plugin/src/entrypoints/content/floatLogo.ts"() {
      "use strict";
      FLOAT_LOGO_DATA_URI = "data:image/png;base64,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";
    }
  });

  // chrome-plugin/src/utils/colorReadability.ts
  var DARK_BG_LUMINANCE, TARGET_CONTRAST, hexToRgb, rgbToHex, rgbToHslL, lightenRgb, darkenRgb, relativeLuminance, contrastFromLuminance, resolveReadableColor;
  var init_colorReadability = __esm({
    "chrome-plugin/src/utils/colorReadability.ts"() {
      "use strict";
      DARK_BG_LUMINANCE = 0.35;
      TARGET_CONTRAST = 4.5;
      hexToRgb = (hex) => {
        const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
        if (!match) return null;
        const value = Number.parseInt(match[1], 16);
        return {
          r: value >> 16 & 255,
          g: value >> 8 & 255,
          b: value & 255
        };
      };
      rgbToHex = (rgb) => `#${[rgb.r, rgb.g, rgb.b].map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
      rgbToHslL = (rgb) => {
        const r = rgb.r / 255;
        const g = rgb.g / 255;
        const b = rgb.b / 255;
        return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
      };
      lightenRgb = (rgb, targetL) => {
        const currentL = rgbToHslL(rgb);
        if (currentL >= targetL) return rgb;
        const t = (targetL - currentL) / (1 - currentL);
        return {
          r: rgb.r + (255 - rgb.r) * t,
          g: rgb.g + (255 - rgb.g) * t,
          b: rgb.b + (255 - rgb.b) * t
        };
      };
      darkenRgb = (rgb, targetL) => {
        const currentL = rgbToHslL(rgb);
        if (currentL <= targetL) return rgb;
        const t = (currentL - targetL) / currentL;
        return { r: rgb.r * (1 - t), g: rgb.g * (1 - t), b: rgb.b * (1 - t) };
      };
      relativeLuminance = (rgb) => {
        const channel = (value) => {
          const c = value / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
      };
      contrastFromLuminance = (lum1, lum2) => {
        const lighter = Math.max(lum1, lum2);
        const darker = Math.min(lum1, lum2);
        return (lighter + 0.05) / (darker + 0.05);
      };
      resolveReadableColor = (userColor, bgLuminance) => {
        const user = hexToRgb(userColor);
        if (!user || bgLuminance === null || bgLuminance === void 0) return userColor;
        if (contrastFromLuminance(relativeLuminance(user), bgLuminance) >= TARGET_CONTRAST) return userColor;
        const backgroundIsLight = bgLuminance >= DARK_BG_LUMINANCE;
        let adjusted = user;
        for (let attempt = 0; attempt < 8; attempt += 1) {
          adjusted = backgroundIsLight ? darkenRgb(user, Math.max(0, 0.5 - attempt * 0.06)) : lightenRgb(user, Math.min(1, 0.72 + attempt * 0.04));
          if (contrastFromLuminance(relativeLuminance(adjusted), bgLuminance) >= TARGET_CONTRAST) break;
        }
        return rgbToHex(adjusted);
      };
    }
  });

  // chrome-plugin/src/translation-core/typography.ts
  var NORMAL_LINE_HEIGHT_RATIO, MIN_TRANSLATION_LINE_HEIGHT, GAP_RATIO, GAP_MIN_PX, GAP_MAX_PX, toNumber, resolveBackgroundLuminance, captureElementTypography, computeTranslationTypography, toTranslationStyle;
  var init_typography = __esm({
    "chrome-plugin/src/translation-core/typography.ts"() {
      "use strict";
      init_colorReadability();
      NORMAL_LINE_HEIGHT_RATIO = 1.2;
      MIN_TRANSLATION_LINE_HEIGHT = 1.3;
      GAP_RATIO = 0.25;
      GAP_MIN_PX = 3;
      GAP_MAX_PX = 10;
      toNumber = (value, fallback) => {
        if (!value) return fallback;
        const parsed = Number.parseFloat(value);
        return Number.isFinite(parsed) ? parsed : fallback;
      };
      resolveBackgroundLuminance = (element) => {
        if (typeof getComputedStyle !== "function") return null;
        let current = element;
        while (current) {
          const color = getComputedStyle(current).backgroundColor;
          const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color);
          if (rgb) {
            const alphaMatch = /rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/i.exec(color);
            const alpha = alphaMatch ? Number(alphaMatch[1]) : 1;
            if (alpha > 0) {
              const value = { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) };
              return relativeLuminance(value);
            }
          }
          current = current.parentElement;
        }
        return null;
      };
      captureElementTypography = (element) => {
        const style = typeof getComputedStyle === "function" ? getComputedStyle(element) : null;
        const fontSizePx = toNumber(style?.fontSize ?? null, 16);
        const rawLineHeight = style?.lineHeight ?? "";
        let lineHeightRatio = NORMAL_LINE_HEIGHT_RATIO;
        if (rawLineHeight && rawLineHeight !== "normal") {
          if (rawLineHeight.endsWith("px")) {
            const lineHeightPx = toNumber(rawLineHeight, fontSizePx);
            if (lineHeightPx > 0) lineHeightRatio = lineHeightPx / fontSizePx;
          } else {
            const ratio = toNumber(rawLineHeight, NORMAL_LINE_HEIGHT_RATIO);
            if (ratio > 0) lineHeightRatio = ratio;
          }
        }
        return {
          fontSizePx,
          lineHeightRatio,
          fontFamily: style?.fontFamily ?? "",
          fontWeight: style?.fontWeight ?? "",
          fontStyle: style?.fontStyle ?? "",
          letterSpacing: style?.letterSpacing ?? "",
          wordSpacing: style?.wordSpacing ?? "",
          whiteSpace: style?.whiteSpace ?? "",
          wordBreak: style?.wordBreak ?? "",
          writingMode: style?.writingMode ?? "",
          direction: style?.direction ?? "",
          textAlign: style?.textAlign ?? "",
          bgLuminance: resolveBackgroundLuminance(element)
        };
      };
      computeTranslationTypography = (snapshot, fontScale) => {
        const fontSizePx = Math.round(snapshot.fontSizePx * fontScale * 100) / 100;
        const lineHeightPx = Math.round(fontSizePx * Math.max(snapshot.lineHeightRatio, MIN_TRANSLATION_LINE_HEIGHT) * 100) / 100;
        const sourceLineHeightPx = Math.round(snapshot.fontSizePx * snapshot.lineHeightRatio * 100) / 100;
        const gapPx = Math.round(Math.min(GAP_MAX_PX, Math.max(GAP_MIN_PX, sourceLineHeightPx * GAP_RATIO)) * 100) / 100;
        return { fontSizePx, lineHeightPx, gapPx };
      };
      toTranslationStyle = (snapshot) => {
        const style = {};
        if (snapshot.fontFamily) style.fontFamily = snapshot.fontFamily;
        if (snapshot.fontWeight) style.fontWeight = snapshot.fontWeight;
        if (snapshot.fontStyle) style.fontStyle = snapshot.fontStyle;
        if (snapshot.letterSpacing) style.letterSpacing = snapshot.letterSpacing;
        if (snapshot.wordSpacing) style.wordSpacing = snapshot.wordSpacing;
        if (snapshot.whiteSpace) style.whiteSpace = snapshot.whiteSpace;
        if (snapshot.wordBreak) style.wordBreak = snapshot.wordBreak;
        if (snapshot.writingMode) style.writingMode = snapshot.writingMode;
        if (snapshot.direction) style.direction = snapshot.direction;
        if (snapshot.textAlign) style.textAlign = snapshot.textAlign;
        return style;
      };
    }
  });

  // chrome-plugin/src/entrypoints/content/translationState.ts
  var states, activeElements, getTranslationState, beginTranslation, updateTranslationState, removeTranslationState, getActiveElements;
  var init_translationState = __esm({
    "chrome-plugin/src/entrypoints/content/translationState.ts"() {
      "use strict";
      states = /* @__PURE__ */ new WeakMap();
      activeElements = /* @__PURE__ */ new Set();
      getTranslationState = (element) => states.get(element);
      beginTranslation = (element, sourceText, typography) => {
        const previous = states.get(element);
        const state2 = {
          generation: (previous?.generation ?? 0) + 1,
          phase: "loading",
          sourceText,
          typography,
          // 保留旧 attempt 已插入的节点引用，新渲染可先清理再挂载
          translatedNode: previous?.translatedNode,
          errorNode: previous?.errorNode,
          originalWrapper: previous?.originalWrapper
        };
        states.set(element, state2);
        activeElements.add(element);
        return state2;
      };
      updateTranslationState = (element, patch) => {
        const state2 = states.get(element);
        if (!state2) return void 0;
        Object.assign(state2, patch);
        return state2;
      };
      removeTranslationState = (element) => {
        states.delete(element);
        activeElements.delete(element);
      };
      getActiveElements = () => [...activeElements];
    }
  });

  // chrome-plugin/src/entrypoints/content/translationRenderer.ts
  var TRANSLATION_CLASS, ERROR_CLASS, ORIGINAL_WRAPPER_CLASS, STYLE_ELEMENT_ID, DEFAULT_TRANSLATION_THEME, toTranslationTheme, isReplacePreset, buildMarkerRules, buildTranslationCss, activeTheme, SAFE_WHITE_SPACE, buildTranslationInlineStyle, applyInlineStyleMap, refreshTranslationNodeStyle, refreshActiveTranslationStyles, wrapOriginal, unwrapOriginal, reconcileReplaceMode, applyTranslationStyles, ensureStyles, createTranslationNode, applyTranslationNode, renderTranslation, renderPartialTranslation, renderTranslationError, restoreTranslation;
  var init_translationRenderer = __esm({
    "chrome-plugin/src/entrypoints/content/translationRenderer.ts"() {
      "use strict";
      init_config();
      init_typography();
      init_colorReadability();
      init_translationState();
      TRANSLATION_CLASS = "personal-translator-translation";
      ERROR_CLASS = "personal-translator-error";
      ORIGINAL_WRAPPER_CLASS = "personal-translator-original";
      STYLE_ELEMENT_ID = "personal-translator-styles";
      DEFAULT_TRANSLATION_THEME = {
        preset: "ink-line",
        color: "#3f4a56",
        fontScale: 0.92,
        fontFamily: "",
        lineHeight: 0,
        letterSpacing: 0
      };
      toTranslationTheme = (config) => ({
        preset: sanitizeTranslationStylePreset(config.translationStyle),
        color: sanitizeTranslationColor(config.translationColor),
        fontScale: sanitizeTranslationFontSize(config.translationFontSize),
        fontFamily: sanitizeTranslationFontFamily(config.translationFontFamily),
        lineHeight: sanitizeTranslationLineHeight(config.translationLineHeight),
        letterSpacing: sanitizeTranslationLetterSpacing(config.translationLetterSpacing)
      });
      isReplacePreset = (preset) => preset === "replace";
      buildMarkerRules = (preset) => {
        switch (preset) {
          case "ink-line":
            return "border-inline-start: 2px solid rgba(176, 58, 46, 0.3); padding-inline-start: 0.6em;";
          case "jade-line":
            return "border-inline-start: 2px solid rgba(63, 74, 86, 0.35); padding-inline-start: 0.6em;";
          case "underline":
            return "border-block-end: 1px dashed rgba(103, 135, 116, 0.55); padding-block-end: 0.15em;";
          case "highlight":
            return "background: rgba(189, 216, 228, 0.9); border-radius: 2px; padding-inline: 0.55em; padding-block: 0.2em;";
          default:
            return "";
        }
      };
      buildTranslationCss = (theme) => `
  @keyframes personal-translator-fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  .${TRANSLATION_CLASS} {
    display: block;
    color: ${theme.color};
    box-sizing: border-box;
    /* \u79FB\u52A8\u7AEF WebView \u7684\u5B57\u4F53\u81EA\u52A8\u653E\u5927\uFF08text autosizing / font boosting\uFF09\u4F1A\u628A\u8BD1\u6587\u5757
       \u5B57\u53F7\u81A8\u80C0\uFF0C\u4E0E\u663E\u5F0F\u6392\u7248\u5951\u7EA6\u51B2\u7A81\u5BFC\u81F4\u884C\u91CD\u53E0\uFF1B\u5728\u5B50\u6811\u5185\u6574\u4F53\u7981\u7528\u4EE5\u4FDD\u51E0\u4F55\u53EF\u63A7 */
    -webkit-text-size-adjust: none;
    text-size-adjust: none;
    ${buildMarkerRules(theme.preset)}
    animation: personal-translator-fade-in 0.24s ease-out;
  }
  .${ORIGINAL_WRAPPER_CLASS} {
    display: none;
  }
  .${ERROR_CLASS} {
    display: block;
    margin-block-start: 0.35em;
    color: #b23b31;
    font-size: 0.85em;
  }
  @media (prefers-reduced-motion: reduce) {
    .${TRANSLATION_CLASS}, .${ERROR_CLASS} { animation: none; }
  }
`;
      activeTheme = { ...DEFAULT_TRANSLATION_THEME };
      SAFE_WHITE_SPACE = /* @__PURE__ */ new Set(["pre", "pre-wrap"]);
      buildTranslationInlineStyle = (snapshot, fontScale, color) => {
        const { fontSizePx, gapPx } = computeTranslationTypography(snapshot, fontScale);
        const derived = toTranslationStyle(snapshot);
        const resolvedColor = resolveReadableColor(color, snapshot.bgLuminance);
        const lineHeightRatio = activeTheme.lineHeight > 0 ? activeTheme.lineHeight : Math.max(snapshot.lineHeightRatio, MIN_TRANSLATION_LINE_HEIGHT);
        const styles = {
          "font-size": `${fontSizePx}px`,
          "line-height": String(Math.round(lineHeightRatio * 100) / 100),
          color: resolvedColor,
          "text-indent": "0",
          "overflow-wrap": "anywhere"
        };
        if (!isReplacePreset(activeTheme.preset)) {
          styles["margin-block-start"] = `${gapPx}px`;
        }
        for (const [property, value] of Object.entries(derived)) {
          if (property === "fontFamily") continue;
          if (property === "letterSpacing" && activeTheme.letterSpacing !== 0) continue;
          if (property === "whiteSpace") {
            styles["white-space"] = SAFE_WHITE_SPACE.has(value) ? "pre-wrap" : "normal";
            continue;
          }
          styles[property] = value;
        }
        const fontStack = activeTheme.fontFamily.trim() || derived.fontFamily;
        if (fontStack) styles["font-family"] = fontStack;
        if (activeTheme.letterSpacing !== 0) {
          styles["letter-spacing"] = `${activeTheme.letterSpacing}em`;
        }
        return styles;
      };
      applyInlineStyleMap = (element, styles) => {
        element.style.cssText = "";
        for (const [property, value] of Object.entries(styles)) {
          element.style.setProperty(property, value);
        }
      };
      refreshTranslationNodeStyle = (element) => {
        const state2 = getTranslationState(element);
        if (!state2?.translatedNode || !state2.translatedNode.isConnected) return;
        applyInlineStyleMap(
          state2.translatedNode,
          buildTranslationInlineStyle(
            state2.typography,
            activeTheme.fontScale,
            activeTheme.color
          )
        );
      };
      refreshActiveTranslationStyles = () => {
        for (const element of getActiveElements()) refreshTranslationNodeStyle(element);
      };
      wrapOriginal = (element) => {
        const state2 = getTranslationState(element);
        if (!state2?.originalWrapper?.isConnected) {
          const wrapper = document.createElement("span");
          wrapper.className = ORIGINAL_WRAPPER_CLASS;
          wrapper.dataset.personalTranslatorOwned = "true";
          while (element.firstChild && element.firstChild !== state2?.translatedNode) {
            wrapper.appendChild(element.firstChild);
          }
          element.appendChild(wrapper);
          updateTranslationState(element, { originalWrapper: wrapper });
        }
      };
      unwrapOriginal = (element) => {
        const state2 = getTranslationState(element);
        const wrapper = state2?.originalWrapper;
        if (!wrapper || !wrapper.isConnected) return;
        const children = Array.from(wrapper.childNodes);
        wrapper.remove();
        const reference = state2?.translatedNode?.isConnected ? state2.translatedNode : null;
        for (const child of children) element.insertBefore(child, reference);
        updateTranslationState(element, { originalWrapper: void 0 });
      };
      reconcileReplaceMode = () => {
        const isReplace = isReplacePreset(activeTheme.preset);
        for (const element of getActiveElements()) {
          const state2 = getTranslationState(element);
          if (!state2) continue;
          const hasWrapper = Boolean(state2.originalWrapper?.isConnected);
          if (isReplace && !hasWrapper && state2.translatedNode?.isConnected) {
            wrapOriginal(element);
          } else if (!isReplace && hasWrapper) {
            unwrapOriginal(element);
          }
        }
      };
      applyTranslationStyles = (theme) => {
        const css = buildTranslationCss(theme);
        let styleElement = document.getElementById(STYLE_ELEMENT_ID);
        if (!styleElement) {
          styleElement = document.createElement("style");
          styleElement.id = STYLE_ELEMENT_ID;
          (document.head || document.documentElement).appendChild(styleElement);
        }
        if (styleElement.textContent !== css) {
          styleElement.textContent = css;
        }
        activeTheme = theme;
        refreshActiveTranslationStyles();
        reconcileReplaceMode();
      };
      ensureStyles = () => {
        if (document.getElementById(STYLE_ELEMENT_ID)) return;
        applyTranslationStyles(activeTheme);
      };
      createTranslationNode = () => {
        const node = document.createElement("span");
        node.className = TRANSLATION_CLASS;
        node.dataset.personalTranslatorOwned = "true";
        return node;
      };
      applyTranslationNode = (element, node, snapshot, generation) => {
        const state2 = getTranslationState(element);
        if (!state2 || state2.generation !== generation || !element.isConnected) return false;
        ensureStyles();
        state2.errorNode?.remove();
        state2.translatedNode?.remove();
        if (isReplacePreset(activeTheme.preset)) wrapOriginal(element);
        applyInlineStyleMap(node, buildTranslationInlineStyle(snapshot, activeTheme.fontScale, activeTheme.color));
        element.appendChild(node);
        updateTranslationState(element, { translatedNode: node, typography: snapshot });
        return true;
      };
      renderTranslation = (element, translation, generation, snapshot) => {
        const state2 = getTranslationState(element);
        if (!state2 || state2.generation !== generation || !element.isConnected) return false;
        const typography = snapshot ?? state2.typography;
        const node = createTranslationNode();
        node.lang = "zh-CN";
        node.textContent = translation;
        return applyTranslationNode(element, node, typography, generation);
      };
      renderPartialTranslation = (element, partialText, generation, snapshot) => {
        const state2 = getTranslationState(element);
        if (!state2 || state2.generation !== generation || !element.isConnected) return false;
        const typography = snapshot ?? state2.typography;
        if (state2.translatedNode && state2.translatedNode.isConnected) {
          applyInlineStyleMap(state2.translatedNode, buildTranslationInlineStyle(typography, activeTheme.fontScale, activeTheme.color));
          state2.translatedNode.textContent = partialText;
          updateTranslationState(element, { typography });
          return true;
        }
        const node = createTranslationNode();
        node.lang = "zh-CN";
        node.textContent = partialText;
        return applyTranslationNode(element, node, typography, generation);
      };
      renderTranslationError = (element, message, generation) => {
        const state2 = getTranslationState(element);
        if (!state2 || state2.generation !== generation || !element.isConnected) return false;
        ensureStyles();
        state2.translatedNode?.remove();
        unwrapOriginal(element);
        const errorNode = document.createElement("span");
        errorNode.className = ERROR_CLASS;
        errorNode.dataset.personalTranslatorOwned = "true";
        errorNode.style.color = resolveReadableColor("#b23b31", state2.typography.bgLuminance);
        errorNode.textContent = `\u7FFB\u8BD1\u5931\u8D25\uFF1A${message}`;
        element.appendChild(errorNode);
        updateTranslationState(element, { phase: "error", errorNode });
        return true;
      };
      restoreTranslation = (element) => {
        const state2 = getTranslationState(element);
        if (!state2) return;
        unwrapOriginal(element);
        state2.translatedNode?.remove();
        state2.errorNode?.remove();
        removeTranslationState(element);
      };
    }
  });

  // userscript/src/settingsPanel.ts
  var settingsPanel_exports = {};
  __export(settingsPanel_exports, {
    SETTINGS_HOST_ID: () => SETTINGS_HOST_ID,
    closeSettingsPanel: () => closeSettingsPanel,
    isPanelOpen: () => isPanelOpen,
    openSettingsPanel: () => openSettingsPanel
  });
  var SETTINGS_HOST_ID, SUPPORTED_LANGUAGES, STYLE_PRESET_LABELS, COLOR_SWATCHES, FONT_PRESETS, el, host, shadowRoot, activeTab, PANEL_CSS, buildProviderLogo, state, setStatus, sendBusMessage, renderServiceTab, renderTranslateTab, renderStyleTab, renderShortcutsTab, renderDataTab, TAB_DEFS, rerender, reloadAndRerender, loggerWarn, rgbHex, isPanelOpen, openSettingsPanel, escToClose, closeSettingsPanel;
  var init_settingsPanel = __esm({
    "userscript/src/settingsPanel.ts"() {
      "use strict";
      init_config();
      init_prompts();
      init_shortcuts();
      init_translationCache();
      init_floatLogo();
      init_colorReadability();
      init_typography();
      init_translationRenderer();
      init_providers();
      SETTINGS_HOST_ID = "moyi-settings-host";
      SUPPORTED_LANGUAGES = ["\u7B80\u4F53\u4E2D\u6587", "\u7E41\u9AD4\u4E2D\u6587", "English", "\u65E5\u672C\u8A9E", "\uD55C\uAD6D\uC5B4"];
      STYLE_PRESET_LABELS = {
        "ink-line": "\u6731\u7802\u754C\u7EBF",
        "jade-line": "\u9EDB\u9752\u754C\u7EBF",
        underline: "\u7AF9\u9752\u4E0B\u5212",
        highlight: "\u6708\u767D\u9AD8\u4EAE",
        plain: "\u65E0\u6807\u8BB0",
        replace: "\u76F4\u63A5\u66FF\u6362"
      };
      COLOR_SWATCHES = [
        { value: "#3f4a56", label: "\u9ED8\u8BA4\u58A8\u7070" },
        { value: "#17171a", label: "\u58A8\u9ED1" },
        { value: "#2c3e6b", label: "\u9EDB\u9752" },
        { value: "#a33a2b", label: "\u6731\u7802" },
        { value: "#3f7a52", label: "\u7AF9\u9752" }
      ];
      FONT_PRESETS = [
        { value: "", label: "\u8DDF\u968F\u539F\u6587" },
        { value: "'Source Han Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif", label: "\u9ED1\u4F53\uFF08\u81EA\u52A8\u5339\u914D\u7CFB\u7EDF\uFF09" },
        { value: "'Songti SC', 'STSong', 'SimSun', 'Noto Serif CJK SC', serif", label: "\u5B8B\u4F53\uFF08\u886C\u7EBF\uFF09" },
        { value: "'Kaiti SC', 'KaiTi', 'STKaiti', serif", label: "\u6977\u4F53" },
        { value: "'FangSong', 'STFangsong', serif", label: "\u4EFF\u5B8B" },
        { value: "'DengXian', serif", label: "\u7B49\u7EBF" },
        { value: "ui-monospace, 'SFMono-Regular', Consolas, monospace", label: "\u7B49\u5BBD\uFF08\u4EE3\u7801\u98CE\uFF09" }
      ];
      el = (tag, attrs = {}, ...children) => {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(attrs)) {
          if (value === false || value === void 0) continue;
          if (key === "class") node.className = String(value);
          else if (key === "text") node.textContent = String(value);
          else if (typeof value === "boolean") node.checked = value;
          else node.setAttribute(key, String(value));
        }
        for (const child of children) {
          if (child === null || child === void 0) continue;
          node.append(child instanceof Node ? child : document.createTextNode(child));
        }
        return node;
      };
      host = null;
      shadowRoot = null;
      activeTab = "service";
      PANEL_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif; }
  /* \u8BBE\u8BA1 token\uFF1A\u4E0E\u6269\u5C55\u7AEF styles/tokens.css \u540C\u6E90\uFF08Apple \u7CFB\u7EDF\u84DD accent + \u7070\u9636 + \u5706\u89D2\u523B\u5EA6 + \u52A8\u6548\uFF09\u3002
     \u6CB9\u7334\u7AEF\u65E0\u6784\u5EFA\u671F CSS \u6CE8\u5165\uFF0C\u6545\u5728\u6B64\u955C\u50CF\u540C\u4E00\u7EC4\u53D6\u503C\uFF1B\u6539\u4E00\u5904\u5FC5\u987B\u540C\u6B65\u53E6\u4E00\u5904\u3002 */
  :host {
    --bg-page: #f5f5f7; --card: #ffffff; --surface-2: #f2f2f4; --surface-3: #e8e8ed;
    --text: #1d1d1f; --text-2: #515154; --text-3: #6e6e73; --text-disabled: #aeaeb2;
    --border: #d2d2d7; --border-hover: #b4b4bb;
    /* \u7ED3\u6784\u5206\u9694\u7EBF\u6BD4\u63A7\u4EF6\u63CF\u8FB9\u66F4\u6D45\uFF1A\u540C\u4E00\u8272\u8C03\u4F1A\u8BA9\u9876\u90E8/\u533A\u5757\u4E4B\u95F4\u663E\u5F97\u810F\uFF08\u4E0E tokens.css \u7684 separator \u540C\u6E90\uFF09 */
    --separator: rgba(0,0,0,0.1);
    --accent: #007aff; --accent-hover: #0071e3; --accent-soft: rgba(0,122,255,0.1);
    --green: #1f7a4d; --danger: #b23b31;
    --radius-sm: 8px; --radius-md: 12px; --radius-lg: 16px; --radius-xl: 20px;
    --shadow-sm: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
    --shadow-md: 0 4px 16px rgba(0,0,0,0.08);
    --shadow-lg: 0 12px 36px rgba(0,0,0,0.14);
    --focus-ring: 0 0 0 3px rgba(0,122,255,0.3);
    --font-display: 'LXGW WenKai', 'LXGW WenKai GB', 'Kaiti SC', 'STKaiti', 'KaiTi', 'Noto Serif SC', 'Source Han Serif SC', serif;
    --transition: all 200ms cubic-bezier(0.4, 0, 0.2, 1);
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --bg-page: #1c1c1e; --card: #2c2c2e; --surface-2: #3a3a3c; --surface-3: #48484a;
      --text: #f5f5f7; --text-2: #c7c7cc; --text-3: #a1a1a6; --text-disabled: #636366;
      --border: rgba(255,255,255,0.16); --border-hover: rgba(255,255,255,0.3);
      --separator: rgba(255,255,255,0.12);
      --accent: #0a84ff; --accent-hover: #3a9bff; --accent-soft: rgba(10,132,255,0.18);
      --green: #30d158; --danger: #ff6961;
      --shadow-sm: 0 1px 3px rgba(0,0,0,0.4); --shadow-md: 0 4px 16px rgba(0,0,0,0.45);
      --shadow-lg: 0 12px 36px rgba(0,0,0,0.5);
      --focus-ring: 0 0 0 3px rgba(10,132,255,0.4);
    }
  }
  /* \u51CF\u5F31\u52A8\u6001\u6548\u679C\uFF1Ashadow \u5185\u90E8\u6837\u5F0F\u8868\u591F\u4E0D\u5230\u9875\u9762\u7EA7\u5168\u5C40\u515C\u5E95\uFF0C\u8FD9\u91CC\u81EA\u884C\u5173\u505C */
  @media (prefers-reduced-motion: reduce) {
    .overlay *, .overlay *::before, .overlay *::after { transition: none !important; animation: none !important; }
  }
  .overlay {
    position: fixed; inset: 0; z-index: 2147483000;
    background: rgba(15, 18, 22, 0.45);
    backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center;
    padding: 16px;
  }
  .panel {
    width: 560px; max-width: 100%; max-height: min(84vh, 720px);
    background: var(--card); color: var(--text);
    border-radius: var(--radius-xl, 20px); overflow: hidden;
    display: flex; flex-direction: column;
    box-shadow: var(--shadow-lg, 0 8px 30px rgba(0,0,0,0.08));
  }
  /* \u6807\u9898\u680F\u4E0D\u753B\u5E95\u8FB9\u6846\uFF1A\u6807\u7B7E\u680F\u4E0B\u6CBF\u5DF2\u662F\u552F\u4E00\u5206\u9694\u7EBF\uFF0C\u4E24\u9053\u7EBF\u53E0\u52A0\u4F1A\u5728\u9876\u90E8\u5F62\u6210\u53CC\u6A2A\u7EBF */
  header.head {
    display: flex; align-items: center; gap: 10px;
    padding: 14px 18px 10px;
  }
  .logo { width: 26px; height: 26px; border-radius: 50%; display: block; flex: none;
    user-select: none; }
  .title { font-size: 16px; font-weight: 700; flex: 1; font-family: var(--font-display); letter-spacing: .02em; }
  .close-btn { border: none; background: transparent; font-size: 20px; line-height: 1;
    cursor: pointer; color: var(--text-3); padding: 4px 8px; border-radius: var(--radius-sm); transition: var(--transition); }
  .close-btn:hover { background: var(--surface-3); color: var(--text); }
  nav.tabs { display: flex; gap: 2px; padding: 8px 12px 0; border-bottom: 1px solid var(--separator); overflow-x: auto; }
  nav.tabs button {
    border: none; background: transparent; padding: 8px 14px; font-size: 13.5px;
    color: var(--text-2); cursor: pointer; border-radius: var(--radius-sm) var(--radius-sm) 0 0;
    border-bottom: 2px solid transparent; white-space: nowrap; transition: var(--transition);
  }
  nav.tabs button:hover:not(.active) { color: var(--text); background: var(--surface-2); }
  nav.tabs button.active { color: var(--text); font-weight: 600; border-bottom-color: var(--accent); }
  main.body { padding: 16px 18px 22px; overflow-y: auto; }
  section { display: none; }
  section.active { display: block; }

  .hint { font-size: 12px; color: var(--text-3); margin: 4px 0 12px; line-height: 1.5; }
  .field { display: block; margin-block: 12px; }
  .field > span.lab { display: block; font-size: 12.5px; font-weight: 600; color: var(--text-2); margin-bottom: 6px; }
  input[type="text"], input[type="password"], select, textarea {
    width: 100%; padding: 8px 10px; font-size: 13.5px; color: var(--text);
    border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--card); outline: none; transition: var(--transition);
  }
  input:focus, select:focus, textarea:focus { border-color: var(--accent); box-shadow: var(--focus-ring); }
  textarea { min-height: 76px; resize: vertical; }
  .row { display: flex; gap: 8px; align-items: center; }
  button.act {
    border: 1px solid var(--border); background: var(--card); color: var(--text);
    padding: 7px 14px; font-size: 13px; font-weight: 600; border-radius: var(--radius-md); cursor: pointer; transition: var(--transition);
  }
  button.act:hover { border-color: var(--border-hover); background: var(--surface-2); }
  button.primary { background: var(--accent); color: #fff; border-color: var(--accent); font-weight: 600; }
  button.primary:hover { background: var(--accent-hover); transform: translateY(-1px); box-shadow: var(--shadow-md); }
  button.danger { color: var(--danger); border-color: color-mix(in srgb, var(--danger) 45%, transparent); }
  button.danger:hover { background: color-mix(in srgb, var(--danger) 8%, transparent); border-color: var(--danger); }
  button.act:disabled { opacity: 0.45; cursor: not-allowed; }
  .status { font-size: 12.5px; margin-top: 10px; min-height: 18px; line-height: 1.45; white-space: pre-wrap; }
  .status.ok { color: var(--green); }
  .status.error { color: var(--danger); }
  .status.busy { color: var(--text-3); }

  /* \u670D\u52A1\u5546 rail */
  .rail { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
  .rail-label { flex-basis: 100%; font-size: 12px; font-weight: 600; color: var(--text-3); margin-bottom: -2px; }
  .chip {
    display: inline-flex; align-items: center; gap: 6px;
    border: 1px solid var(--border); border-radius: 999px; padding: 4px 10px 4px 6px;
    background: var(--card); cursor: pointer; font-size: 12.5px; color: var(--text-2); transition: var(--transition);
  }
  .chip:hover { border-color: var(--border-hover); }
  .chip.selected { border-color: var(--accent); background: var(--surface-2); font-weight: 600; color: var(--text); }
  .plogo { width: 20px; height: 20px; border-radius: 50%; display: inline-flex; align-items: center;
    justify-content: center; color: var(--c, #666); background: rgba(0,0,0,0.04); font-size: 10px; font-weight: 700; flex: none; }
  .plogo svg { width: 13px; height: 13px; }
  .pdot { width: 8px; height: 8px; border-radius: 50%; background: var(--border-hover); flex: none; }
  .pdot.on { background: var(--green); box-shadow: 0 0 0 3px color-mix(in srgb, var(--green) 15%, transparent); animation: moyiPulse 2s ease-in-out infinite; }
  @keyframes moyiPulse { 0%,100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--green) 40%, transparent); } 50% { box-shadow: 0 0 0 6px transparent; } }
  .badge-active { font-size: 11px; color: var(--green); font-weight: 700; }

  .checkline { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-block: 12px; cursor: pointer; }

  /* \u6837\u5F0F\u533A */
  .preset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .preset-item { border: 1.5px solid var(--border); border-radius: var(--radius-md); padding: 10px 8px; text-align: center;
    cursor: pointer; font-size: 12.5px; background: var(--card); transition: var(--transition); position: relative; }
  .preset-item:hover { border-color: var(--border-hover); background: var(--surface-2); }
  .preset-item.selected { border-color: var(--accent); background: var(--surface-2); font-weight: 600; box-shadow: var(--shadow-sm); }
  .swatches { display: flex; gap: 8px; align-items: center; margin-top: 6px; }
  .swatch { width: 24px; height: 24px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0; transition: var(--transition); }
  .swatch:hover { transform: scale(1.15); }
  .swatch[aria-pressed="true"] { border-color: var(--accent); box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--accent); }
  input[type="color"] { width: 40px; height: 28px; padding: 2px; border: 1px solid var(--border); border-radius: 6px; background: var(--card); }
  input[type="range"] { width: 100%; accent-color: var(--accent); }
  .slider-row { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 10px; }
  .slider-val { font-size: 12.5px; color: var(--text-2); min-width: 72px; text-align: right; }
  .preview-box { border: 1.5px solid var(--border); border-radius: var(--radius-md); padding: 12px 14px; margin-top: 14px; background: var(--surface-2); }
  .preview-tag { font-size: 11px; color: var(--text-3); letter-spacing: 0.08em; margin-bottom: 8px; }
  .kv { display: flex; justify-content: space-between; align-items: center; gap: 10px; }

  .radio-line { display: flex; gap: 14px; flex-wrap: wrap; margin-block: 6px; }
  .radio-line label { display: inline-flex; gap: 6px; align-items: center; font-size: 13px; cursor: pointer; }
  .charcount { font-size: 11.5px; color: var(--text-3); text-align: right; margin-top: 3px; }
  hr.sep { border: none; border-top: 1px solid var(--separator); margin: 16px 0; }
`;
      buildProviderLogo = (meta) => {
        const logo = el("span", { class: "plogo" });
        logo.style.setProperty("--c", meta.color);
        if (meta.logoSvg) {
          logo.innerHTML = meta.logoSvg;
          return logo;
        }
        if (meta.svgPath) {
          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          svg.setAttribute("viewBox", "0 0 24 24");
          svg.setAttribute("fill", "currentColor");
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", meta.svgPath);
          if (meta.svgPathFillRule) path.setAttribute("fill-rule", meta.svgPathFillRule);
          svg.appendChild(path);
          logo.appendChild(svg);
          return logo;
        }
        logo.textContent = meta.mark;
        return logo;
      };
      state = null;
      setStatus = (box, message, tone = "") => {
        box.textContent = message;
        box.className = `status${tone ? ` ${tone}` : ""}`;
      };
      sendBusMessage = async (message) => {
        const runtime = window.chrome?.runtime;
        if (!runtime?.sendMessage) throw new Error("\u6D88\u606F\u603B\u7EBF\u672A\u5C31\u7EEA\u3002");
        return runtime.sendMessage(message);
      };
      renderServiceTab = (container) => {
        if (!state) return;
        const { config } = state;
        const statusBox = el("div", { class: "status" });
        const selectedId = state.selectedProviderId;
        const meta = getProviderMeta(selectedId);
        const isDeepl = isDeeplProviderId(selectedId);
        const isMt = isMtProviderId(selectedId);
        const isTencent = selectedId === "tencent";
        const isMicrosoft = selectedId === "microsoft";
        const isGoogle = selectedId === "google";
        const isNoKeyMt = isNoKeyMtProviderId(selectedId);
        const runtime = resolveProviderSettings(config, selectedId);
        const rail = el("div", { class: "rail" });
        const renderChip = (id) => {
          const pm = getProviderMeta(id);
          const chip = el("button", { class: `chip${id === selectedId ? " selected" : ""}`, type: "button" });
          chip.append(
            buildProviderLogo(pm),
            el("span", { text: getProviderDisplayName(config.providers, id) })
          );
          if (config.providerId === id) chip.append(el("span", { class: "pdot on", title: "\u4F7F\u7528\u4E2D" }));
          chip.addEventListener("click", () => {
            state.selectedProviderId = id;
            state.savedApiKey = state.config.providers[id]?.apiKey ?? "";
            state.savedApiSecret = state.config.providers[id]?.apiSecret ?? "";
            rerender();
          });
          rail.append(chip);
        };
        const renderGroup = (label, ids) => {
          rail.append(el("span", { class: "rail-label", text: label }));
          ids.forEach(renderChip);
        };
        renderGroup("\u673A\u5668\u7FFB\u8BD1", BUILT_IN_PROVIDERS.filter((p) => p.kind === "mt").map((p) => p.id));
        renderGroup("\u5185\u7F6E\u670D\u52A1\u5546", BUILT_IN_PROVIDERS.filter((p) => p.kind !== "mt").map((p) => p.id));
        renderGroup("\u81EA\u5B9A\u4E49\u670D\u52A1\u5546", getCustomProviderIds(config.providers));
        const addChip = el("button", { class: "chip", type: "button", title: "\u6DFB\u52A0\u81EA\u5B9A\u4E49\u670D\u52A1\u5546" });
        addChip.append(el("span", { text: "\uFF0B \u81EA\u5B9A\u4E49" }));
        addChip.addEventListener("click", () => {
          state.selectedProviderId = createCustomProviderId();
          rerender();
        });
        rail.append(addChip);
        const endpointInput = el("input", { type: "text", value: runtime.endpoint ?? "", placeholder: "https://api.example.com/v1" });
        const keyInput = el("input", { type: "password", placeholder: runtime.apiKey.trim() ? "\u5DF2\u4FDD\u5B58\uFF08\u7559\u7A7A\u4FDD\u6301\u4E0D\u53D8\uFF0C\u8F93\u5165\u65B0\u503C\u4EE5\u66FF\u6362\uFF09" : "sk-\u2026" });
        const modelInput = el("input", { type: "text", value: runtime.model ?? "", placeholder: "gpt-4o-mini" });
        const secretKeyInput = el("input", { type: "password", placeholder: runtime.apiSecret.trim() ? "\u5DF2\u4FDD\u5B58\uFF08\u7559\u7A7A\u4FDD\u6301\u4E0D\u53D8\uFF0C\u8F93\u5165\u65B0\u503C\u4EE5\u66FF\u6362\uFF09" : "SecretKey" });
        const regionInput = el("input", { type: "text", value: runtime.region || "ap-guangzhou", placeholder: "ap-guangzhou" });
        const effectiveApiKey = () => keyInput.value.trim() || state.savedApiKey;
        const effectiveApiSecret = () => secretKeyInput.value.trim() || state.savedApiSecret;
        const configuredNow = () => isProviderConfigured({ apiKey: effectiveApiKey(), apiSecret: effectiveApiSecret(), endpoint: endpointInput.value, model: modelInput.value }, selectedId);
        const configuredBadge = el("span", {});
        const refreshBadge = () => {
          const ok = configuredNow();
          configuredBadge.textContent = ok ? isMt ? "\u5DF2\u914D\u7F6E" : `\u5DF2\u914D\u7F6E\uFF1A${modelInput.value.trim()}` : "\u672A\u914D\u7F6E";
          configuredBadge.className = ok ? "badge-active" : "hint";
        };
        [endpointInput, keyInput, modelInput, secretKeyInput, regionInput].forEach((input) => input.addEventListener("input", refreshBadge));
        const nameFieldWrap = el("div");
        let nameInput = null;
        if (isCustomProviderId(selectedId)) {
          nameInput = el("input", { type: "text", maxlength: "24", value: config.providers[selectedId]?.name ?? "", placeholder: "\u81EA\u5B9A\u4E49\u670D\u52A1\u5546\u540D\u79F0" });
          nameFieldWrap.append(el("label", { class: "field" }, el("span", { class: "lab", text: "\u670D\u52A1\u5546\u540D\u79F0" }), nameInput));
        }
        const deeplPlanWrap = el("div");
        if (isDeepl) {
          const planSelect = el("select");
          for (const [value, label] of [
            ["https://api-free.deepl.com/v2", "DeepL \u514D\u8D39\u7248\uFF08api-free.deepl.com\uFF09"],
            ["https://api.deepl.com/v2", "DeepL \u4E13\u4E1A\u7248\uFF08api.deepl.com\uFF09"]
          ]) {
            planSelect.append(new Option(label, value));
          }
          planSelect.value = endpointInput.value.includes("api.deepl.com") && !endpointInput.value.includes("api-free") ? "https://api.deepl.com/v2" : "https://api-free.deepl.com/v2";
          planSelect.addEventListener("change", () => {
            endpointInput.value = planSelect.value;
            refreshBadge();
          });
          deeplPlanWrap.append(el("label", { class: "field" }, el("span", { class: "lab", text: "\u63A5\u53E3\u5957\u9910" }), planSelect));
        }
        const tencentWrap = el("div");
        if (isTencent) {
          tencentWrap.append(
            el("label", { class: "field" }, el("span", { class: "lab", text: "SecretKey\uFF08API \u5BC6\u94A5\uFF09" }), secretKeyInput),
            el("label", { class: "field" }, el("span", { class: "lab", text: "\u5730\u57DF\uFF08Region\uFF09" }), regionInput),
            el("p", { class: "hint", text: "\u817E\u8BAF\u7FFB\u8BD1\u7528 SecretId + SecretKey \u53CC\u5BC6\u94A5\uFF1ASecretId \u586B\u5728\u8868\u5355\u4E0A\u65B9\u7684\u300CSecretId\u300D\u5B57\u6BB5\u3002\u5BC6\u94A5\u5728\u817E\u8BAF\u4E91\u63A7\u5236\u53F0\u300CAPI \u5BC6\u94A5\u7BA1\u7406\u300D\u7533\u8BF7\uFF0C\u5E76\u5728\u673A\u5668\u7FFB\u8BD1\u63A7\u5236\u53F0\u5F00\u901A\u670D\u52A1\uFF1B\u57FA\u7840\u7FFB\u8BD1\u6BCF\u6708\u6709\u514D\u8D39\u989D\u5EA6\uFF0C\u8D85\u51FA\u6309\u5B57\u7B26\u8BA1\u8D39\u3002" })
          );
        }
        const microsoftHint = el("p", {
          class: "hint",
          text: "\u5FAE\u8F6F\u7FFB\u8BD1\u4F7F\u7528 Edge \u5185\u7F6E\u7684\u7F51\u9875\u7FFB\u8BD1\u7AEF\u70B9\uFF1A\u65E0\u9700\u5BC6\u94A5\u4E0E\u63A5\u53E3\u5730\u5740\uFF0C\u76F4\u63A5\u70B9\u300C\u6D4B\u8BD5\u8FDE\u63A5\u300D\u5373\u53EF\u9A8C\u8BC1\u3002\u8BE5\u7AEF\u70B9\u4E3A\u672A\u516C\u5F00\u7684\u5728\u7EBF\u670D\u52A1\uFF08\u975E Microsoft \u5546\u4E1A SLA\uFF09\uFF0C\u6587\u672C\u4F1A\u53D1\u9001\u5230\u5FAE\u8F6F\u670D\u52A1\u5668\u3002"
        });
        const googleHint = el("p", {
          class: "hint",
          text: "\u8C37\u6B4C\u7FFB\u8BD1\u4F7F\u7528 Google \u7FFB\u8BD1\u670D\u52A1\u7AEF\u70B9\uFF1A\u65E0\u9700\u5BC6\u94A5\u4E0E\u63A5\u53E3\u5730\u5740\uFF0C\u76F4\u63A5\u70B9\u300C\u6D4B\u8BD5\u8FDE\u63A5\u300D\u5373\u53EF\u9A8C\u8BC1\u3002\u8BE5\u7AEF\u70B9\u4E3A\u672A\u516C\u5F00\u7684\u5728\u7EBF\u670D\u52A1\uFF08\u975E Google \u5546\u4E1A SLA\uFF09\uFF0C\u6587\u672C\u4F1A\u53D1\u9001\u5230 Google \u670D\u52A1\u5668\uFF1BGoogle \u670D\u52A1\u5728\u56FD\u5185\u901A\u5E38\u65E0\u6CD5\u76F4\u8FDE\uFF0C\u6D4B\u8BD5\u5931\u8D25\u591A\u534A\u662F\u7F51\u7EDC\u4E0D\u53EF\u8FBE\u3002"
        });
        const disableReasoningInput = el("input", { type: "checkbox" });
        disableReasoningInput.checked = config.disableReasoning;
        const reasoningLine = el("label", { class: "checkline" }, disableReasoningInput, el("span", { text: "\u5173\u95ED\u63A8\u7406\u6A21\u5F0F\uFF08\u7701 token\uFF0C\u5EFA\u8BAE\u805A\u5408\u6E20\u9053\u5F00\u542F\uFF09" }));
        const deleteButton = el("button", { class: "act danger", type: "button", text: "\u5220\u9664\u8BE5\u81EA\u5B9A\u4E49\u670D\u52A1\u5546" });
        deleteButton.hidden = !(isCustomProviderId(selectedId) && config.providers[selectedId]);
        deleteButton.addEventListener("click", () => {
          void (async () => {
            if (!state) return;
            const id = state.selectedProviderId;
            if (!isCustomProviderId(id) || !state.config.providers[id]) return;
            const name = getProviderDisplayName(state.config.providers, id);
            if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u300C${name}\u300D\uFF1F\u6B64\u64CD\u4F5C\u4F1A\u6E05\u9664\u5176 API Key \u4E0E\u914D\u7F6E\uFF0C\u65E0\u6CD5\u64A4\u9500\u3002`)) return;
            try {
              const base = await getConfig();
              const providers = { ...base.providers };
              delete providers[id];
              await saveConfig({
                ...base,
                providerId: base.providerId === id ? "openai" : base.providerId,
                providers
              });
              state.config = await getConfig();
              state.selectedProviderId = state.config.providerId;
              rerender();
              setStatus(statusBox, `\u5DF2\u5220\u9664\u300C${name}\u300D\u3002`, "ok");
            } catch (error) {
              setStatus(statusBox, error instanceof Error ? error.message : "\u5220\u9664\u5931\u8D25\u3002", "error");
            }
          })();
        });
        const testButton = el("button", { class: "act", type: "button", text: "\u6D4B\u8BD5\u8FDE\u63A5" });
        testButton.addEventListener("click", () => {
          void (async () => {
            try {
              const endpointValue = endpointInput.value.trim() || meta.endpoint;
              const keyValue = effectiveApiKey();
              if (!endpointValue || !keyValue && !isNoKeyMt) {
                throw new Error(isNoKeyMt ? "\u65E0\u9700\u586B\u5199\u4EFB\u4F55\u5B57\u6BB5\uFF0C\u76F4\u63A5\u70B9\u51FB\u5373\u53EF\u6D4B\u8BD5\u3002" : "\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u4E0E API Key\u3002");
              }
              setStatus(statusBox, "\u6B63\u5728\u6D4B\u8BD5\u8FDE\u63A5\u2026", "busy");
              testButton.disabled = true;
              const result = await sendBusMessage({
                type: "test-connection",
                endpoint: endpointValue,
                apiKey: keyValue,
                apiSecret: effectiveApiSecret(),
                region: regionInput.value.trim(),
                model: modelInput.value.trim(),
                kind: getProviderMeta(state.selectedProviderId).kind,
                providerId: state.selectedProviderId
              });
              if (!result?.ok) throw new Error(result?.error || "\u6A21\u578B\u8FDE\u63A5\u5931\u8D25\u3002");
              setStatus(statusBox, "\u8FDE\u63A5\u6210\u529F\u3002", "ok");
            } catch (error) {
              setStatus(statusBox, `\u8FDE\u63A5\u5931\u8D25\uFF1A${error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF"}\u3002\u8BF7\u68C0\u67E5 API Key \u6216 Base URL\u3002`, "error");
            } finally {
              testButton.disabled = false;
            }
          })();
        });
        const fetchModelsButton = el("button", { class: "act", type: "button", text: "\u83B7\u53D6\u6A21\u578B" });
        fetchModelsButton.addEventListener("click", () => {
          void (async () => {
            try {
              const endpointValue = endpointInput.value.trim();
              if (!endpointValue) throw new Error("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
              fetchModelsButton.disabled = true;
              setStatus(statusBox, "\u6B63\u5728\u83B7\u53D6\u6A21\u578B\u5217\u8868\u2026", "busy");
              const result = await sendBusMessage({
                type: "fetch-models",
                endpoint: endpointValue,
                apiKey: effectiveApiKey(),
                kind: getProviderMeta(state.selectedProviderId).kind
              });
              const models = result?.ok && Array.isArray(result.models) ? result.models : [];
              if (models.length === 0) throw new Error(result?.error || "\u670D\u52A1\u5546\u672A\u8FD4\u56DE\u6A21\u578B\u5217\u8868\u3002");
              const pick = window.prompt(`\u5171 ${models.length} \u4E2A\u6A21\u578B\uFF0C\u8BF7\u590D\u5236/\u9009\u62E9\u586B\u5165\uFF1A
${models.slice(0, 60).map((m, i) => `${i + 1}. ${m}`).join("\n")}`, modelInput.value.trim() || models[0]);
              if (pick && pick.trim()) {
                modelInput.value = pick.trim();
                refreshBadge();
              }
              setStatus(statusBox, `\u5DF2\u83B7\u53D6 ${models.length} \u4E2A\u6A21\u578B\uFF0C\u586B\u5199\u5230\u6A21\u578B\u540D\u540E\u8BB0\u5F97\u300C\u4FDD\u5B58\u5E76\u4F7F\u7528\u300D\u3002`, "ok");
            } catch (error) {
              const fallback = [...getProviderMeta(state.selectedProviderId).fallbackModels];
              if (fallback.length > 0) {
                const pick = window.prompt(`\u83B7\u53D6\u5931\u8D25\uFF08${error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF"}\uFF09\uFF0C\u53EF\u4ECE\u5E38\u7528\u6A21\u578B\u4E2D\u9009\u62E9\uFF1A`, modelInput.value.trim() || fallback[0]);
                if (pick && pick.trim()) {
                  modelInput.value = pick.trim();
                  refreshBadge();
                }
              }
              setStatus(statusBox, error instanceof Error ? error.message : "\u83B7\u53D6\u5931\u8D25\u3002", "error");
            } finally {
              fetchModelsButton.disabled = false;
            }
          })();
        });
        const saveButton = el("button", { class: "act primary", type: "button", text: "\u4FDD\u5B58\u5E76\u4F7F\u7528" });
        saveButton.addEventListener("click", () => {
          void (async () => {
            try {
              const keyValue = effectiveApiKey();
              const endpointValue = endpointInput.value.trim() || meta.endpoint;
              const modelValue = modelInput.value.trim();
              if (!isNoKeyMt && (!keyValue || !endpointValue || !isMt && !modelValue)) {
                setStatus(statusBox, isMt ? "\u8BF7\u586B\u5199\u63A5\u53E3\u5730\u5740\u4E0E API Key\uFF08\u817E\u8BAF\u7FFB\u8BD1\u53E6\u9700 SecretKey\uFF09\u3002" : "\u8BF7\u586B\u5199\u63A5\u53E3\u5730\u5740\u3001API Key \u4E0E\u6A21\u578B\u540D\u79F0\u540E\u518D\u4FDD\u5B58\u3002", "error");
                return;
              }
              if (isTencent && !effectiveApiSecret()) {
                setStatus(statusBox, "\u817E\u8BAF\u7FFB\u8BD1\u9700\u8981 SecretKey\uFF1ASecretId \u586B\u5728\u8868\u5355\u4E0A\u65B9\u7684\u300CSecretId\u300D\u5B57\u6BB5\uFF0CSecretKey \u586B\u5728\u4E0B\u65B9\u300CSecretKey\u300D\u5B57\u6BB5\u3002", "error");
                return;
              }
              saveButton.disabled = true;
              const base = await getConfig();
              const entry = isNoKeyMt ? { apiKey: "", endpoint: "" } : { apiKey: keyValue, endpoint: endpointValue };
              if (!isMt && !isNoKeyMt) entry.model = modelValue;
              if (isTencent) {
                entry.apiSecret = effectiveApiSecret();
                entry.region = regionInput.value.trim() || "ap-guangzhou";
              }
              if (nameInput?.value.trim()) entry.name = nameInput.value.trim().slice(0, 24);
              await saveConfig({
                ...base,
                providerId: state.selectedProviderId,
                providers: { ...base.providers, [state.selectedProviderId]: entry },
                disableReasoning: disableReasoningInput.checked
              });
              const verified = await getConfig();
              state.config = verified;
              state.savedApiKey = verified.providers[state.selectedProviderId]?.apiKey ?? "";
              state.savedApiSecret = verified.providers[state.selectedProviderId]?.apiSecret ?? "";
              rerender();
              setStatus(statusBox, `\u5DF2\u4FDD\u5B58\uFF0C\u5F53\u524D\u670D\u52A1\uFF1A${getProviderDisplayName(verified.providers, verified.providerId)}\u3002`, "ok");
            } catch (error) {
              loggerWarn(error);
              setStatus(statusBox, error instanceof Error ? error.message : "\u4FDD\u5B58\u5931\u8D25\u3002", "error");
            } finally {
              saveButton.disabled = false;
            }
          })();
        });
        refreshBadge();
        container.append(
          el("p", { class: "hint", text: "\u9009\u62E9\u670D\u52A1\u5546\u5E76\u586B\u5199\u51ED\u636E\uFF1BOpenAI \u517C\u5BB9\u63A5\u53E3\u652F\u6301\u300C\u83B7\u53D6\u6A21\u578B\u300D\u4E0E\u300C\u6D4B\u8BD5\u8FDE\u63A5\u300D\uFF0CDeepL / \u817E\u8BAF\u7FFB\u8BD1 / \u5FAE\u8F6F\u7FFB\u8BD1\u4F7F\u7528\u5B98\u65B9\u6216\u5185\u7F6E\u7FFB\u8BD1\u7AEF\u70B9\uFF08\u65E0\u9700\u63D0\u793A\u8BCD\uFF09\u3002\u516C\u7F51\u5730\u5740\u5FC5\u987B https://\uFF0C\u672C\u673A/\u5185\u7F51\u53EF\u7528 http://" }),
          rail,
          nameFieldWrap,
          isNoKeyMt ? el("div") : el("label", { class: "field" }, el("span", { class: "lab", text: "\u63A5\u53E3\u5730\u5740\uFF08Base URL\uFF09" }), endpointInput),
          isNoKeyMt ? el("div") : el("label", { class: "field" }, el("span", { class: "lab", text: isTencent ? "SecretId\uFF08API \u5BC6\u94A5 ID\uFF09" : "API Key" }), keyInput),
          isMicrosoft ? microsoftHint : isGoogle ? googleHint : el("div"),
          isDeepl ? deeplPlanWrap : el("div"),
          isTencent ? tencentWrap : el("div"),
          isMt ? el("div") : el(
            "label",
            { class: "field" },
            el("span", { class: "lab" }, el("span", { text: "\u6A21\u578B\u540D\u79F0 " }), configuredBadge),
            modelInput,
            el("div", { class: "row", style: "margin-top:8px;" }, fetchModelsButton)
          ),
          el("div", { class: "row", style: "margin-top:8px;" }, testButton),
          isMt ? el("div") : reasoningLine,
          el("div", { class: "row", style: "margin-top:6px;" }, saveButton, deleteButton),
          statusBox
        );
      };
      renderTranslateTab = async (container) => {
        const config = await getConfig();
        const statusBox = el("div", { class: "status" });
        const langSelect = el("select");
        for (const language of SUPPORTED_LANGUAGES) langSelect.append(new Option(language, language));
        langSelect.value = SUPPORTED_LANGUAGES.includes(config.targetLanguage) ? config.targetLanguage : DEFAULT_CONFIG.targetLanguage;
        langSelect.addEventListener("change", () => {
          void (async () => {
            try {
              const latest = await getConfig();
              await saveConfig({ ...latest, targetLanguage: langSelect.value });
              setStatus(statusBox, `\u76EE\u6807\u8BED\u8A00\u5DF2\u5207\u6362\u4E3A${langSelect.value}\u3002`, "ok");
            } catch (error) {
              setStatus(statusBox, error instanceof Error ? error.message : "\u8BED\u8A00\u8BBE\u7F6E\u4FDD\u5B58\u5931\u8D25\u3002", "error");
            }
          })();
        });
        const promptRadios = [];
        const radioLine = el("div", { class: "radio-line" });
        for (const style of PROMPT_STYLES) {
          const input = el("input", { type: "radio", name: "moyi-prompt-style", value: style.id });
          input.checked = sanitizePromptStyle(config.promptStyle) === style.id;
          input.addEventListener("change", () => void savePrompt());
          radioLine.append(el("label", {}, input, el("span", { text: `${style.label} \xB7 ${style.description}` })));
          promptRadios.push(input);
        }
        const useCustomInput = el("input", { type: "checkbox" });
        useCustomInput.checked = config.useCustomPrompt;
        const customTextarea = el("textarea", { maxlength: "500", placeholder: "\u7528\u4E2D\u6587\u6216\u82F1\u6587\u63CF\u8FF0\u4F60\u7684\u7FFB\u8BD1\u98CE\u683C\u8981\u6C42\uFF08\u6700\u591A 500 \u5B57\uFF09" });
        customTextarea.value = config.customPrompt;
        customTextarea.disabled = !config.useCustomPrompt;
        const charCount = el("div", { class: "charcount", text: `${customTextarea.value.length}/500` });
        customTextarea.addEventListener("input", () => {
          charCount.textContent = `${customTextarea.value.length}/500`;
        });
        useCustomInput.addEventListener("change", () => {
          customTextarea.disabled = !useCustomInput.checked;
          void savePrompt();
        });
        const savePrompt = async () => {
          try {
            const latest = await getConfig();
            await saveConfig({
              ...latest,
              promptStyle: sanitizePromptStyle(promptRadios.find((r) => r.checked)?.value),
              useCustomPrompt: useCustomInput.checked,
              customPrompt: customTextarea.value.trim()
            });
            setStatus(statusBox, "\u63D0\u793A\u8BCD\u5DF2\u4FDD\u5B58\u3002", "ok");
          } catch (error) {
            setStatus(statusBox, error instanceof Error ? error.message : "\u63D0\u793A\u8BCD\u4FDD\u5B58\u5931\u8D25\u3002", "error");
          }
        };
        container.append(
          el("p", { class: "hint", text: "\u76EE\u6807\u8BED\u8A00\u51B3\u5B9A\u8BD1\u6587\u8BED\u79CD\uFF1B\u63D0\u793A\u8BCD\u98CE\u683C\u53EA\u5F71\u54CD\u300C\u600E\u4E48\u8BD1\u300D\uFF0C\u8F93\u51FA\u683C\u5F0F\u5951\u7EA6\u4E0D\u53D7\u5F71\u54CD\u3002" }),
          el("label", { class: "field" }, el("span", { class: "lab", text: "\u76EE\u6807\u8BED\u8A00" }), langSelect),
          el("hr", { class: "sep" }),
          el("span", { class: "lab", text: "\u7FFB\u8BD1\u98CE\u683C" }),
          radioLine,
          el("label", { class: "checkline" }, useCustomInput, el("span", { text: "\u4F7F\u7528\u81EA\u5B9A\u4E49\u98CE\u683C\u8981\u6C42" })),
          customTextarea,
          charCount,
          statusBox
        );
      };
      renderStyleTab = async (container) => {
        const config = await getConfig();
        const previewBox = el("div", { class: "preview-box" });
        const renderPreview = (theme) => {
          previewBox.textContent = "";
          previewBox.append(el("div", { class: "preview-tag", text: "\u9884\u89C8 \xB7 The ink flows gently across the paper." }));
          const sample = el("p", { text: "The ink flows gently across the paper.", style: "margin:0;color:var(--text);" });
          const snapshot = captureElementTypography(sample);
          const { fontSizePx, lineHeightPx, gapPx } = computeTranslationTypography(snapshot, theme.fontScale);
          const translation = el("p", {
            text: "\u58A8\u8FF9\u5728\u7EB8\u4E0A\u8F7B\u8F7B\u6D41\u6DCC\u3002",
            style: [
              "margin:0",
              `margin-top:${theme.preset === "replace" ? 0 : gapPx}px`,
              `font-size:${fontSizePx}px`,
              `line-height:${theme.lineHeight > 0 ? Math.round(fontSizePx * theme.lineHeight * 100) / 100 : lineHeightPx}px`,
              `color:${resolveReadableColor(theme.color, snapshot.bgLuminance)}`,
              theme.fontFamily ? `font-family:${theme.fontFamily}` : "",
              theme.letterSpacing !== 0 ? `letter-spacing:${theme.letterSpacing}em` : "",
              buildMarkerRules(theme.preset)
            ].filter(Boolean).join(";")
          });
          previewBox.append(sample, translation);
        };
        const collectTheme = () => ({
          translationStyle: sanitizeTranslationStylePreset(currentPreset),
          translationColor: sanitizeTranslationColor(colorInput.value),
          translationFontSize: sanitizeTranslationFontSize(sizeInput.value),
          translationFontFamily: sanitizeTranslationFontFamily(fontSelect.value === "__custom__" ? fontCustom.value : fontSelect.value),
          translationLineHeight: sanitizeTranslationLineHeight(lineHeightInput.value),
          translationLetterSpacing: sanitizeTranslationLetterSpacing(letterSpacingInput.value),
          floatSize: sanitizeFloatSize(floatSizeInput.value),
          floatOpacity: sanitizeFloatOpacity(floatOpacityInput.value)
        });
        const persist = async () => {
          try {
            const latest = await getConfig();
            await saveConfig({ ...latest, ...collectTheme() });
            statusBox.textContent = "";
          } catch (error) {
            setStatus(statusBox, error instanceof Error ? error.message : "\u6837\u5F0F\u4FDD\u5B58\u5931\u8D25\u3002", "error");
          }
        };
        let persistTimer;
        const schedulePersist = () => {
          window.clearTimeout(persistTimer);
          persistTimer = window.setTimeout(() => void persist(), 300);
        };
        let currentPreset = config.translationStyle;
        const presetGrid = el("div", { class: "preset-grid" });
        const presetButtons = [];
        for (const preset of TRANSLATION_STYLE_PRESETS) {
          const btn = el("button", { class: `preset-item${preset === currentPreset ? " selected" : ""}`, type: "button", text: STYLE_PRESET_LABELS[preset] ?? preset });
          btn.addEventListener("click", () => {
            currentPreset = preset;
            presetButtons.forEach((b) => b.classList.toggle("selected", b.textContent === (STYLE_PRESET_LABELS[preset] ?? preset)));
            syncAll();
          });
          presetButtons.push(btn);
          presetGrid.append(btn);
        }
        const colorInput = el("input", { type: "color", value: sanitizeTranslationColor(config.translationColor) });
        const swatchWrap = el("div", { class: "swatches" });
        for (const swatch of COLOR_SWATCHES) {
          const btn = el("button", { class: "swatch", type: "button", "aria-label": swatch.label, "aria-pressed": "false" });
          btn.style.background = swatch.value;
          btn.addEventListener("click", () => {
            colorInput.value = swatch.value;
            syncSwatches();
            syncAll();
          });
          swatchWrap.append(btn);
        }
        const syncSwatches = () => {
          const current = sanitizeTranslationColor(colorInput.value).toLowerCase();
          swatchWrap.querySelectorAll(".swatch").forEach((btn) => {
            btn.setAttribute("aria-pressed", String(rgbHex(btn.style.background) === current));
          });
        };
        const sizeInput = el("input", { type: "range", min: "0.8", max: "1.15", step: "0.01", value: String(config.translationFontSize) });
        const lineHeightInput = el("input", { type: "range", min: "0", max: "2.5", step: "0.05", value: String(config.translationLineHeight) });
        const letterSpacingInput = el("input", { type: "range", min: "-0.05", max: "0.3", step: "0.005", value: String(config.translationLetterSpacing) });
        const sizeVal = el("span", { class: "slider-val" });
        const lhVal = el("span", { class: "slider-val" });
        const lsVal = el("span", { class: "slider-val" });
        const floatSizeInput = el("input", { type: "range", min: String(FLOAT_SIZE_MIN), max: String(FLOAT_SIZE_MAX), step: "1", value: String(sanitizeFloatSize(config.floatSize)) });
        const floatOpacityInput = el("input", { type: "range", min: String(FLOAT_OPACITY_MIN), max: String(FLOAT_OPACITY_MAX), step: "0.05", value: String(sanitizeFloatOpacity(config.floatOpacity)) });
        const floatSizeVal = el("span", { class: "slider-val" });
        const floatOpacityVal = el("span", { class: "slider-val" });
        const fontSelect = el("select");
        for (const font of FONT_PRESETS) fontSelect.append(new Option(font.label, font.value));
        fontSelect.append(new Option("\u81EA\u5B9A\u4E49\u2026", "__custom__"));
        const fontCustom = el("input", { type: "text", maxlength: "80", placeholder: "\u8F93\u5165\u4EFB\u610F\u5DF2\u5B89\u88C5\u5B57\u4F53\u540D\uFF0C\u5982\uFF1A\u971E\u9E5C\u6587\u6977" });
        fontCustom.hidden = true;
        const savedFont = sanitizeTranslationFontFamily(config.translationFontFamily);
        if (!savedFont) fontSelect.value = "";
        else if (FONT_PRESETS.some((f) => f.value === savedFont)) fontSelect.value = savedFont;
        else {
          fontSelect.value = "__custom__";
          fontCustom.hidden = false;
          fontCustom.value = savedFont;
        }
        const syncLabels = () => {
          sizeVal.textContent = `${Math.round(sanitizeTranslationFontSize(sizeInput.value) * 100)}%`;
          const lh = sanitizeTranslationLineHeight(lineHeightInput.value);
          lhVal.textContent = lh > 0 ? `${lh.toFixed(2)}\xD7` : "\u8DDF\u968F\u539F\u6587";
          const ls = sanitizeTranslationLetterSpacing(letterSpacingInput.value);
          lsVal.textContent = ls === 0 ? "\u8DDF\u968F\u539F\u6587" : `${ls > 0 ? "+" : ""}${ls.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}em`;
          floatSizeVal.textContent = `${sanitizeFloatSize(floatSizeInput.value)}px`;
          floatOpacityVal.textContent = `${Math.round(sanitizeFloatOpacity(floatOpacityInput.value) * 100)}%`;
        };
        const syncAll = () => {
          syncLabels();
          syncSwatches();
          renderPreview({
            preset: currentPreset,
            color: colorInput.value,
            fontScale: sanitizeTranslationFontSize(sizeInput.value),
            fontFamily: fontSelect.value === "__custom__" ? fontCustom.value : fontSelect.value,
            lineHeight: sanitizeTranslationLineHeight(lineHeightInput.value),
            letterSpacing: sanitizeTranslationLetterSpacing(letterSpacingInput.value)
          });
          schedulePersist();
        };
        [sizeInput, lineHeightInput, letterSpacingInput, floatSizeInput, floatOpacityInput].forEach(
          (input) => input.addEventListener("input", syncAll)
        );
        lineHeightInput.addEventListener("input", () => {
          const raw = Number.parseFloat(lineHeightInput.value);
          if (raw > 0 && raw < 1) lineHeightInput.value = String(sanitizeTranslationLineHeight(raw));
        });
        colorInput.addEventListener("input", syncAll);
        fontSelect.addEventListener("change", () => {
          fontCustom.hidden = fontSelect.value !== "__custom__";
          if (!fontCustom.hidden) fontCustom.focus();
          syncAll();
        });
        let fontTimer;
        fontCustom.addEventListener("input", () => {
          window.clearTimeout(fontTimer);
          fontTimer = window.setTimeout(syncAll, 400);
        });
        const resetStyleBtn = el("button", { class: "act", type: "button", text: "\u6062\u590D\u9ED8\u8BA4\u6837\u5F0F" });
        resetStyleBtn.addEventListener("click", () => {
          void (async () => {
            currentPreset = DEFAULT_CONFIG.translationStyle;
            presetButtons.forEach((b) => b.classList.toggle("selected", b.textContent === (STYLE_PRESET_LABELS[currentPreset] ?? currentPreset)));
            colorInput.value = DEFAULT_CONFIG.translationColor;
            sizeInput.value = String(DEFAULT_CONFIG.translationFontSize);
            lineHeightInput.value = String(DEFAULT_CONFIG.translationLineHeight);
            letterSpacingInput.value = String(DEFAULT_CONFIG.translationLetterSpacing);
            floatSizeInput.value = String(FLOAT_SIZE_DEFAULT);
            floatOpacityInput.value = String(FLOAT_OPACITY_DEFAULT);
            fontSelect.value = "";
            fontCustom.value = "";
            fontCustom.hidden = true;
            syncAll();
            setStatus(statusBox, "\u5DF2\u6062\u590D\u9ED8\u8BA4\u6837\u5F0F\u3002", "ok");
          })();
        });
        const statusBox = el("div", { class: "status" });
        container.append(
          el("p", { class: "hint", text: "\u516D\u79CD\u53CC\u8BED\u7248\u5F0F\uFF1B\u5B57\u53F7\u76F8\u5BF9\u539F\u6587\u3001\u884C\u8DDD\u5B57\u8DDD\u53EF\u72EC\u7ACB\u8C03\u8282\uFF0C\u6539\u52A8\u81EA\u52A8\u4FDD\u5B58\u5E76\u5BF9\u5DF2\u6E32\u67D3\u8BD1\u6587\u5373\u65F6\u751F\u6548\u3002" }),
          presetGrid,
          el(
            "label",
            { class: "field" },
            el("span", { class: "lab", text: "\u8BD1\u6587\u989C\u8272" }),
            swatchWrap,
            el("div", { class: "swatches" }, colorInput)
          ),
          el(
            "label",
            { class: "field" },
            el("span", { class: "lab", text: "\u8BD1\u6587\u5B57\u53F7\uFF08\u76F8\u5BF9\u539F\u6587\uFF09" }),
            el("div", { class: "slider-row" }, sizeInput, sizeVal)
          ),
          el(
            "label",
            { class: "field" },
            el("span", { class: "lab", text: "\u884C\u8DDD\uFF080 = \u8DDF\u968F\u539F\u6587\uFF1B\u6700\u5C0F 1.0\xD7\uFF09" }),
            el("div", { class: "slider-row" }, lineHeightInput, lhVal)
          ),
          el(
            "label",
            { class: "field" },
            el("span", { class: "lab", text: "\u5B57\u8DDD em\uFF080 = \u8DDF\u968F\u539F\u6587\uFF09" }),
            el("div", { class: "slider-row" }, letterSpacingInput, lsVal)
          ),
          el("hr", { class: "sep" }),
          el("p", { class: "hint", text: "\u60AC\u6D6E\u6309\u94AE\uFF1A\u8D8A\u5C0F\u8D8A\u4E0D\u906E\u6321\u9605\u8BFB\uFF1B\u95F2\u7F6E\u534A\u900F\u660E\uFF0C\u60AC\u505C/\u6309\u4E0B\u65F6\u81EA\u52A8\u5168\u663E\u3002\u62D6\u52A8\u6ED1\u6746\u5373\u523B\u751F\u6548\u3002" }),
          el(
            "label",
            { class: "field" },
            el("span", { class: "lab", text: `\u60AC\u6D6E\u6309\u94AE\u5927\u5C0F\uFF08${FLOAT_SIZE_MIN}\u2013${FLOAT_SIZE_MAX}px\uFF09` }),
            el("div", { class: "slider-row" }, floatSizeInput, floatSizeVal)
          ),
          el(
            "label",
            { class: "field" },
            el("span", { class: "lab", text: "\u60AC\u6D6E\u6309\u94AE\u900F\u660E\u5EA6" }),
            el("div", { class: "slider-row" }, floatOpacityInput, floatOpacityVal)
          ),
          el("hr", { class: "sep" }),
          el("label", { class: "field" }, el("span", { class: "lab", text: "\u8BD1\u6587\u5B57\u4F53" }), fontSelect, fontCustom),
          resetStyleBtn,
          previewBox,
          statusBox
        );
        syncAll();
      };
      renderShortcutsTab = async (container) => {
        const config = await getConfig();
        const statusBox = el("div", { class: "status" });
        const buildRow = async (target) => {
          const label = target === "translate" ? "\u7FFB\u8BD1\u5F53\u524D\u9875" : "\u8FD8\u539F\u539F\u6587";
          const display = el("button", { class: "act", type: "button", style: "min-width:120px;font-family:inherit;" });
          const clearBtn = el("button", { class: "act", type: "button", text: "\u6E05\u9664" });
          let currentCombo = config.shortcuts[target];
          const sync = () => {
            display.textContent = currentCombo ? formatShortcut(currentCombo) : "\u70B9\u51FB\u5F55\u5236";
            clearBtn.hidden = !currentCombo;
          };
          display.addEventListener("click", () => {
            display.textContent = "\u8BF7\u6309\u7EC4\u5408\u952E\u2026";
            void waitForKeyCombo().then((combo) => {
              void (async () => {
                if (combo === null) {
                  setStatus(statusBox, "\u5DF2\u53D6\u6D88\u5F55\u5236\u3002");
                  sync();
                  return;
                }
                const validationError = validateShortcut(combo);
                if (validationError) {
                  setStatus(statusBox, validationError, "error");
                  sync();
                  return;
                }
                try {
                  const latest = await getConfig();
                  const other = target === "translate" ? latest.shortcuts.restore : latest.shortcuts.translate;
                  if (other === combo) {
                    setStatus(statusBox, `\u300C${label}\u300D\u4E0E\u53E6\u4E00\u52A8\u4F5C\u7684\u5FEB\u6377\u952E\u76F8\u540C\uFF0C\u8BF7\u6362\u4E00\u4E2A\u7EC4\u5408\u3002`, "error");
                    sync();
                    return;
                  }
                  await saveConfig({ ...latest, shortcuts: { ...latest.shortcuts, [target]: combo } });
                  currentCombo = combo;
                  sync();
                  setStatus(statusBox, `\u300C${label}\u300D\u5DF2\u8BBE\u4E3A ${formatShortcut(combo)}`, "ok");
                } catch (error) {
                  setStatus(statusBox, error instanceof Error ? error.message : "\u5F55\u5236\u5931\u8D25\u3002", "error");
                }
              })();
            });
          });
          clearBtn.addEventListener("click", () => {
            void (async () => {
              try {
                const latest = await getConfig();
                await saveConfig({ ...latest, shortcuts: { ...latest.shortcuts, [target]: "" } });
                currentCombo = "";
                sync();
                setStatus(statusBox, `\u5DF2\u6E05\u9664${label}\u5FEB\u6377\u952E\u3002`, "ok");
              } catch (error) {
                setStatus(statusBox, error instanceof Error ? error.message : "\u64CD\u4F5C\u5931\u8D25\u3002", "error");
              }
            })();
          });
          sync();
          return el(
            "div",
            { class: "kv", style: "margin-block:10px;" },
            el("span", { class: "lab", text: label, style: "font-size:13px;" }),
            el("div", { class: "row" }, display, clearBtn)
          );
        };
        container.append(
          el("p", { class: "hint", text: "\u7EC4\u5408\u952E\u5728\u9875\u9762\u5185\u89E6\u53D1\uFF08\u65E0\u9700\u6D4F\u89C8\u5668\u7EA7\u5FEB\u6377\u952E\uFF09\uFF1B\u5FC5\u987B\u5305\u542B Ctrl / \u2318 / Alt \u4E4B\u4E00\uFF0C\u907F\u514D\u4E0E\u6253\u5B57\u51B2\u7A81\u3002" }),
          await buildRow("translate"),
          await buildRow("restore"),
          statusBox
        );
      };
      renderDataTab = (container) => {
        const statusBox = el("div", { class: "status" });
        const cacheInfo = el("p", { class: "hint", text: "\u6BB5\u843D\u7EA7\u8BD1\u6587\u7F13\u5B58\u6309\u300C\u76EE\u6807\u8BED\u8A00 + \u539F\u6587\u54C8\u5E0C\u300D\u5B58\u50A8\uFF087 \u5929\u8FC7\u671F\u3001\u4E0A\u9650 5000 \u6761\u81EA\u52A8\u6DD8\u6C70\uFF09\uFF0C\u547D\u4E2D\u540E\u96F6\u8BF7\u6C42\u5373\u65F6\u663E\u793A\u3002" });
        const clearCacheButton = el("button", { class: "act danger", type: "button", text: "\u6E05\u7A7A\u8BD1\u6587\u7F13\u5B58" });
        clearCacheButton.addEventListener("click", () => {
          void (async () => {
            try {
              await clearTranslationCache();
              setStatus(statusBox, "\u8BD1\u6587\u7F13\u5B58\u5DF2\u6E05\u7A7A\u3002", "ok");
            } catch (error) {
              setStatus(statusBox, error instanceof Error ? error.message : "\u6E05\u7A7A\u5931\u8D25\u3002", "error");
            }
          })();
        });
        const resetAllButton = el("button", { class: "act danger", type: "button", text: "\u6062\u590D\u5168\u90E8\u9ED8\u8BA4\u914D\u7F6E" });
        resetAllButton.addEventListener("click", () => {
          void (async () => {
            if (!window.confirm("\u786E\u5B9A\u6062\u590D\u5168\u90E8\u9ED8\u8BA4\u914D\u7F6E\uFF1F\u5C06\u6E05\u9664\u6240\u6709\u670D\u52A1\u5546\u51ED\u636E\u3001\u6837\u5F0F\u4E0E\u5FEB\u6377\u952E\uFF0C\u65E0\u6CD5\u64A4\u9500\u3002")) return;
            try {
              await saveConfig({ ...DEFAULT_CONFIG, providers: {} });
              await clearTranslationCache();
              setStatus(statusBox, "\u5DF2\u6062\u590D\u9ED8\u8BA4\u914D\u7F6E\u3002", "ok");
              void reloadAndRerender();
            } catch (error) {
              setStatus(statusBox, error instanceof Error ? error.message : "\u91CD\u7F6E\u5931\u8D25\u3002", "error");
            }
          })();
        });
        const about = el("p", {
          class: "hint",
          text: "\u58A8\u8BD1 \xB7 \u6CB9\u7334\u811A\u672C\u7248 \u2014 \u57FA\u4E8E\u5927\u6A21\u578B\u7684\u6C89\u6D78\u5F0F\u7F51\u9875\u53CC\u8BED\u7FFB\u8BD1\uFF1A\u6D41\u5F0F\u6E32\u67D3\u3001\u89C6\u53E3\u4F18\u5148\u3001\u4E0A\u4E0B\u6587\u611F\u77E5\uFF1B\u652F\u6301 OpenAI \u517C\u5BB9\u670D\u52A1\u5546\u4E0E DeepL\u3002"
        });
        container.append(cacheInfo, clearCacheButton, el("hr", { class: "sep" }), resetAllButton, el("hr", { class: "sep" }), about, statusBox);
      };
      TAB_DEFS = [
        { id: "service", label: "\u670D\u52A1\u5546", render: (c) => renderServiceTab(c) },
        { id: "translate", label: "\u7FFB\u8BD1", render: (c) => renderTranslateTab(c) },
        { id: "style", label: "\u6837\u5F0F", render: (c) => renderStyleTab(c) },
        { id: "shortcuts", label: "\u5FEB\u6377\u952E", render: (c) => renderShortcutsTab(c) },
        { id: "data", label: "\u6570\u636E", render: (c) => renderDataTab(c) }
      ];
      rerender = () => {
        if (!shadowRoot) return;
        const body = shadowRoot.querySelector(".body");
        if (!body) return;
        body.textContent = "";
        const def = TAB_DEFS.find((tab) => tab.id === activeTab) ?? TAB_DEFS[0];
        void def.render(body);
      };
      reloadAndRerender = async () => {
        const config = await getConfig();
        state = { config, selectedProviderId: config.providerId, savedApiKey: config.providers[config.providerId]?.apiKey ?? "", savedApiSecret: config.providers[config.providerId]?.apiSecret ?? "" };
        rerender();
      };
      loggerWarn = (error) => {
        console.warn("[PersonalTranslator]", "panel.save.failure", error);
      };
      rgbHex = (styleColor) => {
        const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(styleColor);
        if (!match) return "";
        return `#${[match[1], match[2], match[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
      };
      isPanelOpen = () => Boolean(host?.isConnected);
      openSettingsPanel = () => {
        if (isPanelOpen()) return;
        host = document.createElement("div");
        host.id = SETTINGS_HOST_ID;
        shadowRoot = host.attachShadow({ mode: "closed" });
        const overlay = el("div", { class: "overlay" });
        const panel = el("div", { class: "panel" });
        const head = el(
          "header",
          { class: "head" },
          el("img", { class: "logo", src: FLOAT_LOGO_DATA_URI, alt: "" }),
          el("span", { class: "title", text: "\u58A8\u8BD1 \xB7 \u8BBE\u7F6E" })
        );
        const closeButton = el("button", { class: "close-btn", type: "button", text: "\xD7", "aria-label": "\u5173\u95ED\u8BBE\u7F6E" });
        closeButton.addEventListener("click", closeSettingsPanel);
        head.append(closeButton);
        const tabsNav = el("nav", { class: "tabs" });
        const body = el("main", { class: "body" });
        for (const tab of TAB_DEFS) {
          const btn = el("button", { class: `tab-btn${tab.id === activeTab ? " active" : ""}`, type: "button", text: tab.label });
          btn.dataset.tab = tab.id;
          btn.addEventListener("click", () => {
            activeTab = tab.id;
            tabsNav.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === activeTab));
            rerender();
          });
          tabsNav.append(btn);
        }
        overlay.appendChild(panel);
        panel.append(head, tabsNav, body);
        overlay.addEventListener("click", (event) => {
          if (event.target === overlay) closeSettingsPanel();
        });
        const styleEl = document.createElement("style");
        styleEl.textContent = PANEL_CSS;
        shadowRoot.append(styleEl, overlay);
        document.documentElement.appendChild(host);
        window.addEventListener("keydown", escToClose, true);
        void reloadAndRerender();
      };
      escToClose = (event) => {
        if (event.key !== "Escape" || !isPanelOpen()) return;
        event.stopPropagation();
        closeSettingsPanel();
      };
      closeSettingsPanel = () => {
        window.removeEventListener("keydown", escToClose, true);
        host?.remove();
        host = null;
        shadowRoot = null;
      };
    }
  });

  // chrome-plugin/src/translation-core/dom.ts
  var HARD_PRUNE_TAGS, isHardPruneElement, hasProtectedAncestor, shouldSkipTextNode;
  var init_dom = __esm({
    "chrome-plugin/src/translation-core/dom.ts"() {
      "use strict";
      HARD_PRUNE_TAGS = /* @__PURE__ */ new Set([
        "HEAD",
        "SCRIPT",
        "STYLE",
        "NOSCRIPT",
        "IFRAME",
        "INPUT",
        "TEXTAREA",
        "SELECT",
        "OPTION",
        "MATH",
        "SVG",
        "CANVAS",
        "AUDIO",
        "VIDEO",
        "OBJECT",
        "TEMPLATE",
        "PRE",
        "CODE",
        "KBD",
        "SAMP",
        "VAR"
      ]);
      isHardPruneElement = (element) => {
        if (HARD_PRUNE_TAGS.has(element.tagName)) return true;
        if (element.matches('[translate="no"], .notranslate, [data-notranslate]')) return true;
        if (element.hasAttribute("contenteditable")) return true;
        if (element.hasAttribute("hidden") || element.hasAttribute("inert")) return true;
        if (element.getAttribute("aria-hidden") === "true") return true;
        if (element.matches(".sr-only, .visually-hidden, .MathJax, .katex, mjx-container")) return true;
        if (element.matches("[data-personal-translator-owned]")) return true;
        return false;
      };
      hasProtectedAncestor = (element, maxDepth = 512) => {
        let current = element;
        let depth = 0;
        while (current && depth++ < maxDepth) {
          if (isHardPruneElement(current)) return true;
          current = current.parentElement;
        }
        return depth >= maxDepth;
      };
      shouldSkipTextNode = (node, maxDepth = 512) => {
        const parent = node.parentElement;
        return !parent || hasProtectedAncestor(parent, maxDepth);
      };
    }
  });

  // chrome-plugin/src/translation-core/layout.ts
  var INLINE_TAGS, BLOCK_TAGS, INTERACTIVE_TAGS, TABLE_STRUCTURE_TAGS, isUnsafeDisplay, isBlockElement, isCandidateContainer;
  var init_layout = __esm({
    "chrome-plugin/src/translation-core/layout.ts"() {
      "use strict";
      INLINE_TAGS = /* @__PURE__ */ new Set([
        "A",
        "ABBR",
        "B",
        "BDI",
        "BDO",
        "CITE",
        "CODE",
        "EM",
        "FONT",
        "I",
        "IMG",
        "KBD",
        "MARK",
        "Q",
        "RUBY",
        "S",
        "SMALL",
        "SPAN",
        "STRONG",
        "SUB",
        "SUP",
        "TIME",
        "U",
        "WBR"
      ]);
      BLOCK_TAGS = /* @__PURE__ */ new Set([
        "ADDRESS",
        "ARTICLE",
        "ASIDE",
        "BLOCKQUOTE",
        "DD",
        "DIV",
        "DL",
        "DT",
        "FIGCAPTION",
        "FIGURE",
        "FOOTER",
        "FORM",
        "H1",
        "H2",
        "H3",
        "H4",
        "H5",
        "H6",
        "HEADER",
        "LI",
        "MAIN",
        "NAV",
        "OL",
        "P",
        "SECTION",
        "TABLE",
        "TBODY",
        "TD",
        "TFOOT",
        "TH",
        "THEAD",
        "TR",
        "UL"
      ]);
      INTERACTIVE_TAGS = /* @__PURE__ */ new Set([
        "AUDIO",
        "BUTTON",
        "CANVAS",
        "EMBED",
        "IFRAME",
        "INPUT",
        "LABEL",
        "OBJECT",
        "SELECT",
        "TEXTAREA",
        "VIDEO"
      ]);
      TABLE_STRUCTURE_TAGS = /* @__PURE__ */ new Set(["TABLE", "TBODY", "TFOOT", "THEAD", "TR"]);
      isUnsafeDisplay = (display) => display === "flex" || display === "inline-flex" || display === "grid" || display === "inline-grid" || display === "contents" || display === "table" || display === "table-row" || display === "table-column" || display === "table-column-group" || display === "table-header-group" || display === "table-footer-group" || display === "table-row-group";
      isBlockElement = (element) => {
        if (BLOCK_TAGS.has(element.tagName)) return true;
        if (INLINE_TAGS.has(element.tagName)) return false;
        if (typeof getComputedStyle !== "function") return true;
        const display = getComputedStyle(element).display;
        return display !== "inline" && display !== "inline-block" && display !== "none";
      };
      isCandidateContainer = (element) => {
        if (INTERACTIVE_TAGS.has(element.tagName)) return false;
        if (TABLE_STRUCTURE_TAGS.has(element.tagName)) return false;
        if (typeof getComputedStyle !== "function") return true;
        const display = getComputedStyle(element).display;
        if (isUnsafeDisplay(display)) return false;
        if (display === "inline-table") return false;
        return true;
      };
    }
  });

  // chrome-plugin/src/translation-core/text.ts
  var IDENTIFIER_PATTERNS, normalizeText, isIdentifierLikeText, isMeaningfulText, extractText;
  var init_text = __esm({
    "chrome-plugin/src/translation-core/text.ts"() {
      "use strict";
      init_dom();
      IDENTIFIER_PATTERNS = [
        /^https?:\/\//i,
        /^(?:www\.)/i,
        /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i,
        /^[\w./-]+\.(?:ts|tsx|js|jsx|json|css|html|py|java|go|rs)$/i,
        /^[\da-f]+$/i
      ];
      normalizeText = (value) => value.replace(/[\t\r\n ]+/g, " ").replace(/\u00a0/g, " ").trim();
      isIdentifierLikeText = (value) => IDENTIFIER_PATTERNS.some((pattern) => pattern.test(value)) || /^\d[\d\s.,:/-]*$/.test(value);
      isMeaningfulText = (value) => {
        const normalized = normalizeText(value);
        if (normalized.length < 2 || isIdentifierLikeText(normalized)) return false;
        return /[\p{L}]/u.test(normalized);
      };
      extractText = (element, options = {}) => {
        const maxCharacters = options.maxCharacters ?? 2e4;
        const maxDepth = options.maxDepth ?? 512;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const parts = [];
        let node;
        let characters = 0;
        while (node = walker.nextNode()) {
          const textNode = node;
          if (shouldSkipTextNode(textNode, maxDepth)) continue;
          const value = normalizeText(textNode.nodeValue ?? "");
          if (!value) continue;
          parts.push(value);
          characters += value.length;
          if (characters >= maxCharacters) break;
        }
        return normalizeText(parts.join(" "));
      };
    }
  });

  // chrome-plugin/src/translation-core/engine.ts
  var isVisible, findTranslationCandidates, deduplicateCandidates;
  var init_engine = __esm({
    "chrome-plugin/src/translation-core/engine.ts"() {
      "use strict";
      init_dom();
      init_layout();
      init_text();
      init_typography();
      isVisible = (element) => {
        if (element.getAttribute("aria-hidden") === "true" || element.hidden) return false;
        if (typeof getComputedStyle !== "function") return true;
        const style = getComputedStyle(element);
        return style.display !== "none" && style.visibility !== "hidden";
      };
      findTranslationCandidates = (root = document.body, maxCandidates = 100) => {
        const candidates = [];
        const seen = /* @__PURE__ */ new Set();
        const ancestorSet = /* @__PURE__ */ new Set();
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let node;
        const markAncestors = (element) => {
          let parent = element.parentElement;
          while (parent && !seen.has(parent)) {
            ancestorSet.add(parent);
            parent = parent.parentElement;
          }
        };
        while ((node = walker.nextNode()) && candidates.length < maxCandidates) {
          const element = node;
          if (seen.has(element) || ancestorSet.has(element) || hasProtectedAncestor(element) || !isVisible(element)) continue;
          if (!isBlockElement(element) || !isCandidateContainer(element)) continue;
          const text = extractText(element, { maxCharacters: 8e3 });
          if (!isMeaningfulText(text)) continue;
          const childBlocks = Array.from(element.children).filter(
            (child) => child instanceof HTMLElement && isBlockElement(child)
          );
          if (childBlocks.some((child) => extractText(child, { maxCharacters: 8e3 }).length >= text.length * 0.8)) {
            continue;
          }
          const totalChildTextLength = childBlocks.reduce(
            (sum, child) => sum + extractText(child, { maxCharacters: 8e3 }).length,
            0
          );
          if (totalChildTextLength >= text.length * 0.8) {
            continue;
          }
          seen.add(element);
          markAncestors(element);
          candidates.push({
            element,
            text,
            typography: captureElementTypography(element)
          });
        }
        return deduplicateCandidates(candidates);
      };
      deduplicateCandidates = (candidates) => {
        const result = [];
        for (const candidate of candidates) {
          const isAncestor = candidates.some(
            (other) => other.element !== candidate.element && candidate.element.contains(other.element)
          );
          if (!isAncestor) {
            result.push(candidate);
          }
        }
        return result;
      };
    }
  });

  // chrome-plugin/src/translation-core/types.ts
  var init_types = __esm({
    "chrome-plugin/src/translation-core/types.ts"() {
      "use strict";
    }
  });

  // chrome-plugin/src/translation-core/index.ts
  var init_translation_core = __esm({
    "chrome-plugin/src/translation-core/index.ts"() {
      "use strict";
      init_dom();
      init_engine();
      init_layout();
      init_text();
      init_typography();
      init_types();
    }
  });

  // chrome-plugin/src/utils/translateApi.ts
  var requestTranslation, requestBatchTranslation, extractPageContext, streamBatchTranslation;
  var init_translateApi = __esm({
    "chrome-plugin/src/utils/translateApi.ts"() {
      "use strict";
      requestTranslation = async (text) => {
        const response = await chrome.runtime.sendMessage({ type: "translate", text });
        if (!response?.ok || !response.translation) throw new Error(response?.error || "\u7FFB\u8BD1\u5931\u8D25\u3002");
        return response.translation;
      };
      requestBatchTranslation = async (paragraphs, maxBatchSize, pageContext2) => {
        const response = await chrome.runtime.sendMessage({
          type: "translate-batch",
          paragraphs,
          maxBatchSize,
          pageContext: pageContext2
        });
        if (!response?.ok || !Array.isArray(response.translations)) throw new Error(response?.error || "\u6279\u91CF\u7FFB\u8BD1\u5931\u8D25\u3002");
        return response.translations;
      };
      extractPageContext = () => {
        const title = document.title ? document.title.trim() : "";
        const description = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
        const parts = [title, description].filter(Boolean);
        return parts.length > 0 ? `Page context - Title: ${title}${description ? " | Description: " + description : ""}` : "";
      };
      streamBatchTranslation = (paragraphs, callbacks) => {
        const port = chrome.runtime.connect({ name: "translate-batch-stream" });
        let settled = false;
        port.onMessage.addListener((message) => {
          if (!message || typeof message !== "object") return;
          const msg = message;
          if (msg.type === "partial" && typeof msg.index === "number" && typeof msg.text === "string") {
            callbacks.onPartial(msg.index, msg.text);
          } else if (msg.type === "paragraph" && typeof msg.index === "number" && typeof msg.text === "string") {
            callbacks.onParagraph(msg.index, msg.text);
          } else if (msg.type === "error") {
            if (settled) return;
            settled = true;
            callbacks.onError(msg.error || "\u6D41\u5F0F\u7FFB\u8BD1\u5931\u8D25\u3002");
            port.disconnect();
          } else if (msg.type === "done") {
            if (settled) return;
            settled = true;
            callbacks.onDone(msg.completedCount ?? 0);
            port.disconnect();
          }
        });
        port.onDisconnect.addListener(() => {
          if (!settled) {
            settled = true;
            callbacks.onError("\u7FFB\u8BD1\u8FDE\u63A5\u5DF2\u4E2D\u65AD\u3002");
          }
        });
        port.postMessage({
          type: "start",
          paragraphs,
          maxBatchSize: callbacks.maxBatchSize,
          pageContext: callbacks.pageContext
        });
        return {
          abort: () => {
            settled = true;
            try {
              port.disconnect();
            } catch {
            }
          }
        };
      };
    }
  });

  // chrome-plugin/src/utils/concurrency.ts
  var BatchingScheduler;
  var init_concurrency = __esm({
    "chrome-plugin/src/utils/concurrency.ts"() {
      "use strict";
      BatchingScheduler = class {
        constructor(options) {
          __publicField(this, "batchSize");
          __publicField(this, "concurrency");
          __publicField(this, "runBatch");
          __publicField(this, "pending", []);
          __publicField(this, "activeWorkers", 0);
          __publicField(this, "idleResolvers", []);
          this.batchSize = options.batchSize;
          this.concurrency = options.concurrency;
          this.runBatch = options.runBatch;
        }
        enqueue(items) {
          this.pending.push(...items);
          void this.drain();
        }
        get pendingCount() {
          return this.pending.length;
        }
        waitForIdle() {
          if (this.pending.length === 0 && this.activeWorkers === 0) return Promise.resolve();
          return new Promise((resolve) => {
            this.idleResolvers.push(resolve);
          });
        }
        clear() {
          this.pending = [];
        }
        async drain() {
          while (this.pending.length > 0 && this.activeWorkers < this.concurrency) {
            const batch = this.pending.splice(0, this.batchSize);
            if (batch.length === 0) continue;
            this.activeWorkers += 1;
            void this.runBatch(batch).catch(() => void 0).finally(() => {
              this.activeWorkers -= 1;
              void this.drain();
              if (this.pending.length === 0 && this.activeWorkers === 0) {
                const resolvers = this.idleResolvers;
                this.idleResolvers = [];
                for (const resolve of resolvers) resolve();
              }
            });
          }
        }
      };
    }
  });

  // chrome-plugin/src/entrypoints/content/trans.ts
  var trans_exports = {};
  __export(trans_exports, {
    restoreAllTranslations: () => restoreAllTranslations,
    stopTranslation: () => stopTranslation,
    translatePage: () => translatePage
  });
  var BATCH_SIZE, CONCURRENCY, VIEWPORT_AHEAD, pageGeneration, pageContext, translatedCount, activeScheduler, activeObserver, activeStreams, sessionCache, sessionLanguage, pendingCacheWrites, flushCacheWrites, startCacheSession, updatePageContext, cancelInFlight, restoreAllTranslations, stopTranslation, sessionBackend, runBatch, isNearViewport, observeOffscreen, translatePage;
  var init_trans = __esm({
    "chrome-plugin/src/entrypoints/content/trans.ts"() {
      "use strict";
      init_translation_core();
      init_translateApi();
      init_config();
      init_providers();
      init_translationState();
      init_translationRenderer();
      init_concurrency();
      init_logger();
      init_translationCache();
      BATCH_SIZE = 5;
      CONCURRENCY = 3;
      VIEWPORT_AHEAD = 300;
      pageGeneration = 0;
      pageContext = "";
      translatedCount = 0;
      activeScheduler = null;
      activeObserver = null;
      activeStreams = /* @__PURE__ */ new Set();
      sessionCache = null;
      sessionLanguage = "";
      pendingCacheWrites = [];
      flushCacheWrites = () => {
        if (!sessionCache || pendingCacheWrites.length === 0) return;
        const writes = pendingCacheWrites;
        pendingCacheWrites = [];
        void saveTranslationCache(sessionCache, writes);
      };
      startCacheSession = async (targetLanguage) => {
        sessionLanguage = targetLanguage;
        sessionCache = await loadTranslationCache();
        pendingCacheWrites = [];
      };
      updatePageContext = () => {
        pageContext = extractPageContext();
      };
      cancelInFlight = () => {
        activeObserver?.disconnect();
        activeObserver = null;
        for (const stream of activeStreams) stream.abort();
        activeStreams.clear();
        activeScheduler?.clear();
        activeScheduler = null;
      };
      restoreAllTranslations = () => {
        pageGeneration += 1;
        cancelInFlight();
        flushCacheWrites();
        for (const element of getActiveElements()) restoreTranslation(element);
      };
      stopTranslation = () => {
        pageGeneration += 1;
        cancelInFlight();
        flushCacheWrites();
      };
      sessionBackend = "openai";
      runBatch = async (items, generation) => {
        const states2 = items.map((item) => beginTranslation(item.element, item.text, item.typography));
        if (sessionBackend === "mt") {
          try {
            const translations = await requestBatchTranslation(items.map((item) => item.text), items.length, pageContext);
            if (generation !== pageGeneration) return;
            for (let i = 0; i < items.length; i += 1) {
              const translation = translations[i]?.trim();
              if (!translation) {
                renderTranslationError(items[i].element, "\u670D\u52A1\u672A\u8FD4\u56DE\u8BE5\u6BB5\u843D\u8BD1\u6587", states2[i].generation);
                continue;
              }
              if (renderTranslation(items[i].element, translation, states2[i].generation, items[i].typography)) {
                translatedCount += 1;
                pendingCacheWrites.push({ language: sessionLanguage, text: items[i].text, translation });
              }
            }
          } catch (error) {
            if (generation !== pageGeneration) return;
            for (let i = 0; i < items.length; i += 1) {
              renderTranslationError(items[i].element, error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF", states2[i].generation);
            }
          }
          return;
        }
        const received = /* @__PURE__ */ new Set();
        if (items.length === 1) {
          try {
            const translation = await requestTranslation(items[0].text);
            if (generation === pageGeneration) {
              if (renderTranslation(items[0].element, translation, states2[0].generation, items[0].typography)) {
                translatedCount += 1;
                pendingCacheWrites.push({ language: sessionLanguage, text: items[0].text, translation });
              }
            }
          } catch (error) {
            if (generation === pageGeneration) {
              renderTranslationError(items[0].element, error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF", states2[0].generation);
            }
          }
          return;
        }
        await new Promise((resolve) => {
          let handle;
          handle = streamBatchTranslation(
            items.map((item) => item.text),
            {
              pageContext,
              onPartial: (index, text) => {
                if (generation !== pageGeneration) return;
                renderPartialTranslation(items[index].element, text, states2[index].generation, items[index].typography);
              },
              onParagraph: (index, text) => {
                if (generation !== pageGeneration) return;
                received.add(index);
                if (renderTranslation(items[index].element, text, states2[index].generation, items[index].typography)) {
                  translatedCount += 1;
                  pendingCacheWrites.push({ language: sessionLanguage, text: items[index].text, translation: text });
                  logger.debug("content.paragraph.success", { index: translatedCount, outputCharacters: text.length });
                }
              },
              onError: (error) => {
                activeStreams.delete(handle);
                if (generation === pageGeneration) {
                  logger.error("content.stream_batch.failure", { size: items.length, error });
                  for (let i = 0; i < items.length; i += 1) {
                    if (!received.has(i)) {
                      renderTranslationError(items[i].element, error, states2[i].generation);
                    }
                  }
                }
                resolve();
              },
              onDone: () => {
                activeStreams.delete(handle);
                if (generation === pageGeneration) {
                  for (let i = 0; i < items.length; i += 1) {
                    if (!received.has(i)) {
                      renderTranslationError(items[i].element, "\u6A21\u578B\u672A\u8FD4\u56DE\u8BE5\u6BB5\u843D\u8BD1\u6587", states2[i].generation);
                    }
                  }
                }
                resolve();
              }
            }
          );
          activeStreams.add(handle);
        });
      };
      isNearViewport = (element) => {
        const rect = element.getBoundingClientRect();
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
        return rect.bottom >= -VIEWPORT_AHEAD && rect.top <= viewportHeight + VIEWPORT_AHEAD;
      };
      observeOffscreen = (items, onVisible) => {
        if (typeof IntersectionObserver === "undefined") return null;
        const pending = /* @__PURE__ */ new Map();
        for (const item of items) pending.set(item.element, item);
        const observer = new IntersectionObserver((entries) => {
          const visible = [];
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const item = pending.get(entry.target);
            if (!item) continue;
            pending.delete(entry.target);
            observer.unobserve(entry.target);
            visible.push(item);
          }
          if (visible.length > 0) onVisible(visible);
        }, { rootMargin: `${VIEWPORT_AHEAD}px 0px` });
        for (const item of items) observer.observe(item.element);
        return observer;
      };
      translatePage = async (maxBatchSize) => {
        updatePageContext();
        const generation = ++pageGeneration;
        cancelInFlight();
        const config = await getConfig();
        await startCacheSession(config.targetLanguage);
        sessionBackend = getProviderMeta(config.providerId).kind === "mt" ? "mt" : "openai";
        const candidates = findTranslationCandidates(document.body, 100);
        logger.info("content.page_translation.start", { generation, candidates: candidates.length, url: location.href });
        translatedCount = 0;
        let skipped = 0;
        let cachedCount = 0;
        const queueable = [];
        for (const candidate of candidates) {
          if (getTranslationState(candidate.element)?.phase === "translated") {
            skipped += 1;
            continue;
          }
          if (sessionCache) {
            const cached = sessionCache[cacheKey(sessionLanguage, candidate.text)];
            if (cached?.t) {
              const state2 = beginTranslation(candidate.element, candidate.text, candidate.typography);
              renderTranslation(candidate.element, cached.t, state2.generation, candidate.typography);
              translatedCount += 1;
              cachedCount += 1;
              continue;
            }
          }
          queueable.push({ text: candidate.text, element: candidate.element, typography: candidate.typography });
        }
        const visible = [];
        const offscreen = [];
        for (const item of queueable) {
          if (isNearViewport(item.element)) visible.push(item);
          else offscreen.push(item);
        }
        const effectiveBatchSize = Math.max(1, Math.min(maxBatchSize ?? BATCH_SIZE, 10));
        const scheduler = new BatchingScheduler({
          batchSize: effectiveBatchSize,
          concurrency: CONCURRENCY,
          runBatch: (items) => runBatch(items, generation)
        });
        activeScheduler = scheduler;
        let scrollEnqueued = 0;
        scheduler.enqueue(visible);
        if (offscreen.length > 0) {
          const observer = observeOffscreen(offscreen, (batch) => {
            if (generation !== pageGeneration) return;
            scrollEnqueued += batch.length;
            scheduler.enqueue(batch);
          });
          if (observer) {
            activeObserver = observer;
          } else {
            scheduler.enqueue(offscreen);
            scrollEnqueued = offscreen.length;
          }
        }
        await scheduler.waitForIdle();
        flushCacheWrites();
        const deferred = Math.max(0, offscreen.length - scrollEnqueued);
        logger.info("content.page_translation.complete", { generation, translated: translatedCount, cached: cachedCount, skipped, deferred });
        return { translated: translatedCount, skipped, deferred, cached: cachedCount };
      };
    }
  });

  // chrome-plugin/src/styles/overlayTokens.ts
  var OVERLAY_TOKENS_CSS;
  var init_overlayTokens = __esm({
    "chrome-plugin/src/styles/overlayTokens.ts"() {
      "use strict";
      OVERLAY_TOKENS_CSS = `
  --overlay-surface: rgba(17, 17, 20, 0.94);
  --overlay-surface-solid: #17171a;
  --overlay-border: rgba(255, 255, 255, 0.14);
  --overlay-label: #f2f2f4;
  --overlay-label-2: #b9b9c0;
  --overlay-success: #12a35f;
  --overlay-danger: #ff6b5e;
  --overlay-radius-sm: 8px;
  --overlay-radius-md: 12px;
  --duration-fast: 120ms;
  --duration-base: 200ms;
  --ease-standard: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
`;
    }
  });

  // chrome-plugin/src/entrypoints/content/floatingButton.ts
  var FLOAT_HOST_ID, FLOAT_POSITION_KEY, DRAG_THRESHOLD_PX, FLOAT_SIZE_DEFAULT2, FLOAT_SIZE_MIN2, FLOAT_SIZE_MAX2, FLOAT_OPACITY_DEFAULT2, FLOAT_OPACITY_MIN2, FLOAT_OPACITY_MAX2, DOCK_SIZE, DOCK_THRESHOLD_PX, LONG_PRESS_MS, clamp, DEFAULT_GAP, buildShadowMarkup, readStoredPosition, persistPosition, shadowRoots, appearanceAppliers, applyFloatAppearance, applyFabState, mountFloatingButton, syncFloatingButtonState;
  var init_floatingButton = __esm({
    "chrome-plugin/src/entrypoints/content/floatingButton.ts"() {
      "use strict";
      init_floatLogo();
      init_overlayTokens();
      FLOAT_HOST_ID = "moyi-float-control";
      FLOAT_POSITION_KEY = "moyi-float-position";
      DRAG_THRESHOLD_PX = 4;
      FLOAT_SIZE_DEFAULT2 = 32;
      FLOAT_SIZE_MIN2 = 26;
      FLOAT_SIZE_MAX2 = 48;
      FLOAT_OPACITY_DEFAULT2 = 0.9;
      FLOAT_OPACITY_MIN2 = 0.4;
      FLOAT_OPACITY_MAX2 = 1;
      DOCK_SIZE = 24;
      DOCK_THRESHOLD_PX = 10;
      LONG_PRESS_MS = 600;
      clamp = (value, min, max) => Math.min(Math.max(value, min), max);
      DEFAULT_GAP = 16;
      buildShadowMarkup = () => `
  <style>
    :host { all: initial; ${OVERLAY_TOKENS_CSS} }
    .fab {
      position: fixed;
      left: ${DEFAULT_GAP}px;
      top: ${DEFAULT_GAP}px;
      z-index: 2147483000;
      /* \u5927\u5C0F\u4E0E\u900F\u660E\u5EA6\u7531 CSS \u53D8\u91CF\u9A71\u52A8\uFF1A\u8BBE\u7F6E\u53D8\u66F4\u65F6\u4EC5\u66F4\u65B0\u53D8\u91CF\uFF0C\u51E0\u4F55/\u5438\u9644\u8BA1\u7B97\u540C\u6B65\u7528\u540C\u503C */
      width: var(--moyi-fab-size, 32px);
      height: var(--moyi-fab-size, 32px);
      margin: 0;
      padding: 0;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 50%;
      background: var(--overlay-surface-solid);
      /* \u60AC\u6D6E\u9634\u5F71\uFF1A\u8D34\u5730\u63A5\u89E6\u9634\u5F71 + \u73AF\u5883\u6269\u6563\u9634\u5F71\uFF0C\u5F62\u6210\u6D6E\u8D77\u611F\uFF1B\u60AC\u505C\u52A0\u6DF1 */
      box-shadow:
        0 2px 5px -2px rgba(0, 0, 0, 0.28),
        0 10px 22px -10px rgba(0, 0, 0, 0.4);
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
      touch-action: none;
      /* \u521D\u59CB\u4E0D\u53EF\u89C1\uFF1A\u5148\u6309\u9ED8\u8BA4\u4F4D\u6302\u8F7D\u3001\u5F02\u6B65\u6062\u590D\u5B58\u50A8\u4F4D\u7F6E\u540E\u518D\u6DE1\u5165\uFF0C\u907F\u514D\u300C\u9ED8\u8BA4\u4F4D\u95EA\u73B0\u300D */
      opacity: 0;
      transition: width var(--duration-base) var(--ease-standard), border-radius var(--duration-base) var(--ease-standard), opacity var(--duration-base) var(--ease-standard), box-shadow var(--duration-base) var(--ease-standard);
    }
    .fab.ready { opacity: var(--moyi-fab-opacity, 0.9); }
    .fab:active { cursor: grabbing; }
    /* \u4EA4\u4E92\u77AC\u95F4\u5168\u663E\uFF1A\u534A\u900F\u660E\u53EA\u4E3A\u9605\u8BFB\u65F6\u4E0D\u788D\u773C\uFF0C\u64CD\u4F5C\u65F6\u523B\u5FC5\u987B\u6E05\u6670 */
    .fab:hover,
    .fab:active { opacity: 1; }
    /* \u952E\u76D8\u53EF\u8FBE\uFF1A\u6309\u94AE\u662F\u539F\u751F <button>\uFF0C\u7126\u70B9\u73AF\u5FC5\u987B\u53EF\u89C1 */
    .fab:focus-visible {
      outline: 2px solid var(--color-accent, #0a84ff);
      outline-offset: 2px;
    }
    .fab:hover { box-shadow: 0 4px 9px -3px rgba(0, 0, 0, 0.3), 0 18px 34px -12px rgba(0, 0, 0, 0.5); }
    /* \u54C1\u724C logo\uFF1A\u968F\u5BB9\u5668\u5F62\u72B6\u88C1\u5207\uFF08\u6B63\u5706 \u2194 \u5438\u9644\u80F6\u56CA\uFF09\uFF0Ccover \u4FDD\u8BC1\u5438\u9644\u53D8\u7A84\u65F6\u4E0D\u62C9\u4F38\u53D8\u5F62 */
    .logo {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
      border-radius: inherit;
      pointer-events: none;
      transition: border-radius 0.18s ease;
    }
    /* \u7FFB\u8BD1\u72B6\u6001\u5FBD\u7AE0\uFF1A\u7EFF\u8272\u5BF9\u53F7\uFF08\u53C2\u8003\u6C89\u6D78\u5F0F\u7FFB\u8BD1\uFF09\uFF0C\u767D\u8272\u63CF\u8FB9\u5708\u4FDD\u8BC1\u5728\u4EFB\u610F\u9875\u9762\u5E95\u8272\u4E0A\u53EF\u8FA8 */
    .badge {
      position: absolute;
      right: -3px;
      bottom: -3px;
      width: 15px;
      height: 15px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: var(--overlay-success);
      box-shadow:
        0 0 0 2px rgba(255, 255, 255, 0.92),
        0 1px 3px rgba(0, 0, 0, 0.35);
      opacity: 0;
      transform: scale(0.4);
      /* \u56DE\u5F39\u66F2\u7EBF\u662F\u5168\u9879\u76EE\u552F\u4E00\u6807\u6CE8\u4F8B\u5916\uFF08Apple HIG\uFF1A\u72B6\u6001\u5FBD\u7AE0\u5141\u8BB8\u5F39\u6027\u53CD\u9988\uFF09 */
      transition: opacity var(--duration-fast) var(--ease-standard), transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
      pointer-events: none;
    }
    .badge svg { width: 9px; height: 9px; display: block; }
    .fab.translated .badge { opacity: 1; transform: scale(1); }
    /* \u5438\u9644\u505C\u9760\uFF1A\u8D34\u8FB9\u7D27\u51D1\u80F6\u56CA\uFF0C\u4E3B\u4F53\u59CB\u7EC8\u5728\u89C6\u53E3\u5185\u53EF\u89C1 */
    .fab.docked-left,
    .fab.docked-right {
      width: ${DOCK_SIZE}px;
      border-radius: var(--overlay-radius-md);
      cursor: pointer;
    }
    /* \u60AC\u505C\u5C55\u5F00\u4E3A\u5B8C\u6574\u6309\u94AE */
    .fab.docked-left:hover,
    .fab.docked-right:hover {
      width: var(--moyi-fab-size, 32px);
      border-radius: 50%;
    }
    /* \u7BAD\u5934\u6307\u793A\u53EF\u5C55\u5F00\u65B9\u5411\uFF1A\u8986\u76D6\u5728 logo \u5207\u7247\u4E0A\uFF0C\u52A0\u6295\u5F71\u4FDD\u8BC1\u53EF\u8BFB */
    .hint {
      position: absolute;
      inset: 0;
      display: none;
      align-items: center;
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
      pointer-events: none;
    }
    .fab.docked-left .hint,
    .fab.docked-right .hint { display: flex; }
    .fab.docked-left .hint { justify-content: flex-start; padding-left: 4px; }
    .fab.docked-left .hint::before { content: '\u2039'; }
    .fab.docked-right .hint { justify-content: flex-end; padding-right: 4px; }
    .fab.docked-right .hint::after { content: '\u203A'; }
    /* \u5438\u9644\u6001\u5FBD\u7AE0\u7565\u7F29\u5C0F\uFF0C\u907F\u514D\u55A7\u5BBE\u593A\u4E3B */
    .fab.docked-left .badge,
    .fab.docked-right .badge {
      right: -4px;
      bottom: -4px;
      width: 12px;
      height: 12px;
    }
    @media print {
      .fab { display: none !important; }
    }
    /* \u51CF\u5F31\u52A8\u6001\u6548\u679C\uFF1Adocument \u7EA7\u6837\u5F0F\u8868\u591F\u4E0D\u5230 closed shadow\uFF0C\u8FD9\u91CC\u81EA\u884C\u5173\u505C */
    @media (prefers-reduced-motion: reduce) {
      .fab, .fab * { transition: none !important; animation: none !important; }
    }
  </style>
  <button class="fab" type="button" aria-label="\u7FFB\u8BD1\u5F53\u524D\u9875" title="\u7FFB\u8BD1\u5F53\u524D\u9875">
    <img class="logo" alt="" draggable="false" src="${FLOAT_LOGO_DATA_URI}">
    <span class="hint" aria-hidden="true"></span>
    <span class="badge" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.6 6.4l2.4 2.4 4.4-5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
  </button>
`;
      readStoredPosition = async () => {
        try {
          const stored = await chrome.storage.local.get(FLOAT_POSITION_KEY);
          const value = stored[FLOAT_POSITION_KEY];
          if (!value) return null;
          if (!Number.isFinite(value.x) || !Number.isFinite(value.y)) return null;
          return { x: value.x, y: value.y, dock: value.dock === "left" || value.dock === "right" ? value.dock : null };
        } catch {
          return null;
        }
      };
      persistPosition = async (position) => {
        try {
          await chrome.storage.local.set({ [FLOAT_POSITION_KEY]: position });
        } catch {
        }
      };
      shadowRoots = /* @__PURE__ */ new WeakMap();
      appearanceAppliers = /* @__PURE__ */ new WeakMap();
      applyFloatAppearance = (appearance) => {
        const host2 = document.getElementById(FLOAT_HOST_ID);
        if (!host2) return;
        appearanceAppliers.get(host2)?.(appearance);
      };
      applyFabState = (fab, translated) => {
        fab.classList.toggle("translated", translated);
        const label = translated ? "\u79FB\u9664\u8BD1\u6587" : "\u7FFB\u8BD1\u5F53\u524D\u9875";
        fab.setAttribute("aria-label", label);
        fab.setAttribute("title", label);
      };
      mountFloatingButton = (options) => {
        const existing = document.getElementById(FLOAT_HOST_ID);
        if (existing) existing.remove();
        const host2 = document.createElement("div");
        host2.id = FLOAT_HOST_ID;
        host2.style.cssText = "all: initial; position: static;";
        const shadow = host2.attachShadow({ mode: "closed" });
        shadowRoots.set(host2, shadow);
        shadow.innerHTML = buildShadowMarkup();
        const fab = shadow.querySelector(".fab");
        let dock = null;
        let currentSize = clamp(
          Math.round(options.appearance?.size ?? FLOAT_SIZE_DEFAULT2),
          FLOAT_SIZE_MIN2,
          FLOAT_SIZE_MAX2
        );
        let currentOpacity = clamp(
          options.appearance?.opacity ?? FLOAT_OPACITY_DEFAULT2,
          FLOAT_OPACITY_MIN2,
          FLOAT_OPACITY_MAX2
        );
        const applyAppearance = (next) => {
          if (next.size !== void 0) {
            currentSize = clamp(Math.round(next.size), FLOAT_SIZE_MIN2, FLOAT_SIZE_MAX2);
            fab.style.setProperty("--moyi-fab-size", `${currentSize}px`);
            if (!dock) {
              const left = Number.parseFloat(fab.style.left);
              const top = Number.parseFloat(fab.style.top);
              if (Number.isFinite(left)) fab.style.left = `${clamp(left, 0, window.innerWidth - currentSize)}px`;
              if (Number.isFinite(top)) fab.style.top = `${clamp(top, 0, window.innerHeight - currentSize)}px`;
            }
          }
          if (next.opacity !== void 0) {
            currentOpacity = clamp(next.opacity, FLOAT_OPACITY_MIN2, FLOAT_OPACITY_MAX2);
            fab.style.setProperty("--moyi-fab-opacity", String(currentOpacity));
          }
        };
        appearanceAppliers.set(host2, applyAppearance);
        applyAppearance({ size: currentSize, opacity: currentOpacity });
        const applyDock = (next, baseX) => {
          dock = next;
          fab.classList.toggle("docked-left", next === "left");
          fab.classList.toggle("docked-right", next === "right");
          if (next === "left") {
            fab.style.left = "0px";
            fab.style.right = "auto";
            fab.style.top = `${anchorY}px`;
          } else if (next === "right") {
            fab.style.right = "0px";
            fab.style.left = "auto";
            fab.style.top = `${anchorY}px`;
          } else {
            fab.style.right = "auto";
            fab.style.left = `${clamp(baseX, 0, window.innerWidth - currentSize)}px`;
            fab.style.top = `${anchorY}px`;
          }
        };
        let dragging = false;
        let dragged = false;
        let startX = 0;
        let startY = 0;
        let baseLeft = 0;
        let baseTop = 0;
        let lastDragLeft = 0;
        let anchorY = 0;
        let pressTimer;
        let longPressFired = false;
        let suppressClick = false;
        const cancelLongPress = () => {
          if (pressTimer !== void 0) {
            window.clearTimeout(pressTimer);
            pressTimer = void 0;
          }
        };
        const onPointerDown = (event) => {
          if (event.button !== 0) return;
          suppressClick = false;
          dragging = true;
          dragged = false;
          startX = event.clientX;
          startY = event.clientY;
          if (dock) applyDock(null, lastDragLeft);
          const rect = fab.getBoundingClientRect();
          baseLeft = rect.left;
          baseTop = rect.top;
          lastDragLeft = baseLeft;
          if (typeof fab.setPointerCapture === "function") fab.setPointerCapture(event.pointerId);
          if (options.onLongPress) {
            longPressFired = false;
            cancelLongPress();
            pressTimer = window.setTimeout(() => {
              pressTimer = void 0;
              longPressFired = true;
              options.onLongPress?.();
            }, LONG_PRESS_MS);
          }
        };
        const onPointerMove = (event) => {
          if (!dragging) return;
          const dx = event.clientX - startX;
          const dy = event.clientY - startY;
          if (Math.abs(dx) > DRAG_THRESHOLD_PX || Math.abs(dy) > DRAG_THRESHOLD_PX) {
            dragged = true;
            cancelLongPress();
          }
          if (dragged) {
            const nextLeft = clamp(baseLeft + dx, 0, window.innerWidth - currentSize);
            lastDragLeft = nextLeft;
            fab.style.right = "auto";
            fab.style.left = `${nextLeft}px`;
            fab.style.top = `${clamp(baseTop + dy, 0, window.innerHeight - currentSize)}px`;
          }
        };
        const onPointerUp = (event) => {
          if (!dragging) return;
          dragging = false;
          suppressClick = true;
          cancelLongPress();
          if (typeof fab.hasPointerCapture === "function" && fab.hasPointerCapture(event.pointerId)) {
            fab.releasePointerCapture(event.pointerId);
          }
          if (longPressFired) {
            longPressFired = false;
            return;
          }
          if (dragged) {
            anchorY = Math.round(parseFloat(fab.style.top) || 0);
            const distanceToLeft = lastDragLeft;
            const distanceToRight = window.innerWidth - (lastDragLeft + currentSize);
            if (distanceToLeft <= DOCK_THRESHOLD_PX) {
              applyDock("left", lastDragLeft);
              void persistPosition({ x: lastDragLeft, y: anchorY, dock: "left" });
            } else if (distanceToRight <= DOCK_THRESHOLD_PX) {
              applyDock("right", lastDragLeft);
              void persistPosition({ x: lastDragLeft, y: anchorY, dock: "right" });
            } else {
              void persistPosition({ x: lastDragLeft, y: anchorY, dock: null });
            }
            return;
          }
          void options.onToggle();
        };
        const onClick = () => {
          if (suppressClick) {
            suppressClick = false;
            return;
          }
          void options.onToggle();
        };
        fab.addEventListener("pointerdown", onPointerDown);
        fab.addEventListener("pointermove", onPointerMove);
        fab.addEventListener("pointerup", onPointerUp);
        fab.addEventListener("click", onClick);
        const restore = (position) => {
          lastDragLeft = position.x;
          anchorY = position.y;
          fab.style.left = `${clamp(position.x, 0, window.innerWidth - currentSize)}px`;
          fab.style.top = `${clamp(position.y, 0, window.innerHeight - currentSize)}px`;
          applyDock(position.dock, position.x);
        };
        void readStoredPosition().then((position) => {
          if (position) restore(position);
          fab.classList.add("ready");
        });
        const syncState = () => {
          applyFabState(fab, options.isTranslated());
        };
        document.documentElement.appendChild(host2);
        syncState();
        return () => {
          cancelLongPress();
          fab.removeEventListener("pointerdown", onPointerDown);
          fab.removeEventListener("pointermove", onPointerMove);
          fab.removeEventListener("pointerup", onPointerUp);
          fab.removeEventListener("click", onClick);
          host2.remove();
        };
      };
      syncFloatingButtonState = (options) => {
        const host2 = document.getElementById(FLOAT_HOST_ID);
        if (!host2) return;
        const shadow = shadowRoots.get(host2);
        if (!shadow) return;
        const fab = shadow.querySelector(".fab");
        if (!fab) return;
        applyFabState(fab, options.isTranslated());
      };
    }
  });

  // chrome-plugin/src/entrypoints/content/main.ts
  var main_exports = {};
  __export(main_exports, {
    default: () => main_default
  });
  var SHORTCUT_DEBOUNCE_MS, shortcutTranslate, shortcutRestore, lastShortcutTriggerAt, applyShortcuts, refreshConfig, handlePageShortcut, hasAnyTranslation, main_default;
  var init_main = __esm({
    "chrome-plugin/src/entrypoints/content/main.ts"() {
      "use strict";
      init_config();
      init_shortcuts();
      init_trans();
      init_translationRenderer();
      init_floatingButton();
      SHORTCUT_DEBOUNCE_MS = 500;
      shortcutTranslate = "";
      shortcutRestore = "";
      lastShortcutTriggerAt = 0;
      applyShortcuts = (config) => {
        shortcutTranslate = config.shortcuts.translate;
        shortcutRestore = config.shortcuts.restore;
      };
      refreshConfig = async () => {
        const config = await getConfig();
        applyTranslationStyles(toTranslationTheme(config));
        applyShortcuts(config);
        applyFloatAppearance({ size: config.floatSize, opacity: config.floatOpacity });
      };
      handlePageShortcut = (event) => {
        if (!event.isTrusted) return;
        const combo = describeKeyEvent(event);
        if (!combo) return;
        const target = combo === shortcutTranslate ? "translate" : combo === shortcutRestore ? "restore" : null;
        if (!target) return;
        const now2 = Date.now();
        if (now2 - lastShortcutTriggerAt < SHORTCUT_DEBOUNCE_MS) return;
        lastShortcutTriggerAt = now2;
        event.preventDefault();
        event.stopPropagation();
        if (target === "translate") {
          void translatePage().catch((error) => {
            console.error("[\u58A8\u8BD1] \u5FEB\u6377\u952E\u7FFB\u8BD1\u5931\u8D25", error);
          });
        } else {
          restoreAllTranslations();
        }
      };
      hasAnyTranslation = () => document.querySelectorAll("[data-personal-translator-owned]").length > 0;
      main_default = defineContentScript({
        // 收敛注入范围：仅在 http/https 网页注入；file/内部页面不留悬浮按钮与页面级监听
        matches: ["http://*/*", "https://*/*"],
        runAt: "document_idle",
        main() {
          chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
            const type = message?.type;
            if (type === "translate-page") {
              const maxBatchSize = message?.maxBatchSize ?? 5;
              void translatePage(maxBatchSize).then((result) => sendResponse({ ok: true, ...result })).catch((error) => {
                sendResponse({ ok: false, error: error instanceof Error ? error.message : "\u7FFB\u8BD1\u5931\u8D25\u3002" });
              });
              return true;
            }
            if (type === "restore-page") {
              restoreAllTranslations();
              sendResponse({ ok: true });
              return false;
            }
            if (type === "stop-translation") {
              stopTranslation();
              sendResponse({ ok: true });
              return false;
            }
            return false;
          });
          void refreshConfig();
          chrome.storage.onChanged.addListener((changes, areaName) => {
            if (areaName !== "local" || !changes[CONFIG_STORAGE_KEY]) return;
            void refreshConfig();
          });
          window.addEventListener("keydown", handlePageShortcut, true);
          const longPressHook = globalThis.__moyiOnFloatLongPress;
          const floatOptions = {
            isTranslated: hasAnyTranslation,
            onToggle: () => {
              if (hasAnyTranslation()) {
                restoreAllTranslations();
              } else {
                void translatePage().catch((error) => {
                  console.error("[\u58A8\u8BD1] \u60AC\u6D6E\u6309\u94AE\u7FFB\u8BD1\u5931\u8D25", error);
                });
              }
            },
            ...longPressHook ? { onLongPress: longPressHook } : {}
          };
          const unmountFloat = mountFloatingButton(floatOptions);
          let stateTimer;
          const observer = new MutationObserver(() => {
            window.clearTimeout(stateTimer);
            stateTimer = window.setTimeout(() => syncFloatingButtonState(floatOptions), 120);
          });
          observer.observe(document.body, { childList: true, subtree: true });
          const dispose = () => {
            observer.disconnect();
            if (stateTimer) window.clearTimeout(stateTimer);
            unmountFloat();
            window.removeEventListener("keydown", handlePageShortcut, true);
          };
          window.addEventListener("pagehide", dispose, { once: true });
        }
      });
    }
  });

  // userscript/src/compat/gm.ts
  var warnedNoGm = false;
  var getGm = () => {
    if (typeof GM_getValue === "function" && typeof GM_setValue === "function") {
      return {
        getValue: GM_getValue,
        setValue: GM_setValue,
        deleteValue: typeof GM_deleteValue === "function" ? GM_deleteValue : () => {
        },
        xmlhttpRequest: typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null
      };
    }
    if (!warnedNoGm) {
      warnedNoGm = true;
      console.debug("[PersonalTranslator] GM API \u4E0D\u53EF\u7528\uFF0C\u5B58\u50A8\u964D\u7EA7\u4E3A\u7AD9\u70B9\u7EA7\u3002");
    }
    return null;
  };
  var hasGmXhr = () => {
    const api = getGm();
    return api !== null && typeof api.xmlhttpRequest === "function";
  };
  var getAddValueChangeListener = () => typeof GM_addValueChangeListener === "function" ? GM_addValueChangeListener : null;
  var getRegisterMenuCommand = () => typeof GM_registerMenuCommand === "function" ? GM_registerMenuCommand : null;

  // userscript/src/compat/storageShim.ts
  var LOCAL_PREFIX = "moyi:gm-fallback:";
  var memoryStore = /* @__PURE__ */ new Map();
  var readRaw = (key) => {
    const api = getGm();
    if (api) {
      try {
        return api.getValue(key);
      } catch {
      }
    }
    try {
      const raw = window.localStorage.getItem(LOCAL_PREFIX + key);
      return raw === null ? void 0 : JSON.parse(raw);
    } catch {
      return memoryStore.get(key);
    }
  };
  var writeRaw = (key, value) => {
    const api = getGm();
    if (api) {
      try {
        if (value === void 0) api.deleteValue(key);
        else api.setValue(key, value);
        return;
      } catch {
      }
    }
    try {
      if (value === void 0) window.localStorage.removeItem(LOCAL_PREFIX + key);
      else window.localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(value) ?? "null");
    } catch {
      if (value === void 0) memoryStore.delete(key);
      else memoryStore.set(key, value);
    }
  };
  var listeners = /* @__PURE__ */ new Set();
  var fireListeners = (changes) => {
    for (const listener of [...listeners]) {
      try {
        listener(changes, "local");
      } catch {
      }
    }
  };
  var installStorageShim = () => {
    const holder = window;
    holder.chrome ?? (holder.chrome = {});
    const chrome2 = holder.chrome;
    chrome2.storage = {
      local: {
        get: async (keys) => {
          const requested = keys === null || keys === void 0 ? [] : Array.isArray(keys) ? keys : [keys];
          const result = {};
          for (const key of requested) {
            const value = readRaw(key);
            if (value !== void 0) result[key] = value;
          }
          return result;
        },
        set: async (items) => {
          const changes = {};
          for (const [key, value] of Object.entries(items)) {
            const oldValue = readRaw(key);
            writeRaw(key, value);
            changes[key] = { oldValue, newValue: value };
          }
          fireListeners(changes);
        },
        remove: async (keys) => {
          const list = Array.isArray(keys) ? keys : [keys];
          const changes = {};
          for (const key of list) {
            const oldValue = readRaw(key);
            writeRaw(key, void 0);
            changes[key] = { oldValue, newValue: void 0 };
          }
          fireListeners(changes);
        }
      },
      onChanged: {
        addListener: (listener) => {
          listeners.add(listener);
        },
        removeListener: (listener) => {
          listeners.delete(listener);
        }
      }
    };
  };
  var watchKeyForRemoteChanges = (keys) => {
    const addListener = getAddValueChangeListener();
    if (!addListener) return;
    for (const key of keys) {
      try {
        addListener(
          key,
          (_key, oldValue, newValue, remote) => {
            if (!remote) return;
            fireListeners({ [key]: { oldValue, newValue } });
          }
        );
      } catch {
      }
    }
  };

  // userscript/src/compat/busShim.ts
  var messageListeners = /* @__PURE__ */ new Set();
  var portListeners = /* @__PURE__ */ new Set();
  var sendMessage = async (message) => new Promise((resolve) => {
    const sendResponse = (response) => resolve(response);
    for (const listener of [...messageListeners]) {
      let responded = false;
      const wrapped = (response) => {
        if (responded) return;
        responded = true;
        sendResponse(response);
      };
      const wantsAsync = listener(message, { id: "local" }, wrapped);
      if (!wantsAsync && !responded) {
        continue;
      }
      if (responded || wantsAsync) return;
    }
    resolve(void 0);
  });
  var installBusShim = () => {
    const holder = window;
    holder.chrome ?? (holder.chrome = {});
    const chrome2 = holder.chrome;
    chrome2.runtime = {
      sendMessage: (message) => sendMessage(message),
      onMessage: {
        addListener: (listener) => {
          messageListeners.add(listener);
        },
        removeListener: (listener) => {
          messageListeners.delete(listener);
        }
      },
      onConnect: {
        addListener: (listener) => {
          portListeners.add(listener);
        }
      },
      connect: (details) => {
        const name = details?.name ?? "";
        const clientSide = {
          name,
          postMessage: () => {
          },
          disconnect: () => {
          },
          onMessage: { addListener: () => {
          } },
          onDisconnect: { addListener: () => {
          } }
        };
        const serverSide = {
          name,
          postMessage: () => {
          },
          disconnect: () => {
          },
          onMessage: { addListener: () => {
          } },
          onDisconnect: { addListener: () => {
          } }
        };
        const clientMessageListeners = /* @__PURE__ */ new Set();
        const serverMessageListeners = /* @__PURE__ */ new Set();
        const clientDisconnectListeners = /* @__PURE__ */ new Set();
        const serverDisconnectListeners = /* @__PURE__ */ new Set();
        clientSide.postMessage = (message) => {
          for (const l of [...serverMessageListeners]) l(message);
        };
        serverSide.postMessage = (message) => {
          for (const l of [...clientMessageListeners]) l(message);
        };
        const closeClient = () => {
          for (const l of [...clientDisconnectListeners]) l();
        };
        const closeServer = () => {
          for (const l of [...serverDisconnectListeners]) l();
        };
        clientSide.disconnect = () => {
          closeServer();
        };
        serverSide.disconnect = () => {
          closeClient();
        };
        clientSide.onMessage.addListener = (l) => {
          clientMessageListeners.add(l);
        };
        serverSide.onMessage.addListener = (l) => {
          serverMessageListeners.add(l);
        };
        clientSide.onDisconnect.addListener = (l) => {
          clientDisconnectListeners.add(l);
        };
        serverSide.onDisconnect.addListener = (l) => {
          serverDisconnectListeners.add(l);
        };
        for (const listener of [...portListeners]) {
          try {
            listener(serverSide);
          } catch {
          }
        }
        return clientSide;
      }
    };
  };

  // userscript/src/compat/fetchShim.ts
  var parseResponseHeaders = (raw) => {
    const map = /* @__PURE__ */ new Map();
    for (const line of raw.split(/\r?\n/)) {
      const index = line.indexOf(":");
      if (index <= 0) continue;
      const name = line.slice(0, index).trim().toLowerCase();
      const value = line.slice(index + 1).trim();
      if (name) map.set(name, value);
    }
    return map;
  };
  var gmFetch = (input, init) => new Promise((resolve, reject) => {
    const api = getGm();
    if (!api || typeof api.xmlhttpRequest !== "function") {
      window.fetch(input, init).then(
        (response) => resolve({
          ok: response.ok,
          status: response.status,
          headers: { get: (name) => response.headers.get(name) },
          text: () => response.text(),
          json: () => response.json()
        })
      ).catch((error) => reject(error));
      return;
    }
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? init.body : void 0;
    const headers = {};
    if (init?.headers) {
      new Headers(init.headers).forEach((value, name) => {
        headers[name] = value;
      });
    }
    const signal = init?.signal ?? void 0;
    let settled = false;
    let handle = null;
    const abortFromSignal = () => {
      try {
        handle?.abort();
      } catch {
      }
    };
    if (signal) {
      if (signal.aborted) {
        reject(new DOMException("The operation was aborted.", "AbortError"));
        return;
      }
      signal.addEventListener("abort", abortFromSignal, { once: true });
    }
    try {
      handle = api.xmlhttpRequest({
        method,
        url,
        headers,
        data: body,
        signal,
        onload: (response) => {
          if (settled) return;
          settled = true;
          resolve({
            ok: response.status >= 200 && response.status < 300,
            status: response.status,
            headers: { get: (name) => parseResponseHeaders(response.responseHeaders).get(name.toLowerCase()) ?? null },
            text: async () => response.responseText ?? "",
            json: async () => JSON.parse(response.responseText ?? "null")
          });
        },
        onerror: () => {
          if (settled) return;
          settled = true;
          reject(new TypeError("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF08GM_xmlhttpRequest\uFF09\uFF0C\u8BF7\u68C0\u67E5\u63A5\u53E3\u5730\u5740\u4E0E\u7F51\u7EDC\u3002"));
        },
        onabort: () => {
          if (settled) return;
          settled = true;
          reject(new DOMException("The operation was aborted.", "AbortError"));
        },
        ontimeout: () => {
          if (settled) return;
          settled = true;
          reject(new DOMException("The operation was aborted due to timeout.", "AbortError"));
        }
      });
    } catch (error) {
      settled = true;
      reject(error instanceof Error ? error : new TypeError("GM_xmlhttpRequest \u8C03\u7528\u5931\u8D25\u3002"));
    }
  });
  var installFetchShim = () => {
    const scope = globalThis;
    scope.fetch = gmFetch;
  };

  // chrome-plugin/src/service/templates.ts
  init_prompts();
  var SYSTEM_PROMPT = [
    "You are a professional translator.",
    "Output only the translation, without explanations or introductory text.",
    "Preserve paragraph structure and meaningful formatting.",
    "Keep proper nouns, code, URLs, file names, and identifiers unchanged."
  ].join(" ");
  var buildMessages = (input, targetLanguage, promptOptions) => {
    const systemPrompt = promptOptions ? `${SYSTEM_PROMPT} ${buildStyleGuidance(promptOptions.promptStyle, promptOptions.useCustomPrompt, promptOptions.customPrompt)}` : SYSTEM_PROMPT;
    return [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Translate the following text into ${targetLanguage}. If it is already in the target language, return it unchanged.

${input}`
      }
    ];
  };
  var FORMAT_CONTRACT = [
    "In the output, wrap each translated paragraph in the SAME numbered tag, preserving the exact order.",
    "Output format: <paragraph_1>translation</paragraph_1><paragraph_2>translation</paragraph_2>...",
    "Output only the translations with their tags, with no explanations, labels, numbering outside tags, or introductory text."
  ];
  var buildBatchSystemPrompt = (targetLanguage, promptOptions) => {
    const lines = [
      "You are a professional translator.",
      "You will receive multiple paragraphs of text, each enclosed in numbered tags like <paragraph_1>, <paragraph_2>, etc.",
      "Translate every paragraph into " + targetLanguage + ".",
      "If a paragraph is already in the target language, return it unchanged.",
      "Keep proper nouns, code, URLs, file names, and identifiers unchanged."
    ];
    if (promptOptions) {
      lines.push(buildStyleGuidance(promptOptions.promptStyle, promptOptions.useCustomPrompt, promptOptions.customPrompt));
    }
    lines.push(...FORMAT_CONTRACT);
    return lines.join(" ");
  };
  var buildBatchMessages = (paragraphs, targetLanguage, context, promptOptions) => [
    { role: "system", content: buildBatchSystemPrompt(targetLanguage, promptOptions) },
    {
      role: "user",
      content: `${context ? context + "\n\n" : ""}Translate these ${paragraphs.length} paragraphs, each wrapped in a numbered tag:
${paragraphs.map((p, i) => `<paragraph_${i + 1}>${p}</paragraph_${i + 1}>`).join("\n")}`
    }
  ];

  // chrome-plugin/src/service/common.ts
  init_logger();
  var TranslationServiceError = class extends Error {
    constructor(message, status) {
      super(message);
      __publicField(this, "status", status);
      this.name = "TranslationServiceError";
    }
  };
  var isTrustedPlaintextHost = (hostname) => {
    const host2 = hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
    if (host2 === "localhost" || host2 === "::1") return true;
    if (host2.endsWith(".local")) return true;
    let ipv4 = null;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host2)) {
      ipv4 = host2;
    } else if (host2.startsWith("::ffff:")) {
      const tail = host2.slice("::ffff:".length);
      if (/^\d+\.\d+\.\d+\.\d+$/.test(tail)) {
        ipv4 = tail;
      } else {
        const hex32 = /^([0-9a-f]{1,4})(?::([0-9a-f]{1,4}))?$/i.exec(tail);
        if (hex32) {
          const hi = Number.parseInt(hex32[1], 16);
          const lo = Number.parseInt(hex32[2] ?? "0", 16);
          ipv4 = `${hi >>> 8 & 255}.${hi & 255}.${lo >>> 8 & 255}.${lo & 255}`;
        }
      }
    }
    if (ipv4) {
      const parts = ipv4.split(".").map(Number);
      if (parts[0] === 127) return true;
      if (parts[0] === 10) return true;
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
      if (parts[0] === 192 && parts[1] === 168) return true;
      return false;
    }
    if (/^fe[89ab][0-9a-f]:/i.test(host2)) return true;
    if (/^f[cd][0-9a-f]{2}:/i.test(host2)) return true;
    return false;
  };
  var validateEndpointUrl = (endpoint) => {
    const trimmed = endpoint.trim();
    if (!trimmed) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\uFF08Base URL\uFF09\u3002");
    let url;
    try {
      url = new URL(trimmed);
    } catch {
      throw new TranslationServiceError("\u63A5\u53E3\u5730\u5740\u4E0D\u662F\u6709\u6548\u7684 URL\uFF0C\u5E94\u4EE5 https:// \u5F00\u5934\u3002");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new TranslationServiceError("\u63A5\u53E3\u5730\u5740\u534F\u8BAE\u4E0D\u53D7\u652F\u6301\uFF0C\u4EC5\u5141\u8BB8 https://\uFF08\u5185\u7F51\u670D\u52A1\u53EF\u7528 http://\u5185\u7F51\u5730\u5740\uFF09\u3002");
    }
    if (url.username || url.password) {
      throw new TranslationServiceError("\u63A5\u53E3\u5730\u5740\u4E0D\u5E94\u5305\u542B\u7528\u6237\u540D\u6216\u5BC6\u7801\u3002");
    }
    if (url.protocol === "http:" && !isTrustedPlaintextHost(url.hostname)) {
      throw new TranslationServiceError("http:// \u4EC5\u5141\u8BB8\u672C\u673A\u4E0E\u5185\u7F51\u5730\u5740\uFF08localhost / 127.0.0.1 / 10.x / 172.16~31.x / 192.168.x / *.local\uFF09\uFF0C\u516C\u7F51\u5730\u5740\u5FC5\u987B\u4F7F\u7528 https:// \u4EE5\u514D API Key \u660E\u6587\u4F20\u8F93\u3002");
    }
    return trimmed;
  };
  var OLLAMA_LOCAL_PORT = "11434";
  var OLLAMA_LOCAL_HOSTNAMES = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "::1"]);
  var appendOllamaVersionRoot = (base) => {
    try {
      const url = new URL(base);
      if (url.port !== OLLAMA_LOCAL_PORT) return base;
      const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
      if (!OLLAMA_LOCAL_HOSTNAMES.has(hostname)) return base;
      const path = url.pathname.replace(/\/+$/, "");
      if (path !== "" && path !== "/") return base;
      return `${url.origin}/v1`;
    } catch {
      return base;
    }
  };
  var normalizeBaseUrl = (endpoint) => {
    validateEndpointUrl(endpoint);
    const trimmed = endpoint.trim().replace(/\/+$/, "");
    const withoutSuffix = trimmed.endsWith("/chat/completions") ? trimmed.slice(0, -"/chat/completions".length) : trimmed;
    return appendOllamaVersionRoot(withoutSuffix);
  };
  var normalizeEndpoint = (endpoint) => `${normalizeBaseUrl(endpoint)}/chat/completions`;
  var extractStreamDeltaContent = (json) => {
    const choices = Array.isArray(json.choices) ? json.choices : [];
    const first = choices[0];
    if (!first || typeof first !== "object") return void 0;
    const delta = first.delta;
    if (delta && typeof delta === "object" && typeof delta.content === "string" && delta.content) {
      return delta.content;
    }
    return void 0;
  };
  var collectFrames = (lines) => {
    const frames = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let jsonText = trimmed;
      if (jsonText.startsWith("data:")) jsonText = jsonText.slice(5).trim();
      if (!jsonText || jsonText === "[DONE]") continue;
      try {
        frames.push(JSON.parse(jsonText));
      } catch {
      }
    }
    return frames;
  };
  var reduceFrames = (frames) => {
    const deltas = frames.filter((frame) => Boolean(frame && typeof frame === "object")).map(extractStreamDeltaContent).filter((part) => Boolean(part));
    if (deltas.length > 0) return { payload: { content: deltas.join("") }, mode: "sse" };
    return { payload: frames[frames.length - 1], mode: "sse" };
  };
  var parseResponseBody = (text) => {
    const withoutBom = text.replace(/^\uFEFF/, "");
    const trimmed = withoutBom.trim();
    if (!trimmed) return { payload: void 0, mode: "none" };
    try {
      return { payload: JSON.parse(trimmed), mode: "json" };
    } catch {
      const frames = collectFrames(trimmed.split(/\r\n|[\r\n]/));
      if (frames.length > 0) return reduceFrames(frames);
      const embedded = extractFirstJsonObject(withoutBom);
      if (embedded !== null) {
        try {
          return { payload: JSON.parse(embedded), mode: "json" };
        } catch {
        }
      }
      return { payload: void 0, mode: "none" };
    }
  };
  var extractFirstJsonObject = (text) => {
    const start = text.indexOf("{");
    if (start < 0) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i += 1) {
      const char = text[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) return text.slice(start, i + 1);
      }
    }
    return null;
  };
  var throwHttpError = (status, detail) => {
    if (status === 429) {
      const resetHint = /reset after (\d+)s/i.exec(detail);
      throw new TranslationServiceError(
        resetHint ? `\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF08429\uFF09\uFF0C\u8BF7\u7EA6 ${resetHint[1]} \u79D2\u540E\u91CD\u8BD5\uFF0C\u6216\u68C0\u67E5\u4E2D\u8F6C\u6E20\u9053\u7684\u901F\u7387\u9650\u5236\u3002\u539F\u59CB\u9519\u8BEF\uFF1A${detail}` : `\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF08429\uFF09\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u68C0\u67E5\u4E2D\u8F6C\u6E20\u9053\u7684\u901F\u7387\u9650\u5236\u3001API Key \u989D\u5EA6\u4E0E\u5E76\u53D1\u914D\u7F6E\u3002\u539F\u59CB\u9519\u8BEF\uFF1A${detail}`,
        status
      );
    }
    throw new TranslationServiceError(`\u7FFB\u8BD1\u670D\u52A1\u8BF7\u6C42\u5931\u8D25 (${status})${detail ? `\uFF1A${detail}` : ""}`, status);
  };
  var contentToText = (value) => {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (!Array.isArray(value)) return void 0;
    const parts = value.map((part) => {
      if (typeof part === "string") return part;
      if (!part || typeof part !== "object") return "";
      const item = part;
      return [item.text, item.content, item.value].find((candidate) => typeof candidate === "string" && candidate.trim()) ?? "";
    }).filter(Boolean);
    return parts.length ? parts.join("").trim() : void 0;
  };
  var extractTranslationContent = (payload) => {
    if (!payload || typeof payload !== "object") return void 0;
    const value = payload;
    const direct = [value.output_text, value.text, value.content, value.result].map(contentToText).find(Boolean);
    if (direct) return { content: direct, source: "text" };
    const choices = Array.isArray(value.choices) ? value.choices : [];
    for (const choice of choices) {
      if (!choice || typeof choice !== "object") continue;
      const item = choice;
      const message = item.message;
      if (message && typeof message === "object") {
        const msg = message;
        const content = contentToText(msg.content);
        if (content) return { content, source: "content" };
        const refusal = contentToText(msg.refusal);
        if (refusal) return { content: refusal, source: "refusal" };
        const reasoning = contentToText(msg.reasoning);
        if (reasoning) return { content: reasoning, source: "reasoning" };
      }
      const choiceText = contentToText(item.text) ?? contentToText(item.content) ?? contentToText(item.reasoning);
      if (choiceText) {
        const source = item.reasoning ? "reasoning" : "text";
        return { content: choiceText, source };
      }
    }
    const output = Array.isArray(value.output) ? value.output : [];
    for (const item of output) {
      if (!item || typeof item !== "object") continue;
      const content = item.content;
      const result = contentToText(content) ?? contentToText(item.text);
      if (result) return { content: result, source: "content" };
    }
    return void 0;
  };
  var describeChoicesDetail = (payload) => {
    if (!payload || typeof payload !== "object") return "\u65E0\u54CD\u5E94\u4F53";
    const value = payload;
    const choices = Array.isArray(value.choices) ? value.choices : [];
    if (choices.length === 0) return "choices \u4E3A\u7A7A\u6570\u7EC4";
    const first = choices[0];
    const finishReason = first.finish_reason ?? first.finish_reason ?? "undefined";
    const message = first.message;
    if (message && typeof message === "object") {
      const msgKeys = Object.keys(message);
      const contentVal = typeof message.content === "string" ? `"${message.content.slice(0, 80)}"` : typeof message.content === "undefined" ? "undefined" : String(message.content);
      const refusalVal = typeof message.refusal === "string" ? `"${message.refusal.slice(0, 80)}"` : typeof message.refusal === "undefined" ? "undefined" : String(message.refusal);
      return `finish_reason=${finishReason}; message keys=[${msgKeys.join(",")}] content=${contentVal} refusal=${refusalVal}`;
    }
    const keys = Object.keys(first);
    const firstText = contentToText(first.text) ?? contentToText(first.content);
    return `finish_reason=${finishReason}; choice keys=[${keys.join(",")}] text=${firstText ?? "none"}`;
  };
  var describeUnrecognizedHint = (payload) => {
    if (!payload || typeof payload !== "object") return null;
    const rawChoices = payload.choices;
    const choices = Array.isArray(rawChoices) ? rawChoices : [];
    const first = choices[0];
    if (!first || typeof first !== "object") return null;
    const message = first.message;
    const finish = first.finish_reason;
    const content = message ? contentToText(message.content) : void 0;
    const reasoningContent = message ? message.reasoning_content : void 0;
    if (finish === "length" && !content && typeof reasoningContent === "string" && reasoningContent.trim()) {
      return "\u770B\u8D77\u6765\u6A21\u578B\u628A\u8F93\u51FA\u914D\u989D\u7528\u5728\u4E86\u601D\u7EF4\u94FE\u4E0A\uFF08\u6B63\u6587\u4E3A\u7A7A\u4E14 finish_reason=length\uFF09\uFF1A\u8BF7\u6C42\u53EF\u80FD\u8F6E\u6362\u5230\u4E86\u63A8\u7406\u6A21\u578B\uFF0C\u6216\u7F51\u5173\u672A\u900F\u4F20\u300C\u5173\u95ED\u63A8\u7406\u300D\u8BBE\u7F6E\u3002\u8BF7\u6539\u9009\u666E\u901A\u6A21\u578B\uFF0C\u786E\u8BA4\u5DF2\u5F00\u542F\u300C\u5173\u95ED\u63A8\u7406\u6A21\u5F0F\u300D\uFF0C\u6216\u5728\u7F51\u5173/\u670D\u52A1\u5546\u4FA7\u5173\u95ED\u8BE5\u6A21\u578B\u7684\u601D\u7EF4\u94FE\u540E\u91CD\u8BD5\u3002";
    }
    if (finish === "stop" && !content && !contentToText(message?.refusal)) {
      return "\u6A21\u578B\u8FD4\u56DE\u4E86\u7A7A\u6B63\u6587\uFF08finish_reason=stop\uFF09\uFF1A\u53EF\u80FD\u662F\u5185\u5BB9\u88AB\u7B56\u7565\u62D2\u7EDD\u6216\u7A7A\u56DE\u590D\uFF0C\u8BF7\u68C0\u67E5\u539F\u6587\u540E\u91CD\u8BD5\uFF1B\u82E5\u4F7F\u7528\u6A21\u578B\u805A\u5408\u8F6E\u6362\uFF0C\u5EFA\u8BAE\u786E\u8BA4\u672A\u9009\u4E2D\u63A8\u7406\u6A21\u578B\u3002";
    }
    return null;
  };
  var buildUnrecognizedMessage = (payload, detail) => {
    const base = `\u7FFB\u8BD1\u670D\u52A1\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u7ED3\u679C\uFF0C\u9876\u5C42\u5B57\u6BB5\uFF1A${describeResponseShape(payload)}\uFF0C\u9009\u62E9\u8BE6\u60C5\uFF1A${detail}\u3002`;
    const hint = describeUnrecognizedHint(payload);
    if (hint) return `${base}${hint}`;
    return `${base}\u5982\u8BE5\u5B57\u6BB5\u663E\u793A content=null \u6216 finish_reason=stop\uFF0C\u8BF4\u660E\u6A21\u578B\u89E6\u53D1\u4E86\u5185\u5BB9\u62D2\u7EDD\u7B56\u7565\uFF0C\u8BF7\u68C0\u67E5\u539F\u6587\u6216\u8054\u7CFB\u6A21\u578B\u63D0\u4F9B\u5546\u3002`;
  };
  var describeResponseShape = (payload) => {
    if (!payload || typeof payload !== "object") return typeof payload;
    return Object.keys(payload).slice(0, 12).join(", ") || "\u7A7A\u5BF9\u8C61";
  };
  var testOpenAICompatibleConnection = async (request, signal) => {
    return translateWithOpenAICompatible({
      ...request,
      text: "hi",
      maxTokens: 16
    }, signal);
  };
  var translateWithOpenAICompatible = async (request, signal) => {
    if (!request.apiKey.trim()) throw new TranslationServiceError("\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u586B\u5199 API Key\u3002");
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199 API Endpoint\u3002");
    if (!request.model.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002");
    if (!request.text.trim()) return "";
    const controller = new AbortController();
    const startedAt = Date.now();
    const url = normalizeEndpoint(request.endpoint);
    const maxTokens = request.maxTokens ?? 8192;
    const disableReasoning = request.disableReasoning ?? false;
    const requestOverrides = disableReasoning ? { enable_thinking: false, thinking: { type: "disabled" } } : {};
    logger.info("provider.request.start", {
      url,
      model: request.model,
      targetLanguage: request.targetLanguage,
      inputCharacters: request.text.length,
      maxTokens,
      disableReasoning
    });
    const timeout = globalThis.setTimeout(() => controller.abort(), 3e4);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${request.apiKey}`
        },
        body: JSON.stringify({
          model: request.model,
          temperature: 0,
          max_tokens: maxTokens,
          ...requestOverrides,
          messages: buildMessages(request.text, request.targetLanguage, {
            promptStyle: request.promptStyle,
            useCustomPrompt: request.useCustomPrompt,
            customPrompt: request.customPrompt
          })
        })
      });
      logger.info("provider.response.received", {
        status: response.status,
        ok: response.ok,
        durationMs: Date.now() - startedAt
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        logger.error("provider.response.http_error", { status: response.status, detail });
        throwHttpError(response.status, detail);
      }
      const bodyText = await response.text();
      const parsed = parseResponseBody(bodyText);
      logger.debug("provider.response.parsed", { mode: parsed.mode, bytes: bodyText.length });
      if (parsed.mode === "none") {
        throw new TranslationServiceError(
          buildUnparseableBodyMessage(bodyText, "\u7FFB\u8BD1\u670D\u52A1")
        );
      }
      const payload = parsed.payload;
      logger.debug("provider.response.shape", { keys: payload && typeof payload === "object" ? Object.keys(payload) : typeof payload });
      const extraction = extractTranslationContent(payload);
      if (!extraction) {
        const detail = describeChoicesDetail(payload);
        logger.error("provider.response.unrecognized", { shape: describeResponseShape(payload), choices: detail });
        throw new TranslationServiceError(buildUnrecognizedMessage(payload, detail));
      }
      if (extraction.source === "reasoning") {
        logger.info("provider.response.reasoning_extracted", { durationMs: Date.now() - startedAt, outputCharacters: extraction.content.length, model: request.model });
      }
      logger.info("provider.request.success", { durationMs: Date.now() - startedAt, outputCharacters: extraction.content.length });
      return extraction.content;
    } catch (error) {
      logger.error("provider.request.failure", { durationMs: Date.now() - startedAt, error });
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("\u6A21\u578B\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5 Endpoint\u3001\u7F51\u7EDC\u6216\u6A21\u578B\u670D\u52A1\u3002");
      }
      throw error;
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };
  var buildUnparseableBodyMessage = (bodyText, serviceLabel) => {
    const head = bodyText.slice(0, 120);
    const tail = bodyText.slice(-120);
    return `${serviceLabel}\u8FD4\u56DE\u4E86\u65E0\u6CD5\u89E3\u6790\u7684\u5185\u5BB9\uFF08\u54CD\u5E94\u4F53\u5934\uFF1A${head}${tail ? `\uFF1B\u5C3E\uFF1A${tail}` : ""}\uFF09\u3002\u82E5\u670D\u52A1\u5546\u4EE5 SSE \u6D41\u5F0F\u8FD4\u56DE\uFF0C\u8BF7\u68C0\u67E5\u4E2D\u8F6C\u662F\u5426\u5F3A\u5236\u5F00\u542F\u6D41\u5F0F\u8F93\u51FA\u3002`;
  };
  var extractTaggedTranslations = (raw, count) => {
    const results = new Array(count).fill("");
    for (let i = 1; i <= count; i++) {
      const regex = new RegExp(`<paragraph_${i}>([\\s\\S]*?)</paragraph_${i}>`);
      const match = raw.match(regex);
      if (match) {
        results[i - 1] = match[1].trim();
      } else {
        logger.error("provider.batch_tag.missing", { paragraphIndex: i, total: count, rawPreview: raw.slice(0, 300) });
      }
    }
    const filled = results.filter((t) => t.length > 0).length;
    if (filled < count) {
      logger.warn("provider.batch_split.partial", { expected: count, got: filled });
    }
    return results;
  };
  var translateBatchWithOpenAICompatible = async (request, signal) => {
    const maxBatchSize = Math.min(request.maxBatchSize ?? 10, 20);
    const results = new Array(request.paragraphs.length).fill("");
    const allParagraphs = request.paragraphs;
    let batchIndex = 0;
    for (let i = 0; i < allParagraphs.length; i += maxBatchSize) {
      if (signal?.aborted) {
        throw new TranslationServiceError("\u6279\u91CF\u7FFB\u8BD1\u5DF2\u53D6\u6D88\u3002");
      }
      const batchStart = i;
      const batchEnd = Math.min(i + maxBatchSize, allParagraphs.length);
      const batch = allParagraphs.slice(batchStart, batchEnd);
      const startedAt = Date.now();
      logger.info("provider.batch.start", {
        batchIndex: batchIndex++,
        batchSize: batch.length,
        totalBatches: Math.ceil(allParagraphs.length / maxBatchSize)
      });
      try {
        const rawResponse = await requestBatch(batch, { ...request, pageContext: request.pageContext }, signal);
        const translations = extractTaggedTranslations(rawResponse, batch.length);
        for (let j = 0; j < batch.length; j++) {
          results[batchStart + j] = translations[j];
        }
        logger.info("provider.batch.success", {
          batchIndex: batchIndex - 1,
          durationMs: Date.now() - startedAt,
          outputCharacters: rawResponse.length
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : "\u6279\u91CF\u7FFB\u8BD1\u5931\u8D25";
        for (let j = 0; j < batch.length; j++) {
          results[batchStart + j] = `\u7FFB\u8BD1\u5931\u8D25\uFF1A${msg}`;
        }
      }
    }
    return results;
  };
  var requestBatch = async (paragraphs, request, signal) => {
    if (!request.apiKey.trim()) throw new TranslationServiceError("\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u586B\u5199 API Key\u3002");
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199 API Endpoint\u3002");
    if (!request.model.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002");
    const controller = new AbortController();
    const startedAt = Date.now();
    const url = normalizeEndpoint(request.endpoint);
    const maxTokens = request.maxTokens ?? 8192;
    const disableReasoning = request.disableReasoning ?? false;
    const requestOverrides = disableReasoning ? { enable_thinking: false, thinking: { type: "disabled" } } : {};
    const context = (request.pageContext ?? "").trim();
    const contextSuffix = context ? `Context for translation: ${context}` : "";
    logger.info("provider.request.start", {
      url,
      model: request.model,
      targetLanguage: request.targetLanguage,
      inputCharacters: paragraphs.join(" ").length,
      maxTokens,
      disableReasoning,
      isBatch: true,
      batchSize: paragraphs.length,
      hasContext: Boolean(context)
    });
    const timeout = globalThis.setTimeout(() => controller.abort(), 3e4);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${request.apiKey}`
        },
        body: JSON.stringify({
          model: request.model,
          temperature: 0,
          max_tokens: maxTokens,
          ...requestOverrides,
          messages: buildBatchMessages(paragraphs, request.targetLanguage, contextSuffix, { promptStyle: request.promptStyle, useCustomPrompt: request.useCustomPrompt, customPrompt: request.customPrompt })
        })
      });
      logger.info("provider.response.received", {
        status: response.status,
        ok: response.ok,
        durationMs: Date.now() - startedAt
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        logger.error("provider.response.http_error", { status: response.status, detail });
        throwHttpError(response.status, detail);
      }
      const bodyText = await response.text();
      const parsed = parseResponseBody(bodyText);
      logger.debug("provider.response.parsed", { mode: parsed.mode, bytes: bodyText.length });
      if (parsed.mode === "none") {
        throw new TranslationServiceError(
          buildUnparseableBodyMessage(bodyText, "\u7FFB\u8BD1\u670D\u52A1")
        );
      }
      const payload = parsed.payload;
      const extraction = extractTranslationContent(payload);
      if (!extraction) {
        const detail = describeChoicesDetail(payload);
        logger.error("provider.response.unrecognized", { shape: describeResponseShape(payload), choices: detail });
        throw new TranslationServiceError(buildUnrecognizedMessage(payload, detail));
      }
      logger.info("provider.request.success", { durationMs: Date.now() - startedAt, outputCharacters: extraction.content.length, isBatch: true });
      return extraction.content;
    } catch (error) {
      logger.error("provider.request.failure", { durationMs: Date.now() - startedAt, error });
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("\u6A21\u578B\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5 Endpoint\u3001\u7F51\u7EDC\u6216\u6A21\u578B\u670D\u52A1\u3002");
      }
      throw error;
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };
  var createTagStreamParser = (count) => {
    let buffer = "";
    const completed = /* @__PURE__ */ new Set();
    const firstIncomplete = () => {
      for (let i = 1; i <= count; i += 1) {
        if (!completed.has(i)) return i;
      }
      return count + 1;
    };
    const push = (chunk) => {
      buffer += chunk;
      const events = [];
      for (let i = 1; i <= count; i += 1) {
        if (completed.has(i)) continue;
        const openTag = `<paragraph_${i}>`;
        const closeTag = `</paragraph_${i}>`;
        const openIndex = buffer.indexOf(openTag);
        if (openIndex === -1) continue;
        const closeIndex = buffer.indexOf(closeTag, openIndex);
        if (closeIndex === -1) continue;
        completed.add(i);
        const text = buffer.slice(openIndex + openTag.length, closeIndex).trim();
        events.push({ completed: { index: i - 1, text } });
      }
      const current = firstIncomplete();
      if (current <= count) {
        const openTag = `<paragraph_${current}>`;
        const closeTag = `</paragraph_${current}>`;
        const openIndex = buffer.indexOf(openTag);
        if (openIndex !== -1 && buffer.indexOf(closeTag, openIndex) === -1) {
          const text = buffer.slice(openIndex + openTag.length).replace(/<[^>]*$/, "").trim();
          if (text) events.push({ partial: { index: current - 1, text } });
        }
      }
      if (current > 1) {
        const closeTag = `</paragraph_${current - 1}>`;
        const closeIndex = buffer.indexOf(closeTag);
        if (closeIndex !== -1) buffer = buffer.slice(closeIndex + closeTag.length);
      }
      return events;
    };
    return { push, getCompletedCount: () => completed.size };
  };
  var extractStreamDelta = (json) => {
    const choices = Array.isArray(json.choices) ? json.choices : [];
    const first = choices[0];
    if (!first || typeof first !== "object") return void 0;
    const delta = first.delta;
    if (delta && typeof delta === "object" && typeof delta.content === "string" && delta.content) {
      return delta.content;
    }
    if (typeof first.text === "string" && first.text) return first.text;
    const message = first.message;
    if (message && typeof message === "object") {
      return contentToText(message.content);
    }
    return void 0;
  };
  var streamTranslateBatch = async (request, handlers, signal) => {
    if (!request.apiKey.trim()) throw new TranslationServiceError("\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u586B\u5199 API Key\u3002");
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199 API Endpoint\u3002");
    if (!request.model.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002");
    const paragraphs = request.paragraphs;
    if (paragraphs.length === 0) return { completedCount: 0 };
    const controller = new AbortController();
    const startedAt = Date.now();
    const url = normalizeEndpoint(request.endpoint);
    const maxTokens = request.maxTokens ?? 8192;
    const disableReasoning = request.disableReasoning ?? false;
    const requestOverrides = disableReasoning ? { enable_thinking: false, thinking: { type: "disabled" } } : {};
    const context = (request.pageContext ?? "").trim();
    const contextSuffix = context ? `Context for translation: ${context}` : "";
    const parser = createTagStreamParser(paragraphs.length);
    logger.info("provider.stream.start", {
      url,
      model: request.model,
      targetLanguage: request.targetLanguage,
      inputCharacters: paragraphs.join(" ").length,
      maxTokens,
      disableReasoning,
      batchSize: paragraphs.length,
      hasContext: Boolean(context)
    });
    const timeout = globalThis.setTimeout(() => controller.abort(), 3e4);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    const dispatchEvents = (delta) => {
      for (const event of parser.push(delta)) {
        if (event.completed) handlers.onParagraph(event.completed.index, event.completed.text);
        else if (event.partial) handlers.onPartial(event.partial.index, event.partial.text);
      }
    };
    try {
      const response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${request.apiKey}`
        },
        body: JSON.stringify({
          model: request.model,
          temperature: 0,
          max_tokens: maxTokens,
          stream: true,
          ...requestOverrides,
          messages: buildBatchMessages(paragraphs, request.targetLanguage, contextSuffix, { promptStyle: request.promptStyle, useCustomPrompt: request.useCustomPrompt, customPrompt: request.customPrompt })
        })
      });
      logger.info("provider.stream.response.received", {
        status: response.status,
        ok: response.ok,
        contentType: response.headers.get("content-type") ?? "",
        durationMs: Date.now() - startedAt
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        logger.error("provider.stream.http_error", { status: response.status, detail });
        throwHttpError(response.status, detail);
      }
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.body || contentType.includes("application/json")) {
        logger.warn("provider.stream.fallback_json", { contentType, hasBody: Boolean(response.body) });
        const bodyText = await response.text();
        const parsed = parseResponseBody(bodyText);
        if (parsed.mode === "none") {
          throw new TranslationServiceError(
            buildUnparseableBodyMessage(bodyText, "\u7FFB\u8BD1\u670D\u52A1")
          );
        }
        const payload = parsed.payload;
        const extraction = extractTranslationContent(payload);
        if (!extraction) {
          const detail = describeChoicesDetail(payload);
          throw new TranslationServiceError(buildUnrecognizedMessage(payload, detail));
        }
        const translations = extractTaggedTranslations(extraction.content, paragraphs.length);
        for (let i = 0; i < translations.length; i += 1) {
          if (translations[i]) handlers.onParagraph(i, translations[i]);
        }
        return { completedCount: translations.filter(Boolean).length };
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";
      const handleSseLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) return;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") return;
        try {
          const json = JSON.parse(data);
          const delta = extractStreamDelta(json);
          if (delta) dispatchEvents(delta);
        } catch {
        }
      };
      try {
        for (; ; ) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() ?? "";
          for (const line of lines) handleSseLine(line);
        }
        sseBuffer += decoder.decode();
        if (sseBuffer) handleSseLine(sseBuffer);
      } finally {
        void reader.cancel().catch(() => void 0);
      }
      const completedCount = parser.getCompletedCount();
      logger.info("provider.stream.success", {
        durationMs: Date.now() - startedAt,
        completedCount,
        expected: paragraphs.length
      });
      return { completedCount };
    } catch (error) {
      logger.error("provider.stream.failure", { durationMs: Date.now() - startedAt, error });
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("\u6A21\u578B\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5 Endpoint\u3001\u7F51\u7EDC\u6216\u6A21\u578B\u670D\u52A1\u3002");
      }
      throw error;
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };

  // chrome-plugin/src/service/deepl.ts
  init_logger();
  var REQUEST_TIMEOUT_MS = 3e4;
  var deeplTargetLang = (targetLanguage) => {
    switch (targetLanguage) {
      case "\u7B80\u4F53\u4E2D\u6587":
        return "ZH";
      case "\u7E41\u9AD4\u4E2D\u6587":
        return "ZH-HANT";
      case "English":
        return "EN";
      case "\u65E5\u672C\u8A9E":
        return "JA";
      case "\uD55C\uAD6D\uC5B4":
        return "KO";
      default:
        return "ZH";
    }
  };
  var normalizeDeeplEndpoint = (endpoint) => endpoint.trim().replace(/\/+$/, "");
  var buildRequest = (request) => {
    const url = `${normalizeDeeplEndpoint(request.endpoint)}/translate`;
    const body = JSON.stringify({
      text: request.texts,
      target_lang: deeplTargetLang(request.targetLanguage)
    });
    return { url, body };
  };
  var throwDeeplHttpError = (status, detail) => {
    if (status === 429) {
      throw new TranslationServiceError(`DeepL \u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF08429\uFF09\uFF1A${detail || "\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u68C0\u67E5\u5957\u9910\u989D\u5EA6\u3002"}`, status);
    }
    throw new TranslationServiceError(`\u7FFB\u8BD1\u670D\u52A1\u8BF7\u6C42\u5931\u8D25 (${status})${detail ? `\uFF1A${detail}` : ""}`, status);
  };
  var translateWithDeepl = async (request, signal) => {
    if (!request.apiKey.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199 API Key\u3002");
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
    validateEndpointUrl(request.endpoint);
    const texts = request.texts.filter((text) => text.trim().length > 0);
    if (texts.length === 0) return [];
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    const { url, body } = buildRequest({ ...request, texts });
    logger.info("provider.deepl.request.start", {
      url,
      inputCharacters: texts.join(" ").length,
      targetLang: deeplTargetLang(request.targetLanguage)
    });
    try {
      const response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `DeepL-Auth-Key ${request.apiKey}`
        },
        body
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        logger.error("provider.deepl.http_error", { status: response.status, detail });
        throwDeeplHttpError(response.status, detail);
      }
      const payload = await response.json();
      const translations = Array.isArray(payload.translations) ? payload.translations.map((item) => typeof item?.text === "string" ? item.text : "") : [];
      logger.info("provider.deepl.request.success", { outputCharacters: translations.join("").length });
      return translations;
    } catch (error) {
      logger.error("provider.deepl.request.failure", { error });
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("DeepL \u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216\u63A5\u53E3\u5730\u5740\u3002");
      }
      throw error;
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };
  var testDeeplConnection = async (request, signal) => {
    const texts = await translateWithDeepl({ ...request, texts: ["hi"] }, signal);
    logger.info("provider.deepl.connection_test.success", { returnedCharacters: texts[0]?.length ?? 0 });
    return texts[0] ?? "";
  };
  var deeplAdapter = {
    id: "deepl",
    maxBatchSize: 20,
    maxItemBytes: 5e3,
    async translateBatch(texts, request, signal) {
      const indices = [];
      const nonEmpty = [];
      texts.forEach((text, index) => {
        if (text.trim().length > 0) {
          indices.push(index);
          nonEmpty.push(text);
        }
      });
      if (nonEmpty.length === 0) return texts.map(() => "");
      const result = await translateWithDeepl(
        {
          apiKey: request.apiKey,
          endpoint: request.endpoint,
          targetLanguage: request.targetLanguage,
          texts: nonEmpty
        },
        signal
      );
      const out = new Array(texts.length).fill("");
      indices.forEach((index, k) => {
        out[index] = result[k] ?? "";
      });
      return out;
    },
    async testConnection(request, signal) {
      return testDeeplConnection(request, signal);
    }
  };

  // chrome-plugin/src/service/tencent.ts
  var TENCENT_API_VERSION = "2018-03-21";
  var TENCENT_SERVICE = "tmt";
  var TENCENT_MAX_ITEM_BYTES = 2e3;
  var TENCENT_SAFE_ITEM_BYTES = 1800;
  var TENCENT_MAX_ITEMS_PER_CALL = 200;
  var TENCENT_RETRY_DELAYS_MS = [1e3, 3e3];
  var REQUEST_TIMEOUT_MS2 = 3e4;
  var tencentTargetLang = (targetLanguage) => {
    switch (targetLanguage) {
      case "\u7B80\u4F53\u4E2D\u6587":
        return "zh";
      case "\u7E41\u9AD4\u4E2D\u6587":
        return "zh-TW";
      case "English":
        return "en";
      case "\u65E5\u672C\u8A9E":
        return "ja";
      case "\uD55C\uAD6D\uC5B4":
        return "ko";
      default:
        return "zh";
    }
  };
  var SHA256_K = new Uint32Array([
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ]);
  var rotr32 = (value, shift) => value >>> shift | value << 32 - shift;
  var utf8 = (value) => new TextEncoder().encode(value);
  var sha256Bytes = (bytes) => {
    const h = new Uint32Array([
      1779033703,
      3144134277,
      1013904242,
      2773480762,
      1359893119,
      2600822924,
      528734635,
      1541459225
    ]);
    const bitLength = bytes.length * 8;
    const total = Math.ceil((bytes.length + 9) / 64) * 64;
    const data = new Uint8Array(total);
    data.set(bytes);
    data[bytes.length] = 128;
    const view = new DataView(data.buffer);
    view.setUint32(total - 8, Math.floor(bitLength / 4294967296) >>> 0);
    view.setUint32(total - 4, bitLength >>> 0);
    const w = new Uint32Array(64);
    for (let offset = 0; offset < total; offset += 64) {
      for (let t = 0; t < 16; t += 1) w[t] = view.getUint32(offset + t * 4);
      for (let t = 16; t < 64; t += 1) {
        const s0 = rotr32(w[t - 15], 7) ^ rotr32(w[t - 15], 18) ^ w[t - 15] >>> 3;
        const s1 = rotr32(w[t - 2], 17) ^ rotr32(w[t - 2], 19) ^ w[t - 2] >>> 10;
        w[t] = w[t - 16] + s0 + w[t - 7] + s1 >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let t = 0; t < 64; t += 1) {
        const bigS1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        const ch = e & f ^ ~e & g;
        const temp1 = hh + bigS1 + ch + SHA256_K[t] + w[t] >>> 0;
        const bigS0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        const maj = a & b ^ a & c ^ b & c;
        const temp2 = bigS0 + maj >>> 0;
        hh = g;
        g = f;
        f = e;
        e = d + temp1 >>> 0;
        d = c;
        c = b;
        b = a;
        a = temp1 + temp2 >>> 0;
      }
      h[0] = h[0] + a >>> 0;
      h[1] = h[1] + b >>> 0;
      h[2] = h[2] + c >>> 0;
      h[3] = h[3] + d >>> 0;
      h[4] = h[4] + e >>> 0;
      h[5] = h[5] + f >>> 0;
      h[6] = h[6] + g >>> 0;
      h[7] = h[7] + hh >>> 0;
    }
    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    for (let i = 0; i < 8; i += 1) outView.setUint32(i * 4, h[i]);
    return out;
  };
  var hmacSha256 = (key, data) => {
    const normalized = key.length > 64 ? sha256Bytes(key) : key;
    const ipad = new Uint8Array(64).fill(54);
    const opad = new Uint8Array(64).fill(92);
    for (let i = 0; i < normalized.length; i += 1) {
      ipad[i] ^= normalized[i];
      opad[i] ^= normalized[i];
    }
    const inner = new Uint8Array(ipad.length + data.length);
    inner.set(ipad);
    inner.set(data, ipad.length);
    const innerHash = sha256Bytes(inner);
    const outer = new Uint8Array(opad.length + innerHash.length);
    outer.set(opad);
    outer.set(innerHash, opad.length);
    return sha256Bytes(outer);
  };
  var bytesToHex = (bytes) => Array.from(bytes).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  var buildTc3Signing = (input) => {
    const timestamp = input.timestamp ?? Math.floor(Date.now() / 1e3);
    const date = new Date(timestamp * 1e3).toISOString().slice(0, 10);
    const canonicalHeaders = `content-type:application/json; charset=utf-8
host:${input.host}
`;
    const signedHeaders = "content-type;host";
    const hashedPayload = bytesToHex(sha256Bytes(utf8(input.payload)));
    const canonicalRequest = ["POST", "/", "", canonicalHeaders, signedHeaders, hashedPayload].join("\n");
    const credentialScope = `${date}/${TENCENT_SERVICE}/tc3_request`;
    const stringToSign = [
      "TC3-HMAC-SHA256",
      String(timestamp),
      credentialScope,
      bytesToHex(sha256Bytes(utf8(canonicalRequest)))
    ].join("\n");
    const secretDate = hmacSha256(utf8(`TC3${input.secretKey}`), utf8(date));
    const secretService = hmacSha256(secretDate, utf8(TENCENT_SERVICE));
    const secretSigning = hmacSha256(secretService, utf8("tc3_request"));
    const signature = bytesToHex(hmacSha256(secretSigning, utf8(stringToSign)));
    const authorization = `TC3-HMAC-SHA256 Credential=${input.secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return { authorization, timestamp, date };
  };
  var mapTencentError = (code, message) => {
    const detail = message || code;
    if (/^(AuthFailure|Signature)/i.test(code)) {
      return new TranslationServiceError(
        `\u817E\u8BAF\u7FFB\u8BD1\u9274\u6743\u5931\u8D25\uFF08${code}\uFF09\uFF1ASecretId / SecretKey \u53EF\u80FD\u6709\u8BEF\u6216\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u5230\u8BBE\u7F6E\u4E2D\u68C0\u67E5\u3002\u539F\u59CB\u4FE1\u606F\uFF1A${detail}`
      );
    }
    if (/LimitExceeded|RequestLimit/i.test(code)) {
      return new TranslationServiceError(
        `\u817E\u8BAF\u7FFB\u8BD1\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF08${code}\uFF09\uFF1A\u5DF2\u81EA\u52A8\u91CD\u8BD5\u4ECD\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\u539F\u59CB\u4FE1\u606F\uFF1A${detail}`
      );
    }
    if (/^(FailedOperation|InvalidParameter|ResourceNotFound|UnauthorizedOperation|UnsupportedOperation)/i.test(code)) {
      return new TranslationServiceError(`\u817E\u8BAF\u7FFB\u8BD1\u8BF7\u6C42\u88AB\u62D2\u7EDD\uFF08${code}\uFF09\uFF1A${detail}`);
    }
    return new TranslationServiceError(`\u817E\u8BAF\u7FFB\u8BD1\u670D\u52A1\u9519\u8BEF\uFF08${code}\uFF09\uFF1A${detail}`);
  };
  var parseTencentResponse = (text) => {
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new TranslationServiceError(`\u817E\u8BAF\u7FFB\u8BD1\u8FD4\u56DE\u4E86\u65E0\u6CD5\u89E3\u6790\u7684\u5185\u5BB9\uFF08\u524D 120 \u5B57\u7B26\uFF1A${text.slice(0, 120)}\uFF09\u3002`);
    }
    if (!payload || typeof payload !== "object") {
      throw new TranslationServiceError("\u817E\u8BAF\u7FFB\u8BD1\u54CD\u5E94\u4E0D\u662F\u6709\u6548\u7684 JSON \u5BF9\u8C61\u3002");
    }
    const response = payload.Response;
    if (!response || typeof response !== "object") {
      throw new TranslationServiceError("\u817E\u8BAF\u7FFB\u8BD1\u54CD\u5E94\u7F3A\u5C11 Response \u5B57\u6BB5\u3002");
    }
    const resp = response;
    if (resp.Error && typeof resp.Error === "object") {
      return { error: { code: String(resp.Error.Code ?? "Unknown"), message: String(resp.Error.Message ?? "") } };
    }
    if (Array.isArray(resp.TargetTextList)) {
      return { targetTexts: resp.TargetTextList.map((item) => typeof item === "string" ? item : "") };
    }
    if (typeof resp.TargetText === "string") return { targetTexts: [resp.TargetText] };
    throw new TranslationServiceError("\u817E\u8BAF\u7FFB\u8BD1\u54CD\u5E94\u7F3A\u5C11\u8BD1\u6587\u5B57\u6BB5\uFF08TargetTextList / TargetText\uFF09\u3002");
  };
  var sleep = (ms, signal) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new TranslationServiceError("\u817E\u8BAF\u7FFB\u8BD1\u8BF7\u6C42\u5DF2\u53D6\u6D88\u3002"));
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
  var requestTencentOnce = async (request, action, payload, signal) => {
    const host2 = new URL(request.endpoint).host;
    const { authorization, timestamp } = buildTc3Signing({
      secretId: request.apiKey,
      secretKey: request.apiSecret ?? "",
      host: host2,
      region: request.region ?? "",
      action,
      payload
    });
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS2);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    try {
      const response = await fetch(request.endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Host: host2,
          Authorization: authorization,
          "X-TC-Action": action,
          "X-TC-Version": TENCENT_API_VERSION,
          "X-TC-Timestamp": String(timestamp),
          "X-TC-Region": request.region ?? ""
        },
        body: payload
      });
      return parseTencentResponse(await response.text());
    } catch (error) {
      if (error instanceof TranslationServiceError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("\u817E\u8BAF\u7FFB\u8BD1\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216\u63A5\u53E3\u5730\u5740\u3002");
      }
      throw new TranslationServiceError(`\u817E\u8BAF\u7FFB\u8BD1\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };
  var requestWithTencentRetry = async (request, action, payload, signal) => {
    for (let attempt = 0; attempt <= TENCENT_RETRY_DELAYS_MS.length; attempt += 1) {
      const parsed = await requestTencentOnce(request, action, payload, signal);
      if (parsed.error) {
        const rateLimited = /LimitExceeded|RequestLimit/i.test(parsed.error.code);
        if (rateLimited && attempt < TENCENT_RETRY_DELAYS_MS.length) {
          await sleep(TENCENT_RETRY_DELAYS_MS[attempt], signal);
          continue;
        }
        throw mapTencentError(parsed.error.code, parsed.error.message);
      }
      return { targetTexts: parsed.targetTexts ?? [] };
    }
    throw new TranslationServiceError("\u817E\u8BAF\u7FFB\u8BD1\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF0C\u91CD\u8BD5\u540E\u4ECD\u5931\u8D25\u3002");
  };
  var normalizeEndpoint2 = (endpoint) => endpoint.trim().replace(/\/+$/, "");
  var guardTencentRequest = (request) => {
    if (!request.apiKey.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199 SecretId\uFF08\u586B\u5199\u5728\u300CAPI Key\u300D\u5B57\u6BB5\uFF09\u3002");
    if (!request.apiSecret?.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199 SecretKey\u3002");
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
    validateEndpointUrl(request.endpoint);
    return normalizeEndpoint2(request.endpoint);
  };
  var translateWithTencent = async (texts, request, signal) => {
    const endpoint = guardTencentRequest(request);
    const effective = {
      ...request,
      endpoint,
      region: request.region?.trim() || "ap-guangzhou"
    };
    const { chunks, itemOfChunk } = splitOverlongParagraphs(texts, TENCENT_SAFE_ITEM_BYTES);
    const chunkResults = [];
    for (let offset = 0; offset < chunks.length; offset += TENCENT_MAX_ITEMS_PER_CALL) {
      const slice = chunks.slice(offset, offset + TENCENT_MAX_ITEMS_PER_CALL);
      const payload = JSON.stringify({
        SourceTextList: slice,
        Source: "auto",
        Target: tencentTargetLang(effective.targetLanguage),
        ProjectId: 0
      });
      const parsed = await requestWithTencentRetry(effective, "TextTranslateBatch", payload, signal);
      const texts_ = parsed.targetTexts;
      chunkResults.push(...texts_);
      for (let k = texts_.length; k < slice.length; k += 1) chunkResults.push("");
    }
    return rejoinChunkTranslations(chunkResults, itemOfChunk, texts.length);
  };
  var testTencentConnection = async (request, signal) => {
    const endpoint = guardTencentRequest(request);
    const effective = { ...request, endpoint, region: request.region?.trim() || "ap-guangzhou" };
    const payload = JSON.stringify({ SourceText: "hi", Source: "auto", Target: "zh", ProjectId: 0 });
    const parsed = await requestWithTencentRetry(effective, "TextTranslate", payload, signal);
    return parsed.targetTexts[0] ?? "";
  };
  var tencentAdapter = {
    id: "tencent",
    maxBatchSize: TENCENT_MAX_ITEMS_PER_CALL,
    maxItemBytes: TENCENT_MAX_ITEM_BYTES,
    translateBatch: translateWithTencent,
    testConnection: testTencentConnection
  };

  // chrome-plugin/src/service/microsoft.ts
  var MICROSOFT_MAX_ITEM_BYTES = 5e3;
  var REQUEST_TIMEOUT_MS3 = 3e4;
  var microsoftTargetLang = (targetLanguage) => {
    switch (targetLanguage) {
      case "\u7B80\u4F53\u4E2D\u6587":
        return "zh";
      case "\u7E41\u9AD4\u4E2D\u6587":
        return "zh-TW";
      case "English":
        return "en";
      case "\u65E5\u672C\u8A9E":
        return "ja";
      case "\uD55C\uAD6D\uC5B4":
        return "ko";
      default:
        return "zh";
    }
  };
  var escapeForAligner = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  var unescapeFromAligner = (text) => text.replace(/&lt;/g, "<").replace(/&amp;/g, "&");
  var normalizeEndpoint3 = (endpoint) => endpoint.trim().replace(/\/+$/, "");
  var guardMicrosoftRequest = (request) => {
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
    validateEndpointUrl(request.endpoint);
    return normalizeEndpoint3(request.endpoint);
  };
  var requestMicrosoftOnce = async (endpoint, toLang, texts, signal) => {
    const url = `${endpoint}?from=&to=${encodeURIComponent(toLang)}&isEnterpriseClient=false`;
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS3);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    try {
      const response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(texts)
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        throw new TranslationServiceError(`\u5FAE\u8F6F\u7FFB\u8BD1\u670D\u52A1\u8BF7\u6C42\u5931\u8D25 (${response.status})${detail ? `\uFF1A${detail}` : ""}`, response.status);
      }
      const payload = await response.json();
      if (!Array.isArray(payload)) {
        throw new TranslationServiceError("\u5FAE\u8F6F\u7FFB\u8BD1\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u54CD\u5E94\uFF08\u5E94\u4E3A\u6570\u7EC4\uFF09\u3002");
      }
      const result = new Array(texts.length).fill("");
      for (let i = 0; i < texts.length; i += 1) {
        const item = payload[i];
        const raw = item?.translations?.[0]?.text;
        if (typeof raw === "string") result[i] = unescapeFromAligner(raw);
      }
      return result;
    } catch (error) {
      if (error instanceof TranslationServiceError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("\u5FAE\u8F6F\u7FFB\u8BD1\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u3002");
      }
      throw new TranslationServiceError(`\u5FAE\u8F6F\u7FFB\u8BD1\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };
  var translateWithMicrosoft = async (texts, request, signal) => {
    if (texts.length === 0) return [];
    const endpoint = guardMicrosoftRequest(request);
    const toLang = microsoftTargetLang(request.targetLanguage);
    const { chunks, itemOfChunk } = splitOverlongParagraphs(texts, MICROSOFT_MAX_ITEM_BYTES);
    const chunkResults = await requestMicrosoftOnce(
      endpoint,
      toLang,
      chunks.map((chunk) => escapeForAligner(chunk)),
      signal
    );
    return rejoinChunkTranslations(chunkResults, itemOfChunk, texts.length);
  };
  var testMicrosoftConnection = async (request, signal) => {
    const results = await translateWithMicrosoft(["hi"], { ...request, targetLanguage: "\u7B80\u4F53\u4E2D\u6587" }, signal);
    return results[0] ?? "";
  };
  var microsoftAdapter = {
    id: "microsoft",
    maxBatchSize: 100,
    maxItemBytes: MICROSOFT_MAX_ITEM_BYTES,
    translateBatch: translateWithMicrosoft,
    testConnection: testMicrosoftConnection
  };

  // chrome-plugin/src/service/google.ts
  var GOOGLE_TRANSLATE_API_KEY = "AIzaSyATBXajvzQLTDHEQbcpq0Ihe0vWDHmO520";
  var GOOGLE_TRANSLATE_CLIENT = "wt_lib";
  var GOOGLE_MAX_ITEM_BYTES = 5e3;
  var REQUEST_TIMEOUT_MS4 = 3e4;
  var googleTargetLang = (targetLanguage) => {
    switch (targetLanguage) {
      case "\u7B80\u4F53\u4E2D\u6587":
        return "zh-CN";
      case "\u7E41\u9AD4\u4E2D\u6587":
        return "zh-TW";
      case "English":
        return "en";
      case "\u65E5\u672C\u8A9E":
        return "ja";
      case "\uD55C\uAD6D\uC5B4":
        return "ko";
      default:
        return "zh-CN";
    }
  };
  var escapeForHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  var unescapeHtml = (text) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  var normalizeEndpoint4 = (endpoint) => endpoint.trim().replace(/\/+$/, "");
  var guardGoogleRequest = (request) => {
    if (!request.endpoint.trim()) throw new TranslationServiceError("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
    validateEndpointUrl(request.endpoint);
    return normalizeEndpoint4(request.endpoint);
  };
  var translateOne = async (endpoint, fromLang, toLang, text, signal) => {
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS4);
    const abortFromCaller = () => controller.abort();
    signal?.addEventListener("abort", abortFromCaller, { once: true });
    try {
      const body = JSON.stringify([[[escapeForHtml(text)], fromLang, toLang], GOOGLE_TRANSLATE_CLIENT]);
      const response = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json+protobuf",
          "X-Goog-API-Key": GOOGLE_TRANSLATE_API_KEY
        },
        body
      });
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        throw new TranslationServiceError(`\u8C37\u6B4C\u7FFB\u8BD1\u670D\u52A1\u8BF7\u6C42\u5931\u8D25 (${response.status})${detail ? `\uFF1A${detail}` : ""}`, response.status);
      }
      const result = await response.json();
      if (!Array.isArray(result) || !Array.isArray(result[0]) || typeof result[0][0] !== "string") {
        throw new TranslationServiceError("\u8C37\u6B4C\u7FFB\u8BD1\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u54CD\u5E94\u3002");
      }
      return unescapeHtml(result[0][0]);
    } catch (error) {
      if (error instanceof TranslationServiceError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new TranslationServiceError("\u8C37\u6B4C\u7FFB\u8BD1\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\uFF08Google \u670D\u52A1\u5728\u56FD\u5185\u901A\u5E38\u65E0\u6CD5\u76F4\u8FDE\uFF09\u3002");
      }
      throw new TranslationServiceError(`\u8C37\u6B4C\u7FFB\u8BD1\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", abortFromCaller);
    }
  };
  var translateWithGoogle = async (texts, request, signal) => {
    if (texts.length === 0) return [];
    const endpoint = guardGoogleRequest(request);
    const fromLang = "auto";
    const toLang = googleTargetLang(request.targetLanguage);
    const { chunks, itemOfChunk } = splitOverlongParagraphs(texts, GOOGLE_MAX_ITEM_BYTES);
    const chunkResults = [];
    for (const chunk of chunks) {
      chunkResults.push(await translateOne(endpoint, fromLang, toLang, chunk, signal));
    }
    return rejoinChunkTranslations(chunkResults, itemOfChunk, texts.length);
  };
  var testGoogleConnection = async (request, signal) => {
    const results = await translateWithGoogle(["hi"], { ...request, targetLanguage: "\u7B80\u4F53\u4E2D\u6587" }, signal);
    return results[0] ?? "";
  };
  var googleAdapter = {
    id: "google",
    maxBatchSize: 100,
    maxItemBytes: GOOGLE_MAX_ITEM_BYTES,
    translateBatch: translateWithGoogle,
    testConnection: testGoogleConnection
  };

  // chrome-plugin/src/service/mt.ts
  var splitByUtf8Bytes = (text, maxBytes) => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const bytes = encoder.encode(text);
    if (bytes.length <= maxBytes) return [text];
    const chunks = [];
    let start = 0;
    let end = 0;
    while (end < bytes.length) {
      end = Math.min(start + maxBytes, bytes.length);
      if (end < bytes.length) {
        while (end > start && (bytes[end] & 192) === 128) end -= 1;
      }
      chunks.push(decoder.decode(bytes.subarray(start, end)));
      start = end;
    }
    return chunks;
  };
  var splitOverlongParagraphs = (texts, maxBytes) => {
    const chunks = [];
    const itemOfChunk = [];
    texts.forEach((text, itemIndex) => {
      if (text.trim().length === 0) return;
      const parts = splitByUtf8Bytes(text, maxBytes);
      for (const part of parts) {
        chunks.push(part);
        itemOfChunk.push(itemIndex);
      }
    });
    return { chunks, itemOfChunk };
  };
  var rejoinChunkTranslations = (chunkTranslations, itemOfChunk, count) => {
    const out = new Array(count).fill("");
    const parts = Array.from({ length: count }, () => []);
    for (let k = 0; k < chunkTranslations.length; k += 1) {
      const itemIndex = itemOfChunk[k];
      if (itemIndex >= 0 && itemIndex < count && chunkTranslations[k]) {
        parts[itemIndex].push(chunkTranslations[k]);
      }
    }
    for (let i = 0; i < count; i += 1) {
      if (parts[i].length > 0) out[i] = parts[i].join("\n");
    }
    return out;
  };
  var MT_ADAPTERS = {
    deepl: deeplAdapter,
    tencent: tencentAdapter,
    microsoft: microsoftAdapter,
    google: googleAdapter
  };
  var getMtAdapter = (id) => {
    const adapter = MT_ADAPTERS[id];
    if (!adapter) throw new Error(`\u672A\u77E5\u7684\u7FFB\u8BD1\u670D\u52A1\uFF1A${id}`);
    return adapter;
  };

  // userscript/src/localBackground.ts
  init_providers();
  init_config();
  init_logger();
  var backendKind = (config) => getProviderMeta(config.providerId).kind === "mt" ? "mt" : "openai";
  var isMtBackend = (config) => backendKind(config) === "mt";
  var buildMtRequest = (config) => {
    const runtime = resolveProviderSettings(config, config.providerId);
    return {
      apiKey: runtime.apiKey,
      apiSecret: runtime.apiSecret,
      endpoint: runtime.endpoint,
      region: runtime.region,
      targetLanguage: config.targetLanguage
    };
  };
  var MAX_BATCH_PARAGRAPHS = 500;
  var MAX_PARAGRAPH_CHARS = 5e4;
  var MAX_PAGE_CONTEXT_CHARS = 2e3;
  var sanitizeParagraphs = (value) => {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => typeof item === "string").slice(0, MAX_BATCH_PARAGRAPHS).map((text) => text.slice(0, MAX_PARAGRAPH_CHARS));
  };
  var sanitizePageContext = (value) => typeof value === "string" ? value.slice(0, MAX_PAGE_CONTEXT_CHARS) : "";
  var gmStreamTranslateBatch = async (request, handlers, signal) => {
    if (!request.apiKey.trim()) throw new Error("\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u586B\u5199 API Key\u3002");
    if (!request.endpoint.trim()) throw new Error("\u8BF7\u5148\u586B\u5199 API Endpoint\u3002");
    if (!request.model.trim()) throw new Error("\u8BF7\u5148\u586B\u5199\u6A21\u578B\u540D\u79F0\u3002");
    const paragraphs = request.paragraphs;
    if (paragraphs.length === 0) return { completedCount: 0 };
    const api = getGm();
    const canXhr = hasGmXhr();
    if (!api || !canXhr) {
      const translations = await translateBatchWithOpenAICompatible({
        ...request,
        paragraphs,
        maxBatchSize: Math.max(paragraphs.length, 10)
      });
      for (let i = 0; i < translations.length; i += 1) {
        if (translations[i]) handlers.onParagraph(i, translations[i]);
      }
      return { completedCount: translations.filter(Boolean).length };
    }
    const controller = new AbortController();
    const startedAt = Date.now();
    const url = `${normalizeBaseUrl(request.endpoint)}/chat/completions`;
    const maxTokens = request.maxTokens ?? 8192;
    const disableReasoning = request.disableReasoning ?? false;
    const requestOverrides = disableReasoning ? { enable_thinking: false, thinking: { type: "disabled" } } : {};
    const context = (request.pageContext ?? "").trim();
    const contextSuffix = context ? `Context for translation: ${context}` : "";
    const parser = createTagStreamParser(paragraphs.length);
    const dispatchEvents = (delta) => {
      for (const event of parser.push(delta)) {
        if (event.completed) handlers.onParagraph(event.completed.index, event.completed.text);
        else if (event.partial) handlers.onPartial(event.partial.index, event.partial.text);
      }
    };
    const handleSseLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) return;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") return;
      try {
        const json = JSON.parse(data);
        const delta = extractStreamDelta(json);
        if (delta) dispatchEvents(delta);
      } catch {
      }
    };
    logger.info("provider.stream.start", {
      url,
      model: request.model,
      targetLanguage: request.targetLanguage,
      inputCharacters: paragraphs.join(" ").length,
      maxTokens,
      disableReasoning,
      batchSize: paragraphs.length,
      hasContext: Boolean(context),
      transport: "gm_xmlhttp_request"
    });
    return new Promise((resolve, reject) => {
      let settled = false;
      let sseBuffer = "";
      let lastProgressLength = 0;
      let sawIncrementalText = false;
      const finish = (outcome) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timeout);
        signal?.removeEventListener("abort", abortFromCaller);
        outcome();
      };
      const timeout = globalThis.setTimeout(() => controller.abort(), 3e4);
      const abortFromCaller = () => {
        controller.abort();
        try {
          handle?.abort();
        } catch {
        }
      };
      if (signal) {
        if (signal.aborted) {
          abortFromCaller();
        } else {
          signal.addEventListener("abort", abortFromCaller, { once: true });
        }
      }
      const finalizeBody = (status, bodyText, contentType) => {
        if (status < 200 || status >= 300) {
          finish(() => throwHttpError(status, bodyText.slice(0, 300)));
          return;
        }
        if (sseBuffer) {
          handleSseLine(sseBuffer);
          sseBuffer = "";
        }
        let completedCount = parser.getCompletedCount();
        if (completedCount === 0) {
          const parsed = parseResponseBody(bodyText);
          if (parsed.mode !== "none") {
            const extraction = extractTranslationContent(parsed.payload);
            if (extraction) {
              const translations = extractTaggedTranslations(extraction.content, paragraphs.length);
              for (let i = 0; i < translations.length; i += 1) {
                if (translations[i]) handlers.onParagraph(i, translations[i]);
              }
              completedCount = translations.filter(Boolean).length;
            }
          }
        }
        logger.info("provider.stream.success", {
          durationMs: Date.now() - startedAt,
          completedCount,
          expected: paragraphs.length,
          incremental: sawIncrementalText,
          contentType
        });
        finish(() => resolve({ completedCount }));
      };
      let handle = null;
      try {
        handle = api.xmlhttpRequest({
          method: "POST",
          url,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${request.apiKey}`
          },
          data: JSON.stringify({
            model: request.model,
            temperature: 0,
            max_tokens: maxTokens,
            stream: true,
            ...requestOverrides,
            messages: buildBatchMessages(
              paragraphs,
              request.targetLanguage,
              contextSuffix,
              { promptStyle: request.promptStyle, useCustomPrompt: request.useCustomPrompt, customPrompt: request.customPrompt }
            )
          }),
          signal: controller.signal,
          onprogress: (response) => {
            const text = response.responseText ?? "";
            if (text.length <= lastProgressLength) return;
            sawIncrementalText = true;
            sseBuffer += text.slice(lastProgressLength);
            lastProgressLength = text.length;
            const lines = sseBuffer.split("\n");
            sseBuffer = lines.pop() ?? "";
            for (const line of lines) handleSseLine(line);
          },
          onload: (response) => {
            finalizeBody(
              response.status,
              response.responseText ?? "",
              parseResponseContentType(response.responseHeaders)
            );
          },
          onerror: () => {
            finish(() => reject(new TypeError("\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF08GM_xmlhttpRequest\uFF09\uFF0C\u8BF7\u68C0\u67E5\u63A5\u53E3\u5730\u5740\u4E0E\u7F51\u7EDC\u3002")));
          },
          onabort: () => {
            finish(() => reject(new DOMException("The operation was aborted.", "AbortError")));
          },
          ontimeout: () => {
            finish(() => reject(new DOMException("The operation was aborted due to timeout.", "AbortError")));
          }
        });
      } catch (error) {
        finish(() => reject(error instanceof Error ? error : new TypeError("GM_xmlhttpRequest \u8C03\u7528\u5931\u8D25\u3002")));
      }
    }).catch((error) => {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error("\u6A21\u578B\u8BF7\u6C42\u8D85\u8FC7 30 \u79D2\u4ECD\u672A\u54CD\u5E94\uFF0C\u8BF7\u68C0\u67E5 Endpoint\u3001\u7F51\u7EDC\u6216\u6A21\u578B\u670D\u52A1\u3002");
      }
      throw error;
    });
  };
  var parseResponseContentType = (rawHeaders) => {
    if (!rawHeaders) return "";
    for (const line of rawHeaders.split(/\r?\n/)) {
      const match = /^content-type:\s*(.*)$/i.exec(line.trim());
      if (match) return match[1].trim();
    }
    return "";
  };
  var registerLocalBackground = () => {
    const runtime = window.chrome?.runtime;
    if (!runtime) return;
    runtime.onConnect?.addListener((port) => {
      if (port.name !== "translate-batch-stream") return;
      let abortController = null;
      let disconnected = false;
      const send = (message) => {
        if (disconnected) return;
        try {
          port.postMessage(message);
        } catch {
          disconnected = true;
        }
      };
      port.onDisconnect.addListener(() => {
        disconnected = true;
        abortController?.abort();
      });
      port.onMessage.addListener((message) => {
        if (!message || typeof message !== "object") return;
        const type = message.type;
        if (type !== "start") return;
        const { paragraphs, pageContext: pageContext2 } = message;
        const safeParagraphs = sanitizeParagraphs(paragraphs);
        const safeContext = sanitizePageContext(pageContext2);
        void (async () => {
          abortController = new AbortController();
          try {
            const config = await getConfig();
            logger.info("background.stream_translation.start", { paragraphCount: safeParagraphs.length, model: config.model });
            const useGmStream = !isMtBackend(config) && hasGmXhr();
            const { completedCount } = useGmStream ? await gmStreamTranslateBatch(
              { ...config, paragraphs: safeParagraphs, pageContext: safeContext },
              {
                onPartial: (index, text) => send({ type: "partial", index, text }),
                onParagraph: (index, text) => send({ type: "paragraph", index, text })
              },
              abortController.signal
            ) : await streamTranslateBatch(
              { ...config, paragraphs: safeParagraphs, pageContext: safeContext },
              {
                onPartial: (index, text) => send({ type: "partial", index, text }),
                onParagraph: (index, text) => send({ type: "paragraph", index, text })
              },
              abortController.signal
            );
            logger.info("background.stream_translation.success", { paragraphCount: safeParagraphs.length, completedCount });
            send({ type: "done", completedCount });
          } catch (error) {
            logger.error("background.stream_translation.failure", { error });
            send({ type: "error", error: error instanceof Error ? error.message : "\u6D41\u5F0F\u7FFB\u8BD1\u5931\u8D25\u3002" });
          }
        })();
      });
    });
    runtime.onMessage?.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message !== "object") return void 0;
      const type = message.type;
      if (type !== "translate" && type !== "translate-batch" && type !== "test-connection" && type !== "fetch-models") return void 0;
      logger.info("background.message.received", { type });
      void (async () => {
        try {
          const config = await getConfig();
          if (type === "fetch-models") {
            const { endpoint, apiKey, kind } = message;
            if (kind === "mt") throw new Error("\u8BE5\u670D\u52A1\u5546\u65E0\u9700\u6A21\u578B\u5217\u8868\uFF08\u4F20\u7EDF\u7FFB\u8BD1 API \u65E0\u6A21\u578B\uFF09\u3002");
            if (!endpoint?.trim()) throw new Error("\u8BF7\u5148\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
            validateEndpointUrl(endpoint);
            const url = `${normalizeBaseUrl(endpoint)}/models`;
            logger.info("background.fetch_models.start", { url });
            const modelsResponse = await window.fetch(url, {
              headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
            });
            if (!modelsResponse.ok) {
              const detail = (await modelsResponse.text()).slice(0, 200);
              throw new Error(`\u83B7\u53D6\u6A21\u578B\u5217\u8868\u5931\u8D25 (HTTP ${modelsResponse.status})${detail ? `\uFF1A${detail}` : ""}`);
            }
            const payload = await modelsResponse.json();
            const models = parseModelsPayload(payload).slice(0, 100);
            logger.info("background.fetch_models.success", { count: models.length });
            sendResponse({ ok: true, models });
            return;
          }
          if (type === "test-connection") {
            const overrides = message;
            const endpoint = overrides.endpoint?.trim() ?? "";
            const apiKey = overrides.apiKey?.trim() ?? "";
            const model = overrides.model?.trim() ?? "";
            if (!endpoint) throw new Error("\u8BF7\u586B\u5199\u63A5\u53E3\u5730\u5740\u3002");
            validateEndpointUrl(endpoint);
            const effective = { ...config, endpoint, apiKey, model };
            logger.info("background.connection_test.start", { model, endpoint, kind: overrides.kind ?? "" });
            if (overrides.kind === "mt" || overrides.kind === "deepl") {
              const mtId = overrides.kind === "mt" ? typeof overrides.providerId === "string" && isMtProviderId(overrides.providerId) ? overrides.providerId : "" : "deepl";
              if (!mtId) throw new Error("\u672A\u77E5\u7684\u7FFB\u8BD1\u670D\u52A1\u3002");
              if (!apiKey && !isNoKeyMtProviderId(mtId)) throw new Error("\u8BF7\u586B\u5199 API Key\u3002");
              const adapter = getMtAdapter(mtId);
              const pong2 = await adapter.testConnection({
                apiKey,
                apiSecret: overrides.apiSecret?.trim() ?? "",
                endpoint,
                region: overrides.region?.trim() ?? void 0,
                targetLanguage: effective.targetLanguage
              });
              logger.info("background.connection_test.success", { backend: mtId, returnedCharacters: pong2.length });
              sendResponse({ ok: true, pong: pong2 });
              return;
            }
            if (!apiKey) throw new Error("\u8BF7\u586B\u5199 API Key\u3002");
            const pong = await testOpenAICompatibleConnection(effective);
            logger.info("background.connection_test.success", { returnedCharacters: pong.length });
            sendResponse({ ok: true, pong });
            return;
          }
          if (type === "translate-batch") {
            const { paragraphs, maxBatchSize, pageContext: pageContext2 } = message;
            const safeParagraphs = sanitizeParagraphs(paragraphs);
            const safeContext = sanitizePageContext(pageContext2);
            logger.info("background.batch_translation.start", { paragraphCount: safeParagraphs.length, model: config.model, maxBatchSize, hasContext: Boolean(safeContext) });
            if (isMtBackend(config)) {
              const adapter = getMtAdapter(config.providerId);
              const translations2 = await adapter.translateBatch(safeParagraphs, buildMtRequest(config));
              logger.info("background.batch_translation.success", { backend: config.providerId, paragraphCount: safeParagraphs.length, outputCharacters: translations2.join("").length });
              sendResponse({ ok: true, translations: translations2 });
              return;
            }
            const translations = await translateBatchWithOpenAICompatible({ ...config, paragraphs: safeParagraphs, maxBatchSize, pageContext: safeContext });
            logger.info("background.batch_translation.success", { paragraphCount: safeParagraphs.length, outputCharacters: translations.join("").length });
            sendResponse({ ok: true, translations });
            return;
          }
          const { text } = message;
          if (typeof text !== "string" || !text.trim()) throw new Error("\u7FFB\u8BD1\u5185\u5BB9\u4E3A\u7A7A\u3002");
          const safeText = text.slice(0, MAX_PARAGRAPH_CHARS);
          logger.info("background.translation.start", { inputCharacters: safeText.length, model: config.model });
          if (isMtBackend(config)) {
            const adapter = getMtAdapter(config.providerId);
            const translations = await adapter.translateBatch([safeText], buildMtRequest(config));
            const translation2 = translations[0] ?? "";
            logger.info("background.translation.success", { backend: config.providerId, outputCharacters: translation2.length });
            sendResponse({ ok: true, translation: translation2 });
            return;
          }
          const translation = await translateWithOpenAICompatible({ ...config, text: safeText });
          logger.info("background.translation.success", { outputCharacters: translation.length });
          sendResponse({ ok: true, translation });
        } catch (error) {
          logger.error("background.message.failure", { type, error });
          sendResponse({ ok: false, error: error instanceof Error ? error.message : "\u64CD\u4F5C\u5931\u8D25\u3002" });
        }
      })();
      return true;
    });
  };

  // userscript/src/entry.ts
  init_config();
  init_translationCache();
  var openPanel = () => {
    void Promise.resolve().then(() => (init_settingsPanel(), settingsPanel_exports)).then(({ openSettingsPanel: openSettingsPanel2 }) => openSettingsPanel2());
  };
  var boot = async () => {
    installStorageShim();
    installBusShim();
    installFetchShim();
    watchKeyForRemoteChanges([CONFIG_STORAGE_KEY, TRANSLATION_CACHE_KEY, "moyi-float-position"]);
    registerLocalBackground();
    if (!getGm()) {
      console.warn(
        "[PersonalTranslator] \u672A\u68C0\u6D4B\u5230 GM \u5B58\u50A8 API\uFF1A\u914D\u7F6E\u5C06\u9000\u5316\u4E3A\u7AD9\u70B9\u7EA7 localStorage\uFF0C\u5EFA\u8BAE\u4F7F\u7528 Tampermonkey / Violentmonkey \u6216 Via \u5B89\u88C5\u672C\u811A\u672C\u3002"
      );
    }
    globalThis.__moyiOnFloatLongPress = openPanel;
    globalThis.defineContentScript = (definition) => {
      definition.main?.();
    };
    await Promise.resolve().then(() => (init_main(), main_exports));
    const registerMenuCommand = getRegisterMenuCommand();
    const translateNow = () => {
      void Promise.resolve().then(() => (init_trans(), trans_exports)).then(({ translatePage: translatePage2 }) => {
        translatePage2().catch((error) => {
          console.error("[\u58A8\u8BD1] \u7FFB\u8BD1\u5931\u8D25", error);
        });
      });
    };
    const restoreNow = () => {
      void Promise.resolve().then(() => (init_trans(), trans_exports)).then(({ restoreAllTranslations: restoreAllTranslations2 }) => restoreAllTranslations2());
    };
    globalThis.__MOYI__ = { openPanel, translateNow, restoreNow };
    if (registerMenuCommand) {
      registerMenuCommand("\u58A8\u8BD1 \xB7 \u7FFB\u8BD1\u5F53\u524D\u9875", translateNow);
      registerMenuCommand("\u58A8\u8BD1 \xB7 \u79FB\u9664\u8BD1\u6587", restoreNow);
      registerMenuCommand("\u58A8\u8BD1 \xB7 \u8BBE\u7F6E", openPanel);
    }
  };
  void boot();
})();
