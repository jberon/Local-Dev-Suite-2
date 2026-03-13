const { JSDOM } = require("jsdom");

process.on("message", (msg) => {
  if (msg.type !== "run") return;

  const dom = new JSDOM(
    "<!DOCTYPE html><html><body><div id='root'></div></body></html>",
    {
      url: "http://localhost",
      pretendToBeVisual: true,
    }
  );

  const window = dom.window;

  window.requestAnimationFrame = function (cb) {
    cb(0);
    return 0;
  };
  window.cancelAnimationFrame = function () {};

  const sandbox = {
    window,
    document: window.document,
    navigator: window.navigator,
    location: window.location,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    setTimeout: function (fn) {
      try {
        fn();
      } catch (e) {}
      return 0;
    },
    clearTimeout: function () {},
    setInterval: function () {
      return 0;
    },
    clearInterval: function () {},
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
    fetch: function () {
      return Promise.resolve({
        ok: true,
        json: function () {
          return Promise.resolve({});
        },
        text: function () {
          return Promise.resolve("");
        },
      });
    },
    ResizeObserver: function () {
      return {
        observe: function () {},
        unobserve: function () {},
        disconnect: function () {},
      };
    },
    IntersectionObserver: function () {
      return {
        observe: function () {},
        unobserve: function () {},
        disconnect: function () {},
      };
    },
    MutationObserver: function () {
      return { observe: function () {}, disconnect: function () {} };
    },
    matchMedia: function () {
      return {
        matches: false,
        addListener: function () {},
        removeListener: function () {},
        addEventListener: function () {},
        removeEventListener: function () {},
      };
    },
    Promise,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Symbol,
    Proxy,
    Reflect,
    JSON,
    Math,
    Date,
    RegExp,
    Error,
    TypeError,
    RangeError,
    SyntaxError,
    URIError,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    encodeURI,
    decodeURI,
    String,
    Number,
    Boolean,
    Uint8Array,
    Int32Array,
    Float64Array,
    ArrayBuffer,
  };

  try {
    const vm = require("vm");
    const ctx = vm.createContext(sandbox);
    vm.runInContext(msg.code, ctx, {
      timeout: 2000,
      filename: "preflight-render.js",
    });
    process.send({ success: true });
  } catch (err) {
    process.send({
      success: false,
      error: err && err.message ? err.message : String(err),
    });
  } finally {
    dom.window.close();
  }
});
