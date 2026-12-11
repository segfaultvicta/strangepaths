(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target, mod));

  // vendor/topbar.js
  var require_topbar = __commonJS({
    "vendor/topbar.js"(exports, module) {
      (function(window2, document2) {
        "use strict";
        (function() {
          var lastTime = 0;
          var vendors = ["ms", "moz", "webkit", "o"];
          for (var x = 0; x < vendors.length && !window2.requestAnimationFrame; ++x) {
            window2.requestAnimationFrame = window2[vendors[x] + "RequestAnimationFrame"];
            window2.cancelAnimationFrame = window2[vendors[x] + "CancelAnimationFrame"] || window2[vendors[x] + "CancelRequestAnimationFrame"];
          }
          if (!window2.requestAnimationFrame)
            window2.requestAnimationFrame = function(callback, element) {
              var currTime = new Date().getTime();
              var timeToCall = Math.max(0, 16 - (currTime - lastTime));
              var id = window2.setTimeout(function() {
                callback(currTime + timeToCall);
              }, timeToCall);
              lastTime = currTime + timeToCall;
              return id;
            };
          if (!window2.cancelAnimationFrame)
            window2.cancelAnimationFrame = function(id) {
              clearTimeout(id);
            };
        })();
        var canvas2, progressTimerId, fadeTimerId, currentProgress, showing, addEvent = function(elem, type, handler) {
          if (elem.addEventListener)
            elem.addEventListener(type, handler, false);
          else if (elem.attachEvent)
            elem.attachEvent("on" + type, handler);
          else
            elem["on" + type] = handler;
        }, options = {
          autoRun: true,
          barThickness: 3,
          barColors: {
            0: "rgba(26,  188, 156, .9)",
            ".25": "rgba(52,  152, 219, .9)",
            ".50": "rgba(241, 196, 15,  .9)",
            ".75": "rgba(230, 126, 34,  .9)",
            "1.0": "rgba(211, 84,  0,   .9)"
          },
          shadowBlur: 10,
          shadowColor: "rgba(0,   0,   0,   .6)",
          className: null
        }, repaint = function() {
          canvas2.width = window2.innerWidth;
          canvas2.height = options.barThickness * 5;
          var ctx = canvas2.getContext("2d");
          ctx.shadowBlur = options.shadowBlur;
          ctx.shadowColor = options.shadowColor;
          var lineGradient = ctx.createLinearGradient(0, 0, canvas2.width, 0);
          for (var stop in options.barColors)
            lineGradient.addColorStop(stop, options.barColors[stop]);
          ctx.lineWidth = options.barThickness;
          ctx.beginPath();
          ctx.moveTo(0, options.barThickness / 2);
          ctx.lineTo(Math.ceil(currentProgress * canvas2.width), options.barThickness / 2);
          ctx.strokeStyle = lineGradient;
          ctx.stroke();
        }, createCanvas = function() {
          canvas2 = document2.createElement("canvas");
          var style = canvas2.style;
          style.position = "fixed";
          style.top = style.left = style.right = style.margin = style.padding = 0;
          style.zIndex = 100001;
          style.display = "none";
          if (options.className)
            canvas2.classList.add(options.className);
          document2.body.appendChild(canvas2);
          addEvent(window2, "resize", repaint);
        }, topbar2 = {
          config: function(opts) {
            for (var key in opts)
              if (options.hasOwnProperty(key))
                options[key] = opts[key];
          },
          show: function() {
            if (showing)
              return;
            showing = true;
            if (fadeTimerId !== null)
              window2.cancelAnimationFrame(fadeTimerId);
            if (!canvas2)
              createCanvas();
            canvas2.style.opacity = 1;
            canvas2.style.display = "block";
            topbar2.progress(0);
            if (options.autoRun) {
              (function loop() {
                progressTimerId = window2.requestAnimationFrame(loop);
                topbar2.progress("+" + 0.05 * Math.pow(1 - Math.sqrt(currentProgress), 2));
              })();
            }
          },
          progress: function(to) {
            if (typeof to === "undefined")
              return currentProgress;
            if (typeof to === "string") {
              to = (to.indexOf("+") >= 0 || to.indexOf("-") >= 0 ? currentProgress : 0) + parseFloat(to);
            }
            currentProgress = to > 1 ? 1 : to;
            repaint();
            return currentProgress;
          },
          hide: function() {
            if (!showing)
              return;
            showing = false;
            if (progressTimerId != null) {
              window2.cancelAnimationFrame(progressTimerId);
              progressTimerId = null;
            }
            (function loop() {
              if (topbar2.progress("+.1") >= 1) {
                canvas2.style.opacity -= 0.05;
                if (canvas2.style.opacity <= 0.05) {
                  canvas2.style.display = "none";
                  fadeTimerId = null;
                  return;
                }
              }
              fadeTimerId = window2.requestAnimationFrame(loop);
            })();
          }
        };
        if (typeof module === "object" && typeof module.exports === "object") {
          module.exports = topbar2;
        } else if (typeof define === "function" && define.amd) {
          define(function() {
            return topbar2;
          });
        } else {
          this.topbar = topbar2;
        }
      }).call(exports, window, document);
    }
  });

  // ../deps/phoenix_html/priv/static/phoenix_html.js
  (function() {
    var PolyfillEvent = eventConstructor();
    function eventConstructor() {
      if (typeof window.CustomEvent === "function")
        return window.CustomEvent;
      function CustomEvent2(event, params) {
        params = params || { bubbles: false, cancelable: false, detail: void 0 };
        var evt = document.createEvent("CustomEvent");
        evt.initCustomEvent(event, params.bubbles, params.cancelable, params.detail);
        return evt;
      }
      CustomEvent2.prototype = window.Event.prototype;
      return CustomEvent2;
    }
    function buildHiddenInput(name, value) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      return input;
    }
    function handleClick(element, targetModifierKey) {
      var to = element.getAttribute("data-to"), method = buildHiddenInput("_method", element.getAttribute("data-method")), csrf = buildHiddenInput("_csrf_token", element.getAttribute("data-csrf")), form = document.createElement("form"), submit = document.createElement("input"), target = element.getAttribute("target");
      form.method = element.getAttribute("data-method") === "get" ? "get" : "post";
      form.action = to;
      form.style.display = "none";
      if (target)
        form.target = target;
      else if (targetModifierKey)
        form.target = "_blank";
      form.appendChild(csrf);
      form.appendChild(method);
      document.body.appendChild(form);
      submit.type = "submit";
      form.appendChild(submit);
      submit.click();
    }
    window.addEventListener("click", function(e) {
      var element = e.target;
      if (e.defaultPrevented)
        return;
      while (element && element.getAttribute) {
        var phoenixLinkEvent = new PolyfillEvent("phoenix.link.click", {
          "bubbles": true,
          "cancelable": true
        });
        if (!element.dispatchEvent(phoenixLinkEvent)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return false;
        }
        if (element.getAttribute("data-method")) {
          handleClick(element, e.metaKey || e.shiftKey);
          e.preventDefault();
          return false;
        } else {
          element = element.parentNode;
        }
      }
    }, false);
    window.addEventListener("phoenix.link.click", function(e) {
      var message = e.target.getAttribute("data-confirm");
      if (message && !window.confirm(message)) {
        e.preventDefault();
      }
    }, false);
  })();

  // ../deps/phoenix/priv/static/phoenix.mjs
  var closure = (value) => {
    if (typeof value === "function") {
      return value;
    } else {
      let closure22 = function() {
        return value;
      };
      return closure22;
    }
  };
  var globalSelf = typeof self !== "undefined" ? self : null;
  var phxWindow = typeof window !== "undefined" ? window : null;
  var global = globalSelf || phxWindow || global;
  var DEFAULT_VSN = "2.0.0";
  var SOCKET_STATES = { connecting: 0, open: 1, closing: 2, closed: 3 };
  var DEFAULT_TIMEOUT = 1e4;
  var WS_CLOSE_NORMAL = 1e3;
  var CHANNEL_STATES = {
    closed: "closed",
    errored: "errored",
    joined: "joined",
    joining: "joining",
    leaving: "leaving"
  };
  var CHANNEL_EVENTS = {
    close: "phx_close",
    error: "phx_error",
    join: "phx_join",
    reply: "phx_reply",
    leave: "phx_leave"
  };
  var TRANSPORTS = {
    longpoll: "longpoll",
    websocket: "websocket"
  };
  var XHR_STATES = {
    complete: 4
  };
  var Push = class {
    constructor(channel, event, payload, timeout) {
      this.channel = channel;
      this.event = event;
      this.payload = payload || function() {
        return {};
      };
      this.receivedResp = null;
      this.timeout = timeout;
      this.timeoutTimer = null;
      this.recHooks = [];
      this.sent = false;
    }
    resend(timeout) {
      this.timeout = timeout;
      this.reset();
      this.send();
    }
    send() {
      if (this.hasReceived("timeout")) {
        return;
      }
      this.startTimeout();
      this.sent = true;
      this.channel.socket.push({
        topic: this.channel.topic,
        event: this.event,
        payload: this.payload(),
        ref: this.ref,
        join_ref: this.channel.joinRef()
      });
    }
    receive(status, callback) {
      if (this.hasReceived(status)) {
        callback(this.receivedResp.response);
      }
      this.recHooks.push({ status, callback });
      return this;
    }
    reset() {
      this.cancelRefEvent();
      this.ref = null;
      this.refEvent = null;
      this.receivedResp = null;
      this.sent = false;
    }
    matchReceive({ status, response, _ref }) {
      this.recHooks.filter((h) => h.status === status).forEach((h) => h.callback(response));
    }
    cancelRefEvent() {
      if (!this.refEvent) {
        return;
      }
      this.channel.off(this.refEvent);
    }
    cancelTimeout() {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
    startTimeout() {
      if (this.timeoutTimer) {
        this.cancelTimeout();
      }
      this.ref = this.channel.socket.makeRef();
      this.refEvent = this.channel.replyEventName(this.ref);
      this.channel.on(this.refEvent, (payload) => {
        this.cancelRefEvent();
        this.cancelTimeout();
        this.receivedResp = payload;
        this.matchReceive(payload);
      });
      this.timeoutTimer = setTimeout(() => {
        this.trigger("timeout", {});
      }, this.timeout);
    }
    hasReceived(status) {
      return this.receivedResp && this.receivedResp.status === status;
    }
    trigger(status, response) {
      this.channel.trigger(this.refEvent, { status, response });
    }
  };
  var Timer = class {
    constructor(callback, timerCalc) {
      this.callback = callback;
      this.timerCalc = timerCalc;
      this.timer = null;
      this.tries = 0;
    }
    reset() {
      this.tries = 0;
      clearTimeout(this.timer);
    }
    scheduleTimeout() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        this.tries = this.tries + 1;
        this.callback();
      }, this.timerCalc(this.tries + 1));
    }
  };
  var Channel = class {
    constructor(topic, params, socket) {
      this.state = CHANNEL_STATES.closed;
      this.topic = topic;
      this.params = closure(params || {});
      this.socket = socket;
      this.bindings = [];
      this.bindingRef = 0;
      this.timeout = this.socket.timeout;
      this.joinedOnce = false;
      this.joinPush = new Push(this, CHANNEL_EVENTS.join, this.params, this.timeout);
      this.pushBuffer = [];
      this.stateChangeRefs = [];
      this.rejoinTimer = new Timer(() => {
        if (this.socket.isConnected()) {
          this.rejoin();
        }
      }, this.socket.rejoinAfterMs);
      this.stateChangeRefs.push(this.socket.onError(() => this.rejoinTimer.reset()));
      this.stateChangeRefs.push(this.socket.onOpen(() => {
        this.rejoinTimer.reset();
        if (this.isErrored()) {
          this.rejoin();
        }
      }));
      this.joinPush.receive("ok", () => {
        this.state = CHANNEL_STATES.joined;
        this.rejoinTimer.reset();
        this.pushBuffer.forEach((pushEvent) => pushEvent.send());
        this.pushBuffer = [];
      });
      this.joinPush.receive("error", () => {
        this.state = CHANNEL_STATES.errored;
        if (this.socket.isConnected()) {
          this.rejoinTimer.scheduleTimeout();
        }
      });
      this.onClose(() => {
        this.rejoinTimer.reset();
        if (this.socket.hasLogger())
          this.socket.log("channel", `close ${this.topic} ${this.joinRef()}`);
        this.state = CHANNEL_STATES.closed;
        this.socket.remove(this);
      });
      this.onError((reason) => {
        if (this.socket.hasLogger())
          this.socket.log("channel", `error ${this.topic}`, reason);
        if (this.isJoining()) {
          this.joinPush.reset();
        }
        this.state = CHANNEL_STATES.errored;
        if (this.socket.isConnected()) {
          this.rejoinTimer.scheduleTimeout();
        }
      });
      this.joinPush.receive("timeout", () => {
        if (this.socket.hasLogger())
          this.socket.log("channel", `timeout ${this.topic} (${this.joinRef()})`, this.joinPush.timeout);
        let leavePush = new Push(this, CHANNEL_EVENTS.leave, closure({}), this.timeout);
        leavePush.send();
        this.state = CHANNEL_STATES.errored;
        this.joinPush.reset();
        if (this.socket.isConnected()) {
          this.rejoinTimer.scheduleTimeout();
        }
      });
      this.on(CHANNEL_EVENTS.reply, (payload, ref) => {
        this.trigger(this.replyEventName(ref), payload);
      });
    }
    join(timeout = this.timeout) {
      if (this.joinedOnce) {
        throw new Error("tried to join multiple times. 'join' can only be called a single time per channel instance");
      } else {
        this.timeout = timeout;
        this.joinedOnce = true;
        this.rejoin();
        return this.joinPush;
      }
    }
    onClose(callback) {
      this.on(CHANNEL_EVENTS.close, callback);
    }
    onError(callback) {
      return this.on(CHANNEL_EVENTS.error, (reason) => callback(reason));
    }
    on(event, callback) {
      let ref = this.bindingRef++;
      this.bindings.push({ event, ref, callback });
      return ref;
    }
    off(event, ref) {
      this.bindings = this.bindings.filter((bind) => {
        return !(bind.event === event && (typeof ref === "undefined" || ref === bind.ref));
      });
    }
    canPush() {
      return this.socket.isConnected() && this.isJoined();
    }
    push(event, payload, timeout = this.timeout) {
      payload = payload || {};
      if (!this.joinedOnce) {
        throw new Error(`tried to push '${event}' to '${this.topic}' before joining. Use channel.join() before pushing events`);
      }
      let pushEvent = new Push(this, event, function() {
        return payload;
      }, timeout);
      if (this.canPush()) {
        pushEvent.send();
      } else {
        pushEvent.startTimeout();
        this.pushBuffer.push(pushEvent);
      }
      return pushEvent;
    }
    leave(timeout = this.timeout) {
      this.rejoinTimer.reset();
      this.joinPush.cancelTimeout();
      this.state = CHANNEL_STATES.leaving;
      let onClose = () => {
        if (this.socket.hasLogger())
          this.socket.log("channel", `leave ${this.topic}`);
        this.trigger(CHANNEL_EVENTS.close, "leave");
      };
      let leavePush = new Push(this, CHANNEL_EVENTS.leave, closure({}), timeout);
      leavePush.receive("ok", () => onClose()).receive("timeout", () => onClose());
      leavePush.send();
      if (!this.canPush()) {
        leavePush.trigger("ok", {});
      }
      return leavePush;
    }
    onMessage(_event, payload, _ref) {
      return payload;
    }
    isMember(topic, event, payload, joinRef) {
      if (this.topic !== topic) {
        return false;
      }
      if (joinRef && joinRef !== this.joinRef()) {
        if (this.socket.hasLogger())
          this.socket.log("channel", "dropping outdated message", { topic, event, payload, joinRef });
        return false;
      } else {
        return true;
      }
    }
    joinRef() {
      return this.joinPush.ref;
    }
    rejoin(timeout = this.timeout) {
      if (this.isLeaving()) {
        return;
      }
      this.socket.leaveOpenTopic(this.topic);
      this.state = CHANNEL_STATES.joining;
      this.joinPush.resend(timeout);
    }
    trigger(event, payload, ref, joinRef) {
      let handledPayload = this.onMessage(event, payload, ref, joinRef);
      if (payload && !handledPayload) {
        throw new Error("channel onMessage callbacks must return the payload, modified or unmodified");
      }
      let eventBindings = this.bindings.filter((bind) => bind.event === event);
      for (let i = 0; i < eventBindings.length; i++) {
        let bind = eventBindings[i];
        bind.callback(handledPayload, ref, joinRef || this.joinRef());
      }
    }
    replyEventName(ref) {
      return `chan_reply_${ref}`;
    }
    isClosed() {
      return this.state === CHANNEL_STATES.closed;
    }
    isErrored() {
      return this.state === CHANNEL_STATES.errored;
    }
    isJoined() {
      return this.state === CHANNEL_STATES.joined;
    }
    isJoining() {
      return this.state === CHANNEL_STATES.joining;
    }
    isLeaving() {
      return this.state === CHANNEL_STATES.leaving;
    }
  };
  var Ajax = class {
    static request(method, endPoint, accept, body, timeout, ontimeout, callback) {
      if (global.XDomainRequest) {
        let req = new global.XDomainRequest();
        return this.xdomainRequest(req, method, endPoint, body, timeout, ontimeout, callback);
      } else {
        let req = new global.XMLHttpRequest();
        return this.xhrRequest(req, method, endPoint, accept, body, timeout, ontimeout, callback);
      }
    }
    static xdomainRequest(req, method, endPoint, body, timeout, ontimeout, callback) {
      req.timeout = timeout;
      req.open(method, endPoint);
      req.onload = () => {
        let response = this.parseJSON(req.responseText);
        callback && callback(response);
      };
      if (ontimeout) {
        req.ontimeout = ontimeout;
      }
      req.onprogress = () => {
      };
      req.send(body);
      return req;
    }
    static xhrRequest(req, method, endPoint, accept, body, timeout, ontimeout, callback) {
      req.open(method, endPoint, true);
      req.timeout = timeout;
      req.setRequestHeader("Content-Type", accept);
      req.onerror = () => callback && callback(null);
      req.onreadystatechange = () => {
        if (req.readyState === XHR_STATES.complete && callback) {
          let response = this.parseJSON(req.responseText);
          callback(response);
        }
      };
      if (ontimeout) {
        req.ontimeout = ontimeout;
      }
      req.send(body);
      return req;
    }
    static parseJSON(resp) {
      if (!resp || resp === "") {
        return null;
      }
      try {
        return JSON.parse(resp);
      } catch (e) {
        console && console.log("failed to parse JSON response", resp);
        return null;
      }
    }
    static serialize(obj, parentKey) {
      let queryStr = [];
      for (var key in obj) {
        if (!Object.prototype.hasOwnProperty.call(obj, key)) {
          continue;
        }
        let paramKey = parentKey ? `${parentKey}[${key}]` : key;
        let paramVal = obj[key];
        if (typeof paramVal === "object") {
          queryStr.push(this.serialize(paramVal, paramKey));
        } else {
          queryStr.push(encodeURIComponent(paramKey) + "=" + encodeURIComponent(paramVal));
        }
      }
      return queryStr.join("&");
    }
    static appendParams(url, params) {
      if (Object.keys(params).length === 0) {
        return url;
      }
      let prefix = url.match(/\?/) ? "&" : "?";
      return `${url}${prefix}${this.serialize(params)}`;
    }
  };
  var LongPoll = class {
    constructor(endPoint) {
      this.endPoint = null;
      this.token = null;
      this.skipHeartbeat = true;
      this.reqs = /* @__PURE__ */ new Set();
      this.onopen = function() {
      };
      this.onerror = function() {
      };
      this.onmessage = function() {
      };
      this.onclose = function() {
      };
      this.pollEndpoint = this.normalizeEndpoint(endPoint);
      this.readyState = SOCKET_STATES.connecting;
      this.poll();
    }
    normalizeEndpoint(endPoint) {
      return endPoint.replace("ws://", "http://").replace("wss://", "https://").replace(new RegExp("(.*)/" + TRANSPORTS.websocket), "$1/" + TRANSPORTS.longpoll);
    }
    endpointURL() {
      return Ajax.appendParams(this.pollEndpoint, { token: this.token });
    }
    closeAndRetry(code, reason, wasClean) {
      this.close(code, reason, wasClean);
      this.readyState = SOCKET_STATES.connecting;
    }
    ontimeout() {
      this.onerror("timeout");
      this.closeAndRetry(1005, "timeout", false);
    }
    isActive() {
      return this.readyState === SOCKET_STATES.open || this.readyState === SOCKET_STATES.connecting;
    }
    poll() {
      this.ajax("GET", null, () => this.ontimeout(), (resp) => {
        if (resp) {
          var { status, token, messages } = resp;
          this.token = token;
        } else {
          status = 0;
        }
        switch (status) {
          case 200:
            messages.forEach((msg) => {
              setTimeout(() => this.onmessage({ data: msg }), 0);
            });
            this.poll();
            break;
          case 204:
            this.poll();
            break;
          case 410:
            this.readyState = SOCKET_STATES.open;
            this.onopen({});
            this.poll();
            break;
          case 403:
            this.onerror(403);
            this.close(1008, "forbidden", false);
            break;
          case 0:
          case 500:
            this.onerror(500);
            this.closeAndRetry(1011, "internal server error", 500);
            break;
          default:
            throw new Error(`unhandled poll status ${status}`);
        }
      });
    }
    send(body) {
      this.ajax("POST", body, () => this.onerror("timeout"), (resp) => {
        if (!resp || resp.status !== 200) {
          this.onerror(resp && resp.status);
          this.closeAndRetry(1011, "internal server error", false);
        }
      });
    }
    close(code, reason, wasClean) {
      for (let req of this.reqs) {
        req.abort();
      }
      this.readyState = SOCKET_STATES.closed;
      let opts = Object.assign({ code: 1e3, reason: void 0, wasClean: true }, { code, reason, wasClean });
      if (typeof CloseEvent !== "undefined") {
        this.onclose(new CloseEvent("close", opts));
      } else {
        this.onclose(opts);
      }
    }
    ajax(method, body, onCallerTimeout, callback) {
      let req;
      let ontimeout = () => {
        this.reqs.delete(req);
        onCallerTimeout();
      };
      req = Ajax.request(method, this.endpointURL(), "application/json", body, this.timeout, ontimeout, (resp) => {
        this.reqs.delete(req);
        if (this.isActive()) {
          callback(resp);
        }
      });
      this.reqs.add(req);
    }
  };
  var serializer_default = {
    HEADER_LENGTH: 1,
    META_LENGTH: 4,
    KINDS: { push: 0, reply: 1, broadcast: 2 },
    encode(msg, callback) {
      if (msg.payload.constructor === ArrayBuffer) {
        return callback(this.binaryEncode(msg));
      } else {
        let payload = [msg.join_ref, msg.ref, msg.topic, msg.event, msg.payload];
        return callback(JSON.stringify(payload));
      }
    },
    decode(rawPayload, callback) {
      if (rawPayload.constructor === ArrayBuffer) {
        return callback(this.binaryDecode(rawPayload));
      } else {
        let [join_ref, ref, topic, event, payload] = JSON.parse(rawPayload);
        return callback({ join_ref, ref, topic, event, payload });
      }
    },
    binaryEncode(message) {
      let { join_ref, ref, event, topic, payload } = message;
      let metaLength = this.META_LENGTH + join_ref.length + ref.length + topic.length + event.length;
      let header = new ArrayBuffer(this.HEADER_LENGTH + metaLength);
      let view = new DataView(header);
      let offset2 = 0;
      view.setUint8(offset2++, this.KINDS.push);
      view.setUint8(offset2++, join_ref.length);
      view.setUint8(offset2++, ref.length);
      view.setUint8(offset2++, topic.length);
      view.setUint8(offset2++, event.length);
      Array.from(join_ref, (char) => view.setUint8(offset2++, char.charCodeAt(0)));
      Array.from(ref, (char) => view.setUint8(offset2++, char.charCodeAt(0)));
      Array.from(topic, (char) => view.setUint8(offset2++, char.charCodeAt(0)));
      Array.from(event, (char) => view.setUint8(offset2++, char.charCodeAt(0)));
      var combined = new Uint8Array(header.byteLength + payload.byteLength);
      combined.set(new Uint8Array(header), 0);
      combined.set(new Uint8Array(payload), header.byteLength);
      return combined.buffer;
    },
    binaryDecode(buffer) {
      let view = new DataView(buffer);
      let kind = view.getUint8(0);
      let decoder = new TextDecoder();
      switch (kind) {
        case this.KINDS.push:
          return this.decodePush(buffer, view, decoder);
        case this.KINDS.reply:
          return this.decodeReply(buffer, view, decoder);
        case this.KINDS.broadcast:
          return this.decodeBroadcast(buffer, view, decoder);
      }
    },
    decodePush(buffer, view, decoder) {
      let joinRefSize = view.getUint8(1);
      let topicSize = view.getUint8(2);
      let eventSize = view.getUint8(3);
      let offset2 = this.HEADER_LENGTH + this.META_LENGTH - 1;
      let joinRef = decoder.decode(buffer.slice(offset2, offset2 + joinRefSize));
      offset2 = offset2 + joinRefSize;
      let topic = decoder.decode(buffer.slice(offset2, offset2 + topicSize));
      offset2 = offset2 + topicSize;
      let event = decoder.decode(buffer.slice(offset2, offset2 + eventSize));
      offset2 = offset2 + eventSize;
      let data = buffer.slice(offset2, buffer.byteLength);
      return { join_ref: joinRef, ref: null, topic, event, payload: data };
    },
    decodeReply(buffer, view, decoder) {
      let joinRefSize = view.getUint8(1);
      let refSize = view.getUint8(2);
      let topicSize = view.getUint8(3);
      let eventSize = view.getUint8(4);
      let offset2 = this.HEADER_LENGTH + this.META_LENGTH;
      let joinRef = decoder.decode(buffer.slice(offset2, offset2 + joinRefSize));
      offset2 = offset2 + joinRefSize;
      let ref = decoder.decode(buffer.slice(offset2, offset2 + refSize));
      offset2 = offset2 + refSize;
      let topic = decoder.decode(buffer.slice(offset2, offset2 + topicSize));
      offset2 = offset2 + topicSize;
      let event = decoder.decode(buffer.slice(offset2, offset2 + eventSize));
      offset2 = offset2 + eventSize;
      let data = buffer.slice(offset2, buffer.byteLength);
      let payload = { status: event, response: data };
      return { join_ref: joinRef, ref, topic, event: CHANNEL_EVENTS.reply, payload };
    },
    decodeBroadcast(buffer, view, decoder) {
      let topicSize = view.getUint8(1);
      let eventSize = view.getUint8(2);
      let offset2 = this.HEADER_LENGTH + 2;
      let topic = decoder.decode(buffer.slice(offset2, offset2 + topicSize));
      offset2 = offset2 + topicSize;
      let event = decoder.decode(buffer.slice(offset2, offset2 + eventSize));
      offset2 = offset2 + eventSize;
      let data = buffer.slice(offset2, buffer.byteLength);
      return { join_ref: null, ref: null, topic, event, payload: data };
    }
  };
  var Socket = class {
    constructor(endPoint, opts = {}) {
      this.stateChangeCallbacks = { open: [], close: [], error: [], message: [] };
      this.channels = [];
      this.sendBuffer = [];
      this.ref = 0;
      this.timeout = opts.timeout || DEFAULT_TIMEOUT;
      this.transport = opts.transport || global.WebSocket || LongPoll;
      this.establishedConnections = 0;
      this.defaultEncoder = serializer_default.encode.bind(serializer_default);
      this.defaultDecoder = serializer_default.decode.bind(serializer_default);
      this.closeWasClean = false;
      this.binaryType = opts.binaryType || "arraybuffer";
      this.connectClock = 1;
      if (this.transport !== LongPoll) {
        this.encode = opts.encode || this.defaultEncoder;
        this.decode = opts.decode || this.defaultDecoder;
      } else {
        this.encode = this.defaultEncoder;
        this.decode = this.defaultDecoder;
      }
      let awaitingConnectionOnPageShow = null;
      if (phxWindow && phxWindow.addEventListener) {
        phxWindow.addEventListener("pagehide", (_e2) => {
          if (this.conn) {
            this.disconnect();
            awaitingConnectionOnPageShow = this.connectClock;
          }
        });
        phxWindow.addEventListener("pageshow", (_e2) => {
          if (awaitingConnectionOnPageShow === this.connectClock) {
            awaitingConnectionOnPageShow = null;
            this.connect();
          }
        });
      }
      this.heartbeatIntervalMs = opts.heartbeatIntervalMs || 3e4;
      this.rejoinAfterMs = (tries) => {
        if (opts.rejoinAfterMs) {
          return opts.rejoinAfterMs(tries);
        } else {
          return [1e3, 2e3, 5e3][tries - 1] || 1e4;
        }
      };
      this.reconnectAfterMs = (tries) => {
        if (opts.reconnectAfterMs) {
          return opts.reconnectAfterMs(tries);
        } else {
          return [10, 50, 100, 150, 200, 250, 500, 1e3, 2e3][tries - 1] || 5e3;
        }
      };
      this.logger = opts.logger || null;
      this.longpollerTimeout = opts.longpollerTimeout || 2e4;
      this.params = closure(opts.params || {});
      this.endPoint = `${endPoint}/${TRANSPORTS.websocket}`;
      this.vsn = opts.vsn || DEFAULT_VSN;
      this.heartbeatTimeoutTimer = null;
      this.heartbeatTimer = null;
      this.pendingHeartbeatRef = null;
      this.reconnectTimer = new Timer(() => {
        this.teardown(() => this.connect());
      }, this.reconnectAfterMs);
    }
    getLongPollTransport() {
      return LongPoll;
    }
    replaceTransport(newTransport) {
      this.connectClock++;
      this.closeWasClean = true;
      this.reconnectTimer.reset();
      this.sendBuffer = [];
      if (this.conn) {
        this.conn.close();
        this.conn = null;
      }
      this.transport = newTransport;
    }
    protocol() {
      return location.protocol.match(/^https/) ? "wss" : "ws";
    }
    endPointURL() {
      let uri = Ajax.appendParams(Ajax.appendParams(this.endPoint, this.params()), { vsn: this.vsn });
      if (uri.charAt(0) !== "/") {
        return uri;
      }
      if (uri.charAt(1) === "/") {
        return `${this.protocol()}:${uri}`;
      }
      return `${this.protocol()}://${location.host}${uri}`;
    }
    disconnect(callback, code, reason) {
      this.connectClock++;
      this.closeWasClean = true;
      this.reconnectTimer.reset();
      this.teardown(callback, code, reason);
    }
    connect(params) {
      if (params) {
        console && console.log("passing params to connect is deprecated. Instead pass :params to the Socket constructor");
        this.params = closure(params);
      }
      if (this.conn) {
        return;
      }
      this.connectClock++;
      this.closeWasClean = false;
      this.conn = new this.transport(this.endPointURL());
      this.conn.binaryType = this.binaryType;
      this.conn.timeout = this.longpollerTimeout;
      this.conn.onopen = () => this.onConnOpen();
      this.conn.onerror = (error) => this.onConnError(error);
      this.conn.onmessage = (event) => this.onConnMessage(event);
      this.conn.onclose = (event) => this.onConnClose(event);
    }
    log(kind, msg, data) {
      this.logger(kind, msg, data);
    }
    hasLogger() {
      return this.logger !== null;
    }
    onOpen(callback) {
      let ref = this.makeRef();
      this.stateChangeCallbacks.open.push([ref, callback]);
      return ref;
    }
    onClose(callback) {
      let ref = this.makeRef();
      this.stateChangeCallbacks.close.push([ref, callback]);
      return ref;
    }
    onError(callback) {
      let ref = this.makeRef();
      this.stateChangeCallbacks.error.push([ref, callback]);
      return ref;
    }
    onMessage(callback) {
      let ref = this.makeRef();
      this.stateChangeCallbacks.message.push([ref, callback]);
      return ref;
    }
    ping(callback) {
      if (!this.isConnected()) {
        return false;
      }
      let ref = this.makeRef();
      let startTime = Date.now();
      this.push({ topic: "phoenix", event: "heartbeat", payload: {}, ref });
      let onMsgRef = this.onMessage((msg) => {
        if (msg.ref === ref) {
          this.off([onMsgRef]);
          callback(Date.now() - startTime);
        }
      });
      return true;
    }
    clearHeartbeats() {
      clearTimeout(this.heartbeatTimer);
      clearTimeout(this.heartbeatTimeoutTimer);
    }
    onConnOpen() {
      if (this.hasLogger())
        this.log("transport", `connected to ${this.endPointURL()}`);
      this.closeWasClean = false;
      this.establishedConnections++;
      this.flushSendBuffer();
      this.reconnectTimer.reset();
      this.resetHeartbeat();
      this.stateChangeCallbacks.open.forEach(([, callback]) => callback());
    }
    heartbeatTimeout() {
      if (this.pendingHeartbeatRef) {
        this.pendingHeartbeatRef = null;
        if (this.hasLogger()) {
          this.log("transport", "heartbeat timeout. Attempting to re-establish connection");
        }
        this.triggerChanError();
        this.closeWasClean = false;
        this.teardown(() => this.reconnectTimer.scheduleTimeout(), WS_CLOSE_NORMAL, "heartbeat timeout");
      }
    }
    resetHeartbeat() {
      if (this.conn && this.conn.skipHeartbeat) {
        return;
      }
      this.pendingHeartbeatRef = null;
      this.clearHeartbeats();
      this.heartbeatTimer = setTimeout(() => this.sendHeartbeat(), this.heartbeatIntervalMs);
    }
    teardown(callback, code, reason) {
      if (!this.conn) {
        return callback && callback();
      }
      this.waitForBufferDone(() => {
        if (this.conn) {
          if (code) {
            this.conn.close(code, reason || "");
          } else {
            this.conn.close();
          }
        }
        this.waitForSocketClosed(() => {
          if (this.conn) {
            this.conn.onopen = function() {
            };
            this.conn.onerror = function() {
            };
            this.conn.onmessage = function() {
            };
            this.conn.onclose = function() {
            };
            this.conn = null;
          }
          callback && callback();
        });
      });
    }
    waitForBufferDone(callback, tries = 1) {
      if (tries === 5 || !this.conn || !this.conn.bufferedAmount) {
        callback();
        return;
      }
      setTimeout(() => {
        this.waitForBufferDone(callback, tries + 1);
      }, 150 * tries);
    }
    waitForSocketClosed(callback, tries = 1) {
      if (tries === 5 || !this.conn || this.conn.readyState === SOCKET_STATES.closed) {
        callback();
        return;
      }
      setTimeout(() => {
        this.waitForSocketClosed(callback, tries + 1);
      }, 150 * tries);
    }
    onConnClose(event) {
      let closeCode = event && event.code;
      if (this.hasLogger())
        this.log("transport", "close", event);
      this.triggerChanError();
      this.clearHeartbeats();
      if (!this.closeWasClean && closeCode !== 1e3) {
        this.reconnectTimer.scheduleTimeout();
      }
      this.stateChangeCallbacks.close.forEach(([, callback]) => callback(event));
    }
    onConnError(error) {
      if (this.hasLogger())
        this.log("transport", error);
      let transportBefore = this.transport;
      let establishedBefore = this.establishedConnections;
      this.stateChangeCallbacks.error.forEach(([, callback]) => {
        callback(error, transportBefore, establishedBefore);
      });
      if (transportBefore === this.transport || establishedBefore > 0) {
        this.triggerChanError();
      }
    }
    triggerChanError() {
      this.channels.forEach((channel) => {
        if (!(channel.isErrored() || channel.isLeaving() || channel.isClosed())) {
          channel.trigger(CHANNEL_EVENTS.error);
        }
      });
    }
    connectionState() {
      switch (this.conn && this.conn.readyState) {
        case SOCKET_STATES.connecting:
          return "connecting";
        case SOCKET_STATES.open:
          return "open";
        case SOCKET_STATES.closing:
          return "closing";
        default:
          return "closed";
      }
    }
    isConnected() {
      return this.connectionState() === "open";
    }
    remove(channel) {
      this.off(channel.stateChangeRefs);
      this.channels = this.channels.filter((c) => c.joinRef() !== channel.joinRef());
    }
    off(refs) {
      for (let key in this.stateChangeCallbacks) {
        this.stateChangeCallbacks[key] = this.stateChangeCallbacks[key].filter(([ref]) => {
          return refs.indexOf(ref) === -1;
        });
      }
    }
    channel(topic, chanParams = {}) {
      let chan = new Channel(topic, chanParams, this);
      this.channels.push(chan);
      return chan;
    }
    push(data) {
      if (this.hasLogger()) {
        let { topic, event, payload, ref, join_ref } = data;
        this.log("push", `${topic} ${event} (${join_ref}, ${ref})`, payload);
      }
      if (this.isConnected()) {
        this.encode(data, (result) => this.conn.send(result));
      } else {
        this.sendBuffer.push(() => this.encode(data, (result) => this.conn.send(result)));
      }
    }
    makeRef() {
      let newRef = this.ref + 1;
      if (newRef === this.ref) {
        this.ref = 0;
      } else {
        this.ref = newRef;
      }
      return this.ref.toString();
    }
    sendHeartbeat() {
      if (this.pendingHeartbeatRef && !this.isConnected()) {
        return;
      }
      this.pendingHeartbeatRef = this.makeRef();
      this.push({ topic: "phoenix", event: "heartbeat", payload: {}, ref: this.pendingHeartbeatRef });
      this.heartbeatTimeoutTimer = setTimeout(() => this.heartbeatTimeout(), this.heartbeatIntervalMs);
    }
    flushSendBuffer() {
      if (this.isConnected() && this.sendBuffer.length > 0) {
        this.sendBuffer.forEach((callback) => callback());
        this.sendBuffer = [];
      }
    }
    onConnMessage(rawMessage) {
      this.decode(rawMessage.data, (msg) => {
        let { topic, event, payload, ref, join_ref } = msg;
        if (ref && ref === this.pendingHeartbeatRef) {
          this.clearHeartbeats();
          this.pendingHeartbeatRef = null;
          this.heartbeatTimer = setTimeout(() => this.sendHeartbeat(), this.heartbeatIntervalMs);
        }
        if (this.hasLogger())
          this.log("receive", `${payload.status || ""} ${topic} ${event} ${ref && "(" + ref + ")" || ""}`, payload);
        for (let i = 0; i < this.channels.length; i++) {
          const channel = this.channels[i];
          if (!channel.isMember(topic, event, payload, join_ref)) {
            continue;
          }
          channel.trigger(event, payload, ref, join_ref);
        }
        for (let i = 0; i < this.stateChangeCallbacks.message.length; i++) {
          let [, callback] = this.stateChangeCallbacks.message[i];
          callback(msg);
        }
      });
    }
    leaveOpenTopic(topic) {
      let dupChannel = this.channels.find((c) => c.topic === topic && (c.isJoined() || c.isJoining()));
      if (dupChannel) {
        if (this.hasLogger())
          this.log("transport", `leaving duplicate topic "${topic}"`);
        dupChannel.leave();
      }
    }
  };

  // ../deps/phoenix_live_view/priv/static/phoenix_live_view.esm.js
  var CONSECUTIVE_RELOADS = "consecutive-reloads";
  var MAX_RELOADS = 10;
  var RELOAD_JITTER_MIN = 5e3;
  var RELOAD_JITTER_MAX = 1e4;
  var FAILSAFE_JITTER = 3e4;
  var PHX_EVENT_CLASSES = [
    "phx-click-loading",
    "phx-change-loading",
    "phx-submit-loading",
    "phx-keydown-loading",
    "phx-keyup-loading",
    "phx-blur-loading",
    "phx-focus-loading"
  ];
  var PHX_COMPONENT = "data-phx-component";
  var PHX_LIVE_LINK = "data-phx-link";
  var PHX_TRACK_STATIC = "track-static";
  var PHX_LINK_STATE = "data-phx-link-state";
  var PHX_REF = "data-phx-ref";
  var PHX_REF_SRC = "data-phx-ref-src";
  var PHX_TRACK_UPLOADS = "track-uploads";
  var PHX_UPLOAD_REF = "data-phx-upload-ref";
  var PHX_PREFLIGHTED_REFS = "data-phx-preflighted-refs";
  var PHX_DONE_REFS = "data-phx-done-refs";
  var PHX_DROP_TARGET = "drop-target";
  var PHX_ACTIVE_ENTRY_REFS = "data-phx-active-refs";
  var PHX_LIVE_FILE_UPDATED = "phx:live-file:updated";
  var PHX_SKIP = "data-phx-skip";
  var PHX_PRUNE = "data-phx-prune";
  var PHX_PAGE_LOADING = "page-loading";
  var PHX_CONNECTED_CLASS = "phx-connected";
  var PHX_DISCONNECTED_CLASS = "phx-loading";
  var PHX_NO_FEEDBACK_CLASS = "phx-no-feedback";
  var PHX_ERROR_CLASS = "phx-error";
  var PHX_PARENT_ID = "data-phx-parent-id";
  var PHX_MAIN = "data-phx-main";
  var PHX_ROOT_ID = "data-phx-root-id";
  var PHX_TRIGGER_ACTION = "trigger-action";
  var PHX_FEEDBACK_FOR = "feedback-for";
  var PHX_HAS_FOCUSED = "phx-has-focused";
  var FOCUSABLE_INPUTS = ["text", "textarea", "number", "email", "password", "search", "tel", "url", "date", "time", "datetime-local", "color", "range"];
  var CHECKABLE_INPUTS = ["checkbox", "radio"];
  var PHX_HAS_SUBMITTED = "phx-has-submitted";
  var PHX_SESSION = "data-phx-session";
  var PHX_VIEW_SELECTOR = `[${PHX_SESSION}]`;
  var PHX_STICKY = "data-phx-sticky";
  var PHX_STATIC = "data-phx-static";
  var PHX_READONLY = "data-phx-readonly";
  var PHX_DISABLED = "data-phx-disabled";
  var PHX_DISABLE_WITH = "disable-with";
  var PHX_DISABLE_WITH_RESTORE = "data-phx-disable-with-restore";
  var PHX_HOOK = "hook";
  var PHX_DEBOUNCE = "debounce";
  var PHX_THROTTLE = "throttle";
  var PHX_UPDATE = "update";
  var PHX_KEY = "key";
  var PHX_PRIVATE = "phxPrivate";
  var PHX_AUTO_RECOVER = "auto-recover";
  var PHX_LV_DEBUG = "phx:live-socket:debug";
  var PHX_LV_PROFILE = "phx:live-socket:profiling";
  var PHX_LV_LATENCY_SIM = "phx:live-socket:latency-sim";
  var PHX_PROGRESS = "progress";
  var LOADER_TIMEOUT = 1;
  var BEFORE_UNLOAD_LOADER_TIMEOUT = 200;
  var BINDING_PREFIX = "phx-";
  var PUSH_TIMEOUT = 3e4;
  var DEBOUNCE_TRIGGER = "debounce-trigger";
  var THROTTLED = "throttled";
  var DEBOUNCE_PREV_KEY = "debounce-prev-key";
  var DEFAULTS = {
    debounce: 300,
    throttle: 300
  };
  var DYNAMICS = "d";
  var STATIC = "s";
  var COMPONENTS = "c";
  var EVENTS = "e";
  var REPLY = "r";
  var TITLE = "t";
  var TEMPLATES = "p";
  var EntryUploader = class {
    constructor(entry, chunkSize, liveSocket2) {
      this.liveSocket = liveSocket2;
      this.entry = entry;
      this.offset = 0;
      this.chunkSize = chunkSize;
      this.chunkTimer = null;
      this.uploadChannel = liveSocket2.channel(`lvu:${entry.ref}`, { token: entry.metadata() });
    }
    error(reason) {
      clearTimeout(this.chunkTimer);
      this.uploadChannel.leave();
      this.entry.error(reason);
    }
    upload() {
      this.uploadChannel.onError((reason) => this.error(reason));
      this.uploadChannel.join().receive("ok", (_data) => this.readNextChunk()).receive("error", (reason) => this.error(reason));
    }
    isDone() {
      return this.offset >= this.entry.file.size;
    }
    readNextChunk() {
      let reader = new window.FileReader();
      let blob = this.entry.file.slice(this.offset, this.chunkSize + this.offset);
      reader.onload = (e) => {
        if (e.target.error === null) {
          this.offset += e.target.result.byteLength;
          this.pushChunk(e.target.result);
        } else {
          return logError("Read error: " + e.target.error);
        }
      };
      reader.readAsArrayBuffer(blob);
    }
    pushChunk(chunk) {
      if (!this.uploadChannel.isJoined()) {
        return;
      }
      this.uploadChannel.push("chunk", chunk).receive("ok", () => {
        this.entry.progress(this.offset / this.entry.file.size * 100);
        if (!this.isDone()) {
          this.chunkTimer = setTimeout(() => this.readNextChunk(), this.liveSocket.getLatencySim() || 0);
        }
      });
    }
  };
  var logError = (msg, obj) => console.error && console.error(msg, obj);
  var isCid = (cid) => {
    let type = typeof cid;
    return type === "number" || type === "string" && /^(0|[1-9]\d*)$/.test(cid);
  };
  function detectDuplicateIds() {
    let ids = /* @__PURE__ */ new Set();
    let elems = document.querySelectorAll("*[id]");
    for (let i = 0, len = elems.length; i < len; i++) {
      if (ids.has(elems[i].id)) {
        console.error(`Multiple IDs detected: ${elems[i].id}. Ensure unique element ids.`);
      } else {
        ids.add(elems[i].id);
      }
    }
  }
  var debug = (view, kind, msg, obj) => {
    if (view.liveSocket.isDebugEnabled()) {
      console.log(`${view.id} ${kind}: ${msg} - `, obj);
    }
  };
  var closure2 = (val) => typeof val === "function" ? val : function() {
    return val;
  };
  var clone = (obj) => {
    return JSON.parse(JSON.stringify(obj));
  };
  var closestPhxBinding = (el, binding, borderEl) => {
    do {
      if (el.matches(`[${binding}]`)) {
        return el;
      }
      el = el.parentElement || el.parentNode;
    } while (el !== null && el.nodeType === 1 && !(borderEl && borderEl.isSameNode(el) || el.matches(PHX_VIEW_SELECTOR)));
    return null;
  };
  var isObject = (obj) => {
    return obj !== null && typeof obj === "object" && !(obj instanceof Array);
  };
  var isEqualObj = (obj1, obj2) => JSON.stringify(obj1) === JSON.stringify(obj2);
  var isEmpty = (obj) => {
    for (let x in obj) {
      return false;
    }
    return true;
  };
  var maybe = (el, callback) => el && callback(el);
  var channelUploader = function(entries, onError, resp, liveSocket2) {
    entries.forEach((entry) => {
      let entryUploader = new EntryUploader(entry, resp.config.chunk_size, liveSocket2);
      entryUploader.upload();
    });
  };
  var Browser = {
    canPushState() {
      return typeof history.pushState !== "undefined";
    },
    dropLocal(localStorage2, namespace, subkey) {
      return localStorage2.removeItem(this.localKey(namespace, subkey));
    },
    updateLocal(localStorage2, namespace, subkey, initial, func) {
      let current = this.getLocal(localStorage2, namespace, subkey);
      let key = this.localKey(namespace, subkey);
      let newVal = current === null ? initial : func(current);
      localStorage2.setItem(key, JSON.stringify(newVal));
      return newVal;
    },
    getLocal(localStorage2, namespace, subkey) {
      return JSON.parse(localStorage2.getItem(this.localKey(namespace, subkey)));
    },
    updateCurrentState(callback) {
      if (!this.canPushState()) {
        return;
      }
      history.replaceState(callback(history.state || {}), "", window.location.href);
    },
    pushState(kind, meta, to) {
      if (this.canPushState()) {
        if (to !== window.location.href) {
          if (meta.type == "redirect" && meta.scroll) {
            let currentState = history.state || {};
            currentState.scroll = meta.scroll;
            history.replaceState(currentState, "", window.location.href);
          }
          delete meta.scroll;
          history[kind + "State"](meta, "", to || null);
          let hashEl = this.getHashTargetEl(window.location.hash);
          if (hashEl) {
            hashEl.scrollIntoView();
          } else if (meta.type === "redirect") {
            window.scroll(0, 0);
          }
        }
      } else {
        this.redirect(to);
      }
    },
    setCookie(name, value) {
      document.cookie = `${name}=${value}`;
    },
    getCookie(name) {
      return document.cookie.replace(new RegExp(`(?:(?:^|.*;s*)${name}s*=s*([^;]*).*$)|^.*$`), "$1");
    },
    redirect(toURL, flash) {
      if (flash) {
        Browser.setCookie("__phoenix_flash__", flash + "; max-age=60000; path=/");
      }
      window.location = toURL;
    },
    localKey(namespace, subkey) {
      return `${namespace}-${subkey}`;
    },
    getHashTargetEl(maybeHash) {
      let hash2 = maybeHash.toString().substring(1);
      if (hash2 === "") {
        return;
      }
      return document.getElementById(hash2) || document.querySelector(`a[name="${hash2}"]`);
    }
  };
  var browser_default = Browser;
  var DOM = {
    byId(id) {
      return document.getElementById(id) || logError(`no id found for ${id}`);
    },
    removeClass(el, className) {
      el.classList.remove(className);
      if (el.classList.length === 0) {
        el.removeAttribute("class");
      }
    },
    all(node, query, callback) {
      if (!node) {
        return [];
      }
      let array = Array.from(node.querySelectorAll(query));
      return callback ? array.forEach(callback) : array;
    },
    childNodeLength(html) {
      let template = document.createElement("template");
      template.innerHTML = html;
      return template.content.childElementCount;
    },
    isUploadInput(el) {
      return el.type === "file" && el.getAttribute(PHX_UPLOAD_REF) !== null;
    },
    findUploadInputs(node) {
      return this.all(node, `input[type="file"][${PHX_UPLOAD_REF}]`);
    },
    findComponentNodeList(node, cid) {
      return this.filterWithinSameLiveView(this.all(node, `[${PHX_COMPONENT}="${cid}"]`), node);
    },
    isPhxDestroyed(node) {
      return node.id && DOM.private(node, "destroyed") ? true : false;
    },
    markPhxChildDestroyed(el) {
      if (this.isPhxChild(el)) {
        el.setAttribute(PHX_SESSION, "");
      }
      this.putPrivate(el, "destroyed", true);
    },
    findPhxChildrenInFragment(html, parentId) {
      let template = document.createElement("template");
      template.innerHTML = html;
      return this.findPhxChildren(template.content, parentId);
    },
    isIgnored(el, phxUpdate) {
      return (el.getAttribute(phxUpdate) || el.getAttribute("data-phx-update")) === "ignore";
    },
    isPhxUpdate(el, phxUpdate, updateTypes) {
      return el.getAttribute && updateTypes.indexOf(el.getAttribute(phxUpdate)) >= 0;
    },
    findPhxSticky(el) {
      return this.all(el, `[${PHX_STICKY}]`);
    },
    findPhxChildren(el, parentId) {
      return this.all(el, `${PHX_VIEW_SELECTOR}[${PHX_PARENT_ID}="${parentId}"]`);
    },
    findParentCIDs(node, cids) {
      let initial = new Set(cids);
      return cids.reduce((acc, cid) => {
        let selector = `[${PHX_COMPONENT}="${cid}"] [${PHX_COMPONENT}]`;
        this.filterWithinSameLiveView(this.all(node, selector), node).map((el) => parseInt(el.getAttribute(PHX_COMPONENT))).forEach((childCID) => acc.delete(childCID));
        return acc;
      }, initial);
    },
    filterWithinSameLiveView(nodes, parent) {
      if (parent.querySelector(PHX_VIEW_SELECTOR)) {
        return nodes.filter((el) => this.withinSameLiveView(el, parent));
      } else {
        return nodes;
      }
    },
    withinSameLiveView(node, parent) {
      while (node = node.parentNode) {
        if (node.isSameNode(parent)) {
          return true;
        }
        if (node.getAttribute(PHX_SESSION) !== null) {
          return false;
        }
      }
    },
    private(el, key) {
      return el[PHX_PRIVATE] && el[PHX_PRIVATE][key];
    },
    deletePrivate(el, key) {
      el[PHX_PRIVATE] && delete el[PHX_PRIVATE][key];
    },
    putPrivate(el, key, value) {
      if (!el[PHX_PRIVATE]) {
        el[PHX_PRIVATE] = {};
      }
      el[PHX_PRIVATE][key] = value;
    },
    updatePrivate(el, key, defaultVal, updateFunc) {
      let existing = this.private(el, key);
      if (existing === void 0) {
        this.putPrivate(el, key, updateFunc(defaultVal));
      } else {
        this.putPrivate(el, key, updateFunc(existing));
      }
    },
    copyPrivates(target, source) {
      if (source[PHX_PRIVATE]) {
        target[PHX_PRIVATE] = source[PHX_PRIVATE];
      }
    },
    putTitle(str) {
      let titleEl = document.querySelector("title");
      let { prefix, suffix } = titleEl.dataset;
      document.title = `${prefix || ""}${str}${suffix || ""}`;
    },
    debounce(el, event, phxDebounce, defaultDebounce, phxThrottle, defaultThrottle, asyncFilter, callback) {
      let debounce = el.getAttribute(phxDebounce);
      let throttle = el.getAttribute(phxThrottle);
      if (debounce === "") {
        debounce = defaultDebounce;
      }
      if (throttle === "") {
        throttle = defaultThrottle;
      }
      let value = debounce || throttle;
      switch (value) {
        case null:
          return callback();
        case "blur":
          if (this.once(el, "debounce-blur")) {
            el.addEventListener("blur", () => callback());
          }
          return;
        default:
          let timeout = parseInt(value);
          let trigger = () => throttle ? this.deletePrivate(el, THROTTLED) : callback();
          let currentCycle = this.incCycle(el, DEBOUNCE_TRIGGER, trigger);
          if (isNaN(timeout)) {
            return logError(`invalid throttle/debounce value: ${value}`);
          }
          if (throttle) {
            let newKeyDown = false;
            if (event.type === "keydown") {
              let prevKey = this.private(el, DEBOUNCE_PREV_KEY);
              this.putPrivate(el, DEBOUNCE_PREV_KEY, event.key);
              newKeyDown = prevKey !== event.key;
            }
            if (!newKeyDown && this.private(el, THROTTLED)) {
              return false;
            } else {
              callback();
              this.putPrivate(el, THROTTLED, true);
              setTimeout(() => {
                if (asyncFilter()) {
                  this.triggerCycle(el, DEBOUNCE_TRIGGER);
                }
              }, timeout);
            }
          } else {
            setTimeout(() => {
              if (asyncFilter()) {
                this.triggerCycle(el, DEBOUNCE_TRIGGER, currentCycle);
              }
            }, timeout);
          }
          let form = el.form;
          if (form && this.once(form, "bind-debounce")) {
            form.addEventListener("submit", () => {
              Array.from(new FormData(form).entries(), ([name]) => {
                let input = form.querySelector(`[name="${name}"]`);
                this.incCycle(input, DEBOUNCE_TRIGGER);
                this.deletePrivate(input, THROTTLED);
              });
            });
          }
          if (this.once(el, "bind-debounce")) {
            el.addEventListener("blur", () => this.triggerCycle(el, DEBOUNCE_TRIGGER));
          }
      }
    },
    triggerCycle(el, key, currentCycle) {
      let [cycle2, trigger] = this.private(el, key);
      if (!currentCycle) {
        currentCycle = cycle2;
      }
      if (currentCycle === cycle2) {
        this.incCycle(el, key);
        trigger();
      }
    },
    once(el, key) {
      if (this.private(el, key) === true) {
        return false;
      }
      this.putPrivate(el, key, true);
      return true;
    },
    incCycle(el, key, trigger = function() {
    }) {
      let [currentCycle] = this.private(el, key) || [0, trigger];
      currentCycle++;
      this.putPrivate(el, key, [currentCycle, trigger]);
      return currentCycle;
    },
    discardError(container, el, phxFeedbackFor) {
      let field = el.getAttribute && el.getAttribute(phxFeedbackFor);
      let input = field && container.querySelector(`[id="${field}"], [name="${field}"]`);
      if (!input) {
        return;
      }
      if (!(this.private(input, PHX_HAS_FOCUSED) || this.private(input.form, PHX_HAS_SUBMITTED))) {
        el.classList.add(PHX_NO_FEEDBACK_CLASS);
      }
    },
    showError(inputEl, phxFeedbackFor) {
      if (inputEl.id || inputEl.name) {
        this.all(inputEl.form, `[${phxFeedbackFor}="${inputEl.id}"], [${phxFeedbackFor}="${inputEl.name}"]`, (el) => {
          this.removeClass(el, PHX_NO_FEEDBACK_CLASS);
        });
      }
    },
    isPhxChild(node) {
      return node.getAttribute && node.getAttribute(PHX_PARENT_ID);
    },
    isPhxSticky(node) {
      return node.getAttribute && node.getAttribute(PHX_STICKY) !== null;
    },
    firstPhxChild(el) {
      return this.isPhxChild(el) ? el : this.all(el, `[${PHX_PARENT_ID}]`)[0];
    },
    dispatchEvent(target, name, opts = {}) {
      let bubbles = opts.bubbles === void 0 ? true : !!opts.bubbles;
      let eventOpts = { bubbles, cancelable: true, detail: opts.detail || {} };
      let event = name === "click" ? new MouseEvent("click", eventOpts) : new CustomEvent(name, eventOpts);
      target.dispatchEvent(event);
    },
    cloneNode(node, html) {
      if (typeof html === "undefined") {
        return node.cloneNode(true);
      } else {
        let cloned = node.cloneNode(false);
        cloned.innerHTML = html;
        return cloned;
      }
    },
    mergeAttrs(target, source, opts = {}) {
      let exclude = opts.exclude || [];
      let isIgnored = opts.isIgnored;
      let sourceAttrs = source.attributes;
      for (let i = sourceAttrs.length - 1; i >= 0; i--) {
        let name = sourceAttrs[i].name;
        if (exclude.indexOf(name) < 0) {
          target.setAttribute(name, source.getAttribute(name));
        }
      }
      let targetAttrs = target.attributes;
      for (let i = targetAttrs.length - 1; i >= 0; i--) {
        let name = targetAttrs[i].name;
        if (isIgnored) {
          if (name.startsWith("data-") && !source.hasAttribute(name)) {
            target.removeAttribute(name);
          }
        } else {
          if (!source.hasAttribute(name)) {
            target.removeAttribute(name);
          }
        }
      }
    },
    mergeFocusedInput(target, source) {
      if (!(target instanceof HTMLSelectElement)) {
        DOM.mergeAttrs(target, source, { exclude: ["value"] });
      }
      if (source.readOnly) {
        target.setAttribute("readonly", true);
      } else {
        target.removeAttribute("readonly");
      }
    },
    hasSelectionRange(el) {
      return el.setSelectionRange && (el.type === "text" || el.type === "textarea");
    },
    restoreFocus(focused, selectionStart, selectionEnd) {
      if (!DOM.isTextualInput(focused)) {
        return;
      }
      let wasFocused = focused.matches(":focus");
      if (focused.readOnly) {
        focused.blur();
      }
      if (!wasFocused) {
        focused.focus();
      }
      if (this.hasSelectionRange(focused)) {
        focused.setSelectionRange(selectionStart, selectionEnd);
      }
    },
    isFormInput(el) {
      return /^(?:input|select|textarea)$/i.test(el.tagName) && el.type !== "button";
    },
    syncAttrsToProps(el) {
      if (el instanceof HTMLInputElement && CHECKABLE_INPUTS.indexOf(el.type.toLocaleLowerCase()) >= 0) {
        el.checked = el.getAttribute("checked") !== null;
      }
    },
    isTextualInput(el) {
      return FOCUSABLE_INPUTS.indexOf(el.type) >= 0;
    },
    isNowTriggerFormExternal(el, phxTriggerExternal) {
      return el.getAttribute && el.getAttribute(phxTriggerExternal) !== null;
    },
    syncPendingRef(fromEl, toEl, disableWith) {
      let ref = fromEl.getAttribute(PHX_REF);
      if (ref === null) {
        return true;
      }
      let refSrc = fromEl.getAttribute(PHX_REF_SRC);
      if (DOM.isFormInput(fromEl) || fromEl.getAttribute(disableWith) !== null) {
        if (DOM.isUploadInput(fromEl)) {
          DOM.mergeAttrs(fromEl, toEl, { isIgnored: true });
        }
        DOM.putPrivate(fromEl, PHX_REF, toEl);
        return false;
      } else {
        PHX_EVENT_CLASSES.forEach((className) => {
          fromEl.classList.contains(className) && toEl.classList.add(className);
        });
        toEl.setAttribute(PHX_REF, ref);
        toEl.setAttribute(PHX_REF_SRC, refSrc);
        return true;
      }
    },
    cleanChildNodes(container, phxUpdate) {
      if (DOM.isPhxUpdate(container, phxUpdate, ["append", "prepend"])) {
        let toRemove = [];
        container.childNodes.forEach((childNode) => {
          if (!childNode.id) {
            let isEmptyTextNode = childNode.nodeType === Node.TEXT_NODE && childNode.nodeValue.trim() === "";
            if (!isEmptyTextNode) {
              logError(`only HTML element tags with an id are allowed inside containers with phx-update.

removing illegal node: "${(childNode.outerHTML || childNode.nodeValue).trim()}"

`);
            }
            toRemove.push(childNode);
          }
        });
        toRemove.forEach((childNode) => childNode.remove());
      }
    },
    replaceRootContainer(container, tagName, attrs) {
      let retainedAttrs = /* @__PURE__ */ new Set(["id", PHX_SESSION, PHX_STATIC, PHX_MAIN, PHX_ROOT_ID]);
      if (container.tagName.toLowerCase() === tagName.toLowerCase()) {
        Array.from(container.attributes).filter((attr) => !retainedAttrs.has(attr.name.toLowerCase())).forEach((attr) => container.removeAttribute(attr.name));
        Object.keys(attrs).filter((name) => !retainedAttrs.has(name.toLowerCase())).forEach((attr) => container.setAttribute(attr, attrs[attr]));
        return container;
      } else {
        let newContainer = document.createElement(tagName);
        Object.keys(attrs).forEach((attr) => newContainer.setAttribute(attr, attrs[attr]));
        retainedAttrs.forEach((attr) => newContainer.setAttribute(attr, container.getAttribute(attr)));
        newContainer.innerHTML = container.innerHTML;
        container.replaceWith(newContainer);
        return newContainer;
      }
    },
    getSticky(el, name, defaultVal) {
      let op = (DOM.private(el, "sticky") || []).find(([existingName]) => name === existingName);
      if (op) {
        let [_name, _op, stashedResult] = op;
        return stashedResult;
      } else {
        return typeof defaultVal === "function" ? defaultVal() : defaultVal;
      }
    },
    deleteSticky(el, name) {
      this.updatePrivate(el, "sticky", [], (ops) => {
        return ops.filter(([existingName, _]) => existingName !== name);
      });
    },
    putSticky(el, name, op) {
      let stashedResult = op(el);
      this.updatePrivate(el, "sticky", [], (ops) => {
        let existingIndex = ops.findIndex(([existingName]) => name === existingName);
        if (existingIndex >= 0) {
          ops[existingIndex] = [name, op, stashedResult];
        } else {
          ops.push([name, op, stashedResult]);
        }
        return ops;
      });
    },
    applyStickyOperations(el) {
      let ops = DOM.private(el, "sticky");
      if (!ops) {
        return;
      }
      ops.forEach(([name, op, _stashed]) => this.putSticky(el, name, op));
    }
  };
  var dom_default = DOM;
  var UploadEntry = class {
    static isActive(fileEl, file) {
      let isNew = file._phxRef === void 0;
      let activeRefs = fileEl.getAttribute(PHX_ACTIVE_ENTRY_REFS).split(",");
      let isActive = activeRefs.indexOf(LiveUploader.genFileRef(file)) >= 0;
      return file.size > 0 && (isNew || isActive);
    }
    static isPreflighted(fileEl, file) {
      let preflightedRefs = fileEl.getAttribute(PHX_PREFLIGHTED_REFS).split(",");
      let isPreflighted = preflightedRefs.indexOf(LiveUploader.genFileRef(file)) >= 0;
      return isPreflighted && this.isActive(fileEl, file);
    }
    constructor(fileEl, file, view) {
      this.ref = LiveUploader.genFileRef(file);
      this.fileEl = fileEl;
      this.file = file;
      this.view = view;
      this.meta = null;
      this._isCancelled = false;
      this._isDone = false;
      this._progress = 0;
      this._lastProgressSent = -1;
      this._onDone = function() {
      };
      this._onElUpdated = this.onElUpdated.bind(this);
      this.fileEl.addEventListener(PHX_LIVE_FILE_UPDATED, this._onElUpdated);
    }
    metadata() {
      return this.meta;
    }
    progress(progress) {
      this._progress = Math.floor(progress);
      if (this._progress > this._lastProgressSent) {
        if (this._progress >= 100) {
          this._progress = 100;
          this._lastProgressSent = 100;
          this._isDone = true;
          this.view.pushFileProgress(this.fileEl, this.ref, 100, () => {
            LiveUploader.untrackFile(this.fileEl, this.file);
            this._onDone();
          });
        } else {
          this._lastProgressSent = this._progress;
          this.view.pushFileProgress(this.fileEl, this.ref, this._progress);
        }
      }
    }
    cancel() {
      this._isCancelled = true;
      this._isDone = true;
      this._onDone();
    }
    isDone() {
      return this._isDone;
    }
    error(reason = "failed") {
      this.view.pushFileProgress(this.fileEl, this.ref, { error: reason });
      LiveUploader.clearFiles(this.fileEl);
    }
    onDone(callback) {
      this._onDone = () => {
        this.fileEl.removeEventListener(PHX_LIVE_FILE_UPDATED, this._onElUpdated);
        callback();
      };
    }
    onElUpdated() {
      let activeRefs = this.fileEl.getAttribute(PHX_ACTIVE_ENTRY_REFS).split(",");
      if (activeRefs.indexOf(this.ref) === -1) {
        this.cancel();
      }
    }
    toPreflightPayload() {
      return {
        last_modified: this.file.lastModified,
        name: this.file.name,
        size: this.file.size,
        type: this.file.type,
        ref: this.ref
      };
    }
    uploader(uploaders) {
      if (this.meta.uploader) {
        let callback = uploaders[this.meta.uploader] || logError(`no uploader configured for ${this.meta.uploader}`);
        return { name: this.meta.uploader, callback };
      } else {
        return { name: "channel", callback: channelUploader };
      }
    }
    zipPostFlight(resp) {
      this.meta = resp.entries[this.ref];
      if (!this.meta) {
        logError(`no preflight upload response returned with ref ${this.ref}`, { input: this.fileEl, response: resp });
      }
    }
  };
  var liveUploaderFileRef = 0;
  var LiveUploader = class {
    static genFileRef(file) {
      let ref = file._phxRef;
      if (ref !== void 0) {
        return ref;
      } else {
        file._phxRef = (liveUploaderFileRef++).toString();
        return file._phxRef;
      }
    }
    static getEntryDataURL(inputEl, ref, callback) {
      let file = this.activeFiles(inputEl).find((file2) => this.genFileRef(file2) === ref);
      callback(URL.createObjectURL(file));
    }
    static hasUploadsInProgress(formEl) {
      let active = 0;
      dom_default.findUploadInputs(formEl).forEach((input) => {
        if (input.getAttribute(PHX_PREFLIGHTED_REFS) !== input.getAttribute(PHX_DONE_REFS)) {
          active++;
        }
      });
      return active > 0;
    }
    static serializeUploads(inputEl) {
      let files = this.activeFiles(inputEl);
      let fileData = {};
      files.forEach((file) => {
        let entry = { path: inputEl.name };
        let uploadRef = inputEl.getAttribute(PHX_UPLOAD_REF);
        fileData[uploadRef] = fileData[uploadRef] || [];
        entry.ref = this.genFileRef(file);
        entry.name = file.name || entry.ref;
        entry.type = file.type;
        entry.size = file.size;
        fileData[uploadRef].push(entry);
      });
      return fileData;
    }
    static clearFiles(inputEl) {
      inputEl.value = null;
      inputEl.removeAttribute(PHX_UPLOAD_REF);
      dom_default.putPrivate(inputEl, "files", []);
    }
    static untrackFile(inputEl, file) {
      dom_default.putPrivate(inputEl, "files", dom_default.private(inputEl, "files").filter((f5) => !Object.is(f5, file)));
    }
    static trackFiles(inputEl, files) {
      if (inputEl.getAttribute("multiple") !== null) {
        let newFiles = files.filter((file) => !this.activeFiles(inputEl).find((f5) => Object.is(f5, file)));
        dom_default.putPrivate(inputEl, "files", this.activeFiles(inputEl).concat(newFiles));
        inputEl.value = null;
      } else {
        dom_default.putPrivate(inputEl, "files", files);
      }
    }
    static activeFileInputs(formEl) {
      let fileInputs = dom_default.findUploadInputs(formEl);
      return Array.from(fileInputs).filter((el) => el.files && this.activeFiles(el).length > 0);
    }
    static activeFiles(input) {
      return (dom_default.private(input, "files") || []).filter((f5) => UploadEntry.isActive(input, f5));
    }
    static inputsAwaitingPreflight(formEl) {
      let fileInputs = dom_default.findUploadInputs(formEl);
      return Array.from(fileInputs).filter((input) => this.filesAwaitingPreflight(input).length > 0);
    }
    static filesAwaitingPreflight(input) {
      return this.activeFiles(input).filter((f5) => !UploadEntry.isPreflighted(input, f5));
    }
    constructor(inputEl, view, onComplete) {
      this.view = view;
      this.onComplete = onComplete;
      this._entries = Array.from(LiveUploader.filesAwaitingPreflight(inputEl) || []).map((file) => new UploadEntry(inputEl, file, view));
      this.numEntriesInProgress = this._entries.length;
    }
    entries() {
      return this._entries;
    }
    initAdapterUpload(resp, onError, liveSocket2) {
      this._entries = this._entries.map((entry) => {
        entry.zipPostFlight(resp);
        entry.onDone(() => {
          this.numEntriesInProgress--;
          if (this.numEntriesInProgress === 0) {
            this.onComplete();
          }
        });
        return entry;
      });
      let groupedEntries = this._entries.reduce((acc, entry) => {
        let { name, callback } = entry.uploader(liveSocket2.uploaders);
        acc[name] = acc[name] || { callback, entries: [] };
        acc[name].entries.push(entry);
        return acc;
      }, {});
      for (let name in groupedEntries) {
        let { callback, entries } = groupedEntries[name];
        callback(entries, onError, resp, liveSocket2);
      }
    }
  };
  var Hooks = {
    LiveFileUpload: {
      activeRefs() {
        return this.el.getAttribute(PHX_ACTIVE_ENTRY_REFS);
      },
      preflightedRefs() {
        return this.el.getAttribute(PHX_PREFLIGHTED_REFS);
      },
      mounted() {
        this.preflightedWas = this.preflightedRefs();
      },
      updated() {
        let newPreflights = this.preflightedRefs();
        if (this.preflightedWas !== newPreflights) {
          this.preflightedWas = newPreflights;
          if (newPreflights === "") {
            this.__view.cancelSubmit(this.el.form);
          }
        }
        if (this.activeRefs() === "") {
          this.el.value = null;
        }
        this.el.dispatchEvent(new CustomEvent(PHX_LIVE_FILE_UPDATED));
      }
    },
    LiveImgPreview: {
      mounted() {
        this.ref = this.el.getAttribute("data-phx-entry-ref");
        this.inputEl = document.getElementById(this.el.getAttribute(PHX_UPLOAD_REF));
        LiveUploader.getEntryDataURL(this.inputEl, this.ref, (url) => {
          this.url = url;
          this.el.src = url;
        });
      },
      destroyed() {
        URL.revokeObjectURL(this.url);
      }
    }
  };
  var hooks_default = Hooks;
  var DOMPostMorphRestorer = class {
    constructor(containerBefore, containerAfter, updateType) {
      let idsBefore = /* @__PURE__ */ new Set();
      let idsAfter = new Set([...containerAfter.children].map((child) => child.id));
      let elementsToModify = [];
      Array.from(containerBefore.children).forEach((child) => {
        if (child.id) {
          idsBefore.add(child.id);
          if (idsAfter.has(child.id)) {
            let previousElementId = child.previousElementSibling && child.previousElementSibling.id;
            elementsToModify.push({ elementId: child.id, previousElementId });
          }
        }
      });
      this.containerId = containerAfter.id;
      this.updateType = updateType;
      this.elementsToModify = elementsToModify;
      this.elementIdsToAdd = [...idsAfter].filter((id) => !idsBefore.has(id));
    }
    perform() {
      let container = dom_default.byId(this.containerId);
      this.elementsToModify.forEach((elementToModify) => {
        if (elementToModify.previousElementId) {
          maybe(document.getElementById(elementToModify.previousElementId), (previousElem) => {
            maybe(document.getElementById(elementToModify.elementId), (elem) => {
              let isInRightPlace = elem.previousElementSibling && elem.previousElementSibling.id == previousElem.id;
              if (!isInRightPlace) {
                previousElem.insertAdjacentElement("afterend", elem);
              }
            });
          });
        } else {
          maybe(document.getElementById(elementToModify.elementId), (elem) => {
            let isInRightPlace = elem.previousElementSibling == null;
            if (!isInRightPlace) {
              container.insertAdjacentElement("afterbegin", elem);
            }
          });
        }
      });
      if (this.updateType == "prepend") {
        this.elementIdsToAdd.reverse().forEach((elemId) => {
          maybe(document.getElementById(elemId), (elem) => container.insertAdjacentElement("afterbegin", elem));
        });
      }
    }
  };
  var DOCUMENT_FRAGMENT_NODE = 11;
  function morphAttrs(fromNode, toNode) {
    var toNodeAttrs = toNode.attributes;
    var attr;
    var attrName;
    var attrNamespaceURI;
    var attrValue;
    var fromValue;
    if (toNode.nodeType === DOCUMENT_FRAGMENT_NODE || fromNode.nodeType === DOCUMENT_FRAGMENT_NODE) {
      return;
    }
    for (var i = toNodeAttrs.length - 1; i >= 0; i--) {
      attr = toNodeAttrs[i];
      attrName = attr.name;
      attrNamespaceURI = attr.namespaceURI;
      attrValue = attr.value;
      if (attrNamespaceURI) {
        attrName = attr.localName || attrName;
        fromValue = fromNode.getAttributeNS(attrNamespaceURI, attrName);
        if (fromValue !== attrValue) {
          if (attr.prefix === "xmlns") {
            attrName = attr.name;
          }
          fromNode.setAttributeNS(attrNamespaceURI, attrName, attrValue);
        }
      } else {
        fromValue = fromNode.getAttribute(attrName);
        if (fromValue !== attrValue) {
          fromNode.setAttribute(attrName, attrValue);
        }
      }
    }
    var fromNodeAttrs = fromNode.attributes;
    for (var d = fromNodeAttrs.length - 1; d >= 0; d--) {
      attr = fromNodeAttrs[d];
      attrName = attr.name;
      attrNamespaceURI = attr.namespaceURI;
      if (attrNamespaceURI) {
        attrName = attr.localName || attrName;
        if (!toNode.hasAttributeNS(attrNamespaceURI, attrName)) {
          fromNode.removeAttributeNS(attrNamespaceURI, attrName);
        }
      } else {
        if (!toNode.hasAttribute(attrName)) {
          fromNode.removeAttribute(attrName);
        }
      }
    }
  }
  var range;
  var NS_XHTML = "http://www.w3.org/1999/xhtml";
  var doc = typeof document === "undefined" ? void 0 : document;
  var HAS_TEMPLATE_SUPPORT = !!doc && "content" in doc.createElement("template");
  var HAS_RANGE_SUPPORT = !!doc && doc.createRange && "createContextualFragment" in doc.createRange();
  function createFragmentFromTemplate(str) {
    var template = doc.createElement("template");
    template.innerHTML = str;
    return template.content.childNodes[0];
  }
  function createFragmentFromRange(str) {
    if (!range) {
      range = doc.createRange();
      range.selectNode(doc.body);
    }
    var fragment = range.createContextualFragment(str);
    return fragment.childNodes[0];
  }
  function createFragmentFromWrap(str) {
    var fragment = doc.createElement("body");
    fragment.innerHTML = str;
    return fragment.childNodes[0];
  }
  function toElement(str) {
    str = str.trim();
    if (HAS_TEMPLATE_SUPPORT) {
      return createFragmentFromTemplate(str);
    } else if (HAS_RANGE_SUPPORT) {
      return createFragmentFromRange(str);
    }
    return createFragmentFromWrap(str);
  }
  function compareNodeNames(fromEl, toEl) {
    var fromNodeName = fromEl.nodeName;
    var toNodeName = toEl.nodeName;
    var fromCodeStart, toCodeStart;
    if (fromNodeName === toNodeName) {
      return true;
    }
    fromCodeStart = fromNodeName.charCodeAt(0);
    toCodeStart = toNodeName.charCodeAt(0);
    if (fromCodeStart <= 90 && toCodeStart >= 97) {
      return fromNodeName === toNodeName.toUpperCase();
    } else if (toCodeStart <= 90 && fromCodeStart >= 97) {
      return toNodeName === fromNodeName.toUpperCase();
    } else {
      return false;
    }
  }
  function createElementNS(name, namespaceURI) {
    return !namespaceURI || namespaceURI === NS_XHTML ? doc.createElement(name) : doc.createElementNS(namespaceURI, name);
  }
  function moveChildren(fromEl, toEl) {
    var curChild = fromEl.firstChild;
    while (curChild) {
      var nextChild = curChild.nextSibling;
      toEl.appendChild(curChild);
      curChild = nextChild;
    }
    return toEl;
  }
  function syncBooleanAttrProp(fromEl, toEl, name) {
    if (fromEl[name] !== toEl[name]) {
      fromEl[name] = toEl[name];
      if (fromEl[name]) {
        fromEl.setAttribute(name, "");
      } else {
        fromEl.removeAttribute(name);
      }
    }
  }
  var specialElHandlers = {
    OPTION: function(fromEl, toEl) {
      var parentNode = fromEl.parentNode;
      if (parentNode) {
        var parentName = parentNode.nodeName.toUpperCase();
        if (parentName === "OPTGROUP") {
          parentNode = parentNode.parentNode;
          parentName = parentNode && parentNode.nodeName.toUpperCase();
        }
        if (parentName === "SELECT" && !parentNode.hasAttribute("multiple")) {
          if (fromEl.hasAttribute("selected") && !toEl.selected) {
            fromEl.setAttribute("selected", "selected");
            fromEl.removeAttribute("selected");
          }
          parentNode.selectedIndex = -1;
        }
      }
      syncBooleanAttrProp(fromEl, toEl, "selected");
    },
    INPUT: function(fromEl, toEl) {
      syncBooleanAttrProp(fromEl, toEl, "checked");
      syncBooleanAttrProp(fromEl, toEl, "disabled");
      if (fromEl.value !== toEl.value) {
        fromEl.value = toEl.value;
      }
      if (!toEl.hasAttribute("value")) {
        fromEl.removeAttribute("value");
      }
    },
    TEXTAREA: function(fromEl, toEl) {
      var newValue = toEl.value;
      if (fromEl.value !== newValue) {
        fromEl.value = newValue;
      }
      var firstChild = fromEl.firstChild;
      if (firstChild) {
        var oldValue = firstChild.nodeValue;
        if (oldValue == newValue || !newValue && oldValue == fromEl.placeholder) {
          return;
        }
        firstChild.nodeValue = newValue;
      }
    },
    SELECT: function(fromEl, toEl) {
      if (!toEl.hasAttribute("multiple")) {
        var selectedIndex = -1;
        var i = 0;
        var curChild = fromEl.firstChild;
        var optgroup;
        var nodeName;
        while (curChild) {
          nodeName = curChild.nodeName && curChild.nodeName.toUpperCase();
          if (nodeName === "OPTGROUP") {
            optgroup = curChild;
            curChild = optgroup.firstChild;
          } else {
            if (nodeName === "OPTION") {
              if (curChild.hasAttribute("selected")) {
                selectedIndex = i;
                break;
              }
              i++;
            }
            curChild = curChild.nextSibling;
            if (!curChild && optgroup) {
              curChild = optgroup.nextSibling;
              optgroup = null;
            }
          }
        }
        fromEl.selectedIndex = selectedIndex;
      }
    }
  };
  var ELEMENT_NODE = 1;
  var DOCUMENT_FRAGMENT_NODE$1 = 11;
  var TEXT_NODE = 3;
  var COMMENT_NODE = 8;
  function noop() {
  }
  function defaultGetNodeKey(node) {
    if (node) {
      return node.getAttribute && node.getAttribute("id") || node.id;
    }
  }
  function morphdomFactory(morphAttrs2) {
    return function morphdom2(fromNode, toNode, options) {
      if (!options) {
        options = {};
      }
      if (typeof toNode === "string") {
        if (fromNode.nodeName === "#document" || fromNode.nodeName === "HTML" || fromNode.nodeName === "BODY") {
          var toNodeHtml = toNode;
          toNode = doc.createElement("html");
          toNode.innerHTML = toNodeHtml;
        } else {
          toNode = toElement(toNode);
        }
      }
      var getNodeKey = options.getNodeKey || defaultGetNodeKey;
      var onBeforeNodeAdded = options.onBeforeNodeAdded || noop;
      var onNodeAdded = options.onNodeAdded || noop;
      var onBeforeElUpdated = options.onBeforeElUpdated || noop;
      var onElUpdated = options.onElUpdated || noop;
      var onBeforeNodeDiscarded = options.onBeforeNodeDiscarded || noop;
      var onNodeDiscarded = options.onNodeDiscarded || noop;
      var onBeforeElChildrenUpdated = options.onBeforeElChildrenUpdated || noop;
      var childrenOnly = options.childrenOnly === true;
      var fromNodesLookup = /* @__PURE__ */ Object.create(null);
      var keyedRemovalList = [];
      function addKeyedRemoval(key) {
        keyedRemovalList.push(key);
      }
      function walkDiscardedChildNodes(node, skipKeyedNodes) {
        if (node.nodeType === ELEMENT_NODE) {
          var curChild = node.firstChild;
          while (curChild) {
            var key = void 0;
            if (skipKeyedNodes && (key = getNodeKey(curChild))) {
              addKeyedRemoval(key);
            } else {
              onNodeDiscarded(curChild);
              if (curChild.firstChild) {
                walkDiscardedChildNodes(curChild, skipKeyedNodes);
              }
            }
            curChild = curChild.nextSibling;
          }
        }
      }
      function removeNode(node, parentNode, skipKeyedNodes) {
        if (onBeforeNodeDiscarded(node) === false) {
          return;
        }
        if (parentNode) {
          parentNode.removeChild(node);
        }
        onNodeDiscarded(node);
        walkDiscardedChildNodes(node, skipKeyedNodes);
      }
      function indexTree(node) {
        if (node.nodeType === ELEMENT_NODE || node.nodeType === DOCUMENT_FRAGMENT_NODE$1) {
          var curChild = node.firstChild;
          while (curChild) {
            var key = getNodeKey(curChild);
            if (key) {
              fromNodesLookup[key] = curChild;
            }
            indexTree(curChild);
            curChild = curChild.nextSibling;
          }
        }
      }
      indexTree(fromNode);
      function handleNodeAdded(el) {
        onNodeAdded(el);
        var curChild = el.firstChild;
        while (curChild) {
          var nextSibling = curChild.nextSibling;
          var key = getNodeKey(curChild);
          if (key) {
            var unmatchedFromEl = fromNodesLookup[key];
            if (unmatchedFromEl && compareNodeNames(curChild, unmatchedFromEl)) {
              curChild.parentNode.replaceChild(unmatchedFromEl, curChild);
              morphEl(unmatchedFromEl, curChild);
            } else {
              handleNodeAdded(curChild);
            }
          } else {
            handleNodeAdded(curChild);
          }
          curChild = nextSibling;
        }
      }
      function cleanupFromEl(fromEl, curFromNodeChild, curFromNodeKey) {
        while (curFromNodeChild) {
          var fromNextSibling = curFromNodeChild.nextSibling;
          if (curFromNodeKey = getNodeKey(curFromNodeChild)) {
            addKeyedRemoval(curFromNodeKey);
          } else {
            removeNode(curFromNodeChild, fromEl, true);
          }
          curFromNodeChild = fromNextSibling;
        }
      }
      function morphEl(fromEl, toEl, childrenOnly2) {
        var toElKey = getNodeKey(toEl);
        if (toElKey) {
          delete fromNodesLookup[toElKey];
        }
        if (!childrenOnly2) {
          if (onBeforeElUpdated(fromEl, toEl) === false) {
            return;
          }
          morphAttrs2(fromEl, toEl);
          onElUpdated(fromEl);
          if (onBeforeElChildrenUpdated(fromEl, toEl) === false) {
            return;
          }
        }
        if (fromEl.nodeName !== "TEXTAREA") {
          morphChildren(fromEl, toEl);
        } else {
          specialElHandlers.TEXTAREA(fromEl, toEl);
        }
      }
      function morphChildren(fromEl, toEl) {
        var curToNodeChild = toEl.firstChild;
        var curFromNodeChild = fromEl.firstChild;
        var curToNodeKey;
        var curFromNodeKey;
        var fromNextSibling;
        var toNextSibling;
        var matchingFromEl;
        outer:
          while (curToNodeChild) {
            toNextSibling = curToNodeChild.nextSibling;
            curToNodeKey = getNodeKey(curToNodeChild);
            while (curFromNodeChild) {
              fromNextSibling = curFromNodeChild.nextSibling;
              if (curToNodeChild.isSameNode && curToNodeChild.isSameNode(curFromNodeChild)) {
                curToNodeChild = toNextSibling;
                curFromNodeChild = fromNextSibling;
                continue outer;
              }
              curFromNodeKey = getNodeKey(curFromNodeChild);
              var curFromNodeType = curFromNodeChild.nodeType;
              var isCompatible = void 0;
              if (curFromNodeType === curToNodeChild.nodeType) {
                if (curFromNodeType === ELEMENT_NODE) {
                  if (curToNodeKey) {
                    if (curToNodeKey !== curFromNodeKey) {
                      if (matchingFromEl = fromNodesLookup[curToNodeKey]) {
                        if (fromNextSibling === matchingFromEl) {
                          isCompatible = false;
                        } else {
                          fromEl.insertBefore(matchingFromEl, curFromNodeChild);
                          if (curFromNodeKey) {
                            addKeyedRemoval(curFromNodeKey);
                          } else {
                            removeNode(curFromNodeChild, fromEl, true);
                          }
                          curFromNodeChild = matchingFromEl;
                        }
                      } else {
                        isCompatible = false;
                      }
                    }
                  } else if (curFromNodeKey) {
                    isCompatible = false;
                  }
                  isCompatible = isCompatible !== false && compareNodeNames(curFromNodeChild, curToNodeChild);
                  if (isCompatible) {
                    morphEl(curFromNodeChild, curToNodeChild);
                  }
                } else if (curFromNodeType === TEXT_NODE || curFromNodeType == COMMENT_NODE) {
                  isCompatible = true;
                  if (curFromNodeChild.nodeValue !== curToNodeChild.nodeValue) {
                    curFromNodeChild.nodeValue = curToNodeChild.nodeValue;
                  }
                }
              }
              if (isCompatible) {
                curToNodeChild = toNextSibling;
                curFromNodeChild = fromNextSibling;
                continue outer;
              }
              if (curFromNodeKey) {
                addKeyedRemoval(curFromNodeKey);
              } else {
                removeNode(curFromNodeChild, fromEl, true);
              }
              curFromNodeChild = fromNextSibling;
            }
            if (curToNodeKey && (matchingFromEl = fromNodesLookup[curToNodeKey]) && compareNodeNames(matchingFromEl, curToNodeChild)) {
              fromEl.appendChild(matchingFromEl);
              morphEl(matchingFromEl, curToNodeChild);
            } else {
              var onBeforeNodeAddedResult = onBeforeNodeAdded(curToNodeChild);
              if (onBeforeNodeAddedResult !== false) {
                if (onBeforeNodeAddedResult) {
                  curToNodeChild = onBeforeNodeAddedResult;
                }
                if (curToNodeChild.actualize) {
                  curToNodeChild = curToNodeChild.actualize(fromEl.ownerDocument || doc);
                }
                fromEl.appendChild(curToNodeChild);
                handleNodeAdded(curToNodeChild);
              }
            }
            curToNodeChild = toNextSibling;
            curFromNodeChild = fromNextSibling;
          }
        cleanupFromEl(fromEl, curFromNodeChild, curFromNodeKey);
        var specialElHandler = specialElHandlers[fromEl.nodeName];
        if (specialElHandler) {
          specialElHandler(fromEl, toEl);
        }
      }
      var morphedNode = fromNode;
      var morphedNodeType = morphedNode.nodeType;
      var toNodeType = toNode.nodeType;
      if (!childrenOnly) {
        if (morphedNodeType === ELEMENT_NODE) {
          if (toNodeType === ELEMENT_NODE) {
            if (!compareNodeNames(fromNode, toNode)) {
              onNodeDiscarded(fromNode);
              morphedNode = moveChildren(fromNode, createElementNS(toNode.nodeName, toNode.namespaceURI));
            }
          } else {
            morphedNode = toNode;
          }
        } else if (morphedNodeType === TEXT_NODE || morphedNodeType === COMMENT_NODE) {
          if (toNodeType === morphedNodeType) {
            if (morphedNode.nodeValue !== toNode.nodeValue) {
              morphedNode.nodeValue = toNode.nodeValue;
            }
            return morphedNode;
          } else {
            morphedNode = toNode;
          }
        }
      }
      if (morphedNode === toNode) {
        onNodeDiscarded(fromNode);
      } else {
        if (toNode.isSameNode && toNode.isSameNode(morphedNode)) {
          return;
        }
        morphEl(morphedNode, toNode, childrenOnly);
        if (keyedRemovalList) {
          for (var i = 0, len = keyedRemovalList.length; i < len; i++) {
            var elToRemove = fromNodesLookup[keyedRemovalList[i]];
            if (elToRemove) {
              removeNode(elToRemove, elToRemove.parentNode, false);
            }
          }
        }
      }
      if (!childrenOnly && morphedNode !== fromNode && fromNode.parentNode) {
        if (morphedNode.actualize) {
          morphedNode = morphedNode.actualize(fromNode.ownerDocument || doc);
        }
        fromNode.parentNode.replaceChild(morphedNode, fromNode);
      }
      return morphedNode;
    };
  }
  var morphdom = morphdomFactory(morphAttrs);
  var morphdom_esm_default = morphdom;
  var DOMPatch = class {
    static patchEl(fromEl, toEl, activeElement) {
      morphdom_esm_default(fromEl, toEl, {
        childrenOnly: false,
        onBeforeElUpdated: (fromEl2, toEl2) => {
          if (activeElement && activeElement.isSameNode(fromEl2) && dom_default.isFormInput(fromEl2)) {
            dom_default.mergeFocusedInput(fromEl2, toEl2);
            return false;
          }
        }
      });
    }
    constructor(view, container, id, html, targetCID) {
      this.view = view;
      this.liveSocket = view.liveSocket;
      this.container = container;
      this.id = id;
      this.rootID = view.root.id;
      this.html = html;
      this.targetCID = targetCID;
      this.cidPatch = isCid(this.targetCID);
      this.callbacks = {
        beforeadded: [],
        beforeupdated: [],
        beforephxChildAdded: [],
        afteradded: [],
        afterupdated: [],
        afterdiscarded: [],
        afterphxChildAdded: [],
        aftertransitionsDiscarded: []
      };
    }
    before(kind, callback) {
      this.callbacks[`before${kind}`].push(callback);
    }
    after(kind, callback) {
      this.callbacks[`after${kind}`].push(callback);
    }
    trackBefore(kind, ...args) {
      this.callbacks[`before${kind}`].forEach((callback) => callback(...args));
    }
    trackAfter(kind, ...args) {
      this.callbacks[`after${kind}`].forEach((callback) => callback(...args));
    }
    markPrunableContentForRemoval() {
      dom_default.all(this.container, "[phx-update=append] > *, [phx-update=prepend] > *", (el) => {
        el.setAttribute(PHX_PRUNE, "");
      });
    }
    perform() {
      let { view, liveSocket: liveSocket2, container, html } = this;
      let targetContainer = this.isCIDPatch() ? this.targetCIDContainer(html) : container;
      if (this.isCIDPatch() && !targetContainer) {
        return;
      }
      let focused = liveSocket2.getActiveElement();
      let { selectionStart, selectionEnd } = focused && dom_default.hasSelectionRange(focused) ? focused : {};
      let phxUpdate = liveSocket2.binding(PHX_UPDATE);
      let phxFeedbackFor = liveSocket2.binding(PHX_FEEDBACK_FOR);
      let disableWith = liveSocket2.binding(PHX_DISABLE_WITH);
      let phxTriggerExternal = liveSocket2.binding(PHX_TRIGGER_ACTION);
      let phxRemove = liveSocket2.binding("remove");
      let added = [];
      let updates = [];
      let appendPrependUpdates = [];
      let pendingRemoves = [];
      let externalFormTriggered = null;
      let diffHTML = liveSocket2.time("premorph container prep", () => {
        return this.buildDiffHTML(container, html, phxUpdate, targetContainer);
      });
      this.trackBefore("added", container);
      this.trackBefore("updated", container, container);
      liveSocket2.time("morphdom", () => {
        morphdom_esm_default(targetContainer, diffHTML, {
          childrenOnly: targetContainer.getAttribute(PHX_COMPONENT) === null,
          getNodeKey: (node) => {
            return dom_default.isPhxDestroyed(node) ? null : node.id;
          },
          onBeforeNodeAdded: (el) => {
            this.trackBefore("added", el);
            return el;
          },
          onNodeAdded: (el) => {
            if (el instanceof HTMLImageElement && el.srcset) {
              el.srcset = el.srcset;
            } else if (el instanceof HTMLVideoElement && el.autoplay) {
              el.play();
            }
            if (dom_default.isNowTriggerFormExternal(el, phxTriggerExternal)) {
              externalFormTriggered = el;
            }
            dom_default.discardError(targetContainer, el, phxFeedbackFor);
            if (dom_default.isPhxChild(el) && view.ownsElement(el) || dom_default.isPhxSticky(el) && view.ownsElement(el.parentNode)) {
              this.trackAfter("phxChildAdded", el);
            }
            added.push(el);
          },
          onNodeDiscarded: (el) => {
            if (dom_default.isPhxChild(el) || dom_default.isPhxSticky(el)) {
              liveSocket2.destroyViewByEl(el);
            }
            this.trackAfter("discarded", el);
          },
          onBeforeNodeDiscarded: (el) => {
            if (el.getAttribute && el.getAttribute(PHX_PRUNE) !== null) {
              return true;
            }
            if (el.parentNode !== null && dom_default.isPhxUpdate(el.parentNode, phxUpdate, ["append", "prepend"]) && el.id) {
              return false;
            }
            if (el.getAttribute && el.getAttribute(phxRemove)) {
              pendingRemoves.push(el);
              return false;
            }
            if (this.skipCIDSibling(el)) {
              return false;
            }
            return true;
          },
          onElUpdated: (el) => {
            if (dom_default.isNowTriggerFormExternal(el, phxTriggerExternal)) {
              externalFormTriggered = el;
            }
            updates.push(el);
          },
          onBeforeElUpdated: (fromEl, toEl) => {
            dom_default.cleanChildNodes(toEl, phxUpdate);
            if (this.skipCIDSibling(toEl)) {
              return false;
            }
            if (dom_default.isPhxSticky(fromEl)) {
              return false;
            }
            if (dom_default.isIgnored(fromEl, phxUpdate)) {
              this.trackBefore("updated", fromEl, toEl);
              dom_default.mergeAttrs(fromEl, toEl, { isIgnored: true });
              updates.push(fromEl);
              dom_default.applyStickyOperations(fromEl);
              return false;
            }
            if (fromEl.type === "number" && (fromEl.validity && fromEl.validity.badInput)) {
              return false;
            }
            if (!dom_default.syncPendingRef(fromEl, toEl, disableWith)) {
              if (dom_default.isUploadInput(fromEl)) {
                this.trackBefore("updated", fromEl, toEl);
                updates.push(fromEl);
              }
              dom_default.applyStickyOperations(fromEl);
              return false;
            }
            if (dom_default.isPhxChild(toEl)) {
              let prevSession = fromEl.getAttribute(PHX_SESSION);
              dom_default.mergeAttrs(fromEl, toEl, { exclude: [PHX_STATIC] });
              if (prevSession !== "") {
                fromEl.setAttribute(PHX_SESSION, prevSession);
              }
              fromEl.setAttribute(PHX_ROOT_ID, this.rootID);
              dom_default.applyStickyOperations(fromEl);
              return false;
            }
            dom_default.copyPrivates(toEl, fromEl);
            dom_default.discardError(targetContainer, toEl, phxFeedbackFor);
            let isFocusedFormEl = focused && fromEl.isSameNode(focused) && dom_default.isFormInput(fromEl);
            if (isFocusedFormEl) {
              this.trackBefore("updated", fromEl, toEl);
              dom_default.mergeFocusedInput(fromEl, toEl);
              dom_default.syncAttrsToProps(fromEl);
              updates.push(fromEl);
              dom_default.applyStickyOperations(fromEl);
              return false;
            } else {
              if (dom_default.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])) {
                appendPrependUpdates.push(new DOMPostMorphRestorer(fromEl, toEl, toEl.getAttribute(phxUpdate)));
              }
              dom_default.syncAttrsToProps(toEl);
              dom_default.applyStickyOperations(toEl);
              this.trackBefore("updated", fromEl, toEl);
              return true;
            }
          }
        });
      });
      if (liveSocket2.isDebugEnabled()) {
        detectDuplicateIds();
      }
      if (appendPrependUpdates.length > 0) {
        liveSocket2.time("post-morph append/prepend restoration", () => {
          appendPrependUpdates.forEach((update) => update.perform());
        });
      }
      liveSocket2.silenceEvents(() => dom_default.restoreFocus(focused, selectionStart, selectionEnd));
      dom_default.dispatchEvent(document, "phx:update");
      added.forEach((el) => this.trackAfter("added", el));
      updates.forEach((el) => this.trackAfter("updated", el));
      if (pendingRemoves.length > 0) {
        liveSocket2.transitionRemoves(pendingRemoves);
        liveSocket2.requestDOMUpdate(() => {
          pendingRemoves.forEach((el) => {
            let child = dom_default.firstPhxChild(el);
            if (child) {
              liveSocket2.destroyViewByEl(child);
            }
            el.remove();
          });
          this.trackAfter("transitionsDiscarded", pendingRemoves);
        });
      }
      if (externalFormTriggered) {
        liveSocket2.disconnect();
        externalFormTriggered.submit();
      }
      return true;
    }
    isCIDPatch() {
      return this.cidPatch;
    }
    skipCIDSibling(el) {
      return el.nodeType === Node.ELEMENT_NODE && el.getAttribute(PHX_SKIP) !== null;
    }
    targetCIDContainer(html) {
      if (!this.isCIDPatch()) {
        return;
      }
      let [first, ...rest] = dom_default.findComponentNodeList(this.container, this.targetCID);
      if (rest.length === 0 && dom_default.childNodeLength(html) === 1) {
        return first;
      } else {
        return first && first.parentNode;
      }
    }
    buildDiffHTML(container, html, phxUpdate, targetContainer) {
      let isCIDPatch = this.isCIDPatch();
      let isCIDWithSingleRoot = isCIDPatch && targetContainer.getAttribute(PHX_COMPONENT) === this.targetCID.toString();
      if (!isCIDPatch || isCIDWithSingleRoot) {
        return html;
      } else {
        let diffContainer = null;
        let template = document.createElement("template");
        diffContainer = dom_default.cloneNode(targetContainer);
        let [firstComponent, ...rest] = dom_default.findComponentNodeList(diffContainer, this.targetCID);
        template.innerHTML = html;
        rest.forEach((el) => el.remove());
        Array.from(diffContainer.childNodes).forEach((child) => {
          if (child.id && child.nodeType === Node.ELEMENT_NODE && child.getAttribute(PHX_COMPONENT) !== this.targetCID.toString()) {
            child.setAttribute(PHX_SKIP, "");
            child.innerHTML = "";
          }
        });
        Array.from(template.content.childNodes).forEach((el) => diffContainer.insertBefore(el, firstComponent));
        firstComponent.remove();
        return diffContainer.outerHTML;
      }
    }
  };
  var Rendered = class {
    static extract(diff) {
      let { [REPLY]: reply, [EVENTS]: events, [TITLE]: title } = diff;
      delete diff[REPLY];
      delete diff[EVENTS];
      delete diff[TITLE];
      return { diff, title, reply: reply || null, events: events || [] };
    }
    constructor(viewId, rendered) {
      this.viewId = viewId;
      this.rendered = {};
      this.mergeDiff(rendered);
    }
    parentViewId() {
      return this.viewId;
    }
    toString(onlyCids) {
      return this.recursiveToString(this.rendered, this.rendered[COMPONENTS], onlyCids);
    }
    recursiveToString(rendered, components = rendered[COMPONENTS], onlyCids) {
      onlyCids = onlyCids ? new Set(onlyCids) : null;
      let output = { buffer: "", components, onlyCids };
      this.toOutputBuffer(rendered, null, output);
      return output.buffer;
    }
    componentCIDs(diff) {
      return Object.keys(diff[COMPONENTS] || {}).map((i) => parseInt(i));
    }
    isComponentOnlyDiff(diff) {
      if (!diff[COMPONENTS]) {
        return false;
      }
      return Object.keys(diff).length === 1;
    }
    getComponent(diff, cid) {
      return diff[COMPONENTS][cid];
    }
    mergeDiff(diff) {
      let newc = diff[COMPONENTS];
      let cache = {};
      delete diff[COMPONENTS];
      this.rendered = this.mutableMerge(this.rendered, diff);
      this.rendered[COMPONENTS] = this.rendered[COMPONENTS] || {};
      if (newc) {
        let oldc = this.rendered[COMPONENTS];
        for (let cid in newc) {
          newc[cid] = this.cachedFindComponent(cid, newc[cid], oldc, newc, cache);
        }
        for (let cid in newc) {
          oldc[cid] = newc[cid];
        }
        diff[COMPONENTS] = newc;
      }
    }
    cachedFindComponent(cid, cdiff, oldc, newc, cache) {
      if (cache[cid]) {
        return cache[cid];
      } else {
        let ndiff, stat, scid = cdiff[STATIC];
        if (isCid(scid)) {
          let tdiff;
          if (scid > 0) {
            tdiff = this.cachedFindComponent(scid, newc[scid], oldc, newc, cache);
          } else {
            tdiff = oldc[-scid];
          }
          stat = tdiff[STATIC];
          ndiff = this.cloneMerge(tdiff, cdiff);
          ndiff[STATIC] = stat;
        } else {
          ndiff = cdiff[STATIC] !== void 0 ? cdiff : this.cloneMerge(oldc[cid] || {}, cdiff);
        }
        cache[cid] = ndiff;
        return ndiff;
      }
    }
    mutableMerge(target, source) {
      if (source[STATIC] !== void 0) {
        return source;
      } else {
        this.doMutableMerge(target, source);
        return target;
      }
    }
    doMutableMerge(target, source) {
      for (let key in source) {
        let val = source[key];
        let targetVal = target[key];
        if (isObject(val) && val[STATIC] === void 0 && isObject(targetVal)) {
          this.doMutableMerge(targetVal, val);
        } else {
          target[key] = val;
        }
      }
    }
    cloneMerge(target, source) {
      let merged = __spreadValues(__spreadValues({}, target), source);
      for (let key in merged) {
        let val = source[key];
        let targetVal = target[key];
        if (isObject(val) && val[STATIC] === void 0 && isObject(targetVal)) {
          merged[key] = this.cloneMerge(targetVal, val);
        }
      }
      return merged;
    }
    componentToString(cid) {
      return this.recursiveCIDToString(this.rendered[COMPONENTS], cid);
    }
    pruneCIDs(cids) {
      cids.forEach((cid) => delete this.rendered[COMPONENTS][cid]);
    }
    get() {
      return this.rendered;
    }
    isNewFingerprint(diff = {}) {
      return !!diff[STATIC];
    }
    templateStatic(part, templates) {
      if (typeof part === "number") {
        return templates[part];
      } else {
        return part;
      }
    }
    toOutputBuffer(rendered, templates, output) {
      if (rendered[DYNAMICS]) {
        return this.comprehensionToBuffer(rendered, templates, output);
      }
      let { [STATIC]: statics } = rendered;
      statics = this.templateStatic(statics, templates);
      output.buffer += statics[0];
      for (let i = 1; i < statics.length; i++) {
        this.dynamicToBuffer(rendered[i - 1], templates, output);
        output.buffer += statics[i];
      }
    }
    comprehensionToBuffer(rendered, templates, output) {
      let { [DYNAMICS]: dynamics, [STATIC]: statics } = rendered;
      statics = this.templateStatic(statics, templates);
      let compTemplates = templates || rendered[TEMPLATES];
      for (let d = 0; d < dynamics.length; d++) {
        let dynamic = dynamics[d];
        output.buffer += statics[0];
        for (let i = 1; i < statics.length; i++) {
          this.dynamicToBuffer(dynamic[i - 1], compTemplates, output);
          output.buffer += statics[i];
        }
      }
    }
    dynamicToBuffer(rendered, templates, output) {
      if (typeof rendered === "number") {
        output.buffer += this.recursiveCIDToString(output.components, rendered, output.onlyCids);
      } else if (isObject(rendered)) {
        this.toOutputBuffer(rendered, templates, output);
      } else {
        output.buffer += rendered;
      }
    }
    recursiveCIDToString(components, cid, onlyCids) {
      let component = components[cid] || logError(`no component for CID ${cid}`, components);
      let template = document.createElement("template");
      template.innerHTML = this.recursiveToString(component, components, onlyCids);
      let container = template.content;
      let skip = onlyCids && !onlyCids.has(cid);
      let [hasChildNodes, hasChildComponents] = Array.from(container.childNodes).reduce(([hasNodes, hasComponents], child, i) => {
        if (child.nodeType === Node.ELEMENT_NODE) {
          if (child.getAttribute(PHX_COMPONENT)) {
            return [hasNodes, true];
          }
          child.setAttribute(PHX_COMPONENT, cid);
          if (!child.id) {
            child.id = `${this.parentViewId()}-${cid}-${i}`;
          }
          if (skip) {
            child.setAttribute(PHX_SKIP, "");
            child.innerHTML = "";
          }
          return [true, hasComponents];
        } else {
          if (child.nodeValue.trim() !== "") {
            logError(`only HTML element tags are allowed at the root of components.

got: "${child.nodeValue.trim()}"

within:
`, template.innerHTML.trim());
            child.replaceWith(this.createSpan(child.nodeValue, cid));
            return [true, hasComponents];
          } else {
            child.remove();
            return [hasNodes, hasComponents];
          }
        }
      }, [false, false]);
      if (!hasChildNodes && !hasChildComponents) {
        logError("expected at least one HTML element tag inside a component, but the component is empty:\n", template.innerHTML.trim());
        return this.createSpan("", cid).outerHTML;
      } else if (!hasChildNodes && hasChildComponents) {
        logError("expected at least one HTML element tag directly inside a component, but only subcomponents were found. A component must render at least one HTML tag directly inside itself.", template.innerHTML.trim());
        return template.innerHTML;
      } else {
        return template.innerHTML;
      }
    }
    createSpan(text, cid) {
      let span = document.createElement("span");
      span.innerText = text;
      span.setAttribute(PHX_COMPONENT, cid);
      return span;
    }
  };
  var viewHookID = 1;
  var ViewHook = class {
    static makeID() {
      return viewHookID++;
    }
    static elementID(el) {
      return el.phxHookId;
    }
    constructor(view, el, callbacks) {
      this.__view = view;
      this.liveSocket = view.liveSocket;
      this.__callbacks = callbacks;
      this.__listeners = /* @__PURE__ */ new Set();
      this.__isDisconnected = false;
      this.el = el;
      this.el.phxHookId = this.constructor.makeID();
      for (let key in this.__callbacks) {
        this[key] = this.__callbacks[key];
      }
    }
    __mounted() {
      this.mounted && this.mounted();
    }
    __updated() {
      this.updated && this.updated();
    }
    __beforeUpdate() {
      this.beforeUpdate && this.beforeUpdate();
    }
    __destroyed() {
      this.destroyed && this.destroyed();
    }
    __reconnected() {
      if (this.__isDisconnected) {
        this.__isDisconnected = false;
        this.reconnected && this.reconnected();
      }
    }
    __disconnected() {
      this.__isDisconnected = true;
      this.disconnected && this.disconnected();
    }
    pushEvent(event, payload = {}, onReply = function() {
    }) {
      return this.__view.pushHookEvent(null, event, payload, onReply);
    }
    pushEventTo(phxTarget, event, payload = {}, onReply = function() {
    }) {
      return this.__view.withinTargets(phxTarget, (view, targetCtx) => {
        return view.pushHookEvent(targetCtx, event, payload, onReply);
      });
    }
    handleEvent(event, callback) {
      let callbackRef = (customEvent, bypass) => bypass ? event : callback(customEvent.detail);
      window.addEventListener(`phx:${event}`, callbackRef);
      this.__listeners.add(callbackRef);
      return callbackRef;
    }
    removeHandleEvent(callbackRef) {
      let event = callbackRef(null, true);
      window.removeEventListener(`phx:${event}`, callbackRef);
      this.__listeners.delete(callbackRef);
    }
    upload(name, files) {
      return this.__view.dispatchUploads(name, files);
    }
    uploadTo(phxTarget, name, files) {
      return this.__view.withinTargets(phxTarget, (view) => view.dispatchUploads(name, files));
    }
    __cleanup__() {
      this.__listeners.forEach((callbackRef) => this.removeHandleEvent(callbackRef));
    }
  };
  var JS = {
    exec(eventType, phxEvent, view, sourceEl, defaults) {
      let [defaultKind, defaultArgs] = defaults || [null, {}];
      let commands = phxEvent.charAt(0) === "[" ? JSON.parse(phxEvent) : [[defaultKind, defaultArgs]];
      commands.forEach(([kind, args]) => {
        if (kind === defaultKind && defaultArgs.data) {
          args.data = Object.assign(args.data || {}, defaultArgs.data);
        }
        this.filterToEls(sourceEl, args).forEach((el) => {
          this[`exec_${kind}`](eventType, phxEvent, view, sourceEl, el, args);
        });
      });
    },
    isVisible(el) {
      return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length > 0);
    },
    exec_dispatch(eventType, phxEvent, view, sourceEl, el, { to, event, detail, bubbles }) {
      detail = detail || {};
      detail.dispatcher = sourceEl;
      dom_default.dispatchEvent(el, event, { detail, bubbles });
    },
    exec_push(eventType, phxEvent, view, sourceEl, el, args) {
      if (!view.isConnected()) {
        return;
      }
      let { event, data, target, page_loading, loading, value, dispatcher } = args;
      let pushOpts = { loading, value, target, page_loading: !!page_loading };
      let targetSrc = eventType === "change" && dispatcher ? dispatcher : sourceEl;
      let phxTarget = target || targetSrc.getAttribute(view.binding("target")) || targetSrc;
      view.withinTargets(phxTarget, (targetView, targetCtx) => {
        if (eventType === "change") {
          let { newCid, _target, callback } = args;
          _target = _target || (sourceEl instanceof HTMLInputElement ? sourceEl.name : void 0);
          if (_target) {
            pushOpts._target = _target;
          }
          targetView.pushInput(sourceEl, targetCtx, newCid, event || phxEvent, pushOpts, callback);
        } else if (eventType === "submit") {
          targetView.submitForm(sourceEl, targetCtx, event || phxEvent, pushOpts);
        } else {
          targetView.pushEvent(eventType, sourceEl, targetCtx, event || phxEvent, data, pushOpts);
        }
      });
    },
    exec_add_class(eventType, phxEvent, view, sourceEl, el, { names, transition, time }) {
      this.addOrRemoveClasses(el, names, [], transition, time, view);
    },
    exec_remove_class(eventType, phxEvent, view, sourceEl, el, { names, transition, time }) {
      this.addOrRemoveClasses(el, [], names, transition, time, view);
    },
    exec_transition(eventType, phxEvent, view, sourceEl, el, { time, transition }) {
      let [transition_start, running, transition_end] = transition;
      let onStart = () => this.addOrRemoveClasses(el, transition_start.concat(running), []);
      let onDone = () => this.addOrRemoveClasses(el, transition_end, transition_start.concat(running));
      view.transition(time, onStart, onDone);
    },
    exec_toggle(eventType, phxEvent, view, sourceEl, el, { display, ins, outs, time }) {
      this.toggle(eventType, view, el, display, ins, outs, time);
    },
    exec_show(eventType, phxEvent, view, sourceEl, el, { display, transition, time }) {
      this.show(eventType, view, el, display, transition, time);
    },
    exec_hide(eventType, phxEvent, view, sourceEl, el, { display, transition, time }) {
      this.hide(eventType, view, el, display, transition, time);
    },
    exec_set_attr(eventType, phxEvent, view, sourceEl, el, { attr: [attr, val] }) {
      this.setOrRemoveAttrs(el, [[attr, val]], []);
    },
    exec_remove_attr(eventType, phxEvent, view, sourceEl, el, { attr }) {
      this.setOrRemoveAttrs(el, [], [attr]);
    },
    show(eventType, view, el, display, transition, time) {
      if (!this.isVisible(el)) {
        this.toggle(eventType, view, el, display, transition, null, time);
      }
    },
    hide(eventType, view, el, display, transition, time) {
      if (this.isVisible(el)) {
        this.toggle(eventType, view, el, display, null, transition, time);
      }
    },
    toggle(eventType, view, el, display, ins, outs, time) {
      let [inClasses, inStartClasses, inEndClasses] = ins || [[], [], []];
      let [outClasses, outStartClasses, outEndClasses] = outs || [[], [], []];
      if (inClasses.length > 0 || outClasses.length > 0) {
        if (this.isVisible(el)) {
          let onStart = () => {
            this.addOrRemoveClasses(el, outStartClasses, inClasses.concat(inStartClasses).concat(inEndClasses));
            window.requestAnimationFrame(() => {
              this.addOrRemoveClasses(el, outClasses, []);
              window.requestAnimationFrame(() => this.addOrRemoveClasses(el, outEndClasses, outStartClasses));
            });
          };
          el.dispatchEvent(new Event("phx:hide-start"));
          view.transition(time, onStart, () => {
            this.addOrRemoveClasses(el, [], outClasses.concat(outEndClasses));
            dom_default.putSticky(el, "toggle", (currentEl) => currentEl.style.display = "none");
            el.dispatchEvent(new Event("phx:hide-end"));
          });
        } else {
          if (eventType === "remove") {
            return;
          }
          let onStart = () => {
            this.addOrRemoveClasses(el, inStartClasses, outClasses.concat(outStartClasses).concat(outEndClasses));
            dom_default.putSticky(el, "toggle", (currentEl) => currentEl.style.display = display || "block");
            window.requestAnimationFrame(() => {
              this.addOrRemoveClasses(el, inClasses, []);
              window.requestAnimationFrame(() => this.addOrRemoveClasses(el, inEndClasses, inStartClasses));
            });
          };
          el.dispatchEvent(new Event("phx:show-start"));
          view.transition(time, onStart, () => {
            this.addOrRemoveClasses(el, [], inClasses.concat(inEndClasses));
            el.dispatchEvent(new Event("phx:show-end"));
          });
        }
      } else {
        if (this.isVisible(el)) {
          window.requestAnimationFrame(() => {
            el.dispatchEvent(new Event("phx:hide-start"));
            dom_default.putSticky(el, "toggle", (currentEl) => currentEl.style.display = "none");
            el.dispatchEvent(new Event("phx:hide-end"));
          });
        } else {
          window.requestAnimationFrame(() => {
            el.dispatchEvent(new Event("phx:show-start"));
            dom_default.putSticky(el, "toggle", (currentEl) => currentEl.style.display = display || "block");
            el.dispatchEvent(new Event("phx:show-end"));
          });
        }
      }
    },
    addOrRemoveClasses(el, adds, removes, transition, time, view) {
      let [transition_run, transition_start, transition_end] = transition || [[], [], []];
      if (transition_run.length > 0) {
        let onStart = () => this.addOrRemoveClasses(el, transition_start.concat(transition_run), []);
        let onDone = () => this.addOrRemoveClasses(el, adds.concat(transition_end), removes.concat(transition_run).concat(transition_start));
        return view.transition(time, onStart, onDone);
      }
      window.requestAnimationFrame(() => {
        let [prevAdds, prevRemoves] = dom_default.getSticky(el, "classes", [[], []]);
        let keepAdds = adds.filter((name) => prevAdds.indexOf(name) < 0 && !el.classList.contains(name));
        let keepRemoves = removes.filter((name) => prevRemoves.indexOf(name) < 0 && el.classList.contains(name));
        let newAdds = prevAdds.filter((name) => removes.indexOf(name) < 0).concat(keepAdds);
        let newRemoves = prevRemoves.filter((name) => adds.indexOf(name) < 0).concat(keepRemoves);
        dom_default.putSticky(el, "classes", (currentEl) => {
          currentEl.classList.remove(...newRemoves);
          currentEl.classList.add(...newAdds);
          return [newAdds, newRemoves];
        });
      });
    },
    setOrRemoveAttrs(el, sets, removes) {
      let [prevSets, prevRemoves] = dom_default.getSticky(el, "attrs", [[], []]);
      let alteredAttrs = sets.map(([attr, _val]) => attr).concat(removes);
      let newSets = prevSets.filter(([attr, _val]) => !alteredAttrs.includes(attr)).concat(sets);
      let newRemoves = prevRemoves.filter((attr) => !alteredAttrs.includes(attr)).concat(removes);
      dom_default.putSticky(el, "attrs", (currentEl) => {
        newRemoves.forEach((attr) => currentEl.removeAttribute(attr));
        newSets.forEach(([attr, val]) => currentEl.setAttribute(attr, val));
        return [newSets, newRemoves];
      });
    },
    hasAllClasses(el, classes) {
      return classes.every((name) => el.classList.contains(name));
    },
    isToggledOut(el, outClasses) {
      return !this.isVisible(el) || this.hasAllClasses(el, outClasses);
    },
    filterToEls(sourceEl, { to }) {
      return to ? dom_default.all(document, to) : [sourceEl];
    }
  };
  var js_default = JS;
  var serializeForm = (form, meta, onlyNames = []) => {
    let formData = new FormData(form);
    let toRemove = [];
    formData.forEach((val, key, _index) => {
      if (val instanceof File) {
        toRemove.push(key);
      }
    });
    toRemove.forEach((key) => formData.delete(key));
    let params = new URLSearchParams();
    for (let [key, val] of formData.entries()) {
      if (onlyNames.length === 0 || onlyNames.indexOf(key) >= 0) {
        params.append(key, val);
      }
    }
    for (let metaKey in meta) {
      params.append(metaKey, meta[metaKey]);
    }
    return params.toString();
  };
  var View = class {
    constructor(el, liveSocket2, parentView, flash) {
      this.liveSocket = liveSocket2;
      this.flash = flash;
      this.parent = parentView;
      this.root = parentView ? parentView.root : this;
      this.el = el;
      this.id = this.el.id;
      this.ref = 0;
      this.childJoins = 0;
      this.loaderTimer = null;
      this.pendingDiffs = [];
      this.pruningCIDs = [];
      this.redirect = false;
      this.href = null;
      this.joinCount = this.parent ? this.parent.joinCount - 1 : 0;
      this.joinPending = true;
      this.destroyed = false;
      this.joinCallback = function(onDone) {
        onDone && onDone();
      };
      this.stopCallback = function() {
      };
      this.pendingJoinOps = this.parent ? null : [];
      this.viewHooks = {};
      this.uploaders = {};
      this.formSubmits = [];
      this.children = this.parent ? null : {};
      this.root.children[this.id] = {};
      this.channel = this.liveSocket.channel(`lv:${this.id}`, () => {
        return {
          redirect: this.redirect ? this.href : void 0,
          url: this.redirect ? void 0 : this.href || void 0,
          params: this.connectParams(),
          session: this.getSession(),
          static: this.getStatic(),
          flash: this.flash
        };
      });
      this.showLoader(this.liveSocket.loaderTimeout);
      this.bindChannel();
    }
    setHref(href) {
      this.href = href;
    }
    setRedirect(href) {
      this.redirect = true;
      this.href = href;
    }
    isMain() {
      return this.el.hasAttribute(PHX_MAIN);
    }
    connectParams() {
      let params = this.liveSocket.params(this.el);
      let manifest = dom_default.all(document, `[${this.binding(PHX_TRACK_STATIC)}]`).map((node) => node.src || node.href).filter((url) => typeof url === "string");
      if (manifest.length > 0) {
        params["_track_static"] = manifest;
      }
      params["_mounts"] = this.joinCount;
      return params;
    }
    isConnected() {
      return this.channel.canPush();
    }
    getSession() {
      return this.el.getAttribute(PHX_SESSION);
    }
    getStatic() {
      let val = this.el.getAttribute(PHX_STATIC);
      return val === "" ? null : val;
    }
    destroy(callback = function() {
    }) {
      this.destroyAllChildren();
      this.destroyed = true;
      delete this.root.children[this.id];
      if (this.parent) {
        delete this.root.children[this.parent.id][this.id];
      }
      clearTimeout(this.loaderTimer);
      let onFinished = () => {
        callback();
        for (let id in this.viewHooks) {
          this.destroyHook(this.viewHooks[id]);
        }
      };
      dom_default.markPhxChildDestroyed(this.el);
      this.log("destroyed", () => ["the child has been removed from the parent"]);
      this.channel.leave().receive("ok", onFinished).receive("error", onFinished).receive("timeout", onFinished);
    }
    setContainerClasses(...classes) {
      this.el.classList.remove(PHX_CONNECTED_CLASS, PHX_DISCONNECTED_CLASS, PHX_ERROR_CLASS);
      this.el.classList.add(...classes);
    }
    showLoader(timeout) {
      clearTimeout(this.loaderTimer);
      if (timeout) {
        this.loaderTimer = setTimeout(() => this.showLoader(), timeout);
      } else {
        for (let id in this.viewHooks) {
          this.viewHooks[id].__disconnected();
        }
        this.setContainerClasses(PHX_DISCONNECTED_CLASS);
      }
    }
    hideLoader() {
      clearTimeout(this.loaderTimer);
      this.setContainerClasses(PHX_CONNECTED_CLASS);
    }
    triggerReconnected() {
      for (let id in this.viewHooks) {
        this.viewHooks[id].__reconnected();
      }
    }
    log(kind, msgCallback) {
      this.liveSocket.log(this, kind, msgCallback);
    }
    transition(time, onStart, onDone = function() {
    }) {
      this.liveSocket.transition(time, onStart, onDone);
    }
    withinTargets(phxTarget, callback) {
      if (phxTarget instanceof HTMLElement || phxTarget instanceof SVGElement) {
        return this.liveSocket.owner(phxTarget, (view) => callback(view, phxTarget));
      }
      if (isCid(phxTarget)) {
        let targets = dom_default.findComponentNodeList(this.el, phxTarget);
        if (targets.length === 0) {
          logError(`no component found matching phx-target of ${phxTarget}`);
        } else {
          callback(this, parseInt(phxTarget));
        }
      } else {
        let targets = Array.from(document.querySelectorAll(phxTarget));
        if (targets.length === 0) {
          logError(`nothing found matching the phx-target selector "${phxTarget}"`);
        }
        targets.forEach((target) => this.liveSocket.owner(target, (view) => callback(view, target)));
      }
    }
    applyDiff(type, rawDiff, callback) {
      this.log(type, () => ["", clone(rawDiff)]);
      let { diff, reply, events, title } = Rendered.extract(rawDiff);
      if (title) {
        dom_default.putTitle(title);
      }
      callback({ diff, reply, events });
      return reply;
    }
    onJoin(resp) {
      let { rendered, container } = resp;
      if (container) {
        let [tag, attrs] = container;
        this.el = dom_default.replaceRootContainer(this.el, tag, attrs);
      }
      this.childJoins = 0;
      this.joinPending = true;
      this.flash = null;
      browser_default.dropLocal(this.liveSocket.localStorage, window.location.pathname, CONSECUTIVE_RELOADS);
      this.applyDiff("mount", rendered, ({ diff, events }) => {
        this.rendered = new Rendered(this.id, diff);
        let html = this.renderContainer(null, "join");
        this.dropPendingRefs();
        let forms = this.formsForRecovery(html);
        this.joinCount++;
        if (forms.length > 0) {
          forms.forEach(([form, newForm, newCid], i) => {
            this.pushFormRecovery(form, newCid, (resp2) => {
              if (i === forms.length - 1) {
                this.onJoinComplete(resp2, html, events);
              }
            });
          });
        } else {
          this.onJoinComplete(resp, html, events);
        }
      });
    }
    dropPendingRefs() {
      dom_default.all(document, `[${PHX_REF_SRC}="${this.id}"][${PHX_REF}]`, (el) => {
        el.removeAttribute(PHX_REF);
        el.removeAttribute(PHX_REF_SRC);
      });
    }
    onJoinComplete({ live_patch }, html, events) {
      if (this.joinCount > 1 || this.parent && !this.parent.isJoinPending()) {
        return this.applyJoinPatch(live_patch, html, events);
      }
      let newChildren = dom_default.findPhxChildrenInFragment(html, this.id).filter((toEl) => {
        let fromEl = toEl.id && this.el.querySelector(`[id="${toEl.id}"]`);
        let phxStatic = fromEl && fromEl.getAttribute(PHX_STATIC);
        if (phxStatic) {
          toEl.setAttribute(PHX_STATIC, phxStatic);
        }
        return this.joinChild(toEl);
      });
      if (newChildren.length === 0) {
        if (this.parent) {
          this.root.pendingJoinOps.push([this, () => this.applyJoinPatch(live_patch, html, events)]);
          this.parent.ackJoin(this);
        } else {
          this.onAllChildJoinsComplete();
          this.applyJoinPatch(live_patch, html, events);
        }
      } else {
        this.root.pendingJoinOps.push([this, () => this.applyJoinPatch(live_patch, html, events)]);
      }
    }
    attachTrueDocEl() {
      this.el = dom_default.byId(this.id);
      this.el.setAttribute(PHX_ROOT_ID, this.root.id);
    }
    applyJoinPatch(live_patch, html, events) {
      this.attachTrueDocEl();
      let patch = new DOMPatch(this, this.el, this.id, html, null);
      patch.markPrunableContentForRemoval();
      this.performPatch(patch, false);
      this.joinNewChildren();
      dom_default.all(this.el, `[${this.binding(PHX_HOOK)}], [data-phx-${PHX_HOOK}]`, (hookEl) => {
        let hook = this.addHook(hookEl);
        if (hook) {
          hook.__mounted();
        }
      });
      this.joinPending = false;
      this.liveSocket.dispatchEvents(events);
      this.applyPendingUpdates();
      if (live_patch) {
        let { kind, to } = live_patch;
        this.liveSocket.historyPatch(to, kind);
      }
      this.hideLoader();
      if (this.joinCount > 1) {
        this.triggerReconnected();
      }
      this.stopCallback();
    }
    triggerBeforeUpdateHook(fromEl, toEl) {
      this.liveSocket.triggerDOM("onBeforeElUpdated", [fromEl, toEl]);
      let hook = this.getHook(fromEl);
      let isIgnored = hook && dom_default.isIgnored(fromEl, this.binding(PHX_UPDATE));
      if (hook && !fromEl.isEqualNode(toEl) && !(isIgnored && isEqualObj(fromEl.dataset, toEl.dataset))) {
        hook.__beforeUpdate();
        return hook;
      }
    }
    performPatch(patch, pruneCids) {
      let removedEls = [];
      let phxChildrenAdded = false;
      let updatedHookIds = /* @__PURE__ */ new Set();
      patch.after("added", (el) => {
        this.liveSocket.triggerDOM("onNodeAdded", [el]);
        let newHook = this.addHook(el);
        if (newHook) {
          newHook.__mounted();
        }
      });
      patch.after("phxChildAdded", (el) => {
        if (dom_default.isPhxSticky(el)) {
          this.liveSocket.joinRootViews();
        } else {
          phxChildrenAdded = true;
        }
      });
      patch.before("updated", (fromEl, toEl) => {
        let hook = this.triggerBeforeUpdateHook(fromEl, toEl);
        if (hook) {
          updatedHookIds.add(fromEl.id);
        }
      });
      patch.after("updated", (el) => {
        if (updatedHookIds.has(el.id)) {
          this.getHook(el).__updated();
        }
      });
      patch.after("discarded", (el) => {
        if (el.nodeType === Node.ELEMENT_NODE) {
          removedEls.push(el);
        }
      });
      patch.after("transitionsDiscarded", (els) => this.afterElementsRemoved(els, pruneCids));
      patch.perform();
      this.afterElementsRemoved(removedEls, pruneCids);
      return phxChildrenAdded;
    }
    afterElementsRemoved(elements, pruneCids) {
      let destroyedCIDs = [];
      elements.forEach((parent) => {
        let components = dom_default.all(parent, `[${PHX_COMPONENT}]`);
        let hooks = dom_default.all(parent, `[${this.binding(PHX_HOOK)}]`);
        components.concat(parent).forEach((el) => {
          let cid = this.componentID(el);
          if (isCid(cid) && destroyedCIDs.indexOf(cid) === -1) {
            destroyedCIDs.push(cid);
          }
        });
        hooks.concat(parent).forEach((hookEl) => {
          let hook = this.getHook(hookEl);
          hook && this.destroyHook(hook);
        });
      });
      if (pruneCids) {
        this.maybePushComponentsDestroyed(destroyedCIDs);
      }
    }
    joinNewChildren() {
      dom_default.findPhxChildren(this.el, this.id).forEach((el) => this.joinChild(el));
    }
    getChildById(id) {
      return this.root.children[this.id][id];
    }
    getDescendentByEl(el) {
      if (el.id === this.id) {
        return this;
      } else {
        return this.children[el.getAttribute(PHX_PARENT_ID)][el.id];
      }
    }
    destroyDescendent(id) {
      for (let parentId in this.root.children) {
        for (let childId in this.root.children[parentId]) {
          if (childId === id) {
            return this.root.children[parentId][childId].destroy();
          }
        }
      }
    }
    joinChild(el) {
      let child = this.getChildById(el.id);
      if (!child) {
        let view = new View(el, this.liveSocket, this);
        this.root.children[this.id][view.id] = view;
        view.join();
        this.childJoins++;
        return true;
      }
    }
    isJoinPending() {
      return this.joinPending;
    }
    ackJoin(_child) {
      this.childJoins--;
      if (this.childJoins === 0) {
        if (this.parent) {
          this.parent.ackJoin(this);
        } else {
          this.onAllChildJoinsComplete();
        }
      }
    }
    onAllChildJoinsComplete() {
      this.joinCallback(() => {
        this.pendingJoinOps.forEach(([view, op]) => {
          if (!view.isDestroyed()) {
            op();
          }
        });
        this.pendingJoinOps = [];
      });
    }
    update(diff, events) {
      if (this.isJoinPending() || this.liveSocket.hasPendingLink() && !dom_default.isPhxSticky(this.el)) {
        return this.pendingDiffs.push({ diff, events });
      }
      this.rendered.mergeDiff(diff);
      let phxChildrenAdded = false;
      if (this.rendered.isComponentOnlyDiff(diff)) {
        this.liveSocket.time("component patch complete", () => {
          let parentCids = dom_default.findParentCIDs(this.el, this.rendered.componentCIDs(diff));
          parentCids.forEach((parentCID) => {
            if (this.componentPatch(this.rendered.getComponent(diff, parentCID), parentCID)) {
              phxChildrenAdded = true;
            }
          });
        });
      } else if (!isEmpty(diff)) {
        this.liveSocket.time("full patch complete", () => {
          let html = this.renderContainer(diff, "update");
          let patch = new DOMPatch(this, this.el, this.id, html, null);
          phxChildrenAdded = this.performPatch(patch, true);
        });
      }
      this.liveSocket.dispatchEvents(events);
      if (phxChildrenAdded) {
        this.joinNewChildren();
      }
    }
    renderContainer(diff, kind) {
      return this.liveSocket.time(`toString diff (${kind})`, () => {
        let tag = this.el.tagName;
        let cids = diff ? this.rendered.componentCIDs(diff).concat(this.pruningCIDs) : null;
        let html = this.rendered.toString(cids);
        return `<${tag}>${html}</${tag}>`;
      });
    }
    componentPatch(diff, cid) {
      if (isEmpty(diff))
        return false;
      let html = this.rendered.componentToString(cid);
      let patch = new DOMPatch(this, this.el, this.id, html, cid);
      let childrenAdded = this.performPatch(patch, true);
      return childrenAdded;
    }
    getHook(el) {
      return this.viewHooks[ViewHook.elementID(el)];
    }
    addHook(el) {
      if (ViewHook.elementID(el) || !el.getAttribute) {
        return;
      }
      let hookName = el.getAttribute(`data-phx-${PHX_HOOK}`) || el.getAttribute(this.binding(PHX_HOOK));
      if (hookName && !this.ownsElement(el)) {
        return;
      }
      let callbacks = this.liveSocket.getHookCallbacks(hookName);
      if (callbacks) {
        if (!el.id) {
          logError(`no DOM ID for hook "${hookName}". Hooks require a unique ID on each element.`, el);
        }
        let hook = new ViewHook(this, el, callbacks);
        this.viewHooks[ViewHook.elementID(hook.el)] = hook;
        return hook;
      } else if (hookName !== null) {
        logError(`unknown hook found for "${hookName}"`, el);
      }
    }
    destroyHook(hook) {
      hook.__destroyed();
      hook.__cleanup__();
      delete this.viewHooks[ViewHook.elementID(hook.el)];
    }
    applyPendingUpdates() {
      this.pendingDiffs.forEach(({ diff, events }) => this.update(diff, events));
      this.pendingDiffs = [];
    }
    onChannel(event, cb) {
      this.liveSocket.onChannel(this.channel, event, (resp) => {
        if (this.isJoinPending()) {
          this.root.pendingJoinOps.push([this, () => cb(resp)]);
        } else {
          this.liveSocket.requestDOMUpdate(() => cb(resp));
        }
      });
    }
    bindChannel() {
      this.liveSocket.onChannel(this.channel, "diff", (rawDiff) => {
        this.liveSocket.requestDOMUpdate(() => {
          this.applyDiff("update", rawDiff, ({ diff, events }) => this.update(diff, events));
        });
      });
      this.onChannel("redirect", ({ to, flash }) => this.onRedirect({ to, flash }));
      this.onChannel("live_patch", (redir) => this.onLivePatch(redir));
      this.onChannel("live_redirect", (redir) => this.onLiveRedirect(redir));
      this.channel.onError((reason) => this.onError(reason));
      this.channel.onClose((reason) => this.onClose(reason));
    }
    destroyAllChildren() {
      for (let id in this.root.children[this.id]) {
        this.getChildById(id).destroy();
      }
    }
    onLiveRedirect(redir) {
      let { to, kind, flash } = redir;
      let url = this.expandURL(to);
      this.liveSocket.historyRedirect(url, kind, flash);
    }
    onLivePatch(redir) {
      let { to, kind } = redir;
      this.href = this.expandURL(to);
      this.liveSocket.historyPatch(to, kind);
    }
    expandURL(to) {
      return to.startsWith("/") ? `${window.location.protocol}//${window.location.host}${to}` : to;
    }
    onRedirect({ to, flash }) {
      this.liveSocket.redirect(to, flash);
    }
    isDestroyed() {
      return this.destroyed;
    }
    join(callback) {
      if (this.isMain()) {
        this.stopCallback = this.liveSocket.withPageLoading({ to: this.href, kind: "initial" });
      }
      this.joinCallback = (onDone) => {
        onDone = onDone || function() {
        };
        callback ? callback(this.joinCount, onDone) : onDone();
      };
      this.liveSocket.wrapPush(this, { timeout: false }, () => {
        return this.channel.join().receive("ok", (data) => {
          if (!this.isDestroyed()) {
            this.liveSocket.requestDOMUpdate(() => this.onJoin(data));
          }
        }).receive("error", (resp) => !this.isDestroyed() && this.onJoinError(resp)).receive("timeout", () => !this.isDestroyed() && this.onJoinError({ reason: "timeout" }));
      });
    }
    onJoinError(resp) {
      if (resp.reason === "unauthorized" || resp.reason === "stale") {
        this.log("error", () => ["unauthorized live_redirect. Falling back to page request", resp]);
        return this.onRedirect({ to: this.href });
      }
      if (resp.redirect || resp.live_redirect) {
        this.joinPending = false;
        this.channel.leave();
      }
      if (resp.redirect) {
        return this.onRedirect(resp.redirect);
      }
      if (resp.live_redirect) {
        return this.onLiveRedirect(resp.live_redirect);
      }
      this.log("error", () => ["unable to join", resp]);
      if (this.liveSocket.isConnected()) {
        this.liveSocket.reloadWithJitter(this);
      }
    }
    onClose(reason) {
      if (this.isDestroyed()) {
        return;
      }
      if (this.liveSocket.hasPendingLink() && reason !== "leave") {
        return this.liveSocket.reloadWithJitter(this);
      }
      this.destroyAllChildren();
      this.liveSocket.dropActiveElement(this);
      if (document.activeElement) {
        document.activeElement.blur();
      }
      if (this.liveSocket.isUnloaded()) {
        this.showLoader(BEFORE_UNLOAD_LOADER_TIMEOUT);
      }
    }
    onError(reason) {
      this.onClose(reason);
      if (this.liveSocket.isConnected()) {
        this.log("error", () => ["view crashed", reason]);
      }
      if (!this.liveSocket.isUnloaded()) {
        this.displayError();
      }
    }
    displayError() {
      if (this.isMain()) {
        dom_default.dispatchEvent(window, "phx:page-loading-start", { detail: { to: this.href, kind: "error" } });
      }
      this.showLoader();
      this.setContainerClasses(PHX_DISCONNECTED_CLASS, PHX_ERROR_CLASS);
    }
    pushWithReply(refGenerator, event, payload, onReply = function() {
    }) {
      if (!this.isConnected()) {
        return;
      }
      let [ref, [el], opts] = refGenerator ? refGenerator() : [null, [], {}];
      let onLoadingDone = function() {
      };
      if (opts.page_loading || el && el.getAttribute(this.binding(PHX_PAGE_LOADING)) !== null) {
        onLoadingDone = this.liveSocket.withPageLoading({ kind: "element", target: el });
      }
      if (typeof payload.cid !== "number") {
        delete payload.cid;
      }
      return this.liveSocket.wrapPush(this, { timeout: true }, () => {
        return this.channel.push(event, payload, PUSH_TIMEOUT).receive("ok", (resp) => {
          if (ref !== null) {
            this.undoRefs(ref);
          }
          let finish = (hookReply) => {
            if (resp.redirect) {
              this.onRedirect(resp.redirect);
            }
            if (resp.live_patch) {
              this.onLivePatch(resp.live_patch);
            }
            if (resp.live_redirect) {
              this.onLiveRedirect(resp.live_redirect);
            }
            onLoadingDone();
            onReply(resp, hookReply);
          };
          if (resp.diff) {
            this.liveSocket.requestDOMUpdate(() => {
              let hookReply = this.applyDiff("update", resp.diff, ({ diff, events }) => {
                this.update(diff, events);
              });
              finish(hookReply);
            });
          } else {
            finish(null);
          }
        });
      });
    }
    undoRefs(ref) {
      dom_default.all(document, `[${PHX_REF_SRC}="${this.id}"][${PHX_REF}="${ref}"]`, (el) => {
        let disabledVal = el.getAttribute(PHX_DISABLED);
        el.removeAttribute(PHX_REF);
        el.removeAttribute(PHX_REF_SRC);
        if (el.getAttribute(PHX_READONLY) !== null) {
          el.readOnly = false;
          el.removeAttribute(PHX_READONLY);
        }
        if (disabledVal !== null) {
          el.disabled = disabledVal === "true" ? true : false;
          el.removeAttribute(PHX_DISABLED);
        }
        PHX_EVENT_CLASSES.forEach((className) => dom_default.removeClass(el, className));
        let disableRestore = el.getAttribute(PHX_DISABLE_WITH_RESTORE);
        if (disableRestore !== null) {
          el.innerText = disableRestore;
          el.removeAttribute(PHX_DISABLE_WITH_RESTORE);
        }
        let toEl = dom_default.private(el, PHX_REF);
        if (toEl) {
          let hook = this.triggerBeforeUpdateHook(el, toEl);
          DOMPatch.patchEl(el, toEl, this.liveSocket.getActiveElement());
          if (hook) {
            hook.__updated();
          }
          dom_default.deletePrivate(el, PHX_REF);
        }
      });
    }
    putRef(elements, event, opts = {}) {
      let newRef = this.ref++;
      let disableWith = this.binding(PHX_DISABLE_WITH);
      if (opts.loading) {
        elements = elements.concat(dom_default.all(document, opts.loading));
      }
      elements.forEach((el) => {
        el.classList.add(`phx-${event}-loading`);
        el.setAttribute(PHX_REF, newRef);
        el.setAttribute(PHX_REF_SRC, this.el.id);
        let disableText = el.getAttribute(disableWith);
        if (disableText !== null) {
          if (!el.getAttribute(PHX_DISABLE_WITH_RESTORE)) {
            el.setAttribute(PHX_DISABLE_WITH_RESTORE, el.innerText);
          }
          if (disableText !== "") {
            el.innerText = disableText;
          }
          el.setAttribute("disabled", "");
        }
      });
      return [newRef, elements, opts];
    }
    componentID(el) {
      let cid = el.getAttribute && el.getAttribute(PHX_COMPONENT);
      return cid ? parseInt(cid) : null;
    }
    targetComponentID(target, targetCtx, opts = {}) {
      if (isCid(targetCtx)) {
        return targetCtx;
      }
      let cidOrSelector = target.getAttribute(this.binding("target"));
      if (isCid(cidOrSelector)) {
        return parseInt(cidOrSelector);
      } else if (targetCtx && (cidOrSelector !== null || opts.target)) {
        return this.closestComponentID(targetCtx);
      } else {
        return null;
      }
    }
    closestComponentID(targetCtx) {
      if (isCid(targetCtx)) {
        return targetCtx;
      } else if (targetCtx) {
        return maybe(targetCtx.closest(`[${PHX_COMPONENT}]`), (el) => this.ownsElement(el) && this.componentID(el));
      } else {
        return null;
      }
    }
    pushHookEvent(targetCtx, event, payload, onReply) {
      if (!this.isConnected()) {
        this.log("hook", () => ["unable to push hook event. LiveView not connected", event, payload]);
        return false;
      }
      let [ref, els, opts] = this.putRef([], "hook");
      this.pushWithReply(() => [ref, els, opts], "event", {
        type: "hook",
        event,
        value: payload,
        cid: this.closestComponentID(targetCtx)
      }, (resp, reply) => onReply(reply, ref));
      return ref;
    }
    extractMeta(el, meta, value) {
      let prefix = this.binding("value-");
      for (let i = 0; i < el.attributes.length; i++) {
        if (!meta) {
          meta = {};
        }
        let name = el.attributes[i].name;
        if (name.startsWith(prefix)) {
          meta[name.replace(prefix, "")] = el.getAttribute(name);
        }
      }
      if (el.value !== void 0) {
        if (!meta) {
          meta = {};
        }
        meta.value = el.value;
        if (el.tagName === "INPUT" && CHECKABLE_INPUTS.indexOf(el.type) >= 0 && !el.checked) {
          delete meta.value;
        }
      }
      if (value) {
        if (!meta) {
          meta = {};
        }
        for (let key in value) {
          meta[key] = value[key];
        }
      }
      return meta;
    }
    pushEvent(type, el, targetCtx, phxEvent, meta, opts = {}) {
      this.pushWithReply(() => this.putRef([el], type, opts), "event", {
        type,
        event: phxEvent,
        value: this.extractMeta(el, meta, opts.value),
        cid: this.targetComponentID(el, targetCtx, opts)
      });
    }
    pushFileProgress(fileEl, entryRef, progress, onReply = function() {
    }) {
      this.liveSocket.withinOwners(fileEl.form, (view, targetCtx) => {
        view.pushWithReply(null, "progress", {
          event: fileEl.getAttribute(view.binding(PHX_PROGRESS)),
          ref: fileEl.getAttribute(PHX_UPLOAD_REF),
          entry_ref: entryRef,
          progress,
          cid: view.targetComponentID(fileEl.form, targetCtx)
        }, onReply);
      });
    }
    pushInput(inputEl, targetCtx, forceCid, phxEvent, opts, callback) {
      let uploads;
      let cid = isCid(forceCid) ? forceCid : this.targetComponentID(inputEl.form, targetCtx);
      let refGenerator = () => this.putRef([inputEl, inputEl.form], "change", opts);
      let formData;
      if (inputEl.getAttribute(this.binding("change"))) {
        formData = serializeForm(inputEl.form, { _target: opts._target }, [inputEl.name]);
      } else {
        formData = serializeForm(inputEl.form, { _target: opts._target });
      }
      if (dom_default.isUploadInput(inputEl) && inputEl.files && inputEl.files.length > 0) {
        LiveUploader.trackFiles(inputEl, Array.from(inputEl.files));
      }
      uploads = LiveUploader.serializeUploads(inputEl);
      let event = {
        type: "form",
        event: phxEvent,
        value: formData,
        uploads,
        cid
      };
      this.pushWithReply(refGenerator, "event", event, (resp) => {
        dom_default.showError(inputEl, this.liveSocket.binding(PHX_FEEDBACK_FOR));
        if (dom_default.isUploadInput(inputEl) && inputEl.getAttribute("data-phx-auto-upload") !== null) {
          if (LiveUploader.filesAwaitingPreflight(inputEl).length > 0) {
            let [ref, _els] = refGenerator();
            this.uploadFiles(inputEl.form, targetCtx, ref, cid, (_uploads) => {
              callback && callback(resp);
              this.triggerAwaitingSubmit(inputEl.form);
            });
          }
        } else {
          callback && callback(resp);
        }
      });
    }
    triggerAwaitingSubmit(formEl) {
      let awaitingSubmit = this.getScheduledSubmit(formEl);
      if (awaitingSubmit) {
        let [_el, _ref, _opts, callback] = awaitingSubmit;
        this.cancelSubmit(formEl);
        callback();
      }
    }
    getScheduledSubmit(formEl) {
      return this.formSubmits.find(([el, _ref, _opts, _callback]) => el.isSameNode(formEl));
    }
    scheduleSubmit(formEl, ref, opts, callback) {
      if (this.getScheduledSubmit(formEl)) {
        return true;
      }
      this.formSubmits.push([formEl, ref, opts, callback]);
    }
    cancelSubmit(formEl) {
      this.formSubmits = this.formSubmits.filter(([el, ref, _callback]) => {
        if (el.isSameNode(formEl)) {
          this.undoRefs(ref);
          return false;
        } else {
          return true;
        }
      });
    }
    pushFormSubmit(formEl, targetCtx, phxEvent, opts, onReply) {
      let filterIgnored = (el) => {
        let userIgnored = closestPhxBinding(el, `${this.binding(PHX_UPDATE)}=ignore`, el.form);
        return !(userIgnored || closestPhxBinding(el, "data-phx-update=ignore", el.form));
      };
      let filterDisables = (el) => {
        return el.hasAttribute(this.binding(PHX_DISABLE_WITH));
      };
      let filterButton = (el) => el.tagName == "BUTTON";
      let filterInput = (el) => ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      let refGenerator = () => {
        let formElements = Array.from(formEl.elements);
        let disables = formElements.filter(filterDisables);
        let buttons = formElements.filter(filterButton).filter(filterIgnored);
        let inputs = formElements.filter(filterInput).filter(filterIgnored);
        buttons.forEach((button) => {
          button.setAttribute(PHX_DISABLED, button.disabled);
          button.disabled = true;
        });
        inputs.forEach((input) => {
          input.setAttribute(PHX_READONLY, input.readOnly);
          input.readOnly = true;
          if (input.files) {
            input.setAttribute(PHX_DISABLED, input.disabled);
            input.disabled = true;
          }
        });
        formEl.setAttribute(this.binding(PHX_PAGE_LOADING), "");
        return this.putRef([formEl].concat(disables).concat(buttons).concat(inputs), "submit", opts);
      };
      let cid = this.targetComponentID(formEl, targetCtx);
      if (LiveUploader.hasUploadsInProgress(formEl)) {
        let [ref, _els] = refGenerator();
        let push = () => this.pushFormSubmit(formEl, targetCtx, phxEvent, opts, onReply);
        return this.scheduleSubmit(formEl, ref, opts, push);
      } else if (LiveUploader.inputsAwaitingPreflight(formEl).length > 0) {
        let [ref, els] = refGenerator();
        let proxyRefGen = () => [ref, els, opts];
        this.uploadFiles(formEl, targetCtx, ref, cid, (_uploads) => {
          let formData = serializeForm(formEl, {});
          this.pushWithReply(proxyRefGen, "event", {
            type: "form",
            event: phxEvent,
            value: formData,
            cid
          }, onReply);
        });
      } else {
        let formData = serializeForm(formEl, {});
        this.pushWithReply(refGenerator, "event", {
          type: "form",
          event: phxEvent,
          value: formData,
          cid
        }, onReply);
      }
    }
    uploadFiles(formEl, targetCtx, ref, cid, onComplete) {
      let joinCountAtUpload = this.joinCount;
      let inputEls = LiveUploader.activeFileInputs(formEl);
      let numFileInputsInProgress = inputEls.length;
      inputEls.forEach((inputEl) => {
        let uploader = new LiveUploader(inputEl, this, () => {
          numFileInputsInProgress--;
          if (numFileInputsInProgress === 0) {
            onComplete();
          }
        });
        this.uploaders[inputEl] = uploader;
        let entries = uploader.entries().map((entry) => entry.toPreflightPayload());
        let payload = {
          ref: inputEl.getAttribute(PHX_UPLOAD_REF),
          entries,
          cid: this.targetComponentID(inputEl.form, targetCtx)
        };
        this.log("upload", () => ["sending preflight request", payload]);
        this.pushWithReply(null, "allow_upload", payload, (resp) => {
          this.log("upload", () => ["got preflight response", resp]);
          if (resp.error) {
            this.undoRefs(ref);
            let [entry_ref, reason] = resp.error;
            this.log("upload", () => [`error for entry ${entry_ref}`, reason]);
          } else {
            let onError = (callback) => {
              this.channel.onError(() => {
                if (this.joinCount === joinCountAtUpload) {
                  callback();
                }
              });
            };
            uploader.initAdapterUpload(resp, onError, this.liveSocket);
          }
        });
      });
    }
    dispatchUploads(name, filesOrBlobs) {
      let inputs = dom_default.findUploadInputs(this.el).filter((el) => el.name === name);
      if (inputs.length === 0) {
        logError(`no live file inputs found matching the name "${name}"`);
      } else if (inputs.length > 1) {
        logError(`duplicate live file inputs found matching the name "${name}"`);
      } else {
        dom_default.dispatchEvent(inputs[0], PHX_TRACK_UPLOADS, { detail: { files: filesOrBlobs } });
      }
    }
    pushFormRecovery(form, newCid, callback) {
      this.liveSocket.withinOwners(form, (view, targetCtx) => {
        let input = form.elements[0];
        let phxEvent = form.getAttribute(this.binding(PHX_AUTO_RECOVER)) || form.getAttribute(this.binding("change"));
        js_default.exec("change", phxEvent, view, input, ["push", { _target: input.name, newCid, callback }]);
      });
    }
    pushLinkPatch(href, targetEl, callback) {
      let linkRef = this.liveSocket.setPendingLink(href);
      let refGen = targetEl ? () => this.putRef([targetEl], "click") : null;
      let fallback = () => this.liveSocket.redirect(window.location.href);
      let push = this.pushWithReply(refGen, "live_patch", { url: href }, (resp) => {
        this.liveSocket.requestDOMUpdate(() => {
          if (resp.link_redirect) {
            this.liveSocket.replaceMain(href, null, callback, linkRef);
          } else {
            if (this.liveSocket.commitPendingLink(linkRef)) {
              this.href = href;
            }
            this.applyPendingUpdates();
            callback && callback(linkRef);
          }
        });
      });
      if (push) {
        push.receive("timeout", fallback);
      } else {
        fallback();
      }
    }
    formsForRecovery(html) {
      if (this.joinCount === 0) {
        return [];
      }
      let phxChange = this.binding("change");
      let template = document.createElement("template");
      template.innerHTML = html;
      return dom_default.all(this.el, `form[${phxChange}]`).filter((form) => form.id && this.ownsElement(form)).filter((form) => form.elements.length > 0).filter((form) => form.getAttribute(this.binding(PHX_AUTO_RECOVER)) !== "ignore").map((form) => {
        let newForm = template.content.querySelector(`form[id="${form.id}"][${phxChange}="${form.getAttribute(phxChange)}"]`);
        if (newForm) {
          return [form, newForm, this.targetComponentID(newForm)];
        } else {
          return [form, null, null];
        }
      }).filter(([form, newForm, newCid]) => newForm);
    }
    maybePushComponentsDestroyed(destroyedCIDs) {
      let willDestroyCIDs = destroyedCIDs.filter((cid) => {
        return dom_default.findComponentNodeList(this.el, cid).length === 0;
      });
      if (willDestroyCIDs.length > 0) {
        this.pruningCIDs.push(...willDestroyCIDs);
        this.pushWithReply(null, "cids_will_destroy", { cids: willDestroyCIDs }, () => {
          this.pruningCIDs = this.pruningCIDs.filter((cid) => willDestroyCIDs.indexOf(cid) !== -1);
          let completelyDestroyCIDs = willDestroyCIDs.filter((cid) => {
            return dom_default.findComponentNodeList(this.el, cid).length === 0;
          });
          if (completelyDestroyCIDs.length > 0) {
            this.pushWithReply(null, "cids_destroyed", { cids: completelyDestroyCIDs }, (resp) => {
              this.rendered.pruneCIDs(resp.cids);
            });
          }
        });
      }
    }
    ownsElement(el) {
      return el.getAttribute(PHX_PARENT_ID) === this.id || maybe(el.closest(PHX_VIEW_SELECTOR), (node) => node.id) === this.id;
    }
    submitForm(form, targetCtx, phxEvent, opts = {}) {
      dom_default.putPrivate(form, PHX_HAS_SUBMITTED, true);
      let phxFeedback = this.liveSocket.binding(PHX_FEEDBACK_FOR);
      let inputs = Array.from(form.elements);
      this.liveSocket.blurActiveElement(this);
      this.pushFormSubmit(form, targetCtx, phxEvent, opts, () => {
        inputs.forEach((input) => dom_default.showError(input, phxFeedback));
        this.liveSocket.restorePreviouslyActiveFocus();
      });
    }
    binding(kind) {
      return this.liveSocket.binding(kind);
    }
  };
  var LiveSocket = class {
    constructor(url, phxSocket, opts = {}) {
      this.unloaded = false;
      if (!phxSocket || phxSocket.constructor.name === "Object") {
        throw new Error(`
      a phoenix Socket must be provided as the second argument to the LiveSocket constructor. For example:

          import {Socket} from "phoenix"
          import {LiveSocket} from "phoenix_live_view"
          let liveSocket = new LiveSocket("/live", Socket, {...})
      `);
      }
      this.socket = new phxSocket(url, opts);
      this.bindingPrefix = opts.bindingPrefix || BINDING_PREFIX;
      this.opts = opts;
      this.params = closure2(opts.params || {});
      this.viewLogger = opts.viewLogger;
      this.metadataCallbacks = opts.metadata || {};
      this.defaults = Object.assign(clone(DEFAULTS), opts.defaults || {});
      this.activeElement = null;
      this.prevActive = null;
      this.silenced = false;
      this.main = null;
      this.outgoingMainEl = null;
      this.clickStartedAtTarget = null;
      this.linkRef = 1;
      this.roots = {};
      this.href = window.location.href;
      this.pendingLink = null;
      this.currentLocation = clone(window.location);
      this.hooks = opts.hooks || {};
      this.uploaders = opts.uploaders || {};
      this.loaderTimeout = opts.loaderTimeout || LOADER_TIMEOUT;
      this.reloadWithJitterTimer = null;
      this.maxReloads = opts.maxReloads || MAX_RELOADS;
      this.reloadJitterMin = opts.reloadJitterMin || RELOAD_JITTER_MIN;
      this.reloadJitterMax = opts.reloadJitterMax || RELOAD_JITTER_MAX;
      this.failsafeJitter = opts.failsafeJitter || FAILSAFE_JITTER;
      this.localStorage = opts.localStorage || window.localStorage;
      this.sessionStorage = opts.sessionStorage || window.sessionStorage;
      this.boundTopLevelEvents = false;
      this.domCallbacks = Object.assign({ onNodeAdded: closure2(), onBeforeElUpdated: closure2() }, opts.dom || {});
      this.transitions = new TransitionSet();
      window.addEventListener("pagehide", (_e2) => {
        this.unloaded = true;
      });
      this.socket.onOpen(() => {
        if (this.isUnloaded()) {
          window.location.reload();
        }
      });
    }
    isProfileEnabled() {
      return this.sessionStorage.getItem(PHX_LV_PROFILE) === "true";
    }
    isDebugEnabled() {
      return this.sessionStorage.getItem(PHX_LV_DEBUG) === "true";
    }
    isDebugDisabled() {
      return this.sessionStorage.getItem(PHX_LV_DEBUG) === "false";
    }
    enableDebug() {
      this.sessionStorage.setItem(PHX_LV_DEBUG, "true");
    }
    enableProfiling() {
      this.sessionStorage.setItem(PHX_LV_PROFILE, "true");
    }
    disableDebug() {
      this.sessionStorage.setItem(PHX_LV_DEBUG, "false");
    }
    disableProfiling() {
      this.sessionStorage.removeItem(PHX_LV_PROFILE);
    }
    enableLatencySim(upperBoundMs) {
      this.enableDebug();
      console.log("latency simulator enabled for the duration of this browser session. Call disableLatencySim() to disable");
      this.sessionStorage.setItem(PHX_LV_LATENCY_SIM, upperBoundMs);
    }
    disableLatencySim() {
      this.sessionStorage.removeItem(PHX_LV_LATENCY_SIM);
    }
    getLatencySim() {
      let str = this.sessionStorage.getItem(PHX_LV_LATENCY_SIM);
      return str ? parseInt(str) : null;
    }
    getSocket() {
      return this.socket;
    }
    connect() {
      if (window.location.hostname === "localhost" && !this.isDebugDisabled()) {
        this.enableDebug();
      }
      let doConnect = () => {
        if (this.joinRootViews()) {
          this.bindTopLevelEvents();
          this.socket.connect();
        } else if (this.main) {
          this.socket.connect();
        }
      };
      if (["complete", "loaded", "interactive"].indexOf(document.readyState) >= 0) {
        doConnect();
      } else {
        document.addEventListener("DOMContentLoaded", () => doConnect());
      }
    }
    disconnect(callback) {
      clearTimeout(this.reloadWithJitterTimer);
      this.socket.disconnect(callback);
    }
    replaceTransport(transport) {
      clearTimeout(this.reloadWithJitterTimer);
      this.socket.replaceTransport(transport);
      this.connect();
    }
    execJS(el, encodedJS, eventType = null) {
      this.owner(el, (view) => js_default.exec(eventType, encodedJS, view, el));
    }
    triggerDOM(kind, args) {
      this.domCallbacks[kind](...args);
    }
    time(name, func) {
      if (!this.isProfileEnabled() || !console.time) {
        return func();
      }
      console.time(name);
      let result = func();
      console.timeEnd(name);
      return result;
    }
    log(view, kind, msgCallback) {
      if (this.viewLogger) {
        let [msg, obj] = msgCallback();
        this.viewLogger(view, kind, msg, obj);
      } else if (this.isDebugEnabled()) {
        let [msg, obj] = msgCallback();
        debug(view, kind, msg, obj);
      }
    }
    requestDOMUpdate(callback) {
      this.transitions.after(callback);
    }
    transition(time, onStart, onDone = function() {
    }) {
      this.transitions.addTransition(time, onStart, onDone);
    }
    onChannel(channel, event, cb) {
      channel.on(event, (data) => {
        let latency = this.getLatencySim();
        if (!latency) {
          cb(data);
        } else {
          console.log(`simulating ${latency}ms of latency from server to client`);
          setTimeout(() => cb(data), latency);
        }
      });
    }
    wrapPush(view, opts, push) {
      let latency = this.getLatencySim();
      let oldJoinCount = view.joinCount;
      if (!latency) {
        if (this.isConnected() && opts.timeout) {
          return push().receive("timeout", () => {
            if (view.joinCount === oldJoinCount && !view.isDestroyed()) {
              this.reloadWithJitter(view, () => {
                this.log(view, "timeout", () => ["received timeout while communicating with server. Falling back to hard refresh for recovery"]);
              });
            }
          });
        } else {
          return push();
        }
      }
      console.log(`simulating ${latency}ms of latency from client to server`);
      let fakePush = {
        receives: [],
        receive(kind, cb) {
          this.receives.push([kind, cb]);
        }
      };
      setTimeout(() => {
        if (view.isDestroyed()) {
          return;
        }
        fakePush.receives.reduce((acc, [kind, cb]) => acc.receive(kind, cb), push());
      }, latency);
      return fakePush;
    }
    reloadWithJitter(view, log) {
      clearTimeout(this.reloadWithJitterTimer);
      this.disconnect();
      let minMs = this.reloadJitterMin;
      let maxMs = this.reloadJitterMax;
      let afterMs = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
      let tries = browser_default.updateLocal(this.localStorage, window.location.pathname, CONSECUTIVE_RELOADS, 0, (count) => count + 1);
      if (tries > this.maxReloads) {
        afterMs = this.failsafeJitter;
      }
      this.reloadWithJitterTimer = setTimeout(() => {
        if (view.isDestroyed() || view.isConnected()) {
          return;
        }
        view.destroy();
        log ? log() : this.log(view, "join", () => [`encountered ${tries} consecutive reloads`]);
        if (tries > this.maxReloads) {
          this.log(view, "join", () => [`exceeded ${this.maxReloads} consecutive reloads. Entering failsafe mode`]);
        }
        if (this.hasPendingLink()) {
          window.location = this.pendingLink;
        } else {
          window.location.reload();
        }
      }, afterMs);
    }
    getHookCallbacks(name) {
      return name && name.startsWith("Phoenix.") ? hooks_default[name.split(".")[1]] : this.hooks[name];
    }
    isUnloaded() {
      return this.unloaded;
    }
    isConnected() {
      return this.socket.isConnected();
    }
    getBindingPrefix() {
      return this.bindingPrefix;
    }
    binding(kind) {
      return `${this.getBindingPrefix()}${kind}`;
    }
    channel(topic, params) {
      return this.socket.channel(topic, params);
    }
    joinRootViews() {
      let rootsFound = false;
      dom_default.all(document, `${PHX_VIEW_SELECTOR}:not([${PHX_PARENT_ID}])`, (rootEl) => {
        if (!this.getRootById(rootEl.id)) {
          let view = this.newRootView(rootEl);
          view.setHref(this.getHref());
          view.join();
          if (rootEl.hasAttribute(PHX_MAIN)) {
            this.main = view;
          }
        }
        rootsFound = true;
      });
      return rootsFound;
    }
    redirect(to, flash) {
      this.disconnect();
      browser_default.redirect(to, flash);
    }
    replaceMain(href, flash, callback = null, linkRef = this.setPendingLink(href)) {
      this.outgoingMainEl = this.outgoingMainEl || this.main.el;
      let newMainEl = dom_default.cloneNode(this.outgoingMainEl, "");
      this.main.showLoader(this.loaderTimeout);
      this.main.destroy();
      this.main = this.newRootView(newMainEl, flash);
      this.main.setRedirect(href);
      this.transitionRemoves();
      this.main.join((joinCount, onDone) => {
        if (joinCount === 1 && this.commitPendingLink(linkRef)) {
          this.requestDOMUpdate(() => {
            dom_default.findPhxSticky(document).forEach((el) => newMainEl.appendChild(el));
            this.outgoingMainEl.replaceWith(newMainEl);
            this.outgoingMainEl = null;
            callback && requestAnimationFrame(callback);
            onDone();
          });
        }
      });
    }
    transitionRemoves(elements) {
      let removeAttr = this.binding("remove");
      elements = elements || dom_default.all(document, `[${removeAttr}]`);
      elements.forEach((el) => {
        if (document.body.contains(el)) {
          this.execJS(el, el.getAttribute(removeAttr), "remove");
        }
      });
    }
    isPhxView(el) {
      return el.getAttribute && el.getAttribute(PHX_SESSION) !== null;
    }
    newRootView(el, flash) {
      let view = new View(el, this, null, flash);
      this.roots[view.id] = view;
      return view;
    }
    owner(childEl, callback) {
      let view = maybe(childEl.closest(PHX_VIEW_SELECTOR), (el) => this.getViewByEl(el)) || this.main;
      if (view) {
        callback(view);
      }
    }
    withinOwners(childEl, callback) {
      this.owner(childEl, (view) => callback(view, childEl));
    }
    getViewByEl(el) {
      let rootId = el.getAttribute(PHX_ROOT_ID);
      return maybe(this.getRootById(rootId), (root) => root.getDescendentByEl(el));
    }
    getRootById(id) {
      return this.roots[id];
    }
    destroyAllViews() {
      for (let id in this.roots) {
        this.roots[id].destroy();
        delete this.roots[id];
      }
      this.main = null;
    }
    destroyViewByEl(el) {
      let root = this.getRootById(el.getAttribute(PHX_ROOT_ID));
      if (root && root.id === el.id) {
        root.destroy();
        delete this.roots[root.id];
      } else if (root) {
        root.destroyDescendent(el.id);
      }
    }
    setActiveElement(target) {
      if (this.activeElement === target) {
        return;
      }
      this.activeElement = target;
      let cancel = () => {
        if (target === this.activeElement) {
          this.activeElement = null;
        }
        target.removeEventListener("mouseup", this);
        target.removeEventListener("touchend", this);
      };
      target.addEventListener("mouseup", cancel);
      target.addEventListener("touchend", cancel);
    }
    getActiveElement() {
      if (document.activeElement === document.body) {
        return this.activeElement || document.activeElement;
      } else {
        return document.activeElement || document.body;
      }
    }
    dropActiveElement(view) {
      if (this.prevActive && view.ownsElement(this.prevActive)) {
        this.prevActive = null;
      }
    }
    restorePreviouslyActiveFocus() {
      if (this.prevActive && this.prevActive !== document.body) {
        this.prevActive.focus();
      }
    }
    blurActiveElement() {
      this.prevActive = this.getActiveElement();
      if (this.prevActive !== document.body) {
        this.prevActive.blur();
      }
    }
    bindTopLevelEvents() {
      if (this.boundTopLevelEvents) {
        return;
      }
      this.boundTopLevelEvents = true;
      this.socket.onClose((event) => {
        if (event && event.code === 1e3 && this.main) {
          this.reloadWithJitter(this.main);
        }
      });
      document.body.addEventListener("click", function() {
      });
      window.addEventListener("pageshow", (e) => {
        if (e.persisted) {
          this.getSocket().disconnect();
          this.withPageLoading({ to: window.location.href, kind: "redirect" });
          window.location.reload();
        }
      }, true);
      this.bindNav();
      this.bindClicks();
      this.bindForms();
      this.bind({ keyup: "keyup", keydown: "keydown" }, (e, type, view, targetEl, phxEvent, eventTarget) => {
        let matchKey = targetEl.getAttribute(this.binding(PHX_KEY));
        let pressedKey = e.key && e.key.toLowerCase();
        if (matchKey && matchKey.toLowerCase() !== pressedKey) {
          return;
        }
        let data = __spreadValues({ key: e.key }, this.eventMeta(type, e, targetEl));
        js_default.exec(type, phxEvent, view, targetEl, ["push", { data }]);
      });
      this.bind({ blur: "focusout", focus: "focusin" }, (e, type, view, targetEl, phxEvent, eventTarget) => {
        if (!eventTarget) {
          let data = __spreadValues({ key: e.key }, this.eventMeta(type, e, targetEl));
          js_default.exec(type, phxEvent, view, targetEl, ["push", { data }]);
        }
      });
      this.bind({ blur: "blur", focus: "focus" }, (e, type, view, targetEl, targetCtx, phxEvent, phxTarget) => {
        if (phxTarget === "window") {
          let data = this.eventMeta(type, e, targetEl);
          js_default.exec(type, phxEvent, view, targetEl, ["push", { data }]);
        }
      });
      window.addEventListener("dragover", (e) => e.preventDefault());
      window.addEventListener("drop", (e) => {
        e.preventDefault();
        let dropTargetId = maybe(closestPhxBinding(e.target, this.binding(PHX_DROP_TARGET)), (trueTarget) => {
          return trueTarget.getAttribute(this.binding(PHX_DROP_TARGET));
        });
        let dropTarget = dropTargetId && document.getElementById(dropTargetId);
        let files = Array.from(e.dataTransfer.files || []);
        if (!dropTarget || dropTarget.disabled || files.length === 0 || !(dropTarget.files instanceof FileList)) {
          return;
        }
        LiveUploader.trackFiles(dropTarget, files);
        dropTarget.dispatchEvent(new Event("input", { bubbles: true }));
      });
      this.on(PHX_TRACK_UPLOADS, (e) => {
        let uploadTarget = e.target;
        if (!dom_default.isUploadInput(uploadTarget)) {
          return;
        }
        let files = Array.from(e.detail.files || []).filter((f5) => f5 instanceof File || f5 instanceof Blob);
        LiveUploader.trackFiles(uploadTarget, files);
        uploadTarget.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    eventMeta(eventName, e, targetEl) {
      let callback = this.metadataCallbacks[eventName];
      return callback ? callback(e, targetEl) : {};
    }
    setPendingLink(href) {
      this.linkRef++;
      this.pendingLink = href;
      return this.linkRef;
    }
    commitPendingLink(linkRef) {
      if (this.linkRef !== linkRef) {
        return false;
      } else {
        this.href = this.pendingLink;
        this.pendingLink = null;
        return true;
      }
    }
    getHref() {
      return this.href;
    }
    hasPendingLink() {
      return !!this.pendingLink;
    }
    bind(events, callback) {
      for (let event in events) {
        let browserEventName = events[event];
        this.on(browserEventName, (e) => {
          let binding = this.binding(event);
          let windowBinding = this.binding(`window-${event}`);
          let targetPhxEvent = e.target.getAttribute && e.target.getAttribute(binding);
          if (targetPhxEvent) {
            this.debounce(e.target, e, browserEventName, () => {
              this.withinOwners(e.target, (view) => {
                callback(e, event, view, e.target, targetPhxEvent, null);
              });
            });
          } else {
            dom_default.all(document, `[${windowBinding}]`, (el) => {
              let phxEvent = el.getAttribute(windowBinding);
              this.debounce(el, e, browserEventName, () => {
                this.withinOwners(el, (view) => {
                  callback(e, event, view, el, phxEvent, "window");
                });
              });
            });
          }
        });
      }
    }
    bindClicks() {
      window.addEventListener("mousedown", (e) => this.clickStartedAtTarget = e.target);
      this.bindClick("click", "click", false);
      this.bindClick("mousedown", "capture-click", true);
    }
    bindClick(eventName, bindingName, capture) {
      let click = this.binding(bindingName);
      window.addEventListener(eventName, (e) => {
        let target = null;
        if (capture) {
          target = e.target.matches(`[${click}]`) ? e.target : e.target.querySelector(`[${click}]`);
        } else {
          let clickStartedAtTarget = this.clickStartedAtTarget || e.target;
          target = closestPhxBinding(clickStartedAtTarget, click);
          this.dispatchClickAway(e, clickStartedAtTarget);
          this.clickStartedAtTarget = null;
        }
        let phxEvent = target && target.getAttribute(click);
        if (!phxEvent) {
          return;
        }
        if (target.getAttribute("href") === "#") {
          e.preventDefault();
        }
        this.debounce(target, e, "click", () => {
          this.withinOwners(target, (view) => {
            js_default.exec("click", phxEvent, view, target, ["push", { data: this.eventMeta("click", e, target) }]);
          });
        });
      }, capture);
    }
    dispatchClickAway(e, clickStartedAt) {
      let phxClickAway = this.binding("click-away");
      dom_default.all(document, `[${phxClickAway}]`, (el) => {
        if (!(el.isSameNode(clickStartedAt) || el.contains(clickStartedAt))) {
          this.withinOwners(e.target, (view) => {
            let phxEvent = el.getAttribute(phxClickAway);
            if (js_default.isVisible(el)) {
              js_default.exec("click", phxEvent, view, el, ["push", { data: this.eventMeta("click", e, e.target) }]);
            }
          });
        }
      });
    }
    bindNav() {
      if (!browser_default.canPushState()) {
        return;
      }
      if (history.scrollRestoration) {
        history.scrollRestoration = "manual";
      }
      let scrollTimer = null;
      window.addEventListener("scroll", (_e2) => {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          browser_default.updateCurrentState((state) => Object.assign(state, { scroll: window.scrollY }));
        }, 100);
      });
      window.addEventListener("popstate", (event) => {
        if (!this.registerNewLocation(window.location)) {
          return;
        }
        let { type, id, root, scroll } = event.state || {};
        let href = window.location.href;
        this.requestDOMUpdate(() => {
          if (this.main.isConnected() && (type === "patch" && id === this.main.id)) {
            this.main.pushLinkPatch(href, null);
          } else {
            this.replaceMain(href, null, () => {
              if (root) {
                this.replaceRootHistory();
              }
              if (typeof scroll === "number") {
                setTimeout(() => {
                  window.scrollTo(0, scroll);
                }, 0);
              }
            });
          }
        });
      }, false);
      window.addEventListener("click", (e) => {
        let target = closestPhxBinding(e.target, PHX_LIVE_LINK);
        let type = target && target.getAttribute(PHX_LIVE_LINK);
        let wantsNewTab = e.metaKey || e.ctrlKey || e.button === 1;
        if (!type || !this.isConnected() || !this.main || wantsNewTab) {
          return;
        }
        let href = target.href;
        let linkState = target.getAttribute(PHX_LINK_STATE);
        e.preventDefault();
        e.stopImmediatePropagation();
        if (this.pendingLink === href) {
          return;
        }
        this.requestDOMUpdate(() => {
          if (type === "patch") {
            this.pushHistoryPatch(href, linkState, target);
          } else if (type === "redirect") {
            this.historyRedirect(href, linkState);
          } else {
            throw new Error(`expected ${PHX_LIVE_LINK} to be "patch" or "redirect", got: ${type}`);
          }
        });
      }, false);
    }
    dispatchEvent(event, payload = {}) {
      dom_default.dispatchEvent(window, `phx:${event}`, { detail: payload });
    }
    dispatchEvents(events) {
      events.forEach(([event, payload]) => this.dispatchEvent(event, payload));
    }
    withPageLoading(info, callback) {
      dom_default.dispatchEvent(window, "phx:page-loading-start", { detail: info });
      let done = () => dom_default.dispatchEvent(window, "phx:page-loading-stop", { detail: info });
      return callback ? callback(done) : done;
    }
    pushHistoryPatch(href, linkState, targetEl) {
      this.withPageLoading({ to: href, kind: "patch" }, (done) => {
        this.main.pushLinkPatch(href, targetEl, (linkRef) => {
          this.historyPatch(href, linkState, linkRef);
          done();
        });
      });
    }
    historyPatch(href, linkState, linkRef = this.setPendingLink(href)) {
      if (!this.commitPendingLink(linkRef)) {
        return;
      }
      browser_default.pushState(linkState, { type: "patch", id: this.main.id }, href);
      this.registerNewLocation(window.location);
    }
    historyRedirect(href, linkState, flash) {
      let scroll = window.scrollY;
      this.withPageLoading({ to: href, kind: "redirect" }, (done) => {
        this.replaceMain(href, flash, () => {
          browser_default.pushState(linkState, { type: "redirect", id: this.main.id, scroll }, href);
          this.registerNewLocation(window.location);
          done();
        });
      });
    }
    replaceRootHistory() {
      browser_default.pushState("replace", { root: true, type: "patch", id: this.main.id });
    }
    registerNewLocation(newLocation) {
      let { pathname, search } = this.currentLocation;
      if (pathname + search === newLocation.pathname + newLocation.search) {
        return false;
      } else {
        this.currentLocation = clone(newLocation);
        return true;
      }
    }
    bindForms() {
      let iterations = 0;
      this.on("submit", (e) => {
        let phxEvent = e.target.getAttribute(this.binding("submit"));
        if (!phxEvent) {
          return;
        }
        e.preventDefault();
        e.target.disabled = true;
        this.withinOwners(e.target, (view) => {
          js_default.exec("submit", phxEvent, view, e.target, ["push", {}]);
        });
      }, false);
      for (let type of ["change", "input"]) {
        this.on(type, (e) => {
          let phxChange = this.binding("change");
          let input = e.target;
          let inputEvent = input.getAttribute(phxChange);
          let formEvent = input.form && input.form.getAttribute(phxChange);
          let phxEvent = inputEvent || formEvent;
          if (!phxEvent) {
            return;
          }
          if (input.type === "number" && input.validity && input.validity.badInput) {
            return;
          }
          let dispatcher = inputEvent ? input : input.form;
          let currentIterations = iterations;
          iterations++;
          let { at, type: lastType } = dom_default.private(input, "prev-iteration") || {};
          if (at === currentIterations - 1 && type !== lastType) {
            return;
          }
          dom_default.putPrivate(input, "prev-iteration", { at: currentIterations, type });
          this.debounce(input, e, type, () => {
            this.withinOwners(dispatcher, (view) => {
              dom_default.putPrivate(input, PHX_HAS_FOCUSED, true);
              if (!dom_default.isTextualInput(input)) {
                this.setActiveElement(input);
              }
              js_default.exec("change", phxEvent, view, input, ["push", { _target: e.target.name, dispatcher }]);
            });
          });
        }, false);
      }
    }
    debounce(el, event, eventType, callback) {
      if (eventType === "blur" || eventType === "focusout") {
        return callback();
      }
      let phxDebounce = this.binding(PHX_DEBOUNCE);
      let phxThrottle = this.binding(PHX_THROTTLE);
      let defaultDebounce = this.defaults.debounce.toString();
      let defaultThrottle = this.defaults.throttle.toString();
      this.withinOwners(el, (view) => {
        let asyncFilter = () => !view.isDestroyed() && document.body.contains(el);
        dom_default.debounce(el, event, phxDebounce, defaultDebounce, phxThrottle, defaultThrottle, asyncFilter, () => {
          callback();
        });
      });
    }
    silenceEvents(callback) {
      this.silenced = true;
      callback();
      this.silenced = false;
    }
    on(event, callback) {
      window.addEventListener(event, (e) => {
        if (!this.silenced) {
          callback(e);
        }
      });
    }
  };
  var TransitionSet = class {
    constructor() {
      this.transitions = /* @__PURE__ */ new Set();
      this.pendingOps = [];
      this.reset();
    }
    reset() {
      this.transitions.forEach((timer) => {
        cancelTimeout(timer);
        this.transitions.delete(timer);
      });
      this.flushPendingOps();
    }
    after(callback) {
      if (this.size() === 0) {
        callback();
      } else {
        this.pushPendingOp(callback);
      }
    }
    addTransition(time, onStart, onDone) {
      onStart();
      let timer = setTimeout(() => {
        this.transitions.delete(timer);
        onDone();
        if (this.size() === 0) {
          this.flushPendingOps();
        }
      }, time);
      this.transitions.add(timer);
    }
    pushPendingOp(op) {
      this.pendingOps.push(op);
    }
    size() {
      return this.transitions.size;
    }
    flushPendingOps() {
      this.pendingOps.forEach((op) => op());
      this.pendingOps = [];
    }
  };

  // js/app.js
  var import_topbar = __toESM(require_topbar());

  // js/observatory.js
  var ZOOM_PER_PIXEL = 0.02;
  var ZOOM_TAU_MS = 220;
  var DBLCLICK_FOV = 40;
  var DBLCLICK_MS = 750;
  var PAN_WEIGHT_MS = 300;
  var DOUBLE_TAP_MS = 300;
  var DOUBLE_TAP_PX = 30;
  var TAP_SLOP_PX = 10;
  var ZENITH_MS = 1800;
  var ZOOM_IDLE_MS = 1500;
  var HOME = { yaw: 0, alt: 90, fieldOfView: 180, roll: 0 };
  var INITIAL = { yaw: 30, alt: 87.5, fieldOfView: 20, roll: 0 };
  var rad = (x) => x * Math.PI / 180;
  var dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  var clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  var wrapDeg = (d) => (d % 360 + 540) % 360 - 180;
  var easeInOutCubic = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load ${url}`));
      img.src = url;
    });
  }
  function createObservatory(root) {
    const q = (sel) => root.querySelector(sel);
    const canvas2 = q("[data-sky]"), overlay = q("[data-overlay]"), message = q("[data-message]");
    const veil = q("[data-veil]"), zenithButton = q("[data-zenith]");
    const ctx = overlay.getContext("2d");
    const showMessage = (text) => {
      message.textContent = text;
      message.hidden = !text;
    };
    let destroyed = false;
    const cleanups = [];
    const listen = (el, type, fn, opts) => {
      el.addEventListener(type, fn, opts);
      cleanups.push(() => el.removeEventListener(type, fn, opts));
    };
    const gl = canvas2.getContext("webgl", { alpha: false, antialias: true });
    if (!gl) {
      showMessage("The observatory's instruments require WebGL, which this browser cannot provide.");
      return { destroy() {
      } };
    }
    let W = 1, H = 1;
    const measure = () => {
      W = Math.max(1, root.clientWidth);
      H = Math.max(1, root.clientHeight);
    };
    measure();
    const state = __spreadValues({ backgroundBrightness: 4 / 3, constellationBrightness: 2, nebulaBrightness: 4, lines: true }, INITIAL);
    let DATA = null, byId = null, starCount = 0;
    function program2(v, f5) {
      function shader(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(s));
        return s;
      }
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, v));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f5));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(p));
      return p;
    }
    const common = "uniform vec3 rightv,upv,forwardv,zenith;uniform float aspect,vertical,halfangle;";
    const bg = program2("attribute vec2 pos;varying vec2 uv;void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}", `precision highp float;varying vec2 uv;${common}uniform sampler2D tex;uniform float brightness;void main(){vec2 q=uv*vec2(aspect,vertical);float rho=length(q);if(rho>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}float angle=rho*halfangle;vec3 r=cos(angle)*forwardv;if(rho>.000001)r+=sin(angle)*(q.x*rightv+q.y*upv)/rho;if(dot(r,zenith)<0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}if(r.y<0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}float t=atan(length(r.xz),r.y);float d=length(r.xz);vec2 p=vec2(1500.,1560.);if(d>.00001)p+=1380.*t/1.57079632679*vec2(r.x,-r.z)/d;vec2 absence=(p-vec2(1500.,1870.))/190.;float boundaryAngle=atan(absence.y,absence.x);if(length(absence)<1.+.07*sin(boundaryAngle*5.)+.045*cos(boundaryAngle*9.)){gl_FragColor=vec4(0.,0.,0.,1.);return;}vec3 col=texture2D(tex,p/vec2(3000.,3030.)).rgb;vec3 cloud=max(col-vec3(3.,7.,16.)/255.,vec3(0.));float signal=max(cloud.r,max(cloud.g,cloud.b));cloud*=smoothstep(0.,.035,signal);gl_FragColor=vec4(cloud*brightness,1.);}`);
    const stars2 = program2(`${common}attribute vec3 pos,col;attribute vec2 corner;attribute float radius,intensity,group,sprite;uniform float backgroundBrightness,constellationBrightness,scale;uniform vec2 viewport;varying vec3 colour;varying float light;varying vec2 atlasUV;void main(){float z=dot(pos,forwardv);vec2 xy=vec2(dot(pos,rightv),dot(pos,upv));float transverse=length(xy);float theta=atan(transverse,z);vec2 projected=vec2(0.);if(transverse>.000001)projected=xy/transverse*theta/halfangle;vec4 clip=vec4(projected/vec2(aspect,vertical),0.,1.);float rawSize=radius*scale*2.5;float size=sqrt(rawSize*rawSize+7.*7.);clip.xy+=corner*size*2./viewport;gl_Position=clip;if(theta>halfangle||pos.y<0.)gl_Position=vec4(2.,2.,2.,1.);vec2 cell=vec2(mod(sprite,4.),floor(sprite/4.));atlasUV=(cell+(corner*.5+.5)*.992+.004)/4.;colour=col;light=2.5*intensity*rawSize*rawSize/(size*size)*(group< -0.5&&group> -1.5?backgroundBrightness:constellationBrightness);}`, "precision mediump float;uniform sampler2D starAtlas;varying vec3 colour;varying float light;varying vec2 atlasUV;void main(){vec3 profile=texture2D(starAtlas,atlasUV).rgb;vec3 coreColour=mix(colour,vec3(1.),.58);vec3 energy=profile.r*coreColour+(profile.g+profile.b)*colour;gl_FragColor=vec4(energy*light,1.);}");
    const lineProg = program2(`${common}attribute vec3 pos;void main(){float z=dot(pos,forwardv);vec2 xy=vec2(dot(pos,rightv),dot(pos,upv));float transverse=length(xy);float theta=atan(transverse,z);vec2 projected=vec2(0.);if(transverse>.000001)projected=xy/transverse*theta/halfangle;gl_Position=vec4(projected/vec2(aspect,vertical),0.,1.);}`, "precision highp float;uniform vec2 viewport;uniform float aspect,vertical;void main(){vec2 q=(gl_FragCoord.xy/viewport*2.-1.)*vec2(aspect,vertical);if(dot(q,q)>1.)discard;gl_FragColor=vec4(.55,.65,.85,.28);}");
    function buffer(arr) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return b;
    }
    const quad = buffer([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    const corners = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
    let starBuffer = null;
    const lineBuffer = buffer([]);
    function clippedArcs(c, forward, half, out) {
      const threshold = Math.cos(half), eps = 1e-10;
      for (const [a, b] of c.edges) {
        let intersections = function(normal, limit) {
          const aa = dot(A, normal), bb = dot(U, normal), amp = Math.hypot(aa, bb);
          if (amp < eps || Math.abs(limit) > amp + eps)
            return;
          const phase = Math.atan2(bb, aa), delta = Math.acos(clamp(limit / amp, -1, 1));
          for (const sign of [-1, 1])
            for (let k = -2; k <= 2; k++) {
              const t = phase + sign * delta + k * 2 * Math.PI;
              if (t > eps && t < theta - eps)
                cuts.push(t);
            }
        };
        const unit2 = (v) => {
          const n3 = Math.hypot(...v);
          return v.map((x) => x / n3);
        };
        const A = unit2(byId.get(a).direction), B = unit2(byId.get(b).direction);
        const theta = Math.acos(clamp(dot(A, B), -1, 1));
        if (theta < eps)
          continue;
        const U = B.map((v, i) => (v - A[i] * Math.cos(theta)) / Math.sin(theta));
        const point2 = (t) => A.map((v, i) => v * Math.cos(t) + U[i] * Math.sin(t));
        const cuts = [0, theta];
        intersections(forward, threshold);
        intersections([0, 1, 0], 0);
        cuts.sort((a2, b2) => a2 - b2);
        for (let j = 1; j < cuts.length; j++) {
          const lo = cuts[j - 1], hi = cuts[j];
          if (hi - lo < eps)
            continue;
          const middle = point2((lo + hi) / 2);
          if (dot(middle, forward) < threshold - eps || middle[1] < -eps)
            continue;
          const n3 = Math.max(1, Math.ceil((hi - lo) / rad(0.5)));
          for (let i = 0; i < n3; i++)
            out.push(...point2(lo + (hi - lo) * i / n3), ...point2(lo + (hi - lo) * (i + 1) / n3));
        }
      }
      return out;
    }
    function makeTexture(unit2) {
      const t = gl.createTexture();
      gl.activeTexture(unit2);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    const texture2 = makeTexture(gl.TEXTURE0);
    const starTexture = makeTexture(gl.TEXTURE1);
    function uploadNebula(img) {
      const filtered = document.createElement("canvas");
      filtered.width = filtered.height = 2048;
      const paint = filtered.getContext("2d");
      paint.imageSmoothingEnabled = true;
      paint.imageSmoothingQuality = "high";
      paint.drawImage(img, 0, 0, 2048, 2048);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, filtered);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    function uploadStarAtlas(img) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, starTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    }
    let basis;
    function constrainView() {
      state.fieldOfView = clamp(state.fieldOfView, 20, 180);
      state.alt = clamp(state.alt, state.fieldOfView / 2, 90);
    }
    function camera() {
      constrainView();
      const l = rad(90), y = rad(state.yaw), a = rad(state.alt), Z = [0, Math.sin(l), Math.cos(l)], N = [0, Math.cos(l), -Math.sin(l)], E = [1, 0, 0];
      const F = Z.map((v, i) => Math.sin(a) * v + Math.cos(a) * (Math.cos(y) * N[i] + Math.sin(y) * E[i]));
      const R = E.map((v, i) => Math.cos(y) * v - Math.sin(y) * N[i]), U = cross(R, F);
      const r = rad(state.roll || 0), RR = R.map((v, i) => v * Math.cos(r) + U[i] * Math.sin(r)), UU = U.map((v, i) => v * Math.cos(r) - R[i] * Math.sin(r));
      return { R: RR, U: UU, F, Z };
    }
    function cursorRay(b, x, y, fov) {
      const radius = Math.min(W, H) / 2, qx = (x - W / 2) / radius, qy = (H / 2 - y) / radius, rho = Math.hypot(qx, qy);
      if (!Number.isFinite(rho) || rho > 1)
        return null;
      const t = rho * rad(fov) / 2, c = Math.cos(t), k = rho > 1e-10 ? Math.sin(t) / rho : 0;
      return b.F.map((v, i) => c * v + k * (qx * b.R[i] + qy * b.U[i]));
    }
    function zoomAtCursor(fov, x, y, fixedAnchor = null) {
      const old = camera(), oldFov = state.fieldOfView, anchor = fixedAnchor || cursorRay(old, x, y, oldFov);
      state.fieldOfView = clamp(fov, 20, 180);
      if (anchor) {
        const moving = cursorRay(old, x, y, state.fieldOfView);
        if (moving) {
          const axis = cross(moving, anchor), sin7 = Math.hypot(...axis), cos7 = clamp(dot(moving, anchor), -1, 1);
          if (sin7 > 1e-10) {
            const n3 = axis.map((v) => v / sin7), rotate = (v) => {
              const nv = cross(n3, v), d = dot(n3, v);
              return v.map((a, i) => a * cos7 + nv[i] * sin7 + n3[i] * d * (1 - cos7));
            }, F = rotate(old.F), R = rotate(old.R);
            state.alt = Math.asin(clamp(F[1], -1, 1)) * 180 / Math.PI;
            if (Math.hypot(F[0], F[2]) > 1e-8)
              state.yaw = Math.atan2(F[0], -F[2]) * 180 / Math.PI;
            const yy = rad(state.yaw), baseR = [Math.cos(yy), 0, Math.sin(yy)], baseU = cross(baseR, F);
            state.roll = Math.atan2(dot(R, baseU), dot(R, baseR)) * 180 / Math.PI;
          }
        }
      }
      if (anchor && state.fieldOfView < oldFov) {
        const weight = (f5) => Math.pow(clamp((f5 - 100) / 80, 0, 1), 2), before = weight(oldFov), after = weight(state.fieldOfView);
        state.roll *= before > 1e-10 ? after / before : 0;
      }
      constrainView();
    }
    function screen(v) {
      const x = dot(v, basis.R), y = dot(v, basis.U), z = dot(v, basis.F), r = Math.hypot(x, y), theta = Math.atan2(r, z), half = rad(state.fieldOfView) / 2;
      if (v[1] < 0 || theta > half)
        return null;
      const k = r > 1e-6 ? theta / r / half * Math.min(W, H) / 2 : 0;
      return [W / 2 + x * k, H / 2 - y * k];
    }
    let zoomTarget = null, zoomLast = 0, zoomBirth = 0, zoomExpiry = null;
    let fovGoal = null;
    let zoomTween = null;
    let homing = null;
    let pan = null;
    let frame = null, lastFrameT = 0;
    function clearZoomTarget() {
      zoomTarget = null;
      zoomLast = 0;
      fovGoal = null;
      zoomTween = null;
      if (zoomExpiry !== null)
        clearTimeout(zoomExpiry);
      zoomExpiry = null;
    }
    function startLoop() {
      if (frame === null && !destroyed) {
        lastFrameT = 0;
        frame = requestAnimationFrame(tick);
      }
    }
    function targetScreenPoint(b) {
      const rx = dot(zoomTarget, b.R), ry = dot(zoomTarget, b.U), rz = dot(zoomTarget, b.F), r = Math.hypot(rx, ry), theta = Math.atan2(r, rz), radius = Math.min(W, H) / 2;
      const rho = Math.min(0.999999, theta / (rad(state.fieldOfView) / 2)), k = r > 1e-10 ? radius * rho / r : 0;
      return [W / 2 + rx * k, H / 2 - ry * k];
    }
    function stepZoom(now2, dt) {
      let next;
      if (zoomTween) {
        const t = clamp((now2 - zoomTween.t0) / DBLCLICK_MS, 0, 1);
        next = zoomTween.from + (fovGoal - zoomTween.from) * easeInOutCubic(t);
        if (t >= 1) {
          next = fovGoal;
          fovGoal = null;
          zoomTween = null;
        }
      } else {
        const f5 = state.fieldOfView;
        next = f5 + (fovGoal - f5) * (1 - Math.exp(-dt / ZOOM_TAU_MS));
        if (Math.abs(fovGoal - next) < 0.01) {
          next = fovGoal;
          fovGoal = null;
        }
      }
      if (zoomTarget) {
        const [x, y] = targetScreenPoint(camera());
        zoomAtCursor(next, x, y, zoomTarget);
      } else {
        state.fieldOfView = clamp(next, 20, 180);
        constrainView();
      }
    }
    function stepHoming(now2) {
      const { t0, from } = homing;
      const t = clamp((now2 - t0) / ZENITH_MS, 0, 1), e = easeInOutCubic(t);
      state.yaw = from.yaw + wrapDeg(HOME.yaw - from.yaw) * e;
      state.roll = from.roll + wrapDeg(HOME.roll - from.roll) * e;
      state.alt = from.alt + (HOME.alt - from.alt) * e;
      state.fieldOfView = from.fieldOfView + (HOME.fieldOfView - from.fieldOfView) * e;
      if (t >= 1) {
        Object.assign(state, HOME);
        homing = null;
      }
    }
    function springAxis(axis, dt) {
      const omega = 2 / PAN_WEIGHT_MS, x = omega * dt, decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const change = state[axis] - pan.goal[axis], temp = (pan.vel[axis] + omega * change) * dt;
      pan.vel[axis] = (pan.vel[axis] - omega * temp) * decay;
      state[axis] = pan.goal[axis] + (change + temp) * decay;
    }
    function stepPan(dt) {
      const { goal, vel } = pan;
      if (PAN_WEIGHT_MS > 0) {
        springAxis("yaw", dt);
        springAxis("alt", dt);
      } else {
        state.yaw = goal.yaw;
        state.alt = goal.alt;
      }
      const settled2 = Math.hypot(vel.yaw, vel.alt) < 1e-5 && Math.abs(goal.yaw - state.yaw) < 5e-3 && Math.abs(goal.alt - state.alt) < 5e-3;
      if (!pan.dragging && settled2) {
        state.yaw = goal.yaw;
        state.alt = goal.alt;
        pan = null;
      } else if (pan.dragging)
        pan.idle = settled2;
    }
    function tick(now2) {
      frame = null;
      const dt = lastFrameT ? Math.min(64, now2 - lastFrameT) : 16;
      lastFrameT = now2;
      const moving = homing !== null || fovGoal !== null || pan !== null && !pan.idle;
      if (homing)
        stepHoming(now2);
      if (fovGoal !== null)
        stepZoom(now2, dt);
      if (pan)
        stepPan(dt);
      if (moving)
        draw();
      else
        renderOverlay();
      if (homing !== null || fovGoal !== null || pan !== null && !pan.idle || zoomTarget)
        frame = requestAnimationFrame(tick);
    }
    function goZenith() {
      clearZoomTarget();
      pan = null;
      const from = { yaw: wrapDeg(state.yaw), alt: state.alt, fieldOfView: state.fieldOfView, roll: wrapDeg(state.roll || 0) };
      homing = { t0: performance.now(), from };
      startLoop();
    }
    function refreshZoomGesture(x, y, fresh) {
      homing = null;
      pan = null;
      const now2 = performance.now();
      if (fresh || !zoomTarget || now2 - zoomLast > ZOOM_IDLE_MS) {
        zoomTarget = cursorRay(camera(), x, y, state.fieldOfView);
        zoomBirth = now2;
      }
      zoomLast = now2;
      if (zoomExpiry !== null)
        clearTimeout(zoomExpiry);
      zoomExpiry = setTimeout(() => {
        zoomExpiry = null;
        zoomTarget = null;
        zoomLast = 0;
        renderOverlay();
      }, ZOOM_IDLE_MS);
    }
    function wheelZoom(e, x, y) {
      let dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? H : 1);
      dy = clamp(dy, -150, 150);
      if (!dy)
        return;
      refreshZoomGesture(x, y, false);
      zoomTween = null;
      fovGoal = clamp((fovGoal != null ? fovGoal : state.fieldOfView) + dy * ZOOM_PER_PIXEL, 20, 180);
      startLoop();
    }
    function doubleClickZoom(x, y) {
      refreshZoomGesture(x, y, true);
      const f5 = state.fieldOfView;
      fovGoal = clamp(f5 > DBLCLICK_FOV + 1 ? DBLCLICK_FOV : f5 / 2, 20, 180);
      zoomTween = { t0: performance.now(), from: f5 };
      startLoop();
    }
    function drawZoomTarget() {
      if (!zoomTarget)
        return;
      const now2 = performance.now(), idle = now2 - zoomLast;
      if (idle >= ZOOM_IDLE_MS)
        return;
      const p = screen(zoomTarget);
      if (!p)
        return;
      const form = Math.min(1, (now2 - zoomBirth) / 180), fade = clamp((ZOOM_IDLE_MS - idle) / 500, 0, 1), strength = form * fade, t = (now2 - zoomBirth) / 1e3;
      const radius = 19 + 5 * (1 - form) + 9 * (1 - fade);
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, Math.min(W, H) / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(p[0], p[1]);
      ctx.globalAlpha = strength;
      ctx.globalCompositeOperation = "screen";
      for (let layer = 0; layer < 2; layer++) {
        ctx.strokeStyle = layer ? "#d4b5ff" : "#a8ffe1";
        ctx.shadowColor = layer ? "#9d7af9" : "#6effcc";
        ctx.shadowBlur = layer ? 6 : 12;
        ctx.lineWidth = layer ? 0.8 : 1.6;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + 0.2 + Math.sin(t * 0.7) * 0.06 + (layer ? 0.11 : 0), r = radius + (layer ? 4 : 0);
          ctx.beginPath();
          ctx.arc(0, 0, r, a, a + 0.64 * form);
          ctx.stroke();
        }
      }
      ctx.shadowBlur = 5;
      ctx.fillStyle = "#dcfff0";
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6 + t * 0.09, r = radius + 6 + 3 * Math.sin(i * 2.1 + t * 1.3) + (1 - fade) * 8;
        ctx.globalAlpha = strength * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(i * 1.7 + t)));
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, i % 3 === 0 ? 1.25 : 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    const dpr2 = () => Math.min(window.devicePixelRatio || 1, 2);
    function uniforms(p) {
      for (let i = 0; i < gl.getParameter(gl.MAX_VERTEX_ATTRIBS); i++)
        gl.disableVertexAttribArray(i);
      gl.useProgram(p);
      for (const [name, v] of Object.entries({ rightv: basis.R, upv: basis.U, forwardv: basis.F, zenith: basis.Z }))
        gl.uniform3fv(gl.getUniformLocation(p, name), v);
      const diameter = Math.min(canvas2.width, canvas2.height);
      gl.uniform1f(gl.getUniformLocation(p, "aspect"), canvas2.width / diameter);
      gl.uniform1f(gl.getUniformLocation(p, "vertical"), canvas2.height / diameter);
      gl.uniform1f(gl.getUniformLocation(p, "halfangle"), rad(state.fieldOfView) / 2);
    }
    function attr(p, name, size, stride, offset2) {
      const i = gl.getAttribLocation(p, name);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset2);
    }
    function renderOverlay() {
      if (destroyed)
        return;
      const d = dpr2();
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawZoomTarget();
    }
    function draw() {
      if (destroyed || gl.isContextLost())
        return;
      measure();
      const d = dpr2(), width = Math.round(W * d), height = Math.round(H * d);
      if (canvas2.width !== width || canvas2.height !== height) {
        canvas2.width = width;
        canvas2.height = height;
        overlay.width = width;
        overlay.height = height;
      }
      basis = camera();
      gl.viewport(0, 0, canvas2.width, canvas2.height);
      gl.disable(gl.BLEND);
      uniforms(bg);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      attr(bg, "pos", 2, 0, 0);
      gl.uniform1f(gl.getUniformLocation(bg, "brightness"), state.nebulaBrightness);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture2);
      gl.uniform1i(gl.getUniformLocation(bg, "tex"), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (starBuffer) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        uniforms(stars2);
        gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
        for (const [n3, s, o] of [["pos", 3, 0], ["col", 3, 12], ["radius", 1, 24], ["intensity", 1, 28], ["group", 1, 32], ["corner", 2, 36], ["sprite", 1, 44]])
          attr(stars2, n3, s, 48, o);
        for (const n3 of ["backgroundBrightness", "constellationBrightness"])
          gl.uniform1f(gl.getUniformLocation(stars2, n3), state[n3]);
        gl.uniform1f(gl.getUniformLocation(stars2, "scale"), d * Math.min(W, H) / 900 * 0.72 * Math.sqrt(180 / state.fieldOfView));
        gl.uniform2f(gl.getUniformLocation(stars2, "viewport"), canvas2.width, canvas2.height);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, starTexture);
        gl.uniform1i(gl.getUniformLocation(stars2, "starAtlas"), 1);
        gl.drawArrays(gl.TRIANGLES, 0, starCount * 6);
        if (state.lines) {
          const vertices = [];
          for (const c of DATA.constellations)
            clippedArcs(c, basis.F, rad(state.fieldOfView) / 2, vertices);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          uniforms(lineProg);
          gl.uniform2f(gl.getUniformLocation(lineProg, "viewport"), canvas2.width, canvas2.height);
          gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
          attr(lineProg, "pos", 3, 0, 0);
          gl.drawArrays(gl.LINES, 0, vertices.length / 3);
        }
      }
      renderOverlay();
    }
    const local = (e) => {
      const r = canvas2.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const interrupt = () => {
      clearZoomTarget();
      homing = null;
      pan = null;
    };
    listen(zenithButton, "click", goZenith);
    veil.value = state.nebulaBrightness;
    listen(veil, "input", () => {
      state.nebulaBrightness = clamp(Number(veil.value), 0, 4);
      draw();
    });
    const pointers = /* @__PURE__ */ new Map();
    let pinch = null;
    let lastTap = null, lastTouchDoubleTap = -Infinity;
    function beginPan(x, y) {
      pan = { goal: { yaw: state.yaw, alt: state.alt }, vel: { yaw: 0, alt: 0 }, dragging: true, idle: true, lastX: x, lastY: y };
    }
    function pinchGeometry() {
      const [a, b] = [...pointers.values()];
      return { mid: [(a.x + b.x) / 2, (a.y + b.y) / 2], dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
    }
    function beginPinch() {
      pan = null;
      const { mid, dist } = pinchGeometry();
      refreshZoomGesture(mid[0], mid[1], true);
      pinch = { startDist: dist, startFov: state.fieldOfView, anchor: zoomTarget };
      startLoop();
    }
    function handleTap(x, y) {
      const now2 = performance.now();
      if (lastTap && now2 - lastTap.t < DOUBLE_TAP_MS && Math.hypot(x - lastTap.x, y - lastTap.y) < DOUBLE_TAP_PX) {
        lastTap = null;
        lastTouchDoubleTap = now2;
        doubleClickZoom(x, y);
      } else
        lastTap = { t: now2, x, y };
    }
    listen(canvas2, "pointerdown", (e) => {
      if (pointers.size >= 2)
        return;
      const [x, y] = local(e);
      pointers.set(e.pointerId, { x, y, downX: x, downY: y, moved: false, type: e.pointerType });
      canvas2.setPointerCapture(e.pointerId);
      if (pointers.size === 1) {
        interrupt();
        beginPan(x, y);
        canvas2.focus();
      } else
        beginPinch();
    });
    listen(canvas2, "pointermove", (e) => {
      const p = pointers.get(e.pointerId);
      if (!p)
        return;
      const [x, y] = local(e);
      p.x = x;
      p.y = y;
      if (Math.hypot(x - p.downX, y - p.downY) > TAP_SLOP_PX)
        p.moved = true;
      if (pinch && pointers.size === 2) {
        const { mid, dist } = pinchGeometry();
        refreshZoomGesture(mid[0], mid[1], false);
        zoomAtCursor(pinch.startFov * pinch.startDist / dist, mid[0], mid[1], pinch.anchor);
        draw();
        return;
      }
      if (!pan || !pan.dragging)
        return;
      const { goal } = pan;
      goal.yaw -= (x - pan.lastX) * 0.15;
      goal.alt = clamp(goal.alt + (y - pan.lastY) * 0.15, state.fieldOfView / 2, 90);
      pan.lastX = x;
      pan.lastY = y;
      pan.idle = false;
      startLoop();
    });
    const lift = (cancelled) => (e) => {
      const p = pointers.get(e.pointerId);
      if (!p)
        return;
      pointers.delete(e.pointerId);
      if (pinch) {
        pinch = null;
        lastTap = null;
        if (pointers.size === 1) {
          const [rest] = pointers.values();
          rest.moved = true;
          beginPan(rest.x, rest.y);
        }
        return;
      }
      if (pan && pan.dragging) {
        pan.dragging = false;
        pan.idle = false;
        startLoop();
      }
      if (!cancelled && p.type === "touch" && !p.moved)
        handleTap(p.x, p.y);
    };
    listen(canvas2, "pointerup", lift(false));
    listen(canvas2, "pointercancel", lift(true));
    listen(canvas2, "dblclick", (e) => {
      e.preventDefault();
      if (performance.now() - lastTouchDoubleTap < 600)
        return;
      const [x, y] = local(e);
      doubleClickZoom(x, y);
    });
    listen(canvas2, "wheel", (e) => {
      e.preventDefault();
      const [x, y] = local(e);
      wheelZoom(e, x, y);
    }, { passive: false });
    listen(canvas2, "keydown", (e) => {
      if (e.key === "Home") {
        e.preventDefault();
        goZenith();
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "-", "="].includes(e.key))
        return;
      e.preventDefault();
      interrupt();
      if (e.key === "ArrowLeft")
        state.yaw -= 3;
      if (e.key === "ArrowRight")
        state.yaw += 3;
      if (e.key === "ArrowUp")
        state.alt = Math.min(90, state.alt + 3);
      if (e.key === "ArrowDown")
        state.alt = Math.max(state.fieldOfView / 2, state.alt - 3);
      if (e.key === "+" || e.key === "=")
        state.fieldOfView = Math.max(20, state.fieldOfView - 3);
      if (e.key === "-")
        state.fieldOfView = Math.min(180, state.fieldOfView + 3);
      draw();
    });
    listen(canvas2, "webglcontextlost", (e) => {
      e.preventDefault();
      interrupt();
      showMessage("The observatory has lost its sight. Reload the page to recalibrate.");
    });
    const resizer = new ResizeObserver(() => draw());
    resizer.observe(root);
    cleanups.push(() => resizer.disconnect());
    const player = document.getElementById("music-player");
    if (player) {
      const fitAbovePlayer = () => {
        root.style.bottom = `${player.offsetHeight}px`;
      };
      const playerResizer = new ResizeObserver(fitAbovePlayer);
      playerResizer.observe(player);
      fitAbovePlayer();
      cleanups.push(() => playerResizer.disconnect());
    }
    showMessage("Calibrating\u2026");
    const { catalogue, nebula, starAtlas } = root.dataset;
    loadImage(starAtlas).then((img) => {
      if (!destroyed) {
        uploadStarAtlas(img);
        draw();
      }
    }).catch(() => {
    });
    loadImage(nebula).then((img) => {
      if (!destroyed) {
        uploadNebula(img);
        draw();
      }
    }).catch(() => {
    });
    fetch(catalogue).then((r) => {
      if (!r.ok)
        throw new Error(`Catalogue ${r.status}`);
      return r.json();
    }).then((data) => {
      if (destroyed)
        return;
      DATA = data;
      byId = new Map(DATA.stars.map((s) => [s.id, s]));
      starCount = DATA.stars.length;
      starBuffer = buffer(DATA.stars.flatMap((s) => corners.flatMap((c) => [...s.direction, ...s.colour, s.radius, s.intensity, s.group, ...c, s.sprite])));
      showMessage("");
      draw();
    }).catch(() => {
      if (!destroyed)
        showMessage("The star catalogue could not be read. Reload the page to try again.");
    });
    draw();
    return {
      destroy() {
        destroyed = true;
        if (frame !== null)
          cancelAnimationFrame(frame);
        clearZoomTarget();
        cleanups.forEach((fn) => fn());
        const lose = gl.getExtension("WEBGL_lose_context");
        if (lose)
          lose.loseContext();
      }
    };
  }
  var Observatory = {
    mounted() {
      this.observatory = createObservatory(this.el);
    },
    destroyed() {
      if (this.observatory)
        this.observatory.destroy();
    }
  };

  // js/oikoumene/sim/maths.js
  var tau = 2 * Math.PI;
  var rad2 = Math.PI / 180;
  var wrap = (number, limit) => (number % limit + limit) % limit;
  var clamp2 = (number, min, max) => Math.max(min, Math.min(max, number));
  var dot2 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  var cross2 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  var unit = (vector) => {
    const length = Math.hypot(...vector);
    return vector.map((value) => value / length);
  };
  var alt = (direction) => Math.asin(clamp2(direction[2], -1, 1));
  var point = (bearing, altitude) => [Math.sin(bearing) * Math.cos(altitude), Math.cos(bearing) * Math.cos(altitude), Math.sin(altitude)];
  var smooth = (a, b, value) => {
    const x = clamp2((value - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  var mix = (a, b, f5) => a + (b - a) * f5;
  var hash = (x, y) => {
    let value = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    value = Math.imul(value ^ value >>> 13, 1274126177);
    return ((value ^ value >>> 16) >>> 0) / 4294967296;
  };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
  }
  function cloud(x, y) {
    return 0.59 * noise(x, y) + 0.27 * noise(x * 2.07, y * 2.07) + 0.1 * noise(x * 4.15, y * 4.15) + 0.04 * noise(x * 8.2, y * 8.2);
  }

  // js/oikoumene/sim/core.js
  var tilt = 45 * rad2;
  var eccentricity = 0.02;
  var spinLean = 2 * rad2;
  var leanCos = Math.cos(spinLean);
  var leanSin = Math.sin(spinLean);
  var orbitMinorRatio = Math.sqrt(1 - eccentricity ** 2);
  var solarYear = 365;
  var solarEccentricity = 0.2;
  var eclipseYear = 260;
  var earthHoursPerDay = 24;
  var nodeRegression = 1 / eclipseYear - 1 / solarYear;
  var rotationsRelativeToNode = 1 + 1 / eclipseYear;
  var epochDeclination = -34.5 * rad2;
  var epochLongitude = Math.asin(Math.sin(epochDeclination) / Math.sin(tilt));
  var epochSpin = Math.atan2(Math.cos(tilt) * Math.sin(epochLongitude), Math.cos(epochLongitude));
  var periapsis = epochSpin - Math.PI / 2;
  var periCos = Math.cos(periapsis);
  var periSin = Math.sin(periapsis);
  var sunRadius = 0.265 * rad2;
  var giantRadius = 103700;
  var moonRadius = 6371;
  var distance = moonRadius + giantRadius / Math.sin(35 * rad2);
  var noonOffset = 0.5;
  var calendarRound = 52 * solarYear;
  function locationFor(latitude, longitude, height = 0) {
    const phi = latitude * rad2;
    const lambda = longitude * rad2;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    const sinL = Math.sin(lambda), cosL = Math.cos(lambda);
    const east = [-sinL, cosL, 0];
    const north = [-sinP * cosL, -sinP * sinL, cosP];
    const zenith = [cosP * cosL, cosP * sinL, sinP];
    const local = (vector) => [dot2(vector, east), dot2(vector, north), dot2(vector, zenith)];
    return { local, zenith, height };
  }
  function meanSeasonLongitude(time) {
    return epochLongitude + tau * wrap((time - noonOffset) / eclipseYear, 1);
  }
  function solarOrbitAt(time) {
    const mean = tau * wrap(0.5 + (time - newYearTotality) / solarYear, 1);
    let eccentric = mean;
    for (let step = 0; step < 5; step++) {
      eccentric -= (eccentric - solarEccentricity * Math.sin(eccentric) - mean) / (1 - solarEccentricity * Math.cos(eccentric));
    }
    const anomaly = wrap(Math.atan2(Math.sqrt(1 - solarEccentricity ** 2) * Math.sin(eccentric), Math.cos(eccentric) - solarEccentricity), tau);
    const range2 = 1 - solarEccentricity * Math.cos(eccentric);
    return {
      anomaly,
      range: range2,
      angularOffset: anomaly - mean,
      longitude: epochLongitude + tau * (newYearTotality - noonOffset) / solarYear + (anomaly - Math.PI),
      radius: Math.asin(Math.sin(sunRadius) / range2),
      flux: 1 / range2 ** 2
    };
  }
  function seasonalLongitude(time, solar = solarOrbitAt(time)) {
    return meanSeasonLongitude(time) + contactLongitude(solar.radius) - epochContact;
  }
  function sunInOrbitPlane(longitude) {
    return [Math.cos(longitude), Math.cos(tilt) * Math.sin(longitude), Math.sin(tilt) * Math.sin(longitude)];
  }
  function orbitPoint(anomaly) {
    const x = Math.cos(anomaly) - eccentricity;
    const y = Math.sin(anomaly) * orbitMinorRatio;
    return [-periCos * x + periSin * y, -periSin * x - periCos * y, 0];
  }
  function moonFrame(time) {
    const mean = tau * wrap((time - noonOffset) * rotationsRelativeToNode + 0.25, 1);
    let anomaly = mean;
    for (let step = 0; step < 3; step++) {
      anomaly -= (anomaly - eccentricity * Math.sin(anomaly) - mean) / (1 - eccentricity * Math.cos(anomaly));
    }
    const spin = mean + periapsis;
    const c = Math.cos(spin), s = Math.sin(spin);
    const toBody = ([x, y, z]) => {
      const equatorX = leanCos * x - leanSin * z;
      return [equatorX * c + y * s, y * c - equatorX * s, leanSin * x + leanCos * z];
    };
    const fromBody = ([x, y, z]) => {
      const equatorX = x * c - y * s;
      return [leanCos * equatorX + leanSin * z, x * s + y * c, -leanSin * equatorX + leanCos * z];
    };
    return { moon: orbitPoint(anomaly), toBody, fromBody };
  }
  function starAt(time, frame = moonFrame(time), solar = solarOrbitAt(time)) {
    return frame.toBody(sunInOrbitPlane(seasonalLongitude(time, solar)));
  }
  function covered(separation, large, small) {
    if (separation >= large + small)
      return 0;
    if (separation <= large - small)
      return 1;
    const a = Math.acos(clamp2((separation ** 2 + small ** 2 - large ** 2) / (2 * separation * small), -1, 1));
    const b = Math.acos(clamp2((separation ** 2 + large ** 2 - small ** 2) / (2 * separation * large), -1, 1));
    return clamp2((small ** 2 * (a - Math.sin(a) * Math.cos(a)) + large ** 2 * (b - Math.sin(b) * Math.cos(b))) / (Math.PI * small ** 2), 0, 1);
  }
  function giantAt(frame, where2) {
    var _a2;
    const center = frame.toBody(frame.moon);
    const observerRadius = moonRadius + ((_a2 = where2.height) != null ? _a2 : 0);
    const offset2 = center.map((value, i) => -distance * value - observerRadius * where2.zenith[i]);
    const range2 = Math.hypot(...offset2);
    const giant = where2.local(offset2.map((value) => value / range2));
    const size = giantRadius / range2;
    return { giant, size, radius: Math.asin(size) };
  }
  function skyAt(time, where2, frame = moonFrame(time)) {
    const { giant, size, radius } = giantAt(frame, where2);
    const solar = solarOrbitAt(time);
    const sun = where2.local(starAt(time, frame, solar));
    const alignment = clamp2(dot2(sun, giant), -1, 1);
    const separation = Math.acos(alignment);
    return { sun, giant, size, radius, separation, solar, phase: (1 - alignment) / 2, coverage: covered(separation, radius, solar.radius) };
  }
  var referenceSite = locationFor(0, 0);
  var epochSunRadius = Math.asin(Math.sin(sunRadius) / (1 + solarEccentricity));
  function firstSouthernTotality() {
    let outside = 0;
    let inside = noonOffset;
    for (let step = 0; step < 46; step++) {
      const time = (outside + inside) / 2;
      const frame = moonFrame(time);
      const { giant, radius } = giantAt(frame, referenceSite);
      const sun = referenceSite.local(frame.toBody(sunInOrbitPlane(meanSeasonLongitude(time))));
      if (dot2(sun, giant) < Math.cos(radius - epochSunRadius))
        outside = time;
      else
        inside = time;
    }
    return inside;
  }
  var newYearTotality = firstSouthernTotality();
  var cycle = newYearTotality + calendarRound;
  var contactFrame = moonFrame(newYearTotality);
  var contactGiant = giantAt(contactFrame, referenceSite);
  var contactU = dot2(contactGiant.giant, referenceSite.local(contactFrame.toBody(sunInOrbitPlane(0))));
  var contactV = dot2(contactGiant.giant, referenceSite.local(contactFrame.toBody(sunInOrbitPlane(tau / 4))));
  var contactCenter = Math.atan2(contactV, contactU);
  var contactSide = Math.sign(Math.sin(meanSeasonLongitude(newYearTotality) - contactCenter));
  function contactLongitude(radius) {
    const alignment = Math.cos(contactGiant.radius - radius) / Math.hypot(contactU, contactV);
    return contactSide * Math.acos(clamp2(alignment, -1, 1));
  }
  var epochContact = contactLongitude(epochSunRadius);
  function nodeAngles(time, solar) {
    const mean = -tau * wrap((time - noonOffset) * nodeRegression, 1);
    const wobble = solar.angularOffset - (contactLongitude(solar.radius) - epochContact);
    return { actual: mean + wobble, wobble };
  }
  function eclipseSeasons(year) {
    const start = newYearTotality + year * solarYear;
    const seasons = [];
    const threshold = Math.asin((giantRadius + moonRadius) / (distance * (1 - eccentricity)));
    let bandStart = null;
    for (let i = 0; i <= solarYear; i++) {
      const solar = solarOrbitAt(start + i);
      const inSeason = Math.abs(Math.sin(tilt) * Math.sin(seasonalLongitude(start + i, solar))) <= Math.sin(threshold + solar.radius);
      if (inSeason && bandStart === null)
        bandStart = i;
      if (bandStart !== null && (!inSeason || i === solarYear)) {
        seasons.push([year * solarYear + bandStart, year * solarYear + i]);
        bandStart = null;
      }
    }
    return seasons;
  }

  // js/oikoumene/sky.js
  var leanCos2 = Math.cos(spinLean);
  var leanSin2 = Math.sin(spinLean);
  var celestialToOrbit = ([x, y, z]) => [leanCos2 * x + leanSin2 * z, y, -leanSin2 * x + leanCos2 * z];
  async function fetchOk(url, type) {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error("Failed to load " + url);
    return type === "json" ? response.json() : response.arrayBuffer();
  }
  async function loadSky({ skyUrl, backgroundUrl }) {
    const [sky, background] = await Promise.all([
      fetchOk(skyUrl, "json"),
      fetchOk(backgroundUrl, "buffer")
    ]);
    return { sky, background };
  }

  // js/oikoumene/gl/context.js
  var shaderListener = null;
  function setShaderListener(listener) {
    shaderListener = listener;
  }
  var now = () => typeof performance !== "undefined" ? performance.now() : 0;
  function report(event) {
    if (!shaderListener)
      return;
    try {
      shaderListener(event);
    } catch (error) {
      console.error(error);
    }
  }
  var withDefines = (source, defines) => source.replace("#version 300 es\n", `#version 300 es
${defines.map((define2) => `#define ${define2} 1
`).join("")}`);
  function reportStep(label, ms2) {
    report({ label, kind: "step", ms: ms2 });
  }
  var shaderLabel = (source) => {
    var _a2;
    return ((_a2 = source.match(/\/\/ *([^\n]{0,60})/)) != null ? _a2 : [, `${source.length} characters`])[1];
  };
  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader compile failed: ${log}`);
    }
    return shader;
  }
  function program(gl, vertexSource15, fragmentSource15, label) {
    const shaders = [];
    let prog = null;
    const started = now();
    try {
      shaders.push(compile(gl, gl.VERTEX_SHADER, vertexSource15));
      shaders.push(compile(gl, gl.FRAGMENT_SHADER, fragmentSource15));
      prog = gl.createProgram();
      for (const shader of shaders)
        gl.attachShader(prog, shader);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(`Program link failed: ${gl.getProgramInfoLog(prog)}`);
      }
      report({ label: label != null ? label : shaderLabel(fragmentSource15), kind: "built", ms: now() - started });
      return prog;
    } catch (error) {
      if (prog)
        gl.deleteProgram(prog);
      throw error;
    } finally {
      for (const shader of shaders)
        gl.deleteShader(shader);
    }
  }
  function startProgram(gl, vertexSource15, fragmentSource15, label = shaderLabel(fragmentSource15)) {
    const started = now();
    const extension = gl.getExtension("KHR_parallel_shader_compile");
    const shaders = [];
    const prog = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource15], [gl.FRAGMENT_SHADER, fragmentSource15]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(prog, shader);
      shaders.push(shader);
    }
    gl.linkProgram(prog);
    report({ label, kind: "started", ms: now() - started });
    return { prog, shaders, extension, label, started };
  }
  function programReady(gl, pending) {
    return !pending.extension || Boolean(gl.getProgramParameter(pending.prog, pending.extension.COMPLETION_STATUS_KHR));
  }
  function finishProgram(gl, pending) {
    var _a2;
    const started = now();
    try {
      const linked = gl.getProgramParameter(pending.prog, gl.LINK_STATUS);
      report({ label: pending.label, kind: "finished", ms: now() - started, waited: started - ((_a2 = pending.started) != null ? _a2 : started), failed: !linked });
      if (!linked) {
        const logs = pending.shaders.map((shader) => gl.getShaderInfoLog(shader)).filter(Boolean).join("\n");
        const linkLog = gl.getProgramInfoLog(pending.prog);
        gl.deleteProgram(pending.prog);
        throw new Error(`Program link failed: ${linkLog} ${logs}`);
      }
      return pending.prog;
    } finally {
      for (const shader of pending.shaders)
        gl.deleteShader(shader);
    }
  }
  function texture(gl, {
    width,
    height,
    internalFormat,
    format,
    type,
    data,
    filter = gl.LINEAR,
    wrapS = gl.CLAMP_TO_EDGE,
    wrapT = gl.CLAMP_TO_EDGE
  }) {
    const tex = gl.createTexture();
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
      return tex;
    } catch (error) {
      gl.deleteTexture(tex);
      throw error;
    }
  }
  function updateTexture(gl, tex, { width, height, format, type, data }) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, format, type, data);
  }
  function fullscreenTriangle(gl) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  }
  async function imagePixels(blob) {
    const bitmap = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const canvas2 = document.createElement("canvas");
    canvas2.width = bitmap.width;
    canvas2.height = bitmap.height;
    const context = canvas2.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    const { width, height } = bitmap;
    const { data } = context.getImageData(0, 0, width, height);
    if (typeof bitmap.close === "function")
      bitmap.close();
    return { width, height, data };
  }

  // js/oikoumene/perf.js
  var STALL_MS = 50;
  var ms = (value) => `${Math.round(value)} ms`;
  function createLoadTrace({ log = (text) => console.info(text), now: now2 = () => performance.now(), stallMs = STALL_MS } = {}) {
    let trace = null;
    let context = "";
    function note(text) {
      if (!trace) {
        log(`[observatory] ${text}`);
        return;
      }
      trace.events.push({ t: now2(), text });
    }
    function end(outcome = "settled") {
      if (!trace)
        return;
      const t = now2();
      const lines = [`[observatory] ${trace.label}: ${outcome} after ${ms(t - trace.start)} (${trace.frames} frames)${context ? `; ${context}` : ""}`];
      for (const event of trace.events)
        lines.push(`  ${ms(event.t - trace.start).padStart(9)}  ${event.text}`);
      if (trace.stalls.length) {
        const total = trace.stalls.reduce((sum, stall) => sum + stall.ms, 0);
        lines.push(`  frames that froze the page (over ${stallMs} ms): ${trace.stalls.length}, ${ms(total)} in all`);
        for (const stall of trace.stalls) {
          lines.push(`  ${ms(stall.ms).padStart(9)}  from ${ms(stall.at - trace.start)}${stall.during.length ? `: ${stall.during.join("; ")}` : ""}`);
        }
      } else
        lines.push(`  no frame froze the page for over ${stallMs} ms`);
      log(lines.join("\n"));
      trace = null;
    }
    return {
      get active() {
        return Boolean(trace);
      },
      setContext(text) {
        context = text;
      },
      begin(label) {
        if (trace)
          end(`interrupted by ${label}`);
        const t = now2();
        trace = { label, start: t, events: [], stalls: [], lastFrame: null, frames: 0 };
      },
      note,
      shader(event) {
        const { label, kind } = event;
        if (kind === "built")
          note(`shader ${label}: compiled and linked, ${ms(event.ms)} (blocking)`);
        else if (kind === "started")
          note(`shader ${label}: started (${ms(event.ms)} to issue)`);
        else if (kind === "finished")
          note(`shader ${label}: ${event.failed ? "FAILED" : "finished"}, blocked ${ms(event.ms)} (${ms(event.waited)} after it was started)`);
        else
          note(`${label}: ${ms(event.ms)}`);
      },
      frame(t = now2()) {
        if (!trace)
          return;
        if (trace.lastFrame !== null && t - trace.lastFrame > stallMs) {
          const from = trace.lastFrame;
          const during = trace.events.filter((event) => event.t > from && event.t <= t).map((event) => event.text);
          trace.stalls.push({ at: from, ms: t - from, during });
        }
        trace.lastFrame = t;
        trace.frames++;
      },
      end
    };
  }
  var LAB_HISTORY_KEY = "oikoumene-shader-lab";
  var browserStore = () => {
    try {
      return typeof localStorage === "undefined" ? null : localStorage;
    } catch (e) {
      return null;
    }
  };
  function createShaderLab(gl, programs, { log = (text) => console.info(text), now: now2 = () => performance.now(), store = browserStore() } = {}) {
    const readHistory = () => {
      var _a2;
      try {
        return JSON.parse((_a2 = store == null ? void 0 : store.getItem(LAB_HISTORY_KEY)) != null ? _a2 : "[]");
      } catch (e) {
        return [];
      }
    };
    const remember = (result) => {
      try {
        store == null ? void 0 : store.setItem(LAB_HISTORY_KEY, JSON.stringify([...readHistory(), result]));
      } catch (e) {
      }
    };
    let run = 0;
    function time(name, { defines = [] } = {}) {
      const make = programs[name];
      if (!make)
        throw new Error(`No program "${name}". Try one of: ${Object.keys(programs).join(", ")}`);
      const { vertex, fragment } = make();
      const bust = `SHADER_LAB_RUN_${Date.now()}_${run++}`;
      const shaders = [];
      const prog = gl.createProgram();
      const compile2 = (type, source) => {
        const shader = gl.createShader(type);
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
        gl.attachShader(prog, shader);
        return ok;
      };
      try {
        const t0 = now2();
        const vertexOk = compile2(gl.VERTEX_SHADER, withDefines(vertex, [bust]));
        const t1 = now2();
        const fragmentOk = compile2(gl.FRAGMENT_SHADER, withDefines(fragment, [bust, ...defines]));
        const t2 = now2();
        gl.linkProgram(prog);
        const linked = gl.getProgramParameter(prog, gl.LINK_STATUS);
        const t3 = now2();
        const result = {
          name,
          defines: defines.join(" "),
          vertex: Math.round(t1 - t0),
          fragment: Math.round(t2 - t1),
          link: Math.round(t3 - t2),
          total: Math.round(t3 - t0),
          ok: Boolean(vertexOk && fragmentOk && linked)
        };
        const failure = result.ok ? "" : ` FAILED: ${gl.getProgramInfoLog(prog) || shaders.map((shader) => gl.getShaderInfoLog(shader)).join(" ")}`;
        remember(__spreadProps(__spreadValues({}, result), { at: new Date().toISOString() }));
        log(`[observatory] shader lab ${name}${result.defines ? ` (${result.defines})` : ""}: ${result.total} ms (vertex ${result.vertex}, fragment ${result.fragment}, link ${result.link})${failure}`);
        return result;
      } finally {
        for (const shader of shaders)
          gl.deleteShader(shader);
        gl.deleteProgram(prog);
      }
    }
    return {
      list: () => Object.keys(programs),
      history() {
        var _a2;
        const results = readHistory();
        (_a2 = console.table) == null ? void 0 : _a2.call(console, results);
        return results;
      },
      clearHistory() {
        try {
          store == null ? void 0 : store.removeItem(LAB_HISTORY_KEY);
        } catch (e) {
        }
      },
      time,
      async run(runs, { pauseMs = 1500 } = {}) {
        var _a2;
        const results = [];
        for (const [name, ...defines] of runs) {
          await new Promise((resolve) => setTimeout(resolve, pauseMs));
          results.push(time(name, { defines }));
        }
        (_a2 = console.table) == null ? void 0 : _a2.call(console, results);
        return results;
      },
      timeAll(options) {
        var _a2;
        const results = Object.keys(programs).map((name) => time(name, options));
        (_a2 = console.table) == null ? void 0 : _a2.call(console, results);
        return results;
      }
    };
  }

  // js/oikoumene/gl/projection.js
  var PROJECTION_GLSL = `
uniform float uPanini;
// The projection's depth of a point (eye frame): what the pinhole projection's depth along uForward becomes.
float paniniDepth(vec3 p) {
  float x = dot(p, uRight), z = dot(p, uForward);
  return (uPanini * length(vec2(x, z)) + z) / (uPanini + 1.);
}
// The view ray through a point of the image plane (X, Y in plane units: what the pinhole passes called uv).
vec3 paniniRay(vec2 at) {
  float d = uPanini;
  float k = at.x * at.x / ((d + 1.) * (d + 1.));
  float c = (-k * d + sqrt(1. + k * (1. - d * d))) / (k + 1.);
  float s = (at.x < 0. ? -1. : 1.) * sqrt(max(0., 1. - c * c));
  float t = at.y * (d + c) / (d + 1.);
  return normalize(uRight * s + uUp * t + uForward * c);
}`;

  // js/oikoumene/gl/stars.js
  var CORNERS = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
  var NAMED_FLOATS = 12;
  var BACKGROUND_STRIDE = 16;
  function namedStarScale(viewport, fieldOfViewDeg) {
    return Math.min(viewport[0], viewport[1]) / 900 * 0.72 * Math.sqrt(90 / fieldOfViewDeg);
  }
  function starMatrix(toLocal) {
    const matrix = new Float32Array(9);
    for (let column = 0; column < 3; column++) {
      const basis = [0, 0, 0];
      basis[column] = 1;
      matrix.set(toLocal(basis), 3 * column);
    }
    return matrix;
  }
  function namedStarVertices(stars2) {
    const vertices = new Float32Array(stars2.length * CORNERS.length * NAMED_FLOATS);
    stars2.forEach((star, index) => {
      CORNERS.forEach((corner, k) => {
        const at = (index * CORNERS.length + k) * NAMED_FLOATS;
        vertices.set([...star.direction, ...star.colour, star.radius, star.intensity, 0, ...corner, star.sprite], at);
      });
    });
    return vertices;
  }
  function paletteUniform(palette) {
    const values = new Float32Array(24);
    palette.slice(0, 8).forEach((colour, i) => values.set(colour, 3 * i));
    return values;
  }
  var NAMED_STAR_SIZE = 1;
  var NAMED_STAR_BRIGHTNESS = 2;
  var namedVertexSource = `#version 300 es
precision highp float;
uniform mat3 uStarMatrix;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uSeaHorizon, uVisibility, uScale;
uniform vec2 uViewport;
in vec3 aPos, aCol;
in float aRadius, aIntensity, aSprite;
in vec2 aCorner;
out vec3 vColour;
out float vLight;
out vec2 vAtlasUV;
const float CONSTELLATION_BRIGHTNESS = ${NAMED_STAR_BRIGHTNESS.toFixed(3)};
const float NAMED_STAR_SIZE = ${NAMED_STAR_SIZE.toFixed(3)};
${PROJECTION_GLSL}
void main() {
  vec3 d = uStarMatrix * aPos;
  float z = paniniDepth(d);
  float zs = max(z, 1e-6);
  vec2 clipXY = vec2(dot(d, uRight), dot(d, uUp)) / zs / (uPlane * vec2(uAspect, 1.));
  float rawSize = aRadius * uScale * 2.5 * NAMED_STAR_SIZE;
  float size = sqrt(rawSize * rawSize + 7.0 * 7.0);
  gl_Position = vec4(clipXY + aCorner * size * 2. / uViewport, 0., 1.);
  if (z <= 0. || d.z <= uSeaHorizon) gl_Position = vec4(2., 2., 2., 1.);
  vec2 cell = vec2(mod(aSprite, 4.), floor(aSprite / 4.));
  vAtlasUV = (cell + (aCorner * .5 + .5) * .992 + .004) / 4.;
  vColour = aCol;
  vLight = 2.5 * aIntensity * rawSize * rawSize / (size * size) * CONSTELLATION_BRIGHTNESS * uVisibility;
}`;
  var namedFragmentSource = `#version 300 es
precision highp float;
uniform sampler2D uStarAtlas;
in vec3 vColour;
in float vLight;
in vec2 vAtlasUV;
out vec4 fragColor;
void main() {
  vec3 profile = texture(uStarAtlas, vAtlasUV).rgb;
  vec3 coreColour = mix(vColour, vec3(1.), .58);
  vec3 energy = profile.r * coreColour + (profile.g + profile.b) * vColour;
  fragColor = vec4(energy * vLight, 1.);
}`;
  var backgroundVertexSource = `#version 300 es
precision highp float;
uniform mat3 uStarMatrix;
uniform vec3 uForward, uRight, uUp;
uniform vec3 uPalette[8];
uniform float uPlane, uAspect, uSeaHorizon, uVisibility, uDpr;
in vec3 aPos;
in float aRadius100, aPacked;
out vec3 vColour;
${PROJECTION_GLSL}
void main() {
  vec3 d = uStarMatrix * aPos;
  float z = paniniDepth(d);
  if (z <= 0. || d.z <= uSeaHorizon) {
    gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = 1.;
    vColour = vec3(0.);
    return;
  }
  gl_Position = vec4(vec2(dot(d, uRight), dot(d, uUp)) / z / (uPlane * vec2(uAspect, 1.)), 0., 1.);
  gl_PointSize = max(1., aRadius100 / 100. * uDpr * .9);
  float paletteIndex = clamp(floor(aPacked / 32.), 0., 7.);
  float intensity = .25 + .75 * mod(aPacked, 32.) / 31.;
  vColour = uPalette[int(paletteIndex)] * intensity * .6 * uVisibility;
}`;
  var backgroundFragmentSource = `#version 300 es
precision highp float;
in vec3 vColour;
out vec4 fragColor;
void main() {
  float soft = 1. - smoothstep(.35, .5, length(gl_PointCoord - .5));
  fragColor = vec4(vColour * soft, 1.);
}`;
  function createStars(gl, { sky, background, starAtlasImage }) {
    const built = [];
    try {
      return buildStars(gl, { sky, background, starAtlasImage }, built);
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }
  function buildStars(gl, { sky, background, starAtlasImage }, built) {
    const named = program(gl, namedVertexSource, namedFragmentSource);
    built.push(() => gl.deleteProgram(named));
    const backdrop = program(gl, backgroundVertexSource, backgroundFragmentSource);
    built.push(() => gl.deleteProgram(backdrop));
    const uniforms = /* @__PURE__ */ new Map();
    const location2 = (prog, name) => {
      const key = `${prog === named ? "n" : "b"}:${name}`;
      if (!uniforms.has(key))
        uniforms.set(key, gl.getUniformLocation(prog, name));
      return uniforms.get(key);
    };
    const atlas = texture(gl, {
      width: starAtlasImage.width,
      height: starAtlasImage.height,
      internalFormat: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      data: starAtlasImage.data
    });
    built.push(() => gl.deleteTexture(atlas));
    const namedCount = sky.stars.length * 6;
    const namedBuffer = gl.createBuffer();
    built.push(() => gl.deleteBuffer(namedBuffer));
    gl.bindBuffer(gl.ARRAY_BUFFER, namedBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, namedStarVertices(sky.stars), gl.STATIC_DRAW);
    const namedVao = gl.createVertexArray();
    built.push(() => gl.deleteVertexArray(namedVao));
    gl.bindVertexArray(namedVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, namedBuffer);
    for (const [name, size, offset2] of [["aPos", 3, 0], ["aCol", 3, 12], ["aRadius", 1, 24], ["aIntensity", 1, 28], ["aCorner", 2, 36], ["aSprite", 1, 44]]) {
      const index = gl.getAttribLocation(named, name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, 48, offset2);
    }
    const backgroundBuffer = gl.createBuffer();
    built.push(() => gl.deleteBuffer(backgroundBuffer));
    gl.bindBuffer(gl.ARRAY_BUFFER, backgroundBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, background, gl.STATIC_DRAW);
    const backgroundVao = gl.createVertexArray();
    built.push(() => gl.deleteVertexArray(backgroundVao));
    gl.bindVertexArray(backgroundVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, backgroundBuffer);
    const aPos = gl.getAttribLocation(backdrop, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, BACKGROUND_STRIDE, 0);
    const aRadius100 = gl.getAttribLocation(backdrop, "aRadius100");
    gl.enableVertexAttribArray(aRadius100);
    gl.vertexAttribPointer(aRadius100, 1, gl.UNSIGNED_BYTE, false, BACKGROUND_STRIDE, 12);
    const aPacked = gl.getAttribLocation(backdrop, "aPacked");
    gl.enableVertexAttribArray(aPacked);
    gl.vertexAttribPointer(aPacked, 1, gl.UNSIGNED_BYTE, false, BACKGROUND_STRIDE, 13);
    gl.bindVertexArray(null);
    gl.useProgram(backdrop);
    gl.uniform3fv(location2(backdrop, "uPalette"), paletteUniform(sky.background.palette));
    gl.useProgram(named);
    gl.uniform1i(location2(named, "uStarAtlas"), 0);
    function setCommon(prog, u) {
      var _a2;
      gl.uniformMatrix3fv(location2(prog, "uStarMatrix"), false, u.starMatrix);
      gl.uniform3fv(location2(prog, "uForward"), u.forward);
      gl.uniform3fv(location2(prog, "uRight"), u.right);
      gl.uniform3fv(location2(prog, "uUp"), u.up);
      gl.uniform1f(location2(prog, "uPlane"), u.plane);
      gl.uniform1f(location2(prog, "uAspect"), u.aspect);
      gl.uniform1f(location2(prog, "uPanini"), (_a2 = u.panini) != null ? _a2 : 0);
      gl.uniform1f(location2(prog, "uSeaHorizon"), u.seaHorizon);
      gl.uniform1f(location2(prog, "uVisibility"), u.visibility);
    }
    return {
      draw(u) {
        if (!(u.visibility > 0))
          return;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.useProgram(backdrop);
        gl.bindVertexArray(backgroundVao);
        setCommon(backdrop, u);
        gl.uniform1f(location2(backdrop, "uDpr"), u.dpr);
        gl.drawArrays(gl.POINTS, 0, sky.background.count);
        gl.useProgram(named);
        gl.bindVertexArray(namedVao);
        setCommon(named, u);
        gl.uniform2f(location2(named, "uViewport"), u.viewport[0], u.viewport[1]);
        gl.uniform1f(location2(named, "uScale"), namedStarScale(u.viewport, u.fieldOfViewDeg));
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.drawArrays(gl.TRIANGLES, 0, namedCount);
        gl.bindVertexArray(null);
      },
      destroy() {
        gl.deleteVertexArray(namedVao);
        gl.deleteVertexArray(backgroundVao);
        gl.deleteBuffer(namedBuffer);
        gl.deleteBuffer(backgroundBuffer);
        gl.deleteTexture(atlas);
        gl.deleteProgram(named);
        gl.deleteProgram(backdrop);
      }
    };
  }

  // js/oikoumene/sim/weather.js
  var sin = Math.sin;
  var cos = Math.cos;
  var storms = [
    { x: -0.12, y: -0.06, w: 0.37, h: 0.205, turn: 1, warm: 0.87, strength: 0.81 },
    { x: -0.51, y: 0.29, w: 0.174, h: 0.116, turn: -1, warm: 0.28, strength: 0.49 },
    { x: -0.15, y: 0.39, w: 0.125, h: 0.088, turn: 1, warm: 0.39, strength: 0.36 },
    { x: 0.23, y: 0.3, w: 0.187, h: 0.11, turn: -1, warm: 0.63, strength: 0.54 },
    { x: 0.56, y: 0.41, w: 0.131, h: 0.084, turn: 1, warm: 0.17, strength: 0.44 },
    { x: 0.48, y: 0.025, w: 0.194, h: 0.127, turn: 1, warm: 0.32, strength: 0.58 },
    { x: -0.57, y: -0.18, w: 0.141, h: 0.092, turn: -1, warm: 0.19, strength: 0.42 },
    { x: -0.37, y: -0.43, w: 0.171, h: 0.101, turn: 1, warm: 0.56, strength: 0.43 },
    { x: 0.035, y: -0.43, w: 0.13, h: 0.107, turn: -1, warm: 0.26, strength: 0.48 },
    { x: 0.39, y: -0.35, w: 0.162, h: 0.094, turn: 1, warm: 0.32, strength: 0.39 }
  ];
  var strikeVariants = [0, 1, 2];
  var strikeBearings = storms.map((_, i) => strikeVariants.map((variant) => {
    const angle = 0.75 + i * 2.293 + variant * 2.1;
    return { cosine: cos(angle), sine: sin(angle) };
  }));
  function cloudFromImages(colour, lightning) {
    const rgb = ({ data }, from, count) => {
      const out = new Uint8Array(count * 3);
      for (let i = 0; i < count; i++) {
        out[3 * i] = data[4 * (from + i)];
        out[3 * i + 1] = data[4 * (from + i) + 1];
        out[3 * i + 2] = data[4 * (from + i) + 2];
      }
      return out;
    };
    const lightningHeight = lightning.height / strikeVariants.length;
    const plane = lightning.width * lightningHeight;
    return {
      width: colour.width,
      height: colour.height,
      color: rgb(colour, 0, colour.width * colour.height),
      lightningWidth: lightning.width,
      lightningHeight,
      lightningMaps: strikeVariants.map((variant) => rgb(lightning, variant * plane, plane))
    };
  }
  var flowWidth = 144;
  var flowHeight = 73;
  var flowBands = new Float32Array(flowWidth * flowHeight);
  var flowStorms = storms.map(() => []);
  for (let row = 0; row < flowHeight; row++) {
    const latitude = Math.PI * (row / (flowHeight - 1) - 0.5);
    const latitudeScale = Math.max(0.3, cos(latitude));
    for (let col = 0; col < flowWidth; col++) {
      const longitude = tau * (col / flowWidth - 0.5);
      const index = row * flowWidth + col;
      flowBands[index] = cos(latitude) ** 2 * sin(8 * latitude + 0.55 * sin(3 * longitude));
      storms.forEach((eye, storm) => {
        const dx = wrap(longitude - eye.x + Math.PI, tau) - Math.PI;
        const dy = latitude - eye.y;
        const r2 = (dx * latitudeScale / eye.w) ** 2 + (dy / eye.h) ** 2;
        if (r2 >= 2.9)
          return;
        const weight = (1 - r2 / 2.9) ** 2;
        flowStorms[storm].push({
          index: index * 2,
          weight,
          curlX: -dy * eye.w / (eye.h * latitudeScale) * weight,
          curlY: dx * eye.h * latitudeScale / eye.w * weight
        });
      });
    }
  }
  function createWeather() {
    const flow = new Float32Array(flowWidth * flowHeight * 2);
    const stormLightning = storms.map((_, index) => ({ start: 1.5 + hash(index, 84) * 4, burst: 0 }));
    const lightningSheet = strikeVariants.map(() => new Float32Array(storms.length));
    const lightningFork = strikeVariants.map(() => new Float32Array(storms.length));
    const lightningLayers = strikeVariants.map(() => new Float32Array(storms.length * 3));
    const lightningBolt = strikeVariants.map(() => new Float32Array(storms.length));
    const lightningBoltSeed = strikeVariants.map(() => new Float32Array(storms.length));
    let weatherVisualSeconds = 0;
    return {
      update(moment) {
        weatherVisualSeconds = moment;
        const shear = 0.054 * sin(moment * 0.103) + 0.022 * sin(moment * 0.041);
        for (let i = 0; i < flowBands.length; i++) {
          flow[2 * i] = flowBands[i] * shear;
          flow[2 * i + 1] = 0;
        }
        for (const variant of strikeVariants) {
          lightningSheet[variant].fill(0);
          lightningFork[variant].fill(0);
          lightningLayers[variant].fill(0);
          lightningBolt[variant].fill(0);
        }
        storms.forEach((eye, i) => {
          const phase = moment * (0.064 + 4e-3 * (i % 5)) + i * 1.62;
          const twist = 0.31 * sin(phase) * eye.turn;
          const driftX = 0.024 * sin(phase * 0.59 + i), driftY = 0.012 * cos(phase * 0.71 + i);
          for (const point2 of flowStorms[i]) {
            flow[point2.index] += point2.curlX * twist + point2.weight * driftX;
            flow[point2.index + 1] += point2.curlY * twist + point2.weight * driftY;
          }
          const flash = stormLightning[i];
          const age = moment - flash.start;
          if (age < 0)
            return;
          const seed = flash.burst * 13 + i;
          const duration = 1.1 + 1.4 * hash(seed, 107);
          if (age > duration + 0.4) {
            flash.burst++;
            flash.start = moment + 3 + 7 * hash(i, flash.burst + 110);
            return;
          }
          const strokes = 3 + Math.floor(4 * hash(seed, 113));
          for (let k = 0; k < strokes; k++) {
            const at = k === 0 ? 0 : duration * (k + 0.7 * (hash(seed, 200 + k) - 0.5)) / strokes;
            const t = age - at;
            if (t < 0 || t > 0.45)
              continue;
            const envelope = smooth(0, 0.04, t) * (1 - smooth(0.07, 0.2 + 0.18 * hash(seed, 300 + k), t));
            if (envelope <= 0)
              continue;
            const variant = Math.floor(hash(seed, 91) * strikeVariants.length);
            const strength = (0.4 + 0.6 * hash(seed, 500 + k)) * (k === 0 ? 1 : 0.85);
            const progress = at / duration;
            const light = envelope * strength;
            const layers = [1 - 0.85 * smooth(0.1, 0.65, progress), 0.25 + 0.75 * (1 - Math.abs(2 * progress - 1)), 0.05 + 0.95 * smooth(0.45, 0.9, progress)];
            layers.forEach((weight, layer) => {
              const slot = i * 3 + layer;
              lightningLayers[variant][slot] = Math.max(lightningLayers[variant][slot], light * weight);
            });
            lightningSheet[variant][i] = Math.max(lightningSheet[variant][i], light);
            if (progress >= 0.45 && hash(seed, 600 + k) < 0.75 || k === strokes - 1) {
              if (light > lightningBolt[variant][i]) {
                lightningBolt[variant][i] = light;
                lightningBoltSeed[variant][i] = (seed * 7.31 + k * 1.97) % 97;
              }
            }
            if (k === 0 && hash(seed, 99) < 0.35)
              lightningFork[variant][i] = light;
          }
        });
      },
      get flow() {
        return flow;
      },
      get lightningSheet() {
        return lightningSheet;
      },
      get lightningFork() {
        return lightningFork;
      },
      get lightningLayers() {
        return lightningLayers;
      },
      get lightningBolt() {
        return lightningBolt;
      },
      get lightningBoltSeed() {
        return lightningBoltSeed;
      },
      get seconds() {
        return weatherVisualSeconds;
      }
    };
  }
  function flowSample(flow, index, right, down, downRight, axis, u, v) {
    return mix(mix(flow[index + axis], flow[right + axis], u), mix(flow[down + axis], flow[downRight + axis], u), v);
  }
  function drakonAxes(frame, transform) {
    const prime = unit(frame.moon);
    return {
      prime: transform(prime),
      east: transform(cross2([0, 0, 1], prime)),
      north: transform([0, 0, 1])
    };
  }
  var cloudRotation = (time) => tau * wrap(time * earthHoursPerDay / 14, 1);
  function drakonSurface(axes, sun, ambient, { rotation, cloud: cloud2, weather }) {
    var _a2, _b2;
    const { prime, east, north } = axes;
    const { width, height, color, lightningMaps } = cloud2;
    const lightningWidth = (_a2 = cloud2.lightningWidth) != null ? _a2 : width, lightningHeight = (_b2 = cloud2.lightningHeight) != null ? _b2 : height;
    const downstreamTexels = Math.round(3 * width / lightningWidth);
    return (nx, ny, nz, limb, rgb) => {
      const latitude = Math.asin(clamp2(nx * north[0] + ny * north[1] + nz * north[2], -1, 1));
      const longitude = Math.atan2(nx * east[0] + ny * east[1] + nz * east[2], nx * prime[0] + ny * prime[1] + nz * prime[2]);
      const u = wrap((longitude + rotation) / tau + 0.5, 1);
      const v = latitude / Math.PI + 0.5;
      const fxGrid = u * flowWidth, fyGrid = v * (flowHeight - 1);
      const col = Math.floor(fxGrid), row = Math.floor(fyGrid);
      const nextCol = (col + 1) % flowWidth, nextRow = Math.min(row + 1, flowHeight - 1);
      const aFlow = 2 * (row * flowWidth + col), bFlow = 2 * (row * flowWidth + nextCol);
      const cFlow = 2 * (nextRow * flowWidth + col), dFlow = 2 * (nextRow * flowWidth + nextCol);
      const du = fxGrid - col, dv = fyGrid - row;
      const drift = flowSample(weather.flow, aFlow, bFlow, cFlow, dFlow, 0, du, dv);
      const lift = flowSample(weather.flow, aFlow, bFlow, cFlow, dFlow, 1, du, dv);
      const x = wrap(u + drift / tau, 1) * width - 0.5;
      const y = clamp2((v + lift / Math.PI) * height - 0.5, 0, height - 1);
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const x0 = ix < 0 ? width - 1 : ix, x1 = (x0 + 1) % width;
      const row0 = iy * width, row1 = Math.min(iy + 1, height - 1) * width;
      const a = 3 * (row0 + x0), b = 3 * (row0 + x1), c = 3 * (row1 + x0), d = 3 * (row1 + x1);
      const lx = wrap(u + drift / tau, 1) * lightningWidth - 0.5;
      const ly = clamp2((v + lift / Math.PI) * lightningHeight - 0.5, 0, lightningHeight - 1);
      const flash = 3 * (Math.min(lightningHeight - 1, Math.round(ly)) * lightningWidth + wrap(Math.round(lx), lightningWidth));
      let sheet = 0, fork = 0;
      if (lightningMaps.length)
        for (const variant of strikeVariants) {
          const map = lightningMaps[variant];
          const owner = map[flash];
          sheet += weather.lightningSheet[variant][owner] * map[flash + 1];
          fork += weather.lightningFork[variant][owner] * map[flash + 2];
        }
      sheet = Math.min(1, sheet / 255);
      fork = Math.min(1, fork / 255);
      const sunlit = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
      const lighting = ambient + (1.025 - ambient) * sunlit ** 0.69;
      const edge = 0.29 * limb ** 4 * sunlit;
      const downstream = 3 * (row0 + wrap(x0 + downstreamTexels * Math.sign(drift), width));
      const mixing = Math.min(0.14, 2 * Math.abs(drift) + 2 * Math.abs(lift));
      for (let i = 0; i < 3; i++) {
        const cloudColor = mix(mix(color[a + i], color[b + i], fx), mix(color[c + i], color[d + i], fx), fy);
        rgb[i] = mix(cloudColor, color[downstream + i], mixing) / 255 * lighting;
      }
      rgb[0] = mix(rgb[0], 0.63, edge) + 0.23 * sheet + 0.5 * fork;
      rgb[1] = mix(rgb[1], 0.32, edge) + 0.29 * sheet + 0.58 * fork;
      rgb[2] = mix(rgb[2], 0.81, edge) + 0.48 * sheet + 0.75 * fork;
    };
  }

  // js/oikoumene/sim/aurora.js
  var DIPOLE_TILT = 10 * rad2;
  var DIPOLE_PHASE = 0;
  var BASELINE = 0.18;
  var SURGE_SLOT_DAYS = 0.5;
  var SURGE_PROBABILITY = 0.08;
  var SURGE_RISE_MINUTES = [10, 60];
  var SURGE_DECAY_HOURS = [0.5, 6];
  var SURGE_PEAK = [3, 8];
  var SURGE_SEED = 7331;
  var RIBBON_WIDTH_KM = 2e3;
  var TUBE_POINTS = 48;
  var DAYLIGHT_FADE = 0.55;
  var lerp = (range2, t) => range2[0] + (range2[1] - range2[0]) * t;
  function dipoleAxis(frame, time) {
    const north = [0, 0, 1], prime = unit(frame.moon), east = cross2(north, prime);
    const lon = DIPOLE_PHASE - cloudRotation(time);
    const c = Math.cos(DIPOLE_TILT), s = Math.sin(DIPOLE_TILT);
    return unit([0, 1, 2].map((i) => c * north[i] + s * (Math.cos(lon) * prime[i] + Math.sin(lon) * east[i])));
  }
  var fieldPoint = (lam, shell, equator, axis) => {
    const k = shell * Math.cos(lam) ** 2;
    return [0, 1, 2].map((i) => k * (Math.cos(lam) * equator[i] + Math.sin(lam) * axis[i]));
  };
  function fluxTube(frame, time) {
    const moon = frame.moon.map((value) => value * distance);
    const axis = dipoleAxis(frame, time);
    const direction = unit(moon);
    const lamMoon = Math.asin(clamp2(dot2(direction, axis), -1, 1));
    const shell = Math.hypot(...moon) / (giantRadius * Math.cos(lamMoon) ** 2);
    const lamFoot = Math.acos(Math.sqrt(1 / shell));
    const equator = unit(direction.map((value, i) => value - dot2(direction, axis) * axis[i]));
    const scale = shell * giantRadius;
    const arc2 = (lamEnd) => Array.from({ length: TUBE_POINTS }, (_, i) => fieldPoint(lamMoon + (lamEnd - lamMoon) * i / (TUBE_POINTS - 1), scale, equator, axis));
    const north = arc2(lamFoot), south = arc2(-lamFoot);
    const c = Math.cos(lamMoon), s = Math.sin(lamMoon);
    const tangent = unit([0, 1, 2].map((i) => -3 * c * c * s * equator[i] + (c ** 3 - 2 * c * s * s) * axis[i]));
    return {
      north,
      south,
      footpoints: { north: north[TUBE_POINTS - 1], south: south[TUBE_POINTS - 1] },
      moon,
      axis,
      entry: { north: tangent, south: tangent.map((value) => -value) }
    };
  }
  function surge(simDay) {
    const slot = Math.floor(simDay / SURGE_SLOT_DAYS);
    let total = 1;
    for (let k = slot - 4; k <= slot; k++) {
      if (hash(k, SURGE_SEED) >= SURGE_PROBABILITY)
        continue;
      const start = (k + hash(k, SURGE_SEED + 1)) * SURGE_SLOT_DAYS;
      const rise = lerp(SURGE_RISE_MINUTES, hash(k, SURGE_SEED + 2)) / 1440;
      const decay = lerp(SURGE_DECAY_HOURS, hash(k, SURGE_SEED + 3)) / 24;
      const peak = lerp(SURGE_PEAK, hash(k, SURGE_SEED + 4) ** 2);
      const t = simDay - start;
      if (t < 0 || t > rise + 5 * decay)
        continue;
      const envelope = t < rise ? smooth(0, rise, t) : Math.exp(-(t - rise) / decay);
      total += (peak - 1) * envelope;
    }
    return total;
  }
  var shimmer = (seconds) => 0.82 + 0.1 * Math.sin(1.7 * seconds) + 0.05 * Math.sin(4.3 * seconds + 1.2) + 0.03 * Math.sin(9.1 * seconds + 0.4);
  var auroraIntensity = (simDay, wallSeconds) => BASELINE * shimmer(wallSeconds) * surge(simDay);
  var auroraDaylight = (day) => 1 - DAYLIGHT_FADE * smooth(0.02, 0.6, day);
  var TUBE_TEAL = [0.3, 1, 0.72];
  var TUBE_VIOLET = [0.62, 0.4, 1];
  var TUBE_ROSE = [1, 0.42, 0.7];
  var mix3 = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  var tubeColour = (along) => mix3(mix3(TUBE_TEAL, TUBE_VIOLET, smooth(0.12, 0.5, along)), TUBE_ROSE, smooth(0.55, 0.92, along));
  var surgeLevel = (time) => smooth(1.5, 6, surge(time));
  function tubePulse(along, seconds, level) {
    const count = 2 + 3 * level, speed = 0.06 + 0.14 * level;
    let total = 0;
    for (let j = 0; j < 5; j++) {
      const on = clamp2(count - j, 0, 1);
      if (on <= 0)
        break;
      const phase = ((seconds * speed * (0.8 + 0.4 * hash(j, 31)) + hash(j, 37)) % 1 + 1) % 1;
      const position = 1 - Math.abs(2 * phase - 1);
      total += on * Math.exp(-(((along - position) / 0.05) ** 2));
    }
    return total;
  }

  // js/oikoumene/sim/sites.js
  var theoriaSummit = { lat: -22.125, lon: 125.125 };
  var groundReliefScale = 1.62;
  var sites = {
    near: { name: "Synydron", lat: -6.25, lon: 5.9, azimuth: 174, elevation: 24 },
    pole: { name: "Telesterion", lat: 90, lon: 0, azimuth: 173, elevation: 11 },
    alsos: { name: "Alsos Machedatos", lat: -15, lon: 103, azimuth: 72, elevation: 5 },
    rim: __spreadProps(__spreadValues({ name: "Theoria Hypsiste" }, theoriaSummit), { azimuth: 250, elevation: -7 }),
    far: { name: "Teratourgeion", lat: -12.1, lon: -160.8, azimuth: 344, elevation: 4 }
  };
  var surfaceTerrainStyles = {
    near: {
      compression: 6.8,
      start: 0.85,
      end: 10,
      base: 0.3,
      exaggeration: 2.3,
      roughness: 0.65,
      stone: [106, 100, 79],
      fineLook: true,
      island: {
        level: 0.3,
        hills: 0.5,
        coast: 22,
        ragged: 0.18,
        gullies: { count: 9, depth: 0.35 },
        volcano: { bearing: 8, range: 9, height: 6.5, radius: 10.5, power: 0.7 },
        cones: [[132, 10, 3.2, 1.7], [232, 11.5, 3.6, 2], [262, 7, 2.2, 1.1]]
      },
      city: { bearing: 182, range: 7, radius: 4 },
      river: { width: 0.18, wander: 0.35, scratch: [4, 7], points: [
        [2.2, 5.2],
        [1.3, 2.7],
        [0.6, 0.5],
        [0.75, -1.6],
        [0.925, -3.17],
        [0.925, -6.321],
        [-1.413, -7.671],
        [-1.413, -10.821],
        [-0.9, -13.8],
        [0.5, -17.2],
        [-0.7, -20.5],
        [-0.4, -26]
      ] }
    },
    pole: {
      compression: 3,
      start: 12,
      end: 73,
      base: 0.7,
      exaggeration: 1.2,
      roughness: 0.15,
      stone: [69, 103, 79],
      reliefScale: 1,
      canopyRelief: false,
      hummocks: false
    },
    alsos: {
      compression: 14,
      start: 5,
      end: 35,
      base: 0.6,
      exaggeration: 2.1,
      roughness: 0.15,
      stone: null,
      reliefScale: 1,
      canopyRelief: false,
      hills: {
        height: 0.2,
        width: 3.2,
        reach: 45,
        knoll: 0.45,
        gullies: 0.25,
        ridges: { height: 0.52, width: 3.6, spurWidth: 1.4, warp: 2.2, far: { height: 1.1, from: 2.5, to: 14 } },
        summit: { grade: 0.06, soft: 0.06, reach: 3 }
      },
      maxDistance: 100,
      curvature: -4,
      mountains: { from: 0.8, lift: 8, near: 15, far: 35, ridges: 1 },
      theoria: { bearing: 112, range: 82, radius: 14, height: 14, crestLow: 0.45, crestSpan: 70 },
      snow: { line: 2.4, full: 2.55 },
      forest: { treeline: 1.7, fade: 0.4, tops: { height: 0.024, from: 0.25, full: 0.7 } }
    },
    rim: {
      compression: 22,
      start: 8,
      end: 40,
      base: 1.2,
      exaggeration: 4.9,
      roughness: 1,
      stone: null,
      maxDistance: 160,
      curvature: -2,
      mountains: { from: 2, lift: 1.5, near: 20, far: 45, ridges: 0.35 },
      farRelief: { from: 25, to: 80, scale: 0.5, blur: 2.5, blurFrom: 60, blurTo: 130 },
      clouds: { below: 50, amplitude: 3, size: 9, towers: 0, gaps: 0.36, haze: [8, 0.25, 0.7] },
      plume: { bearing: 96, height: 10, base: 0.8, top: 3, lean: 2.5 },
      farRing: { from: 3500, to: 6500, rotate: 15, tint: { from: 60, to: 140, edge: 20, colour: [158, 86, 50], amount: 0.7 } },
      summit: {
        fall: 1.5,
        scale: 3,
        cliff: 0.25,
        spurs: 0.3,
        outTo: 30,
        crag: 0.25,
        steps: 0.6,
        towers: 0.35,
        snowDepth: 4,
        ridge: { bearing: 60, join: 38, peaks: 0.3, crags: 0.12, towers: 0.4, rough: 0.08, width: 0.85, wander: 2.5, prominence: 0.6, drop: 0.7 }
      },
      snow: { line: 0, full: 0.15, slope: [0.62, 0.85], farEase: 0.45, farAt: [15, 50] }
    },
    far: {
      compression: 7.4,
      start: 6,
      end: 24,
      base: 2.1,
      exaggeration: 6,
      roughness: 1.5,
      stone: [132, 94, 85],
      towers: [
        [8, 17, 9.5, 0.46, 4, 1],
        [31, 14, 7.8, 0.38, 3, 0],
        [56, 19, 10.5, 0.5, 4, 1],
        [79, 15, 8.4, 0.4, 3, 0],
        [104, 19, 10, 0.48, 4, 1],
        [123, 14, 8, 0.38, 3, 0],
        [143, 17, 9.6, 0.46, 4, 1],
        [166, 15, 8.6, 0.42, 3, 1],
        [190, 18, 10.2, 0.48, 4, 0],
        [216, 14, 8, 0.38, 3, 1],
        [238, 17, 9.4, 0.44, 4, 0]
      ],
      highlands: { from: 2.5, full: 12, height: 5, scale: 6, colour: [128, 60, 42], peaks: [[268, 27, 10, 14], [340, 29, 11, 12]] },
      park: { radius: 0.22, calm: 0.9, way: { bearing: 303, half: 0.0145, forecourt: 0.05 } },
      volcano: {
        bearing: 303,
        range: 22,
        radius: 20.5,
        height: 22,
        concave: 1.8,
        caldera: 0.09,
        calderaDepth: 0.12,
        tiers: [0.3, 0.46, 0.63, 0.8],
        ledge: 0.03,
        wall: 0.014,
        colour: [136, 62, 42],
        top: [112, 50, 42]
      }
    }
  };
  var siteOrder = ["near", "pole", "rim", "far", "alsos"];
  var defaultSite = "near";

  // js/oikoumene/sim/shrine.js
  var EYE_KM = 172e-5;
  var TOWER = {
    floorKm: 0.018,
    floorThicknessKm: 9e-4,
    floorBevelKm: 8e-4,
    floorBevelDropKm: 35e-5,
    galleryApothemKm: 26e-4,
    parapetApothemKm: 235e-5,
    parapetHeightKm: 11e-4,
    parapet: false,
    corbelApothemKm: 21e-4,
    corbelHeightKm: 6e-4,
    shaftApothemKm: 16e-4,
    plinthApothemKm: 26e-4,
    plinthHeightKm: 12e-4,
    sinkKm: 1e-3,
    roseRadiusKm: 16e-4,
    eyeAtCentre: true,
    eyeToParapetKm: 6e-4
  };
  var ALSOS_TOWER = __spreadProps(__spreadValues({}, TOWER), {
    floorKm: 0.07,
    nightLight: 0.07,
    corbelApothemKm: 22e-4,
    shaftApothemKm: 18e-4,
    plinthApothemKm: 3e-3,
    plinthHeightKm: 18e-4
  });
  var SYNYDRON_TOWER = __spreadProps(__spreadValues({}, TOWER), {
    floorKm: 7,
    floating: true,
    glass: true,
    eyeAtCentre: false,
    eyeToParapetKm: 3e-4
  });
  var TOWERS = { near: SYNYDRON_TOWER, pole: TOWER, alsos: ALSOS_TOWER, rim: TOWER, far: TOWER };
  var towerFor = (key) => {
    var _a2;
    return (_a2 = TOWERS[key]) != null ? _a2 : null;
  };
  var towerCentre = (tower = TOWER) => tower.eyeAtCentre ? [0, 0] : [0, tower.parapetApothemKm - tower.eyeToParapetKm];
  var AXES = [0, 1, 2, 3].map((k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
  var eyeAboveGroundKm = (key) => {
    var _a2, _b2;
    return ((_b2 = (_a2 = towerFor(key)) == null ? void 0 : _a2.floorKm) != null ? _b2 : 0) + EYE_KM;
  };
  function underShrine(east, north, tower = TOWER) {
    if (tower.floating)
      return false;
    const [ce, cn] = towerCentre(tower);
    return AXES.every(([ax, ay]) => Math.abs((east - ce) * ax + (north - cn) * ay) < tower.plinthApothemKm);
  }
  function towerParts(tower = TOWER) {
    const floorTop = -EYE_KM;
    const floorBottom = floorTop - tower.floorThicknessKm;
    const ground = -(tower.floorKm + EYE_KM);
    const parts = {
      floorTop,
      ground,
      centre: towerCentre(tower),
      solids: {
        plinth: { apothem: tower.plinthApothemKm, bottom: ground - tower.sinkKm, top: ground + tower.plinthHeightKm },
        shaft: { apothem: tower.shaftApothemKm, bottom: ground - tower.sinkKm, top: floorBottom - tower.corbelHeightKm },
        corbel: { apothem: tower.corbelApothemKm, bottom: floorBottom - tower.corbelHeightKm, top: floorBottom },
        floor: { apothem: tower.galleryApothemKm, bottom: floorBottom, top: floorTop, bevel: tower.floorBevelKm, bevelDrop: tower.floorBevelDropKm }
      },
      parapet: tower.parapet ? {
        outer: { apothem: tower.galleryApothemKm, bottom: floorTop, top: floorTop + tower.parapetHeightKm },
        inner: { apothem: tower.parapetApothemKm, bottom: floorTop - 1e-6, top: floorTop + tower.parapetHeightKm + 1e-6 }
      } : null
    };
    if (tower.floating)
      for (const name of ["plinth", "shaft", "corbel"])
        delete parts.solids[name];
    return parts;
  }

  // js/oikoumene/sim/terrain.js
  var sin2 = Math.sin;
  var cos2 = Math.cos;
  var exp = Math.exp;
  var mapWidth = 1440;
  var mapHeight = 720;
  function decodeHeightmapRG(data, width = mapWidth, height = mapHeight, channels = 4) {
    const elevation = new Float32Array(width * height);
    for (let i = 0; i < elevation.length; i++) {
      elevation[i] = ((data[i * channels] << 8 | data[i * channels + 1]) - 32768) / 2;
    }
    return elevation;
  }
  function theoriaHeight(maps) {
    const col = Math.floor(wrap(theoriaSummit.lon / 360 + 0.5, 1) * maps.width);
    const row = Math.floor((0.5 - theoriaSummit.lat / 180) * maps.height);
    return maps.elevation[row * maps.width + col];
  }
  var observerHeightKm = (key, maps) => key === "rim" ? theoriaHeight(maps) / 1e3 : 0;
  var siteLocation = (key, maps) => locationFor(sites[key].lat, sites[key].lon, observerHeightKm(key, maps));
  var POLAR_ROWS = 4;
  var POLAR_BLEND = [1.5, 3.5];
  function polarMeans(maps) {
    const rows = [];
    for (let row = 0; row < POLAR_ROWS; row++) {
      let height = 0;
      const colour = [0, 0, 0];
      for (let col = 0; col < maps.width; col++) {
        const i = row * maps.width + col;
        height += maps.elevation[i];
        for (let channel = 0; channel < 3; channel++)
          colour[channel] += maps.colors[i * 4 + channel];
      }
      rows.push({ height: height / maps.width, colour: colour.map((value) => value / maps.width) });
    }
    return rows;
  }
  function makeTerrainSampler(key, maps) {
    const observer = sites[key];
    const style = surfaceTerrainStyles[key];
    const polar = key === "pole" ? polarMeans(maps) : null;
    const latitude = observer.lat * rad2, longitude = observer.lon * rad2;
    const zenith = [cos2(latitude) * cos2(longitude), cos2(latitude) * sin2(longitude), sin2(latitude)];
    const eastward = [-sin2(longitude), cos2(longitude), 0];
    const northward = [-sin2(latitude) * cos2(longitude), -sin2(latitude) * sin2(longitude), cos2(latitude)];
    let summitTop = null;
    let rangeTop = null;
    let parkLevel = null;
    const hillShape = (east, north) => {
      const { height: hillHeight, width: hillWidth, ridges } = style.hills;
      const swell = noise(east / hillWidth + 41, north / hillWidth - 17);
      const bump = noise(east / (hillWidth * 0.38) - 8, north / (hillWidth * 0.38) + 23);
      const shape = clamp2((swell * 0.75 + bump * 0.25 - 0.5) * 2.4 + 0.5, 0, 1);
      const rounded = shape * shape * (3 - 2 * shape);
      let height = hillHeight * (rounded - 0.5);
      if (!ridges)
        return { height, slope: rounded, valley: 1 - smooth(0.18, 0.5, rounded) };
      const warp = ridges.warp;
      const we = east + warp * (noise(east / 6.3 + 3, north / 6.3 - 5) - 0.5), wn = north + warp * (noise(east / 6.3 - 9, north / 6.3 + 11) - 0.5);
      const crest = (n3) => 1 - Math.abs(2 * n3 - 1);
      const main = crest(noise(we / ridges.width + 12, wn / ridges.width - 31));
      const spur = crest(noise(we / ridges.spurWidth - 4, wn / ridges.spurWidth + 19));
      const ridge = 1 - (1 - main) ** 2.2;
      const lifted = clamp2(ridge * 0.8 + 0.32 * spur * spur * smooth(0.15, 0.7, main), 0, 1);
      const range2 = Math.hypot(east, north);
      const ridgeHeight = ridges.far ? mix(ridges.height, ridges.far.height, smooth(ridges.far.from, ridges.far.to, range2)) : ridges.height;
      height += ridgeHeight * (lifted - 0.45);
      return { height, slope: lifted, valley: Math.max(1 - smooth(0.12, 0.42, lifted), 0.6 * (1 - smooth(0.18, 0.5, rounded))) };
    };
    const pillarHills = style.hills ? hillShape(0, 0).height : 0;
    const sampler = (east, north) => {
      var _a2, _b2, _c2, _d2, _e2, _f, _g, _h;
      const range2 = Math.hypot(east, north);
      const distanceScale = 1 + style.compression * smooth(style.start, style.end, range2);
      const azimuthRadius = range2 * distanceScale / moonRadius;
      const arc2 = range2 === 0 ? 0 : sin2(azimuthRadius) / range2;
      const base = cos2(azimuthRadius);
      const globeX = base * zenith[0] + arc2 * (east * eastward[0] + north * northward[0]);
      const globeY = base * zenith[1] + arc2 * (east * eastward[1] + north * northward[1]);
      const globeZ = base * zenith[2] + arc2 * north * northward[2];
      const x = wrap(Math.atan2(globeY, globeX) / tau + 0.5, 1) * maps.width - 0.5;
      const y = clamp2((0.5 - Math.asin(clamp2(globeZ, -1, 1)) / Math.PI) * maps.height - 0.5, 0, maps.height - 1);
      const col = wrap(Math.floor(x), maps.width), next = (col + 1) % maps.width;
      const row = Math.floor(y) * maps.width, lower = Math.min(maps.height - 1, Math.floor(y) + 1) * maps.width;
      const u = x - Math.floor(x), v = y - Math.floor(y);
      let regionalHeight = mix(mix(maps.elevation[row + col], maps.elevation[row + next], u), mix(maps.elevation[lower + col], maps.elevation[lower + next], u), v) / 1e3;
      const far = style.farRelief;
      if (far == null ? void 0 : far.blur) {
        const radius = far.blur * smooth(far.blurFrom, far.blurTo, range2);
        if (radius > 0.05) {
          const at = (px, py) => {
            const c = wrap(Math.floor(px), maps.width), c1 = (c + 1) % maps.width;
            const qy = clamp2(py, 0, maps.height - 1), r0 = Math.floor(qy) * maps.width, r1 = Math.min(maps.height - 1, Math.floor(qy) + 1) * maps.width;
            const fu = px - Math.floor(px), fv = qy - Math.floor(qy);
            return mix(mix(maps.elevation[r0 + c], maps.elevation[r0 + c1], fu), mix(maps.elevation[r1 + c], maps.elevation[r1 + c1], fu), fv) / 1e3;
          };
          regionalHeight = (2 * regionalHeight + at(x + radius, y) + at(x - radius, y) + at(x, y + radius) + at(x, y - radius) + at(x + radius * 0.7, y + radius * 0.7) + at(x - radius * 0.7, y - radius * 0.7)) / 8;
        }
      }
      let polarWeight = 0, polarColour = null;
      if (polar && y < POLAR_BLEND[1]) {
        const r0 = Math.min(POLAR_ROWS - 1, Math.floor(y)), r1 = Math.min(POLAR_ROWS - 1, r0 + 1), f5 = y - Math.floor(y);
        polarWeight = 1 - smooth(POLAR_BLEND[0], POLAR_BLEND[1], y);
        regionalHeight = mix(regionalHeight, mix(polar[r0].height, polar[r1].height, f5) / 1e3, polarWeight);
        polarColour = [0, 1, 2].map((channel) => mix(polar[r0].colour[channel], polar[r1].colour[channel], f5));
      }
      const exaggeration = style.exaggeration * ((far == null ? void 0 : far.scale) !== void 0 ? mix(1, far.scale, smooth(far.from, far.to, range2)) : 1);
      let uplift = exaggeration * Math.max(0, regionalHeight - style.base) * smooth(style.base, style.base + 2.4, regionalHeight);
      if (style.mountains && regionalHeight > style.mountains.from) {
        const { from, lift, near, far: far2, ridges = 0 } = style.mountains;
        let shape = 1;
        if (ridges) {
          const broad = 1 - Math.abs(2 * noise(east / 3.1 + 71, north / 3.1 - 29) - 1);
          const fine = 1 - Math.abs(2 * noise(east / 1.1 - 13, north / 1.1 + 57) - 1);
          shape = mix(1, 0.35 + 1.1 * broad * broad * (0.6 + 0.4 * fine), ridges);
        }
        let toward = 1;
        if (style.theoria) {
          const off = Math.abs(((Math.atan2(east, north) / rad2 - style.theoria.bearing) % 360 + 540) % 360 - 180);
          toward = mix(style.theoria.crestLow, 1, 1 - smooth(0, style.theoria.crestSpan, off));
        }
        uplift += lift * (regionalHeight - from) * smooth(near, far2, range2) * shape * toward;
      }
      let snowLift = 0;
      if (style.theoria) {
        const { bearing, range: at, radius, height: peak } = style.theoria;
        const b = bearing * rad2;
        const dx = east - at * sin2(b), dy = north - at * cos2(b);
        const d = Math.hypot(dx, dy) / radius;
        if (d < 1) {
          const around = Math.atan2(dx, dy) + 0.9 * (noise(d * 2.3 + 3, 7) - 0.5);
          const arete = 1 - Math.abs(2 * noise(Math.cos(around) * 1.3 + d * 2.6 + 5, Math.sin(around) * 1.3 - d * 2.1 - 8) - 1);
          const rough = noise(dx / 1.6 + 9, dy / 1.6 - 4);
          const cone = (1 - d) ** 1.6;
          uplift += peak * cone * (0.72 + 0.38 * arete * arete * smooth(0.08, 0.35, d) + 0.12 * (rough - 0.5) + 0.3 * (1 - smooth(0, 0.15, d)));
          snowLift = Math.max(snowLift, (peak * 0.4 + 1.2 * (noise(dx / 2.5 - 6, dy / 2.5 + 2) - 0.5)) * (1 - smooth(0.8, 1, d)));
        }
      }
      const detailWeight = (1 - smooth(1.1, 9, range2)) * smooth(0.025, 0.12, regionalHeight);
      let relief = 0, tint = 0;
      if (detailWeight > 0) {
        const along = east * 0.84 + north * 0.54;
        const across = north * 0.84 - east * 0.54;
        const rolling = noise(along * 0.52 + 16, across * 0.96 + 4);
        const hollows = noise(along * 2.3 + rolling * 0.65 + 9, across * 0.93 - 13);
        const rock2 = noise(along * 17 + 4, across * 10.3 + hollows * 1.3 - 2);
        const crevices = noise(along * 94 - 6, across * 76 + 8);
        const close = 1 - smooth(0.035, 0.18, range2);
        const broken = noise(along * 290 + 7, across * 205 + crevices * 0.8);
        const grit = noise(along * 860 + 3, across * 710 - 4);
        relief = style.roughness * detailWeight * ((rolling - 0.5) * 0.03 + (hollows - 0.5) * 0.012 + (rock2 - 0.5) * 26e-4 + (crevices - 0.5) * 65e-5 * (1 - smooth(0.2, 1.2, range2)) + close * ((broken - 0.5) * 72e-5 + (grit - 0.5) * 18e-5));
        tint = detailWeight * ((rolling - 0.5) * 13 + (hollows - 0.5) * 9 + (rock2 - 0.5) * 15 + (crevices - 0.5) * 6 + close * ((broken - 0.5) * 22 + (grit - 0.5) * 12));
        if (key === "pole" && style.hummocks !== false) {
          relief += detailWeight * 7e-3 * smooth(0.38, 0.74, rolling * 0.43 + hollows * 0.57);
        }
      }
      if (key === "far" && regionalHeight > 0 && range2 < 65) {
        const ridges = cloud(east * 0.12 + 27, north * 0.24 - 13);
        const seams = noise(east * 0.77 + ridges * 0.9, north * 0.62 + 14);
        const ash = (1 - smooth(40, 65, range2)) * smooth(0.4, 2.1, regionalHeight);
        relief += ash * ((ridges - 0.5) * 0.075 + (seams - 0.5) * 0.018);
        tint += ash * ((ridges - 0.5) * 22 + (seams - 0.5) * 11);
      }
      let valley = 0;
      if (style.hills && regionalHeight > 0) {
        const { height: hillHeight, reach, knoll: rise = 0 } = style.hills;
        const fade = (1 - smooth(reach * 0.6, reach, range2)) * smooth(0.02, 0.12, regionalHeight);
        if (fade > 0) {
          const here = hillShape(east, north);
          let hills = here.height;
          if (style.hills.gullies) {
            const e = 0.05;
            const fall = [hillShape(east + e, north).height - here.height, hillShape(east, north + e).height - here.height];
            const length = Math.hypot(fall[0], fall[1]) || 1;
            const dx = fall[0] / length, dy = fall[1] / length;
            const across = (east * -dy + north * dx) / 0.5, down = (east * dx + north * dy) / 2.2;
            const crease = 1 - Math.abs(2 * noise(across + 5, down - 3) - 1);
            const slope = 4 * here.slope * (1 - here.slope) * smooth(0.15, 0.6, range2);
            hills -= hillHeight * style.hills.gullies * slope * (crease ** 3 - 0.15);
            hills += hillHeight * 0.03 * slope * Math.sin(here.slope * Math.PI * 7);
          }
          if (style.hills.summit) {
            const { grade, soft, reach: summitReach } = style.hills.summit;
            const ceiling = pillarHills + grade * range2;
            const k = soft, h = clamp2(0.5 + 0.5 * (ceiling - hills) / k, 0, 1);
            const capped = mix(ceiling, hills, h) - k * h * (1 - h);
            hills = mix(capped, hills, smooth(summitReach, summitReach * 2, range2));
          }
          relief += fade * hills;
          valley = fade * here.valley;
        }
        if (rise)
          relief += hillHeight * rise * Math.exp(-((range2 / 0.9) ** 2));
      }
      let canopy = 0;
      if (style.forest) {
        if (regionalHeight > 0)
          canopy = 1 - smooth(style.forest.treeline, style.forest.treeline + style.forest.fade, regionalHeight + uplift + relief);
        if (style.forest.tops && canopy > 0) {
          const { height: topHeight, from, full } = style.forest.tops;
          const stands = noise(east / 0.3 + 5, north / 0.3 - 2);
          const lumps = noise(east / 0.016 + 3, north / 0.016 - 9);
          relief += canopy * smooth(from, full, range2) * topHeight * (0.7 + 0.4 * stands + 0.5 * (lumps - 0.5));
        }
      } else if ((key === "pole" || key === "alsos") && regionalHeight > 0 && range2 < 8) {
        const gladeBearing = observer.azimuth * rad2;
        const along = east * sin2(gladeBearing) + north * cos2(gladeBearing);
        const across = east * cos2(gladeBearing) - north * sin2(gladeBearing);
        const boundary = across + 0.015 * (noise(along * 12 + 7, 3) - 0.5);
        const clearing = smooth(0.014, 0.052, Math.abs(boundary));
        const opening = along > 0 ? mix(key === "alsos" ? 0.08 : 0.22, 1, clearing) : 1;
        const density = smooth(0.024, 0.061, range2) * opening * (1 - smooth(4, 8, range2));
        if (density > 0) {
          const patch = noise(east * 13 + 1, north * 11 - 4);
          const crown = noise(east * 136 + 77 + patch, north * 147 - 51);
          const clustered = smooth(0.22, 0.77, patch * 0.35 + crown * 0.65);
          canopy = density * clustered;
          if (style.canopyRelief !== false)
            relief += (key === "alsos" ? 8e-3 + 0.013 * patch : 0.012 + 0.015 * patch) * canopy;
        }
      }
      if (key === "rim" && range2 < 12) {
        const shoulder = 0.078 * (1 - exp(-range2 / 0.5)) * (1 - smooth(3, 12, range2));
        relief = relief * smooth(0.012, 0.11, range2) - shoulder;
      }
      let rock = 0;
      if (style.summit) {
        const { fall, scale, cliff, spurs, outTo } = style.summit;
        const out = Math.max(0, range2 - 8e-3);
        const drop = (fall * (1 - exp(-out / scale)) + cliff * (1 - exp(-out / 0.3))) * (1 - smooth(outTo * 0.5, outTo, range2));
        const bearing = Math.atan2(east, north) + 0.5 * (noise(range2 * 0.12 + 3, 7) - 0.5);
        const n3 = noise(Math.cos(bearing) * 2 + range2 * 0.04 + 5, Math.sin(bearing) * 2 - 8);
        const spur = (1 - (2 * n3 - 1) ** 2) ** 3;
        let ground = -drop * (1 - spurs * spur * smooth(0.05, 0.6, range2)) + drop * 0.05 * (noise(east / 0.9 + 9, north / 0.9 - 4) - 0.5);
        relief += ground;
        rock = 1;
        if (summitTop !== null && style.snow)
          snowLift = summitTop - style.summit.snowDepth + 0.25 * (noise(east / 1.7 - 6, north / 1.7 + 2) - 0.5) * 2 - style.snow.line - (rangeTop !== null && style.summit.ridge ? (summitTop - rangeTop) * smooth(0, style.summit.ridge.join, range2) : 0);
      }
      let height = ((_a2 = style.reliefScale) != null ? _a2 : groundReliefScale) * Math.max(0, regionalHeight + uplift + relief);
      const ridge = (_b2 = style.summit) == null ? void 0 : _b2.ridge;
      let crestWeight = 0;
      let bare = 0;
      if (ridge && rangeTop !== null) {
        const b = ridge.bearing * rad2;
        const along = east * sin2(b) + north * cos2(b), across = east * cos2(b) - north * sin2(b);
        if (along > -0.3) {
          const wobble = across - ridge.wander * (noise(along / 9 + 3, 4) - 0.5) * Math.min(1, Math.max(0, along) / 6);
          const width = ridge.width * (0.8 + along / 8);
          const rib = noise(along / 0.3 + 8, Math.abs(wobble) / 1.5 - 3);
          const reachOut = 1.6 * width * (0.7 + 0.6 * rib);
          const flank = Math.max(0, 1 - Math.hypot(wobble, width * 0.1) / reachOut) ** 1.4 * (1 - smooth(ridge.join, ridge.join * 1.5, along)) * smooth(-0.3, 1, along);
          const f5 = smooth(0, ridge.join, along);
          const fall = summitTop - rangeTop;
          const peaks = 1 - (2 * noise(along / 3.4 + 7, -2) - 1) ** 2;
          const crags = 0.6 * (noise(along / 1.1 - 4, wobble / 0.7 + 9) - 0.5) + 0.4 * (noise(along / 0.45 + 2, wobble / 0.3 - 6) - 0.5);
          const near = 1 - smooth(6, 14, along);
          const towers = (1 - (2 * noise(along / 0.55 + 4, 1.3) - 1) ** 2) ** 3;
          const rough = noise(along / 0.18 + 3, wobble / 0.18 - 5) - 0.5;
          const base2 = summitTop - fall * Math.pow(Math.max(f5, 0), 0.8) - ridge.drop * (1 - exp(-Math.max(along, 0) / 1.2));
          const detail = fall * smooth(0.5, 4, along) * (1 - f5 * 0.5) * (ridge.peaks * (peaks - 0.5) + ridge.crags * crags) + near * smooth(0.03, 0.25, along) * (ridge.towers * (towers - 0.35) + ridge.rough * rough - ridge.towers * 0.15 * along / 6);
          const crest = base2 + Math.min(detail, 0.75 * (summitTop - base2));
          const beside = smooth(0, 3 * width, Math.abs(wobble)) * smooth(0, 1.5, along) * (1 - smooth(ridge.join * 0.5, ridge.join, along));
          height -= ((_c2 = ridge.prominence) != null ? _c2 : 0) * beside;
          height = mix(height, crest, flank);
          crestWeight = flank;
        }
      }
      if ((_d2 = style.summit) == null ? void 0 : _d2.crag) {
        const near = (1 - smooth(5, 12, range2)) * smooth(0.02, 0.3, range2);
        const sharp = 1 - smooth(1, 4, range2);
        const octave = (n3) => mix(1 - (2 * n3 - 1) ** 2, 1 - Math.abs(2 * n3 - 1), sharp) - 0.6;
        const crag = 0.55 * octave(noise(east / 0.6 + 3, north / 0.6 - 7)) + 0.3 * octave(noise(east / 0.25 - 9, north / 0.25 + 2)) + 0.15 * octave(noise(east / 0.1 + 5, north / 0.1 + 8)) + 0.05 * (1 - smooth(0.8, 1.6, range2)) * octave(noise(east / 0.04 - 2, north / 0.04 + 6));
        const offCrest = 1 - crestWeight;
        height += near * style.summit.crag * crag * offCrest;
        const { steps, towers: towerHeight } = style.summit;
        if (steps && summitTop !== null) {
          const below = Math.max(0, summitTop - height) / steps;
          const terraced = below + 0.32 * Math.sin(tau * below) / tau * 2;
          height = mix(height, summitTop - terraced * steps, offCrest);
        }
        if (towerHeight) {
          const n3 = noise(east / 1.9 + 13, north / 1.9 - 21);
          const tower = Math.max(0, 1 - (2 * n3 - 1) ** 2) ** 5;
          bare = Math.max(bare, smooth(0.25, 0.7, tower) * near * offCrest);
          const ribAround = Math.atan2(east, north);
          const rib = 1 - (2 * noise(Math.cos(ribAround) * 3.2 + range2 * 0.05 - 6, Math.sin(ribAround) * 3.2 + range2 * 0.04 + 2) - 1) ** 2;
          const room = summitTop !== null ? Math.max(0, summitTop - height) : towerHeight;
          const lift = towerHeight * tower + towerHeight * 0.4 * (rib - 0.5);
          height += near * smooth(0.4, 1.5, range2) * Math.min(lift, 0.75 * room) * offCrest;
        }
      }
      bare = Math.max(bare, crestWeight * 0.85);
      let park = 0, parkTree = 0, parkPath = 0;
      const parkStyle = style.park;
      if (parkStyle && parkLevel !== null) {
        const { radius, calm } = parkStyle;
        const settle = 1 - smooth(calm, calm * 2.2, range2);
        height = mix(height, parkLevel + 15e-4 * (noise(east / 0.08 + 2, north / 0.08 - 5) - 0.5), settle);
        park = 1 - smooth(radius * 0.85, radius, range2);
        if (park > 0) {
          const bearing = Math.atan2(east, north);
          const spoke = Math.min(...[303, 33, 123, 213].map((b) => {
            const a = bearing - b * rad2;
            return Math.abs(Math.sin(a)) * range2 + (Math.cos(a) < 0 ? 1 : 0);
          }));
          const ring = Math.abs(range2 - radius * 0.45);
          parkPath = (1 - smooth(16e-4, 26e-4, Math.min(spoke, ring))) * smooth(0.012, 0.016, range2);
        }
      }
      let way = 0, wayKerb = 0;
      if ((parkStyle == null ? void 0 : parkStyle.way) && style.volcano) {
        const wb = parkStyle.way.bearing * rad2;
        const along = east * sin2(wb) + north * cos2(wb), across = Math.abs(east * cos2(wb) - north * sin2(wb));
        const end = style.volcano.range - style.volcano.radius * 0.962;
        const half = parkStyle.way.half;
        const on = smooth(parkStyle.radius * 0.8, parkStyle.radius * 0.95, along) * (1 - smooth(end + 0.02, end + 0.06, along));
        way = on * (1 - smooth(half * 0.82, half * 0.88, across));
        wayKerb = on * smooth(half * 0.82, half * 0.88, across) * (1 - smooth(half, half * 1.06, across));
        const court = parkStyle.way.forecourt;
        if (court) {
          const centre = parkStyle.radius + court * 0.4;
          const box = Math.max(Math.abs(along - centre), across) / (court / 2);
          const inside = 1 - smooth(0.95, 1, box);
          const kerb = smooth(0.9, 0.95, box) * inside + smooth(0.97, 1, box) * (1 - smooth(1, 1.04, box));
          const inset = smooth(0.62, 0.66, box) * (1 - smooth(0.7, 0.74, box));
          way = Math.max(way, inside * (1 - kerb) * (1 - inset * 0.6));
          wayKerb = Math.max(wayKerb * (1 - inside), Math.max(kerb, inset * 0.6) * (1 - way));
        }
      }
      let volcanic = 0, ruddy = 0;
      const volcano = style.volcano;
      if (volcano) {
        const b = volcano.bearing * rad2;
        const dx = east - volcano.range * sin2(b), dy = north - volcano.range * cos2(b);
        const dRaw = Math.hypot(dx, dy) / volcano.radius;
        let d = dRaw;
        for (const at of (_e2 = volcano.tiers) != null ? _e2 : [])
          d += -clamp2(dRaw - at, 0, volcano.ledge) + volcano.ledge / volcano.wall * clamp2(dRaw - at - volcano.ledge, 0, volcano.wall);
        if (parkLevel !== null)
          height = mix(height, parkLevel, 1 - smooth(0.98, 1.12, dRaw));
        const highlands = style.highlands;
        if (highlands)
          ruddy = Math.max(ruddy, 0.85 * (1 - park));
        if (highlands && parkLevel !== null) {
          const rise = smooth(highlands.from, highlands.full, range2) * smooth(1, 1.7, dRaw);
          if (rise > 0) {
            const sc = highlands.scale;
            const n1 = 1 - Math.abs(2 * noise(east / sc + 3, north / sc - 7) - 1);
            const n22 = 1 - Math.abs(2 * noise(east / (sc * 0.4) - 11, north / (sc * 0.4) + 5) - 1);
            const n3 = noise(east / (sc * 2.6) + 2, north / (sc * 2.6) + 9);
            height += rise * highlands.height * (Math.pow(n1, 1.6) * 0.65 + n22 * 0.2 + 0.35 * n3);
            ruddy = Math.max(ruddy, rise);
          }
          for (const [pb, pr, pRadius, pHeight] of (_f = highlands.peaks) != null ? _f : []) {
            const bb = pb * rad2, px = east - pr * sin2(bb), py = north - pr * cos2(bb);
            const pd = Math.hypot(px, py) / pRadius;
            if (pd < 1) {
              const around = Math.atan2(px, py);
              const rib = 1 - (2 * noise(Math.cos(around) * 3 + pd + 5, Math.sin(around) * 3 - pd - 2) - 1) ** 2;
              height += pHeight * Math.pow(1 - pd, 1.7) * (1 + 0.12 * (rib - 0.5)) * smooth(0.75, 1.1, dRaw);
              ruddy = Math.max(ruddy, smooth(1, 0.8, pd));
            }
          }
        }
        if (dRaw < 1) {
          const { height: peak, concave, caldera, calderaDepth } = volcano;
          let shape = cachedVolcanoProfile(volcano).shape(dRaw);
          shape += 0.025 * Math.exp(-(((d - caldera) / 0.03) ** 2));
          const around = Math.atan2(dx, dy);
          const rib = 1 - (2 * noise(Math.cos(around) * 4.5 + d * 0.8 + 3, Math.sin(around) * 4.5 - d * 0.5 - 7) - 1) ** 2;
          const onTier = Math.max(0, ...((_g = volcano.tiers) != null ? _g : []).map((at) => smooth(at - 0.012, at, dRaw) * (1 - smooth(at + volcano.ledge + volcano.wall, at + volcano.ledge + volcano.wall + 0.012, dRaw))));
          shape *= 1 + (0.06 * (rib - 0.5) * smooth(caldera, 0.4, d) + 0.03 * (noise(dx / 1.3 + 5, dy / 1.3 - 2) - 0.5)) * (1 - onTier);
          height += peak * shape * (1 - smooth(0.96, 1, dRaw));
          volcanic = smooth(1, 0.94, dRaw);
          snowLift = dRaw;
        }
      }
      let city = 0, dry = false, sea = false, isleUp = -1, inland = 0, gully = 0;
      const island = style.island, cityStyle = style.city;
      if (island) {
        const { level } = island;
        const cityAt = cityStyle ? Math.hypot(east - cityStyle.range * sin2(cityStyle.bearing * rad2), north - cityStyle.range * cos2(cityStyle.bearing * rad2)) / cityStyle.radius : 9;
        const ridged = 1 - Math.abs(2 * noise(east / 2.6 + 4, north / 2.6 - 6) - 1);
        const hills = island.hills * Math.pow(ridged, 2.2) * smooth(1.15, 1.7, cityAt) + 0.06 * noise(east / 0.9 + 1, north / 0.9 + 3);
        let h = level + hills, up = 0;
        const v2 = island.volcano, vb = v2.bearing * rad2;
        const dv = Math.hypot(east - v2.range * sin2(vb), north - v2.range * cos2(vb)) / v2.radius;
        if (dv < 1) {
          const around2 = Math.atan2(east - v2.range * sin2(vb), north - v2.range * cos2(vb));
          const rib = 1 - (2 * noise(Math.cos(around2) * 5 + 3, Math.sin(around2) * 5 - 2 + dv * 2) - 1) ** 2;
          const fall = (v2.height - level) * (1 - Math.pow(dv, v2.power)) * (1 + 0.05 * (rib - 0.5) * smooth(0.05, 0.3, dv)) * smooth(1, 0.82, dv);
          const gc = island.gullies.count;
          const g = 1 - Math.abs(2 * noise(Math.cos(around2) * gc, Math.sin(around2) * gc + dv * 1.6) - 1);
          const g2 = 1 - Math.abs(2 * noise(Math.cos(around2) * gc * 2.6 + 11, Math.sin(around2) * gc * 2.6 - 4 + dv * 4.5) - 1);
          const flank = smooth(0.08, 0.3, dv) * (1 - smooth(0.7, 0.95, dv));
          const scour = (Math.pow(1 - g, 2.2) * 0.75 + Math.pow(1 - g2, 2) * 0.35 * smooth(0.15, 0.4, dv)) * flank;
          h = Math.max(h, level + fall - island.gullies.depth * scour);
          gully = Math.max(gully, Math.min(1, scour));
          up = Math.max(up, 1 - Math.pow(dv, v2.power));
        }
        for (const [cb, cr, cRadius, cHeight] of island.cones) {
          const bb = cb * rad2, dx = east - cr * sin2(bb), dy = north - cr * cos2(bb);
          const d = Math.hypot(dx, dy) / cRadius;
          if (d < 1) {
            const ca = Math.atan2(dx, dy);
            const cg = 1 - Math.abs(2 * noise(Math.cos(ca) * 11 + cb, Math.sin(ca) * 11 - cb + d * 1.6) - 1);
            const cg2 = 1 - Math.abs(2 * noise(Math.cos(ca) * 26 - cb, Math.sin(ca) * 26 + cb + d * 3.5) - 1);
            const scored = (Math.pow(1 - cg, 1.8) * 0.75 + Math.pow(1 - cg2, 1.8) * 0.35) * smooth(0.15, 0.35, d) * (1 - smooth(0.7, 0.95, d));
            const cone = cHeight * Math.pow(1 - d, 1.25) - cHeight * 0.12 * (1 - smooth(0.06, 0.16, d)) - cHeight * 0.12 * scored;
            gully = Math.max(gully, scored);
            h = Math.max(h, level + cone);
            up = Math.max(up, 0.75 * Math.pow(1 - d, 1.25));
          }
        }
        height = h;
        const around = Math.atan2(east, north);
        const shore = island.coast * (1 + island.ragged * (noise(Math.cos(around) * 2.5 + 7, Math.sin(around) * 2.5 - 3) - 0.5) * 2);
        const out = smooth(shore * 0.9, shore, range2);
        height = mix(height, -0.05, out);
        sea = out > 0.5;
        dry = !sea;
        isleUp = up;
        inland = shore - range2;
      }
      if (cityStyle) {
        const b = cityStyle.bearing * rad2;
        const dc = Math.hypot(east - cityStyle.range * sin2(b), north - cityStyle.range * cos2(b)) / cityStyle.radius;
        height = mix(height, (_h = island == null ? void 0 : island.level) != null ? _h : height, 1 - smooth(1, 1.08, dc));
        city = 1 - smooth(0.975, 0.99, dc);
        if (dc < 1.1) {
          dry = true;
          sea = false;
        }
      }
      let river = 0, riverBank = 0;
      const riverStyle = style.river;
      if (riverStyle && !sea) {
        const pts = riverStyle.points, [s0, s1] = riverStyle.scratch;
        const nearCity = cityStyle ? smooth(1.05, 1.5, Math.hypot(east - cityStyle.range * sin2(cityStyle.bearing * rad2), north - cityStyle.range * cos2(cityStyle.bearing * rad2)) / cityStyle.radius) : 1;
        let best = Infinity, at = 0, straight = false;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
          const inScratch = i >= s0 && i < s1;
          const w = inScratch ? 0 : riverStyle.wander * nearCity;
          const qx = east + w * (noise(north / 1.3 + 3, east / 1.3 - 1) - 0.5) * 2, qy = north + w * (noise(east / 1.3 - 6, north / 1.3 + 4) - 0.5) * 2;
          const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
          const t = clamp2(((qx - ax) * dx + (qy - ay) * dy) / len2, 0, 1);
          const d = Math.hypot(qx - ax - t * dx, qy - ay - t * dy);
          if (d < best) {
            best = d;
            at = i + t;
            straight = inScratch;
          }
        }
        const half = riverStyle.width / 2 * (straight ? 1 : mix(0.35, 1, smooth(0, s0, at)));
        river = 1 - smooth(half * 0.55, half * 1.05, best);
        riverBank = smooth(half * 0.7, half * 1.05, best) * (1 - smooth(half * 1.2, half * 1.9, best));
        if (river > 0) {
          height -= 0.025 * river;
          dry = true;
        }
      }
      return {
        height,
        snowLift,
        rock,
        bare,
        volcanic,
        ruddy,
        way,
        wayKerb,
        park,
        parkTree,
        parkPath,
        city,
        isleUp,
        inland,
        gully,
        river,
        riverBank,
        row,
        lower,
        col,
        next,
        u,
        v,
        water: sea || regionalHeight <= 0 && !dry,
        tint,
        canopy,
        polarWeight,
        polarColour,
        valley
      };
    };
    if (style.park)
      parkLevel = sampler(0, 0).height;
    if (style.summit) {
      summitTop = sampler(0, 0).height;
      const ridge = style.summit.ridge;
      if (ridge) {
        const b = ridge.bearing * rad2;
        let top = 0;
        for (let along = ridge.join * 0.8; along <= ridge.join * 1.6; along += ridge.join * 0.05)
          for (let across = -3; across <= 3; across += 1)
            top = Math.max(top, sampler(along * sin2(b) + across * cos2(b), along * cos2(b) - across * sin2(b)).height);
        rangeTop = top;
      }
    }
    return sampler;
  }
  var VISTA_ROW_BEND = 0.15;
  var vistaBendNorm = Math.asinh(1 / VISTA_ROW_BEND);
  function terrainShade(maps) {
    const mapWidth2 = maps.width, mapHeight2 = maps.height, elevation = maps.elevation;
    const terrainDegreesPerPixel = 360 / mapWidth2;
    const shade = new Float32Array(elevation.length);
    const stride = 2;
    for (let row = 0; row < mapHeight2; row++) {
      const lat = 90 - (row + 0.5) * terrainDegreesPerPixel;
      const eastScale = Math.max(0.18, cos2(lat * rad2));
      const north = Math.max(0, row - stride) * mapWidth2;
      const south = Math.min(mapHeight2 - 1, row + stride) * mapWidth2;
      for (let col = 0; col < mapWidth2; col++) {
        const i = row * mapWidth2 + col;
        const height = elevation[i];
        if (height < 0) {
          shade[i] = 1;
          continue;
        }
        const lon = (col + 0.5) * terrainDegreesPerPixel - 180;
        const east = row * mapWidth2 + (col + stride) % mapWidth2;
        const west = row * mapWidth2 + (col + mapWidth2 - stride) % mapWidth2;
        const dx = (Math.max(0, elevation[east]) - Math.max(0, elevation[west])) / (1550 * eastScale);
        const dy = (Math.max(0, elevation[north + col]) - Math.max(0, elevation[south + col])) / 1550;
        const divide = smooth(113, 123, lon) * (1 - smooth(171, 178, lon)) * smooth(-35, -28, lat) * (1 - smooth(31, 38, lat));
        const contrast = (0.6 * dx - 0.59 * dy) / Math.hypot(1, dx, dy);
        shade[i] = clamp2(1 + contrast * (0.55 + 0.5 * divide), 0.42, 1.52);
      }
    }
    return shade;
  }
  function buildFarRing(key, maps, { width = 2048, height = 96 } = {}) {
    var _a2, _b2, _c2;
    const style = surfaceTerrainStyles[key];
    const ring = style == null ? void 0 : style.farRing;
    if (!ring)
      return null;
    const sampler = makeTerrainSampler(key, maps);
    const eye = sampler(0, 0).height + eyeAboveGroundKm(key);
    const reach = (_a2 = style.maxDistance) != null ? _a2 : 545;
    const curvature = (_b2 = style.curvature) != null ? _b2 : 1;
    const slope = (0 - eye - curvature * reach * reach / (2 * moonRadius)) / reach;
    const capZ = slope / Math.hypot(1, slope);
    const { lat, lon } = sites[key];
    const p1 = lat * rad2, l1 = lon * rad2;
    const data = new Uint8Array(width * height * 4);
    for (let j = 0; j < height; j++) {
      const v = (j + 0.5) / height;
      const d = (ring.from + (ring.to - ring.from) * v * v) / moonRadius;
      for (let i = 0; i < width; i++) {
        const bearing = (i + 0.5) / width * 360;
        const b = (bearing - ((_c2 = ring.rotate) != null ? _c2 : 0)) * rad2;
        const p2 = Math.asin(sin2(p1) * cos2(d) + cos2(p1) * sin2(d) * cos2(b));
        const l2 = l1 + Math.atan2(sin2(b) * sin2(d) * cos2(p1), cos2(d) - sin2(p1) * sin2(p2));
        const latitude = p2 / rad2, longitude = l2 / rad2;
        const x = wrap(longitude / 360 + 0.5, 1) * maps.width - 0.5;
        const y = clamp2((0.5 - latitude / 180) * maps.height - 0.5, 0, maps.height - 1);
        const c0 = wrap(Math.floor(x), maps.width), c1 = (c0 + 1) % maps.width;
        const r0 = Math.floor(y) * maps.width, r1 = Math.min(maps.height - 1, Math.floor(y) + 1) * maps.width;
        const fu = x - Math.floor(x), fv = y - Math.floor(y);
        const blend = (values, stride, c) => mix(mix(values[(r0 + c0) * stride + c], values[(r0 + c1) * stride + c], fu), mix(values[(r1 + c0) * stride + c], values[(r1 + c1) * stride + c], fu), fv);
        const water = blend(maps.elevation, 1, 0) <= 0;
        let colour = [0, 1, 2].map((c) => blend(maps.colors, 4, c));
        if (ring.tint && !water) {
          const { from: b0, to: b1, edge, colour: rust, amount } = ring.tint;
          const inside = smooth(b0 - edge, b0, bearing) * (1 - smooth(b1, b1 + edge, bearing));
          colour = colour.map((c, k) => mix(c, rust[k], inside * amount));
        }
        const o = (j * width + i) * 4;
        data[o] = colour[0];
        data[o + 1] = colour[1];
        data[o + 2] = colour[2];
        data[o + 3] = water ? 255 : 0;
      }
    }
    return { width, height, data, capZ };
  }
  var volcanoProfiles = /* @__PURE__ */ new WeakMap();
  function cachedVolcanoProfile(volcano) {
    let profile = volcanoProfiles.get(volcano);
    if (!profile)
      volcanoProfiles.set(volcano, profile = volcanoProfile(volcano));
    return profile;
  }
  function volcanoProfile(volcano) {
    const { tiers = [], ledge = 0, wall = 1, concave, caldera, calderaDepth } = volcano;
    const warp = (d) => tiers.reduce((w, at) => w - Math.min(Math.max(d - at, 0), ledge) + ledge / wall * Math.min(Math.max(d - at - ledge, 0), wall), d);
    const curve = (w) => Math.pow(Math.max(1 - w, 0), concave);
    const ws = [caldera, 1, ...tiers.flatMap((at) => [warp(at), warp(at + ledge + wall)])].filter((w) => w >= caldera && w <= 1).sort((a, b) => a - b);
    const knots = ws.filter((w, i) => i === 0 || w - ws[i - 1] > 1e-6).map((w) => [w, curve(w)]);
    const flank = (w) => {
      for (let i = 1; i < knots.length; i++)
        if (w <= knots[i][0]) {
          const [w0, h0] = knots[i - 1], [w1, h1] = knots[i];
          return h0 + (h1 - h0) * (w - w0) / Math.max(w1 - w0, 1e-9);
        }
      return 0;
    };
    const shape = (d) => {
      const w = warp(d);
      return w > caldera ? flank(w) : curve(caldera) - calderaDepth * (1 - (w / caldera) ** 2);
    };
    return { warp, knots, shape };
  }

  // js/oikoumene/gl/vista-pack.js
  var VISTA_BAND_ROWS = 100;
  function packVista({ columns, rows, depths, colors, normals, material }) {
    const count = columns * rows;
    const color = new Uint8Array(count * 4);
    const normal = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let channel = 0; channel < 3; channel++) {
        color[4 * i + channel] = colors[3 * i + channel];
        normal[4 * i + channel] = normals[3 * i + channel] + 128;
      }
      color[4 * i + 3] = material[i];
      normal[4 * i + 3] = 255;
    }
    return { depth: Float32Array.from(depths), color, normal };
  }

  // js/oikoumene/gl/surface.js
  var HEILIGENSCHEIN = 0.8;
  var HEILIGENSCHEIN_WIDTH = 1.4;
  var GLORY_SPACING = [2.35, 2, 1.65];
  var GLORY_FADE = 3.2;
  var GLORY_REACH = 11;
  var GLORY_STRENGTH = 0.8;
  var STORM_SPIN = 0.03;
  var STORM_SPIN_WIDTH = 0.15;
  var CHURN_PERIOD = 30;
  var CENTRAL_SPIN_BOOST = 1.6;
  var EDDY_CELLS = 30;
  var EDDY_TEXELS = 5;
  var EDDY_PERIOD = 24;
  var WISP_FREQUENCIES = [0.75, 1.5, 3];
  var WISP_GAIN = 0.22;
  var WISP_PERIOD = 14;
  var CLOCK_WRAP = 3360;
  var GLITTER_PERIOD = 20;
  var RELIEF = 2.5;
  var TERMINATOR_REACH = 0.2;
  var GRAZING_WARMTH = [1.22, 0.86, 0.66];
  var SHADOW_LENGTH = 0.12;
  var SHADOW_STEPS = 10;
  var SHADOW_DARKNESS = 0.85;
  var FLASH_DEPTHS = [12, 6, 0.1];
  var FLASH_RADII = [24, 16, 0];
  var FLASH_COLOUR = [0.62, 0.72, 1.15];
  var FLASH_GAIN = 4;
  var FLASH_MAX_SLANT = 1.4;
  var FLASH_MAX_SHIFT = 0.06;
  var BOLT_WIDTH = 35e-4;
  var BOLT_GLOW = 6;
  var BOLT_BRANCHES = 4;
  var BOLT_GAIN = 1.6;
  var CANOPY_BAKE_SIZE = 2048;
  var CANOPY_NEAR_M = 1;
  var CANOPY_NEAR_HALF = 1024;
  var CANOPY_FAR_M = 6;
  var CANOPY_FAR_HALF = 6144;
  var CANOPY_BAKE_TOP = 64;
  var ALSOS_HAZE = 0.05;
  var ALSOS_BLUE_HAZE = 0.25;
  var RIM_CLOUDS = surfaceTerrainStyles.rim.clouds;
  var RIM_PLUME = surfaceTerrainStyles.rim.plume;
  var TERA = surfaceTerrainStyles.far.volcano;
  var TERA_PROFILE = volcanoProfile(TERA);
  var TERA_TOWERS = surfaceTerrainStyles.far.towers.map(([bearing, range2, height, half, stages, lantern]) => [range2 * Math.sin(bearing * Math.PI / 180), range2 * Math.cos(bearing * Math.PI / 180), height, half, stages, lantern]);
  var TERA_VENTS = (() => {
    const { shape } = TERA_PROFILE;
    const b = TERA.bearing * Math.PI / 180;
    const centre = [TERA.range * Math.sin(b), TERA.range * Math.cos(b)];
    const toEye = Math.atan2(-centre[0], -centre[1]);
    let seed = 7;
    const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const vents = [];
    while (vents.length < 10) {
      const d = 0.18 + 0.5 * next(), turn = (next() - 0.5) * 2.2;
      if (TERA.tiers.some((at) => d > at - 0.01 && d < at + TERA.ledge + TERA.wall + 0.01))
        continue;
      const angle = toEye + turn, r = d * TERA.radius;
      vents.push([
        centre[0] + r * Math.sin(angle),
        centre[1] + r * Math.cos(angle),
        -(TOWER.floorKm + EYE_KM) + TERA.height * shape(d),
        next()
      ]);
    }
    return vents;
  })();
  var MIST_SOFT_KM = 0.06;
  var STORM_WALL = [1, 0.55, 0.45, 0.55, 0.45, 0.55, 0.45, 0.5, 0.45, 0.45];
  var FLOW_WIDTH = 144;
  var FLOW_HEIGHT = 73;
  function packCloud({ width, height, color, lightningMaps, lightningWidth = width, lightningHeight = height }) {
    const count = width * height, lightningCount = lightningWidth * lightningHeight;
    const colour = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let channel = 0; channel < 3; channel++)
        colour[4 * i + channel] = color[3 * i + channel];
      colour[4 * i + 3] = 255;
    }
    const lightning = lightningMaps.map((map) => {
      const packed = new Uint8Array(lightningCount * 4);
      for (let i = 0; i < lightningCount; i++) {
        for (let channel = 0; channel < 3; channel++)
          packed[4 * i + channel] = map[3 * i + channel];
      }
      return packed;
    });
    return { width, height, color: colour, lightningWidth, lightningHeight, lightning };
  }
  function flattenLightning(table) {
    const flat = new Float32Array(30);
    table.forEach((row, variant) => row.forEach((value, owner) => {
      flat[variant * 10 + owner] = value;
    }));
    return flat;
  }
  var VISTA_TEXEL_GLSL = `
ivec2 vistaTexel(vec3 r) {
  float s = fract(atan(r.x, r.y) / 6.283185307179586);
  int column = clamp(int(floor(s * float(uVistaSize.x))), 0, uVistaSize.x - 1);
  // Rows bunched near the horizon (sim/terrain.js vistaRowCoord).
  float g = asinh(r.z / ${VISTA_ROW_BEND.toFixed(4)}) / ${Math.asinh(1 / VISTA_ROW_BEND).toFixed(6)};
  int row = clamp(int(floor((g + 1.) * uVistaRowScale + .5)), 0, uVistaSize.y - 1);
  return ivec2(column, row);
}`;
  var AURORA_GLSL = TUBE_ROSE.map((value) => value.toFixed(3)).join(", ");
  var vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`;
  var _a, _b, _c, _d, _e;
  var fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

const float TAU = 6.283185307179586;
const float PI = 3.141592653589793;
const float AMBIENT = .065;
const int FLOW_W = ${FLOW_WIDTH};
const int FLOW_H = ${FLOW_HEIGHT};

// Always 1: loop counts are multiplied by it so the shader compiler cannot unroll them. Unrolled, the forest's nested
// loops took Direct3D's compiler (ANGLE, on Windows) so long that Firefox and Edge hung on load (2026-11-30).
uniform int uOne;
uniform vec2 uResolution;
uniform float uPixel, uPlane;
uniform vec3 uForward, uRight, uUp;
uniform vec3 uSun, uGiant;
uniform vec3 uPrime, uEast, uNorth;
uniform float uCloudRotation, uWeatherPhase, uChurnSeconds;
uniform float uSize, uGiantLimit, uExactLimb;
// The moon's shadow on the giant (2026-12-09; docs/design-plans/2026-11-28-oikoumene-observatory.md, Later Ideas): the
// moon's centre below the observer (its z, in units of the distance to the giant's centre), the moon's radius in those
// units, and the tangent of the sun's angular radius. Packed in one vector: the fragment uniforms are near the limit.
uniform vec4 uMoonShadow;
uniform float uSunLimit, uSinLimit, uGlareFalloff, uGlareBrightness;
uniform float uDay, uBlush, uCoverage, uFarSkylight, uFloralNight, uSeaHorizon, uFarRingZ;
uniform sampler2D uFarRing;
// Drakon's surface, drawn this frame by the Drakon pass (DRAKON_PASS, below) at this same pixel.
uniform sampler2D uDisc;
// The Alsos's fog (sim/alsos-mist.js): its top (km from the pillar's foot), how much shows (0\u20131).
uniform vec4 uMist;
// The Alsos's season: x the day of the solar year (0\u2013365), y rime on the crowns (0\u20131), z snow lying (0\u20131), w the
// witching days (0\u20131, the five year-end days).
uniform vec4 uSeason;
// The breeze it rolls on: the way it blows (xy, unit, east and north); z the season's blue haze (0\u20131); w the fog's
// character (\u22121 cold to 1 wet).
uniform vec4 uMistWind;
uniform vec3 uSkyColor, uLowColor;
uniform bool uRim, uPolar, uForest, uHasVista, uFarSite;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale;
uniform sampler2D uVistaDepth, uVistaColor, uVistaNormal;
uniform sampler2D uCloudColor;
// The colour map's size, and the lightning maps' (the baked colour is larger than the lightning).
uniform ivec2 uCloudSize, uLightningSize;
uniform sampler2D uLightning0, uLightning1, uLightning2;
uniform sampler2D uFlow;
// Each slot's light by depth layer (deep core, middle, wide): sim/weather.js lightningLayers.
uniform vec3 uLayers[30];
uniform float uFork[30];
// Aurora footprints on the disc: unit local normals of the two footpoints, and the intensity.
uniform vec3 uFoot[2];
uniform float uAuroraI;
// A pulse landing at the foot (gl/aurora.js footFlash): the footprint flares brighter and wider.
uniform float uFootFlash;
const vec3 AURORA_COLOR = vec3(${AURORA_GLSL});

out vec4 fragColor;

// Integer hash and value noise (render-map.md \xA711). Bit-exact with the handoff's integer hash.
float hash(int x, int y) {
  uint v = uint(x) * 374761393u + uint(y) * 668265263u;
  v = (v ^ (v >> 13u)) * 1274126177u;
  return float(v ^ (v >> 16u)) / 4294967296.;
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  return mix(mix(hash(i.x, i.y), hash(i.x + 1, i.y), w.x),
             mix(hash(i.x, i.y + 1), hash(i.x + 1, i.y + 1), w.x), w.y);
}

${VISTA_TEXEL_GLSL}

struct VistaHit { bool hit; float depth; vec3 normal; vec3 color; int material; float valley; };

// Handoff 969-975: hit iff depth > 0.
VistaHit sampleVista(vec3 r) {
  VistaHit h;
  h.hit = false; h.depth = 0.; h.normal = vec3(0., 0., 1.); h.color = vec3(0.); h.material = 0; h.valley = 0.;
  if (!uHasVista || r.z > 1.) return h;
  ivec2 texel = vistaTexel(r);
  h.depth = texelFetch(uVistaDepth, texel, 0).r;
  if (h.depth <= 0.) return h;
  h.hit = true;
  vec4 colour = texelFetch(uVistaColor, texel, 0);
  h.color = colour.rgb;
  // The low three bits are the material (water 1, canopy 2); above them, how far down a valley the hit is (0\u201315).
  int packedMaterial = int(floor(colour.a * 255. + .5));
  h.material = packedMaterial % 8;
  h.valley = float(packedMaterial / 8) / 15.;
  vec3 bytes = floor(texelFetch(uVistaNormal, texel, 0).rgb * 255. + .5);
  h.normal = (bytes - 128.) / 127.;
  return h;
}

// The flash at a point of the lightning maps (texel coordinates, centre offset removed): the light of each depth layer
// (deep, middle, wide) and the fork, summed over the three strike variants, from the nearest texel, wrapping in
// longitude and clamped in latitude.
vec4 flashAt(vec2 at) {
  ivec2 t = ivec2(floor(at + .5));
  t.x = t.x < 0 ? t.x + uLightningSize.x : (t.x >= uLightningSize.x ? t.x - uLightningSize.x : t.x);
  t.y = clamp(t.y, 0, uLightningSize.y - 1);
  vec4 light = vec4(0.);
  for (int variant = 0; variant < (3) * uOne; variant++) {
    vec4 texel = variant == 0 ? texelFetch(uLightning0, t, 0) : (variant == 1 ? texelFetch(uLightning1, t, 0) : texelFetch(uLightning2, t, 0));
    int slot = variant * 10 + clamp(int(floor(texel.r * 255. + .5)), 0, 9);
    light += vec4(uLayers[slot] * texel.g, uFork[slot] * texel.b);
  }
  return light;
}

// The flash, smoothly between texels: the light values of the four nearest texels, interpolated (each texel's owner
// is looked up first, since a storm index cannot be interpolated). The nearest texel alone showed as squares up close.
vec4 flashSmooth(vec2 at) {
  vec2 base = floor(at), f = at - base;
  return mix(mix(flashAt(base), flashAt(base + vec2(1., 0.)), f.x),
             mix(flashAt(base + vec2(0., 1.)), flashAt(base + vec2(1., 1.)), f.x), f.y);
}

// A soft flash: the mean light of six taps on a ring (radius in texels), turned by spin, for one depth layer.
float flashRing(vec2 at, float radius, float spin, int layer) {
  float sum = 0.;
  for (int k = 0; k < (6) * uOne; k++) {
    float angle = spin + float(k) * 1.0471976;
    sum += flashAt(at + radius * vec2(cos(angle), sin(angle)))[layer];
  }
  return sum / 6.;
}

// The cloud map at texel coordinates (texel centres at integer + .5 offsets already removed: x = u\xB7W \u2212 .5), with a cubic
// B-spline, as four bilinear taps (the texture wraps in longitude and clamps in latitude).
vec3 cloudCubic(vec2 at) {
  vec2 base = floor(at);
  vec2 t = at - base;
  vec2 t2 = t * t, t3 = t2 * t;
  vec2 w0 = (1. - 3. * t + 3. * t2 - t3) / 6.;
  vec2 w1 = (4. - 6. * t2 + 3. * t3) / 6.;
  vec2 w2 = (1. + 3. * t + 3. * t2 - 3. * t3) / 6.;
  vec2 w3 = t3 / 6.;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 size = vec2(uCloudSize);
  vec2 p0 = (base + w1 / g0 - .5) / size, p1 = (base + w3 / g1 + 1.5) / size;
  return g0.y * (g0.x * textureLod(uCloudColor, vec2(p0.x, p0.y), 0.).rgb + g1.x * textureLod(uCloudColor, vec2(p1.x, p0.y), 0.).rgb)
       + g1.y * (g0.x * textureLod(uCloudColor, vec2(p0.x, p1.y), 0.).rgb + g1.x * textureLod(uCloudColor, vec2(p1.x, p1.y), 0.).rgb);
}

// The storms (sim/weather.js): eye longitude, latitude, width, height (radians), and turn (+1 / -1).
const vec4 STORM_SHAPE[${storms.length}] = vec4[${storms.length}](${storms.map((e) => `vec4(${[e.x, e.y, e.w, e.h].map((v) => v.toFixed(4)).join(", ")})`).join(", ")});
const float STORM_TURN[${storms.length}] = float[${storms.length}](${storms.map((e) => e.turn.toFixed(1)).join(", ")});
// Each storm's spin relative to STORM_SPIN: wider storms turn more slowly; the central one is boosted.
const float STORM_SPIN_SCALE[${storms.length}] = float[${storms.length}](${storms.map((e, i) => (Math.min(2, STORM_SPIN_WIDTH / e.w) * (i === 0 ? CENTRAL_SPIN_BOOST : 1)).toFixed(4)).join(", ")});
const float STORM_SPIN = ${STORM_SPIN.toFixed(4)};
const float STORM_SPIN_WIDTH = ${STORM_SPIN_WIDTH.toFixed(4)};
const float CHURN_PERIOD = ${CHURN_PERIOD.toFixed(2)};

// A storm's own frame at a point of the map: q as the cloud recipe lays it out (weather.js buildCloudMap), and the
// turning profile (1 at the eye, 0 by its edge). Returns false when the point is outside the storm.
bool stormFrame(int i, float lon, float lat, float latitudeScale, out vec2 q, out float around, out float across, out float profile) {
  vec4 eye = STORM_SHAPE[i];
  around = lon - eye.x;
  around = around > PI ? around - TAU : (around < -PI ? around + TAU : around);
  across = lat - eye.y;
  if (abs(across) > eye.w * 2.3 || abs(around) * latitudeScale > eye.z * 2.) return false;
  q = vec2(around * latitudeScale / eye.z, 0.);
  q.y = across / eye.w + .10 * q.x;
  float r = length(q);
  profile = exp(-r * r * .95) * (1. - smoothstep(.84, 1.88, r));
  return profile > 0.;
}

// Value noise that repeats every period cells in x (so it wraps with the map's longitude). Cell indices are kept
// non-negative before the modulo, which GLSL ES 3.00 leaves undefined for negative operands.
float pnoise(vec2 p, int period) {
  p.x += float(period * 4);
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  int x0 = i.x % period, x1 = (i.x + 1) % period;
  return mix(mix(hash(x0, i.y), hash(x1, i.y), w.x), mix(hash(x0, i.y + 1), hash(x1, i.y + 1), w.x), w.y);
}

const float EDDY_CELLS = ${EDDY_CELLS.toFixed(1)};
const float EDDY_TEXELS = ${EDDY_TEXELS.toFixed(2)};
const float EDDY_PERIOD = ${EDDY_PERIOD.toFixed(2)};
const vec3 WISP_FREQUENCIES = vec3(${WISP_FREQUENCIES.map((f5) => f5.toFixed(3)).join(", ")});
const float WISP_GAIN = ${WISP_GAIN.toFixed(3)};
const float WISP_PERIOD = ${WISP_PERIOD.toFixed(2)};
const float CLOCK_WRAP = ${CLOCK_WRAP.toFixed(2)};
const float GLITTER_PERIOD = ${GLITTER_PERIOD.toFixed(2)};
const float RELIEF = ${RELIEF.toFixed(3)};
const float TERMINATOR_REACH = ${TERMINATOR_REACH.toFixed(4)};
const float SHADOW_LENGTH = ${SHADOW_LENGTH.toFixed(4)};
const int SHADOW_STEPS = ${SHADOW_STEPS};
const float SHADOW_DARKNESS = ${SHADOW_DARKNESS.toFixed(3)};
const vec3 FLASH_DEPTHS = vec3(${FLASH_DEPTHS.map((v) => v.toFixed(3)).join(", ")});
const vec3 FLASH_RADII = vec3(${FLASH_RADII.map((v) => v.toFixed(3)).join(", ")});
const vec3 FLASH_COLOUR = vec3(${FLASH_COLOUR.map((v) => v.toFixed(3)).join(", ")});
const float FLASH_GAIN = ${FLASH_GAIN.toFixed(3)};
const float FLASH_MAX_SLANT = ${FLASH_MAX_SLANT.toFixed(3)};
const float FLASH_MAX_SHIFT = ${FLASH_MAX_SHIFT.toFixed(4)};
const float BOLT_WIDTH = ${BOLT_WIDTH.toFixed(5)};
const float BOLT_GLOW = ${BOLT_GLOW.toFixed(2)};
const int BOLT_BRANCHES = ${BOLT_BRANCHES};
const float BOLT_GAIN = ${BOLT_GAIN.toFixed(3)};
// Each slot's bolt brightness and shape seed (variant * 10 + storm), and whether any bolt is lit.
uniform vec2 uBolt[30];
uniform float uBolting;
uniform float uFlashing;
const vec3 GRAZING_WARMTH = vec3(${GRAZING_WARMTH.map((v) => v.toFixed(3)).join(", ")});
const float STORM_WALL[${storms.length}] = float[${storms.length}](${STORM_WALL.map((v) => v.toFixed(3)).join(", ")});

// A swirl field's stream function at map point m (0\u20131 across, 0\u20131 up), for time slice k: two octaves.
float eddyStream(vec2 m, float k) {
  // The slice wraps with the clock (CLOCK_WRAP is a whole number of slices), so the last slice cross-dissolves into
  // the first and the wrap is never seen.
  vec2 p = vec2(m.x * EDDY_CELLS, m.y * EDDY_CELLS * 2.) + vec2(0., 977. * mod(k, CLOCK_WRAP / EDDY_PERIOD));
  int period = int(EDDY_CELLS);
  return pnoise(p, period) + .5 * pnoise(p * 2. + vec2(0., 31.), period * 2);
}

// The band eddies' nudge (colour-map texels) at a point of the map: the curl of the stream function, so the flow swirls
// without bunching, cross-dissolved between time slices so it changes without ever winding up.
vec2 bandEddies(vec2 at) {
  vec2 size = vec2(uCloudSize);
  vec2 m = (at + .5) / size;
  float slice = uChurnSeconds / EDDY_PERIOD;
  float k = floor(slice), blend = smoothstep(0., 1., slice - k);
  // A small step, .04 of a cell each way (cells are twice as wide as tall).
  vec2 e = vec2(.04 / EDDY_CELLS, .04 / (EDDY_CELLS * 2.));
  vec2 curl = vec2(0.);
  for (int j = 0; j < (2) * uOne; j++) {
    float kj = k + float(j);
    float dx = eddyStream(m + vec2(e.x, 0.), kj) - eddyStream(m - vec2(e.x, 0.), kj);
    float dy = eddyStream(m + vec2(0., e.y), kj) - eddyStream(m - vec2(0., e.y), kj);
    // The curl in texel space: a cell spans twice as many texels across as up, so the across slope counts half.
    curl += (j == 0 ? 1. - blend : blend) * vec2(dy, -.5 * dx) / (2. * .04);
  }
  // Scaled from the baked size, so the nudge is the same on the map whatever its resolution.
  return curl * EDDY_TEXELS * size.x / 2880.;
}

// The wisps' brightness swing (about -1..1, 0 where none show) at a point of the map, streaked along direction
// (unit, colour-map texels) by averaging noise along it; each octave weighted by how far above the pixel scale it is.
float wisps(vec2 at, vec2 direction, float texelsPerPixel) {
  float total = 0.;
  float slice = uChurnSeconds / WISP_PERIOD;
  float k = floor(slice), blend = smoothstep(0., 1., slice - k);
  for (int o = 0; o < (3) * uOne; o++) {
    float f = WISP_FREQUENCIES[o];
    float shown = 1. - smoothstep(.2, .5, f * texelsPerPixel);
    if (shown <= 0.) continue;
    int period = int(float(uCloudSize.x) * f + .5);
    float sum = 0.;
    for (int j = 0; j < (2) * uOne; j++) {
      float acc = 0.;
      for (int t = -2; t <= (2) * uOne; t++) {
        vec2 p = (at + direction * (float(t) * .9 / f)) * f + vec2(0., 613. * mod(k + float(j), CLOCK_WRAP / WISP_PERIOD) + 97. * float(o));
        acc += pnoise(p, period);
      }
      sum += (j == 0 ? 1. - blend : blend) * (acc / 5. - .5);
    }
    // Averaging five taps narrows the noise's spread, so it is scaled back up; finer octaves are fainter.
    total += shown * sum * 2.6 / (1. + float(o) * .6);
  }
  return total;
}

// The storms' turning at a point of the map (texel coordinates): the displacement (texels) of the two copies of the
// turn (xy, zw), and in weight the share of the first copy. Every storm at a point uses one reset phase there (a blend
// of the nearby storms' own offsets, weighted by their profiles), so the cross-fade weight is smooth across the map
// and each copy jumps only where its weight is 0: no seams where storms overlap, no visible resets.
vec4 churn(vec2 at, out float weight, out float stormy, out float eyeHeight) {
  float lon = (at.x + .5) / float(uCloudSize.x) * TAU - PI;
  float lat = (at.y + .5) / float(uCloudSize.y) * PI - .5 * PI;
  float latitudeScale = max(.24, cos(lat));
  vec2 q;
  float around, across, profile;
  float total = 0., offset = 0.;
  for (int i = 0; i < (${storms.length}) * uOne; i++) {
    if (!stormFrame(i, lon, lat, latitudeScale, q, around, across, profile)) continue;
    total += profile;
    offset += profile * fract(.37 * float(i));
  }
  weight = 1.;
  stormy = total;
  eyeHeight = 0.;
  if (total <= 0.) return vec4(0.);
  float phase = fract(uChurnSeconds / CHURN_PERIOD + offset / total);
  weight = 1. - abs(2. * phase - 1.);
  vec2 times = CHURN_PERIOD * (vec2(phase, fract(phase + .5)) - .5);
  vec4 shift = vec4(0.);
  for (int i = 0; i < (${storms.length}) * uOne; i++) {
    if (!stormFrame(i, lon, lat, latitudeScale, q, around, across, profile)) continue;
    vec4 eye = STORM_SHAPE[i];
    // The eye's pit and the wall around it (height, about -1..1, before STORM_WALL).
    float r = length(q);
    eyeHeight += STORM_WALL[i] * (exp(-pow((r - .42) / .16, 2.)) - .9 * exp(-pow(r / .2, 2.)));
    float spin = STORM_TURN[i] * STORM_SPIN * STORM_SPIN_SCALE[i] * profile;
    for (int k = 0; k < (2) * uOne; k++) {
      float angle = spin * times[k];
      float c = cos(angle), s = sin(angle);
      vec2 turned = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
      vec2 moved = vec2(turned.x * eye.z / latitudeScale - around, (turned.y - .10 * turned.x) * eye.w - across);
      vec2 texels = moved * vec2(float(uCloudSize.x) / TAU, float(uCloudSize.y) / PI);
      if (k == 0) shift.xy += texels; else shift.zw += texels;
    }
  }
  return shift;
}

// Handoff 747-794. n is the outward surface normal (local ENU), limb is 0 at disc centre, 1 at the limb.
// A jagged offset along a bolt: piecewise-linear random steps at four scales (lightning is zig-zag, not smooth).
float boltHash(float n) { return fract(sin(n * 127.1) * 43758.5453) - .5; }
float zigzag(float x, float seed) {
  float total = 0., frequency = 14., amplitude = .045;
  for (int o = 0; o < (4) * uOne; o++) {
    float cell = floor(x * frequency), f = x * frequency - cell;
    total += amplitude * mix(boltHash(cell + seed * 13.1 + float(o) * 71.), boltHash(cell + 1. + seed * 13.1 + float(o) * 71.), f);
    frequency *= 2.6;
    amplitude *= .42;
  }
  return total;
}

// The light of one bolt at a point of its storm's frame (along, across: the strike arc's own axes), given the size of a
// pixel in storm units: a white-hot channel at least about a pixel wide (dimmer if it would be thinner) in a glowing
// sheath, with branches splitting off and tapering.
float boltLight(vec2 p, float seed, float pixel, int storm, int variant) {
  float width = max(BOLT_WIDTH, .7 * pixel);
  float dim = min(1., BOLT_WIDTH / (.7 * pixel) + .25);
  float light = 0.;
  // The main channel: along .34\u20131.12 of the storm's radius, on the bake's fork path plus the zig-zag.
  if (p.x > .3 && p.x < 1.16) {
    float path = .075 * sin(25. * p.x + float(storm) + float(variant)) + .024 * sin(68. * p.x) + zigzag(p.x, seed);
    float d = abs(p.y - path);
    float ends = smoothstep(.3, .38, p.x) * (1. - smoothstep(1.06, 1.16, p.x));
    light += ends * (smoothstep(width, 0., d) + .35 * exp(-d / (BOLT_GLOW * width)));
  }
  // Branches: from a random point on the channel, off to one side at a slant, tapering.
  for (int b = 0; b < (BOLT_BRANCHES) * uOne; b++) {
    float fb = float(b);
    float start = .42 + .55 * (boltHash(seed + fb * 3.7) + .5);
    float startPath = .075 * sin(25. * start + float(storm) + float(variant)) + .024 * sin(68. * start) + zigzag(start, seed);
    float side = boltHash(seed * 1.3 + fb * 5.1) < 0. ? -1. : 1.;
    float slant = side * (.5 + .5 * (boltHash(seed + fb * 9.3) + .5));
    float reach = .12 + .2 * (boltHash(seed * 2.1 + fb) + .5);
    vec2 dir = normalize(vec2(1., slant));
    vec2 rel = p - vec2(start, startPath);
    float t = dot(rel, dir);
    if (t < 0. || t > reach) continue;
    float off = dot(rel, vec2(-dir.y, dir.x)) - zigzag(t * 2.3 + start, seed + fb * 17.);
    float taper = 1. - t / reach;
    float w = width * (.4 + .6 * taper);
    light += taper * (smoothstep(w, 0., abs(off)) + .3 * exp(-abs(off) / (BOLT_GLOW * w)));
  }
  return light * dim;
}

// Every lit bolt at a point of the lightning maps (texel coordinates), given a pixel's size in lightning texels.
float bolts(vec2 at, float pixelTexels) {
  float lon = (at.x + .5) / float(uLightningSize.x) * TAU - PI;
  float lat = (at.y + .5) / float(uLightningSize.y) * PI - .5 * PI;
  float latitudeScale = max(.24, cos(lat));
  float total = 0.;
  for (int i = 0; i < (${storms.length}) * uOne; i++) {
    vec2 q;
    float around, across, profile;
    bool inside = false;
    for (int variant = 0; variant < (3) * uOne; variant++) {
      vec2 slot = uBolt[variant * 10 + i];
      float lit = slot.x;
      if (lit <= 0.) continue;
      if (!inside) {
        if (!stormFrame(i, lon, lat, latitudeScale, q, around, across, profile)) break;
        inside = true;
      }
      float angle = .75 + float(i) * 2.293 + float(variant) * 2.1;
      vec2 axes = vec2(cos(angle), sin(angle));
      vec2 p = vec2(dot(q, axes), q.y * axes.x - q.x * axes.y);
      // A pixel in storm units: lightning texels are \u03C0 / H of latitude; the storm's unit is its width (radians).
      float pixel = pixelTexels * PI / float(uLightningSize.y) / STORM_SHAPE[i].z;
      total += lit * boltLight(p, slot.y, pixel, i, variant);
    }
  }
  return total;
}

// How much of the sun's disc a point of the giant's surface (unit normal n) sees past the moon: 1 in the open, 0 in
// the umbra, between in the penumbra. The point and the moon's centre in units of the distance to the giant's centre.
float moonSunlight(vec3 n) {
  vec3 point = uGiant + n * uSize;
  vec3 away = -uSun;
  vec3 v = point - vec3(0., 0., uMoonShadow.x);
  float along = dot(v, away);
  if (along <= 0.) return 1.;
  float off = length(v - away * along);
  float umbra = uMoonShadow.y - along * uMoonShadow.z, penumbra = uMoonShadow.y + along * uMoonShadow.z;
  return smoothstep(umbra, penumbra, off);
}
// The heiligenschein and the glory about the observer's antisolar point (r the view ray; lit the cloud's sunlight past
// the moon: both show on sunlit cloud only). Glory rings scale with wavelength (blue rings nearest, red outermost),
// fading outward over several degrees.
vec3 backscatter(vec3 rgb, vec3 r, float lit) {
  float theta = acos(clamp(-dot(r, uSun), -1., 1.)) * ${(180 / Math.PI).toFixed(4)};
  if (theta > ${GLORY_REACH.toFixed(1)} || lit <= 0.) return rgb;
  float surge = 1. + ${HEILIGENSCHEIN.toFixed(3)} * exp(-theta / ${HEILIGENSCHEIN_WIDTH.toFixed(3)}) * min(1., lit * 2.);
  vec3 spacing = vec3(${GLORY_SPACING.map((v) => v.toFixed(3)).join(", ")});
  vec3 rings = .5 + .5 * cos(6.2832 * theta / spacing);
  float envelope = exp(-theta / ${GLORY_FADE.toFixed(3)}) * smoothstep(${GLORY_REACH.toFixed(1)}, ${(GLORY_REACH * 0.6).toFixed(1)}, theta);
  return rgb * surge + rings * envelope * ${GLORY_STRENGTH.toFixed(3)} * min(1., lit * 2.) * .7;
}
// texelsPerPixel: how many colour-map texels one screen pixel spans here (for the wisps).
vec3 drakonSurface(vec3 n, float limb, float texelsPerPixel, vec3 r) {
#ifdef LAB_NO_DRAKON
  return vec3(.5);
#endif
  float latitude = asin(clamp(dot(n, uNorth), -1., 1.));
  float longitude = atan(dot(n, uEast), dot(n, uPrime));
  float u = fract((longitude + uCloudRotation) / TAU + .5);
  float v = latitude / PI + .5;

  // Flow: node-aligned bilinear over the 144\xD773 grid (handoff 756\u2013763).
  float fxGrid = u * float(FLOW_W), fyGrid = v * float(FLOW_H - 1);
  int col = min(int(floor(fxGrid)), FLOW_W - 1);
  int row = min(int(floor(fyGrid)), FLOW_H - 1);
  int nextCol = (col + 1) % FLOW_W;
  int nextRow = min(row + 1, FLOW_H - 1);
  float du = fxGrid - float(col), dv = fyGrid - float(row);
  vec2 fa = texelFetch(uFlow, ivec2(col, row), 0).xy;
  vec2 fb = texelFetch(uFlow, ivec2(nextCol, row), 0).xy;
  vec2 fc = texelFetch(uFlow, ivec2(col, nextRow), 0).xy;
  vec2 fd = texelFetch(uFlow, ivec2(nextCol, nextRow), 0).xy;
  vec2 flow = mix(mix(fa, fb, du), mix(fc, fd, du), dv);
  float drift = flow.x, lift = flow.y;

  // Cloud colour coordinates in texels, wrapping in s, clamped in t (handoff 764\u2013770, texel-centre convention).
  float x = fract(u + drift / TAU) * float(uCloudSize.x) - .5;
  float y = clamp((v + lift / PI) * float(uCloudSize.y) - .5, 0., float(uCloudSize.y - 1));
  // Smooth cubic (B-spline) reconstruction of the cloud map: Drakon is often magnified two or three times on screen,
  // where bilinear filtering turned the map's fine grain into a dotty lattice.
  float churnWeight, stormy, eyeHeight;
  vec4 shift = churn(vec2(x, y), churnWeight, stormy, eyeHeight);
  // The band eddies, away from the storms' own turning.
  shift += bandEddies(vec2(x, y)).xyxy * (1. - smoothstep(.05, .5, stormy));
  vec3 cloud = mix(cloudCubic(vec2(x, y) + shift.zw), cloudCubic(vec2(x, y) + shift.xy), churnWeight);
  // Downstream tap: three lightning-map (runtime-size) texels along the drift, sampled smoothly (handoff 784 took the
  // nearest colour texel; the baked colour map is larger, so the step is scaled to keep the same distance).
  float sgn = drift > 0. ? 1. : (drift < 0. ? -1. : 0.);
  float stride = 3. * float(uCloudSize.x) / float(uLightningSize.x);
  vec2 down = vec2(x + stride * sgn, y) + .5;
  vec3 downstream = mix(textureLod(uCloudColor, (down + shift.zw) / vec2(uCloudSize), 0.).rgb,
                        textureLod(uCloudColor, (down + shift.xy) / vec2(uCloudSize), 0.).rgb, churnWeight);
  float mixing = min(.14, 2. * abs(drift) + 2. * abs(lift));
  vec3 rgb = mix(cloud, downstream, mixing);

  // The brightness over a 3 \xD7 3 patch around where the cloud was read: its slope (for the relief) and its structure
  // tensor (for the wisps' direction). The patch is spaced at least two texels and at least the pixel's own footprint,
  // so the relief never embosses detail finer than a pixel (that read as wiggly fringes along every band edge).
  // Read through both copies of the storms' turning and blended like the colour: taking only the stronger copy jumped
  // where the two are half and half, a seam that swept across the disc as the cross-fade ran.
  vec2 atA = vec2(x, y) + shift.xy, atB = vec2(x, y) + shift.zw;
  float spacing = clamp(1.5 * texelsPerPixel, 2., 16.);
  vec2 size = vec2(uCloudSize);
  vec3 luma = vec3(.3, .59, .11);
  float L[9];
  for (int j = 0; j < (3) * uOne; j++)
    for (int i = 0; i < (3) * uOne; i++)
    {
      vec2 offset = .5 + spacing * vec2(float(i - 1), float(j - 1));
      L[j * 3 + i] = dot(mix(textureLod(uCloudColor, (atB + offset) / size, 0.).rgb, textureLod(uCloudColor, (atA + offset) / size, 0.).rgb, churnWeight), luma);
    }
  vec3 tensor = vec3(0.);
  vec2 slope = vec2(0.);
  for (int j = 0; j < (2) * uOne; j++)
    for (int i = 0; i < (2) * uOne; i++) {
      int c = j * 3 + i;
      float gx = .5 * (L[c + 1] - L[c] + L[c + 4] - L[c + 3]);
      float gy = .5 * (L[c + 3] - L[c] + L[c + 4] - L[c + 1]);
      tensor += vec3(gx * gx, gy * gy, gx * gy);
      slope += .25 * vec2(gx, gy);
    }

  // Wisps, streaked along the clouds' direction here. The direction comes from the structure tensor: it keeps the
  // orientation without the sign, so it stays smooth across bright and dark ridges (a plain gradient flips there and
  // left a seam along every ridge). Where the patch is flat it leans east\u2013west, along the bands.
  float swing = 0.;
  if (texelsPerPixel * WISP_FREQUENCIES.x < .5) {
    vec2 doubled = vec2(tensor.x - tensor.y, 2. * tensor.z) + vec2(-.0004, 0.);
    float gradientAngle = .5 * atan(doubled.y, doubled.x);
    vec2 streak = vec2(-sin(gradientAngle), cos(gradientAngle));
    // Each copy's wisps, blended; a copy with almost no weight is skipped (the wisps are the costly part).
    if (churnWeight > .02) swing += churnWeight * wisps(atA, streak, texelsPerPixel);
    if (churnWeight < .98) swing += (1. - churnWeight) * wisps(atB, streak, texelsPerPixel);
    rgb *= 1. + WISP_GAIN * swing;
  }

  // Height and light. The local east and north on the disc (the map's +x and +y).
  vec3 eastward = normalize(cross(uNorth, n) + 1e-6 * uEast);
  vec3 northward = cross(n, eastward);
  // The slope per unit of arc (giant radii): a texel step (2 texels apart, so halved above) is 2\u03C0/W of longitude, shrunk
  // by cos(latitude), and \u03C0/H of latitude.
  float arcEast = TAU / size.x * max(cos(latitude), .08);
  float arcNorth = PI / size.y;
  vec2 tilt = RELIEF * vec2(slope.x / arcEast, slope.y / arcNorth) * (.008 / spacing);
  // Kept to a modest lean, so steep band edges emboss rather than turn to glossy ridges.
  tilt *= min(1., .3 / max(length(tilt), 1e-5));
  vec3 bumped = normalize(n - tilt.x * eastward - tilt.y * northward);
  // How high the cloud stands here, about 0 (deep lane) to 1 (tall top): brightness, the storms' eyes and walls, and
  // a little of the wisps when they show.
  float centre = L[4];
  float height = clamp(smoothstep(.22, .78, centre) + .35 * eyeHeight + .25 * swing, 0., 1.);
  float sunUp = dot(n, uSun);
  // The flat sphere's sunlight, tilted by the relief and shifted by the height: tall tops reach past the terminator,
  // deep lanes fall short of it.
  float lit = max(0., dot(bumped, uSun) + TERMINATOR_REACH * (2. * height - 1.));
  // The moon's own shadow on the clouds: an umbra about 8\xB0 across from here, a soft penumbra round it.
  float moonLit = moonSunlight(n);
  lit *= moonLit;

  // Shadows from taller cloud toward the sun, only where the light is low (near the terminator) and something is lit.
#ifdef LAB_NO_CLOUD_SHADOWS
  if (false) {
#else
  if (lit > 0. && sunUp < .3) {
#endif
    vec2 sunFlat = vec2(dot(uSun, eastward), dot(uSun, northward));
    float across = max(length(sunFlat), 1e-3);
    vec2 toward = sunFlat / across;
    float rise = sunUp / across;
    float tall = .5 * TERMINATOR_REACH * TERMINATOR_REACH;
    float start = tall * height;
    float shade = 0.;
    for (int k = 0; k < (SHADOW_STEPS) * uOne; k++) {
      // Steps bunched toward the point, where nearby tops cast the sharpest shadows.
      float arc = SHADOW_LENGTH * pow((float(k) + 1.) / float(SHADOW_STEPS), 1.5);
      vec2 reach = arc * vec2(toward.x / arcEast, toward.y / arcNorth);
      float there = smoothstep(.22, .78, dot(mix(textureLod(uCloudColor, (atB + reach + .5) / size, 0.).rgb,
                                                 textureLod(uCloudColor, (atA + reach + .5) / size, 0.).rgb, churnWeight), luma));
      float ray = start + arc * rise + .5 * arc * arc;
      shade = max(shade, smoothstep(0., .25 * tall, tall * there - ray));
    }
    // Fade the shadows in toward the terminator, so the day side is untouched.
    lit *= 1. - SHADOW_DARKNESS * shade * (1. - smoothstep(.15, .3, sunUp));
  }
  float sunlit = max(0., sunUp) * moonLit;
  // Low light on the tops near the terminator turns warm.
  float grazing = (1. - smoothstep(0., .22, sunUp + TERMINATOR_REACH)) * smoothstep(0., .02, lit);
  vec3 lighting = AMBIENT + (1.025 - AMBIENT) * pow(lit, .69) * mix(vec3(1.), GRAZING_WARMTH, grazing);
  float edge = .29 * limb * limb * limb * limb * sunlit;
  rgb *= lighting;

  rgb.r = mix(rgb.r, .63, edge);
  rgb.g = mix(rgb.g, .32, edge);
  rgb.b = mix(rgb.b, .81, edge);
  // Round the point opposite the sun from the observer (on sunlit cloud only): the heiligenschein, a brightening of
  // the clouds toward it, and the glory, coloured rings about it. At night that point lies inside the moon's shadow,
  // so they show only when it is near the shadow's rim (evening and morning): a Brocken spectre on the giant.
  rgb = backscatter(rgb, r, lit);

  // Lightning (only while a flash is lit anywhere). Its position follows the clouds: the storms' turning (both copies
  // blended, so it never jumps), the eddies and the drift.
#ifdef LAB_NO_LIGHTNING
  if (false) {
#else
  if (uFlashing > 0.) {
#endif
    vec2 lightningScale = vec2(uLightningSize) / vec2(uCloudSize);
    vec2 base = vec2(fract(u + drift / TAU) * float(uLightningSize.x) - .5,
                     clamp((v + lift / PI) * float(uLightningSize.y) - .5, 0., float(uLightningSize.y - 1)))
              + mix(shift.zw, shift.xy, churnWeight) * lightningScale;
    // Parallax: a light at depth d below the tops shows displaced along the line of sight's slant, in lightning texels.
    vec2 slantFlat = vec2(dot(r, eastward), dot(r, northward));
    vec2 slant = slantFlat / max(-dot(r, n), .3);
    slant *= min(1., FLASH_MAX_SLANT / max(length(slant), 1e-5));
    float tall = .5 * TERMINATOR_REACH * TERMINATOR_REACH;
    vec2 arcPerTexel = vec2(TAU / float(uLightningSize.x) * max(cos(latitude), .08), PI / float(uLightningSize.y));
    // Each layer's displacement (lightning texels), softly capped at FLASH_MAX_SHIFT of arc.
    vec2 arcShift = tall * slant;
    float arcLength = length(arcShift);
    vec3 shifts = arcLength * FLASH_DEPTHS;
    shifts = FLASH_MAX_SHIFT * shifts / (shifts + FLASH_MAX_SHIFT) / max(arcLength, 1e-6);
    vec2 deepAt = base + arcShift * shifts.x / arcPerTexel;
    float deep = .5 * flashRing(deepAt, .55 * FLASH_RADII.x, 0., 0) + .5 * flashRing(deepAt, FLASH_RADII.x, .52, 0);
    vec2 middleAt = base + arcShift * shifts.y / arcPerTexel;
    float middle = .4 * flashSmooth(middleAt).y + .6 * flashRing(middleAt, FLASH_RADII.y, .26, 1);
    vec2 topAt = base + arcShift * shifts.z / arcPerTexel;
    vec4 top = flashSmooth(topAt);
    // Thin cloud lets the light through; tall tops block the sharp light but their edges catch it (backlit rims).
    float thin = 1. - height;
    float rim = smoothstep(.01, .06, length(slope)) * height;
    vec3 tint = clamp(cloud * 1.8, 0., 1.4);
    vec3 glow = tint * min(1., deep) * .8
              + mix(FLASH_COLOUR, tint, .4) * min(1., middle) * (.35 + .65 * thin)
              + FLASH_COLOUR * min(1., top.z) * (1.2 * pow(thin, 1.2) + rim + .25);
    // The bolts, at the top layer's depth: white-hot, in a sheath of the flash colour, a little muffled under tall tops.
    if (uBolting > 0.) {
      float bolt = bolts(topAt, texelsPerPixel * float(uLightningSize.y) / float(uCloudSize.y));
      glow += mix(FLASH_COLOUR, vec3(1.3), min(1., bolt)) * min(2., bolt) * BOLT_GAIN * (.55 + .45 * thin);
    }
    rgb += FLASH_GAIN * glow;
  }
  return rgb;
}

// The Alsos's old-growth canopy (2026-11-30, docs/design-plans/2026-11-30-alsos-machedatos.md step 4), drawn per pixel
// on the forested ground: packed crowns (a cellular pattern, CROWN_M across), each a dome lit on its sunward side, dark
// gaps between them where loam and moss show, finer leaf clumps on each crown, drifting patches of deep green,
// blue-green and mossy olive, and now and then a pale old crown. Each layer fades into its mean once it is smaller
// than a pixel, so far forest is an even, slightly darkened green rather than speckle.
const float CROWN_M = 14.;
const vec3 FOREST_DEEP = vec3(.12, .26, .13);
const vec3 FOREST_BLUE = vec3(.10, .24, .22);
const vec3 FOREST_OLIVE = vec3(.26, .29, .12);
const vec3 FOREST_OLD = vec3(.42, .44, .30);
const vec3 FOREST_GAP = vec3(.035, .045, .028);
const vec3 FOREST_CONIFER = vec3(.11, .23, .20);
const vec3 FOREST_ASPEN = vec3(.30, .36, .15);
vec3 forestTilt = vec3(0.);
// The night sky's light on the forest, from straight above (step 7): dim, cool blue-green.
const vec3 NIGHT_SKY = vec3(.075, .11, .13);
// The forest floor's glowing moss and the lichen on the crowns' lower sides, by night (step 7): their light, set by
// forestCanopy for the pixel (forestGlow) and added in main where the night is dark enough.
const vec3 MOSS_GLOW = vec3(.43, .60, .565);
const vec3 FOXFIRE = vec3(.42, .72, .62);   // the witching days' foxfire: a cool, soft sea-glass green
const vec3 LICHEN_GLOW = vec3(.435, .365, .57);
vec3 forestGlow = vec3(0.);
// How bare the forest is where the ray met it (0\u20131; forestCanopy): the land's relief shows through more in winter.
float forestBare = 0.;

float forestHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

const float CANOPY_M = 34.;   // the tallest crowns above the forest floor
// The march's depth (m; it was set above the near giant firs, removed 2026-12-10, and kept so the canopy's look holds).
const float MARCH_M = 64.;

// Leaf clusters about "size" across: (the cluster's dome 0\u20131 here, falling to 0 in the crevices between; its hash), and
// the offset from its centre over its radius in out (for the light).
vec2 leafCluster(vec2 m, float size, out vec2 offset) {
  vec2 cell = floor(m / size);
  float best = 1e9, id = 0.;
  offset = vec2(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = cell + vec2(i, j);
      vec2 centre = (c + vec2(forestHash(c + 3.1), forestHash(c + 8.9))) * size;
      vec2 d = (m - centre) / (size * .75);
      float dist = dot(d, d);
      if (dist < best) { best = dist; id = forestHash(c + 1.7); offset = d; }
    }
  return vec2(clamp(1. - best, 0., 1.), id);
}

// The canopy's height (m) over point m, read from the baked canopy (FOREST_BAKE: the crowns rendered once into two
// textures when the forest is first drawn, near \xB11 km at 1 m per texel, far \xB16 km at 6 m): the height interpolated
// between texels, the crown's info from the nearest. info: x the crown's hash, y its species * 2 + (1 for a big crown),
// zw its offset from its centre over its radius. 0 (the floor) outside the baked area.
uniform sampler2D uCanopyNear, uCanopyFar;
vec4 canopyTexel(bool nearBake, ivec2 t) {
  t = clamp(t, ivec2(0), ivec2(${CANOPY_BAKE_SIZE - 1}));
  return nearBake ? texelFetch(uCanopyNear, t, 0) : texelFetch(uCanopyFar, t, 0);
}
float canopyHeight(vec2 m, out vec4 info) {
  float extent = max(abs(m.x), abs(m.y));
  bool nearBake = extent < ${CANOPY_NEAR_HALF.toFixed(1)} - 2.;
  if (!nearBake && extent > ${CANOPY_FAR_HALF.toFixed(1)} - 12.) { info = vec4(0.); return 0.; }
  float perTexel = nearBake ? ${CANOPY_NEAR_M.toFixed(2)} : ${CANOPY_FAR_M.toFixed(2)};
  float halfSpan = nearBake ? ${CANOPY_NEAR_HALF.toFixed(1)} : ${CANOPY_FAR_HALF.toFixed(1)};
  vec2 t = (m + halfSpan) / perTexel - .5;
  vec2 cell = floor(t), f = t - cell;
  ivec2 base = ivec2(cell);
  vec4 a = canopyTexel(nearBake, base), b = canopyTexel(nearBake, base + ivec2(1, 0));
  vec4 c = canopyTexel(nearBake, base + ivec2(0, 1)), d = canopyTexel(nearBake, base + ivec2(1, 1));
  float height = mix(mix(a.r, b.r, f.x), mix(c.r, d.r, f.x), f.y) * ${CANOPY_BAKE_TOP.toFixed(1)};
  vec4 nearest = f.y < .5 ? (f.x < .5 ? a : b) : (f.x < .5 ? c : d);
  float packed = floor(nearest.g * 255. + .5);
  info = vec4((mod(packed, 32.) + .5) / 32., floor(packed / 32.), (nearest.ba - .5) / .4);
  return height;
}

// The canopy through the solar year (Alsos seasons step 6, 2026-12-10): a broadleaf's (or aspen's) colour and (w) how
// leafy it is (0 bare \u2013 1 full) on day d of the solar year (its own date: the real one shifted per crown, per patch and
// by height). Bare until Selason's red bud haze, Auxesis's pale green-up deepening to the summer colour by Koralloessa,
// dulling through the harvests, Phyllokrypta's autumn colour, browning and thinning in Omichlokrypta, bare again.
vec4 leafSeason(vec3 summer, float d, vec3 autumn, vec3 bare) {
  d = mod(d, 365.);
  vec3 c = mix(bare, vec3(.36, .15, .11), smoothstep(40., 52., d));
  float leaf = .12 * smoothstep(40., 52., d);
  c = mix(c, vec3(.40, .50, .18), smoothstep(54., 66., d));
  leaf = mix(leaf, .6, smoothstep(54., 66., d));
  c = mix(c, vec3(.24, .42, .15), smoothstep(68., 90., d));
  leaf = mix(leaf, 1., smoothstep(68., 90., d));
  c = mix(c, summer, smoothstep(100., 170., d));
  c = mix(c, summer * vec3(1.3, 1.12, .75), smoothstep(245., 290., d));
  c = mix(c, autumn, smoothstep(292., 308., d));
  c = mix(c, vec3(.33, .22, .13), smoothstep(318., 332., d));
  leaf = mix(leaf, .45, smoothstep(320., 336., d));
  c = mix(c, bare, smoothstep(334., 348., d));
  leaf = mix(leaf, 0., smoothstep(334., 350., d));
  return vec4(c, leaf);
}
const vec3 BARE_BROADLEAF = vec3(.22, .19, .16), BARE_ASPEN = vec3(.46, .45, .41), ASPEN_GOLD = vec3(.78, .6, .12);
// A broadleaf's autumn colour by its pick (0\u20131): red, orange or yellow.
vec3 autumnColour(float pick) {
  return pick < .3 ? vec3(.56, .11, .07) : (pick < .65 ? vec3(.64, .30, .06) : vec3(.62, .49, .09));
}
// Just the leafiness of leafSeason (0 bare \u2013 1 full), cheaply, for the march.
float leafiness(float d) {
  d = mod(d, 365.);
  float leaf = mix(mix(.12 * smoothstep(40., 52., d), .6, smoothstep(54., 66., d)), 1., smoothstep(68., 90., d));
  return mix(mix(leaf, .45, smoothstep(320., 336., d)), 0., smoothstep(334., 350., d));
}
// Winter crowns (Alsos seasons, 2026-12-10): what of a bare crown is solid at a point (m; info as canopyHeight):
// 0 a hole, 1 a twig clump, 2 a limb or the trunk. The trunk and five to seven limbs radiating from it (curving a
// little), and clumps of twigs between, as columns through the crown (they depend on the place alone, so the march's
// coarse steps can't skip through them); bareness (0\u20131) opens the rest. Conifers are always solid.
const vec3 FOREST_LIMB = vec3(.26, .235, .225), FOREST_LITTER = vec3(.21, .15, .11), FOREST_SNOW = vec3(.86, .88, .92);
// fp: the pixel's footprint (m): limbs stay at least about a pixel wide and the fine twigs fade, so neither speckles.
float crownSolid(vec2 p, vec4 info, float bareness, float fp) {
  if (bareness <= 0. || floor(info.y / 2.) == 1.) return 1.;
  float rr = length(info.zw);
  if (rr < .07) return 2.;
  float limbs = 5. + floor(info.x * 3.);
  float a = fract(atan(info.w, info.z) / 6.2832 * limbs + info.x * 5.3 + rr * .35);
  float across = abs(a - .5) / limbs * 6.2832 * rr * CROWN_M * .5;
  if (across < max(mix(.55, .16, rr), min(fp * .3, .35))) return 2.;
  float fine = 1. - smoothstep(.12, .35, fp);
  float twig = (.6 * noise(p / .55 + info.x * 31.) + .4 * mix(.5, noise(p / .2 - info.x * 17.), fine));
  return twig >= bareness * .74 ? 1. : 0.;
}

// The canopy's colour at a ground hit, and (in forestTilt) how the crowns tilt the surface. r: the view ray; depth: the
// hit's horizontal distance (km); mapped: the map's colour there (a hint of the region's greenness).
vec4 forestCanopy(vec3 r, float depth, vec3 normal, vec3 mapped, float valley) {
#ifdef LAB_NO_CANOPY
  return vec4(mapped, 1.);
#endif
  float horizontal = max(length(r.xy), 1e-4);
  vec2 m = r.xy / horizontal * depth * 1000.;
  // A pixel's footprint on the ground (m): wider at a grazing view (the geometric mean of across and along).
  float footprint = depth * 1000. * uPixel * inversesqrt(max(-r.z / length(r), .02));

  // Drifting patches of colour across the forest, and a broad light and dark mottling.
  float patchA = noise(m / 160. + 3.1), patchB = noise(m / 95. - 7.4);
  vec3 tone = mix(mix(FOREST_DEEP, FOREST_BLUE, smoothstep(.35, .7, patchA)), FOREST_OLIVE, smoothstep(.55, .85, patchB) * .8);
  float mottle = .8 + .4 * noise(m / 55. + 11.);
  // The season (uSeason.x, the day of the solar year). The ground's height (km from the pillar's foot) sets a lead:
  // in spring the green climbs from the valleys (high crowns lag), in autumn the colour comes down from the ridges
  // (high crowns lead); and each patch keeps its own date, so whole hillsides turn together, unevenly.
  float elevation = r.z / horizontal * depth + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
    + ${((_a = surfaceTerrainStyles.alsos.curvature) != null ? _a : 1).toFixed(2)} * depth * depth / (2. * 6371.);
  float lead = clamp(elevation, -.6, 1.) * 30. * (2. * smoothstep(150., 210., uSeason.x) - 1.);
  float patchDay = uSeason.x + lead + (patchA - .5) * 12.;
  float winter = max(smoothstep(330., 350., uSeason.x), 1. - smoothstep(45., 70., uSeason.x));
  // Blossom in Anthoessa; rime on the crowns on cold foggy mornings (uSeason.y).
  float blossom = smoothstep(136., 142., uSeason.x) * (1. - smoothstep(156., 164., uSeason.x));
  vec3 summerTone = tone;   // the crowns start from this; the far average (tone) takes the season below
  vec4 farSeason = leafSeason(tone, patchDay, autumnColour(patchB), vec3(.27, .22, .25));
  // The far average: broadleaves about two thirds of it, conifers (darker in winter) the rest; bare, the floor shows
  // through (leaf litter, or snow: uSeason.z), and the winter green gathers in the valley bottoms (hemlock coves).
  float patchBare = 1. - farSeason.w;
  vec3 floorColour = mix(mix(FOREST_GAP, FOREST_LITTER, patchBare), FOREST_SNOW, uSeason.z * .85);
  tone = mix(tone * mix(1., .82, winter), farSeason.rgb * (.85 + .15 * farSeason.w), .68);
  tone = mix(tone, floorColour, .35 * patchBare);
  tone = mix(tone, FOREST_CONIFER * .9, valley * winter * .55);
  tone = mix(tone, FOREST_SNOW * .9, uSeason.z * (.15 + .3 * patchBare));
  forestBare = patchBare;
  tone = mix(tone, vec3(.75, .62, .66), blossom * .06);
  tone = mix(tone, vec3(.74, .79, .85), uSeason.y * .45);

  // Crowns, in depth: the ray steps down into the canopy's height field (parallax occlusion) until it meets a crown or
  // the floor, so crowns hide what lies behind them, gaps are holes, and the surface shifts with the view. Shown while
  // crowns are larger than a few pixels; faded to the average below that.
  float crownShown = 1. - smoothstep(.25, .7, footprint / CROWN_M);
  bool marched = crownShown > 0.;
  vec3 albedo = tone * mottle * .7;   // the far average: crowns, shaded sides, shadows and gaps together
  forestTilt = vec3(0.);
  forestGlow = vec3(0.);
  // The ground's slope under the hit (its rise per metre east and north, from the vista's normal): the crowns are
  // draped on it (step 2 of the Alsos seasons plan, 2026-12-10), the canopy's heights measured above the slope's plane
  // rather than level ground, so the march neither enters too early on a slope facing the view nor too late on one
  // falling away (which streaked the crowns on the hills).
  vec2 grade = -normal.xy / max(normal.z, .3);
  if (crownShown > 0.) {
    vec3 dir = r / length(r);
    // How fast the ray closes on the slope's plane, per unit of its length.
    float sink = max(-dir.z + dot(grade, dir.xy), .01);
    // Where the view grazes, the canopy is flattened (scale) so the march spans at most a few crowns: ten steps over
    // hundreds of metres skipped whole crowns and smeared them into streaks.
    float scale = min(1., 70. * sink / MARCH_M);
    float depthM = MARCH_M * scale;
    // Horizontal metres per metre of descent along the ray, and the ray's entry at the canopy's top.
    vec2 across = dir.xy / sink;
    vec2 entry = m - across * depthM;
    vec4 info;
    float t = 1.;   // fraction of the descent from the top (0) to the floor (1)
    float previous = 0.;
    // Winter: bare crowns are mostly holes (crownSolid), shown only where a pixel is finer than a twig clump; each
    // crown bare by its own date.
    float porous = 1. - smoothstep(.7, 1.8, footprint);
    bool through = true;
    for (int k = 1; k <= (14) * uOne; k++) {
      float f = float(k) / 14.;
      vec2 p = entry + across * depthM * f;
      float height = scale * canopyHeight(p, info);
      if (height >= depthM * (1. - f)) {
        float bare = porous * (1. - leafiness(patchDay + (forestHash(vec2(info.x * 37.1, info.y + 11.)) - .5) * 12.
                                              + (floor(info.y / 2.) == 2. ? 6. : 0.)));
        if (crownSolid(p, info, bare, footprint) > 0.) { t = f; through = false; break; }
      }
      previous = f;
    }
    // Refine between the last step above and the first below.
    float lo = previous, hi = t;
    for (int k = 0; k < (3) * uOne; k++) {
      float mid = .5 * (lo + hi);
      vec2 p = entry + across * depthM * mid;
      bool solid = scale * canopyHeight(p, info) >= depthM * (1. - mid);
      if (solid && !through) {
        float bare = porous * (1. - leafiness(patchDay + (forestHash(vec2(info.x * 37.1, info.y + 11.)) - .5) * 12.
                                              + (floor(info.y / 2.) == 2. ? 6. : 0.)));
        solid = crownSolid(p, info, bare, footprint) > 0.;
      }
      if (solid) hi = mid; else lo = mid;
    }
    vec2 at = entry + across * depthM * hi;
    float here = canopyHeight(at, info);
    // How far below its crown's top the ray landed (m): on a crown's side, which falls into the understorey's dark.
    float below = max(0., here - depthM * (1. - hi) / scale);

    float floorHit = 1. - smoothstep(.5, 3., here);
    // Through a bare crown to the floor.
    if (through && marched) floorHit = 1.;

    // Shadows: a few steps toward the sun from where the ray landed; a taller crown in the way shades it.
    float shadow = 0.;
    vec2 sunFlat = uSun.xy;
    float sunAcross = length(sunFlat);
#ifdef LAB_NO_CANOPY_SHADOW
    if (false) {
#else
    if (uSun.z > 0. && sunAcross > 1e-3) {
#endif
      vec2 toward = sunFlat / sunAcross;
      // The sun's ray rises above the slope's plane, not level ground.
      float rise = uSun.z / sunAcross - dot(grade, toward);
      vec4 unused;
      // Steps lengthening from 4 m to about 48 m, so the giants' shadows reach across the canopy.
      for (int k = 1; k <= (6) * uOne; k++) {
        float s = 4. * float(k) * (1. + .3 * float(k));
        float there = canopyHeight(at + toward * s, unused);
        shadow = max(shadow, smoothstep(0., 4., there - (here + s * rise)));
      }
    }

    // Bare crowns cast thin shadows.
    shadow *= mix(.35, 1., farSeason.w);
    float dome = clamp(1. - dot(info.zw, info.zw), 0., 1.);
    float big = mod(info.y, 2.), species = floor(info.y / 2.);
    vec3 own = summerTone * (.8 + .4 * forestHash(vec2(info.x * 91.7, info.y + 3.)));
    // The species' colours: conifers darker blue-green, aspens a lighter yellow-green.
    vec3 speciesTone = species == 1. ? FOREST_CONIFER : FOREST_ASPEN;
    own = mix(own, speciesTone * (.85 + .3 * forestHash(vec2(info.x * 17.3, 5.))), species > 0. ? .65 : 0.);
    own = mix(own, FOREST_OLD, big * (species == 0. ? 1. : 0.) * step(.96, info.x) * .6);
    // The crown's season: its own date about a week either side of its patch's.
    float crownPick = forestHash(vec2(info.x * 37.1, info.y + 11.));
    float crownDay = patchDay + (crownPick - .5) * 12.;
    float leafy = 1.;
    if (species == 0.) {
      vec4 season = leafSeason(own, crownDay, autumnColour(crownPick), BARE_BROADLEAF);
      own = season.rgb; leafy = season.w;
    } else if (species == 2.) {
      vec4 season = leafSeason(own, crownDay + 6., ASPEN_GOLD * (.9 + .2 * crownPick), BARE_ASPEN);
      own = season.rgb; leafy = season.w;
    } else own *= mix(1., .82, winter);
    // Leaf texture: clusters about a metre across, each a small dome lit on its sunward side, with dark crevices between
    // and a fine grain. On a crown's side the texture wraps around the crown and runs down it (laid flat on the ground
    // it stretched into stripes there).
    float wall = smoothstep(.5, 2.5, below);
    vec2 aroundCrown = vec2(atan(info.w, info.z) * CROWN_M * .55, below);
    vec2 leafAt = mix(at, aroundCrown + info.x * 53., wall);
    vec2 leafOffset;
    // Leaf size by species: broadleaf clusters about 1.1 m, conifer tufts about .55 m, aspen leaves about .7 m.
    float leafSize = species == 1. ? .55 : (species == 2. ? .7 : 1.1);
    vec2 leaf = leafCluster(leafAt, leafSize, leafOffset);
    float leafShown = 1. - smoothstep(.3, .75, footprint / leafSize);
    float grain = noise(leafAt / .3 + 5.);
    float leaves = (.5 + .5 * leaf.x) * (.8 + .4 * leaf.y) * (.85 + .3 * grain);
    // Conifers: branch whorls radiating from the leader. Aspens: leaves that quake, shimmering on wall-clock time.
    // Conifers: stacked skirts of branches, tiered by height down the cone and its sides, with only a hint of the
    // branches radiating from the leader (strong radiating stripes running down the steep cone read as a cactus's ribs).
    if (species == 1.) leaves *= (.5 + .5 * smoothstep(.1, .55, fract((here - below) / 2.4 + info.x * 3.)))
                               * (.92 + .08 * sin(atan(info.w, info.z) * 22. + info.x * 40.));
    if (species == 2.) leaves *= 1. + leafy * (.24 * sin(uChurnSeconds * (5. + 4. * leaf.y) + leaf.y * 60.) - .12);
    float clumps = mix(.8, leaves, leafShown);
    // Bare crowns: a fine tangle of twigs instead of leaf clusters.
    float twigs = noise(leafAt / .16 + info.x * 13.);
    clumps = mix(mix(.75, .5 + .65 * twigs, leafShown), clumps, leafy);
    // Lower crowns sit in the gloom of their taller neighbours.
    float gloom = .5 + .5 * smoothstep(0., CANOPY_M, here);
    // Bare crowns are no domes: their shading flattens.
    float bareCrown = 1. - leafy;
    vec3 crownColour = own * clumps * mix((.6 + .4 * dome) * gloom * exp(-below / 7.), .8, bareCrown);
    // Past where the march opens bare crowns (porous < 1: the pixel wider than a twig clump), the holes it no longer
    // draws, and their limbs, are blended in as colour: the lit floor seen through them, at the same share of the
    // crown, so near and far average alike and no line shows where one hands over to the other (it moved with the
    // field of view). The holes' share: crownSolid's twig threshold against its noise, less the limbs.
    vec3 floorSeen = mix(FOREST_GAP, floorColour, max(patchBare, bareCrown));
    float holes = .85 * smoothstep(.2, .8, bareCrown * .74);
    float drawnHoles = .85 * smoothstep(.2, .8, bareCrown * porous * .74);
    crownColour = mix(crownColour, FOREST_LIMB * .8, .3 * bareCrown * (1. - porous));
    crownColour = mix(crownColour, floorSeen, max(0., holes - drawnHoles));
    // What a bare crown's ray met: a limb or the trunk (bark), or a twig clump; snow lies on them.
    float part = crownSolid(at, info, porous * (1. - leafy), footprint);
    if (part == 2. && leafy < 1.) crownColour = mix(crownColour, FOREST_LIMB * (.85 + .3 * twigs), 1. - leafy);
    crownColour = mix(crownColour, FOREST_SNOW * (.6 + .4 * dome), uSeason.z * (part == 2. ? .6 : .35) * (1. - leafy));
    // Conifers hold snow on their tops.
    if (species == 1.) crownColour = mix(crownColour, FOREST_SNOW * (.7 + .3 * dome), uSeason.z * dome * .5);
    // Anthoessa's blossom: white and pink flecks on about three crowns in ten.
    if (species == 0. && blossom > 0. && crownPick > .7) {
      float fleck = smoothstep(.7, .85, noise(leafAt / .35 + info.x * 7.)) * leafShown;
      crownColour = mix(crownColour, mix(vec3(.92, .9, .88), vec3(.9, .62, .72), fract(crownPick * 7.)) * (.6 + .4 * dome),
                        fleck * blossom * .85);
    }
    // Rime on the crowns' tops.
    crownColour = mix(crownColour, vec3(.8, .85, .9) * (.7 + .3 * dome), uSeason.y * dome * .65);
    vec3 near = mix(crownColour, floorSeen, floorHit) * (1. - .7 * shadow);
    albedo = mix(albedo, near * mottle, crownShown);
    // The light follows the canopy's real surface: its slope from two more samples where the ray landed (so lobes,
    // lumps and clumps catch the sun and shade like foliage), or outward on a crown's side; leaf clusters tilt it more.
    vec4 unusedInfo;
    float e = max(.35, footprint);
    float hx = canopyHeight(at + vec2(e, 0.), unusedInfo), hy = canopyHeight(at + vec2(0., e), unusedInfo);
    vec3 surfaceNormal = normalize(vec3(-(hx - here) / e, -(hy - here) / e, 1.));
    vec3 sideNormal = normalize(vec3(info.zw, .35));
    vec3 canopyNormal = normalize(mix(surfaceNormal, sideNormal, wall) + vec3(leafOffset * .5, 0.) * leafShown);
    // A bare crown's dome doesn't shade like foliage either.
    canopyNormal = normalize(mix(canopyNormal, vec3(0., 0., 1.), .75 * bareCrown));
    forestTilt = (canopyNormal - vec3(0., 0., 1.)) * crownShown * (1. - floorHit);
    // The glow, seen only through the gaps (the floor) and low on the crowns' sides: mottled patches of moss a few
    // metres across, brightening and dimming in slow ripples that wander across the floor, and sparse flecks of lichen.
    // The witching days (uSeason.w, Alsos seasons step 7): the moss gives way to foxfire, snakes of it weaving through
    // the floor (the half-way contour of a warped noise: meandering lines about 20 cm wide), coming and going in
    // stretches, each brighter or dimmer; blended to their average where a pixel is wider than a line. Rotten limbs of
    // the bare crowns glow faintly.
    float witch = uSeason.w;
    float mossPatch = smoothstep(.42, .72, noise(at / 3.5 + 1.3)) * (.45 + .55 * noise(at / .9 - 4.));
    if (witch > 0.) {
      vec2 q = at / 7.;
      q += 1.2 * (vec2(noise(q * .5 + 3.1), noise(q * .5 - 8.4)) - .5);
      float snake = 1. - smoothstep(.012, .045, abs(noise(q) - .5));
      float stretch = smoothstep(.35, .62, noise(at / 23. + 4.4)) * (.35 + .65 * noise(at / 11. - 2.7));
      float snakes = mix(snake, .08, smoothstep(.12, .45, footprint)) * stretch * 4.8;
      mossPatch = mix(mossPatch, snakes, witch);
    }
    float ripple = .5 + .5 * sin(noise(at / 14. + 2.) * 11. + dot(at, vec2(.045, .03)) - uChurnSeconds * .5);
    // (Flecks finer than a pixel blend to their average share, or they speckle.)
    float lichenFleck = mix(smoothstep(.68 - .12 * witch, .9, noise(leafAt / .45 + 7.)), .12 + .1 * witch,
                            smoothstep(.15, .5, footprint));
    float lichen = lichenFleck * mix(wall * smoothstep(2., 8., below), 1., .35 * witch);
    // The witching days: the lichen's purple pulses in waves passing from tree to tree (timed by each crown's centre,
    // so a tree lights whole): fronts about 80 m apart, every 12 s, bent and ragged by noise.
    vec2 crownCentre = at - info.zw * CROWN_M * (.35 + .25 * big);
    float wavePhase = dot(crownCentre, vec2(.6, .8)) / 80. * 6.2832 + noise(crownCentre / 90. + 2.2) * 9. + crownPick * .8
                    - uChurnSeconds * ${(2 * Math.PI / 12).toFixed(6)};
    float lichenPulse = pow(max(0., sin(wavePhase)), 6.);
    lichen *= 1. + witch * (.5 + 2.5 * lichenPulse);
    // Waking through twilight, patch by patch: each patch comes on at its own depth of the sun below the horizon
    // (sine 0 to .2, about 0\xB0 to 12\xB0), fading up over a few degrees.
    float dusk = -uSun.z;
    float waking = noise(at / 9. + 6.4);
    float awake = smoothstep(waking * .16 - .01, waking * .16 + .05, dusk);
    float lichenAwake = smoothstep(.06, .2, dusk);
    forestGlow = (mix(MOSS_GLOW, FOXFIRE, witch) * mossPatch * (.35 + .65 * ripple) * floorHit * awake
      + LICHEN_GLOW * lichen * (.7 + .3 * ripple) * lichenAwake
      + FOXFIRE * witch * .15 * (part == 2. ? 1. : 0.) * smoothstep(.55, .8, noise(at / 2.1 + 3.3)) * lichenAwake) * crownShown;
  }
  // Foxfire far off, where crowns are too small to march: a faint green over the forest, most in the valleys.
  forestGlow += FOXFIRE * uSeason.w * (.3 + .7 * valley) * smoothstep(.4, .75, patchA) * .018 * (1. - crownShown)
              * smoothstep(.06, .2, -uSun.z);
  return vec4(albedo, 1.);
}

// Will-o'-the-wisps (the witching days, Alsos seasons step 7): steady pale lights hovering about 7 m over the low
// ground, breathing slowly and drifting a dozen metres about their places over a minute or two (too slow and steady
// to be fireflies). As the fireflies: the ray's crossing of their layer (above this pixel's ground, taken as level),
// the 3\xD73 cells of WISP_CELL m around it, one wisp in a few cells. Each a core at least about a pixel across and a
// wide halo, dimmed only gently when smaller than a pixel. Every period divides CLOCK_WRAP. Only over low ground (the
// pixel's ground well below the pillar's foot): a wisp over a valley is seen against ground some way behind it, often
// the far slope, so gating on the valley-bottom measure hid all but a few near ones.
const vec3 WISP_LIGHT = vec3(.55, .95, .85);
const float WISP_CELL = 45.;
vec3 willOWisps(vec3 r, float groundKm) {
  vec3 dir = r / length(r);
  float horizontal = length(dir.xy);
  float ground = r.z / max(length(r.xy), 1e-4) * groundKm + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
    + ${((_b = surfaceTerrainStyles.alsos.curvature) != null ? _b : 1).toFixed(2)} * groundKm * groundKm / (2. * 6371.);
  float low = 1. - smoothstep(-.14, -.05, ground);
  if (dir.z > -.002 || horizontal < 1e-4 || low <= 0.) return vec3(0.);
  float fall = -dir.z / horizontal;
  float layer = -fall * groundKm * 1000. + 7.;
  float s = -layer / fall;
  if (s <= 0.) return vec3(0.);
  vec2 along = dir.xy / horizontal;
  vec2 base = floor(along * s / WISP_CELL);
  float t = uChurnSeconds;
  vec3 glow = vec3(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = base + vec2(i, j);
      float h = forestHash(c * 1.37 + 91.1);
      if (h > .035) continue;   // rare: about one in a 250 m square of low ground
      float h2 = forestHash(c + 3.7), h3 = forestHash(c - 55.1);
      vec2 wander = 12. / WISP_CELL * vec2(sin(t * ${(2 * Math.PI / 112).toFixed(6)} * (1. + floor(h2 * 3.)) + h * 40.),
                                          cos(t * ${(2 * Math.PI / 168).toFixed(6)} * (1. + floor(h3 * 2.)) + h2 * 23.));
      vec3 at = vec3((c + .5 + wander) * WISP_CELL, layer + 3. * sin(t * ${(2 * Math.PI / 80).toFixed(6)} + h3 * 9.));
      float away = length(at);
      vec3 toward = at / away;
      if (dot(toward, dir) <= 0.) continue;
      float angle = length(cross(toward, dir));
      float size = 2.4 / away;
      float shown = max(size, uPixel * 1.3);
      float breathe = .75 + .25 * sin(t * ${(2 * Math.PI / 24).toFixed(6)} + h * 30.);
      float seen = sqrt(min(1., size / shown));
      glow += WISP_LIGHT * breathe * (1.6 * exp(-pow(angle / shown, 2.)) * seen + .22 * exp(-angle / (shown * 5.)) * seen);
    }
  // Faint lights: gone by a few kilometres (there, cells of low ground crowd the view by the thousand).
  return glow * low * (1. - smoothstep(2000., 4500., s));
}

// Fireflies (Alsos, step 7): blinking points drifting a few metres above the treetops near the pillar. The ray's
// crossing of their layer (about 22\u201336 m above its ground, taken as level) is found; the 3\xD73 cells of 5 m around it
// may each hold one firefly, wandering about its cell on wall-clock time and blinking on and off. Each is a soft
// point at least about a pixel across, dimmer when it is smaller than that. groundKm: the ray's ground (horizontal km).
const vec3 FIREFLY = vec3(1., .95, .45);
const float FIREFLY_CELL = 5.;
vec3 fireflies(vec3 r, float groundKm) {
#ifdef LAB_NO_FIREFLIES
  return vec3(0.);
#endif
  vec3 dir = r / length(r);
  float horizontal = length(dir.xy);
  if (dir.z > -.005 || horizontal < 1e-4) return vec3(0.);
  float fall = -dir.z / horizontal;
  float groundZ = -fall * groundKm * 1000.;
  float layer = groundZ + 29.;
  float s = -layer / fall;
  if (s <= 0. || s > 450.) return vec3(0.);
  vec2 along = dir.xy / horizontal;
  vec2 base = floor(along * s / FIREFLY_CELL);
  float t = uChurnSeconds;
  vec3 glow = vec3(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = base + vec2(i, j);
      float h = forestHash(c + 17.3);
      if (h > .3) continue;
      float h2 = forestHash(c + 41.9), h3 = forestHash(c - 8.2);
      vec2 wander = .38 * vec2(sin(t * (.21 + .2 * h2) + h * 40.), cos(t * (.17 + .2 * h3) + h2 * 23.));
      vec3 at = vec3((c + .5 + wander) * FIREFLY_CELL, layer + 12. * (h3 - .5) + 1.5 * sin(t * .5 + h * 9.));
      float away = length(at);
      vec3 toward = at / away;
      float ahead = dot(toward, dir);
      if (ahead <= 0.) continue;
      float angle = length(cross(toward, dir));
      float size = .09 / away;
      float shown = max(size, uPixel * .8);
      // Blinking: a slow pulse on, then dark for a while.
      float blink = pow(max(0., sin(t * (.55 + .5 * h2) + h3 * 60.)), 8.);
      glow += FIREFLY * blink * exp(-pow(angle / shown, 2.)) * min(1., size / shown) * 1.6;
    }
  return glow * (1. - smoothstep(320., 450., s));
}

// Aurora footprint glow on the disc (phase 8 Task 3): a Gaussian in angle from the footpoint.
vec3 footprint(vec3 n, vec3 foot) {
  float angle = acos(clamp(dot(n, foot), -1., 1.));
  float glow = exp(-pow(angle / .05, 2.));
  // The splash: a hot core and a wider, fainter ring of light spreading round it.
  float splash = uFootFlash * (1.8 * exp(-pow(angle / .035, 2.)) + .9 * exp(-pow(angle / (.05 + .05 * uFootFlash), 2.)));
  return AURORA_COLOR * uAuroraI * 1.6 * (glow + splash) + vec3(1.) * uAuroraI * .25 * uFootFlash * exp(-pow(angle / .025, 2.));
}

#ifdef CLOUDS
// Theoria's sea of clouds (2026-11-30, docs/design-plans/2026-11-30-theoria-hypsiste.md): a lumpy deck below km under
// the eye, curving up with distance as the diorama's ground does, its top billowing up to amplitude km (puffs about
// size km across, domain-warped, with sparse towering billows up to towers km more). The ray is marched through
// the billows' height down to the deck's base; a billow it meets is lit from its own slope (bright sunlit tops, blue
// shadowed troughs, warm at a low sun); where it slips through a gap to the base, the ground below shows faintly
// through. Terrain standing above the deck (the range's peaks, the summit's bulk) hides it.
const float DECK_BELOW = ${RIM_CLOUDS.below.toFixed(2)};
const float DECK_AMPLITUDE = ${RIM_CLOUDS.amplitude.toFixed(2)};
const float DECK_SIZE = ${RIM_CLOUDS.size.toFixed(2)};
const float DECK_TOWERS = ${RIM_CLOUDS.towers.toFixed(2)};
const float DECK_GAPS = ${RIM_CLOUDS.gaps.toFixed(2)};
const vec3 DECK_HAZE = vec3(${RIM_CLOUDS.haze.map((v) => v.toFixed(2)).join(", ")});
const float DECK_BOWL = ${(-((_c = surfaceTerrainStyles.rim.curvature) != null ? _c : 1) / (2 * 6371)).toExponential(6)};
// Where the ray (rise per km across) meets the surface z0 + DECK_BOWL\xB7d\xB2 (km across; the stable root).
float deckCross(float rise, float z0) {
  return -2. * z0 / (sqrt(max(rise * rise - 4. * DECK_BOWL * z0, 0.)) - rise);
}
// The cloud masses (no billows: swelling and towering heaps read as odd humps): sheets of fairly even thickness
// (DECK_AMPLITUDE), thinning only at their feathered edges, with holes and channels between (tens of km). The whole
// pattern drifts as a mass, slowly bending as it goes (its domain warp drifting too), so fields of cloud move, part
// and merge. Coordinates moving with the masses (deckFlow), for the surface texture to ride along.
vec2 deckFlow(vec2 p) {
  float t = uChurnSeconds;
  return p / DECK_SIZE + vec2(t * .03, -t * .017);
}
float deckHeight(vec2 p, float footprint) {
  float t = uChurnSeconds;
  vec2 q = deckFlow(p);
  vec2 c = q / 3.6;
  c += (vec2(noise(c * 1.3 + 2.4 + t * .004), noise(c * 1.3 - 8.1 - t * .003)) - .5) * .9;
  float edge = noise(q * .9 + 4.2) * .6 + noise(q * 2.1 - 1.3) * .4 * (1. - smoothstep(.3, 1., footprint / DECK_SIZE * 2.1));
  float cover = smoothstep(DECK_GAPS - .08, DECK_GAPS + .3, noise(c + 5.5) * .8 + edge * .2);
  // Bumpy, cumulus-like tops (rounded lumps a few km across, riding with the masses, never swelling in place), so
  // the light finds sunlit flanks and shadowed hollows on them.
  vec2 b = q * 1.5;
  b += (vec2(noise(b * .5 + 6.1), noise(b * .5 - 2.8)) - .5) * 1.1;
  // Rounded lumps only (a finer octave made the tops crunchy).
  float lumps = noise(b) * .8 + noise(b * 1.9 + 3.) * .2 * (1. - smoothstep(.3, 1., footprint / DECK_SIZE * 3.));
  float round_ = smoothstep(.2, .85, lumps);
  return cover * DECK_AMPLITUDE * (.55 + .6 * round_ * round_ * (3. - 2. * round_));
}
// The sheets' surface texture (0\u20131), moving with them: soft wisps and streaks at a few scales, for the light only.
float deckTexture(vec2 p, float footprint) {
  vec2 q = deckFlow(p) * 2.6;
  vec2 warp = vec2(noise(q * .6 + 1.7), noise(q * .6 - 3.9)) - .5;
  q += warp * 1.2;
  float fade = 1. - smoothstep(.3, 1., footprint / DECK_SIZE * 6.);
  // Broad, soft wisps only (the finest layer read as grit).
  return noise(q * .7) * .7 + noise(q * vec2(1.6, .9) + 5.) * .3 * fade;
}
// The density (0\u20131) at p, above km over the deck's base: cloud fills the column up to the clouds' height, its top
// thinning out softly over about a kilometre (no hard surface: hard tops read as salt piles).
float deckDensity(vec2 p, float above, float footprint) {
  // None at all where the sheets are absent (a thin film at the base there showed in the gaps as grainy haze).
  float h = deckHeight(p, footprint);
  return smoothstep(-2., .5, h - above) * smoothstep(-.5, .3, above) * smoothstep(0., 1.2, h);
}
// The deck as a soft slab: the ray samples the density at points through it (each pixel's points offset a little, so
// the steps don't terrace), building up opacity; each sample is lit by how much cloud lies toward the sun; light that
// gets through the whole slab meets a thin fog floor. Returns (colour, opacity).
// Theoria's own shadow (2026-11-30, low-sun effects step 1): whether sunlight reaching the point (horizontal km from
// the eye; height km relative to the eye) passes through the summit's mass, modelled as the measured profile (about
// 1.3 km down at 1 km out, 5 km at 10 km, then plunging) plus the crest along 60\xB0, falling slowly. 0\u20131, softened.
// At a low sun it lays a long, pointed shadow across the cloud sea away from the sun.
float massifTop(vec2 at) {
  float d = length(at);
  float top = -1.3 * pow(max(d, .01), .55) - 70. * smoothstep(9., 30., d);
  float along = dot(at, vec2(.866, .5)), across = dot(at, vec2(-.5, .866));
  if (along > 0.) top = max(top, -(1.3 * pow(max(along, .01), .55) + .12 * along) - pow(abs(across) / (1.5 + along * .08), 2.) * 6.);
  return top;
}
float theoriaShadow(vec2 at, float z) {
  vec2 sunFlat = uSun.xy;
  float flatLength = length(sunFlat);
  if (flatLength < 1e-3 || uSun.z > .5) return 0.;
  vec2 toward = sunFlat / flatLength;
  float rise = uSun.z / flatLength;
  // Along the sunward line, densely around where it passes closest to the summit (spread over the whole line, the
  // samples stepped over the narrow summit cone, so the shadow's tip, which must reach the glory at the point opposite
  // the sun, was missing), and out along it for the crest.
  float closest = max(dot(-at, toward), 0.);
  float shade = 0.;
  for (int k = 0; k < 11 * uOne; k++) {
    float offset = float(k - 5);
    float sAt = max(closest + sign(offset) * offset * offset * 1.2, 0.);
    vec2 q = at + toward * sAt;
    shade = max(shade, smoothstep(-.4, .6, massifTop(q) - (z + rise * sAt)));
  }
  return shade;
}

// The glory (2026-11-30, low-sun effects step 2): looking straight down-sun onto the cloud sea, the pillar's shadow at
// the point opposite the sun, ringed by small rainbow halos (blue inside, red outside, repeating fainter outward).
// The real shadow would be a speck at this distance; it is drawn about a degree tall, as a Brocken spectre seems far
// larger than life: a column with the wider gallery on top, standing on the point (the eye's own shadow, at the
// gallery) and reaching down toward the shadow of the tower's foot. Returns (light to add, how much to darken).
vec4 glory(vec3 r) {
#ifdef LAB_NO_GLORY
  return vec4(0.);
#endif
  vec3 anti = -uSun;
  float sunUp = smoothstep(-.02, .06, uSun.z);
  float angle = acos(clamp(dot(r, anti), -1., 1.)) * 57.29578;   // degrees from the point opposite the sun
  if (angle > 9. || sunUp <= 0.) return vec4(0.);
  // The rings: three orders, hue running blue to red outward within each.
  vec3 rings = vec3(0.);
  for (int k = 0; k < 3 * uOne; k++) {
    float radius = 1.6 + float(k) * 1.55, width = .55 + float(k) * .12;
    float x = (angle - radius) / width;   // \u22121 inside edge, +1 outside
    float band = exp(-x * x * 2.2);
    vec3 hue = clamp(vec3(.5 + 1.2 * x, 1. - abs(x) * 1.3, .5 - 1.2 * x), 0., 1.);
    rings += hue * band * (.42 / (1. + float(k) * .9));
  }
  rings += vec3(1., .97, .9) * .22 * exp(-angle * angle / .9);   // a bright core around the shadow
  // The pillar's shadow, in the view's own up and across around the point.
  vec3 upAxis = normalize(vec3(0., 0., 1.) - anti * anti.z);
  vec3 acrossAxis = normalize(cross(anti, upAxis));
  float u = dot(r - anti, acrossAxis) * 57.29578, v = dot(r - anti, upAxis) * 57.29578;
  float gallery = step(abs(u), .42) * step(-.16, v) * step(v, .1);
  float column = step(abs(u), .16) * step(-1.3, v) * step(v, 0.);
  float plinth = step(abs(u), .26) * step(-1.42, v) * step(v, -1.28);
  float figure = max(gallery, max(column, plinth));
  return vec4(rings * sunUp, figure * .75 * sunUp);
}

// Low-sun effects step 4, the terminator crossing the clouds: the sun's height as seen from a point of the deck (km
// from the eye): lower than from the summit (the deck lies far below it), and lower still the further it lies away
// from the sun, so as the sun sinks the line between day and night sweeps across the cloud sea toward the summit.
float deckSun(vec2 at) {
  vec2 sunFlat = uSun.xy;
  float flatLength = max(length(sunFlat), 1e-3);
  return uSun.z + dot(at, sunFlat / flatLength) * .0011 - .035;
}
// The colour of sunlight at a given sun height: white high up, gold, then crimson at the very last, then none.
vec3 lowLight(float sunZ) {
  vec3 colour = mix(vec3(1., .36, .22), vec3(1., .72, .46), smoothstep(.0, .07, sunZ));
  colour = mix(colour, vec3(1., .98, .94), smoothstep(.07, .3, sunZ));
  return colour * smoothstep(-.012, .02, sunZ);
}

vec4 cloudDeck(vec3 r, float hitKm) {
#ifdef LAB_NO_DECK
  return vec4(0.);
#endif
  float horizontal = max(length(r.xy), 1e-4);
  vec2 along = r.xy / horizontal;
  float rise = r.z / horizontal;
  float top = deckCross(rise, -DECK_BELOW + DECK_AMPLITUDE + DECK_TOWERS);
  float base = deckCross(rise, -DECK_BELOW);
  if (top >= hitKm || top < 0.) return vec4(0.);
  float end = min(base, hitKm);
  float footprint = top * uPixel / max(-r.z / length(r), .05);
  float lowSun = 1. - smoothstep(.04, .35, uSun.z);
  float sunUp = smoothstep(-.06, .04, uSun.z);
  vec3 sunLight = mix(vec3(1., .98, .94), vec3(1., .7, .46), lowSun) * sunUp;
  vec3 shade = mix(vec3(.4, .48, .6), vec3(.36, .34, .48), lowSun) * (.07 + .9 * uDay);
  vec3 toSun = normalize(vec3(uSun.xy, max(uSun.z, .05)));
  // A fixed random offset per pixel (changing it every frame fizzed like static; an interleaved pattern hatched).
  float jitter = forestHash(gl_FragCoord.xy * 1.37 + 11.);
  vec3 colour = vec3(0.);
  float through = 1.;
  const float STEPS = 16.;
  float stride = (end - top) / STEPS;
  // The slab's thickness along the ray, in km, sets how dense each step is.
  float sigma = .5;
  for (int k = 0; k < 16 * uOne; k++) {
    float d = top + (float(k) + jitter) * stride;
    vec2 p = along * d;
    float above = rise * d - (-DECK_BELOW + DECK_BOWL * d * d);
    float density = deckDensity(p, above, footprint);
    if (density < .01) continue;
    float alpha = 1. - exp(-density * sigma * min(stride, 6.));
    // Light: how much cloud lies a couple of km toward the sun; tops and sunlit flanks glow, the insides go blue.
    // Looking further toward the sun, gently: light wraps around the lumps (short, strong, it gave every lump a crisp
    // shadow).
    float toward = deckDensity(p + toSun.xy * 3.5, above + toSun.z * 3.5, footprint);
    float lit = exp(-toward * 1.6) * (.6 + .55 * smoothstep(0., DECK_AMPLITUDE, above));
    // The surface texture: brighter wisps and darker streaks on the tops, riding with the sheets.
    lit *= .72 + .56 * deckTexture(p, footprint);
    // The sunlight where this sample is (deckSun), so the terminator crosses the deck.
    vec3 here = lowLight(deckSun(p)) * (1.15 - .15 * lowSun);
    vec3 sample_ = shade + here * lit * (.25 + .95 * uDay + .45 * lowSun * sunUp) * (1. - .85 * theoriaShadow(p, rise * d));
    colour += through * alpha * sample_;
    through *= 1. - alpha;
    if (through < .03) break;
  }
  // A milky haze below the clouds (DECK_HAZE: how far under the deck's base, and its opacity's range), over the gaps
  // as well as under the sheets, its opacity drifting between thin and thick in broad, slow patches.
  // Anything the ray reaches under the deck's base gets it, even ground standing up between the base and the haze
  // (a lowland hill showed there unveiled, streaked by its compressed slopes).
  float hazeAt = min(deckCross(rise, -DECK_BELOW - DECK_HAZE.x), hitKm);
  if (base < hitKm || hazeAt < hitKm) {
    vec2 q = along * hazeAt / (DECK_SIZE * 5.) + vec2(uChurnSeconds * .014, uChurnSeconds * .009);
    float swell = noise(q + 3.3) * .65 + noise(q * 2.2 - vec2(uChurnSeconds * .022, 0.) - 1.7) * .35;
    float milk = mix(DECK_HAZE.y, DECK_HAZE.z, smoothstep(.25, .75, swell));
    float hazeShadow = theoriaShadow(along * hazeAt, rise * hazeAt);
    colour += through * milk * mix(shade * 1.15, lowLight(deckSun(along * hazeAt) - .01) * .7 * (1. - .8 * hazeShadow) + shade * .4, .55);
    through *= 1. - milk;
  }
  float coverage = 1. - through;
  if (coverage < .002) return vec4(0.);
  float haze = 1. - exp(-top * .004);
  return vec4(mix(colour / coverage, uSkyColor + uLowColor * .4, haze * .85), coverage);
}

// The Teratourgeion's plume (2026-11-30): its real summit is about 7,900 km away at bearing 96\xB0, far below the horizon,
// so the column is placed by hand on that bearing, rising from behind the horizon: in the view's own angles (bearing,
// and elevation above the dipped horizon), widening as it rises, leaning downwind and spreading at its top into a
// flattened smear; dark ash churning upward on wall-clock time, its sunward side lit, glowing dull orange at its base
// by night. Returns (colour, opacity).
const vec4 PLUME = vec4(${RIM_PLUME.bearing.toFixed(2)}, ${RIM_PLUME.height.toFixed(2)}, ${RIM_PLUME.base.toFixed(2)}, ${RIM_PLUME.top.toFixed(2)});
const float PLUME_LEAN = ${RIM_PLUME.lean.toFixed(2)};
vec4 plume(vec3 r) {
#ifdef LAB_NO_PLUME
  return vec4(0.);
#endif
  float deg = 57.29578;
  float bearing = atan(r.x, r.y) * deg;
  float up = (asin(clamp(r.z, -1., 1.)) - asin(clamp(uSeaHorizon, -1., 1.))) * deg;   // degrees above the horizon
  float height = PLUME.y;
  if (up < -.5 || up > height * 1.5) return vec4(0.);
  float h = clamp(up / height, 0., 1.5);
  // The column's centre leans downwind with height; its width grows, then the top spreads into a smear.
  float centre = PLUME.x + PLUME_LEAN * pow(h, 1.6);
  float across = bearing - centre;
  across -= 360. * floor((across + 180.) / 360.);
  float spread = smoothstep(.55, 1.05, h);
  // The top spreads into a broad smear, further downwind than up-wind.
  float width = mix(PLUME.z, PLUME.w, smoothstep(0., .8, h)) + PLUME.w * 3.2 * spread * (.75 + .25 * sign(across));
  float t = uChurnSeconds;
  // Churning ash rising: noise across the column and up it, scrolled upward.
  // In plain degrees across, not scaled by the width (stretched with it, the spreading top came out combed into
  // streaks): the puffs keep their roundness as the plume opens out.
  vec2 q = vec2(across * 1.5, up * 1.1 - t * .12);
  q += (vec2(noise(q * .6 + 3.), noise(q * .6 - 7.)) - .5) * 1.5;
  float churn = noise(q) * .5 + noise(q * 2.3 + 5.) * .3 + noise(q * 4.7 - 2.) * .2;
  // Billowing edges: the column's width wanders with the churn.
  float profile = exp(-pow(across / max(width * (.75 + .5 * churn), .05), 2.) * 1.6);
  float vertical = smoothstep(-.5, .1, up) * (1. - smoothstep(1.05, 1.45, h));
  // The top smear thins out into a flattened sheet.
  float smear = mix(1., smoothstep(.0, .3, 1.4 - h) * .8, spread);
  float density = clamp(profile * vertical * smear * (.55 + .9 * churn), 0., 1.);
  float alpha = smoothstep(.08, .6, density);
  if (alpha < .002) return vec4(0.);
  // Lit on its sunward side.
  float sunBearing = atan(uSun.x, uSun.y) * deg;
  float toward = sunBearing - centre;
  toward -= 360. * floor((toward + 180.) / 360.);
  float side = clamp(across / max(width, .05), -1., 1.) * sign(toward);
  // Its upper parts stay in sunlight after the sun has set here (they stand far higher), lit red from below.
  float plumeSun = uSun.z + .05 * h;
  float sunUp = smoothstep(-.012, .03, plumeSun);
  vec3 ash = vec3(.2, .17, .15) * (.25 + .75 * uDay);
  vec3 tint = mix(vec3(1., .42, .22), vec3(1., .87, .74), smoothstep(.0, .12, plumeSun));
  vec3 lit = vec3(.62, .54, .46) * tint * sunUp * (.3 + .7 * smoothstep(-.6, .8, side)) * (.6 + .4 * churn);
  vec3 colour = ash + lit * (.55 + .45 * uDay);
  // A dull orange glow at its base by night.
  float night = 1. - smoothstep(0., .3, uDay);
  colour += night * vec3(.9, .35, .1) * exp(-max(up, 0.) / (height * .12)) * (.5 + .5 * churn) * profile;
  // Haze toward the horizon, where it rises from.
  colour = mix(colour, uSkyColor + uLowColor * .6, .35 * exp(-max(up, 0.) / (height * .25)));
  return vec4(colour, alpha * .92);
}
#endif

#ifdef CITY
// The Teratourgeion's memorial city (2026-11-30, docs/design-plans/2026-11-30-teratourgeion.md step 3), drawn on the
// red mountain (material 3) as a pattern in the mountain's own coordinates: how far up (its distance from the centre,
// over its radius) and how far around. Terraces along the contours, each a lit flat top over a shadowed facade with
// rows of dark apertures; every sixth a broad pale avenue set with metal that glints in the sun; switchback ramps
// zig-zagging between terraces. Each part fades to its average once smaller than a pixel. Returns the colour, and in
// cityTilt how the terraces tilt the surface for the light.
const vec2 CITY_CENTRE = vec2(${(TERA.range * Math.sin(TERA.bearing * Math.PI / 180)).toFixed(4)}, ${(TERA.range * Math.cos(TERA.bearing * Math.PI / 180)).toFixed(4)});
const float CITY_RADIUS = ${TERA.radius.toFixed(3)};
const float CITY_HEIGHT = ${TERA.height.toFixed(3)};
// The steepest slope of the mountain's profile (km up per km across), with a margin, for mountainHit's steps.
const float CITY_STEEPEST = ${(() => {
    let m = 0;
    for (let i = 0; i < 4e3; i++) {
      const d = i / 4e3, e = 1 / 8e3;
      m = Math.max(m, Math.abs(TERA_PROFILE.shape(d + e) - TERA_PROFILE.shape(d - e)) / (2 * e));
    }
    return (m * TERA.height / TERA.radius * 1.3).toFixed(3);
  })()};
const float CITY_BASE = ${(-(TOWER.floorKm + EYE_KM)).toFixed(5)};   // the mountain's foot relative to the eye (km)
const float TIERS[${TERA.tiers.length}] = float[${TERA.tiers.length}](${TERA.tiers.map((v) => v.toFixed(3)).join(", ")});
const float TIER_LEDGE = ${TERA.ledge.toFixed(4)};
const float TIER_WALL = ${TERA.wall.toFixed(4)};
// The profile's warped distance (sim/terrain.js, the volcano block): held on each tier's ledge, hurried down its wall.
float cityWarp(float d) {
  float w = d;
  for (int k = 0; k < ${TERA.tiers.length} * uOne; k++)
    w += -clamp(d - TIERS[k], 0., TIER_LEDGE) + TIER_LEDGE / TIER_WALL * clamp(d - TIERS[k] - TIER_LEDGE, 0., TIER_WALL);
  return w;
}
// The mountain's height over its foot (0\u20131) at a fraction d of its radius from the centre, without its ribs and
// roughness (sim/terrain.js volcanoProfile: straight flanks between the tiers' edges).
const vec2 TERA_KNOTS[${TERA_PROFILE.knots.length}] = vec2[${TERA_PROFILE.knots.length}](${TERA_PROFILE.knots.map(([w, h]) => `vec2(${w.toFixed(5)}, ${h.toFixed(5)})`).join(", ")});
float cityShape(float d) {
  float w = cityWarp(d);
  if (w <= ${TERA.caldera.toFixed(3)})
    return TERA_KNOTS[0].y - ${TERA.calderaDepth.toFixed(3)} * (1. - pow(w / ${TERA.caldera.toFixed(3)}, 2.));
  for (int k = 1; k < ${TERA_PROFILE.knots.length} * uOne; k++)
    if (w <= TERA_KNOTS[k].x) {
      vec2 a = TERA_KNOTS[k - 1], b = TERA_KNOTS[k];
      return mix(a.y, b.y, (w - a.x) / max(b.x - a.x, 1e-6));
    }
  return 0.;
}
// A carved rock front in a cell (x across 0\u20131, y down 0\u20131, sun the sun's side as \u22121\u20131): a pale carved surround (jambs
// and lintel), a tall doorway with a rounded arch and a threshold, its inside darkest at the back with one sunlit
// reveal, and small windows above some. Returns (colour multiplier over the rock, how much is carved front).
// The last front's doorway and window masks, for the lights by night.
float frontDoor = 0., frontWindow = 0.;
vec2 carvedFront(vec2 q, float seed, float sun) {
  float frame = step(.12, q.x) * step(q.x, .88) * step(.08, q.y);
  // The doorway: centred, its arch's top a third of the way down, its foot at the bottom.
  float dx = (q.x - .5) / .13;
  float archTop = .36 + .1 * (1. - sqrt(max(1. - dx * dx, 0.)));
  float door = step(abs(dx), 1.) * step(archTop, q.y);
  // The surround: a band just outside the doorway, and a lintel above it.
  float surround = step(abs(dx), 1.45) * step(archTop - .06, q.y) * (1. - door);
  // Inside: darkest at the back, a sunlit reveal down one jamb.
  float reveal = smoothstep(.55, 1., dx * sign(sun + 1e-3)) * abs(sun);
  float inside = .08 + .14 * reveal + .05 * (1. - smoothstep(.5, 1., q.y));
  // A threshold step at the foot.
  float threshold = step(abs(dx), 1.7) * step(.93, q.y);
  // Windows above some doorways.
  float windows = step(.5, seed) * step(.16, q.y) * step(q.y, .26) * step(.5, fract(q.x * 3. + .5)) * step(.2, q.x) * step(q.x, .8);
  float shade = 1.;
  shade = mix(shade, 1.12, frame);
  shade = mix(shade, 1.3, surround + threshold);
  shade = mix(shade, .22, windows);
  shade = mix(shade, inside, door);
  frontDoor = door * frame;
  frontWindow = windows * frame;
  return vec2(shade, frame);
}
// The city's lights by night (step 4): warm, steady, coming on one by one through dusk and breathing very slowly,
// a memorial, not a bustle. Set by cityCity, added in main after the light.
vec3 cityGlow = vec3(0.);
const vec3 CITY_AMBER = vec3(1., .58, .26);
const vec3 CITY_GOLD = vec3(1., .82, .55);
// How lit one light is now (0\u20131): awake once the sun is deep enough for it (its own threshold, 0\u20139\xB0 down), breathing.
float cityLamp(float seed) {
  // Spread over the sun's first 17\xB0 below the horizon, each switching on crisply, so they come on one by one.
  float awake = smoothstep(seed * .29, seed * .29 + .012, -uSun.z + .005);
  return awake * (.82 + .18 * sin(uChurnSeconds * (.1 + .08 * seed) + seed * 40.));
}
// The mountain's exact outline (sawtooth fix, 2026-11-30): where the line of sight first meets the shader's copy of
// the mountain (horizontal km), or \u22121. Stepped through the mountain's bounds and refined by halving. The terrain
// grid sawed the near-vertical tier walls along the skyline into steps; this decides the outline instead.
float mountainHit(vec3 r) {
#ifdef LAB_NO_MOUNTAIN_EDGE
  return -2.;
#endif
  float horizontal = max(length(r.xy), 1e-4);
  vec2 along = r.xy / horizontal;
  float rise = r.z / horizontal;
  float a = dot(CITY_CENTRE, along), miss2 = dot(CITY_CENTRE, CITY_CENTRE) - a * a;
  if (miss2 > CITY_RADIUS * CITY_RADIUS) return -1.;
  float half_ = sqrt(CITY_RADIUS * CITY_RADIUS - miss2);
  float s0 = max(a - half_, 0.), s1 = a + half_;
  // Quickly out if the ray passes above the summit.
  if (rise * s0 > CITY_BASE + CITY_HEIGHT * 1.02 && rise >= 0.) return -1.;
  // Steps sized by the gap above the surface over the mountain's steepest slope (CITY_STEEPEST, km up per km across),
  // so no step can pass through a tier wall (sized by the gap alone, steps under a ledge jumped through the wall
  // inward of it, and those pixels fell back to plain hillside), never more than 400 m nor less than 30 m.
  float prev = s0, sAt = s0;
  for (int k = 1; k <= 220 * uOne; k++) {
    float d0 = length(along * sAt - CITY_CENTRE) / CITY_RADIUS;
    float gap = rise * sAt - (CITY_BASE + CITY_HEIGHT * cityShape(d0));
    prev = sAt;
    sAt += clamp(gap / (CITY_STEEPEST + abs(rise)), .03, .4);
    if (sAt > s1) return -1.;
    float d = length(along * sAt - CITY_CENTRE) / CITY_RADIUS;
    if (rise * sAt <= CITY_BASE + CITY_HEIGHT * cityShape(d)) {
      float lo = prev, hi = sAt;
      for (int m = 0; m < 10 * uOne; m++) {
        float mid = .5 * (lo + hi);
        float dm = length(along * mid - CITY_CENTRE) / CITY_RADIUS;
        if (rise * mid <= CITY_BASE + CITY_HEIGHT * cityShape(dm)) hi = mid; else lo = mid;
      }
      return hi;
    }
  }
  // Out of steps (a ray grazing the mountain for kilometres): undecided, so the terrain grid's answer stands.
  return -2.;
}

vec3 cityTilt = vec3(0.);
// The mountain's exact surface direction where the ray met it (the vista's normals vary column by column on the steep
// walls and streaked their light).
vec3 cityNormal = vec3(0., 0., 1.);
vec3 cityCity(vec3 r, float depthKm, vec3 rock) {
#ifdef LAB_NO_CITY_SURFACE
  return rock;
#endif
  cityTilt = vec3(0.);
  cityGlow = vec3(0.);
  float horizontal = max(length(r.xy), 1e-4);
  vec2 along2 = r.xy / horizontal;
  float rise = r.z / horizontal;
  // Where the ray meets the mountain itself, refined near the vista's depth (whose rows quantise depth).
  float lo = depthKm * .8, hi = depthKm * 1.2;
  for (int k = 0; k < 14 * uOne; k++) {
    float mid = .5 * (lo + hi);
    float d = length(along2 * mid - CITY_CENTRE) / CITY_RADIUS;
    if (rise * mid <= CITY_BASE + CITY_HEIGHT * cityShape(d)) hi = mid; else lo = mid;
  }
  float hitKm = hi;
  vec2 rel = along2 * hitKm - CITY_CENTRE;
  float fromCentre = length(rel);
  vec2 outward = rel / max(fromCentre, 1e-4);
  float d = fromCentre / CITY_RADIUS;
  float e = .0015;
  float slope = CITY_HEIGHT * (cityShape(d + e) - cityShape(d - e)) / (2. * e * CITY_RADIUS);
  cityNormal = normalize(vec3(-slope * outward, 1.));
  vec2 toEye = -CITY_CENTRE;
  float eyeAngle = atan(toEye.x, toEye.y);
  // Measured from the line toward the eye (angle \xD7 radius slants with height far round the mountain: everything
  // drawn along the contours leaned).
  float angle = atan(rel.x, rel.y);
  float turn = angle - eyeAngle;
  turn -= TAU * floor((turn + PI) / TAU);
  float around = turn * fromCentre;           // km along the contour
  float up = CITY_RADIUS - fromCentre;        // km up from the foot, across the ground
  // The caldera's rim, catching the pit's red light (stronger by night).
  // Only its very lip (spread over the outer cone, it painted the summit as a red disc).
  cityGlow = vec3(1., .2, .07) * .9 * exp(-pow((d - ${TERA.caldera.toFixed(3)}) / .006, 2.)) * (.3 + .7 * (1. - smoothstep(0., .3, uDay)));
  if (up < .05 || d < .11) return rock;
  vec3 view = r / length(r);
  // The mountain's own palette (sim/sites.js volcano colour and top), not the vista's colour: on the steep walls that
  // changed from one vista column to the next and streaked them like a barcode.
  rock = mix(vec3(${TERA.colour.map((v) => (v / 255).toFixed(3)).join(", ")}), vec3(${TERA.top.map((v) => (v / 255).toFixed(3)).join(", ")}), smoothstep(.8, .1, d));
  float footprint = hitKm * uPixel * inversesqrt(max(abs(dot(view, vec3(outward, 0.))) + .05, .05));
  float sunUp = smoothstep(-.02, .05, uSun.z);
  // The bare mountain: red rock with natural strata and mottling.
  float strata = noise(vec2(angle * 9., d * 70.)) * .6 + noise(vec2(angle * 31., d * 210.)) * .4;
  vec3 colour = rock * (.88 + .24 * strata);
  float shown = 1. - smoothstep(.3, .9, footprint / .12);   // detail about 120 m across
  float fine = 1. - smoothstep(.3, .9, footprint / .035);   // detail about 35 m across
  // The great tiers: which one (if any) this is on, and where on its ledge or wall.
  float ledge = 0., wall = 0., wallV = 0., ledgeU = 0., wallRadius = 1.;
  for (int k = 0; k < ${TERA.tiers.length} * uOne; k++) {
    float into = d - TIERS[k];
    if (into >= 0. && into < TIER_LEDGE) { ledge = 1.; ledgeU = into / TIER_LEDGE; }
    else if (into >= TIER_LEDGE && into < TIER_LEDGE + TIER_WALL) { wall = 1.; wallV = (into - TIER_LEDGE) / TIER_WALL; wallRadius = (TIERS[k] + TIER_LEDGE) * CITY_RADIUS; }
  }
  // Ledges: paved plazas, set with metal domes.
  if (ledge > 0.) {
    colour = mix(colour, rock * vec3(1.25, 1.12, 1.) * (.92 + .08 * strata), .8);
    vec2 cellAt = vec2(around / .3, ledgeU * TIER_LEDGE * CITY_RADIUS / .3);
    vec2 cell = floor(cellAt), inCell = fract(cellAt) - .5;
    float has = step(.55, forestHash(cell + 21.));
    float r2 = dot(inCell, inCell) / .09;
    if (has > 0. && r2 < 1.) {
      vec3 n = normalize(vec3(outward * inCell.y + vec2(outward.y, -outward.x) * inCell.x, sqrt(1. - r2) * .3));
      float glint = pow(max(0., dot(reflect(view, n), uSun)), 30.) * sunUp;
      colour = mix(colour, vec3(.7, .62, .46) * (.6 + .4 * max(dot(n, uSun), 0.)), fine * .9) + glint * vec3(2.2, 1.9, 1.3) * max(fine, .4);
    }
  }
  // Walls: rock-cut fronts with doorways and columns, a metal lip along the top.
  if (wall > 0.) {
    // A fixed grid of cells, each front a varying width centred in its cell (widths chosen per block and used to lay
    // out the cells jumped at every block's edge and left sliver fronts: a barcode).
    // Along the wall by bearing from the eye (scaled to km at the wall's nearest point), so a front's sides stand
    // plumb in the view: the walls slope, and laid out round the mountain the doorways leaned off to the sides.
    vec2 hitAt = along2 * hitKm;
    float fromEye = atan(hitAt.x, hitAt.y) - atan(CITY_CENTRE.x, CITY_CENTRE.y);
    fromEye -= TAU * floor((fromEye + PI) / TAU);
    float wallAround = fromEye * (length(CITY_CENTRE) - wallRadius);
    float cell = floor(wallAround / .4);
    float seed = forestHash(vec2(cell, 7.));
    float width = .45 + .4 * forestHash(vec2(cell, 3.));
    vec2 q = vec2((fract(wallAround / .4) - .5) / width + .5, wallV);
    float sunSide = dot(uSun.xy, vec2(outward.y, -outward.x)) / max(length(uSun.xy), 1e-3);
    vec2 front = carvedFront(q, seed, sunSide) * step(.6, seed) * step(0., q.x) * step(q.x, 1.);
    float fronted = step(.6, seed);
    // Lit doorways and windows; far off, their average.
    float doorLit = cityLamp(forestHash(vec2(cell, 31.))) * step(.15, forestHash(vec2(cell, 17.)));
    // Far off, an even mean (per front, it came out as patchy bars).
    float glowDoor = mix(.035, frontDoor * fronted * doorLit, fine);
    float glowWindow = mix(.008, frontWindow * fronted * doorLit, fine);
    // Lamps along the wall's metal lip, every 150 m.
    float lampX = (fract(wallAround / .15) - .5) * .15, lampY = (wallV - .06) * .3;
    // Pinpoints at least a pixel across, keeping most of their brightness far off (averaged, they vanished).
    float lampW = max(.012, uPixel * .9 * hitKm);
    float lamp = exp(-(lampX * lampX + lampY * lampY) / (lampW * lampW)) * mix(.65, 1., min(1., .012 / lampW))
      * cityLamp(forestHash(vec2(floor(wallAround / .15), 53.)));
    cityGlow += CITY_AMBER * (1.4 * glowDoor + .9 * glowWindow) + CITY_GOLD * 1.6 * lamp;
    colour = rock * .7;
    colour = mix(colour, rock * .7 * front.x, front.y * fine);
    float lip = 1. - smoothstep(.06, .12, wallV);
    float lipGlint = pow(max(0., dot(reflect(view, normalize(vec3(outward * .6, .8))), uSun)), 25.) * sunUp;
    colour = mix(colour, vec3(.74, .64, .45), lip * .85) + lip * lipGlint * vec3(2., 1.7, 1.1);
  }
  // Between the tiers: patches of inbuilt edifices, carved fronts and dark burrow mouths, ending raggedly.
  if (ledge == 0. && wall == 0.) {
    float quarter = smoothstep(.6, .7, noise(vec2(angle * 3.2 + 4., d * 13.)) + .15 * noise(vec2(angle * 14., d * 60.)));
    if (quarter > 0.) {
      float rowH = .14 + .1 * forestHash(vec2(floor(angle * 3.2), floor(d * 13.)));
      float rowAt = up / rowH;
      float along_ = around / .3 + floor(rowAt) * .37;
      float cell = floor(along_);
      float seed = forestHash(vec2(cell, floor(rowAt)));
      float width = .5 + .4 * forestHash(vec2(cell + 9., floor(rowAt)));
      vec2 q = vec2((fract(along_) - .5) / width + .5, fract(rowAt));
      float sunSide = dot(uSun.xy, vec2(outward.y, -outward.x)) / max(length(uSun.xy), 1e-3);
      vec2 front = carvedFront(vec2(q.x, 1. - q.y), seed, sunSide) * step(.55, seed) * step(0., q.x) * step(q.x, 1.);
      colour = mix(colour, colour * front.x, front.y * quarter * fine);
      // Burrow mouths between the fronts.
      vec2 b = vec2(around / .05, up / .05);
      float burrow = step(.88, forestHash(floor(b))) * step(length(fract(b) - .5), .3);
      colour = mix(colour, rock * .12, burrow * quarter * fine * (1. - front.y));
      // Some fronts and burrow mouths glow; far off, a soft glow over the inhabited quarter.
      float frontLit = cityLamp(forestHash(vec2(cell, floor(rowAt) + 71.))) * step(.3, forestHash(vec2(cell, floor(rowAt) + 13.)));
      float burrowLit = cityLamp(forestHash(floor(b) + 5.)) * step(.65, forestHash(floor(b) - 3.));
      float near = mix(.03, (frontDoor + .6 * frontWindow) * step(.55, seed) * frontLit, fine) + mix(.006, burrow * (1. - front.y) * burrowLit, fine);
      cityGlow += CITY_AMBER * 1.3 * near * quarter;
      // Metal bands across some fronts.
      float band = step(.75, seed) * step(.12, q.y) * step(q.y, .18) * front.y;
      float bandGlint = pow(max(0., dot(reflect(view, normalize(vec3(outward * .5, .85))), uSun)), 25.) * sunUp;
      colour = mix(colour, vec3(.72, .63, .46), band * quarter * shown) + band * quarter * bandGlint * vec3(1.8, 1.5, 1.);
    }
    // Fumaroles: sulphur-stained crusts around dark vents, mostly higher up.
    // Small, broken crusts (a few hundred metres), each torn by finer noise, around a dark vent.
    float ventField = noise(vec2(angle * 16. - 2., d * 75.));
    float torn = noise(vec2(angle * 70. + 5., d * 320.));
    float vent = smoothstep(.78, .86, ventField) * smoothstep(.35, .6, torn) * (1. - smoothstep(.45, .75, d));
    float ventCore = smoothstep(.93, .96, ventField) * (1. - smoothstep(.45, .75, d));
    colour = mix(colour, vec3(.8, .74, .42) * (.75 + .25 * strata), vent * .65 * fine);
    colour = mix(colour, rock * .35, ventCore * fine * .8);
  }
  // The grand stair, straight up from the park's path, and three switchback roads zig-zagging up the faces.
  float stairOff = abs(turn) * fromCentre;
  // Narrow, with darker parapet edges and a paler landing every few hundred metres.
  // About 28 m wide, as the processional way that leads to it (sim/sites.js park.way).
  float stair = 1. - smoothstep(.0135, .0155, stairOff);
  float parapet = smoothstep(.0118, .0128, stairOff) * stair;
  float landing = step(.85, fract(up / .35));
  vec3 steps = rock * vec3(1.28, 1.15, 1.02) * (.9 + .1 * step(.5, fract(up / .015))) * (1. + .08 * landing);
  colour = mix(colour, mix(steps, rock * .55, parapet), stair * shown);
  // Paired lamps at each landing up the stair.
  float stairLampY = (fract(up / .35) - .92) * .35, stairLampX = stairOff - .0145;
  float stairW = max(.004, uPixel * .9 * hitKm);
  float stairLamp = exp(-(stairLampX * stairLampX + stairLampY * stairLampY) / (stairW * stairW)) * mix(.65, 1., min(1., .01 / stairW));
  cityGlow += CITY_GOLD * 1.8 * stairLamp * cityLamp(forestHash(vec2(floor(up / .35), 91.)));
  // Two switchback roads, one either side of the stair, climbing in broad zig-zags: legs about 1.6 km side to side,
  // five per radius, 150 m wide, pale stone with a dark cut along the uphill side (so they
  // read as terraces carved into the slope, not paint) and a kerb on the other; where a road meets a tier wall it
  // passes under it; by night lamps every 150 m along it.
  float road = 0., cut = 0., kerb = 0., portal = 0., roadLamp = 0.;
  for (int k = 0; k < 2 * uOne; k++) {
    float side = k == 0 ? -1. : 1.;
    float phase = d * 5. + (side > 0. ? .25 : .75);
    float tri = abs(fract(phase) - .5) * 2.;
    float dPdD = (fract(phase) < .5 ? -1. : 1.) * 5. * 2. * 2.6 * CITY_RADIUS / CITY_RADIUS;   // the leg's slant
    // About 9\xB0 round the mountain from the stair either side (the park is so close to the foot that further round
    // they were out of view), zig-zagging 1.6 km side to side.
    float path = side * .16 * fromCentre + (tri - .5) * 1.6;
    float off = around - path;
    float a = abs(off);
    float onRoad = 1. - smoothstep(.09, .1, a);
    float uphill = step(0., off * sign(dPdD));
    road = max(road, onRoad);
    cut = max(cut, uphill * smoothstep(.092, .1, a) * (1. - smoothstep(.1, .13, a)));
    kerb = max(kerb, (1. - uphill) * smoothstep(.092, .1, a) * (1. - smoothstep(.1, .108, a)));
    // Lamps along the middle of the road, every 150 m, pinpoints at least a pixel across.
    float lampX = (fract(around / .15) - .5) * .15, lampY = off;
    float lampW = max(.012, uPixel * .9 * hitKm);
    roadLamp = max(roadLamp, exp(-(lampX * lampX + lampY * lampY) / (lampW * lampW)) * (1. - wall) * (1. - ledge)
      * cityLamp(forestHash(vec2(floor(around / .15), floor(d * 40.) + side * 7.))));
  }
  float open_ = (1. - wall) * (1. - ledge);
  colour = mix(colour, rock * .32, cut * shown * open_);
  colour = mix(colour, rock * .62, kerb * shown * open_);
  colour = mix(colour, vec3(.62, .46, .36) * (.94 + .06 * step(.5, fract(up / .02))), road * shown * open_);
  cityGlow += CITY_GOLD * 1.5 * roadLamp;
  return colour;
}

// The fumes (step 5): vapour from the vents and the summit's ash plume, each a column in the eye's frame (base, height,
// lean), met by the view ray at its closest approach; density across the column, fading up it, churning upward on
// wall-clock time; hidden where the ground is nearer than the column. Returns (colour, opacity).
const vec4 VENTS[${TERA_VENTS.length}] = vec4[${TERA_VENTS.length}](${TERA_VENTS.map((v) => "vec4(" + v.map((x) => x.toFixed(4)).join(", ") + ")").join(", ")});
const vec2 FUME_WIND = vec2(.55, .35);   // lean per km of rise (east, north)
// Closest approach of the view ray (from the eye, unit dir) to the segment base\u2192top: (distance, along the segment
// 0\u20131, along the ray km).
vec3 fumeApproach(vec3 dir, vec3 base, vec3 top) {
  vec3 u = top - base;
  float b = dot(dir, u), c = dot(u, u), d = dot(dir, base), e = dot(u, base);
  float denom = max(c - b * b, 1e-6);
  float sAt = clamp((b * d - e) / denom, 0., 1.);
  float tAt = max(dot(dir, base + u * sAt), 0.);
  return vec3(length(dir * tAt - (base + u * sAt)), sAt, tAt);
}
vec4 fumeColumn(vec3 dir, float hitKm, vec3 base, float rise, float width, float seed, float spread) {
  vec3 top = base + vec3(FUME_WIND * rise, rise);
  vec3 a = fumeApproach(dir, base, top);
  float horizontalT = a.z * length(dir.xy);
  if (horizontalT > hitKm + .05) return vec4(0.);
  float w = width * (1. + spread * a.y);
  float across = a.x / w;
  if (across > 2.2) return vec4(0.);
  float t = uChurnSeconds;
  vec2 q = vec2(across * 1.3 + seed * 17., a.y * rise / w * 1.2 - t * .25 / (1. + spread));
  q += (vec2(noise(q * .6 + 3.), noise(q * .6 - 7.)) - .5) * 1.4;
  float churn = noise(q) * .5 + noise(q * 2.3 + 5.) * .3 + noise(q * 5.1 - 2.) * .2;
  // Billowing edges: the column's width wanders with the churn.
  float density = exp(-across * across * 1.4 / (.75 + .5 * churn)) * smoothstep(0., .06, a.y) * (1. - smoothstep(.6, 1., a.y)) * (.45 + .9 * churn);
  return vec4(churn, a.y, density, 0.);
}
vec4 fumeColumnStraight(vec3 dir, float hitKm, vec3 base, vec3 top, float width, float seed, float spread) {
  vec3 a = fumeApproach(dir, base, top);
  if (a.z * length(dir.xy) > hitKm + .05) return vec4(0.);
  float rise = length(top - base);
  float w = width * (1. + spread * a.y);
  float across = a.x / w;
  if (across > 2.2) return vec4(0.);
  float t = uChurnSeconds;
  vec2 q = vec2(across * 1.3 + seed * 17., a.y * rise / w * 1.2 - t * .25 / (1. + spread));
  q += (vec2(noise(q * .6 + 3.), noise(q * .6 - 7.)) - .5) * 1.4;
  float churn = noise(q) * .6 + noise(q * 2.3 + 5.) * .4;
  float density = exp(-across * across * 1.6) * (.45 + .9 * churn);
  return vec4(churn, a.y, density, 0.);
}
vec4 cityFumes(vec3 r, float hitKm) {
#ifdef LAB_NO_FUMES
  return vec4(0.);
#endif
  vec3 dir = r / length(r);
  float sunUp = smoothstep(-.04, .05, uSun.z);
  float night = 1. - smoothstep(0., .3, uDay);
  vec3 colour = vec3(0.);
  float clear = 1.;
  // The vents: pale vapour, sunlit by day, faintly amber from the city by night.
  for (int k = 0; k < ${TERA_VENTS.length} * uOne; k++) {
    vec4 v = VENTS[k];
    vec4 f = fumeColumn(dir, hitKm, v.xyz, .9 + 1.2 * v.w, .07 + .06 * v.w, v.w, 3.);
    float alpha = clamp(f.z * .55, 0., .8);
    if (alpha < .003) continue;
    vec3 vapour = vec3(.86, .85, .82) * (.18 + .8 * uDay + .15 * sunUp * f.x) + CITY_AMBER * .22 * night * (1. - f.y);
    colour += clear * alpha * vapour;
    clear *= 1. - alpha;
  }
  // The summit's ash plume: from the caldera, rising high, widening and leaning; dark, lit sunward, glowing orange
  // from the caldera at its foot by night.
  // It rises straight out of the pit first, wide and heavy (leaning from the ground, it came out of the caldera
  // already slanting off to one side), then bends downwind higher up. Lit red from the pit below.
  vec3 pit = vec3(CITY_CENTRE, CITY_BASE + CITY_HEIGHT * cityShape(0.));
  float rimZ = CITY_BASE + CITY_HEIGHT * cityShape(${TERA.caldera.toFixed(3)});
  vec3 bend = pit + vec3(0., 0., rimZ - pit.z + 7.);
  // Denser and smokier (the user, 2026-12-01): wider, more opaque, darker cores.
  vec4 lower = fumeColumnStraight(dir, hitKm, pit, bend, 2.6, .37, 1.3);
  vec4 upper = fumeColumn(dir, hitKm, bend - vec3(0., 0., 1.5), 30., 5.5, .61, 2.4);
  for (int k = 0; k < 2 * uOne; k++) {
    vec4 f = k == 0 ? lower : upper;
    float height = k == 0 ? f.y * (bend.z - pit.z) : bend.z - pit.z - 1.5 + f.y * 30.;
    float plumeAlpha = clamp(f.z * 1.5, 0., .97);
    if (plumeAlpha < .003) continue;
    vec3 ash = vec3(.17, .14, .13) * (.2 + .8 * uDay) * (.7 + .5 * f.x) + vec3(.55, .47, .4) * sunUp * (.15 + .5 * f.x * f.x) * (.4 + .6 * uDay);
    // The pit's red light on its underside, by day and stronger by night.
    float underlit = exp(-max(height - (rimZ - pit.z), 0.) / 4.) * (.35 + .65 * night);
    ash += vec3(1., .18, .06) * 1.1 * underlit * (.55 + .45 * f.x);
    colour += clear * plumeAlpha * ash;
    clear *= 1. - plumeAlpha;
  }
  // The pit's glow welling up above the rim: a red halo, day and night.
  vec3 toRim = vec3(CITY_CENTRE, rimZ + .6);
  float rimAngle = acos(clamp(dot(dir, normalize(toRim)), -1., 1.));
  float halo = exp(-pow(rimAngle / .045, 2.)) * .8 + exp(-rimAngle / .03) * .5;
  // Air above the pit: hidden by the mountain's face in front of it (painted over the face, it read as a red disc).
  halo *= step(length(toRim.xy) - 1.5, hitKm) * (.35 + .65 * night);
  colour += clear * vec3(1., .2, .07) * halo;
  clear *= 1. - clamp(halo * .4, 0., .5);
  float opacity = 1. - clear;
  return vec4(opacity > 1e-4 ? colour / opacity : vec3(0.), opacity);
}

// The black stone towers (step 6): colossal, in and beyond the hills behind the park, rising from them (their feet
// hidden by the ridges in front). Each rises in stages, narrowing at every setback, to a gold crown band and a
// pyramidal pinnacle; some carry an open lantern stage below the crown. Polished black stone reflecting the sky, with
// shallow vertical ribs and a fine gold inlay at each setback; by night thin lit slits up the faces and the lanterns
// glowing. Found by stepping the line of sight through each tower's bounds and refining by halving (setbacks and a
// pyramid have no simple exact meeting). Returns whether a tower is met before the ground, and its colour in out.
const vec4 BLACK_TOWERS[${TERA_TOWERS.length}] = vec4[${TERA_TOWERS.length}](${TERA_TOWERS.map((t) => "vec4(" + t.slice(0, 4).map((x) => x.toFixed(4)).join(", ") + ")").join(", ")});
const vec3 BLACK_TOWER_FORM[${TERA_TOWERS.length}] = vec3[${TERA_TOWERS.length}](${TERA_TOWERS.map((t, i) => "vec3(" + [0.3 + i * 0.7, t[4], t[5]].map((x) => x.toFixed(3)).join(", ") + ")").join(", ")});   // turn, stages, lantern
const float BLACK_TOWER_FOOT = -2.;   // km relative to the eye: where the stages are measured from (well below the hills)
// The half-width (km) at height z of tower k (its foot half-width w, top zt, stages n); 0 above the pinnacle.
float towerWidth(float z, float w, float zt, float n) {
  float f = (z - BLACK_TOWER_FOOT) / (zt - BLACK_TOWER_FOOT);
  if (f < 1.) {
    float stage = floor(max(f, 0.) * n);
    return w * (1. - .22 * stage) * (1. - .05 * fract(max(f, 0.) * n));
  }
  // Art deco: a stepped crown (three quick setbacks, each half its width tall) and then a slender needle spire.
  float topW = w * (1. - .22 * (n - 1.)) * .95;
  float above = (z - zt) / topW;
  if (above < 1.5) return topW * (.78 - .2 * floor(above / .5));
  if (above < 5.5) return topW * .045 * (1. - (above - 1.5) / 4.4);
  return 0.;
}
bool towerInside(vec3 p, vec4 tw, vec3 form, mat2 rot) {
  vec2 q = rot * (p.xy - tw.xy);
  float hw = towerWidth(p.z, tw.w, CITY_BASE + tw.z, form.y);
  return max(abs(q.x), abs(q.y)) < hw;
}
bool blackTower(vec3 r, float hitKm, out vec3 colour) {
#ifdef LAB_NO_BLACK_TOWERS
  return false;
#endif
  colour = vec3(0.);
  vec3 dir = r / length(r);
  float best = 1e9;
  int which = -1;
  for (int k = 0; k < ${TERA_TOWERS.length} * uOne; k++) {
    vec4 tw = BLACK_TOWERS[k];
    vec3 form = BLACK_TOWER_FORM[k];
    mat2 rot = mat2(cos(form.x), sin(form.x), -sin(form.x), cos(form.x));
    // The bounds: a circle round the widest stage, crossed by the ray (horizontally).
    vec2 c = tw.xy;
    float reach = tw.w * 1.5;
    vec2 d2 = dir.xy / max(length(dir.xy), 1e-5);
    float along = dot(c, d2), miss2 = dot(c, c) - along * along;
    if (miss2 > reach * reach) continue;
    float half_ = sqrt(reach * reach - miss2);
    float s0 = max(along - half_, 0.), s1 = along + half_;   // horizontal km
    float rise = dir.z / max(length(dir.xy), 1e-5);
    float prev = s0;
    for (int j = 0; j <= 20 * uOne; j++) {
      float sAt = mix(s0, s1, float(j) / 20.);
      vec3 p = vec3(d2 * sAt, rise * sAt);
      if (towerInside(p, tw, form, rot)) {
        float lo = prev, hi = sAt;
        for (int m = 0; m < 6 * uOne; m++) {
          float mid = .5 * (lo + hi);
          if (towerInside(vec3(d2 * mid, rise * mid), tw, form, rot)) hi = mid; else lo = mid;
        }
        if (hi < best) { best = hi; which = k; }
        break;
      }
      prev = sAt;
    }
  }
  if (which < 0 || best > hitKm) return false;
  vec4 tw = BLACK_TOWERS[which];
  vec3 form = BLACK_TOWER_FORM[which];
  mat2 rot = mat2(cos(form.x), sin(form.x), -sin(form.x), cos(form.x));
  mat2 back = mat2(cos(form.x), -sin(form.x), sin(form.x), cos(form.x));
  float rise = dir.z / max(length(dir.xy), 1e-5);
  vec2 d2 = dir.xy / max(length(dir.xy), 1e-5);
  vec3 p = vec3(d2 * best, rise * best);
  vec2 q = rot * (p.xy - tw.xy);
  float zt = CITY_BASE + tw.z;
  float hw = max(towerWidth(p.z, tw.w, zt, form.y), 1e-4);
  bool xFace = abs(q.x) > abs(q.y);
  vec2 nLocal = xFace ? vec2(sign(q.x), 0.) : vec2(0., sign(q.y));
  float across = (xFace ? q.y : q.x) / hw;   // \u22121\u20131 across the face
  float topW = tw.w * (1. - .22 * (form.y - 1.)) * .95;
  float above = (p.z - zt) / topW;            // crown steps 0\u20131.5, needle above
  float needle = step(1.5, above);
  vec3 normal = normalize(vec3(back * nLocal, 0.));
  float f = (p.z - BLACK_TOWER_FOOT) / (zt - BLACK_TOWER_FOOT);
  float stageF = fract(f * form.y);
  float sunUp = smoothstep(-.02, .05, uSun.z);
  float night = 1. - smoothstep(0., .3, uDay);
  float awake = cityLamp(fract(float(which) * .37 + .2));
  // Polished black stone: the sky mirrored, a sharp glint of sun.
  vec3 reflected = reflect(dir, normal);
  float fresnel = .05 + .45 * pow(1. - max(dot(-dir, normal), 0.), 4.);
  vec3 skyIn = uSkyColor + uLowColor * exp(-max(0., reflected.z) * 7.);
  float glint = pow(max(dot(reflected, uSun), 0.), 90.) * sunUp;
  colour = vec3(.022, .02, .026) * (.3 + .7 * uDay) + skyIn * fresnel + vec3(1., .95, .85) * glint * 2.5;
  vec3 gold = vec3(.72, .58, .3) * (.25 + .9 * max(dot(normal, uSun), 0.) * sunUp) + vec3(1., .9, .6) * glint * 2.;
  // A pixel across the face, in the face's own units (across: half-widths; up: stages), so thin lines keep at least a
  // pixel's width and dim to match (thinner, they broke into dashes far off).
  // (Seen at an angle, a face is squeezed across: its lines come closer than its width suggests.)
  float pxAcross = uPixel * best / hw / max(abs(dot(dir, normal)), .08);
  // Once its lines are only a pixel or two apart, a face's detail fades to its average glow (drawn apart, they
  // flickered into each other far off).
  float faceDetail = 1. - smoothstep(.12, .35, pxAcross);
  float pxUp = uPixel * best / (zt - BLACK_TOWER_FOOT) * form.y;
  // A line of half-width w at distance x from its centre, widened to a pixel and dimmed to keep its light.
  #define TOWER_LINE(x, w, px) ((1. - smoothstep(max(w, (px) * .7) * .6, max(w, (px) * .7), (x))) * min(1., (w) / max(w, (px) * .7)))
  // Strong verticals: corner piers, slightly paler, edged in gold; two fine gold lines up every stage.
  float aa = abs(across);
  float pier = smoothstep(.8, .84, aa);
  float pierEdge = TOWER_LINE(abs(aa - .82), .03, pxAcross);
  float lines = TOWER_LINE(abs(aa - .4), .025, pxAcross);
  colour = mix(colour, colour * 1.6 + vec3(.012), pier);
  colour = mix(colour, gold, mix(.12, max(pierEdge, lines * (1. - pier)), faceDetail) * (1. - needle));
  // Gold inlay at each setback, and gilded crown steps' edges.
  float inlay = TOWER_LINE(stageF, .025, pxUp) * step(f, 1.) * step(.5, f * form.y);
  float crownEdge = step(0., above) * (1. - needle) * (1. - smoothstep(.0, .06, fract(above / .5)));
  colour = mix(colour, gold, max(inlay, crownEdge));
  colour = mix(colour, gold * .9, needle);
  // The lantern: an open band near the top of the last stage, between the piers.
  // The lantern: most of the last stage open between its corner piers (large enough for its deco grille to read):
  // seven gold mullions, two transoms, and a stepped head rising to the middle, each line at least a pixel wide.
  float lanternStage = form.z * step(1. - 1. / form.y, f) * step(f, 1.);
  float lanternOpen = lanternStage * step(aa, .76) * step(.16, stageF) * step(stageF, .86);
  float slot = fract((across + .76) / 1.52 * 7.);
  float mullion = TOWER_LINE(abs(slot - .5) * 1.52 / 7., .022, pxAcross);
  float transom = max(TOWER_LINE(abs(stageF - .4), .01, pxUp), TOWER_LINE(abs(stageF - .62), .01, pxUp));
  // The head: stepped down from the centre in three steps (a ziggurat of gold bars above the glass).
  float headLine = .86 - .06 * min(floor(aa / .25), 3.);
  float head = step(headLine, stageF);
  float grille = mix(.35 * lanternOpen, max(max(mullion, transom), head) * lanternOpen, faceDetail);
  // Warm glass, brighter toward the bottom, as if lit from within.
  vec3 glass = mix(vec3(.012, .01, .014) + skyIn * .1, vec3(1., .8, .48) * (.6 + .5 * (1. - stageF)), night * awake);
  colour = mix(colour, glass, lanternOpen);
  colour = mix(colour, gold * (1. - .5 * night) + vec3(.35, .22, .08) * night * awake, grille);
  float strip = TOWER_LINE(aa, .07, pxAcross) * step(f, 1.) * (1. - lanternOpen) * step(.04, stageF);
  colour += vec3(1., .84, .55) * mix(.1 * step(f, 1.) * (1. - lanternOpen), strip, faceDetail) * night * awake * (.35 + .9 * f);
  float crownLit = step(0., above) * (1. - needle) * (1. - fract(above / .5));
  colour += vec3(1., .78, .45) * crownLit * night * awake * .55;
  float beacon = needle * smoothstep(5.1, 5.45, above);
  colour += vec3(1., .9, .7) * beacon * night * awake * 2.5;
  float hz = (1. - exp(-best * .009)) * (.24 + .32 * uDay) * .5;
  colour = mix(colour, uSkyColor + uLowColor * .35, hz);
  return true;
}

#endif

// The Teratourgeion's air (2026-12-01): a slightly reddish cast to its sky and haze, the forge's smoke in it.
vec3 farAir(vec3 c) {
  if (!uFarSite) return c;
  return mix(c, c * vec3(1.4, .74, .6) + vec3(.07, .012, 0.) * (.15 + uDay), .7);
}

${PROJECTION_GLSL}

#ifdef DRAKON_PASS
// The Drakon pass (2026-12-10): this same source with DRAKON_PASS defined compiles to a program that only shades
// Drakon's disc, into a texture the scene then reads (uDisc). Direct3D's compiler (Windows, through ANGLE) took about
// 4 s over Drakon in the plain scene shader and over 13 s in a site variant (its time grows much faster than the
// code), and every variant compiled it again; now it compiles once. Each pixel the scene will read is written here:
// the same conditions as the scene's giant branch (in front of the exact limb, above Theoria's sea horizon, not behind
// terrain; at the Teratourgeion its mountain's exact outline can bring back sky where the grid has a hit, so there it
// is shaded regardless).
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  float giantCos = dot(r, uGiant);
  fragColor = vec4(0.);
  if (giantCos <= uGiantLimit || giantCos <= uExactLimb || (uRim && r.z <= uSeaHorizon)) return;
  if (!uFarSite && sampleVista(r).hit) return;
  float miss = max(0., 1. - giantCos * giantCos);
  float intercept = giantCos - sqrt(max(0., uSize * uSize - miss));
  vec3 n = (intercept * r - uGiant) / uSize;
  float limb = clamp(1. + dot(n, r), 0., 1.);
  // One pixel's footprint on the disc, in giant radii (foreshortened toward the limb), then in map texels (latitude).
  float pixelOnDisc = uPixel * intercept / uSize / max(.05, 1. - limb);
  fragColor = vec4(drakonSurface(n, limb, pixelOnDisc * float(uCloudSize.y) / PI, r), 1.);
}
#else
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  float sunCos = dot(r, uSun);
  float giantCos = dot(r, uGiant);
  float vx = uv.x / uPlane * .51, vy = uv.y / uPlane * .66;
  float vig = 1. - .10 * min(1., vx * vx + vy * vy);

  // A. Terrain (render-map \xA71.4, handoff 1180\u20131204).
  VistaHit h = sampleVista(r);
#ifdef CITY
  // The mountain's outline from its exact shape (mountainHit), not the terrain grid's steps.
  if (uFarSite) {
    float m = mountainHit(r);
    // The exact mountain wins wherever it is met (the grid's own rougher copy poked through the walls as stray
    // triangles), unless something else (the park, a nearer hill) stands in front.
    if (m > 0. && (!h.hit || h.material == 3 || h.depth > m)) {
      h.hit = true; h.depth = m; h.material = 3; h.valley = 0.; h.color = vec3(.5, .22, .15);
    } else if (m > -1.5 && m < 0. && h.hit && h.material == 3) {
      // A grid tooth past the true edge: what lies behind it is what the grid shows just above (sky or a farther hill).
      vec3 upward = normalize(vec3(0., 0., 1.) - r * r.z);
      VistaHit behind;
      behind.hit = false;
      for (int k = 1; k <= 8 * uOne; k++) {
        behind = sampleVista(normalize(r + upward * uPixel * 2. * float(k)));
        if (!behind.hit || behind.material != 3) break;
      }
      // Still the grid's mountain above: this is where its foothills merge into the mountain's foot (the grid's copy
      // is wider there than the exact one); draw it as plain hillside, not city (city patterns on it came out as a
      // garbled band where the tiers meet the hills).
      if (behind.hit && behind.material == 3) { behind = h; behind.material = 0; }
      h = behind;
    }
  }
#endif
#ifdef CITY
  {
    vec3 towerColour;
    if (blackTower(r, h.hit ? h.depth : 1e9, towerColour)) { fragColor = vec4(vig * towerColour, 1.); return; }
  }
#endif
  // The heaviest site parts are called once each, here, for every pixel that uses them: Direct3D's compiler copies a
  // function into each place it is called, and these were called from two places (measured 2026-12-10: that cost
  // about 6 s of compiling for Theoria and 4.5 s for the Teratourgeion in Firefox).
#ifdef CLOUDS
  // Theoria's sea of clouds and its glory: over its terrain and over the far ground below its sea horizon. Its plume:
  // over the sky and Drakon above that horizon.
  vec4 deck = vec4(0.), deckHalo = vec4(0.), smoke = vec4(0.);
  if (uRim) {
    if (h.hit || r.z < uSeaHorizon) {
      deck = cloudDeck(r, h.hit ? h.depth : 1e9);
      deckHalo = glory(r) * deck.a;
    } else smoke = plume(r);
  }
#endif
#ifdef CITY
  // The Teratourgeion's fumes: over its terrain and over the open sky (not over Drakon's disc).
  vec4 fume = vec4(0.);
  if (h.hit || giantCos <= uGiantLimit) fume = cityFumes(r, h.hit ? h.depth : 1e9);
#endif
  if (h.hit) {
    // The Alsos forest: crowns over the canopy ground (forestCanopy), which also tilt the surface for the light.
    vec3 groundColour = h.color;
    // Only in the forest variant of this shader (FOREST defined): the forest code is otherwise never called, so the
    // compiler drops it and the other sites never pay for it.
#ifdef CITY
    if (h.material == 3) {
      cityNormal = h.normal;
      groundColour = cityCity(r, h.depth, h.color);
      h.normal = cityNormal;
    }
#endif
#ifdef FOREST
    if (uForest && h.material == 2) {
      vec4 canopy = forestCanopy(r, h.depth, h.normal, h.color, h.valley);
      groundColour = canopy.rgb;
      h.normal = normalize(h.normal + forestTilt);
    }
#endif
    float diffuse = max(0., dot(h.normal, uSun));
#ifdef FOREST
    // Bare winter forest shows the land's shape: its relief shading stronger.
    if (uForest && h.material == 2) diffuse = mix(diffuse, smoothstep(0., .9, diffuse) * 1.15, forestBare);
#endif
    float skylight = .24 * uDay * smoothstep(18., 82., h.depth) + uFarSkylight;
    float light = .14 + .38 * uDay + .46 * uDay * diffuse + skylight;
    // Thinner air at Theoria: less haze over its terrain.
    // Thinner air at Theoria, and less at the Teratourgeion too (its highlands should keep their red).
    float haze = (1. - exp(-h.depth * .009)) * (.24 + .32 * uDay) * (uRim ? .55 : (uFarSite ? .5 : 1.));
    vec3 lit = groundColour * light;
    if (uForest) {
      // The Alsos by night (step 7): instead of the flat grey ambient, a dim, cool light from the sky overhead, so crown
      // tops catch a little and the gaps and crown sides fall to near black.
      float night = 1. - smoothstep(0., .5, uDay);
      float fromAbove = .25 + .75 * pow(max(h.normal.z, 0.), 3.);
      vec3 nightLit = groundColour * NIGHT_SKY * fromAbove;
      lit = mix(lit, nightLit + groundColour * (light - .14), night);
    }
#ifdef FOREST
    // The moss and lichen glow by night, under the haze and mist.
    if (uForest) lit += forestGlow;
#endif
#ifdef CITY
    // The memorial city's lights.
    if (h.material == 3) lit += cityGlow;
#endif
    // Alpenglow (low-sun effects step 4): Theoria's summit keeps the last light after the clouds below have gone into
    // shadow, its snow and rock glowing rose on the faces toward the sunset.
    if (uRim) {
      float glow = smoothstep(-.06, -.005, uSun.z) * (1. - smoothstep(.02, .09, uSun.z)) * (1. - smoothstep(6., 20., h.depth));
      vec3 sunward = normalize(vec3(uSun.xy, .35));
      lit += groundColour * vec3(1., .45, .42) * glow * (.2 + .9 * max(dot(h.normal, sunward), 0.));
    }
    vec3 col = mix(lit, farAir(uSkyColor + uLowColor * .35), haze);
    if (uForest) {
      // Aerial perspective: each ridge paler and bluer than the one in front.
      float aerial = 1. - exp(-h.depth * ${ALSOS_HAZE.toFixed(4)});
      // The sea keeps more of its own darker blue (hazed as fully as the land, the far sea, land and mist all became
      // one pale band at the horizon).
      float aerialGain = h.material == 1 ? .45 : 1.;
      // Thinner air up high: the haze thins over the high peaks (km above the pillar's foot, the diorama's bowl taken
      // out), so Theoria and the high crests keep their rock, snow and shading at a distance.
      float altitude = r.z / max(length(r.xy), 1e-4) * h.depth + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
        + ${((_d = surfaceTerrainStyles.alsos.curvature) != null ? _d : 1).toFixed(2)} * h.depth * h.depth / (2. * 6371.);
      aerialGain *= mix(1., .35, smoothstep(1., 7., altitude));
      vec3 seaDeep = vec3(.05, .11, .17) * (.35 + .65 * uDay);
      if (h.material == 1) col = mix(col, seaDeep, .6);
      col = mix(col, uSkyColor + uLowColor * .45, aerial * (.5 + .35 * uDay) * aerialGain);
      // The hot months' blue haze (step 5, 2026-12-10; uMistWind.z from the climate, sim/alsos-mist.js): the
      // Smokies' "smoke", a soft blue veil thickening with distance, by day, so each ridge behind is bluer still.
      float blueHaze = uMistWind.z * (1. - exp(-h.depth * ${ALSOS_BLUE_HAZE.toFixed(4)})) * smoothstep(.05, .45, uDay) * aerialGain;
      col = mix(col, mix(uSkyColor, vec3(.34, .5, .76), .7) * (.45 + .55 * uDay), blueHaze * .9);
      // The fog's character (uMistWind.w, the climate's tone): cold (crisp silver-white, a sharp top) or wet (heavy
      // grey low cloud, a soft deep top, a grey veil over the far ridges).
      float cold = max(-uMistWind.w, 0.), wet = max(uMistWind.w, 0.);
      col = mix(col, vec3(.5, .53, .57) * (.25 + .75 * uDay) + uFarSkylight,
                wet * (1. - exp(-h.depth * .08)) * (.25 + .45 * uMist.y) * aerialGain);
      // Valley mist, below the pillar's foot. The hit's height relative to that foot (km), with the diorama's upward
      // curve taken back out (sim/sites.js curvature) so far valleys pool too.
      float across = max(length(r.xy), 1e-4);
      float above = r.z / across * h.depth + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
        + ${((_e = surfaceTerrainStyles.alsos.curvature) != null ? _e : 1).toFixed(2)} * h.depth * h.depth / (2. * 6371.);
      vec2 where = r.xy / across * h.depth;
      // Rolling (step 4, 2026-12-10), on wall-clock time: the fog's pattern carried on the breeze (uMist.zw, the drift
      // in km; uMistWind.xy, the way it blows, sim/alsos-mist.js), its shapes billowing (a warped domain), its top
      // heaving 20\u201330 m in slow swells that travel with the wind, so it spills over saddles and sinks back, and
      // tendrils streaming up off its edge along the wind.
      // The billows' warp drifts at under half the body's pace, so the shapes churn as they go rather than slide as
      // one; the fine wisps ride the gusts at about twice it. Detail finer than a vista column (each column has one
      // depth, so finer noise hung off the far ridges in one-column drips) fades out.
      vec2 wind = uMistWind.xy, side = vec2(-wind.y, wind.x);
      float column = h.depth * 6.2832 / float(uVistaSize.x);
      float fine = 1. - smoothstep(.25, .6, column / .07), mid = 1. - smoothstep(.25, .6, column / .15);
      vec2 flow = where - uMist.zw;
      vec2 billowAt = (where - uMist.zw * .4) / .9;
      vec2 billow = vec2(noise(billowAt + 1.3), noise(billowAt - 7.1)) - .5;
      vec2 swirl = flow + billow * .4;
      vec2 gusted = where - uMist.zw * 2.1 + billow * .25;
      // Swells every 48 s (a whole number of them in CLOCK_WRAP, so the wrap doesn't show).
      float heave = sin(uChurnSeconds * ${(2 * Math.PI / 48).toFixed(5)} + noise(swirl / 1.6) * 6.283) * .016
                  + (noise(swirl / .5) - .5) * .03 + (noise(gusted / .15 + 3.) - .5) * .012 * mid;
      float streak = mix(.5, noise(vec2(dot(gusted, wind) / .6, dot(gusted, side) / .07) + 11.), fine);
      above -= heave + .03 * streak * streak * streak * fine;
      // The witching days: the fog creeps up the slopes toward the pillar (up to about 250 m higher near it), in fronts
      // rolling in toward it (a wave about 800 m long every 96 s, ragged), most by night.
      float witchNight = 1. - smoothstep(0., .5, uDay);
      float front = sin(uChurnSeconds * ${(2 * Math.PI / 96).toFixed(6)} + h.depth * ${(2 * Math.PI / 0.8).toFixed(4)} + noise(swirl / .8) * 2.5);
      above -= uSeason.w * (.6 + .4 * witchNight) * (1. - smoothstep(.4, 4., h.depth)) * (.17 + .07 * front);
      // Pooled by height (far valleys and the mountains' feet), and in the hills' own valleys near at hand, unevenly.
      float valleyPool = h.valley * clamp(.6 + .8 * (noise(swirl / .3 + 9.) - .3), 0., 1.);
      // The fog's top through the day (sim/alsos-mist.js, uMist.x km from the pillar's foot), soft over MIST_SOFT_KM
      // below it; and how much of it shows (uMist.y), the valleys' own pooling with it.
      valleyPool *= uMist.y;
      float pool = max(smoothstep(uMist.x, uMist.x - ${MIST_SOFT_KM.toFixed(4)} * (1. + 1.5 * wet - .5 * cold), above), valleyPool);
      // Treetops poking through where the mist is thin (near its top), crown-sized; faded out with distance before
      // they would shrink to speckle.
      float tops = smoothstep(.55, .8, noise(where / .022 + 5.)) * (1. - smoothstep(3., 9., h.depth));
      pool *= 1. - .75 * tops * (1. - smoothstep(.35, .8, pool));
      // Near at hand too, since the hills (2026-12-10) put valleys close below the pillar; not on the gallery's own
      // crowns.
      float reach = smoothstep(.08, .6, h.depth) * (1. - smoothstep(30., 60., h.depth));
      // Thin and thick in the moving pattern, and torn along the wind at its edge (where it is neither full nor gone).
      float wisp = .55 + .45 * noise(swirl / .7) * (.6 + .4 * mix(.5, noise(gusted / .25 + 4.), mid));
      wisp *= mix(1., .45 + 1.1 * streak, 4. * pool * (1. - pool) * fine);
      wisp = mix(wisp, 1., .45 * wet);   // wet fog: dense and even
      float lowSun = 1. - smoothstep(.06, .4, uSun.z);
      // Not over the sea: it is the lowest ground of all, and pooled full it ran on from the misty valleys unbroken.
      float mist = h.material == 1 ? 0. : clamp(pool * reach * wisp * (.55 + .4 * lowSun + .3 * wet) * uMist.y, 0., .85 + .1 * wet);
      // Cold fog silver-white, keeping a little of the low sun's rose-gold; wet fog grey, under an overcast that
      // takes most of the gold.
      vec3 mistBase = mix(mix(vec3(.66, .71, .78), vec3(.84, .9, .99), cold), vec3(.55, .58, .61), wet);
      vec3 mistLight = mix(mistBase, vec3(.98, .8, .64) * mix(1., 1.05, cold),
                           lowSun * smoothstep(-.04, .08, uSun.z) * (1. - .6 * cold - .8 * wet));
      mistLight *= 1. + .15 * cold - .1 * wet;
      // By night the mist holds a pale blue-grey: often the brightest thing in a moonless forest.
      float mistNight = 1. - smoothstep(0., .5, uDay);
      mistLight = mix(mistLight, vec3(.55, .64, .78), mistNight);
      col = mix(col, mistLight * (.1 + .06 * mistNight + .85 * uDay) + uFarSkylight, mist);
      // The witching days: the fog faintly lit from within, foxfire-green, by night.
      col += FOXFIRE * mist * uSeason.w * mistNight * .05;
#ifdef FOREST
      // Fireflies, waking a little after the moss (the sun 6\u201314\xB0 down).
      // Only in summer (Anthoessa to Sykophoria, by the day of the solar year).
      float fireflyNight = smoothstep(.1, .24, -uSun.z) * smoothstep(132., 150., uSeason.x) * (1. - smoothstep(245., 262., uSeason.x));
      if (fireflyNight > 0.) col += fireflies(r, h.depth) * fireflyNight;
      // The witching days' will-o'-the-wisps, by night.
      float wispNight = uSeason.w * smoothstep(.05, .2, -uSun.z);
      if (wispNight > 0.) col += willOWisps(r, h.depth) * wispNight;
#endif
    }
    if (h.material == 1) {
      float ripple = sin(r.x * h.depth * 22. + r.y * h.depth * 36. + uWeatherPhase);
      float shine = .010 * (.25 + .75 * uDay) * (1. + ripple);
      float back = max(0., 1. - abs(r.z));
      float reflected = .22 * back * back * back * uDay;
      col = mix(col, uSkyColor, reflected) + shine * vec3(.73, .94, 1.);
      // The sun on the water (2026-11-30): a glittering path where the sea mirrors the sun, from a surface tilted by
      // small waves that sparkle on wall-clock time, and a broad sheen around it at grazing angles.
      vec2 at = r.xy * h.depth;
      // The noise drifts on the wrapped clock, cross-faded between two copies (each reset unseen at zero weight).
      // (Each copy drifts 2 noise units a second, as the noise did before.)
      float glitter = fract(uChurnSeconds / GLITTER_PERIOD), shift = 2. * GLITTER_PERIOD;
      float wA = 1. - abs(2. * glitter - 1.);
      vec2 drift = vec2(glitter, fract(glitter + .5)) * shift;
      float nx = wA * noise(at * 3.1 + drift.x) + (1. - wA) * noise(at * 3.1 + drift.y + 17.);
      float ny = wA * noise(at * 2.7 - drift.x + 9.) + (1. - wA) * noise(at * 2.7 - drift.y + 29.);
      vec3 wave = normalize(vec3(.06 * (nx - .5) + .04 * sin(at.x * 9. + uWeatherPhase * 2.),
                                 .06 * (ny - .5) + .04 * sin(at.y * 11. - uWeatherPhase * 3.), 1.));
      float mirror = max(0., dot(reflect(r, wave), uSun));
      float sunUp = smoothstep(-.02, .06, uSun.z);
      col += sunUp * (2.2 * pow(mirror, 900.) + .25 * pow(mirror, 40.)) * vec3(1., .95, .82);
    } else if (uPolar && h.material == 2) {
      float glow = uFloralNight * smoothstep(.58, .88, noise(vec2(154. * r.x * h.depth + 3., 171. * r.y * h.depth - 6.)))
        * (.25 + .75 * noise(vec2(27. * r.x * h.depth, 35. * r.y * h.depth)))
        * (1. - smoothstep(3., 18., h.depth));
      col += glow * vec3(.055, .22, .19);
    }
#ifdef CITY
    col = mix(col, fume.rgb, fume.a);
#endif
#ifdef CLOUDS
    if (uRim) {
      col = mix(col, deck.rgb, deck.a);
      col = col * (1. - deckHalo.a) + deckHalo.rgb;
    }
#endif
    fragColor = vec4(vig * col, 1.);
    return;
  }

  // B. Distant sea below the rim's dipped horizon (handoff 1205\u20131209). Where the site has a far ring
  // (sim/terrain.js buildFarRing: uFarRingZ the ray's upward component at the vista's edge, below \u22121.5 for none), the
  // ground past that edge is painted from the map instead: land and sea by bearing and distance, fading into the haze
  // toward the horizon.
  if (uRim && r.z < uSeaHorizon) {
    vec3 far = uSkyColor + uLowColor * vec3(.28, .36, .43);
    if (uFarRingZ > -1.5) {
      float v = clamp((r.z - uFarRingZ) / max(uSeaHorizon - uFarRingZ, 1e-4), 0., 1.);
      vec4 ground = textureLod(uFarRing, vec2(fract(atan(r.x, r.y) / TAU), v), 0.);
      vec3 land = ground.rgb * (.14 + .62 * uDay + .2 * uDay * max(uSun.z, 0.));
      // The sea: darker, with a sheen toward the sun.
      land = mix(land, ground.rgb * (.1 + .45 * uDay), ground.a);
      far = mix(land, far, mix(.3, .9, v * v));
    }
#ifdef CLOUDS
    far = mix(far, deck.rgb, deck.a);
    far = far * (1. - deckHalo.a) + deckHalo.rgb;
#endif
    fragColor = vec4(vig * far, 1.);
    return;
  }

  // C. Open sky, sun disc, Drakon disc and halo (handoff 1210\u20131233).
  float horizon = exp(-max(0., r.z) * 7.);
  float dusk = uBlush * horizon * (.17 + .83 * pow(max(0., sunCos), 5.));
  float glare = exp(-max(0., 1. - sunCos) * uGlareFalloff) * (1. - uCoverage * .94) * .60 * uGlareBrightness;
  vec3 sky = farAir(uSkyColor + uLowColor * horizon + dusk * vec3(.61, .23, .14) + glare * vec3(1., .65, .38));
  // Theoria's high-altitude sky (2026-11-30): darker and deeper overhead, toward violet, and a brighter, narrower band
  // along the horizon, where the view crosses the most air.
  if (uRim) {
    float overhead = smoothstep(.04, .7, r.z);
    sky = mix(sky, sky * vec3(.42, .45, .62), overhead * (.4 + .6 * uDay));
    sky += uLowColor * .3 * exp(-max(0., r.z - uSeaHorizon) * 22.);
    // Low-sun effects step 3: opposite the sinking sun, the planet's shadow rises from the horizon as a blue-grey band,
    // taller as the sun goes down, with the Belt of Venus glowing pink-violet above it; and the summit's own shadow
    // carries on up into the sky as a darker wedge, its tip at the point opposite the sun (above the horizon once the
    // sun has set).
    vec2 antiFlat = -uSun.xy;
    float antiLength = length(antiFlat);
    if (antiLength > 1e-3 && uSun.z < .16) {
      float deg = 57.29578;
      float up = (asin(clamp(r.z, -1., 1.)) - asin(clamp(uSeaHorizon, -1., 1.))) * deg;   // degrees above the horizon
      float facing = dot(normalize(r.xy), antiFlat / antiLength);
      float opposite = smoothstep(-.35, .75, facing);
      float sinking = smoothstep(.16, .02, uSun.z);
      float shadowTop = mix(.5, 14., smoothstep(.06, -.18, uSun.z));
      float inShadow = 1. - smoothstep(shadowTop - 1.5, shadowTop + 1.5, up);
      float belt = exp(-pow((up - shadowTop - 4.) / 4.5, 2.)) * (1. - smoothstep(-.06, -.16, uSun.z));
      float strength = opposite * sinking * smoothstep(-.3, -.12, uSun.z + .1);
      sky = mix(sky, sky * vec3(.55, .6, .78) + vec3(.02, .03, .07), inShadow * strength * .85);
      sky += vec3(.5, .26, .36) * .42 * belt * strength;
      // The summit's shadow in the sky: a wedge narrowing to the point opposite the sun.
      float antiUp = (asin(clamp(-uSun.z, -1., 1.)) - asin(clamp(uSeaHorizon, -1., 1.))) * deg;
      float bearingOff = acos(clamp(facing, -1., 1.)) * deg;
      float half_ = max(antiUp - up, 0.) * .45;
      float wedge = (1. - smoothstep(half_ * .7, half_ + .4, bearingOff)) * step(up, antiUp) * step(0., up);
      sky = mix(sky, sky * vec3(.5, .55, .75), wedge * strength * .6);
    }
  }
  sky = mix(sky, vec3(1., .96, .78), smoothstep(uSunLimit - uPixel * .5 * uSinLimit, uSunLimit, sunCos));

  if (giantCos > uGiantLimit && (!uRim || r.z > uSeaHorizon)) {
    float miss = max(0., 1. - giantCos * giantCos);
    float alpha = 0.;
    vec3 surface = sky;
    if (giantCos > uExactLimb) {
      float intercept = giantCos - sqrt(max(0., uSize * uSize - miss));
      vec3 n = (intercept * r - uGiant) / uSize;
      float limb = clamp(1. + dot(n, r), 0., 1.);
      // Shaded by the Drakon pass a moment ago, into uDisc (its own program, so no site variant compiles it again).
      vec3 disc = texelFetch(uDisc, ivec2(gl_FragCoord.xy), 0).rgb;
      disc += footprint(n, uFoot[0]) + footprint(n, uFoot[1]);
      alpha = smoothstep(0., max(.000045, uPixel * uSize * .52), giantCos - uExactLimb);
      surface = mix(sky, disc, alpha);
    }
    float distanceFromEdge = abs(sqrt(miss) / uSize - 1.);
    float halo = exp(-distanceFromEdge * 96.) * (.12 + .5 * exp(-max(0., 1. - sunCos) * 170.));
    vec3 seen = surface + halo * vec3(.61, .24, .88);
#ifdef CLOUDS
    if (uRim) { seen = mix(seen, smoke.rgb, smoke.a); alpha = max(alpha, smoke.a); }
#endif
    fragColor = vec4(vig * seen, alpha);
    return;
  }

#ifdef CLOUDS
  if (uRim) { fragColor = vec4(vig * mix(sky, smoke.rgb, smoke.a), smoke.a); return; }
#endif
#ifdef CITY
  fragColor = vec4(vig * mix(sky, fume.rgb, fume.a), fume.a); return;
#endif
  fragColor = vec4(vig * sky, 0.);
}
#endif`;
  var UNIFORM_NAMES = [
    "uResolution",
    "uPixel",
    "uPlane",
    "uForward",
    "uRight",
    "uUp",
    "uSun",
    "uGiant",
    "uPrime",
    "uEast",
    "uNorth",
    "uCloudRotation",
    "uWeatherPhase",
    "uChurnSeconds",
    "uCloudSize",
    "uLightningSize",
    "uSize",
    "uGiantLimit",
    "uExactLimb",
    "uSunLimit",
    "uSinLimit",
    "uGlareFalloff",
    "uGlareBrightness",
    "uDay",
    "uBlush",
    "uCoverage",
    "uFarSkylight",
    "uFloralNight",
    "uSeaHorizon",
    "uFarRingZ",
    "uFarRing",
    "uSkyColor",
    "uLowColor",
    "uRim",
    "uFarSite",
    "uPolar",
    "uForest",
    "uHasVista",
    "uVistaSize",
    "uVistaRowScale",
    "uVistaDepth",
    "uVistaColor",
    "uVistaNormal",
    "uCloudColor",
    "uLightning0",
    "uLightning1",
    "uLightning2",
    "uFlow",
    "uFork",
    "uLayers",
    "uFlashing",
    "uOne",
    "uMoonShadow",
    "uCanopyNear",
    "uCanopyFar",
    "uBolt",
    "uBolting",
    "uFoot",
    "uAuroraI",
    "uFootFlash",
    "uPanini",
    "uDisc",
    "uMist",
    "uMistWind",
    "uSeason"
  ];
  var SAMPLERS = { uVistaDepth: 0, uVistaColor: 1, uVistaNormal: 2, uCloudColor: 3, uLightning0: 4, uLightning1: 5, uLightning2: 6, uFlow: 7, uCanopyNear: 8, uCanopyFar: 9, uFarRing: 10, uDisc: 11 };
  var placeholder = (gl) => texture(gl, { width: 1, height: 1, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: new Uint8Array(4), filter: gl.NEAREST });
  var canopyBakeSource = `#version 300 es
precision highp float;
precision highp int;
uniform float uPerTexel, uHalfSpan;
uniform int uOne;
out vec4 fragColor;
float hash(int x, int y) {
  uint v = uint(x) * 374761393u + uint(y) * 668265263u;
  v = (v ^ (v >> 13u)) * 1274126177u;
  return float(v ^ (v >> 16u)) / 4294967296.;
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  return mix(mix(hash(i.x, i.y), hash(i.x + 1, i.y), w.x),
             mix(hash(i.x, i.y + 1), hash(i.x + 1, i.y + 1), w.x), w.y);
}
float forestHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
const float CROWN_M = 14.;
const float CANOPY_M = 34.;
// The crowns of one layer in a jittered grid of cells "size" across: the tallest crown over point m, as (its height
// fraction 0\u20131 there: 0 outside every crown; its hash; its species), with the offset from its centre over its radius in
// out. Crowns wander anywhere in their cell, vary in size, and some cells are empty, so the layout and the gaps are
// irregular (a small jitter left a visible grid).
//
// Species (2026-11-30, at the user's request: speciated, but not weird): 0 broadleaf (broad, billowy cauliflower caps:
// most of the forest), 1 conifer (narrower, pointed cones standing a little taller, in stands), 2 aspen (smaller,
// rounder, lower crowns, in groves). Each crown takes its species from gentle fields across the forest, evaluated at
// its own centre so a crown is one species throughout, plus its own randomness, so stands and groves fade into the
// broadleaf with strays mixed in.
vec3 crownLayer(vec2 m, float size, float empty, float salt, out vec2 offset) {
  vec2 cell = floor(m / size);
  float best = 0., id = 0., species = 0.;
  offset = vec2(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = cell + vec2(i, j) + salt;
      float h = forestHash(c);
      if (h < empty) continue;
      vec2 centre = (c - salt + vec2(forestHash(c + 17.31), forestHash(c + 41.7))) * size;
      vec2 from = m - centre;
      if (dot(from, from) > size * size * 1.3) continue;
      float stray = forestHash(c + 23.9) - .5;
      float stand = noise(centre / 300. + 71.) + .3 * stray, grove = noise(centre / 140. - 29.) - .3 * stray;
      float kind = stand < .42 ? 1. : (grove > .6 ? 2. : 0.);
      float radius = size * (.42 + .38 * forestHash(c + 5.7)) * (kind == 1. ? .62 : (kind == 2. ? .7 : 1.));
      vec2 d = from / radius;
      // A lobed outline: the edge bulges and dents around the crown (gently for the conifers and aspens).
      float lobe = noise(vec2(atan(d.y, d.x) * 1.6 + h * 31., h * 7.));
      d /= kind == 0. ? .82 + .36 * lobe : .9 + .2 * lobe;
      float dome = 1. - dot(d, d);
      if (dome <= 0.) continue;
      float tall;
      if (kind == 1.) {
        // A pointed cone, a little taller, with fine tufts.
        tall = .58 + .26 * forestHash(c + 9.3) + .4 * (1. - sqrt(1. - dome)) + .03 * noise(m / .9 + h * 13.);
      } else if (kind == 2.) {
        // A small round crown, lower, with fine lumps.
        float fine = abs(2. * noise(m / 1.6 + h * 19.) - 1.);
        tall = .42 + .2 * forestHash(c + 9.3) + (.15 + .08 * fine) * sqrt(dome);
      } else {
        // A broad, flattish cap (about a third of its radius deep) on a trunk of its own height, its top lumpy like a
        // cauliflower (in the height itself, so silhouettes and shadows have the lumps too): billowy, rounded bulges
        // with sharp creases between (|2n \u2212 1|), at about 3 m and 1.4 m.
        float lumps = abs(2. * noise(m / 3.2 + h * 19.) - 1.) * .7 + abs(2. * noise(m / 1.4 - h * 7.) - 1.) * .3;
        tall = .55 + .27 * forestHash(c + 9.3) + (.12 + .14 * lumps) * sqrt(dome);
      }
      if (tall > best) { best = tall; id = h; species = kind; offset = d; }
    }
  return vec3(best, id, species);
}

// The canopy's height (m) over point m: the taller of the big and small crown layers (0 is the forest floor). info:
// x the crown's hash, y its species * 2 + (1 for a big crown), zw its offset from its centre over its radius.
float canopyField(vec2 m, out vec4 info) {
  vec2 warp = 3.2 * vec2(noise(m / 9. + 4.), noise(m / 9. - 13.)) - 1.6;
  vec2 bigOffset, smallOffset;
  vec3 big = crownLayer(m + warp, CROWN_M * 1.5, .2, 0., bigOffset);
  vec3 small = crownLayer(m + warp * .6, CROWN_M * .7, .35, 37., smallOffset);
  float bigH = big.x * CANOPY_M, smallH = small.x * CANOPY_M * .7;
  // info.y packs the species and the layer: species * 2 + (1 for a big crown).
  if (bigH >= smallH) { info = vec4(big.y, big.z * 2. + 1., bigOffset); return bigH; }
  info = vec4(small.y, small.z * 2., smallOffset);
  return smallH;
}


void main() {
  vec2 m = gl_FragCoord.xy * uPerTexel - uHalfSpan;
  vec4 info;
  float height = canopyField(m, info);
  float packed = info.y * 32. + min(floor(info.x * 32.), 31.);
  fragColor = vec4(clamp(height / ${CANOPY_BAKE_TOP.toFixed(1)}, 0., 1.), packed / 255., clamp(info.zw * .4 + .5, 0., 1.));
}`;
  function sceneShaderSources() {
    return { vertex: vertexSource, fragment: fragmentSource, variants: { forest: "FOREST", clouds: "CLOUDS", city: "CITY" }, canopyBake: canopyBakeSource };
  }
  function createSurface(gl) {
    const locate = (built) => {
      const locations = Object.fromEntries(UNIFORM_NAMES.map((name) => [name, gl.getUniformLocation(built, name)]));
      gl.useProgram(built);
      for (const [name, unit2] of Object.entries(SAMPLERS))
        gl.uniform1i(locations[name], unit2);
      return { prog: built, U: locations };
    };
    const base = locate(program(gl, vertexSource, fragmentSource, "scene (base)"));
    const drakon = locate(program(gl, vertexSource, withDefines(fragmentSource, ["DRAKON_PASS"]), "Drakon"));
    const disc2 = { texture: null, framebuffer: null, width: 0, height: 0, float: Boolean(gl.getExtension("EXT_color_buffer_float")) };
    function sizeDisc(width, height) {
      var _a2;
      if (disc2.texture && disc2.width === width && disc2.height === height)
        return;
      if (disc2.texture)
        gl.deleteTexture(disc2.texture);
      disc2.texture = texture(gl, disc2.float ? { width, height, internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, data: null, filter: gl.NEAREST } : { width, height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: null, filter: gl.NEAREST });
      (_a2 = disc2.framebuffer) != null ? _a2 : disc2.framebuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, disc2.framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, disc2.texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      disc2.width = width;
      disc2.height = height;
    }
    const variants = {};
    function variant(name, define2, allowCompile = true) {
      let entry = variants[name];
      if (!entry && !allowCompile)
        return null;
      if (!entry) {
        entry = variants[name] = { pending: startProgram(gl, vertexSource, withDefines(fragmentSource, [define2]), `scene (${name} variant)`) };
      }
      if (entry.pending && programReady(gl, entry.pending)) {
        try {
          variants[name] = entry = locate(finishProgram(gl, entry.pending));
        } catch (error) {
          console.error(error);
          variants[name] = entry = { failed: true };
        }
      }
      return entry.prog ? entry : null;
    }
    let { prog, U } = base;
    const vao = fullscreenTriangle(gl);
    const flow = texture(gl, {
      width: FLOW_WIDTH,
      height: FLOW_HEIGHT,
      internalFormat: gl.RG32F,
      format: gl.RG,
      type: gl.FLOAT,
      data: new Float32Array(FLOW_WIDTH * FLOW_HEIGHT * 2),
      filter: gl.NEAREST
    });
    let vista = null;
    let vistaTextures = [placeholder(gl), placeholder(gl), placeholder(gl)];
    let upload = null;
    let vistaSize = [1, 1], vistaRowScale = 0;
    let cloudTextures = { color: placeholder(gl), lightning: [placeholder(gl), placeholder(gl), placeholder(gl)] };
    let cloudSize = [1, 1, 1, 1];
    let farRing = null;
    const canopyBake = { program: null, textures: null, framebuffer: null, done: false };
    function bakeCanopy() {
      try {
        if (!canopyBake.pending) {
          canopyBake.pending = startProgram(gl, vertexSource, canopyBakeSource, "canopy bake");
          return;
        }
        if (!programReady(gl, canopyBake.pending))
          return;
        const pending = canopyBake.pending;
        canopyBake.pending = null;
        canopyBake.done = true;
        canopyBake.program = finishProgram(gl, pending);
        issueCanopyBake();
      } catch (error) {
        canopyBake.done = true;
        canopyBake.pending = null;
        console.error(error);
        canopyBake.failed = true;
        if (canopyBake.textures)
          release(canopyBake.textures);
        if (canopyBake.framebuffer)
          gl.deleteFramebuffer(canopyBake.framebuffer);
        if (canopyBake.program)
          gl.deleteProgram(canopyBake.program);
        Object.assign(canopyBake, { program: null, textures: null, framebuffer: null });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      }
    }
    function issueCanopyBake() {
      const started = performance.now();
      const make = () => texture(gl, {
        width: CANOPY_BAKE_SIZE,
        height: CANOPY_BAKE_SIZE,
        internalFormat: gl.RGBA8,
        format: gl.RGBA,
        type: gl.UNSIGNED_BYTE,
        data: null,
        filter: gl.NEAREST
      });
      canopyBake.textures = [make(), make()];
      canopyBake.framebuffer = gl.createFramebuffer();
      const saved = gl.getParameter(gl.VIEWPORT);
      gl.useProgram(canopyBake.program);
      gl.bindVertexArray(vao);
      gl.disable(gl.BLEND);
      gl.uniform1i(gl.getUniformLocation(canopyBake.program, "uOne"), 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, canopyBake.framebuffer);
      gl.viewport(0, 0, CANOPY_BAKE_SIZE, CANOPY_BAKE_SIZE);
      [[CANOPY_NEAR_M, CANOPY_NEAR_HALF], [CANOPY_FAR_M, CANOPY_FAR_HALF]].forEach(([perTexel, halfSpan], i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, canopyBake.textures[i], 0);
        gl.uniform1f(gl.getUniformLocation(canopyBake.program, "uPerTexel"), perTexel);
        gl.uniform1f(gl.getUniformLocation(canopyBake.program, "uHalfSpan"), halfSpan);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (saved && saved.length === 4)
        gl.viewport(saved[0], saved[1], saved[2], saved[3]);
      gl.enable(gl.BLEND);
      gl.bindVertexArray(null);
      reportStep("canopy bake issued", performance.now() - started);
    }
    function release(textures) {
      for (const tex of textures)
        gl.deleteTexture(tex);
    }
    return {
      setVista(next) {
        var _a2;
        if (upload) {
          release(upload.textures);
          upload = null;
        }
        if (!next) {
          vista = null;
          release(vistaTextures);
          vistaTextures = [placeholder(gl), placeholder(gl), placeholder(gl)];
          vistaSize = [1, 1];
          vistaRowScale = 0;
          return;
        }
        const packed = (_a2 = next.packed) != null ? _a2 : packVista(next);
        const make = (internalFormat) => {
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, next.columns, next.rows);
          for (const [key, value] of [
            [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
            [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
          ])
            gl.texParameteri(gl.TEXTURE_2D, key, value);
          return tex;
        };
        upload = { next, packed, row: 0, textures: [make(gl.R32F), make(gl.RGBA8), make(gl.RGBA8)] };
      },
      pumpVista(rows = VISTA_BAND_ROWS) {
        if (!upload)
          return false;
        const { next, packed, textures } = upload, columns = next.columns;
        const r0 = upload.row, r1 = Math.min(next.rows, r0 + rows);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const band = (tex, format, type, data, per) => {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, columns, r1 - r0, format, type, data.subarray(r0 * columns * per, r1 * columns * per));
        };
        band(textures[0], gl.RED, gl.FLOAT, packed.depth, 1);
        band(textures[1], gl.RGBA, gl.UNSIGNED_BYTE, packed.color, 4);
        band(textures[2], gl.RGBA, gl.UNSIGNED_BYTE, packed.normal, 4);
        upload.row = r1;
        if (r1 < next.rows)
          return false;
        release(vistaTextures);
        vistaTextures = textures;
        vista = next;
        vistaSize = [next.columns, next.rows];
        vistaRowScale = next.rowScale;
        upload = null;
        return true;
      },
      settled(frame) {
        var _a2, _b2;
        const name = frame.forest ? "forest" : frame.rim ? "clouds" : frame.far ? "city" : null;
        if (name === "forest" && !canopyBake.done)
          return false;
        return !name || Boolean(((_a2 = variants[name]) == null ? void 0 : _a2.prog) || ((_b2 = variants[name]) == null ? void 0 : _b2.failed)) || name === "forest" && canopyBake.failed;
      },
      vistaState() {
        return { texture: vistaTextures[0], size: vistaSize, rowScale: vistaRowScale };
      },
      setFarRing(ring) {
        if (farRing)
          release([farRing.texture]);
        farRing = ring ? {
          capZ: ring.capZ,
          texture: texture(gl, { width: ring.width, height: ring.height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: ring.data, wrapS: gl.REPEAT })
        } : null;
      },
      setCloudMap(cloud2) {
        const packed = packCloud(cloud2);
        release([cloudTextures.color, ...cloudTextures.lightning]);
        const color = texture(gl, { width: packed.width, height: packed.height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packed.color, wrapS: gl.REPEAT });
        const lightning = packed.lightning.map((data) => texture(gl, { width: packed.lightningWidth, height: packed.lightningHeight, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data, filter: gl.NEAREST }));
        cloudTextures = { color, lightning };
        cloudSize = [packed.width, packed.height, packed.lightningWidth, packed.lightningHeight];
      },
      draw(frame, weather, { time, width, height, aurora, allowCompile = true, mist = null }) {
        var _a2, _b2, _c2, _d2, _e2, _f;
        if (frame.forest && !canopyBake.done && allowCompile)
          bakeCanopy();
        const forest = frame.forest && canopyBake.done && !canopyBake.failed;
        ({ prog, U } = forest && variant("forest", "FOREST", allowCompile) || frame.rim && variant("clouds", "CLOUDS", allowCompile) || frame.far && variant("city", "CITY", allowCompile) || base);
        const sheets = flattenLightning(weather.lightningSheet), forks = flattenLightning(weather.lightningFork);
        const layers = new Float32Array(90);
        (_a2 = weather.lightningLayers) == null ? void 0 : _a2.forEach((row, variant2) => row.forEach((value, k) => {
          layers[(variant2 * 10 + Math.floor(k / 3)) * 3 + k % 3] = value;
        }));
        const bolt = flattenLightning((_b2 = weather.lightningBolt) != null ? _b2 : [[], [], []]);
        const boltSeed = flattenLightning((_c2 = weather.lightningBoltSeed) != null ? _c2 : [[], [], []]);
        const boltPairs = Float32Array.from({ length: 60 }, (_, k) => (k % 2 ? boltSeed : bolt)[k >> 1]);
        const flashing = Math.max(...sheets, ...forks, ...((_d2 = weather.lightningBolt) != null ? _d2 : []).flatMap((row) => [...row]));
        const cloudTurn = cloudRotation(time);
        const footDirections = Float32Array.from(aurora.footDirections.flat());
        const setUniforms = (U2) => {
          var _a3, _b3, _c3, _d3, _e3, _f2, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v;
          gl.uniform2f(U2.uResolution, width, height);
          gl.uniform1f(U2.uPixel, frame.pixel);
          gl.uniform1f(U2.uPlane, frame.plane);
          gl.uniform3fv(U2.uForward, frame.forward);
          gl.uniform3fv(U2.uRight, frame.right);
          gl.uniform3fv(U2.uUp, frame.up);
          gl.uniform1f(U2.uPanini, (_a3 = frame.panini) != null ? _a3 : 0);
          gl.uniform3fv(U2.uSun, frame.sun);
          gl.uniform3fv(U2.uGiant, frame.giant);
          gl.uniform3fv(U2.uPrime, frame.prime);
          gl.uniform3fv(U2.uEast, frame.east);
          gl.uniform3fv(U2.uNorth, frame.north);
          gl.uniform1f(U2.uCloudRotation, cloudTurn);
          gl.uniform2i(U2.uCloudSize, cloudSize[0], cloudSize[1]);
          gl.uniform2i(U2.uLightningSize, cloudSize[2], cloudSize[3]);
          gl.uniform1f(U2.uWeatherPhase, wrap(2 * weather.seconds, tau));
          gl.uniform1f(U2.uChurnSeconds, weather.seconds % CLOCK_WRAP);
          gl.uniform1f(U2.uSize, frame.size);
          {
            const range2 = giantRadius / frame.size;
            const sunRadius2 = (_d3 = (_c3 = (_b3 = frame.reading) == null ? void 0 : _b3.solar) == null ? void 0 : _c3.radius) != null ? _d3 : 0.265 * Math.PI / 180;
            gl.uniform4f(U2.uMoonShadow, -(moonRadius + ((_e3 = frame.observerHeight) != null ? _e3 : 0)) / range2, moonRadius / range2, Math.tan(sunRadius2), 0);
          }
          gl.uniform1f(U2.uGiantLimit, frame.giantLimit);
          gl.uniform1f(U2.uExactLimb, frame.exactLimb);
          gl.uniform1f(U2.uSunLimit, frame.sunLimit);
          gl.uniform1f(U2.uSinLimit, frame.sinLimit);
          gl.uniform1f(U2.uGlareFalloff, frame.glareFalloff);
          gl.uniform1f(U2.uGlareBrightness, frame.glareBrightness);
          gl.uniform1f(U2.uDay, frame.day);
          gl.uniform1f(U2.uBlush, frame.blush);
          gl.uniform1f(U2.uCoverage, frame.coverage);
          gl.uniform1f(U2.uFarSkylight, frame.farSkylight);
          gl.uniform1f(U2.uFloralNight, frame.floralNight);
          gl.uniform1f(U2.uSeaHorizon, frame.seaHorizon);
          gl.uniform3fv(U2.uSkyColor, frame.skyColor);
          gl.uniform3fv(U2.uLowColor, frame.lowColor);
          gl.uniform1i(U2.uRim, frame.rim ? 1 : 0);
          gl.uniform1i(U2.uFarSite, frame.far ? 1 : 0);
          gl.uniform1f(U2.uFarRingZ, farRing && frame.rim ? farRing.capZ : -2);
          gl.uniform1i(U2.uPolar, frame.polar ? 1 : 0);
          gl.uniform1i(U2.uForest, forest ? 1 : 0);
          gl.uniform1i(U2.uOne, 1);
          gl.uniform1i(U2.uHasVista, vista ? 1 : 0);
          gl.uniform2i(U2.uVistaSize, vistaSize[0], vistaSize[1]);
          gl.uniform1f(U2.uVistaRowScale, vistaRowScale);
          gl.uniform1fv(U2.uFork, forks);
          gl.uniform3fv(U2.uLayers, layers);
          gl.uniform2fv(U2.uBolt, boltPairs);
          gl.uniform1f(U2.uBolting, Math.max(...bolt));
          gl.uniform1f(U2.uFlashing, flashing);
          gl.uniform3fv(U2.uFoot, footDirections);
          gl.uniform1f(U2.uAuroraI, aurora.intensity);
          gl.uniform1f(U2.uFootFlash, (_f2 = aurora.footFlash) != null ? _f2 : 0);
          gl.uniform4f(U2.uMist, (_g = mist == null ? void 0 : mist.level) != null ? _g : -1, (_h = mist == null ? void 0 : mist.amount) != null ? _h : 0, (_j = (_i = mist == null ? void 0 : mist.drift) == null ? void 0 : _i[0]) != null ? _j : 0, (_l = (_k = mist == null ? void 0 : mist.drift) == null ? void 0 : _k[1]) != null ? _l : 0);
          gl.uniform4f(U2.uSeason, (_m = mist == null ? void 0 : mist.solarDay) != null ? _m : 200, (_n = mist == null ? void 0 : mist.rime) != null ? _n : 0, (_o = mist == null ? void 0 : mist.snow) != null ? _o : 0, (_p = mist == null ? void 0 : mist.witching) != null ? _p : 0);
          gl.uniform4f(U2.uMistWind, (_r = (_q = mist == null ? void 0 : mist.direction) == null ? void 0 : _q[0]) != null ? _r : 1, (_t = (_s = mist == null ? void 0 : mist.direction) == null ? void 0 : _s[1]) != null ? _t : 0, (_u = mist == null ? void 0 : mist.haze) != null ? _u : 0, (_v = mist == null ? void 0 : mist.tone) != null ? _v : 0);
        };
        updateTexture(gl, flow, { width: FLOW_WIDTH, height: FLOW_HEIGHT, format: gl.RG, type: gl.FLOAT, data: weather.flow });
        const bakedCanopy = (_e2 = canopyBake.textures) != null ? _e2 : [vistaTextures[0], vistaTextures[0]];
        const bound = [vistaTextures[0], vistaTextures[1], vistaTextures[2], cloudTextures.color, ...cloudTextures.lightning, flow, ...bakedCanopy, (_f = farRing == null ? void 0 : farRing.texture) != null ? _f : vistaTextures[1]];
        bound.forEach((tex, unit2) => {
          gl.activeTexture(gl.TEXTURE0 + unit2);
          gl.bindTexture(gl.TEXTURE_2D, tex);
        });
        gl.bindVertexArray(vao);
        sizeDisc(width, height);
        gl.activeTexture(gl.TEXTURE0 + SAMPLERS.uDisc);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, disc2.framebuffer);
        gl.disable(gl.BLEND);
        gl.useProgram(drakon.prog);
        setUniforms(drakon.U);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, disc2.texture);
        gl.useProgram(prog);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        setUniforms(U);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
      },
      destroy() {
        release([...vistaTextures, cloudTextures.color, ...cloudTextures.lightning, flow, ...farRing ? [farRing.texture] : []]);
        if (upload)
          release(upload.textures);
        if (canopyBake.pending)
          gl.deleteProgram(canopyBake.pending.prog);
        if (canopyBake.textures)
          release(canopyBake.textures);
        if (canopyBake.framebuffer)
          gl.deleteFramebuffer(canopyBake.framebuffer);
        if (canopyBake.program)
          gl.deleteProgram(canopyBake.program);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(base.prog);
        gl.deleteProgram(drakon.prog);
        if (disc2.texture)
          gl.deleteTexture(disc2.texture);
        if (disc2.framebuffer)
          gl.deleteFramebuffer(disc2.framebuffer);
        for (const entry of Object.values(variants)) {
          if (entry.prog)
            gl.deleteProgram(entry.prog);
          else if (entry.pending)
            gl.deleteProgram(entry.pending.prog);
        }
      }
    };
  }

  // js/oikoumene/gl/aurora.js
  var STRIDE_FLOATS = 5;
  var STRIDE_BYTES = STRIDE_FLOATS * 4;
  var RIBBON_SUBDIVISIONS = 4;
  var RIBBON_POINTS = (TUBE_POINTS - 1) * RIBBON_SUBDIVISIONS + 1;
  var RIBBON_FOOT_FLARE = 10;
  var ribbonWidthKm = (along) => {
    const t = Math.min(1, Math.max(0, (along - 0.35) / 0.65));
    return RIBBON_WIDTH_KM * (1 + (RIBBON_FOOT_FLARE - 1) * t * t * (3 - 2 * t));
  };
  var VERTICES_PER_ARC = RIBBON_POINTS * 2;
  var INTENSITY_FLOOR = 1e-3;
  var GIANT_RADIUS_KM = giantRadius;
  function observerLocal(point2, { moon, frame, location: location2 }) {
    const offset2 = moonRadius + location2.height;
    const relative = frame.toBody(point2.map((value, i) => value - moon[i]));
    return location2.local(relative.map((value, i) => value - offset2 * location2.zenith[i]));
  }
  var PULSES = 8;
  var pulseHash = (n3) => {
    const x = Math.sin(n3 * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  function tubePulses(seconds, surge2) {
    const count = 2.5 + (8 - 2.5) * surge2, speed = 0.06 + (0.2 - 0.06) * surge2;
    const out = new Float32Array(PULSES * 3);
    for (let j = 0; j < PULSES; j++) {
      const on = Math.min(1, Math.max(0, count - j));
      const x = seconds * speed * (0.8 + 0.4 * pulseHash(j + 3)) + pulseHash(j);
      const phase = x - Math.floor(x);
      out[3 * j] = on;
      out[3 * j + 1] = 1 - Math.abs(2 * phase - 1);
      out[3 * j + 2] = 0.025 + 0.02 * pulseHash(j + 9);
    }
    return out;
  }
  var FOOT_FLASH_SPREAD = 1.6;
  function footFlash(pulses) {
    let total = 0;
    for (let j = 0; j < PULSES; j++) {
      const [on, position, width] = [pulses[3 * j], pulses[3 * j + 1], pulses[3 * j + 2]];
      if (on > 0)
        total += on * Math.exp(-(((1 - position) / (width * FOOT_FLASH_SPREAD)) ** 2));
    }
    return Math.min(total, 1.5);
  }
  function auroraState({ time, wallSeconds, frame, location: location2, day }) {
    const tube = fluxTube(frame, time);
    const local = (point2) => observerLocal(point2, { moon: tube.moon, frame, location: location2 });
    const giant = local([0, 0, 0]);
    const footDirections = [tube.footpoints.north, tube.footpoints.south].map((point2) => {
      const foot = local(point2);
      return unit(foot.map((value, i) => value - giant[i]));
    });
    const pulses = tubePulses(wallSeconds, surgeLevel(time));
    return {
      intensity: auroraIntensity(time, wallSeconds) * auroraDaylight(day),
      giant,
      arcs: [tube.north, tube.south].map((arc2) => arc2.map(local)),
      footDirections,
      surge: surgeLevel(time),
      seconds: wallSeconds,
      pulses,
      footFlash: footFlash(pulses)
    };
  }
  function refineArc(arc2) {
    const last = arc2.length - 1;
    const out = [];
    for (let i = 0; i < last; i++) {
      const p0 = arc2[Math.max(i - 1, 0)], p1 = arc2[i], p2 = arc2[i + 1], p3 = arc2[Math.min(i + 2, last)];
      for (let k = 0; k < RIBBON_SUBDIVISIONS; k++) {
        const t = k / RIBBON_SUBDIVISIONS, t2 = t * t, t3 = t2 * t;
        out.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
      }
    }
    out.push(arc2[last]);
    return out;
  }
  function ribbonVertices(arcs) {
    const out = new Float32Array(arcs.length * VERTICES_PER_ARC * STRIDE_FLOATS);
    arcs.map(refineArc).forEach((arc2, a) => {
      const last = arc2.length - 1;
      arc2.forEach((point2, i) => {
        const before = arc2[Math.max(i - 1, 0)], after = arc2[Math.min(i + 1, last)];
        const run = after.map((value, k) => value - before[k]);
        const runLength = Math.hypot(...run);
        const tangent = runLength > 0 ? run.map((value) => value / runLength) : [0, 0, 0];
        const side = cross2(tangent, point2);
        const sideLength = Math.hypot(...side);
        const along = i / last;
        const half = ribbonWidthKm(along) / 2 / (sideLength > 0 ? sideLength : Infinity);
        const base = (a * VERTICES_PER_ARC + 2 * i) * STRIDE_FLOATS;
        for (let k = 0; k < 3; k++) {
          out[base + k] = point2[k] + side[k] * half;
          out[base + STRIDE_FLOATS + k] = point2[k] - side[k] * half;
        }
        out[base + 3] = 1;
        out[base + 4] = along;
        out[base + STRIDE_FLOATS + 3] = -1;
        out[base + STRIDE_FLOATS + 4] = along;
      });
    });
    return out;
  }
  var vertexSource2 = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect;
in vec3 aPos;
in float aS, aAlong;
out vec3 vP;
out float vS, vAlong;
// Pinhole projection in homogeneous form, so the GPU clips at the near plane (0.5 km): the observer
// is inside the tube's root.
const float NEAR_KM = .5;
${PROJECTION_GLSL}
void main() {
  vP = aPos; vS = aS; vAlong = aAlong;
  float w = paniniDepth(aPos);
  gl_Position = vec4(dot(aPos, uRight) / (uPlane * uAspect), dot(aPos, uUp) / uPlane, w - 2. * NEAR_KM, w);
}`;
  var fragmentSource2 = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform float uIntensity, uSeaHorizon, uGiantRadius, uVistaRowScale, uSeconds, uSurge;
uniform vec3 uGiant;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
in vec3 vP;
in float vS, vAlong;
out vec4 fragColor;
const float AURORA_GAIN = .9;
// The ribbon dissolves into the giant's cloud deck over this height (km) instead of being cut off where it meets the
// sphere: the cut showed as a hard, straight line, brightest when a pulse ran into it.
const float DECK_FEATHER_KM = 8000.;
const int STRANDS = 14;
const int PULSES = ${PULSES};
// The pulses (tubePulses): on, position along the tube, width.
uniform vec3 uPulses[PULSES];
// Colour along the tube, moon to giant: teal-green, violet, rose.
const vec3 TEAL = vec3(${TUBE_TEAL.map((value) => value.toFixed(3)).join(", ")});
const vec3 VIOLET = vec3(${TUBE_VIOLET.map((value) => value.toFixed(3)).join(", ")});
const vec3 ROSE = vec3(${TUBE_ROSE.map((value) => value.toFixed(3)).join(", ")});

${VISTA_TEXEL_GLSL}

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(hash1(i), hash1(i + 1.), f);
}

vec3 tubeColour(float along) {
  vec3 colour = mix(TEAL, VIOLET, smoothstep(.12, .5, along));
  return mix(colour, ROSE, smoothstep(.55, .92, along));
}

void main() {
  float dist = length(vP);
  vec3 ray = vP / dist;
  // Horizon cut (render-map \xA77.2).
  if (ray.z <= uSeaHorizon) discard;
  // Terrain in front: the vista depth at this ray's cell (handoff 969\u2013975). Depth 0 is no hit.
  float terrain = texelFetch(uVistaDepth, vistaTexel(ray), 0).r;
  if (terrain > 0. && terrain < dist) discard;
  // The giant in front: the near intersection of the ray with the giant's sphere.
  float along = dot(ray, uGiant);
  vec3 offAxis = uGiant - along * ray;
  float h2 = dot(offAxis, offAxis), r2 = uGiantRadius * uGiantRadius;
  if (h2 < r2) {
    float enter = along - sqrt(r2 - h2);
    if (enter > 0. && enter < dist - 1.) discard;
  }

  float t = uSeconds;
  float a = vAlong;
  // Width: pinched midway, flared at the giant, breathing slowly. u runs -1..1 across the tube's current width.
  float profile = (.6 + .25 * smoothstep(.15, 0., a) + .4 * smoothstep(.55, 1., a)) * (.9 + .1 * sin(t * .37 + a * 5.));
  profile = min(profile, 1.);
  float u = vS / profile;
  if (abs(u) > 1.) discard;
  // One pixel across, in u.
  float pixel = max(fwidth(u), 1e-5);

  // Pulses: bright knots running moon to giant and back, more and faster in a surge.
  float pulse = 0.;
  for (int j = 0; j < PULSES; j++) {
    vec3 knot = uPulses[j];
    if (knot.x <= 0.) break;
    float off = (a - knot.y) / knot.z;
    pulse += knot.x * exp(-off * off);
  }

  // Strands: thin, field-aligned, wandering on wall-clock time. Neighbouring pairs join into one strand and part
  // again; each strand's width and brightness vary along it, with clumps of light drifting down it. The wander is laid
  // out over the logarithm of the distance from the observer (plus a little of along): perspective compresses depth,
  // so each doubling of distance gets the same amount of wander, and the strands near the observer, seen almost along
  // their length, curve as much as the far ones.
  float b = 1.1 * log(1. + dist / 1500.) + 2. * a;
  float strands = 0.;
  for (int i = 0; i < STRANDS; i++) {
    float fi = float(i);
    float pair = floor(fi * .5);
    float base = -.85 + 1.7 * (fi + .5) / float(STRANDS) + .06 * (hash1(fi) - .5);
    float pairBase = -.85 + 1.7 * (2. * pair + 1.) / float(STRANDS);
    // Each strand's own wander: broad sways and finer ripples, drifting over time.
    float own = base
      + .24 * (vnoise(b * (5. + 3. * hash1(fi + 1.)) + t * (.22 + .18 * hash1(fi + 2.)) + 31. * hash1(fi + 4.)) - .5)
      + .09 * (vnoise(b * (17. + 6. * hash1(fi + 3.)) - t * (.35 + .2 * hash1(fi + 11.)) + 17. * hash1(fi + 12.)) - .5);
    // The pair's shared path, and how joined the two are here and now.
    float shared = pairBase + .26 * (vnoise(b * 6. + t * .27 + pair * 13.) - .5);
    float join = smoothstep(.5, .78, vnoise(b * 3.2 + t * .12 + pair * 5.7));
    float centre = mix(own, shared, join);
    float width = max((.016 + .018 * hash1(fi + 5.)) * (.65 + .7 * vnoise(b * 11. + t * .45 + fi * 3.1)), 1.2 * pixel);
    float brightness = (.35 + .65 * hash1(fi + 6.)) * (.75 + .25 * sin(t * (.6 + .5 * hash1(fi + 7.)) + fi * 2.3));
    // Clumps of light drifting along the strand.
    brightness *= .5 + .5 * vnoise(b * 24. - t * (.9 + .5 * hash1(fi + 13.)) + fi * 7.3);
    // Strands thin out toward their ends, at different lengths.
    brightness *= smoothstep(0., .04 + .1 * hash1(fi + 8.), a) * smoothstep(1., .9 - .1 * hash1(fi + 10.), a);
    // A strand narrower than a pixel keeps its light: spread over the pixel, it dims rather than vanishing.
    float across = (u - centre) / width;
    strands += brightness * exp(-across * across) * min(1., width / (1.2 * pixel) + .35);
  }
  float diffuse = .22 * exp(-3. * u * u);
  // Everything fades out before the tube's edge, so the ribbon never shows a hard border.
  float edge = 1. - smoothstep(.72, 1., abs(u));

  // Colour along the tube; a surge pushes it toward rose, and the pulses run whiter.
  vec3 colour = tubeColour(clamp(a + .25 * uSurge * (1. - a), 0., 1.));
  vec3 lit = colour * (strands * (1. + 1.6 * pulse) + diffuse * (1. + pulse)) + mix(colour, vec3(1.), .45) * pulse * .35;
  float deck = smoothstep(0., DECK_FEATHER_KM, length(vP - uGiant) - uGiantRadius);
  fragColor = vec4(lit * edge * deck * uIntensity * smoothstep(0., .04, a) * AURORA_GAIN, 1.);
}`;
  var UNIFORM_NAMES2 = [
    "uForward",
    "uRight",
    "uUp",
    "uPlane",
    "uAspect",
    "uIntensity",
    "uSeaHorizon",
    "uGiantRadius",
    "uGiant",
    "uVistaSize",
    "uVistaRowScale",
    "uVistaDepth",
    "uSeconds",
    "uSurge",
    "uPulses",
    "uPanini"
  ];
  function createAurora(gl, { vistaDepth }) {
    const built = [];
    try {
      const prog = program(gl, vertexSource2, fragmentSource2);
      built.push(() => gl.deleteProgram(prog));
      const U = Object.fromEntries(UNIFORM_NAMES2.map((name) => [name, gl.getUniformLocation(prog, name)]));
      const vao = gl.createVertexArray();
      built.push(() => gl.deleteVertexArray(vao));
      const buffer = gl.createBuffer();
      built.push(() => gl.deleteBuffer(buffer));
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, arcBytes(), gl.DYNAMIC_DRAW);
      for (const [name, size, offset2] of [["aPos", 3, 0], ["aS", 1, 12], ["aAlong", 1, 16]]) {
        const index = gl.getAttribLocation(prog, name);
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE_BYTES, offset2);
      }
      gl.bindVertexArray(null);
      gl.useProgram(prog);
      gl.uniform1i(U.uVistaDepth, 0);
      return {
        draw(u) {
          var _a2, _b2, _c2, _d2, _e2, _f;
          if (!(u.intensity >= INTENSITY_FLOOR))
            return;
          const vista = vistaDepth();
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbonVertices(u.arcs));
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.uniform3fv(U.uForward, u.forward);
          gl.uniform3fv(U.uRight, u.right);
          gl.uniform3fv(U.uUp, u.up);
          gl.uniform1f(U.uPlane, u.plane);
          gl.uniform1f(U.uAspect, u.aspect);
          gl.uniform1f(U.uPanini, (_a2 = u.panini) != null ? _a2 : 0);
          gl.uniform1f(U.uSeaHorizon, u.seaHorizon);
          gl.uniform1f(U.uIntensity, u.intensity);
          gl.uniform1f(U.uSeconds, (_b2 = u.seconds) != null ? _b2 : 0);
          gl.uniform1f(U.uSurge, (_c2 = u.surge) != null ? _c2 : 0);
          gl.uniform3fv(U.uPulses, (_f = u.pulses) != null ? _f : tubePulses((_d2 = u.seconds) != null ? _d2 : 0, (_e2 = u.surge) != null ? _e2 : 0));
          gl.uniform1f(U.uGiantRadius, GIANT_RADIUS_KM);
          gl.uniform3fv(U.uGiant, u.giant);
          gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1]);
          gl.uniform1f(U.uVistaRowScale, vista.rowScale);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, vista.texture);
          for (let arc2 = 0; arc2 < u.arcs.length; arc2++) {
            gl.drawArrays(gl.TRIANGLE_STRIP, arc2 * VERTICES_PER_ARC, VERTICES_PER_ARC);
          }
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.bindVertexArray(null);
        },
        destroy() {
          gl.deleteVertexArray(vao);
          gl.deleteBuffer(buffer);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }
  function arcBytes() {
    return 2 * VERTICES_PER_ARC * STRIDE_BYTES;
  }

  // js/oikoumene/sim/flowers.js
  var sin3 = Math.sin;
  var cos3 = Math.cos;
  var FLOWER_COLORS = [
    [83, 244, 223],
    [255, 97, 194],
    [255, 185, 84],
    [176, 121, 255],
    [167, 255, 111],
    [255, 125, 111],
    [119, 166, 255]
  ];
  var KIND = { LANTERN: 0, VEILBELL: 1, SURGE: 2, ECLIPSE: 3, SINGULAR: 4 };
  var KIND_COUNT = 5;
  var FLOWER_PATCHES = 72;
  var FLOWER_STEMS = 15;
  var VEILBELL_GROUPS = 90;
  var VEILBELL_COLORS = [[196, 226, 255], [170, 190, 255], [214, 196, 255], [226, 244, 255]];
  var SURGE_DRIFTS = 9;
  var SURGE_PER_DRIFT = 20;
  var SURGE_COLORS = [[140, 205, 255], [110, 255, 210], [90, 230, 255], [170, 150, 255]];
  var SURGE_OPEN_LEVELS = [5.5, 6.8];
  var SURGE_DELAY_DAYS = 8 / 1440;
  var SURGE_AFTERGLOW_DAYS = 3 / 24;
  var ECLIPSE_CLUSTERS = 30;
  var ECLIPSE_PER_CLUSTER = 18;
  var ECLIPSE_COLORS = [[255, 236, 190], [255, 226, 214], [255, 246, 222], [250, 214, 170]];
  var SURGE_LOOKBACK_STEPS = 16;
  var SINGULAR_PLACE = [58e-4, -0.0657];
  var SINGULAR_SIZE_KM = 6e-3;
  var SINGULAR_COLOR = [236, 242, 255];
  var SINGULAR_MORE = 40;
  var SINGULAR_CLEAR_KM = 9e-3;
  var SINGULAR_SPACING_KM = 0.03;
  var SINGULAR_RANGE_KM = [0.02, 0.33];
  var SURGE_STEP_DAYS = 0.5 / 24;
  var POOL_RADIUS_KM = 3e-3;
  var MIN_PATCH_SPREAD_KM = 6e-3;
  var FLOWER_MIN_ASPECT = 0.45;
  var smoothstep = (edge0, edge1, x) => {
    const t = clamp2((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function longNightProgress(time) {
    return clamp2(wrap(seasonalLongitude(time), tau) / Math.PI - 1, 0, 1);
  }
  var VEILBELL_PEAK = 0.9;
  function kindOpenness({ floralNight, nightProgress = 1, surgeOpen = 0, eclipseOpen = 0, singularOpen = 0 }) {
    const open = new Array(KIND_COUNT).fill(0);
    const dark = smoothstep(0.02, 0.35, floralNight);
    open[KIND.LANTERN] = dark;
    open[KIND.VEILBELL] = dark * Math.min(1, (nightProgress / VEILBELL_PEAK) ** 1.8);
    open[KIND.SURGE] = surgeOpen;
    open[KIND.ECLIPSE] = eclipseOpen;
    open[KIND.SINGULAR] = singularOpen;
    return open;
  }
  function newYearBloom(time) {
    const year = Math.round((time - newYearTotality) / eclipseYear);
    if (year === 0)
      return 0;
    const newYear = newYearTotality + year * eclipseYear;
    const since = time - newYear;
    return smoothstep(-0.5, -0.1, since) * (1 - smoothstep(0.2, 0.45, since));
  }
  function eclipseBloom({ coverage, sunSine }) {
    return smoothstep(0.8, 0.98, coverage) * smoothstep(-0.02, 0.02, sunSine);
  }
  var ECLIPSE_FADE_IN_DAYS = 15 / 1440;
  var ECLIPSE_FADE_OUT_DAYS = 30 / 1440;
  var ECLIPSE_STEP_DAYS = 5 / 1440;
  var ECLIPSE_IN_STEPS = Math.round(ECLIPSE_FADE_IN_DAYS / ECLIPSE_STEP_DAYS);
  var ECLIPSE_LOOKBACK_STEPS = 30;
  function eclipseBloomAt(time, location2) {
    const levels = [];
    for (let k = 0; k < ECLIPSE_LOOKBACK_STEPS + ECLIPSE_IN_STEPS; k++) {
      const reading = skyAt(time - k * ECLIPSE_STEP_DAYS, location2);
      levels.push(eclipseBloom({ coverage: reading.coverage, sunSine: reading.sun[2] }));
    }
    let open = 0;
    for (let k = 0; k <= ECLIPSE_LOOKBACK_STEPS; k++) {
      let fadeIn = 0;
      for (let j = 0; j < ECLIPSE_IN_STEPS; j++)
        fadeIn += levels[k + j];
      open = Math.max(open, fadeIn / ECLIPSE_IN_STEPS * Math.exp(-k * ECLIPSE_STEP_DAYS / ECLIPSE_FADE_OUT_DAYS));
    }
    return open;
  }
  function surgeBloom(time) {
    let open = 0;
    for (let step = 0; step <= SURGE_LOOKBACK_STEPS; step++) {
      const ago = step * SURGE_STEP_DAYS;
      const level = smoothstep(SURGE_OPEN_LEVELS[0], SURGE_OPEN_LEVELS[1], surge(time - SURGE_DELAY_DAYS - ago));
      open = Math.max(open, level * Math.exp(-ago / SURGE_AFTERGLOW_DAYS));
    }
    return open;
  }
  function buildMeadow(maps) {
    const ground = makeTerrainSampler("pole", maps);
    const eye = ground(0, 0).height + eyeAboveGroundKm("pole");
    const flowers = [];
    for (let patch = 0; patch < FLOWER_PATCHES; patch++) {
      const bearing = tau * (patch + 0.85 * hash(patch, 411)) / FLOWER_PATCHES;
      const range2 = patch % 3 === 0 ? 6e-3 + hash(patch, 413) * 0.028 : patch % 3 === 1 ? 0.026 + hash(patch, 413) * 0.066 : 0.072 + hash(patch, 413) * 0.31;
      const centerEast = sin3(bearing) * range2, centerNorth = cos3(bearing) * range2;
      const spread = Math.max(range2 * 0.22, MIN_PATCH_SPREAD_KM);
      const palette = Math.floor(FLOWER_COLORS.length * hash(patch, 415));
      for (let stem = 0; stem < FLOWER_STEMS; stem++) {
        const seed = patch * FLOWER_STEMS + stem;
        const east = centerEast + (hash(seed, 417) - 0.5) * spread;
        const north = centerNorth + (hash(seed, 419) - 0.5) * spread;
        if (underShrine(east, north))
          continue;
        const under = ground(east, north);
        if (under.water)
          continue;
        const base = under.height - eye - (east * east + north * north) / (2 * moonRadius);
        const up = base + 22e-5 + 16e-4 * hash(seed, 421);
        const size = (2e-4 + 47e-5 * hash(seed, 423)) * (range2 > 0.072 ? 2.2 : 1);
        const color = FLOWER_COLORS[(palette + (stem % 4 === 0 ? 1 : 0)) % FLOWER_COLORS.length];
        flowers.push({
          kind: KIND.LANTERN,
          position: [east, north, up],
          base,
          range: Math.hypot(east, north),
          size,
          color,
          phase: tau * hash(seed, 425),
          petals: 4 + Math.floor(4 * hash(seed, 427)),
          crowd: 1
        });
      }
    }
    for (let group = 0; group < VEILBELL_GROUPS; group++) {
      const bearing = tau * hash(group, 731);
      const range2 = 0.015 + 0.245 * hash(group, 733) ** 1.4;
      const stems = 1 + Math.floor(3 * hash(group, 735));
      for (let stem = 0; stem < stems; stem++) {
        const seed = 5e3 + group * 4 + stem;
        const east = sin3(bearing) * range2 + (hash(seed, 737) - 0.5) * 4e-3;
        const north = cos3(bearing) * range2 + (hash(seed, 739) - 0.5) * 4e-3;
        if (underShrine(east, north))
          continue;
        const under = ground(east, north);
        if (under.water)
          continue;
        const base = under.height - eye - (east * east + north * north) / (2 * moonRadius);
        flowers.push({
          kind: KIND.VEILBELL,
          position: [east, north, base + 15e-4 + 14e-4 * hash(seed, 741)],
          base,
          range: Math.hypot(east, north),
          size: 3e-4 + 16e-5 * hash(seed, 743),
          color: VEILBELL_COLORS[Math.floor(VEILBELL_COLORS.length * hash(seed, 745))],
          phase: tau * hash(seed, 747),
          petals: 5,
          crowd: 1
        });
      }
    }
    for (let drift = 0; drift < SURGE_DRIFTS; drift++) {
      const bearing = tau * (drift + 0.7 * hash(drift, 811)) / SURGE_DRIFTS;
      const range2 = 0.02 + 0.18 * hash(drift, 813);
      const spread = 0.025 + 0.02 * hash(drift, 815);
      const palette = Math.floor(SURGE_COLORS.length * hash(drift, 817));
      for (let stem = 0; stem < SURGE_PER_DRIFT; stem++) {
        const seed = 9e3 + drift * SURGE_PER_DRIFT + stem;
        const east = sin3(bearing) * range2 + (hash(seed, 819) - 0.5) * spread;
        const north = cos3(bearing) * range2 + (hash(seed, 821) - 0.5) * spread;
        if (underShrine(east, north))
          continue;
        const under = ground(east, north);
        if (under.water)
          continue;
        const base = under.height - eye - (east * east + north * north) / (2 * moonRadius);
        flowers.push({
          kind: KIND.SURGE,
          position: [east, north, base + 8e-4 + 8e-4 * hash(seed, 823)],
          base,
          range: Math.hypot(east, north),
          size: 15e-4 + 1e-3 * hash(seed, 825),
          color: SURGE_COLORS[(palette + (stem % 3 === 0 ? 1 : 0)) % SURGE_COLORS.length],
          phase: tau * hash(seed, 827),
          petals: 9 + Math.floor(6 * hash(seed, 829)),
          crowd: 1
        });
      }
    }
    for (let cluster = 0; cluster < ECLIPSE_CLUSTERS; cluster++) {
      const bearing = tau * (cluster + 0.8 * hash(cluster, 911)) / ECLIPSE_CLUSTERS + 1.3;
      const range2 = 0.015 + 0.205 * hash(cluster, 913);
      const spread = 0.012 + 0.012 * hash(cluster, 915);
      for (let stem = 0; stem < ECLIPSE_PER_CLUSTER; stem++) {
        const seed = 12e3 + cluster * ECLIPSE_PER_CLUSTER + stem;
        const east = sin3(bearing) * range2 + (hash(seed, 917) - 0.5) * spread;
        const north = cos3(bearing) * range2 + (hash(seed, 919) - 0.5) * spread;
        if (underShrine(east, north))
          continue;
        const under = ground(east, north);
        if (under.water)
          continue;
        const base = under.height - eye - (east * east + north * north) / (2 * moonRadius);
        flowers.push({
          kind: KIND.ECLIPSE,
          position: [east, north, base + 5e-4 + 7e-4 * hash(seed, 921)],
          base,
          range: Math.hypot(east, north),
          size: 5e-4 + 3e-4 * hash(seed, 923),
          color: ECLIPSE_COLORS[Math.floor(ECLIPSE_COLORS.length * hash(seed, 925))],
          phase: tau * hash(seed, 927),
          petals: 5 + Math.floor(4 * hash(seed, 929)),
          crowd: 1
        });
      }
    }
    {
      const others = flowers.slice();
      const placed = [];
      const clear = (east, north) => others.every(({ position: [e, n3] }) => Math.hypot(e - east, n3 - north) >= SINGULAR_CLEAR_KM) && placed.every(([e, n3]) => Math.hypot(e - east, n3 - north) >= SINGULAR_SPACING_KM);
      const place = (east, north, size, phase) => {
        const under = ground(east, north);
        if (under.water || underShrine(east, north))
          return;
        const base = under.height - eye - (east * east + north * north) / (2 * moonRadius);
        placed.push([east, north]);
        flowers.push({
          kind: KIND.SINGULAR,
          position: [east, north, base + 0.6 * size],
          base,
          range: Math.hypot(east, north),
          size,
          color: SINGULAR_COLOR,
          phase,
          petals: 7,
          crowd: 1
        });
      };
      place(...SINGULAR_PLACE, SINGULAR_SIZE_KM, 0);
      const candidates = [];
      const step = 6e-3;
      for (let east = -SINGULAR_RANGE_KM[1]; east <= SINGULAR_RANGE_KM[1]; east += step) {
        for (let north = -SINGULAR_RANGE_KM[1]; north <= SINGULAR_RANGE_KM[1]; north += step) {
          const range2 = Math.hypot(east, north);
          if (range2 >= SINGULAR_RANGE_KM[0] && range2 <= SINGULAR_RANGE_KM[1])
            candidates.push([east, north]);
        }
      }
      candidates.forEach((candidate, i) => candidate.push(hash(i, 1501)));
      candidates.sort((a, b) => a[2] - b[2]);
      for (const [east, north, order] of candidates) {
        if (placed.length > SINGULAR_MORE)
          break;
        const e = east + (hash(Math.floor(order * 1e6), 1503) - 0.5) * step, n3 = north + (hash(Math.floor(order * 1e6), 1505) - 0.5) * step;
        if (!clear(e, n3))
          continue;
        place(e, n3, 4e-3 + 3e-3 * hash(Math.floor(order * 1e6), 1507), tau * order);
      }
    }
    const reach2 = POOL_RADIUS_KM * POOL_RADIUS_KM;
    for (const flower of flowers) {
      let crowd = 0;
      for (const other of flowers) {
        const dx = other.position[0] - flower.position[0], dy = other.position[1] - flower.position[1];
        if (dx * dx + dy * dy < reach2)
          crowd++;
      }
      flower.crowd = crowd;
    }
    flowers.sort((a, b) => b.range - a.range);
    return { flowers, count: flowers.length };
  }

  // js/oikoumene/sim/waves.js
  var WAVE_EVERY_S = 14;
  var WAVE_REACH_KM = 0.33;
  var WAVE_SPEED_KM_S = 6e-3;
  var WAVE_WIDTH_KM = 0.03;
  var WAVE_LIFE_S = 70;
  var WAVE_GAIN = 1.2;
  var MAX_WAVES = 8;
  var smooth2 = (a, b, x) => {
    const t = clamp2((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function activeWaves(seconds) {
    const waves = [];
    const newest = Math.floor(seconds / WAVE_EVERY_S);
    for (let j = newest; j > newest - Math.ceil(WAVE_LIFE_S / WAVE_EVERY_S) - 1 && waves.length < MAX_WAVES; j--) {
      const start = (j + 0.8 * hash(j, 2101)) * WAVE_EVERY_S;
      const age = seconds - start;
      if (age < 0 || age > WAVE_LIFE_S)
        continue;
      const angle = 6.283185307179586 * hash(j, 2103);
      const range2 = WAVE_REACH_KM * Math.sqrt(hash(j, 2105));
      const strength = (0.6 + 0.4 * hash(j, 2107)) * smooth2(0, 5, age) * (1 - smooth2(WAVE_LIFE_S * 0.5, WAVE_LIFE_S, age));
      waves.push({ east: Math.sin(angle) * range2, north: Math.cos(angle) * range2, radius: age * WAVE_SPEED_KM_S, strength });
    }
    return waves;
  }
  function waveBoost(waves, east, north) {
    let sum = 0;
    for (const wave of waves) {
      const off = Math.hypot(east - wave.east, north - wave.north) - wave.radius;
      sum += wave.strength * Math.exp(-((off / WAVE_WIDTH_KM) ** 2));
    }
    return 1 + WAVE_GAIN * Math.min(1.5, sum);
  }
  function packWaves(waves) {
    const out = new Float32Array(MAX_WAVES * 4);
    waves.slice(0, MAX_WAVES).forEach((wave, i) => out.set([wave.east, wave.north, wave.radius, wave.strength], i * 4));
    return out;
  }
  var WAVES_GLSL = `
float waveBoost(vec2 at) {
  float sum = 0.;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 w = uWaves[i];
    float off = (length(at - w.xy) - w.z) / ${WAVE_WIDTH_KM.toFixed(4)};
    sum += w.w * exp(-off * off);
  }
  return 1. + ${WAVE_GAIN.toFixed(3)} * min(1.5, sum);
}`;

  // js/oikoumene/gl/flowers.js
  var PETAL_GAIN = 1.8;
  var SATURATION = 1.5;
  var BLOOM_GAIN = 0.55;
  var BLOOM_FALLOFF = 2.5;
  var HALO_GAIN = 0.25;
  var HALO_FALLOFF = 0.9;
  var CENTRE_GAIN = 1.2;
  var CENTRE_FALLOFF = 30;
  var QUAD_HALO = 2.6;
  var MIN_PIXELS = 1.5;
  var MAX_PETAL_PX = 24;
  var SURGE_MAX_PX = 110;
  var ECLIPSE_MAX_PX = 48;
  var SINGULAR_MAX_PX = 160;
  var SINGULAR_POOL_KM = 0.015;
  var DOT_PX_LOW = 2;
  var DOT_PX_HIGH = 3;
  var DOT_RADIUS_PX = 7;
  var DOT_GAIN = 0.9;
  var DOT_FALLOFF = 4;
  var POOL_GAIN = 0.06;
  var POOL_DOT_GAIN = 0.5;
  var POOL_CROWDING = 0.6;
  var PETAL_CROWDING = 0.5;
  var BLOOM_CROWDING = 0.5;
  var HALO_CROWDING = 1;
  var CENTRE_CROWDING = 0.5;
  var NEAR_KM = 3e-4;
  var OCCLUSION_TOLERANCE_KM = 17e-4;
  var OCCLUSION_FEATHER_KM = 15e-4;
  var NIGHT_FLOOR = 5e-3;
  var DAY_FLOOR = 0.02;
  var BUD_SCALE = 0.4;
  var SURGE_BUD_SCALE = 0.15;
  var CLOSED_GLOW = [0.06, 0.12, 0.03, 0, 0];
  var KIND_GAIN = [1, 1.8, 2.2, 1.6, 1.4];
  var STEM_HALF_PX = 0.8;
  var PASS_PETALS = 0;
  var PASS_POOL = 1;
  var PASS_STEM = 2;
  var MODE_GLOW = 0;
  var MODE_PIGMENT = 1;
  var GLOW_ORDER = [PASS_POOL, PASS_STEM, PASS_PETALS];
  var PIGMENT_ORDER = [PASS_STEM, PASS_PETALS];
  var INSTANCE_FLOATS = 12;
  var STRIDE_BYTES2 = INSTANCE_FLOATS * 4;
  var INSTANCE_ATTRIBUTES = [[1, 3, 0], [2, 1, 12], [3, 1, 16], [4, 3, 20], [5, 1, 32], [6, 1, 36], [7, 1, 40], [8, 1, 44]];
  function flowerInstances(meadow) {
    const out = new Float32Array(meadow.flowers.length * INSTANCE_FLOATS);
    meadow.flowers.forEach((flower, i) => {
      var _a2;
      const base = i * INSTANCE_FLOATS;
      out.set(flower.position, base);
      out[base + 3] = flower.base;
      out[base + 4] = flower.size;
      out[base + 5] = flower.color[0] / 255;
      out[base + 6] = flower.color[1] / 255;
      out[base + 7] = flower.color[2] / 255;
      out[base + 8] = flower.phase;
      out[base + 9] = flower.petals;
      out[base + 10] = flower.crowd;
      out[base + 11] = (_a2 = flower.kind) != null ? _a2 : KIND.LANTERN;
    });
    return out;
  }
  var vertexSource3 = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uPixel, uNight, uSeconds, uVistaRowScale;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
uniform int uPass, uMode;
// Kind filter: draw only the kind uOnlyKind (when >= 0), and never uSkipKind (when >= 0).
uniform int uOnlyKind, uSkipKind;
uniform float uOpen[${KIND_COUNT}];
// Swells of light (sim/waves.js): lanterns brighten as one passes.
uniform vec4 uWaves[${MAX_WAVES}];
layout(location = 0) in vec2 aQuadCorner;
layout(location = 1) in vec3 aCenter;
layout(location = 2) in float aBase;
layout(location = 3) in float aSize;
layout(location = 4) in vec3 aColor;
layout(location = 5) in float aPhase;
layout(location = 6) in float aPetals;
layout(location = 7) in float aCrowd;
layout(location = 8) in float aKind;
out vec2 vLocal;
out vec2 vDotLocal;
out float vDot;
out vec3 vColor;
out float vIntensity;
out float vPetals;
out float vRotation;
out float vCrowd;
out float vVisible;
out float vRange;
out float vOpen;
out float vHeadPx;
flat out int vKind;
const float NEAR_KM = ${NEAR_KM.toFixed(6)};
const float QUAD_HALO = ${QUAD_HALO.toFixed(4)};
const float MIN_PIXELS = ${MIN_PIXELS.toFixed(4)};
const float MAX_PETAL_PX = ${MAX_PETAL_PX.toFixed(3)};
const float POOL_RADIUS = ${POOL_RADIUS_KM.toFixed(6)};
const float OCCLUSION_TOLERANCE = ${OCCLUSION_TOLERANCE_KM.toFixed(6)};
const float OCCLUSION_FEATHER = ${OCCLUSION_FEATHER_KM.toFixed(6)};
const float DOT_PX_LOW = ${DOT_PX_LOW.toFixed(3)};
const float DOT_PX_HIGH = ${DOT_PX_HIGH.toFixed(3)};
const float DOT_RADIUS_PX = ${DOT_RADIUS_PX.toFixed(3)};
const float FLOWER_MIN_ASPECT = ${FLOWER_MIN_ASPECT.toFixed(4)};
const float BUD_SCALE = ${BUD_SCALE.toFixed(3)};
const float STEM_HALF_PX = ${STEM_HALF_PX.toFixed(3)};
const float SURGE_MAX_PX = ${SURGE_MAX_PX.toFixed(3)};
const float SURGE_BUD_SCALE = ${SURGE_BUD_SCALE.toFixed(3)};
const float ECLIPSE_MAX_PX = ${ECLIPSE_MAX_PX.toFixed(3)};
const float SINGULAR_MAX_PX = ${SINGULAR_MAX_PX.toFixed(3)};
const float SINGULAR_POOL = ${SINGULAR_POOL_KM.toFixed(6)};
const int VEILBELL = ${KIND.VEILBELL};
const int SURGE = ${KIND.SURGE};
const int ECLIPSE = ${KIND.ECLIPSE};
const int SINGULAR = ${KIND.SINGULAR};
const int LANTERN = ${KIND.LANTERN};

${VISTA_TEXEL_GLSL}
${WAVES_GLSL}

${PROJECTION_GLSL}
vec2 project(vec3 p, out float depth) {
  depth = max(paniniDepth(p), NEAR_KM);
  return vec2(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane) / depth;
}

void main() {
  vKind = int(aKind + .5);
  if ((uOnlyKind >= 0 && vKind != uOnlyKind) || vKind == uSkipKind) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float open = uOpen[vKind];
  vOpen = open;

  // Occlusion of the whole flower: the vista depth along its base ray is the horizontal range of the ground there
  // (0 is no hit). Land in front hides it, fading over a feather band.
  float baseRange = length(aCenter.xy);
  float terrain = texelFetch(uVistaDepth, vistaTexel(normalize(vec3(aCenter.xy, aBase))), 0).r;
  float gap = baseRange - terrain - OCCLUSION_TOLERANCE;
  vVisible = terrain > 0. ? 1. - smoothstep(0., OCCLUSION_FEATHER, gap) : 1.;
  vRange = baseRange;

  float depth;
  vec2 headNdc = project(aCenter, depth);
  // NDC per device pixel: one pixel is uPixel / plane in NDC height and uPixel / (plane \xB7 aspect) in NDC width.
  vec2 ndcPerPixel = uPixel * vec2(1. / (uPlane * uAspect), 1. / uPlane);
  // A closed head is smaller: a bud.
  float budScale = vKind == SURGE || vKind == SINGULAR ? SURGE_BUD_SCALE : BUD_SCALE;
  float headSize = aSize * (uMode == ${MODE_PIGMENT} && vKind != SURGE ? budScale : mix(budScale, 1., open));
  float petalPx = min(headSize / (depth * uPixel), vKind == SURGE ? SURGE_MAX_PX : vKind == ECLIPSE ? ECLIPSE_MAX_PX
    : vKind == SINGULAR ? SINGULAR_MAX_PX : MAX_PETAL_PX);
  vHeadPx = petalPx;

  vec4 clip;
  vDotLocal = aQuadCorner;
  vDot = 0.;
  if (uPass == ${PASS_PETALS}) {
    // A head behind the view is dropped (its clamped depth would put it anywhere).
    if (paniniDepth(aCenter) <= NEAR_KM) { gl_Position = vec4(2., 2., 2., 1.); return; }
    // The screen-space ellipse. Its minor axis is the screen projection of local up; a lantern's squash is the sine of
    // the depression of the view ray to the flower, clamped to FLOWER_MIN_ASPECT. A veilbell hangs upright.
    float sinDepression = vKind == VEILBELL || vKind == ECLIPSE || vKind == SINGULAR ? 1. : clamp(-aCenter.z / max(length(aCenter), NEAR_KM), FLOWER_MIN_ASPECT, 1.);
    vec2 minorDir = vec2(uRight.z, uUp.z);
    float minorLength = length(minorDir);
    minorDir = minorLength > 1e-4 ? minorDir / minorLength : vec2(0., 1.);
    vec2 majorDir = vec2(-minorDir.y, minorDir.x);
    float majorPx = max(QUAD_HALO * petalPx, MIN_PIXELS);
    float minorPx = majorPx * sinDepression;
    vec2 ellipsePx = majorDir * (aQuadCorner.x * majorPx) + minorDir * (aQuadCorner.y * minorPx);
    // Dot blend: below DOT_PX_HIGH the head becomes a round, unsquashed glow of DOT_RADIUS_PX.
    vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, petalPx);
    vec2 offsetPx = uMode == ${MODE_PIGMENT} ? ellipsePx : mix(ellipsePx, aQuadCorner * DOT_RADIUS_PX, vDot);
    // Local coordinates in head radii, unsquashed: x across, y along the projected up.
    vLocal = aQuadCorner * (majorPx / petalPx);
    vec2 ndc = headNdc + offsetPx * ndcPerPixel;
    clip = vec4(ndc * depth, depth - 2. * NEAR_KM, depth);
  } else if (uPass == ${PASS_STEM}) {
    // A thin line from the ground to the head, a fixed width on screen. Only veilbells have one.
    if (vKind != VEILBELL) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float s = (aQuadCorner.y + 1.) * .5;
    vec3 foot = vec3(aCenter.xy, aBase);
    // A stem with either end behind the view is dropped: clamping that end's depth would fling the line across the
    // whole screen.
    if (min(paniniDepth(foot), paniniDepth(aCenter)) <= NEAR_KM) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float footDepth;
    vec2 footNdc = project(foot, footDepth);
    vec2 alongPx = (headNdc - footNdc) / ndcPerPixel;
    vec2 across = length(alongPx) > 1e-4 ? normalize(vec2(-alongPx.y, alongPx.x)) : vec2(1., 0.);
    float pointDepth;
    vec2 pointNdc = project(mix(foot, aCenter, s), pointDepth);
    vec2 ndc = pointNdc + across * aQuadCorner.x * STEM_HALF_PX * ndcPerPixel;
    clip = vec4(ndc * pointDepth, pointDepth - 2. * NEAR_KM, pointDepth);
    vLocal = vec2(aQuadCorner.x, s);
    // A stem too short to see is dropped.
    vDot = 1. - smoothstep(1., 4., length(alongPx));
  } else {
    // The pool: flat on the ground, under the flower. Its quad lies in the horizontal plane, with the second axis
    // toward the observer; a distant pool becomes a dot.
    vec3 centre = aCenter;
    centre.z = aBase;
    float horizontalLength = length(centre.xy);
    vec3 horizontal = horizontalLength > 0. ? vec3(-centre.xy / horizontalLength, 0.) : vec3(0., -1., 0.);
    vec3 axisA = vec3(-horizontal.y, horizontal.x, 0.);
    float poolRadius = vKind == SINGULAR ? SINGULAR_POOL : POOL_RADIUS;
    vec3 p = centre + poolRadius * (aQuadCorner.x * axisA + aQuadCorner.y * horizontal);
    float w = paniniDepth(p);
    vec4 worldClip = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * NEAR_KM, w);
    float poolPx = poolRadius / (depth * uPixel);
    vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, poolPx);
    vec4 dotClip = vec4((headNdc + aQuadCorner * DOT_RADIUS_PX * ndcPerPixel) * depth, depth - 2. * NEAR_KM, depth);
    clip = mix(worldClip, dotClip, vDot);
    vLocal = aQuadCorner;
  }
  gl_Position = clip;

  vColor = aColor;
  vPetals = aPetals;
  vRotation = aPhase;
  vCrowd = aCrowd;
  // Pulse on wall-clock time. STAGE 2 HOOK: the animation (bloom and close, spreading light) replaces this term.
  float pulse = .76 + .20 * sin(uSeconds * .84 + aPhase) + .04 * sin(uSeconds * 1.91 - aPhase);
  // Eclipse-blooms are lit by the eclipse, not the night.
  vIntensity = (vKind == ECLIPSE ? 1. : uNight) * pulse;
  // Lanterns brighten as a swell of light passes.
  if (vKind == LANTERN) vIntensity *= waveBoost(aCenter.xy);
}`;
  var fragmentSource3 = `#version 300 es
precision highp float;
precision highp int;
const float PETAL_GAIN = ${PETAL_GAIN.toFixed(3)};
const float SATURATION = ${SATURATION.toFixed(3)};
const float BLOOM_GAIN = ${BLOOM_GAIN.toFixed(3)};
const float BLOOM_FALLOFF = ${BLOOM_FALLOFF.toFixed(3)};
const float HALO_GAIN = ${HALO_GAIN.toFixed(3)};
const float HALO_FALLOFF = ${HALO_FALLOFF.toFixed(3)};
const float CENTRE_GAIN = ${CENTRE_GAIN.toFixed(3)};
const float CENTRE_FALLOFF = ${CENTRE_FALLOFF.toFixed(3)};
const float DOT_GAIN = ${DOT_GAIN.toFixed(3)};
const float DOT_FALLOFF = ${DOT_FALLOFF.toFixed(3)};
const float POOL_GAIN = ${POOL_GAIN.toFixed(3)};
const float POOL_DOT_GAIN = ${POOL_DOT_GAIN.toFixed(3)};
const float POOL_EXPONENT = ${POOL_CROWDING.toFixed(3)};
const float PETAL_EXPONENT = ${PETAL_CROWDING.toFixed(3)};
const float BLOOM_EXPONENT = ${BLOOM_CROWDING.toFixed(3)};
const float HALO_EXPONENT = ${HALO_CROWDING.toFixed(3)};
const float CENTRE_EXPONENT = ${CENTRE_CROWDING.toFixed(3)};
const float CLOSED_GLOW[${KIND_COUNT}] = float[${KIND_COUNT}](${CLOSED_GLOW.map((value) => value.toFixed(3)).join(", ")});
const float KIND_GAIN[${KIND_COUNT}] = float[${KIND_COUNT}](${KIND_GAIN.map((value) => value.toFixed(3)).join(", ")});
const int VEILBELL = ${KIND.VEILBELL};
const int SURGE = ${KIND.SURGE};
const int ECLIPSE = ${KIND.ECLIPSE};
const int SINGULAR = ${KIND.SINGULAR};
uniform int uPass, uMode;
uniform float uDay, uSeconds;
in vec2 vLocal;
in vec2 vDotLocal;
in float vDot;
in vec3 vColor;
in float vIntensity;
in float vPetals;
in float vRotation;
in float vCrowd;
in float vVisible;
in float vRange;
in float vOpen;
in float vHeadPx;
flat in int vKind;
out vec4 fragColor;

// A veilbell's cup, in head radii (x across, y up; the mouth faces down). Returns the cup's coverage, and its inner
// light: brightest at the mouth.
vec2 bell(vec2 p) {
  // The cup flares from a rounded crown (y = .75) to a wide mouth (y = -.55).
  float t = clamp((.75 - p.y) / 1.3, 0., 1.);
  float halfWidth = .22 + .5 * pow(t, 1.6) + .08 * smoothstep(.85, 1., t);
  float crown = length(vec2(p.x / .3, (p.y - .62) / .2));
  float inside = (p.y < .62 ? step(abs(p.x), halfWidth) : step(crown, 1.)) * step(-.55, p.y);
  float edge = 1. - smoothstep(.0, .06, abs(abs(p.x) - halfWidth)) * step(p.y, .62);
  float body = inside * (.35 + .65 * t) ;
  float mouthY = p.y + .5;
  float mouth = exp(-mouthY * mouthY * 10. - p.x * p.x * 2.5);
  return vec2(max(body, edge * inside), mouth);
}

// A surge-flower's starburst, in head radii: vPetals filaments from the centre, reaching reach (they lengthen as the
// flower opens), each with a bead at its tip, flickering on wall-clock time. Returns the filaments' coverage, the
// beads, and the core.
vec3 starburst(vec2 p, float reach) {
  float r = length(p);
  float rays = floor(vPetals + .5);
  float sector = 6.283185307179586 / rays;
  float theta = atan(p.y, p.x) - vRotation;
  float k = floor(theta / sector + .5);
  float off = theta - k * sector;
  // Each filament curls a little, and flickers at its own rate.
  float curl = off - .35 * r * r * sin(vRotation + k * 1.7);
  float flicker = .72 + .18 * sin(uSeconds * (1.7 + .23 * mod(k, 5.)) + k * 2.1 + vRotation)
    + .10 * sin(uSeconds * 4.3 + k * 1.3);
  // At least about a pixel wide, so the filaments never vanish at a distance.
  float width = max(.035 + .02 * (1. - r), 2.2 / max(vHeadPx, 1.));
  float filament = (1. - smoothstep(width * .5, width, abs(curl) * r)) * step(r, reach) * smoothstep(.06, .16, r);
  vec2 tip = reach * vec2(cos(k * sector + vRotation + .35 * reach * reach * sin(vRotation + k * 1.7)),
                          sin(k * sector + vRotation + .35 * reach * reach * sin(vRotation + k * 1.7)));
  float beadSize = max(.045, 1.2 / max(vHeadPx, 1.));
  float bead = exp(-dot(p - tip, p - tip) / (2. * beadSize * beadSize));
  float core = exp(-r * r * 40.);
  return vec3(filament * flicker, bead * flicker, core);
}

void main() {
  if (vVisible <= 0.) discard;
  // Distance and haze fade, from the flower's horizontal range (the same term for every fragment of the flower).
  float range = vRange;
  float fade = (1. - .46 * smoothstep(.09, .38, range)) * (1. - (1. - exp(-range * .009)) * (.24 + .32 * uDay));

  if (uMode == ${MODE_PIGMENT}) {
    // Daylight: closed buds and stems in plain colour, lit by the day, alpha-blended (premultiplied).
    float light = .14 + .5 * uDay;
    float alpha;
    vec3 colour;
    if (uPass == ${PASS_STEM}) {
      alpha = (1. - smoothstep(.5, 1., abs(vLocal.x))) * .85 * (1. - vDot);
      colour = vec3(.16, .2, .15) * light;
    } else {
      // A closed bud: a small upright teardrop of the flower's colour, darkened. A distant bud fades out.
      vec2 p = vLocal;
      // The vertex shader already sizes the head to the bud (SURGE_BUD_SCALE) when closed; a surge-flower's head grows
      // as it opens, so its bud is kept bud-sized within it. (Shrinking here too made the buds invisible, 2026-12-09.)
      float scale = vKind == SURGE ? mix(1., 1. / ${SURGE_BUD_SCALE.toFixed(3)}, vOpen) : 1.;
      vec2 b = p * scale;
      float tip = b.y > 0. ? 1. - .55 * b.y : 1.;
      float bud = 1. - smoothstep(.75, .95, length(vec2(b.x / (.55 * tip), b.y)));
      alpha = bud * (1. - vOpen);
      colour = mix(vec3(.18, .22, .16), vColor * .55, .7) * light;
      if (vKind == SURGE && vOpen > 0.) {
        // A surge-flower opened by a daytime surge: its starburst, pale and unlit.
        vec3 star = starburst(p, mix(.3, 1., vOpen));
        float shape = clamp(star.x + star.y + star.z, 0., 1.) * vOpen;
        colour = mix(colour, mix(vColor, vec3(1.), .35) * light * 1.1, shape / max(alpha + shape, 1e-4));
        alpha = max(alpha, shape);
      }
      alpha *= 1. - vDot;
    }
    alpha *= vVisible * (.35 + .65 * fade);
    if (alpha <= .002) discard;
    fragColor = vec4(colour * alpha, alpha);
    return;
  }

  // Glow: the Long Night's light. A closed flower keeps only a hint of it.
  float glow = mix(CLOSED_GLOW[vKind], KIND_GAIN[vKind], vOpen);
  // Saturated colour: the palette pushed away from its grey.
  float lum = dot(vColor, vec3(.3, .59, .11));
  vec3 vivid = clamp(vec3(lum) + (vColor - vec3(lum)) * SATURATION, 0., 1.);
  vec3 pale = vec3(.97, 1., .9);

  vec3 colour;
  float gain;
  float r = length(vLocal);
  if (uPass == ${PASS_POOL}) {
    // A soft disc that falls to zero at its edge, weighted by the crowd so shared pools do not add up. A distant
    // pool is a round glow instead of a disc.
    float d = length(vDotLocal);
    vec3 disc = vColor * pow(max(0., 1. - r * r), 2.) * pow(vCrowd, -POOL_EXPONENT);
    vec3 dotGlow = vColor * exp(-d * d * DOT_FALLOFF) * pow(vCrowd, -POOL_EXPONENT);
    colour = mix(disc, dotGlow, vDot);
    gain = mix(POOL_GAIN, POOL_DOT_GAIN, vDot) * (vKind == SINGULAR ? 5. : 1.);
  } else if (uPass == ${PASS_STEM}) {
    // The stem, lit from above by its cup: faint, brightening toward the head.
    float across = 1. - smoothstep(.3, 1., abs(vLocal.x));
    float y2 = vLocal.y * vLocal.y;
    colour = vivid * across * (.03 + .4 * y2 * y2 * y2) * (1. - vDot);
    gain = 1.;
  } else if (vKind == SINGULAR) {
    // The singular bloom: a cupped lotus of translucent, iridescent petals in three layers (an outer fan, a middle
    // ring, an inner upright cluster), spreading as it opens, around a glowing blue-white heart.
    vec2 base = vec2(0., -.55);
    float petals = 0., rims = 0., hueAt = 0., weight = 0.;
    for (int layer = 0; layer < 3; layer++) {
      int count = layer == 0 ? 7 : layer == 1 ? 5 : 3;
      float spread = (layer == 0 ? 1.25 : layer == 1 ? .8 : .35) * mix(.45, 1., vOpen);
      float len = layer == 0 ? 1.15 : layer == 1 ? 1.25 : 1.05;
      float wide = layer == 0 ? .3 : layer == 1 ? .27 : .24;
      for (int k = 0; k < 7; k++) {
        if (k >= count) break;
        float a = count == 1 ? 0. : (float(k) / float(count - 1) * 2. - 1.) * spread;
        vec2 dir = vec2(sin(a), cos(a));
        vec2 rel = vLocal - base;
        float u = dot(rel, dir) / len, v = dot(rel, vec2(dir.y, -dir.x));
        if (u <= 0. || u >= 1.) continue;
        float halfWidth = wide * pow(sin(3.14159 * u), .8) * (1. - .25 * u);
        float edge = abs(v) / max(halfWidth, 1e-4);
        float inside = 1. - smoothstep(.85, 1., edge);
        if (inside <= 0.) continue;
        // Translucent: the body faint, the rim and the centre vein brighter.
        float rim = smoothstep(.55, .95, edge) * inside;
        float vein = exp(-edge * edge * 30.) * inside * .5;
        petals += inside * (.22 + .1 * float(layer)) + vein;
        rims += rim;
        hueAt += inside * (.11 * float(k) + .29 * float(layer) + .45 * u);
        weight += inside;
      }
    }
    // Iridescence: the hue drifts along each petal, between petals and slowly over time, softened toward white.
    float hue = hueAt / max(weight, 1e-4) + .06 * uSeconds + vRotation / 6.28318;
    vec3 rainbow = .5 + .5 * cos(6.28318 * (hue + vec3(0., .33, .67)));
    vec3 pearl = mix(vec3(.92, .95, 1.), rainbow, .5);
    vec2 toHeart = vLocal - vec2(0., -.2);
    float heart = exp(-dot(toHeart, toHeart) * 14.) * (.85 + .15 * sin(uSeconds * 1.3));
    float halo = exp(-r * r * .7) * .12;
    colour = pearl * (petals * .7 + rims * .9) + vec3(.75, .88, 1.) * (heart * .75 + halo);
    if (vDot > 0.) {
      float d = length(vDotLocal);
      colour = mix(colour, vec3(.85, .92, 1.) * exp(-d * d * DOT_FALLOFF) * DOT_GAIN, vDot);
    }
    gain = PETAL_GAIN;
  } else if (vKind == ECLIPSE) {
    // The corona: dark inside, a bright pale-gold rim, faint streamers radiating out, and deep red flickers (like
    // prominences) at a few places on the rim. It grows from a small ring as it opens.
    float rim = mix(.35, .62, vOpen);
    float theta = atan(vLocal.y, vLocal.x);
    float ringOff = (r - rim) / .05;
    float ring = exp(-ringOff * ringOff);
    float streamers = smoothstep(rim - .02, rim + .05, r) * exp(-(r - rim) * 2.4)
      * (.25 + .75 * pow(.5 + .5 * sin(theta * floor(vPetals + .5) * 1.5 + vRotation + .3 * sin(uSeconds * .4 + vRotation)), 6.));
    // Five prominences: deep red tongues licking out from the rim, each flickering at its own rate, and reddening the
    // streamers around them.
    float prominence = 0., glowRed = 0.;
    for (int k = 0; k < 5; k++) {
      float angle = vRotation * (1.7 + float(k)) + float(k) * 1.3;
      vec2 dir = vec2(cos(angle), sin(angle));
      float flicker = .55 + .45 * sin(uSeconds * (2.3 + float(k) * .7) + vRotation * 3. + float(k));
      // A tongue licking outward from the rim, never thinner or shorter than a couple of pixels, so it shows at a distance.
      float px = 1. / max(vHeadPx, 1.);
      float reach = max(.14 + .14 * flicker, 3. * px);
      float thick = max(.045, 1.4 * px);
      vec2 rel = vLocal - (rim + reach * .5) * dir;
      float along = dot(rel, dir), across = dot(rel, vec2(-dir.y, dir.x));
      prominence += exp(-along * along / (reach * reach * .3) - across * across / (thick * thick)) * flicker;
      glowRed += exp(-dot(vLocal - rim * dir, vLocal - rim * dir) * 18.) * flicker;
    }
    colour = mix(vColor, vec3(1., .3, .2), clamp(glowRed * .5, 0., .6)) * (ring * 1.2 + streamers * .45)
      + vec3(1., .12, .08) * prominence * 2.2;
    if (vDot > 0.) {
      // Far off, a dim point of its own warm colour, not a white smear.
      float d = length(vDotLocal);
      vec3 warm = clamp(vec3(lum) + (vColor - vec3(lum)) * 2.5, 0., 1.);
      colour = mix(colour, warm * exp(-d * d * DOT_FALLOFF * 1.5) * DOT_GAIN * .35, vDot);
    }
    gain = PETAL_GAIN;
  } else if (vKind == SURGE) {
    // The starburst: filaments that lengthen as the flower opens, bright beads at their tips, a hot core and a halo.
    vec3 star = starburst(vLocal, mix(.2, 1., vOpen));
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * .8;
    colour = vivid * (star.x * 1.1 + star.y * .9 + halo) + pale * (star.y * .45 + star.z * .4);
    if (vDot > 0.) {
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5;
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  } else if (vKind == VEILBELL) {
    // The cup, glowing from inside, its mouth brightest, with a soft halo.
    vec2 cup = bell(vLocal);
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * pow(vCrowd, -HALO_EXPONENT);
    colour = vivid * (cup.x * .55 + halo) + pale * cup.y * .9;
    if (vDot > 0.) {
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5;
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  } else {
    // A lantern. Lobes: the petal tips are at radius 1, the gaps between them at about .38.
    float theta = atan(vLocal.y, vLocal.x);
    float lobe = abs(cos(.5 * floor(vPetals + .5) * (theta - vRotation)));
    float tip = .38 + .62 * pow(lobe, 1.4);
    float petal = 1. - smoothstep(tip - .10, tip + .02, r);
    float shade = mix(.8, 1., smoothstep(0., 1., r));
    float bloom = exp(-r * r * BLOOM_FALLOFF) * BLOOM_GAIN * pow(vCrowd, -BLOOM_EXPONENT);
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * pow(vCrowd, -HALO_EXPONENT);
    float centre = exp(-r * r * CENTRE_FALLOFF) * CENTRE_GAIN * pow(vCrowd, -CENTRE_EXPONENT);
    colour = vivid * (petal * shade * pow(vCrowd, -PETAL_EXPONENT) + bloom + halo) + pale * centre;
    if (vDot > 0.) {
      // The distant dot: a round glow of the same colour, with a small hot centre.
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN * pow(vCrowd, -BLOOM_EXPONENT)
        + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5 * pow(vCrowd, -CENTRE_EXPONENT);
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  }
  fragColor = vec4(colour * vIntensity * fade * gain * glow, 1.);
}`;
  var UNIFORM_NAMES3 = [
    "uForward",
    "uRight",
    "uUp",
    "uPlane",
    "uAspect",
    "uPixel",
    "uNight",
    "uSeconds",
    "uPass",
    "uMode",
    "uDay",
    "uOpen",
    "uVistaSize",
    "uVistaRowScale",
    "uVistaDepth",
    "uOnlyKind",
    "uSkipKind",
    "uWaves",
    "uPanini"
  ];
  function createFlowers(gl, { vistaDepth }) {
    const built = [];
    try {
      const prog = program(gl, vertexSource3, fragmentSource3);
      built.push(() => gl.deleteProgram(prog));
      const U = Object.fromEntries(UNIFORM_NAMES3.map((name) => [name, gl.getUniformLocation(prog, name)]));
      const vao = gl.createVertexArray();
      built.push(() => gl.deleteVertexArray(vao));
      gl.bindVertexArray(vao);
      const corners = gl.createBuffer();
      built.push(() => gl.deleteBuffer(corners));
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const instances = gl.createBuffer();
      built.push(() => gl.deleteBuffer(instances));
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      for (const [index, size, offset2] of INSTANCE_ATTRIBUTES) {
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE_BYTES2, offset2);
        gl.vertexAttribDivisor(index, 1);
      }
      gl.bindVertexArray(null);
      gl.useProgram(prog);
      gl.uniform1i(U.uVistaDepth, 0);
      let count = 0;
      return {
        setMeadow(meadow) {
          if (!meadow || meadow.flowers.length === 0) {
            count = 0;
            return;
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, instances);
          gl.bufferData(gl.ARRAY_BUFFER, flowerInstances(meadow), gl.STATIC_DRAW);
          count = meadow.flowers.length;
        },
        draw(u) {
          var _a2, _b2, _c2, _d2, _e2, _f, _g;
          const glowing = u.floralNight > NIGHT_FLOOR || ((_b2 = (_a2 = u.open) == null ? void 0 : _a2[KIND.ECLIPSE]) != null ? _b2 : 0) > 1e-3;
          const budding = u.day > DAY_FLOOR;
          if (u.site !== "pole" || count === 0 || !(glowing || budding))
            return;
          const vista = vistaDepth();
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
          gl.enable(gl.BLEND);
          gl.uniform3fv(U.uForward, u.forward);
          gl.uniform3fv(U.uRight, u.right);
          gl.uniform3fv(U.uUp, u.up);
          gl.uniform1f(U.uPlane, u.plane);
          gl.uniform1f(U.uAspect, u.aspect);
          gl.uniform1f(U.uPanini, (_c2 = u.panini) != null ? _c2 : 0);
          gl.uniform1f(U.uPixel, u.pixel);
          gl.uniform1f(U.uNight, u.floralNight);
          gl.uniform1f(U.uSeconds, u.seconds);
          gl.uniform1f(U.uDay, u.day);
          gl.uniform1fv(U.uOpen, Float32Array.from((_d2 = u.open) != null ? _d2 : new Array(KIND_COUNT).fill(1)));
          gl.uniform1i(U.uOnlyKind, (_e2 = u.onlyKind) != null ? _e2 : -1);
          gl.uniform1i(U.uSkipKind, (_f = u.skipKind) != null ? _f : -1);
          gl.uniform4fv(U.uWaves, (_g = u.waves) != null ? _g : new Float32Array(MAX_WAVES * 4));
          gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1]);
          gl.uniform1f(U.uVistaRowScale, vista.rowScale);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, vista.texture);
          if (budding) {
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.uniform1i(U.uMode, MODE_PIGMENT);
            for (const pass of PIGMENT_ORDER) {
              gl.uniform1i(U.uPass, pass);
              gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
            }
          }
          if (glowing) {
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.uniform1i(U.uMode, MODE_GLOW);
            for (const pass of GLOW_ORDER) {
              gl.uniform1i(U.uPass, pass);
              gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
            }
          }
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.bindVertexArray(null);
        },
        destroy() {
          gl.deleteVertexArray(vao);
          gl.deleteBuffer(corners);
          gl.deleteBuffer(instances);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/gl/shrine.js
  var MARBLE_COLOR = [0.95, 0.94, 0.91];
  var VEIN_COLOR = [0.16, 0.17, 0.2];
  var VEIN_STRENGTH = [0.85, 0.55, 0.25];
  var SHEEN = 0.22;
  var SHEEN_POWER = 60;
  var INLAY_COLOR = [0.22, 0.24, 0.27];
  var f = (value) => value.toFixed(7);
  var vec3 = (values) => `vec3(${values.map((value) => value.toFixed(3)).join(", ")})`;
  function prismConst(name, { apothem, bottom, top, bevel = 0 }) {
    return `const vec4 ${name} = vec4(${f(apothem)}, ${f(bottom)}, ${f(top)}, ${f(bevel)});`;
  }
  function fragmentSource4(tower) {
    const parts = towerParts(tower);
    return `#version 300 es
precision highp float;
precision highp int;

// The tower's measurements are uniforms (towerUniforms), so one program serves every site's tower; each tower had its
// own program, and each took Direct3D seconds to compile (2026-11-30). x apothem, y bottom, z top, w bevel (km).
uniform vec4 PLINTH, SHAFT, CORBEL, FLOOR;
uniform float BEVEL_DROP, FLOOR_TOP, ROSE_M;
uniform vec2 CENTRE;
// Always 1: loop counts are multiplied by it so Direct3D's compiler cannot unroll them.
uniform int uOne;
${parts.parapet ? prismConst("PARAPET_OUT", parts.parapet.outer) : ""}
${parts.parapet ? prismConst("PARAPET_IN", parts.parapet.inner) : ""}
const bool HAS_PARAPET = ${parts.parapet ? "true" : "false"};
const vec3 MARBLE = ${vec3(MARBLE_COLOR)};
const vec3 INLAY = ${vec3(INLAY_COLOR)};
const vec3 VEIN = ${vec3(VEIN_COLOR)};
const vec3 VEIN_STRENGTH = ${vec3(VEIN_STRENGTH)};
const float SHEEN = ${SHEEN.toFixed(3)};
const float SHEEN_POWER = ${SHEEN_POWER.toFixed(1)};
const float PI = 3.141592653589793;

uniform vec2 uResolution;
uniform float uPixel, uPlane;
uniform vec3 uForward, uRight, uUp, uSun;
uniform float uDay, uFarSkylight;
// The light by night (sim/shrine.js nightLight: dimmer at the Alsos, so the marble doesn't glare over the dark forest).
uniform float uNightLight;
// Synydron's gallery (sim/shrine.js SYNYDRON_TOWER.glass): a round disc of smoked grey glass, blended over the scene,
// with nothing under it.
uniform int uGlass;
// What lies behind the glass: a copy of the frame so far, mipmapped, read back blurred (frosted: ground glass softens
// the island below; the user's call, 2026-12-01, which also hides the terrain's stair-steps under the gallery).
uniform sampler2D uBehind;
uniform float uBlurPx;
// The glass: how much light it lets through looking straight down, and its refractive index (for the reflection).
const vec3 GLASS_THROUGH = vec3(.64, .66, .68);
const float GLASS_INDEX = 2.;

out vec4 fragColor;

const vec2 AXES[4] = vec2[4](vec2(1., 0.), vec2(.70710678, .70710678), vec2(0., 1.), vec2(-.70710678, .70710678));

// A ray from the eye through an eight-sided prism (x apothem, y bottom, z top, w bevel: the width of a sloping rim along
// the top outer edges that drops BEVEL_DROP, 0 for none), centred at CENTRE. Returns false on a miss; otherwise the entry and exit distances and outward normals.
bool prism(vec3 r, vec4 p, out float tIn, out float tOut, out vec3 nIn, out vec3 nOut) {
  tIn = -1e9; tOut = 1e9; nIn = vec3(0.); nOut = vec3(0.);
  for (int k = 0; k < (5) * uOne; k++) {
    vec3 normal = k < 4 ? vec3(AXES[k], 0.) : vec3(0., 0., 1.);
    float offset = k < 4 ? dot(CENTRE, AXES[k]) : 0.;
    float lo = k < 4 ? offset - p.x : p.y;
    float hi = k < 4 ? offset + p.x : p.z;
    float d = dot(r, normal);
    if (abs(d) < 1e-9) {
      if (lo > 0. || hi < 0.) return false;
      continue;
    }
    float t0 = lo / d, t1 = hi / d;
    vec3 n0 = -normal, n1 = normal;
    if (t0 > t1) { float t = t0; t0 = t1; t1 = t; vec3 n = n0; n0 = n1; n1 = n; }
    if (t0 > tIn) { tIn = t0; nIn = n0; }
    if (t1 < tOut) { tOut = t1; nOut = n1; }
  }
  if (p.w > 0. && BEVEL_DROP > 0.) {
    for (int k = 0; k < (8) * uOne; k++) {
      vec2 axis = AXES[k % 4] * (k < 4 ? 1. : -1.);
      vec3 normal = normalize(vec3(axis * BEVEL_DROP, p.w));
      float along = BEVEL_DROP * dot(r.xy, axis) + p.w * r.z;
      float limit = BEVEL_DROP * (p.x - p.w + dot(CENTRE, axis)) + p.w * p.z;
      if (abs(along) < 1e-9) {
        if (limit < 0.) return false;
        continue;
      }
      float t = limit / along;
      if (along > 0.) { if (t < tOut) { tOut = t; nOut = normal; } }
      else if (t > tIn) { tIn = t; nIn = normal; }
    }
  }
  return tIn <= tOut && tOut > 0.;
}

// A ray from the eye (above it) onto a round disc: radius p.x, bottom p.y, top p.z, its axis at CENTRE. Returns the
// distance (or -1) and the outward normal: the top face, or the rim.
float disc(vec3 r, vec4 p, out vec3 n) {
  n = vec3(0., 0., 1.);
  if (r.z >= 0.) return -1.;
  float t = p.z / r.z;
  if (length(t * r.xy - CENTRE) <= p.x) return t;
  float a = dot(r.xy, r.xy), b = -2. * dot(r.xy, CENTRE), c = dot(CENTRE, CENTRE) - p.x * p.x;
  float k = b * b - 4. * a * c;
  if (k < 0.) return -1.;
  t = (-b - sqrt(k)) / (2. * a);
  float z = t * r.z;
  if (t <= 0. || z < p.y || z > p.z) return -1.;
  n = vec3(normalize(t * r.xy - CENTRE), 0.);
  return t;
}

void solid(vec3 r, vec4 p, int part, inout float best, inout vec3 normal, inout int hitPart) {
  float tIn, tOut; vec3 nIn, nOut;
  if (prism(r, p, tIn, tOut, nIn, nOut) && tIn > 0. && tIn < best) { best = tIn; normal = nIn; hitPart = part; }
}

// The compass rose: 1 inside the dark inlay, 0 marble. q is metres (east, north) from the
// rose's centre.
int rose(vec2 q) {
  float r = length(q);
  if (r > ROSE_M) return 0;
  // The ring.
  if (r > ROSE_M - .09 && r < ROSE_M - .03) return 1;
  // Eight points: the cardinal ones reach the ring, the intercardinal ones are shorter.
  for (int k = 0; k < (8) * uOne; k++) {
    float angle = float(k) * PI / 4.;
    vec2 dir = vec2(sin(angle), cos(angle));   // toward the eight faces
    float along = dot(q, dir);
    float across = abs(dot(q, vec2(dir.y, -dir.x)));
    float len = (k % 2 == 0 ? ROSE_M - .12 : (ROSE_M - .12) * .62);
    float halfWidth = (k % 2 == 0 ? .17 : .11) * (1. - along / len);
    if (along > 0. && along < len && across < halfWidth) return 1;
  }
  // The small boss at the centre.
  if (r < .08) return 1;
  return 0;
}

float hash(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 w = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), w.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), w.x), w.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), w.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), w.x), w.y), w.z);
}
float fbm(vec3 p) {
  float sum = 0., amp = .5;
  for (int i = 0; i < (4) * uOne; i++) { sum += amp * noise(p); p *= 2.03; amp *= .5; }
  return sum;
}

${PROJECTION_GLSL}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);

  float best = 1e9;
  vec3 normal = vec3(0.);
  int part = -1;   // 0 plinth, 1 shaft, 2 corbel, 3 floor, 4 parapet
  if (uGlass == 1) {
    vec3 n;
    float t = disc(r, FLOOR, n);
    if (t < 0.) discard;
    vec3 m = t * r * 1000.;
    // Reflection by Schlick's approximation for the glass's index: weak looking straight down, a mirror at a graze.
    float f0 = pow((GLASS_INDEX - 1.) / (GLASS_INDEX + 1.), 2.);
    float cosine = max(0., -dot(r, n));
    float fresnel = f0 + (1. - f0) * pow(1. - cosine, 5.);
    // What it reflects: the sky (paler toward the horizon), or the sun's glint.
    vec3 reflected = reflect(r, n);
    vec3 sky = mix(vec3(.62, .72, .86), vec3(.2, .36, .66), smoothstep(0., .6, reflected.z)) * (.06 + uDay) + uNightLight * .3;
    vec3 col = sky * fresnel + vec3(1., .97, .9) * uDay * pow(max(0., dot(reflected, uSun)), 3000.) * 3.;
    // Through it: grey, darker the longer the path through the glass (refraction shortens the slant inside).
    float inside = 1. / max(.25, sqrt(1. - (1. - cosine * cosine) / (GLASS_INDEX * GLASS_INDEX)));
    vec3 through = pow(GLASS_THROUGH, vec3(inside)) * (1. - fresnel);
    float frost = 0.;
    if (n.z > .99) {
      // The compass rose, frosted into the glass.
      if (rose(m.xy - CENTRE * 1000.) == 1) frost = .55;
    } else {
      // The polished rim: thick glass seen edge-on, light caught inside it (mostly reflected back within).
      frost = .7;
      col += vec3(.7, .74, .78) * (.25 + .6 * uDay) * .5;
    }
    col += vec3(.85, .87, .9) * (uNightLight + .55 * uDay) * frost * .6;
    through *= 1. - frost;
    // What passes through: the scene behind, blurred (a ring of taps read from a coarser mip level, more where frosted),
    // and dimmed grey.
    vec2 here = gl_FragCoord.xy / uResolution;
    float radius = uBlurPx * (1. + frost);
    float lod = log2(max(1., radius * .5));
    vec3 behind = textureLod(uBehind, here, lod).rgb * .2;
    for (int k = 0; k < (12) * uOne; k++) {
      float a = float(k) * 2.39996, d = sqrt((float(k) + .5) / 12.);
      behind += textureLod(uBehind, here + vec2(cos(a), sin(a)) * d * radius / uResolution, lod).rgb * (.8 / 12.);
    }
    fragColor = vec4(col + behind * through, 1.);
    return;
  }
  // The four solids in a loop (counted via uOne), not four calls: Direct3D's compiler copies a function into every place
  // it is called (2026-12-10, for compile time). Same order, so the nearest hit wins as before.
  for (int k = 0; k < 4 * uOne; k++) {
    vec4 p = k == 0 ? PLINTH : (k == 1 ? SHAFT : (k == 2 ? CORBEL : FLOOR));
    solid(r, p, k, best, normal, part);
  }
${parts.parapet ? `  // The parapet ring: the outer prism's span, less the inner prism's.
  float oIn, oOut, iIn, iOut; vec3 onIn, onOut, inIn, inOut;
  if (prism(r, PARAPET_OUT, oIn, oOut, onIn, onOut)) {
    bool inner = prism(r, PARAPET_IN, iIn, iOut, inIn, inOut);
    float enter = max(oIn, 0.);
    if (!inner || enter < iIn || enter >= iOut) {
      if (oIn > 0. && oIn < best) { best = oIn; normal = onIn; part = 4; }
    } else if (iOut < oOut && iOut < best) {
      best = iOut; normal = -inOut; part = 4;
    }
  }` : "  // No parapet (TOWER.parapet is false)."}
  if (part < 0) discard;

  vec3 p = best * r;
  vec3 m = p * 1000.;   // metres, for texture scale

  // Marble: a near-white stone with soft cloudy mottling and three systems of veins, each a line where a warped
  // wave crosses zero, its width held to at least a pixel (a thinner vein fades instead of sparkling).
  float mottle = fbm(m * .35);
  float cloud = fbm(m * .9 + 3.);
  vec3 albedo = MARBLE * (.95 + .06 * mottle) - vec3(.05, .045, .03) * smoothstep(.45, .8, cloud);
  // Bold primaries: winding diagonals, strongly warped.
  float primary = sin(dot(m, vec3(1.1, .7, 1.4)) + 6.5 * fbm(m * .3 + 7.) + 2.5 * fbm(m * 1.1 + 2.));
  // A finer set crossing them.
  float second = sin(dot(m, vec3(-1.6, 2.4, .9)) + 4. * fbm(m * .55 + 19.) + 1.5 * fbm(m * 2.3 + 5.));
  // A faint hairline set at a third angle, finer and more broken up (contours of plain noise closed into rings, which
  // marble veins don't).
  float hair = sin(dot(m, vec3(2.7, -1.1, 1.9)) + 3. * fbm(m * .8 + 31.) + 1.2 * fbm(m * 3. + 11.));
  vec3 waves = vec3(primary, second, hair);
  vec3 widths = vec3(.07, .045, .03);
  vec3 pixel = max(fwidth(waves), vec3(1e-4));
  vec3 core = 1. - smoothstep(vec3(0.), max(widths, pixel), abs(waves));
  core *= min(vec3(1.), widths / pixel + .3);
  // The primaries bleed a soft grey halo into the stone around them.
  float bleed = 1. - smoothstep(0., .25, abs(primary));
  albedo = mix(albedo, albedo * .85, bleed * .35);
  for (int k = 0; k < (3) * uOne; k++) albedo = mix(albedo, VEIN, core[k] * VEIN_STRENGTH[k]);

  float occlusion = 1.;
  if (part == 3 && normal.z > .99) {
    // The compass rose, inlaid flush at the centre of the floor.
    vec2 q = m.xy - CENTRE * 1000.;
    if (rose(q) == 1) albedo = INLAY * (.9 + .2 * mottle);
    // Darker where the floor meets the parapet, when there is one.
    if (HAS_PARAPET) {
      vec2 a = abs(q);
      float toWall = ${f(tower.parapetApothemKm * 1e3)} - max(max(a.x, a.y), (a.x + a.y) * .70710678);
      occlusion *= mix(.68, 1., smoothstep(0., .5, toWall));
    }
  } else if (part == 4 && normal.z < .5) {
    // The parapet's faces, darker toward the floor.
    occlusion *= mix(.75, 1., smoothstep(0., .45, (p.z - FLOOR_TOP) * 1000.));
  }
  // Vertical faces see less of the sky than horizontal ones.
  float sky = normal.z > .5 ? 1. : .78;

  // The scene's terrain light model (gl/surface.js A), near-field terms only.
  float diffuse = max(0., dot(normal, uSun));
  float light = uNightLight + .38 * uDay * sky + .46 * uDay * diffuse + uFarSkylight;
  vec3 col = albedo * light * occlusion;
  // The polish: a soft sheen where the sun glances off toward the eye.
  float glance = max(0., dot(reflect(r, normal), uSun));
  col += SHEEN * uDay * pow(glance, SHEEN_POWER) * vec3(1., .98, .94) * occlusion;

  float vx = uv.x / uPlane * .51, vy = uv.y / uPlane * .66;
  float vig = 1. - .10 * min(1., vx * vx + vy * vy);
  fragColor = vec4(vig * col, 1.);
}`;
  }
  var vertexSource4 = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`;
  var UNIFORM_NAMES4 = [
    "uNightLight",
    "uResolution",
    "uPixel",
    "uPlane",
    "uForward",
    "uRight",
    "uUp",
    "uSun",
    "uDay",
    "uFarSkylight",
    "uPanini",
    "PLINTH",
    "SHAFT",
    "CORBEL",
    "FLOOR",
    "BEVEL_DROP",
    "FLOOR_TOP",
    "ROSE_M",
    "CENTRE",
    "uOne",
    "uGlass",
    "uBehind",
    "uBlurPx"
  ];
  function shrineShaderSources() {
    return { vertex: vertexSource4, fragment: fragmentSource4(TOWER) };
  }
  function createShrine(gl) {
    const built = [];
    try {
      const prog = program(gl, vertexSource4, fragmentSource4(TOWER));
      built.push(() => gl.deleteProgram(prog));
      const U = Object.fromEntries(UNIFORM_NAMES4.map((name) => [name, gl.getUniformLocation(prog, name)]));
      const vao = fullscreenTriangle(gl);
      built.push(() => gl.deleteVertexArray(vao));
      let behind = null, behindW = 0, behindH = 0;
      const copyBehind = (width, height) => {
        if (!behind || behindW !== width || behindH !== height) {
          if (behind)
            gl.deleteTexture(behind);
          behind = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, behind);
          gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGB8, width, height);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          behindW = width;
          behindH = height;
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, behind);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
      const prism = ({ apothem, bottom, top, bevel = 0 } = { apothem: 0, bottom: 0, top: 0 }) => [apothem, bottom, top, bevel];
      return {
        draw(frame, { site, width, height }) {
          var _a2, _b2, _c2;
          const tower = towerFor(site);
          if (!tower)
            return;
          const parts = towerParts(tower);
          gl.useProgram(prog);
          gl.uniform4fv(U.PLINTH, prism(parts.solids.plinth));
          gl.uniform4fv(U.SHAFT, prism(parts.solids.shaft));
          gl.uniform4fv(U.CORBEL, prism(parts.solids.corbel));
          gl.uniform4fv(U.FLOOR, prism(parts.solids.floor));
          gl.uniform1f(U.BEVEL_DROP, (_a2 = parts.solids.floor.bevelDrop) != null ? _a2 : 0);
          gl.uniform1f(U.FLOOR_TOP, parts.floorTop);
          gl.uniform1f(U.ROSE_M, tower.roseRadiusKm * 1e3);
          gl.uniform2fv(U.CENTRE, parts.centre);
          gl.uniform1i(U.uOne, 1);
          gl.uniform1f(U.uNightLight, (_b2 = tower.nightLight) != null ? _b2 : 0.14);
          gl.uniform1i(U.uGlass, tower.glass ? 1 : 0);
          if (tower.glass) {
            copyBehind(width, height);
            gl.uniform1i(U.uBehind, 0);
            gl.uniform1f(U.uBlurPx, 7 * height / Math.max(1, gl.canvas.clientHeight || height));
          }
          gl.bindVertexArray(vao);
          gl.disable(gl.BLEND);
          gl.uniform2f(U.uResolution, width, height);
          gl.uniform1f(U.uPixel, frame.pixel);
          gl.uniform1f(U.uPlane, frame.plane);
          gl.uniform3fv(U.uForward, frame.forward);
          gl.uniform3fv(U.uRight, frame.right);
          gl.uniform3fv(U.uUp, frame.up);
          gl.uniform1f(U.uPanini, (_c2 = frame.panini) != null ? _c2 : 0);
          gl.uniform3fv(U.uSun, frame.sun);
          gl.uniform1f(U.uDay, frame.day);
          gl.uniform1f(U.uFarSkylight, frame.farSkylight);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.bindVertexArray(null);
        },
        destroy() {
          if (behind)
            gl.deleteTexture(behind);
          gl.deleteVertexArray(vao);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/sim/moss.js
  var BIRTH = [3];
  var SURVIVE = [2, 3];
  var MOSS_PATCHES = 64;
  var SEED_DENSITY = 0.32;
  var SPARK_BELOW = 0.015;
  var LONG_NIGHT_MIDDLE = newYearTotality + 230.5;
  var longNightIndex = (time) => Math.round((time - LONG_NIGHT_MIDDLE) / eclipseYear) || 0;
  var birthMask = BIRTH.reduce((mask, n3) => mask | 1 << n3, 0);
  var surviveMask = SURVIVE.reduce((mask, n3) => mask | 1 << n3, 0);
  function stepLife(cells, mask, width, height) {
    const next = new Uint8Array(cells.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (!mask[i])
          continue;
        let n3 = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= height)
            continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if ((dx || dy) && xx >= 0 && xx < width)
              n3 += cells[yy * width + xx];
          }
        }
        next[i] = cells[i] ? surviveMask >> n3 & 1 : birthMask >> n3 & 1;
      }
    }
    return next;
  }
  function buildMossPatches(maps) {
    const ground = makeTerrainSampler("pole", maps);
    const eye = ground(0, 0).height + eyeAboveGroundKm("pole");
    const patches = [];
    for (let p = 0; p < MOSS_PATCHES * 3 && patches.length < MOSS_PATCHES; p++) {
      const bearing = tau * hash(p, 1301);
      const range2 = 0.015 + 0.335 * hash(p, 1303) ** 1.2;
      const centre = [Math.sin(bearing) * range2, Math.cos(bearing) * range2];
      const cells = 40 + 2 * Math.floor(30 * hash(p, 1305) ** 1.5);
      const cellKm = 4e-4 + 2e-4 * hash(p, 1307);
      const half = cells * cellKm / 2;
      if (underShrine(...centre) || range2 < half + 0.01)
        continue;
      if (ground(...centre).water)
        continue;
      const rotation = tau * hash(p, 1309);
      const mask = new Uint8Array(cells * cells);
      const lumps = [hash(p, 1311), hash(p, 1313), hash(p, 1315)].map((h) => tau * h);
      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          const u = (x + 0.5) / cells * 2 - 1, v = (y + 0.5) / cells * 2 - 1;
          const angle = Math.atan2(v, u);
          const edge = 0.78 + 0.12 * Math.sin(2 * angle + lumps[0]) + 0.07 * Math.sin(3 * angle + lumps[1]) + 0.05 * Math.sin(5 * angle + lumps[2]);
          mask[y * cells + x] = Math.hypot(u, v) < edge ? 1 : 0;
        }
      }
      const MESH = 12;
      const cos7 = Math.cos(rotation), sin7 = Math.sin(rotation);
      const nodes = [], heights = [];
      for (let j = 0; j <= MESH; j++) {
        for (let i = 0; i <= MESH; i++) {
          const a = (i / MESH * 2 - 1) * half, b = (j / MESH * 2 - 1) * half;
          const east = centre[0] + a * cos7 - b * sin7, north = centre[1] + a * sin7 + b * cos7;
          nodes.push([east, north]);
          heights.push(ground(east, north).height - eye - (east * east + north * north) / (2 * moonRadius) + 4e-5);
        }
      }
      patches.push({ centre, cells, cellKm, rotation, mask, mesh: { size: MESH, nodes, heights } });
    }
    return patches;
  }
  function sprinkle(cells, patch, seed, density, disc2 = null) {
    const n3 = patch.cells;
    for (let y = 0; y < n3; y++) {
      for (let x = 0; x < n3; x++) {
        const i = y * n3 + x;
        if (!patch.mask[i])
          continue;
        if (disc2 && Math.hypot(x - disc2.x, y - disc2.y) > disc2.r)
          continue;
        if (hash(seed * 131 + i, 1321) < density)
          cells[i] = 1;
      }
    }
  }
  var BRIGHT_BORN = 255;
  var BRIGHT_LIVE = 170;
  function createMossField(patches) {
    const state = patches.map((patch) => ({
      cells: new Uint8Array(patch.cells * patch.cells),
      prev: new Uint8Array(patch.cells * patch.cells),
      bright: new Uint8Array(patch.cells * patch.cells),
      live: patch.mask.reduce((sum, m) => sum + m, 0)
    }));
    let night = null;
    let generation = 0;
    function reseed(index) {
      night = index;
      generation = 0;
      patches.forEach((patch, p) => {
        const s = state[p];
        s.cells.fill(0);
        sprinkle(s.cells, patch, index * 977 + p | 0, SEED_DENSITY);
        for (let i = 0; i < s.cells.length; i++)
          s.bright[i] = s.cells[i] ? BRIGHT_LIVE : 0;
        s.prev.set(s.bright);
      });
    }
    function step(sparking) {
      generation++;
      patches.forEach((patch, p) => {
        const s = state[p];
        const next = stepLife(s.cells, patch.mask, patch.cells, patch.cells);
        s.prev.set(s.bright);
        let alive = 0;
        for (let i = 0; i < next.length; i++) {
          if (next[i]) {
            alive++;
            s.bright[i] = s.cells[i] ? BRIGHT_LIVE : BRIGHT_BORN;
          } else {
            s.bright[i] = Math.floor(s.bright[i] * (s.cells[i] ? 0.5 : 0.55));
          }
        }
        s.cells = next;
        if (sparking && alive < SPARK_BELOW * s.live) {
          const seed = (night * 977 + p) * 7919 + generation;
          const r = patch.cells * (0.2 + 0.15 * hash(seed, 1331));
          const disc2 = { x: patch.cells * (0.3 + 0.4 * hash(seed, 1333)), y: patch.cells * (0.3 + 0.4 * hash(seed, 1335)), r };
          sprinkle(s.cells, patch, seed, SEED_DENSITY + 0.1, disc2);
        }
      });
    }
    return {
      patches,
      state,
      get night() {
        return night;
      },
      get generation() {
        return generation;
      },
      reseed,
      step,
      alive: (p) => state[p].cells.reduce((sum, c) => sum + c, 0)
    };
  }
  var mossNight = (floralNight) => clamp2((floralNight - 0.02) / 0.33, 0, 1);

  // js/oikoumene/gl/moss.js
  var MOSS_FOXFIRE = [0.42, 1, 0.5];
  var MOSS_AFTERGLOW = [0.1, 0.55, 0.7];
  var MOSS_GAIN = 0.3;
  var ATLAS_ROW = 2048;
  var NEAR_KM2 = 3e-4;
  var vec32 = (values) => `vec3(${values.map((value) => value.toFixed(3)).join(", ")})`;
  var vertexSource5 = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aCell;
out vec3 vP;
out vec2 vCell;
${PROJECTION_GLSL}
void main() {
  vP = aPos;
  vCell = aCell;
  float w = paniniDepth(aPos);
  gl_Position = vec4(dot(aPos, uRight) / (uPlane * uAspect), dot(aPos, uUp) / uPlane, w - 2. * ${NEAR_KM2}, w);
}`;
  var fragmentSource5 = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uVistaDepth;
uniform sampler2D uMoss;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale, uNight, uDay, uStepFrac;
uniform int uMode;
// Swells of light (sim/waves.js): the moss brightens as one passes.
uniform vec4 uWaves[${MAX_WAVES}];
in vec3 vP;
in vec2 vCell;
out vec4 fragColor;
const float TOLERANCE = ${OCCLUSION_TOLERANCE_KM.toFixed(6)};
const float FEATHER = ${OCCLUSION_FEATHER_KM.toFixed(6)};
const vec3 FOXFIRE = ${vec32(MOSS_FOXFIRE)};
const vec3 AFTERGLOW = ${vec32(MOSS_AFTERGLOW)};
const float LIVE = ${(BRIGHT_LIVE / 255).toFixed(4)};
const float BORN = ${(BRIGHT_BORN / 255).toFixed(4)};

${VISTA_TEXEL_GLSL}
${WAVES_GLSL}

float mossHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float mossNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mossHash(i), mossHash(i + vec2(1, 0)), f.x), mix(mossHash(i + vec2(0, 1)), mossHash(i + vec2(1, 1)), f.x), f.y);
}

float brightness(ivec2 cell) {
  vec2 rg = texelFetch(uMoss, cell, 0).rg;
  return mix(rg.r, rg.g, uStepFrac);
}

void main() {
  // Hidden by terrain in front (the moss lies on the ground, so allow the flowers' slack).
  float range = length(vP.xy);
  float terrain = texelFetch(uVistaDepth, vistaTexel(normalize(vP)), 0).r;
  float visible = terrain > 0. ? 1. - smoothstep(0., FEATHER, range - terrain - TOLERANCE) : 1.;
  if (visible <= 0.) discard;
  float fade = (1. - .46 * smoothstep(.09, .38, range)) * (1. - (1. - exp(-range * .009)) * (.24 + .32 * uDay));

  // A smooth field over the cells rather than a blob per cell: each of the live, newborn and dying measures is blended
  // between the four nearest cell centres, so neighbouring cells merge into soft growths. Fine noise in metres then
  // breaks it into mottled, fibrous moss with ragged edges.
  // A gentle warp (about a third of a cell) so the growths follow the moss's own grain, not the cell lattice.
  vec2 mw = vP.xy * 1000.;
  vec2 c = vCell - .5 + .38 * (vec2(mossNoise(mw * 1.6), mossNoise(mw * 1.6 + 7.3)) - .5)
    + .14 * (vec2(mossNoise(mw * 4.1 + 2.), mossNoise(mw * 4.1 - 9.)) - .5);
  ivec2 base = ivec2(floor(c));
  vec2 t = fract(c);
  t = t * t * (3. - 2. * t);
  float live = 0., flash = 0., dying = 0., mean = 0.;
  for (int j = 0; j <= 1; j++) {
    for (int i = 0; i <= 1; i++) {
      float b = brightness(base + ivec2(i, j));
      float w = (i == 0 ? 1. - t.x : t.x) * (j == 0 ? 1. - t.y : t.y);
      float isLive = smoothstep(LIVE * .8, LIVE, b);
      live += w * isLive;
      flash += w * smoothstep(LIVE, BORN, b);
      dying += w * b * (1. - isLive);
      mean += w * b;
    }
  }
  vec2 m = vP.xy * 1000.;
  float grain = .55 * mossNoise(m * 3.1) + .3 * mossNoise(m * 7.3 + 11.) + .15 * mossNoise(m * 17.9 - 5.);
  float growth = smoothstep(.28, .72, live * (.5 + 1. * grain));
  float glowSpread = smoothstep(.05, .5, mean) * (.55 + .45 * grain);
  // Cells per pixel: where a cell is under a pixel, show the softer mean instead of aliasing.
  float tiny = smoothstep(.45, 1.2, max(fwidth(vCell.x), fwidth(vCell.y)));

  if (uMode == 1) {
    // By day: the living moss, dark and unlit.
    float alpha = mix(growth, smoothstep(.1, .45, mean) * .5, tiny) * .45 * visible;
    if (alpha <= .002) discard;
    vec3 colour = vec3(.10, .17, .11) * (.14 + .5 * uDay) * (.8 + .4 * grain);
    fragColor = vec4(colour * alpha, alpha);
    return;
  }

  // By night: foxfire through the living moss, a soft pale flush where cells are born, a faint teal afterglow where
  // they are dying, and a little light spread around it all.
  vec3 near = FOXFIRE * growth * (.45 + .55 * grain) + vec3(.85, 1., .8) * growth * flash * .35
    + AFTERGLOW * (dying * .8 * (.6 + .4 * grain) + glowSpread * .08);
  vec3 far = mix(AFTERGLOW, FOXFIRE, .6) * mean * .8;
  vec3 colour = mix(near, far, tiny);
  fragColor = vec4(colour * waveBoost(vP.xy) * uNight * fade * visible * ${MOSS_GAIN.toFixed(3)}, 1.);
}`;
  var UNIFORM_NAMES5 = [
    "uForward",
    "uRight",
    "uUp",
    "uPlane",
    "uAspect",
    "uVistaDepth",
    "uMoss",
    "uVistaSize",
    "uVistaRowScale",
    "uNight",
    "uDay",
    "uStepFrac",
    "uMode",
    "uWaves",
    "uPanini"
  ];
  function mossAtlas(patches) {
    const offsets = [];
    let x = 0, y = 0, rowHeight = 0, width = 0;
    for (const patch of patches) {
      const size = patch.cells + 2;
      if (x + size > ATLAS_ROW && x > 0) {
        y += rowHeight;
        x = 0;
        rowHeight = 0;
      }
      offsets.push([x, y]);
      x += size;
      rowHeight = Math.max(rowHeight, size);
      width = Math.max(width, x);
    }
    return { offsets, width: Math.max(1, width), height: Math.max(1, y + rowHeight) };
  }
  function mossMesh(patches, atlas = mossAtlas(patches)) {
    const vertices = [], indices = [];
    patches.forEach((patch, p) => {
      const { size, nodes, heights } = patch.mesh;
      const first = vertices.length / 5;
      for (let j = 0; j <= size; j++) {
        for (let i = 0; i <= size; i++) {
          const k = j * (size + 1) + i;
          const [ox, oy] = atlas.offsets[p];
          vertices.push(nodes[k][0], nodes[k][1], heights[k], ox + 1 + i / size * patch.cells, oy + 1 + j / size * patch.cells);
        }
      }
      for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
          const a = first + j * (size + 1) + i, b = a + 1, c = a + size + 1, d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    });
    return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
  }
  function createMoss(gl, { vistaDepth }) {
    const built = [];
    try {
      let release = function() {
        if (tex)
          gl.deleteTexture(tex);
        tex = null;
        count = 0;
      }, upload = function() {
        if (!field || !tex)
          return;
        data.fill(0);
        field.patches.forEach((patch, p) => {
          const { prev, bright } = field.state[p];
          for (let y = 0; y < patch.cells; y++) {
            for (let x = 0; x < patch.cells; x++) {
              const [ox, oy] = atlas.offsets[p];
              const at = ((oy + y + 1) * atlas.width + ox + 1 + x) * 2;
              data[at] = prev[y * patch.cells + x];
              data[at + 1] = bright[y * patch.cells + x];
            }
          }
        });
        updateTexture(gl, tex, { width: atlas.width, height: atlas.height, format: gl.RG, type: gl.UNSIGNED_BYTE, data });
      };
      const prog = program(gl, vertexSource5, fragmentSource5);
      built.push(() => gl.deleteProgram(prog));
      const U = Object.fromEntries(UNIFORM_NAMES5.map((name) => [name, gl.getUniformLocation(prog, name)]));
      const vao = gl.createVertexArray();
      built.push(() => gl.deleteVertexArray(vao));
      const vertexBuffer = gl.createBuffer();
      built.push(() => gl.deleteBuffer(vertexBuffer));
      const indexBuffer = gl.createBuffer();
      built.push(() => gl.deleteBuffer(indexBuffer));
      gl.useProgram(prog);
      gl.uniform1i(U.uVistaDepth, 0);
      gl.uniform1i(U.uMoss, 1);
      let field = null, atlas = null, data = null, tex = null, count = 0;
      return {
        setField(next) {
          release();
          field = next;
          if (!field || field.patches.length === 0)
            return;
          atlas = mossAtlas(field.patches);
          data = new Uint8Array(atlas.width * atlas.height * 2);
          tex = texture(gl, { width: atlas.width, height: atlas.height, internalFormat: gl.RG8, format: gl.RG, type: gl.UNSIGNED_BYTE, data, filter: gl.NEAREST });
          const mesh = mossMesh(field.patches, atlas);
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
          gl.enableVertexAttribArray(1);
          gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
          gl.bindVertexArray(null);
          count = mesh.indices.length;
          upload();
        },
        upload,
        draw(u) {
          var _a2, _b2;
          const glowing = u.night > NIGHT_FLOOR;
          const pigment = u.day > DAY_FLOOR;
          if (u.site !== "pole" || count === 0 || !(glowing || pigment))
            return;
          const vista = vistaDepth();
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
          gl.enable(gl.BLEND);
          gl.uniform3fv(U.uForward, u.forward);
          gl.uniform3fv(U.uRight, u.right);
          gl.uniform3fv(U.uUp, u.up);
          gl.uniform1f(U.uPlane, u.plane);
          gl.uniform1f(U.uAspect, u.aspect);
          gl.uniform1f(U.uPanini, (_a2 = u.panini) != null ? _a2 : 0);
          gl.uniform1f(U.uNight, u.night);
          gl.uniform1f(U.uDay, u.day);
          gl.uniform1f(U.uStepFrac, u.stepFrac);
          gl.uniform4fv(U.uWaves, (_b2 = u.waves) != null ? _b2 : new Float32Array(MAX_WAVES * 4));
          gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1]);
          gl.uniform1f(U.uVistaRowScale, vista.rowScale);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, vista.texture);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          if (pigment) {
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.uniform1i(U.uMode, 1);
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
          }
          if (glowing) {
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.uniform1i(U.uMode, 0);
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
          }
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindVertexArray(null);
        },
        destroy() {
          release();
          gl.deleteBuffer(indexBuffer);
          gl.deleteBuffer(vertexBuffer);
          gl.deleteVertexArray(vao);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/sim/mist.js
  var LIGHT_MAP_SIZE = 128;
  var LIGHT_MAP_REACH_KM = 0.36;
  var KIND_LIGHT = [0.035, 0.09, 0.3, 0.12, 1.4];
  var MOSS_LIGHT = 0.6;
  var MOSS_COLOUR = [0.42, 1, 0.5];
  var BLUR_PASSES = 1;
  var BLUR_RADIUS = 1;
  var lightMapCell = (east, north) => [
    (east / LIGHT_MAP_REACH_KM * 0.5 + 0.5) * LIGHT_MAP_SIZE - 0.5,
    (north / LIGHT_MAP_REACH_KM * 0.5 + 0.5) * LIGHT_MAP_SIZE - 0.5
  ];
  function splat(map, east, north, colour, amount) {
    const [x, y] = lightMapCell(east, north);
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
      const cx = x0 + dx, cy = y0 + dy;
      if (cx < 0 || cy < 0 || cx >= LIGHT_MAP_SIZE || cy >= LIGHT_MAP_SIZE)
        continue;
      const i = (cy * LIGHT_MAP_SIZE + cx) * 3;
      for (let c = 0; c < 3; c++)
        map[i + c] += colour[c] * amount * w;
    }
  }
  function blur(map) {
    const n3 = LIGHT_MAP_SIZE, tmp = new Float32Array(map.length);
    for (let pass = 0; pass < BLUR_PASSES; pass++) {
      for (const [src, dst, horizontal] of [[map, tmp, true], [tmp, map, false]]) {
        for (let y = 0; y < n3; y++) {
          for (let x = 0; x < n3; x++) {
            let r = 0, g = 0, b = 0, count = 0;
            for (let k = -BLUR_RADIUS; k <= BLUR_RADIUS; k++) {
              const xx = horizontal ? x + k : x, yy = horizontal ? y : y + k;
              if (xx < 0 || yy < 0 || xx >= n3 || yy >= n3)
                continue;
              const i = (yy * n3 + xx) * 3;
              r += src[i];
              g += src[i + 1];
              b += src[i + 2];
              count++;
            }
            const o = (y * n3 + x) * 3;
            dst[o] = r / count;
            dst[o + 1] = g / count;
            dst[o + 2] = b / count;
          }
        }
      }
    }
    return map;
  }
  function buildLightMap({ flowers, open = new Array(KIND_COUNT).fill(0), night = 0, moss = [], waves = [] }) {
    var _a2;
    const map = new Float32Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 3);
    for (const flower of flowers) {
      const kind = (_a2 = flower.kind) != null ? _a2 : KIND.LANTERN;
      const lit = kind === KIND.ECLIPSE || kind === KIND.SINGULAR ? 1 : night;
      let amount = KIND_LIGHT[kind] * open[kind] * lit;
      if (amount <= 0)
        continue;
      if (kind === KIND.LANTERN && waves.length)
        amount *= waveBoost(waves, flower.position[0], flower.position[1]);
      splat(map, flower.position[0], flower.position[1], flower.color.map((value) => value / 255), amount);
    }
    for (const patch of moss) {
      const amount = MOSS_LIGHT * patch.alive * night;
      if (amount <= 0)
        continue;
      const half = patch.cells * patch.cellKm / 2;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const east = patch.centre[0] + i * half * 0.6, north = patch.centre[1] + j * half * 0.6;
          splat(map, east, north, MOSS_COLOUR, amount / 9 * (waves.length ? waveBoost(waves, east, north) : 1));
        }
      }
    }
    return blur(map);
  }

  // js/oikoumene/gl/mist.js
  var MIST_DEPTH_KM = 1e-3;
  var MIST_DENSITY_PER_M = 0.1;
  var MIST_MAX_ALPHA = 0.8;
  var MIST_NIGHT = [0.07, 0.06, 0.16];
  var MIST_DAY = [0.72, 0.76, 0.84];
  var LIGHT_MAP_SCALE = 0.5;
  var MIST_LIGHT_GAIN = 5;
  var MIST_LIGHT_SATURATION = 2.2;
  var vec33 = (values) => `vec3(${values.map((value) => value.toFixed(3)).join(", ")})`;
  var vertexSource6 = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`;
  var fragmentSource6 = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 uResolution;
uniform float uPixel, uSeconds, uNight, uDay, uVistaRowScale;
uniform vec3 uForward, uRight, uUp;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
uniform sampler2D uLightMap;
out vec4 fragColor;
const float DEPTH_KM = ${MIST_DEPTH_KM.toFixed(6)};
const float DENSITY = ${MIST_DENSITY_PER_M.toFixed(4)};
const float MAX_ALPHA = ${MIST_MAX_ALPHA.toFixed(3)};
const vec3 NIGHT = ${vec33(MIST_NIGHT)};
const vec3 DAY = ${vec33(MIST_DAY)};
const float REACH = ${LIGHT_MAP_REACH_KM.toFixed(4)};
const float LIGHT_SCALE = ${LIGHT_MAP_SCALE.toFixed(3)};
const float LIGHT_GAIN = ${MIST_LIGHT_GAIN.toFixed(3)};
const float LIGHT_SATURATION = ${MIST_LIGHT_SATURATION.toFixed(3)};

${VISTA_TEXEL_GLSL}

float mistHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float mistNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mistHash(i), mistHash(i + vec2(1, 0)), f.x), mix(mistHash(i + vec2(0, 1)), mistHash(i + vec2(1, 1)), f.x), f.y);
}

${PROJECTION_GLSL}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  if (r.z >= -1e-4) discard;
  float range = texelFetch(uVistaDepth, vistaTexel(r), 0).r;
  if (range <= 0.) discard;
  float horizontal = max(length(r.xy), 1e-5);
  vec3 hit = r * (range / horizontal);
  // The path inside the layer: its depth over the sine of the depression, never past the ground.
  float path = min(DEPTH_KM / -r.z, range / horizontal);
  vec3 mid = hit - r * path * .5;

  // Wisps: slow drifting noise in metres, sampled at the middle of the path, stretched along the drift and warped so it
  // reads as strands, then given strong contrast so there are clear gaps and denser tendrils.
  vec2 m = mid.xy * 1000.;
  vec2 drift = uSeconds * vec2(.35, .2);
  vec2 along = normalize(vec2(.35, .2));
  vec2 streak = vec2(dot(m, along) / 2.6, dot(m, vec2(-along.y, along.x)));
  vec2 warp = 6. * vec2(mistNoise(m / 30. + uSeconds * .01), mistNoise(m / 30. + 13. - uSeconds * .008));
  float wisps = .55 * mistNoise((streak + warp + drift) / 11.) + .3 * mistNoise((streak - drift * 1.4) / 5. + 7.)
    + .15 * mistNoise(m / 3. + 3.);
  float strands = smoothstep(.32, .78, wisps);
  float tau = DENSITY * path * 1000. * (.12 + 2.2 * strands);
  float alpha = min(MAX_ALPHA, 1. - exp(-tau));
  if (alpha <= .002) discard;

  // Lit from inside by the glade's light below, over its own faint colour.
  vec2 cell = mid.xy / REACH * .5 + .5;
  vec3 light = all(greaterThanEqual(cell, vec2(0.))) && all(lessThanEqual(cell, vec2(1.)))
    ? texture(uLightMap, cell).rgb * LIGHT_SCALE : vec3(0.);
  float grey = dot(light, vec3(.3, .59, .11));
  light = max(vec3(0.), vec3(grey) + (light - vec3(grey)) * LIGHT_SATURATION);
  vec3 own = mix(NIGHT, DAY * .6, uDay);
  vec3 colour = own + light * LIGHT_GAIN * (.5 + .8 * strands);
  fragColor = vec4(colour * alpha, alpha);
}`;
  var UNIFORM_NAMES6 = [
    "uResolution",
    "uPixel",
    "uSeconds",
    "uNight",
    "uDay",
    "uVistaRowScale",
    "uForward",
    "uRight",
    "uUp",
    "uVistaSize",
    "uVistaDepth",
    "uLightMap",
    "uPanini"
  ];
  function packLightMap(map) {
    const out = new Uint8Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 4);
    for (let i = 0; i < LIGHT_MAP_SIZE * LIGHT_MAP_SIZE; i++) {
      for (let c = 0; c < 3; c++)
        out[4 * i + c] = Math.min(255, Math.round(map[3 * i + c] / LIGHT_MAP_SCALE * 255));
      out[4 * i + 3] = 255;
    }
    return out;
  }
  function createMist(gl, { vistaDepth }) {
    const built = [];
    try {
      const prog = program(gl, vertexSource6, fragmentSource6);
      built.push(() => gl.deleteProgram(prog));
      const vao = fullscreenTriangle(gl);
      built.push(() => gl.deleteVertexArray(vao));
      const lightMap = texture(gl, {
        width: LIGHT_MAP_SIZE,
        height: LIGHT_MAP_SIZE,
        internalFormat: gl.RGBA8,
        format: gl.RGBA,
        type: gl.UNSIGNED_BYTE,
        data: new Uint8Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 4)
      });
      built.push(() => gl.deleteTexture(lightMap));
      const U = Object.fromEntries(UNIFORM_NAMES6.map((name) => [name, gl.getUniformLocation(prog, name)]));
      gl.useProgram(prog);
      gl.uniform1i(U.uVistaDepth, 0);
      gl.uniform1i(U.uLightMap, 1);
      return {
        setLightMap(map) {
          updateTexture(gl, lightMap, { width: LIGHT_MAP_SIZE, height: LIGHT_MAP_SIZE, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packLightMap(map) });
        },
        draw(frame, u) {
          var _a2;
          if (u.site !== "pole")
            return;
          const vista = vistaDepth();
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform2f(U.uResolution, u.width, u.height);
          gl.uniform1f(U.uPixel, frame.pixel);
          gl.uniform1f(U.uSeconds, u.seconds);
          gl.uniform1f(U.uNight, frame.floralNight);
          gl.uniform1f(U.uDay, frame.day);
          gl.uniform3fv(U.uForward, frame.forward);
          gl.uniform3fv(U.uRight, frame.right);
          gl.uniform3fv(U.uUp, frame.up);
          gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
          gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1]);
          gl.uniform1f(U.uVistaRowScale, vista.rowScale);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, vista.texture);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, lightMap);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindVertexArray(null);
        },
        destroy() {
          gl.deleteTexture(lightMap);
          gl.deleteVertexArray(vao);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/sim/white-tower.js
  var WHITE_TOWER = {
    bearing: 0,
    distance: 6.3,
    height: 2350,
    baseR: 183,
    tiers: 4,
    setback: 0.8,
    taper: 0.04,
    flute: 2,
    fins: 8,
    finReach: 0.06,
    finTop: 0.82,
    talons: 9,
    curl: 0.37,
    talonW: 1.25,
    crystal: 116,
    crystalE: 1.55,
    seed: 32,
    haze: 42.5,
    spires: 16,
    spireScale: 1.39,
    citySeed: 27,
    windows: 0.76,
    flood: 1.3,
    ribs: 3,
    fire: 2.1,
    skyglow: 1.05
  };
  var DRAKON_LIGHT_COLOR = [0.735, 0.449, 1];
  var DRAKON_LIGHT_GAIN = 0.6;
  function discAboveHorizon(elevation, radius) {
    const h = Math.max(-1, Math.min(1, Math.sin(elevation) / Math.sin(radius)));
    return (Math.PI - Math.acos(h) + h * Math.sqrt(1 - h * h)) / Math.PI;
  }
  function drakonLight({ giant, radius, phase }) {
    const elevation = Math.asin(Math.max(-1, Math.min(1, giant[2])));
    const above = discAboveHorizon(elevation, radius);
    const flat = Math.hypot(giant[0], giant[1]) || 1;
    const rise = Math.max(elevation, 0) + Math.min(radius, radius * 0.45 + Math.max(-elevation, 0) * 0.5);
    const direction = [giant[0] / flat * Math.cos(rise), giant[1] / flat * Math.cos(rise), Math.sin(rise)];
    return { strength: phase * above, direction };
  }
  var SPIRE_SPREAD = 22;
  var SPIRE_NEAR = 0.78;
  var SPIRE_FAR = 1.28;
  var SPIRE_TALLEST = 0.36;
  function crownOf(t = WHITE_TOWER) {
    const rTop = t.baseR * t.setback ** (t.tiers - 1) * (1 - t.taper);
    const centre = t.height + rTop * 0.1 + t.crystal * t.crystalE * 0.55;
    return { rTop, centre, top: centre + t.crystal * t.crystalE * 1.6 };
  }
  function footBelowEye(t = WHITE_TOWER, key = "pole") {
    const d = t.distance;
    return eyeAboveGroundKm(key) * 1e3 + d * d / (2 * moonRadius) * 1e3;
  }
  function towerBounds(t = WHITE_TOWER, key = "pole") {
    const eye = footBelowEye(t, key), D = t.distance * 1e3, rad4 = Math.PI / 180;
    const { top } = crownOf(t);
    const reach = Math.max(t.baseR * (1.1 + t.finReach), t.crystal * 1.6) * 1.2;
    const spireTop = t.spires > 0 ? t.height * t.spireScale * SPIRE_TALLEST * 1.05 : 0;
    const high = Math.max(Math.atan2(top - eye, D - reach), Math.atan2(spireTop - eye, D * SPIRE_NEAR));
    const side = t.spires > 0 ? SPIRE_SPREAD * rad4 + Math.atan2(t.height * t.spireScale * SPIRE_TALLEST * 0.1, D * SPIRE_NEAR) : 0;
    return {
      azimuth: Math.max(Math.atan2(reach, D - reach), side) + 1 * rad4,
      low: Math.atan2(-eye, D * SPIRE_NEAR) - 1 * rad4,
      high: high + 1 * rad4
    };
  }

  // js/oikoumene/gl/white-tower.js
  var vertexSource7 = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`;
  var n = (value) => Number(value).toFixed(5);
  var vec34 = (values) => `vec3(${values.map(n).join(", ")})`;
  function cityGlowGlsl(t = WHITE_TOWER) {
    return `
const float SKYGLOW = ${n(t.skyglow)};
vec3 cityGlow(float az, float el, float lights) {
  float k = exp(-max(el, 0.) / .1) * exp(-az * az / (2. * .32 * .32));
  float wide = exp(-max(el, 0.) / .35) * exp(-az * az / (2. * .9 * .9));
  return lights * SKYGLOW * (vec3(1., .58, .22) * .4 * k + vec3(.6, .35, .2) * .04 * wide);
}
// The sketch's tone curve (exposure, then gamma): its light values become display values.
vec3 toDisplay(vec3 x) { return pow(1. - exp(-max(x, 0.) * 1.25), vec3(1. / 2.2)); }
// Light added over a dark night sky (the sketch's, in linear light): what it adds on screen.
const vec3 NIGHT_SKY = vec3(.02, .024, .04);
vec3 addedOverSky(vec3 x) { return toDisplay(NIGHT_SKY + x) - toDisplay(NIGHT_SKY); }
// The halo's slow flicker (one value for the whole halo, so both passes agree at the tower's edge).
float haloFlicker(float s) { return .85 + .15 * sin(s * 2.3) * sin(s * 1.7 + 1.); }`;
  }
  function fragmentSource7(t) {
    return `#version 300 es
// White Tower
precision highp float;
precision highp int;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uPixel, uDay, uEye;
uniform vec3 uForward, uRight, uUp, uSun, uSkyColor, uLowColor;
// The tower's bearing as (sin, cos), and the patch of sky to march: (azimuth half-width, lowest, highest), radians.
uniform vec2 uBearing;
uniform vec3 uBounds;
// Always 1: loop counts are multiplied by it so Direct3D's compiler cannot unroll them.
uniform int uOne;
// The night: wall-clock seconds (wrapped) for flicker and pulses, and how far the lights are up (0\u20131).
uniform float uSeconds, uLights;
// Drakon: its light's strength (0\u20131) and direction (local frame), its centre's direction and the sine of its radius.
uniform float uDrakon, uGiantSize;
uniform vec3 uDrakonDir, uGiant;

const float uDist = ${n(t.distance * 1e3)};
const float uHeight = ${n(t.height)}, uBaseR = ${n(t.baseR)}, uTiers = ${n(t.tiers)}, uSetback = ${n(t.setback)};
const float uTaper = ${n(t.taper)}, uFlute = ${n(t.flute)};
const float uFins = ${n(t.fins)}, uFinReach = ${n(t.finReach)}, uFinTop = ${n(t.finTop)};
const float uTalons = ${n(t.talons)}, uCurl = ${n(t.curl)}, uTalonW = ${n(t.talonW)};
const float uCrystal = ${n(t.crystal)}, uCrystalE = ${n(t.crystalE)}, uSeed = ${n(t.seed)};
const float uHaze = ${n(t.haze)};
const float uSpires = ${n(t.spires)}, uSpireScale = ${n(t.spireScale)}, uCitySeed = ${n(t.citySeed)};
const float SPIRE_SPREAD = ${n(SPIRE_SPREAD)}, SPIRE_NEAR = ${n(SPIRE_NEAR)}, SPIRE_FAR = ${n(SPIRE_FAR)}, SPIRE_TALLEST = ${n(SPIRE_TALLEST)};
const vec3 MARBLE = ${vec34(MARBLE_COLOR)};
const float WINDOWS = ${n(t.windows)}, FLOOD = ${n(t.flood)}, RIBS = ${n(t.ribs)}, FIRE = ${n(t.fire)};
const vec3 DRAKON_COLOR = ${vec34(DRAKON_LIGHT_COLOR)};
const float DRAKON_GAIN = ${n(DRAKON_LIGHT_GAIN)};
const float PI = 3.14159265;

${PROJECTION_GLSL}
${cityGlowGlsl(t)}

// The sketch's hashes, unchanged, so the seeds give the sketch's crystal and city (see sim/white-tower.js).
float hash1(float x){ return fract(sin(x) * 43758.5453123); }
float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}

// ---- Set up once per marched pixel ----
int gN; float tierY[7]; float tierR[6];
float gRTop, gRc, gE, gFinTop, gTop, gPixA;
vec3 gC;
vec3 cN[16]; float cO[16];
vec3 sDir[3]; float sLen[3], sRad[3];
vec3 spPos[16]; float spH[16], spR[16];
vec3 gSun, gDrakonDir, gGiant;

void setup(){
  gN = int(uTiers + .5);
  float q = .8, S = (1. - pow(q, float(gN))) / (1. - q), y = 0.;
  for (int i = 0; i < 6 * uOne; i++) {
    tierY[i] = y; tierR[i] = uBaseR * pow(uSetback, float(i));
    if (i < gN) y += uHeight * pow(q, float(i)) / S;
  }
  tierY[6] = y;
  gRTop = uBaseR * pow(uSetback, float(gN - 1)) * (1. - uTaper);
  gRc = uCrystal; gE = uCrystalE;
  gC = vec3(0., uHeight + gRTop * .1 + gRc * gE * .55, 0.);
  gTop = gC.y + gRc * gE * 1.6;
  gFinTop = uFinTop * uHeight;
  for (int k = 0; k < 16 * uOne; k++) {
    float fy = 1. - 2. * (float(k) + .5) / 16.;
    float rr = sqrt(1. - fy * fy), ph = float(k) * 2.39996 + uSeed * 1.7;
    vec3 nn = vec3(cos(ph) * rr, fy, sin(ph) * rr);
    nn += .55 * (vec3(hash1(uSeed * 13. + float(k)), hash1(uSeed * 7. + float(k) * 3.1), hash1(uSeed * 5. + float(k) * 1.7)) - .5);
    cN[k] = normalize(nn);
    cO[k] = gRc * (.78 + .32 * hash1(uSeed * 3.3 + float(k) * 9.1));
  }
  for (int s = 0; s < 3 * uOne; s++) {
    float fs = float(s) + uSeed * 4.;
    sDir[s] = normalize(vec3((hash1(fs * 2.1) - .5) * 1.6, .7 + .7 * hash1(fs * 3.7), (hash1(fs * 5.3) - .5) * 1.6));
    sLen[s] = gRc * gE * (.75 + .5 * hash1(fs * 7.9));
    sRad[s] = gRc * (.14 + .1 * hash1(fs * 1.3));
  }
  for (int j = 0; j < 16 * uOne; j++) {
    float fj = float(j) + uCitySeed * 17.;
    float az = (hash1(fj * 1.1) - .5) * 2. * radians(SPIRE_SPREAD);
    float d = uDist * (SPIRE_NEAR + (SPIRE_FAR - SPIRE_NEAR) * hash1(fj * 2.3));
    spPos[j] = vec3(sin(az) * d, 0., cos(az) * d);
    spH[j] = uHeight * uSpireScale * (.14 + (SPIRE_TALLEST - .14) * hash1(fj * 3.9));
    spR[j] = spH[j] * (.06 + .04 * hash1(fj * 5.1));
  }
}

// ---- Shapes ----
float sdOct(vec2 p, float r){
  const vec3 k = vec3(-0.9238795325, 0.3826834323, 0.4142135623);
  p = abs(p);
  p -= 2. * min(dot(vec2(k.x, k.y), p), 0.) * vec2(k.x, k.y);
  p -= 2. * min(dot(vec2(-k.x, k.y), p), 0.) * vec2(-k.x, k.y);
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
float prism(vec3 p, float r, float y0, float y1){
  vec2 w = vec2(sdOct(p.xz, r), max(y0 - p.y, p.y - y1));
  return min(max(w.x, w.y), 0.) + length(max(w, 0.));
}
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1. / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2; vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2; float z2 = z * z * l2; float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float tierAt(float y, out int idx, out float t){
  idx = 0;
  for (int i = 0; i < 6 * uOne; i++) if (i < gN && y >= tierY[i]) idx = i;
  float h = tierY[idx + 1] - tierY[idx];
  t = clamp((y - tierY[idx]) / h, 0., 1.);
  return tierR[idx] * (1. - uTaper * t);
}
float faceU(vec2 xz, out float fa){ float a = atan(xz.y, xz.x); fa = floor(a / (PI / 4.) + .5) * (PI / 4.); return -sin(fa) * xz.x + cos(fa) * xz.y; }

float shaft(vec3 p){
#ifdef LAB_NO_FLUTES
  if (true) {
    float d = 1e9;
    for (int i = 0; i < 6 * uOne; i++) {
      if (i >= gN) break;
      float t = clamp((p.y - tierY[i]) / (tierY[i + 1] - tierY[i]), 0., 1.);
      d = min(d, prism(p, tierR[i] * (1. - uTaper * t), tierY[i], tierY[i + 1]));
    }
    return d;
  }
#endif
  float d = 1e9;
  for (int i = 0; i < 6 * uOne; i++) {
    if (i >= gN) break;
    float ya = tierY[i], yb = tierY[i + 1], h = yb - ya, r = tierR[i];
    float t = clamp((p.y - ya) / h, 0., 1.);
    d = min(d, prism(p, r * (1. - uTaper * t), ya, yb));
    d = min(d, prism(p, r * (1. - uTaper * .97) + r * .03, yb - h * .045, yb - h * .02));
    float rn = (i + 1 < gN) ? tierR[i + 1] : gRTop * 1.05;
    d = min(d, prism(p, mix(r * (1. - uTaper), rn, .45), yb, yb + h * .05));
  }
  if (uFlute > 0. && d < uBaseR * .1) {
    int idx; float tt; float r = tierAt(p.y, idx, tt);
    float fa; float u = faceU(p.xz, fa);
    float spacing = r * .16, fp = length(p - vec3(0., uEye, -uDist)) * gPixA;
    float fade = 1. - smoothstep(.15, .45, fp / spacing);
    d += uFlute * r * .012 * (.5 - .5 * cos(2. * PI * u / spacing)) * fade;
  }
  return d;
}
float fins(vec3 p){
  if (uFins < 1.) return 1e9;
  float sec = 2. * PI / uFins, off = uFins > 6. ? PI / 8. : 0.;
  float a = atan(p.z, p.x) - off; a = mod(a + sec * .5, sec) - sec * .5;
  float len = length(p.xz);
  vec3 q = vec3(len * cos(a), p.y, len * sin(a));
  float rRef = uBaseR * (uFins > 6. ? 1.0824 : 1.), w = uBaseR * .055, d = 1e9;
  for (int s = 0; s < 4 * uOne; s++) {
    float fs = float(s);
    float top = gFinTop * (.55 + .15 * fs), reach = rRef + uBaseR * uFinReach * (1. - .25 * fs);
    d = min(d, sdBox(q - vec3(reach * .5, top * .5, 0.), vec3(reach * .5, top * .5, w)));
  }
  return d;
}
float talons(vec3 p){
#ifdef LAB_NO_CROWN
  return 1e9;
#endif
  if (uTalons < 1.) return 1e9;
  float sec = 2. * PI / uTalons;
  float a = atan(p.z, p.x) - PI / 8.; a = mod(a + sec * .5, sec) - sec * .5;
  float len = length(p.xz);
  vec3 q = vec3(len * cos(a), p.y, len * sin(a) * 1.8);
  float e = gRc * gE, cy = gC.y;
  vec3 P0 = vec3(gRTop * .8, uHeight - gRTop * .1, 0.);
  vec3 P1 = vec3(max(gRTop * 1.1, gRc * 1.12), cy - e * .62, 0.);
  vec3 P2 = vec3(gRc * 1.02, cy + e * .12, 0.);
  vec3 P3 = vec3(gRc * (.72 - .45 * uCurl), cy + e * (.68 + .3 * uCurl), 0.);
  float t0 = max(gRTop, gRc * .5) * .16 * uTalonW;
  float d = sdRoundCone(q, P0, P1, t0, t0 * .85);
  d = min(d, sdRoundCone(q, P1, P2, t0 * .85, t0 * .55));
  d = min(d, sdRoundCone(q, P2, P3, t0 * .55, t0 * .12));
  return d / 1.8;
}
float crystalCore(vec3 p, out float m1, out float m2){
  vec3 lp = p - gC;
  float tilt = (hash1(uSeed * 11.) - .5) * .5;
  lp.xy = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * lp.xy;
  lp.y /= gE;
  m1 = -1e9; m2 = -1e9;
  for (int k = 0; k < 16 * uOne; k++) {
    float v = dot(lp, cN[k]) - cO[k];
    if (v > m1) { m2 = m1; m1 = v; } else if (v > m2) m2 = v;
  }
  return m1;
}
float shard(vec3 p, int s){
  vec3 w = sDir[s], u = normalize(cross(w, vec3(0., 0., 1.))), v = cross(w, u);
  vec3 lp = p - (gC + w * gRc * .35);
  vec3 l = vec3(dot(lp, u), dot(lp, v), dot(lp, w));
  float t = clamp(l.z / sLen[s], 0., 1.);
  return max(sdOct(l.xy, sRad[s] * (1. - .9 * t)), max(-l.z, l.z - sLen[s])) * .7;
}
float crystal(vec3 p){
#ifdef LAB_NO_CROWN
  return 1e9;
#endif
  float m1, m2; float d = crystalCore(p, m1, m2);
  for (int s = 0; s < 3 * uOne; s++) d = min(d, shard(p, s));
  return d;
}
float spire(vec3 p, int j){
#ifdef LAB_NO_SPIRES
  return 1e9;
#endif
  vec3 lp = p - spPos[j]; float h = spH[j], r = spR[j];
  float d = prism(lp, r, 0., h * .45);
  d = min(d, prism(lp, r * .74, h * .45, h * .66));
  d = min(d, prism(lp, r * .52, h * .66, h * .8));
  d = min(d, sdRoundCone(lp, vec3(0., h * .8, 0.), vec3(0., h, 0.), r * .34, r * .015));
  return d;
}
// The tower alone (x distance, y material: 1 shaft and fins, 2 crystal, 3 talons). The crown is only evaluated near
// it: its parts all lie within crownReach of the crystal's centre, so further than that the distance to it is at
// least the distance to that sphere, which is already more than the shaft's.
vec2 mapTower(vec3 tp){
  float reach = uBaseR * (1.1 + uFinReach) + gRc * 1.6;
  float bound = max(length(tp.xz) - reach * 1.2, max(-tp.y, tp.y - gTop));
  if (bound > 20.) return vec2(bound, 0.);
  vec2 res = vec2(min(shaft(tp), fins(tp)), 1.);
  float crownReach = max(gRc * gE * 1.65, length(vec2(max(gRTop, gRc) * 1.4, gC.y - uHeight + gRTop * .2)));
  float toCrown = length(tp - gC) - crownReach;
  if (toCrown < res.x) {
    float c = crystal(tp); if (c < res.x) res = vec2(c, 2.);
    float t = talons(tp); if (t < res.x) res = vec2(t, 3.);
  }
  return res;
}
// x distance, y material (as mapTower, or 10 + j for spire j).
vec2 map(vec3 p){
  vec2 res = mapTower(p - vec3(0., 0., uDist));
  for (int j = 0; j < 16 * uOne; j++) {
    if (float(j) >= uSpires) break;
    vec3 lp = p - spPos[j];
    float b = max(length(lp.xz) - spR[j] * 1.6, max(-lp.y, lp.y - spH[j] * 1.05));
    if (b > res.x) continue;
    float d = b > 10. ? b : spire(p, j);
    if (d < res.x) res = vec2(d, 10. + float(j));
  }
  return res;
}
// The four tetrahedral samples in a loop (counted via uOne), not four calls: Direct3D's compiler copies a function into
// every place it is called, so four calls made four more copies of the whole map (2026-12-10, for compile time). The
// offsets are the same (1,-1,-1), (-1,-1,1), (-1,1,-1), (1,1,1), in the same order. LAB_OLD_NORMAL (shader lab only)
// brings the four calls back, to measure the difference.
vec3 normalAt(vec3 p, float e){
#ifdef LAB_OLD_NORMAL
  const vec2 k = vec2(1., -1.);
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
#else
  vec3 n = vec3(0.);
  for (int i = 0; i < 4 * uOne; i++) {
    vec3 k = 2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.;
    n += k * map(p + k * e).x;
  }
  return normalize(n);
#endif
}
// Soft shadows from the tower onto itself and the spires (the spires' own shadows are left out: they are small and
// mostly behind the treeline), in steps that lengthen with the distance travelled.
float sunShadow(vec3 p, vec3 nrm){
#ifdef LAB_NO_SHADOW
  return 1.;
#endif
  if (gSun.y < -.02) return 0.;
  vec3 tp = p - vec3(0., 0., uDist) + nrm * 1.5;
  float res = 1., t = 2.;
  for (int i = 0; i < 28 * uOne; i++) {
    float h = mapTower(tp + gSun * t).x;
    res = min(res, 10. * h / t);
    t += clamp(h, 2. + t * .02, 160.);
    if (res < .01 || t > 2500.) break;
  }
  return clamp(res, 0., 1.);
}

// ---- Light ----
// The low sun's colour, as the scene's terrain has it (gl/surface.js lowLight).
vec3 lowLight(float sunZ) {
  vec3 colour = mix(vec3(1., .36, .22), vec3(1., .72, .46), smoothstep(.0, .07, sunZ));
  colour = mix(colour, vec3(1., .98, .94), smoothstep(.07, .3, sunZ));
  return colour * smoothstep(-.012, .02, sunZ);
}
vec3 hazeColour(){ return uSkyColor + uLowColor * .35; }
// The sky a glossy face reflects: the haze at the horizon to the sky's colour overhead.
vec3 skyReflection(vec3 r){ return mix(hazeColour(), uSkyColor * .9, smoothstep(0., .5, r.y)); }
vec3 crackMask(vec3 tp, out float mask){
#ifdef LAB_NO_CRACKS
  mask = 0.; return vec3(0.);
#endif
  float m1, m2; crystalCore(tp, m1, m2);
  float edge = 1. - smoothstep(0., gRc * .035, m1 - m2);
  vec3 q = tp / (gRc * .8) + (noise3(tp / (gRc * .3)) - .5) * .8;
  vec3 i = floor(q), f = fract(q); float d1 = 9., d2 = 9.;
  for (int z = -1; z <= 1 * uOne; z++) for (int y = -1; y <= 1 * uOne; y++) for (int x = -1; x <= 1 * uOne; x++) {
    vec3 g = vec3(x, y, z), o = vec3(hash3(i + g), hash3(i + g + 17.), hash3(i + g + 31.));
    float dd = length(g + o - f);
    if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
  }
  float seam = 1. - smoothstep(0., .045, d2 - d1);
  mask = max(edge * .9, seam * .75);
  return vec3(1., .68, .26);
}
// The kintsugi fire: gold, flickering as it rises.
vec3 fireColour(vec3 p){
  float f = noise3(p * .05 + vec3(0., -uSeconds * .9, 0.)) * .6 + noise3(p * .13 + vec3(0., -uSeconds * 2.1, 0.)) * .4;
  return vec3(1., .63, .2) * (.55 + .9 * f);
}
// Window slits on a face (u across, y up, metres), blurred to their mean where a cell is finer than a pixel.
vec3 windows(vec2 uv, float cw, float rh, float fp, float seed){
  vec2 c = floor(uv / vec2(cw, rh)), f = fract(uv / vec2(cw, rh));
  float h = hash3(vec3(c, seed));
  float lit = step(h, WINDOWS);
  float slit = step(abs(f.x - .5), .2) * step(abs(f.y - .5), .36);
  vec3 tone = mix(vec3(1., .74, .4), vec3(1., .93, .78), hash3(vec3(c, seed + 5.)));
  float mean = WINDOWS * .4 * .72;
  float k = smoothstep(.35, 1.1, fp / min(cw, rh));
  return tone * mix(lit * slit * (.6 + .8 * hash3(vec3(c, seed + 9.))), mean, k);
}
// Drakon seen in a glossy face: its disc where the reflected ray meets it, lit on the sun's side, its limb darker.
vec3 drakonReflected(vec3 r){
  float c = dot(r, gGiant), s2 = uGiantSize * uGiantSize, gap = 1. - c * c;
  if (c <= 0. || gap >= s2 || r.y < 0.) return vec3(0.);
  vec3 hit = r * (c - sqrt(s2 - gap));
  vec3 normal = (hit - gGiant) / uGiantSize;
  float lit = smoothstep(-.05, .2, dot(normal, gSun));
  float limb = .55 + .45 * max(dot(normal, -r), 0.);
  float bands = .85 + .15 * sin(normal.y * 23. + sin(normal.y * 7.) * 2.);
  return DRAKON_COLOR * .55 * lit * limb * bands;
}
// The halo of the crown's fire in the haze, along a view ray.
vec3 halo(vec3 rd){
  vec3 cw = vec3(0., gC.y - uEye, uDist);
  float ang = acos(clamp(dot(rd, normalize(cw)), -1., 1.)), rho = gRc / length(cw);
  return vec3(1., .63, .2) * FIRE * uLights * haloFlicker(uSeconds)
    * (.35 * exp(-ang / (rho * 1.4)) + .08 * exp(-ang / (rho * 5.)) + .012 * exp(-ang / (rho * 18.)));
}
vec3 shade(vec3 p, vec3 nrm, vec3 rd, float mat, float t){
#ifdef LAB_FLAT_SHADE
  return MARBLE * max(dot(nrm, gSun), .2);
#endif
  vec3 tp = p - vec3(0., 0., uDist);
  float fp = t * gPixA;
  float sh = sunShadow(p, nrm);
  vec3 sunColour = lowLight(gSun.y);
  float diffuse = max(dot(nrm, gSun), 0.) * sh;
  // The terrain's light model (gl/surface.js): a night floor (lowered as the lights come up, so they carry the night),
  // skylight by day (more on faces turned up), the sun; and Drakon's lavender light on the faces turned to it.
  float sky = .38 * uDay * (.65 + .35 * nrm.y);
  vec3 light = vec3(.14 * (1. - .65 * uLights) + sky) + .46 * uDay * diffuse * sunColour * 1.6
    + DRAKON_COLOR * DRAKON_GAIN * uDrakon * max(dot(nrm, gDrakonDir), 0.) * (1. - .8 * uDay);
  if (mat > 1.5 && mat < 2.5) {
    // Black crystal: glossy reflections of the sky and of Drakon, gold in the seams; by night the seams burn.
    float mask; vec3 gold = crackMask(tp, mask);
    vec3 r = reflect(rd, nrm);
    float fresnel = .04 + .96 * pow(1. - max(dot(-rd, nrm), 0.), 5.);
    float glint = pow(max(dot(r, gSun), 0.), 300.) * sh;
    vec3 seen = skyReflection(r) * (1. - uLights * .7) + drakonReflected(r);
    vec3 black = vec3(.012) * light + seen * fresnel * .3 + sunColour * glint * 4. * uDay;
    vec3 goldLit = gold * light * .9 + sunColour * gold * pow(max(dot(r, gSun), 0.), 40.) * sh * uDay;
    vec3 burning = fireColour(tp) * FIRE * 2.2 * uLights * mask + vec3(.5, .2, .05) * .04 * FIRE * uLights;
    return mix(black, goldLit, mask) + toDisplay(burning);
  }
  float mottle = noise3(p * .02) * .5 + noise3(p * .07) * .5;
  vec3 albedo = MARBLE * (.92 + .1 * mottle);
  float glance = pow(max(dot(reflect(rd, nrm), gSun), 0.), 30.) * .15 * sh * uDay;
  vec3 colour = albedo * light + sunColour * glance;
  if (uLights <= 0.) return colour;
  // The night's own light (the sketch's, linear): the crown's fire on nearby marble, then the lights by part.
  vec3 L = gC - tp; float d2 = dot(L, L);
  vec3 emit = albedo * fireColour(gC) * FIRE * 3. * gRc * gRc / (gRc * gRc + d2) * (max(dot(nrm, normalize(L)), 0.) * .8 + .2);
  if (mat < 1.5) {
    int idx; float tt; float r = tierAt(tp.y, idx, tt);
    float onShaft = 1. - smoothstep(fp * 1.5, fp * 4. + 1., abs(sdOct(tp.xz, r)));
    float fa; float u = faceU(tp.xz, fa);
    // Floodlights at each setback wash up the next tier; the fins are washed from their feet.
    float th = tierY[idx + 1] - tierY[idx];
    float wash = exp(-(tp.y - tierY[idx]) / (.3 * th)) * (1. - abs(nrm.y));
    float finWash = (1. - onShaft) * exp(-tp.y / (.3 * gFinTop));
    emit += albedo * vec3(1., .84, .6) * FLOOD * .55 * (wash * onShaft + finWash);
    emit += windows(vec2(u, tp.y), r * .07, 11., fp, float(idx) * 7.) * onShaft * 1.6;
    // Rib light up the shaft's corners and the fins' outer edges, with pulses climbing to the crown.
    float pulse = pow(fract(tp.y / (uHeight * .16) - uSeconds * .1), 10.);
    float corner = 1. - smoothstep(fp * .7, fp * 1.6 + .5, r * .4142 - abs(u));
    float finEdge = (1. - onShaft) * smoothstep(.5, .9, abs(nrm.x * cos(fa) + nrm.z * sin(fa)));
    emit += vec3(1., .78, .42) * RIBS * (corner * onShaft + finEdge * .6) * (.35 + 2.2 * pulse);
  } else if (mat > 2.5 && mat < 3.5) {
    // The talons' gilded edges.
    emit += vec3(1., .7, .3) * RIBS * .15;
  } else {
    int j = int(mat - 10. + .5);
    vec3 lp = p - spPos[j];
    float fa; float u = faceU(lp.xz, fa);
    emit += windows(vec2(u, lp.y), spR[j] * .2, 9., fp, float(j) * 3.1) * 1.4;
    emit += albedo * vec3(1., .84, .6) * FLOOD * .4 * exp(-lp.y / (spH[j] * .25));
    emit += vec3(1., .7, .3) * RIBS * 2. * smoothstep(spH[j] * .93, spH[j], lp.y);
  }
  return colour + toDisplay(emit * uLights);
}

// Where a ray from the eye passes through an upright cylinder (centre c on the ground, radius r, height h): the
// stretch (near, far) along it, or an empty one (near > far).
vec2 cylinderSpan(vec3 ro, vec3 rd, vec2 c, float r, float h){
  vec2 o = ro.xz - c, d = rd.xz;
  float a = dot(d, d), b = dot(o, d), k = dot(o, o) - r * r;
  float disc = b * b - a * k;
  if (disc < 0. || a < 1e-12) return vec2(1e9, -1e9);
  float q = sqrt(disc);
  vec2 span = vec2(-b - q, -b + q) / a;
  // Clip to the cylinder's height (from a little below the ground, so the march still finds the very foot, up to h).
  if (abs(rd.y) > 1e-6) {
    float t0 = (-10. - ro.y) / rd.y, t1 = (h - ro.y) / rd.y;
    span = vec2(max(span.x, min(t0, t1)), min(span.y, max(t0, t1)));
  } else if (ro.y < -10. || ro.y > h) return vec2(1e9, -1e9);
  return span;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 local = paniniRay(uv);
  // Into the sketch's frame: across, up, toward the tower.
  vec3 east = vec3(uBearing.y, -uBearing.x, 0.), toward = vec3(uBearing, 0.);
  vec3 rd = normalize(vec3(dot(local, east), local.z, dot(local, toward)));
  float az = atan(rd.x, rd.z), el = asin(clamp(rd.y, -1., 1.));
  if (abs(az) > uBounds.x || el < uBounds.y || el > uBounds.z) discard;
  gSun = vec3(dot(uSun, east), uSun.z, dot(uSun, toward));
  gDrakonDir = vec3(dot(uDrakonDir, east), uDrakonDir.z, dot(uDrakonDir, toward));
  gGiant = vec3(dot(uGiant, east), uGiant.z, dot(uGiant, toward));
  gPixA = uPixel;
  setup();
  vec3 ro = vec3(0., uEye, 0.);
  // March only where the ray passes through the tower's or a spire's bounding cylinder; skip the pixel if nowhere.
  float reach = (uBaseR * (1.1 + uFinReach) + gRc * 1.6) * 1.2;
  vec2 span = cylinderSpan(ro, rd, vec2(0., uDist), reach, gTop);
  for (int j = 0; j < 16 * uOne; j++) {
    if (float(j) >= uSpires) break;
    vec2 s = cylinderSpan(ro, rd, spPos[j].xz, spR[j] * 1.6, spH[j] * 1.05);
    if (s.x <= s.y) span = vec2(min(span.x, s.x), max(span.y, s.y));
  }
  if (span.x > span.y || span.y < 0.) discard;
  float t = max(span.x - 5., 1.), tmax = span.y + 5.;
  vec2 res = vec2(0.); bool hit = false;
  for (int i = 0; i < 220 * uOne; i++) {
    res = map(ro + rd * t);
    if (res.x < t * gPixA * .4) { hit = true; break; }
    t += res.x * .8;
    if (t > tmax) break;
  }
  if (!hit) discard;
  vec3 p = ro + rd * t;
  vec3 nrm = normalAt(p, max(t * gPixA * .5, .05));
  vec3 colour = shade(p, nrm, rd, res.y, t);
  // Haze: thinner by night, and lit by the city's glow.
  float fog = (1. - exp(-t / (uHaze * 1000.))) * (1. - .55 * uLights);
  vec3 air = hazeColour() + addedOverSky(cityGlow(az, .02, uLights));
  colour = mix(colour, air, fog);
  fragColor = vec4(colour + addedOverSky(halo(rd)), 1.);
}`;
  }
  var UNIFORM_NAMES7 = [
    "uResolution",
    "uPixel",
    "uDay",
    "uEye",
    "uForward",
    "uRight",
    "uUp",
    "uSun",
    "uSkyColor",
    "uLowColor",
    "uBearing",
    "uBounds",
    "uOne",
    "uPanini",
    "uSeconds",
    "uLights",
    "uDrakon",
    "uDrakonDir",
    "uGiant",
    "uGiantSize"
  ];
  function glowSource(t) {
    const crown = crownOf(t);
    return `#version 300 es
// White Tower glow
precision highp float;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uPixel, uEye, uLights, uSeconds;
uniform vec3 uForward, uRight, uUp;
uniform vec2 uBearing;
${PROJECTION_GLSL}
${cityGlowGlsl(t)}
const float DIST = ${n(t.distance * 1e3)}, CROWN = ${n(crown.centre)}, CRYSTAL = ${n(t.crystal)}, FIRE = ${n(t.fire)};
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 local = paniniRay(uv);
  vec3 east = vec3(uBearing.y, -uBearing.x, 0.), toward = vec3(uBearing, 0.);
  vec3 rd = normalize(vec3(dot(local, east), local.z, dot(local, toward)));
  float az = atan(rd.x, rd.z), el = asin(clamp(rd.y, -1., 1.));
  vec3 cw = vec3(0., CROWN - uEye, DIST);
  float ang = acos(clamp(dot(rd, normalize(cw)), -1., 1.)), rho = CRYSTAL / length(cw);
  vec3 halo = vec3(1., .63, .2) * FIRE * uLights * haloFlicker(uSeconds)
    * (.35 * exp(-ang / (rho * 1.4)) + .08 * exp(-ang / (rho * 5.)) + .012 * exp(-ang / (rho * 18.)));
  vec3 glow = (cityGlow(az, el, uLights) + halo) * smoothstep(-.035, 0., el);
  vec3 added = addedOverSky(glow);
  if (max(added.r, max(added.g, added.b)) < .001) discard;
  fragColor = vec4(added, 0.);
}`;
  }
  var GLOW_UNIFORMS = ["uResolution", "uPixel", "uEye", "uLights", "uSeconds", "uForward", "uRight", "uUp", "uBearing", "uPanini"];
  var shaderSeconds = (seconds) => seconds;
  function whiteTowerShaderSources(tower = WHITE_TOWER) {
    return { vertex: vertexSource7, fragment: fragmentSource7(tower) };
  }
  function createWhiteTower(gl, tower = WHITE_TOWER) {
    const built = [];
    try {
      let ready = function(allowCompile = true) {
        if (prog)
          return true;
        if (failed)
          return false;
        if (!pending) {
          if (!allowCompile)
            return false;
          pending = startProgram(gl, vertexSource7, fragmentSource7(tower), "White Tower");
          return false;
        }
        if (!programReady(gl, pending))
          return false;
        try {
          prog = finishProgram(gl, pending);
          U = Object.fromEntries(UNIFORM_NAMES7.map((name) => [name, gl.getUniformLocation(prog, name)]));
        } catch (error) {
          console.error(error);
          failed = true;
        }
        pending = null;
        return Boolean(prog);
      }, view = function(L, frame, u) {
        var _a2;
        gl.uniform2f(L.uResolution, u.width, u.height);
        gl.uniform1f(L.uPixel, frame.pixel);
        gl.uniform1f(L.uEye, eye);
        gl.uniform3fv(L.uForward, frame.forward);
        gl.uniform3fv(L.uRight, frame.right);
        gl.uniform3fv(L.uUp, frame.up);
        gl.uniform1f(L.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
        gl.uniform2f(L.uBearing, Math.sin(bearing), Math.cos(bearing));
        gl.uniform1f(L.uLights, u.lights);
        gl.uniform1f(L.uSeconds, shaderSeconds(u.seconds));
      };
      const vao = fullscreenTriangle(gl);
      built.push(() => gl.deleteVertexArray(vao));
      const glowProg = program(gl, vertexSource7, glowSource(tower));
      built.push(() => gl.deleteProgram(glowProg));
      const G = Object.fromEntries(GLOW_UNIFORMS.map((name) => [name, gl.getUniformLocation(glowProg, name)]));
      const bounds = towerBounds(tower);
      const eye = footBelowEye(tower);
      const bearing = tower.bearing * Math.PI / 180;
      let pending = null, prog = null, failed = false, U = null;
      return {
        get drawing() {
          return Boolean(prog);
        },
        get settled() {
          return Boolean(prog) || failed;
        },
        draw(frame, u) {
          var _a2;
          if (u.site !== "pole" || !ready((_a2 = u.allowCompile) != null ? _a2 : true))
            return;
          gl.bindVertexArray(vao);
          if (u.lights > 0) {
            gl.useProgram(glowProg);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE);
            view(G, frame, u);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          gl.useProgram(prog);
          gl.disable(gl.BLEND);
          view(U, frame, u);
          gl.uniform1f(U.uDay, frame.day);
          gl.uniform3fv(U.uSun, frame.sun);
          gl.uniform3fv(U.uSkyColor, frame.skyColor);
          gl.uniform3fv(U.uLowColor, frame.lowColor);
          gl.uniform3f(U.uBounds, bounds.azimuth, bounds.low, bounds.high);
          gl.uniform1i(U.uOne, 1);
          const drakon = drakonLight(frame.reading);
          gl.uniform1f(U.uDrakon, drakon.strength);
          gl.uniform3fv(U.uDrakonDir, drakon.direction);
          gl.uniform3fv(U.uGiant, frame.giant);
          gl.uniform1f(U.uGiantSize, Math.sin(frame.reading.radius));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindVertexArray(null);
        },
        destroy() {
          if (pending) {
            gl.deleteProgram(pending.prog);
            for (const shader of pending.shaders)
              gl.deleteShader(shader);
          }
          if (prog)
            gl.deleteProgram(prog);
          gl.deleteProgram(glowProg);
          gl.deleteVertexArray(vao);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/sim/treeline.js
  var MASK_WIDTH = 8192;
  var MASK_HEIGHT = 384;
  var ELEVATION_MIN = -4;
  var ELEVATION_MAX = 8;
  var EYE_M = 19.7;
  var RANKS = [
    { distance: 480, canopy: 24, emergents: 80, scale: 0.75, seed: 0 },
    { distance: 900, canopy: 46, emergents: 70, scale: 0.62, seed: 1 },
    { distance: 1800, canopy: 82, emergents: 60, scale: 0.36, seed: 2 }
  ];
  var BODY_FOOT = Math.atan2(-EYE_M, RANKS[0].distance) * 180 / Math.PI;
  var DEG = 180 / Math.PI;
  var degPerColumn = 360 / MASK_WIDTH;
  var degPerRow = (ELEVATION_MAX - ELEVATION_MIN) / MASK_HEIGHT;
  var rankFoot = (rank) => Math.atan2(-EYE_M, rank.distance) * DEG;
  var SEAM_DEG = 6;

  // js/oikoumene/gl/treeline.js
  var vertexSource8 = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`;
  function fragmentSource8(mask) {
    return `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uPixel, uDay, uSeconds;
uniform vec3 uForward, uRight, uUp, uSkyColor, uLowColor, uSun;
uniform sampler2D uMask;
// How far the White Tower's city lights are up (0\u20131): the treeline's crowns are rimmed against its glow.
uniform float uCityLights;
out vec4 fragColor;
const float TOWER_BEARING = ${WHITE_TOWER.bearing.toFixed(3)};
const float ELEVATION_MIN = ${mask.elevationMin.toFixed(3)};
const float ELEVATION_SPAN = ${(mask.elevationMax - mask.elevationMin).toFixed(3)};
const float DEG = 57.29577951308232;
// Each rank's foot (degrees), where it fades into the ground haze, and how high the fade reaches.
const vec3 FOOT = vec3(${RANKS.map((rank) => rankFoot(rank).toFixed(4)).join(", ")});
const vec3 FOOT_FADE = vec3(1.1, .8, .55);
// Each rank's angular scale, for the size of the mottled clumps.
const vec3 SCALE = vec3(${RANKS.map((rank) => rank.scale.toFixed(3)).join(", ")});

float clumpNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 k = vec2(.1031, .1030);
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
  float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5453);
  float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5453);
  float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5453);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float speckHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

${PROJECTION_GLSL}
${cityGlowGlsl()}
const float SEAM_DEG = ${SEAM_DEG.toFixed(3)};

// Patches of hue along the treeline, at a point (azimuth, elevation in degrees).
vec2 hues(vec2 at) {
  return vec2(clumpNoise(at * 1.6 + 3.1) * .7 + clumpNoise(at * 4.2 + 8.) * .3,
              clumpNoise(at * 1.1 + 17.) * .7 + clumpNoise(at * 3.3 + 2.) * .3);
}
// Foliage clumps per rank, at three scales sized to each rank's distance.
vec3 foliage(vec2 at) {
  return vec3(
    clumpNoise(at * 7. / SCALE.x) * .45 + clumpNoise(at * 19. / SCALE.x + 3.) * .35 + clumpNoise(at * 47. / SCALE.x) * .2,
    clumpNoise(at * 7. / SCALE.y + 11.) * .45 + clumpNoise(at * 19. / SCALE.y + 5.) * .35 + clumpNoise(at * 47. / SCALE.y + 9.) * .2,
    clumpNoise(at * 7. / SCALE.z + 23.) * .45 + clumpNoise(at * 19. / SCALE.z + 7.) * .35 + clumpNoise(at * 47. / SCALE.z + 2.) * .2);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  float elevation = asin(clamp(r.z, -1., 1.)) * DEG;
  float v = (elevation - ELEVATION_MIN) / ELEVATION_SPAN;
  if (v < 0. || v > 1.) discard;
  float azimuth = atan(r.x, r.y) * DEG;
  azimuth = azimuth < 0. ? azimuth + 360. : azimuth;
  // One channel per rank: near, middle, far.
  vec3 ranks = texture(uMask, vec2(azimuth / 360., v)).rgb;
  float coverage = 1. - (1. - ranks.r) * (1. - ranks.g) * (1. - ranks.b);
  if (coverage <= .002) discard;

  // Each rank's colour: further ranks are hazed toward the sky (aerial perspective), so the distance reads.
  vec3 haze = uSkyColor + uLowColor * .35;
  // Colour that drifts along the treeline (deep teal, violet-grey, olive, rust), so crowns and emergents have their own
  // hues rather than one colour per rank; by night only a faint tint of it.
  vec3 TEAL = vec3(.04, .11, .10), VIOLET = vec3(.10, .07, .14), OLIVE = vec3(.10, .11, .045), RUST = vec3(.14, .07, .05);
  // Round patches of colour (varying both across and up, about a couple of crowns wide), not columns.
  // The noise doesn't repeat round the compass: just before north it is eased into its continuation past 0\xB0, as the
  // silhouette is (sim/treeline.js SEAM_DEG), so there is no seam under the White Tower.
  vec2 at = vec2(azimuth, elevation);
  float seam = smoothstep(360. - SEAM_DEG, 360., azimuth);
  vec2 hue = hues(at);
  if (seam > 0.) hue = mix(hue, hues(at - vec2(360., 0.)), seam);
  float hueA = hue.x, hueB = hue.y;
  vec3 day = mix(mix(TEAL, VIOLET, smoothstep(.3, .7, hueA)), mix(OLIVE, RUST, smoothstep(.35, .75, hueA)), smoothstep(.4, .8, hueB));
  day *= .3 + .85 * uDay;
  vec3 night = vec3(.012, .014, .024) + (day - vec3(.08)) * .06;
  vec3 body = mix(night, day, uDay);

  // Light and texture inside each rank: a sky-lit rim where the silhouette's top edge is (the mask just above is
  // emptier), a stronger rim on edges facing a low sun, and foliage clumps at two scales, sized to the rank's distance.
  float dv = 2.5 / ${MASK_HEIGHT}.;
  vec3 above = texture(uMask, vec2(azimuth / 360., v + dv)).rgb;
  vec2 sunFlat = uSun.xy;
  float sunLow = smoothstep(.02, .3, length(sunFlat)) * (1. - smoothstep(.35, .8, uSun.z)) * uDay;
  float sunAzimuth = atan(sunFlat.x, sunFlat.y) * DEG;
  float toward = sign(sin((sunAzimuth - azimuth) / DEG));
  vec3 beside = texture(uMask, vec2((azimuth + toward * .12) / 360., v)).rgb;
  float facing = .5 + .5 * cos((sunAzimuth - azimuth) / DEG);
  vec3 rim = clamp(ranks - above, 0., 1.);
  vec3 sunRim = clamp(ranks - beside, 0., 1.) * facing * sunLow;
  vec3 clumps = foliage(at);
  if (seam > 0.) clumps = mix(clumps, foliage(at - vec2(360., 0.)), seam);
  // Darker toward each clump's shadowed underside, lighter on its top: a little volume.
  vec3 lit = vec3(1.) + (clumps - .5) * vec3(1.1, .8, .45) * (.3 + .7 * uDay) + rim * vec3(1.1, .75, .45) * (.2 + .8 * uDay)
    + sunRim * vec3(1.6, 1.1, .6);
  vec3 near = mix(body * lit.x, haze, .1 + .22 * uDay);
  vec3 middle = mix(body * lit.y, haze, .25 + .32 * uDay);
  vec3 far = mix(body * lit.z, haze, .42 + .36 * uDay);
  // A hazy foot: each rank fades into the ground haze over its lowest stretch.
  vec3 foot = 1. - smoothstep(FOOT, FOOT + FOOT_FADE, vec3(elevation));
  vec3 groundHaze = mix(haze, uLowColor + uSkyColor * .5, .4);
  near = mix(near, groundHaze, foot.x * (.55 + .3 * uDay));
  middle = mix(middle, groundHaze, foot.y * (.6 + .3 * uDay));
  far = mix(far, groundHaze, foot.z * (.65 + .3 * uDay));
  // The White Tower's city glowing behind the jungle (gl/white-tower.js): the crowns' top edges rimmed against it, most
  // on the far rank, which also takes a little of it through the haze.
  if (uCityLights > 0.) {
    float rel = azimuth - TOWER_BEARING;
    rel = rel > 180. ? rel - 360. : (rel < -180. ? rel + 360. : rel);
    vec3 glow = addedOverSky(cityGlow(rel / DEG, elevation / DEG, uCityLights));
    near += glow * rim.x * .5;
    middle += glow * (rim.y * .8 + .06);
    far += glow * (rim.z * 1.2 + .15);
  }
  // Night: faint living specks on the near rank.
  vec2 cell = floor(vec2(azimuth, elevation) * 48.);
  float h = speckHash(cell);
  float speck = step(.9965, h) * (.5 + .5 * sin(uSeconds * (.4 + 1.3 * fract(h * 91.)) + h * 40.));
  vec3 speckColour = mix(vec3(.4, 1., .75), vec3(.75, .55, 1.), fract(h * 37.));
  near += speckColour * speck * .55 * (1. - uDay) * smoothstep(.6, 1., ranks.r);
  // Back to front, premultiplied: far, then middle over it, then near over both.
  vec3 colour = far * ranks.b;
  colour = middle * ranks.g + colour * (1. - ranks.g);
  colour = near * ranks.r + colour * (1. - ranks.r);
  fragColor = vec4(colour, coverage);
}`;
  }
  var UNIFORM_NAMES8 = ["uCityLights", "uResolution", "uPixel", "uDay", "uSeconds", "uForward", "uRight", "uUp", "uSkyColor", "uLowColor", "uSun", "uMask", "uPanini"];
  function createTreeline(gl) {
    const mask = { width: MASK_WIDTH, height: MASK_HEIGHT, elevationMin: ELEVATION_MIN, elevationMax: ELEVATION_MAX };
    let ready = false;
    const built = [];
    try {
      const prog = program(gl, vertexSource8, fragmentSource8(mask));
      built.push(() => gl.deleteProgram(prog));
      const vao = fullscreenTriangle(gl);
      built.push(() => gl.deleteVertexArray(vao));
      const tex = texture(gl, {
        width: mask.width,
        height: mask.height,
        internalFormat: gl.RGB8,
        format: gl.RGB,
        type: gl.UNSIGNED_BYTE,
        data: new Uint8Array(mask.width * mask.height * 3),
        wrapS: gl.REPEAT
      });
      built.push(() => gl.deleteTexture(tex));
      const U = Object.fromEntries(UNIFORM_NAMES8.map((name) => [name, gl.getUniformLocation(prog, name)]));
      gl.useProgram(prog);
      gl.uniform1i(U.uMask, 0);
      return {
        setMask(next) {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, next.width, next.height, gl.RGB, gl.UNSIGNED_BYTE, next.data);
          ready = true;
        },
        draw(frame, u) {
          var _a2, _b2;
          if (u.site !== "pole" || !ready)
            return;
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform2f(U.uResolution, u.width, u.height);
          gl.uniform1f(U.uPixel, frame.pixel);
          gl.uniform1f(U.uDay, frame.day);
          gl.uniform1f(U.uSeconds, u.seconds);
          gl.uniform3fv(U.uForward, frame.forward);
          gl.uniform3fv(U.uRight, frame.right);
          gl.uniform3fv(U.uUp, frame.up);
          gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
          gl.uniform3fv(U.uSkyColor, frame.skyColor);
          gl.uniform3fv(U.uLowColor, frame.lowColor);
          gl.uniform3fv(U.uSun, frame.sun);
          gl.uniform1f(U.uCityLights, (_b2 = u.cityLights) != null ? _b2 : 0);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindVertexArray(null);
        },
        destroy() {
          gl.deleteTexture(tex);
          gl.deleteVertexArray(vao);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/sim/park.js
  var PARK_TREES = (() => {
    const trees = [];
    let seed = 11;
    const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const bearing of [303, 33, 123, 213]) {
      const b = bearing * Math.PI / 180, along = [Math.sin(b), Math.cos(b)], side = [along[1], -along[0]];
      for (let d = 0.032; d < 0.2; d += 0.017)
        for (const s of [-1, 1]) {
          const off = 75e-4 + 8e-4 * (next() - 0.5);
          trees.push([along[0] * d + side[0] * off * s, along[1] * d + side[1] * off * s, 13e-4 + 5e-4 * next(), 0.011 + 5e-3 * next()]);
        }
    }
    for (const bearing of [348, 78, 168, 258])
      for (const d of [0.09, 0.16]) {
        const b = (bearing + (next() - 0.5) * 18) * Math.PI / 180, dd = d + (next() - 0.5) * 0.02;
        trees.push([Math.sin(b) * dd, Math.cos(b) * dd, -(65e-4 + 25e-4 * next()), 0.012 + 3e-3 * next()]);
      }
    return trees;
  })();
  var GATE_PYLONS = (() => {
    const park = surfaceTerrainStyles.far.park;
    if (!(park == null ? void 0 : park.way))
      return [];
    const b = park.way.bearing * Math.PI / 180, along = park.radius + 0.012, off = park.way.half + 7e-3;
    const a = [Math.sin(b), Math.cos(b)], side = [a[1], -a[0]];
    return [-1, 1].map((s) => [a[0] * along + side[0] * off * s, a[1] * along + side[1] * off * s, b]);
  })();
  function parkTreeMesh(ground, trees = PARK_TREES, pylons = GATE_PYLONS) {
    const positions = [], normals = [], local = [], shadow = [], indices = [];
    const tuft = (seed, i, j) => {
      const v = Math.sin(seed * 12.9898 + i * 78.233 + j * 37.719) * 43758.5453;
      return v - Math.floor(v);
    };
    const lathe = (x, y, rings, segments, profile, kind, seed, rough) => {
      const start = positions.length / 3;
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, [r0, z] = profile(t);
        const [ra, za] = profile(Math.max(t - 0.02, 0)), [rb, zb] = profile(Math.min(t + 0.02, 1));
        const slope = (rb - ra) / Math.max(zb - za, 1e-6);
        const ends = i === 0 || i === rings;
        for (let j = 0; j <= segments; j++) {
          const a = j / segments * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          const r = r0 * (ends ? 1 : 1 + rough * (tuft(seed, i, j % segments) - 0.5));
          positions.push(x + r * s, y + r * c, ground + z);
          const n3 = [s, c, -slope], len = Math.hypot(...n3);
          normals.push(n3[0] / len, n3[1] / len, n3[2] / len);
          local.push(a * 4, z * 1e3, kind);
          shadow.push(0);
        }
      }
      for (let i = 0; i < rings; i++)
        for (let j = 0; j < segments; j++) {
          const a = start + i * (segments + 1) + j, b = a + segments + 1;
          indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
    };
    const shadowOf = (x, y, r, height) => {
      const start = positions.length / 3;
      positions.push(x, y, ground + 2e-4);
      normals.push(0, 0, 1);
      local.push(0, 0, 3);
      shadow.push(height);
      for (let j = 0; j <= 16; j++) {
        const a = j / 16 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        positions.push(x + r * s, y + r * c, ground + 2e-4);
        normals.push(s, c, 0);
        local.push(1, 0, 3);
        shadow.push(height);
      }
      for (let j = 0; j < 16; j++)
        indices.push(start, start + 1 + j, start + 2 + j);
    };
    trees.forEach(([x, y, radius, height], k) => {
      const seed = k * 1.618 + 0.37;
      if (radius > 0) {
        lathe(x, y, 1, 6, (t) => [28e-5, t * 16e-4], 2, seed, 0);
        const foot = 9e-4, tall = height - foot;
        lathe(x, y, 14, 12, (t) => {
          const body = t < 0.12 ? Math.sqrt(t / 0.12) * 0.85 : 1 - 0.15 * ((t - 0.12) / 0.88);
          return [radius * Math.max(body * Math.pow(Math.max(1 - t, 0), 0.55) * 1.25, 0) + 1e-5, foot + t * tall];
        }, 0, seed, 0.32);
        shadowOf(x, y, radius * 1.05, height);
      } else {
        const r = -radius;
        lathe(x, y, 3, 7, (t) => [7e-4 * (1 - 0.35 * t), t * (height - 12e-4)], 2, seed, 0.1);
        lathe(x, y, 8, 18, (t) => {
          const u = t * 2 - 1;
          return [r * Math.sqrt(Math.max(1 - u * u, 0)) * (u < 0 ? 0.85 + 0.15 * (u + 1) : 1) + 1e-5, height + u * 24e-4];
        }, 1, seed, 0.38);
        shadowOf(x, y, r * 0.9, height);
      }
    });
    const box = (x, y, facing, hx, hy, z0, z1, kind) => {
      const c = Math.cos(facing), s = Math.sin(facing);
      const world = (u, v) => [x + u * c + v * s, y - u * s + v * c];
      const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [nu, nv] of faces) {
        const start2 = positions.length / 3;
        const tu = -nv, tv = nu;
        const half = nu !== 0 ? hy : hx;
        for (const [k, z] of [[-1, z0], [1, z0], [1, z1], [-1, z1]]) {
          const u = nu * hx + tu * half * k, v = nv * hy + tv * half * k;
          const [px, py] = world(u, v);
          positions.push(px, py, ground + z);
          normals.push(nu * c + nv * s, -nu * s + nv * c, 0);
          local.push(k * half * 1e3, z * 1e3, kind);
          shadow.push(0);
        }
        indices.push(start2, start2 + 1, start2 + 2, start2, start2 + 2, start2 + 3);
      }
      const start = positions.length / 3;
      for (const [u, v] of [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]) {
        const [px, py] = world(u, v);
        positions.push(px, py, ground + z1);
        normals.push(0, 0, 1);
        local.push(u * 1e3, z1 * 1e3, kind);
        shadow.push(0);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    };
    for (const [x, y, facing] of pylons) {
      box(x, y, facing, 36e-4, 36e-4, 0, 12e-4, 4);
      box(x, y, facing, 28e-4, 28e-4, 12e-4, 0.0115, 4);
      box(x, y, facing, 21e-4, 21e-4, 0.0115, 0.0135, 4);
      box(x, y, facing, 12e-4, 12e-4, 0.0135, 0.0152, 5);
      box(x, y, facing, 16e-4, 16e-4, 0.0152, 0.0156, 4);
      shadowOf(x, y, 32e-4, 0.014);
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      local: new Float32Array(local),
      shadowHeight: new Float32Array(shadow),
      indices: new Uint16Array(indices)
    };
  }

  // js/oikoumene/gl/park-trees.js
  var NEAR_KM3 = 3e-4;
  var vertexSource9 = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp, uSun;
uniform float uPlane, uAspect;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aLocal;
layout(location = 3) in float aShadow;
out vec3 vNormal;
out vec3 vLocal;
${PROJECTION_GLSL}
void main() {
  vec3 p = aPos;
  // Shadows: from the trunk's foot along the ground away from the sun, the far side stretched by the caster's height
  // (no further than four times it), the side toward the sun kept at the foot.
  if (aLocal.z > 2.5 && aLocal.z < 3.5) {
    vec2 away = -uSun.xy / max(length(uSun.xy), 1e-4);
    float reach = length(uSun.xy) / max(uSun.z, .25) * aShadow;
    float k = aLocal.x < .5 ? .5 : clamp(dot(aNormal.xy, away) * .5 + .5, 0., 1.);
    p.xy += away * reach * k;
  }
  vNormal = aNormal;
  vLocal = aLocal;
  float w = paniniDepth(p);
  gl_Position = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM3}, w);
}`;
  var fragmentSource9 = `#version 300 es
precision highp float;
uniform vec3 uSun;
uniform float uDay;
uniform int uPass;   // 0 the shadows, 1 the trees
in vec3 vNormal;
in vec3 vLocal;
out vec4 fragColor;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float kind = vLocal.z;
  float sunUp = smoothstep(-.03, .05, uSun.z);
  bool isShadow = kind > 2.5 && kind < 3.5;
  if (isShadow != (uPass == 0)) discard;
  if (isShadow) {
    // A shadow on the lawn, softer at its edge, only by day.
    fragColor = vec4(0., 0., 0., .42 * uDay * sunUp * (1. - smoothstep(.6, 1., vLocal.x)));
    return;
  }
  vec3 n = normalize(vNormal);
  float night = 1. - smoothstep(0., .3, uDay);
  if (kind > 3.5) {
    // The gate pylons: polished black stone (a little of the sky in it), a gold band below the top stage, gold-edged
    // steps; the lantern glowing warm by night.
    float zM = vLocal.y;
    vec3 stone = vec3(.03, .028, .034) * (.4 + .6 * uDay) + vec3(.12, .15, .2) * .25 * uDay * (.3 + .7 * max(n.z, 0.));
    float sunlit = max(0., dot(n, uSun)) * sunUp;
    vec3 gold = vec3(.72, .58, .3) * (.25 + .9 * sunlit) * (.3 + .7 * uDay);
    float band = step(10.2, zM) * step(zM, 10.9) + step(1.05, zM) * step(zM, 1.2) + step(13.35, zM) * step(zM, 13.5);
    float edge = step(abs(vLocal.x), 3.6) * (1. - step(abs(vLocal.x), 3.2)) * step(zM, 11.5) * 0.;
    vec3 colour = mix(stone + vec3(.05) * sunlit * uDay, gold, max(band, edge));
    if (kind > 4.5) colour = mix(vec3(.02) + gold * .3, vec3(1., .82, .5) * 1.3, night);
    fragColor = vec4(colour, 1.);
    return;
  }
  vec3 albedo = kind < .5 ? vec3(.13, .24, .12) : (kind < 1.5 ? vec3(.2, .3, .13) : vec3(.3, .19, .13));
  // Leafy texture: clumps over the crown, darker hollows between.
  float leafy = kind < 1.5 ? .6 + .55 * noise(vLocal.xy * .9) * (.6 + .4 * noise(vLocal.xy * 2.6 + 3.)) : .85 + .3 * noise(vLocal.xy * vec2(1., .3));
  // A pine's underside falls into its own shade.
  if (kind > .5 && kind < 1.5) albedo *= mix(.45, 1., smoothstep(-.4, .3, n.z));
  float diffuse = max(0., dot(n, uSun)) * sunUp;
  // Brighter where the light reaches the tops, the sunlit side warmer.
  float light = .16 + .4 * uDay * (.55 + .45 * max(n.z, 0.)) + .6 * uDay * diffuse;
  light = mix(light, .05 + .05 * max(n.z, 0.), night);
  fragColor = vec4(albedo * leafy * light + vec3(1., .58, .26) * .015 * night * (1. - max(n.z, 0.)), 1.);
}`;
  var UNIFORMS = ["uForward", "uRight", "uUp", "uSun", "uPlane", "uAspect", "uPanini", "uDay", "uPass"];
  function createParkTrees(gl) {
    const prog = program(gl, vertexSource9, fragmentSource9);
    const U = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(prog, name)]));
    const mesh = parkTreeMesh(-(TOWER.floorKm + EYE_KM));
    const vao = gl.createVertexArray();
    const buffers = [];
    gl.bindVertexArray(vao);
    const attribute = (location2, data, size) => {
      const buffer = gl.createBuffer();
      buffers.push(buffer);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(location2);
      gl.vertexAttribPointer(location2, size, gl.FLOAT, false, 0, 0);
    };
    attribute(0, mesh.positions, 3);
    attribute(1, mesh.normals, 3);
    attribute(2, mesh.local, 3);
    attribute(3, mesh.shadowHeight, 1);
    const indexBuffer = gl.createBuffer();
    buffers.push(indexBuffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const count = mesh.indices.length;
    return {
      draw(frame, { site, width, height }) {
        var _a2;
        if (site !== "far")
          return;
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.uniform3fv(U.uForward, frame.forward);
        gl.uniform3fv(U.uRight, frame.right);
        gl.uniform3fv(U.uUp, frame.up);
        gl.uniform3fv(U.uSun, frame.sun);
        gl.uniform1f(U.uPlane, frame.plane);
        gl.uniform1f(U.uAspect, width / height);
        gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
        gl.uniform1f(U.uDay, frame.day);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1i(U.uPass, 0);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        gl.uniform1i(U.uPass, 1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.BLEND);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.bindVertexArray(null);
      },
      destroy() {
        for (const buffer of buffers)
          gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
      }
    };
  }

  // js/oikoumene/sim/city.js
  var rad3 = Math.PI / 180;
  function cityCircle(key = "near") {
    const city = surfaceTerrainStyles[key].city;
    const b = city.bearing * rad3;
    return { east: city.range * Math.sin(b), north: city.range * Math.cos(b), radius: city.radius };
  }
  var RING_IN = 0.11;
  var RING_WIDTH = 0.16;
  var SEED_R = 1.35;
  var OUTER_R = 3;
  var deg = Math.PI / 180;
  var seedCentres = [0, 1, 2, 3, 4, 5].map((i) => [SEED_R * Math.cos((30 + 60 * i) * deg), SEED_R * Math.sin((30 + 60 * i) * deg)]);
  var sigilLenses = [
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (30 + 60 * i) * deg;
      return [SEED_R / 2 * Math.cos(a), SEED_R / 2 * Math.sin(a), a, SEED_R * 0.98, SEED_R * 0.5, i !== 0 && i !== 3];
    }),
    ...[0, 2, 3, 5].map((i) => {
      const a = 60 * i * deg, m = SEED_R * (1 + Math.sqrt(3)) / 2;
      return [m * Math.cos(a), m * Math.sin(a), a, SEED_R * (Math.sqrt(3) - 1) * 0.98, SEED_R * 0.36, true];
    }),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (15 + 30 * i) * deg;
      return [OUTER_R * Math.cos(a), OUTER_R * Math.sin(a), a + Math.PI / 2, 0.62, 0.26, true];
    })
  ];
  var sigilPools = [[0, 0, 0.3], [...seedCentres[0], 0.34], [...seedCentres[3], 0.34]];
  var PUPIL_FRACTION = 0.13;
  var IRIS_FRACTION = 0.32;
  function cityLenses(key = "near") {
    const { east, north } = cityCircle(key);
    return sigilLenses.filter((lens) => lens[5]).map(([cu, cv, , , wid]) => [east + cu, north + cv, wid * PUPIL_FRACTION]);
  }
  var lensParts = sigilLenses.map(([cu, cv, a, len, wid, iris]) => ({ cu, cv, ca: Math.cos(a), sa: Math.sin(a), half: len / 2, wid, iris, reach2: (len / 2 + 0.02) ** 2 }));
  var hyp = (a, b) => Math.sqrt(a * a + b * b);
  function riverDistance(segments, x, y) {
    let best = Infinity;
    for (let i = 0; i < segments.length; i++) {
      const [ax, ay, dx, dy, len2] = segments[i];
      const t = clamp2(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1);
      const ex = x - ax - t * dx, ey = y - ay - t * dy;
      best = Math.min(best, ex * ex + ey * ey);
    }
    return Math.sqrt(best);
  }
  function riverSegments(river, { east, north, radius }, reach = 0.3) {
    const out = [];
    const pts = river.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      const t = clamp2(((east - ax) * dx + (north - ay) * dy) / len2, 0, 1);
      if (Math.hypot(east - ax - t * dx, north - ay - t * dy) < radius + reach)
        out.push([ax, ay, dx, dy, len2]);
    }
    return out;
  }
  var NET_SAMPLES = 1440;
  var SLUICE_REACH = 0.45;
  var netCircles = [
    { c: [0, 0], r: SEED_R, w: 0.022, off: 0.013, half: 32e-4 },
    ...seedCentres.map((c) => ({ c, r: SEED_R, w: 0.022, off: 0.013, half: 32e-4 })),
    { c: [0, 0], r: 2 * SEED_R, w: 0.024, off: 0.019, half: 26e-4 },
    { c: [0, 0], r: OUTER_R, w: 0.018, off: 0.0105, half: 28e-4 }
  ];
  var irisPools = lensParts.filter((L) => L.iris).map((L) => ({ c: [L.cu, L.cv], r: L.wid * IRIS_FRACTION }));
  var SPIRE_SEEDS = [1, 2, 4, 5];
  var CONFLUENCE_ANGLES = [0, 120, 180, 300];
  var GNOSIS_PART = { none: 0, confluenceGold: 1, confluencePier: 2, helix: 3, crown: 4, woken: 5, vortex: 6 };
  var CONFLUENCE_TOP = 0.556;
  var SPIRE_FOOT = 0.075;
  var SPILL_START = 0.075;
  var SPILL_LENGTH = 0.34;
  var SPILL_COUNT = 72;
  var SILVER_PLAZA = 0.2;
  function shortestPaths(count, adjacency, start) {
    const best = new Float64Array(count).fill(Infinity);
    const heap = [];
    const push = (d, n3) => {
      heap.push([d, n3]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = i - 1 >> 1;
        if (heap[p][0] <= heap[i][0])
          break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (; ; ) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0])
            m = l;
          if (r < heap.length && heap[r][0] < heap[m][0])
            m = r;
          if (m === i)
            break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    for (const [n3, d] of start)
      if (d < best[n3]) {
        best[n3] = d;
        push(d, n3);
      }
    while (heap.length) {
      const [d, n3] = pop();
      if (d > best[n3])
        continue;
      const edges = adjacency[n3];
      for (let e = 0; e < edges.length; e += 2) {
        const to = edges[e], nd = d + edges[e + 1];
        if (nd < best[to]) {
          best[to] = nd;
          push(nd, to);
        }
      }
    }
    return best;
  }
  function gnosisNetwork() {
    const N = NET_SAMPLES, count = netCircles.length * N;
    const adjacency = Array.from({ length: count }, () => []);
    const link = (a, b, cost2) => {
      adjacency[a].push(b, cost2);
      adjacency[b].push(a, cost2);
    };
    const nodeAt = (k, x, y) => {
      const { c } = netCircles[k];
      const f5 = Math.atan2(y - c[1], x - c[0]) / (2 * Math.PI) * N;
      return k * N + (Math.round(f5) % N + N) % N;
    };
    netCircles.forEach(({ r }, k) => {
      for (let j = 0; j < N; j++)
        link(k * N + j, k * N + (j + 1) % N, 2 * Math.PI * r / N);
    });
    for (let k = 0; k < netCircles.length; k++)
      for (let l = k + 1; l < netCircles.length; l++) {
        const A = netCircles[k], B = netCircles[l];
        const dx = B.c[0] - A.c[0], dy = B.c[1] - A.c[1], d = hyp(dx, dy);
        if (d < 1e-9)
          continue;
        const ux = dx / d, uy = dy / d;
        const points = [];
        if (Math.abs(d - (A.r + B.r)) < 1e-6 || Math.abs(d - Math.abs(A.r - B.r)) < 1e-6) {
          for (const sgn of [1, -1]) {
            const x = A.c[0] + sgn * A.r * ux, y = A.c[1] + sgn * A.r * uy;
            if (Math.abs(hyp(x - B.c[0], y - B.c[1]) - B.r) < 1e-6)
              points.push([x, y]);
          }
        } else if (d < A.r + B.r && d > Math.abs(A.r - B.r)) {
          const along = (d * d + A.r * A.r - B.r * B.r) / (2 * d), h = Math.sqrt(Math.max(0, A.r * A.r - along * along));
          const mx = A.c[0] + along * ux, my = A.c[1] + along * uy;
          points.push([mx - h * uy, my + h * ux], [mx + h * uy, my - h * ux]);
        }
        for (const [x, y] of points)
          link(nodeAt(k, x, y), nodeAt(l, x, y), 0);
      }
    const start = /* @__PURE__ */ new Map();
    const seed = (n3, d) => {
      if (!(start.get(n3) <= d))
        start.set(n3, d);
    };
    const sluices = [];
    for (const pool of irisPools) {
      netCircles.forEach((C, k) => {
        const dx = pool.c[0] - C.c[0], dy = pool.c[1] - C.c[1], d = hyp(dx, dy);
        const gap = Math.abs(d - C.r);
        if (gap < pool.r) {
          const along = (d * d + C.r * C.r - pool.r * pool.r) / (2 * d), h = Math.sqrt(Math.max(0, C.r * C.r - along * along));
          const ux = dx / d, uy = dy / d, mx = C.c[0] + along * ux, my = C.c[1] + along * uy;
          seed(nodeAt(k, mx - h * uy, my + h * ux), 0);
          seed(nodeAt(k, mx + h * uy, my - h * ux), 0);
        } else if (gap < SLUICE_REACH) {
          const px = C.c[0] + C.r * dx / d, py = C.c[1] + C.r * dy / d;
          const ex = px - pool.c[0], ey = py - pool.c[1], el = hyp(ex, ey);
          const dir = [ex / el, ey / el], len = el - pool.r;
          const sx = pool.c[0] + dir[0] * pool.r, sy = pool.c[1] + dir[1] * pool.r;
          const crosses = netCircles.some((O, m) => {
            if (m === k)
              return false;
            const side = (t) => hyp(sx + dir[0] * len * t - O.c[0], sy + dir[1] * len * t - O.c[1]) - O.r;
            let last = side(0);
            for (let q = 1; q <= 32; q++) {
              const now2 = side(q / 32);
              if (now2 * last < 0)
                return true;
              last = now2;
            }
            return false;
          });
          if (crosses)
            return;
          sluices.push({ s: [pool.c[0] + dir[0] * pool.r, pool.c[1] + dir[1] * pool.r], dir, len });
          seed(nodeAt(k, px, py), len);
        }
      });
    }
    const cost = shortestPaths(count, adjacency, start);
    let maxCost = 0;
    for (const v of cost)
      if (v < Infinity && v > maxCost)
        maxCost = v;
    const confluences = CONFLUENCE_ANGLES.map((a) => {
      const x = SEED_R * Math.sqrt(3) * Math.cos(a * deg), y = SEED_R * Math.sqrt(3) * Math.sin(a * deg);
      let arrive = Infinity;
      netCircles.forEach((C, k) => {
        if (Math.abs(hyp(x - C.c[0], y - C.c[1]) - C.r) < 1e-6)
          arrive = Math.min(arrive, cost[nodeAt(k, x, y)]);
      });
      return { x, y, arrive };
    });
    const spires = SPIRE_SEEDS.map((i) => {
      const [x, y] = seedCentres[i], l = hyp(x, y), dir = [x / l, y / l];
      const pool = irisPools.find((P) => Math.abs(P.c[0] - x / 2) < 1e-9 && Math.abs(P.c[1] - y / 2) < 1e-9);
      const s0 = l / 2 + pool.r;
      return { x, y, sluice: { s: [dir[0] * s0, dir[1] * s0], dir, len: l - SPIRE_FOOT - s0 } };
    });
    return { circles: netCircles, sluices, cost, maxCost, confluences, spires };
  }
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var silverCache = /* @__PURE__ */ new Map();
  function silverNetwork(key = "near") {
    if (silverCache.has(key))
      return silverCache.get(key);
    const { radius } = cityCircle(key);
    const inner = radius - RING_IN - RING_WIDTH / 2 - 0.015;
    const S = ROSETTE_SPACING, hexR = S / Math.sqrt(3);
    const a1 = [S * Math.cos(30 * deg), S * Math.sin(30 * deg)], a2 = [0, S];
    const confluences = CONFLUENCE_ANGLES.map((a) => [SEED_R * Math.sqrt(3) * Math.cos(a * deg), SEED_R * Math.sqrt(3) * Math.sin(a * deg)]);
    const ids = /* @__PURE__ */ new Map(), xs = [], ys = [];
    const nodeId = (x, y) => {
      const k = Math.round(x * 2e3) + "," + Math.round(y * 2e3);
      let id = ids.get(k);
      if (id === void 0) {
        id = xs.length;
        ids.set(k, id);
        xs.push(x);
        ys.push(y);
      }
      return id;
    };
    const edgeKeys = /* @__PURE__ */ new Set(), edges = [];
    const n3 = Math.ceil(radius / (S * 0.8)) + 2;
    for (let i = -n3; i <= n3; i++)
      for (let j = -n3; j <= n3; j++) {
        const px = i * a1[0] + j * a2[0], py = i * a1[1] + j * a2[1];
        if (hyp(px, py) > inner + hexR)
          continue;
        for (let k = 0; k < 6; k++) {
          const ax = px + hexR * Math.cos(k * 60 * deg), ay = py + hexR * Math.sin(k * 60 * deg);
          const bx = px + hexR * Math.cos((k + 1) * 60 * deg), by = py + hexR * Math.sin((k + 1) * 60 * deg);
          if (hyp(ax, ay) > inner || hyp(bx, by) > inner)
            continue;
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          if (confluences.some(([cx, cy]) => hyp(mx - cx, my - cy) < SILVER_PLAZA))
            continue;
          const a = nodeId(ax, ay), b = nodeId(bx, by);
          const key2 = a < b ? a + ":" + b : b + ":" + a;
          if (edgeKeys.has(key2))
            continue;
          edgeKeys.add(key2);
          edges.push([a, b]);
        }
      }
    const count = xs.length;
    const adjacency = Array.from({ length: count }, () => []);
    for (const [a, b] of edges) {
      const l = hyp(xs[a] - xs[b], ys[a] - ys[b]);
      adjacency[a].push(b, l);
      adjacency[b].push(a, l);
    }
    const onAvenue = (x, y) => netCircles.some((C) => Math.abs(hyp(x - C.c[0], y - C.c[1]) - C.r) < C.w + 6e-3);
    const start = /* @__PURE__ */ new Map();
    const seed = (id, d) => {
      if (!(start.get(id) <= d))
        start.set(id, d);
    };
    const spill = [];
    confluences.forEach(([cx, cy], index) => {
      const random = seededRandom(9137 + index * 7919);
      const near = edges.filter(([a, b]) => hyp((xs[a] + xs[b]) / 2 - cx, (ys[a] + ys[b]) / 2 - cy) < SPILL_START + SPILL_LENGTH + 0.2);
      const catchAt = (x, y) => {
        for (const [a, b] of near) {
          const dx = xs[b] - xs[a], dy = ys[b] - ys[a], l2 = dx * dx + dy * dy;
          const t = clamp2(((x - xs[a]) * dx + (y - ys[a]) * dy) / l2, 0, 1);
          if (hyp(x - xs[a] - t * dx, y - ys[a] - t * dy) < 5e-3)
            return [a, b, t];
        }
        return null;
      };
      const step = 4e-3;
      const grow = (x, y, heading, along, limit, width, depth) => {
        let turn = (random() - 0.5) * 0.5;
        while (along < limit) {
          turn = turn * 0.85 + (random() - 0.5) * 0.35;
          heading += turn;
          const out = Math.atan2(y - cy, x - cx);
          let off = Math.atan2(Math.sin(heading - out), Math.cos(heading - out));
          if (Math.abs(off) > 1.2)
            heading = out + Math.sign(off) * 1.2;
          const nx = x + step * Math.cos(heading), ny = y + step * Math.sin(heading);
          if (onAvenue(nx, ny) || hyp(nx, ny) > inner)
            return;
          const w = width * (1 - 0.55 * (along - SPILL_START) / SPILL_LENGTH);
          spill.push([x, y, nx, ny, along, along + step, w]);
          x = nx;
          y = ny;
          along += step;
          const caught = catchAt(x, y);
          if (caught) {
            const [a, b, t] = caught, l = Math.sqrt((xs[b] - xs[a]) ** 2 + (ys[b] - ys[a]) ** 2);
            seed(a, along + t * l);
            seed(b, along + (1 - t) * l);
            return;
          }
          if (depth < 2 && random() < 0.06)
            grow(x, y, heading + (random() < 0.5 ? -1 : 1) * (0.5 + 0.4 * random()), along, along + (limit - along) * (0.45 + 0.35 * random()), w * 0.7, depth + 1);
        }
      };
      for (let k = 0; k < SPILL_COUNT; k++) {
        const a = (k + random() * 0.7) / SPILL_COUNT * 2 * Math.PI;
        const x = cx + SPILL_START * Math.cos(a), y = cy + SPILL_START * Math.sin(a);
        if (onAvenue(x, y))
          continue;
        grow(x, y, a, SPILL_START, SPILL_START + SPILL_LENGTH * (0.6 + 0.4 * random()), 36e-4, 0);
      }
    });
    const cost = shortestPaths(count, adjacency, start);
    let maxCost = 0;
    for (const s0 of spill)
      maxCost = Math.max(maxCost, s0[5]);
    for (const v of cost)
      if (v < Infinity)
        maxCost = Math.max(maxCost, v);
    const nodes = new Float64Array(count * 2);
    for (let k = 0; k < count; k++) {
      nodes[2 * k] = xs[k];
      nodes[2 * k + 1] = ys[k];
    }
    const network2 = { nodes, edges, cost, spill, maxCost };
    silverCache.set(key, network2);
    return network2;
  }
  var SILVER_CELL = 0.2;
  var silverGrids = /* @__PURE__ */ new Map();
  function silverArrival(x, y, site = "near") {
    var _a2;
    const { nodes, cost } = silverNetwork(site);
    let silverGrid = silverGrids.get(site);
    if (!silverGrid) {
      silverGrid = /* @__PURE__ */ new Map();
      silverGrids.set(site, silverGrid);
      for (let k = 0; k < cost.length; k++) {
        if (!(cost[k] < Infinity))
          continue;
        const key = Math.floor(nodes[2 * k] / SILVER_CELL) + "," + Math.floor(nodes[2 * k + 1] / SILVER_CELL);
        if (!silverGrid.has(key))
          silverGrid.set(key, []);
        silverGrid.get(key).push(k);
      }
    }
    const ci = Math.floor(x / SILVER_CELL), cj = Math.floor(y / SILVER_CELL);
    let best = Infinity, arrive = Infinity;
    for (let ring = 0; ring < 40; ring++) {
      for (let i = ci - ring; i <= ci + ring; i++)
        for (let j = cj - ring; j <= cj + ring; j++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring)
            continue;
          for (const k of (_a2 = silverGrid.get(i + "," + j)) != null ? _a2 : []) {
            const d = (nodes[2 * k] - x) ** 2 + (nodes[2 * k + 1] - y) ** 2;
            if (d < best) {
              best = d;
              arrive = cost[k];
            }
          }
        }
      if (best < (ring * SILVER_CELL) ** 2)
        break;
    }
    return arrive;
  }
  var SPIRE_CODE = 5e4;
  var SPIRE_SPAN = 3e3;
  function cityFloorMesh(key = "near", levelZ = 0, rings = 48, segments = 256) {
    const { east, north, radius } = cityCircle(key);
    const positions = new Float32Array((1 + rings * segments) * 3);
    positions.set([east, north, levelZ], 0);
    for (let k = 1; k <= rings; k++)
      for (let s = 0; s < segments; s++) {
        const a = s / segments * 2 * Math.PI, r = radius * k / rings;
        positions.set([east + r * Math.cos(a), north + r * Math.sin(a), levelZ], (1 + (k - 1) * segments + s) * 3);
      }
    const indices = [];
    const at = (k, s) => k === 0 ? 0 : 1 + (k - 1) * segments + s % segments;
    for (let s = 0; s < segments; s++)
      indices.push(0, at(1, s), at(1, s + 1));
    for (let k = 1; k < rings; k++)
      for (let s = 0; s < segments; s++)
        indices.push(at(k, s), at(k + 1, s), at(k + 1, s + 1), at(k, s), at(k + 1, s + 1), at(k, s + 1));
    return { positions, indices: new Uint32Array(indices) };
  }
  var ROSETTE_SPACING = 0.26;
  function academyParts(key = "near") {
    const { east, north, radius } = cityCircle(key);
    const river = surfaceTerrainStyles[key].river;
    const segments = river ? riverSegments(river, { east, north, radius }) : [];
    const parts = [];
    const landmarks = [];
    for (const i of [1, 2, 4, 5]) {
      const [x, y] = seedCentres[i];
      parts.push({ kind: "spire", x, y, angle: 0, length: 0.11, depth: 0.11, height: 0.8, steps: 6, tone: 0 });
      landmarks.push([x, y, 0.16]);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 30 * deg, x = 2 * SEED_R * Math.cos(a), y = 2 * SEED_R * Math.sin(a);
      if (riverDistance(segments, x + east, y + north) < 0.2)
        continue;
      parts.push({ kind: "obelisk", x, y, angle: a, length: 0.045, depth: 0.045, height: 0.2, steps: 4, tone: 0 });
      landmarks.push([x, y, 0.07]);
    }
    for (const a of [0, 120, 180, 300]) {
      const x = SEED_R * Math.sqrt(3) * Math.cos(a * deg), y = SEED_R * Math.sqrt(3) * Math.sin(a * deg);
      parts.push({ kind: "confluence", x, y, angle: a * deg, length: 0.13, depth: 0.13, height: 0.14, steps: 1, tone: 0 });
      landmarks.push([x, y, 0.2]);
    }
    for (const i of [0, 3])
      landmarks.push([seedCentres[i][0], seedCentres[i][1], 0.45]);
    const free = (u, v, foot) => {
      const r = hyp(u, v);
      if (r + foot > radius - RING_IN - RING_WIDTH / 2 - 0.02)
        return false;
      const clear = (d, w) => Math.abs(d) > w + foot + 0.012;
      if (!clear(r - SEED_R, 0.022) || !clear(r - OUTER_R, 0.018) || !clear(r - 2 * SEED_R, 0.024))
        return false;
      for (const [cu, cv] of seedCentres)
        if (!clear(hyp(u - cu, v - cv) - SEED_R, 0.022))
          return false;
      for (const L of lensParts) {
        const du = u - L.cu, dv = v - L.cv;
        if (du * du + dv * dv > (L.half + foot + 0.03) ** 2)
          continue;
        const t = clamp2((du * L.ca + dv * L.sa) / L.half, -1, 1);
        const n4 = Math.abs(-du * L.sa + dv * L.ca);
        if (n4 - (1 - t * t) * L.wid / 2 < foot + 0.02)
          return false;
      }
      for (const [cu, cv, pr] of sigilPools)
        if (hyp(u - cu, v - cv) < pr + foot + 0.03)
          return false;
      if (river && riverDistance(segments, u + east, v + north) < river.width / 2 + 0.012 + foot + 0.025)
        return false;
      for (const [x, y, keep] of landmarks)
        if (hyp(u - x, v - y) < keep + foot)
          return false;
      return true;
    };
    const S = ROSETTE_SPACING;
    const a1 = [S * Math.cos(30 * deg), S * Math.sin(30 * deg)], a2 = [0, S];
    const n3 = Math.ceil(radius / (S * 0.8)) + 2;
    const rand = (i, j, k) => {
      let h = i * 374761393 + j * 668265263 + k * 2246822519 >>> 0;
      h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0;
      return ((h ^ h >>> 16) >>> 0) / 4294967296;
    };
    for (let i = -n3; i <= n3; i++)
      for (let j = -n3; j <= n3; j++) {
        const cx = i * a1[0] + j * a2[0], cy = i * a1[1] + j * a2[1];
        if (hyp(cx, cy) > radius)
          continue;
        const tone = ((i - j) % 3 + 3) % 3;
        const around = Math.atan2(cy, cx), swell = 0.5 + 0.5 * Math.cos(6 * around) * Math.cos(hyp(cx, cy) * 2.2);
        const pick = rand(i, j, 1);
        const character = pick < 0.1 ? "plaza" : pick < 0.3 ? "college" : pick < 0.3 + 0.1 + 0.12 * swell ? "tower" : "rosette";
        if (character === "plaza")
          continue;
        if (character === "college") {
          const side = 0.2, h = 0.03 + 0.035 * rand(i, j, 2) + 0.02 * swell;
          for (let k = 0; k < 4; k++) {
            const a = (30 + 90 * k) * deg, px = cx + side / 2 * Math.cos(a), py = cy + side / 2 * Math.sin(a);
            if (free(px, py, 0.05))
              parts.push({ kind: "petal", x: px, y: py, angle: a + Math.PI / 2, length: side + 0.04, depth: 0.04, height: h, steps: 1, tone });
          }
          continue;
        }
        const tower = character === "tower";
        const coreHeight = tower ? 0.18 + 0.2 * rand(i, j, 3) + 0.05 * swell : 0.05 + 0.05 * rand(i, j, 3) + 0.03 * swell;
        if (free(cx, cy, tower ? 0.05 : 0.045))
          parts.push({ kind: tower ? "tower" : "core", x: cx, y: cy, angle: 30 * deg, length: tower ? 0.065 : 0.06, depth: tower ? 0.065 : 0.06, height: coreHeight, steps: tower ? 5 : 3, tone });
        for (let k = 0; k < 6; k++) {
          const a = (30 + 60 * k) * deg, px = cx + 0.088 * Math.cos(a), py = cy + 0.088 * Math.sin(a);
          const h = (tower ? 0.03 : 0.02) + 0.035 * rand(i, j, 10 + k) + 0.012 * swell;
          if (free(px, py, 0.04))
            parts.push({ kind: "petal", x: px, y: py, angle: a, length: 0.07, depth: 0.045, height: h, steps: h > 0.045 ? 2 : 1, tone });
        }
      }
    return parts.map((p) => __spreadProps(__spreadValues({}, p), { x: p.x + east, y: p.y + north }));
  }
  function academySpirals(key = "near") {
    const { east, north } = cityCircle(key);
    const spirals = [];
    const top = 0.8;
    for (const i of [1, 2, 4, 5]) {
      const [cx, cy] = seedCentres[i];
      const spire = SPIRE_SEEDS.indexOf(i);
      for (const strand of [0, 1, 2]) {
        const path = [];
        for (let k = 0; k <= 240; k++) {
          const t = k / 240, a = strand * 2 * Math.PI / 3 + i + t * 2.75 * 2 * Math.PI;
          const r = 0.066 - 0.036 * t + 0.03 * smooth(0.8, 1, t);
          path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, 0.02 + (top - 0.04) * t, 1 + 1.6 * smooth(0.78, 1, t) ** 1.5]);
        }
        spirals.push({ path, width: 0.01, thickness: 0.014, flange: true, gnosis: { type: GNOSIS_PART.helix, index: spire, along: path.map((_, k) => k / 240) } });
      }
      for (const [count, length, rise, lift, spread, offset2] of [[12, 0.21, 0.1, 0, 0.11, 0], [8, 0.12, 0.09, 0.035, 0.17, 0.4]]) {
        for (let k = 0; k < count; k++) {
          const a0 = (k + offset2) / count * 2 * Math.PI + i;
          const path = [], alongs = [];
          for (let m = 0; m <= 60; m++) {
            const u = m / 60, along = u < 0.5 ? 2 * u : 2 - 2 * u, side = u < 0.5 ? -1 : 1;
            const a = a0 + side * spread * Math.sin(Math.PI * along);
            const r = 0.028 + length * along;
            const z = top - 0.01 + lift + rise * Math.sin(Math.PI * along * 0.8) - 0.04 * along * along;
            path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, z, 1]);
            alongs.push(along);
          }
          spirals.push({ path, width: 5e-3, thickness: 5e-3, flange: false, gnosis: { type: GNOSIS_PART.crown, index: spire, along: alongs } });
        }
      }
    }
    for (const i of [0, 3]) {
      const [cx, cy] = seedCentres[i];
      for (const strand of [0, 1, 2]) {
        const path = [];
        for (let k = 0; k <= 300; k++) {
          const t = k / 300, a = strand * 2 * Math.PI / 3 + (i ? Math.PI : 0) + t * 1.6 * 2 * Math.PI;
          const r = 0.33 * (1 - t) ** 1.6 + 0.045 + 0.16 * smooth(0.82, 1, t) ** 2;
          path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, 0.45 * t ** 0.85]);
        }
        spirals.push({ path, width: 0.022, thickness: 7e-3, flange: false, gnosis: { type: GNOSIS_PART.vortex, index: i === 0 ? 0 : 1, along: path.map((_, k) => k / 300) } });
      }
    }
    return spirals;
  }
  function academyMesh(key = "near") {
    const KIND2 = { spire: 0, obelisk: 1, core: 2, petal: 3, tower: 4, spiral: 5, confluence: 6 };
    const positions = [], normals = [], kinds = [], gnosis = [], indices = [];
    let part = [GNOSIS_PART.none, 0, 0];
    const box = (cx, cy, a, len, dep, z0, z1, kind) => {
      const c = Math.cos(a), s = Math.sin(a);
      const corner = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
      const hl = len / 2, hd = dep / 2;
      const q = [corner(-hl, -hd), corner(hl, -hd), corner(hl, hd), corner(-hl, hd)];
      const face = (pts, n3) => {
        const base = positions.length / 3;
        for (const p of pts) {
          positions.push(...p);
          normals.push(...n3);
          kinds.push(kind);
          gnosis.push(part[0], part[1] < 0 ? Math.min(1, p[2] / CONFLUENCE_TOP) : part[1], part[2]);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = q[k], [bx, by] = q[(k + 1) % 4];
        const nx = by - ay, ny = -(bx - ax), nl = Math.hypot(nx, ny);
        face([[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]], [nx / nl, ny / nl, 0]);
      }
      face(q.map(([x, y]) => [x, y, z1]), [0, 0, 1]);
    };
    const quad = (a, b, c, d, n3, kind, along = [0, 0]) => {
      const base = positions.length / 3;
      const at = [along[0], along[1], along[1], along[0]];
      [a, b, c, d].forEach((p, k) => {
        positions.push(...p);
        normals.push(...n3);
        kinds.push(kind);
        gnosis.push(part[0], at[k], part[2]);
      });
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (const { path, width, thickness, flange, gnosis: g } of academySpirals(key)) {
      part = g ? [g.type, 0, g.index] : [GNOSIS_PART.none, 0, 0];
      const rings = path.map((p, k) => {
        var _a2;
        const q = path[Math.min(path.length - 1, k + 1)], o = path[Math.max(0, k - 1)];
        const tangent = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], tl = Math.hypot(...tangent);
        const t = tangent.map((v) => v / tl);
        let out = [t[1], -t[0], 0], ol = Math.hypot(...out);
        out = ol < 1e-6 ? [1, 0, 0] : out.map((v) => v / ol);
        const up = [out[1] * t[2] - out[2] * t[1], out[2] * t[0] - out[0] * t[2], out[0] * t[1] - out[1] * t[0]];
        const at = (u, v) => [p[0] + out[0] * u + up[0] * v, p[1] + out[1] * u + up[1] * v, p[2] + out[2] * u + up[2] * v];
        const scale = (_a2 = p[3]) != null ? _a2 : 1;
        const hw = width / 2 * scale, ht = thickness / 2 * scale;
        const inner = flange ? ht : 0;
        return { corners: [at(-ht + inner, -hw), at(ht + inner, -hw), at(ht + inner, hw), at(-ht + inner, hw)], out, up };
      });
      for (let k = 0; k < rings.length - 1; k++) {
        const A = rings[k].corners, B = rings[k + 1].corners, { out, up } = rings[k];
        const neg = (v) => v.map((x) => -x);
        const along = g ? [g.along[k], g.along[k + 1]] : [0, 0];
        quad(A[1], B[1], B[2], A[2], out, KIND2.spiral, along);
        quad(A[3], B[3], B[0], A[0], neg(out), KIND2.spiral, along);
        quad(A[2], B[2], B[3], A[3], up, KIND2.spiral, along);
        quad(A[0], B[0], B[1], A[1], neg(up), KIND2.spiral, along);
      }
    }
    part = [GNOSIS_PART.none, 0, 0];
    const centre = cityCircle(key);
    for (const p of academyParts(key)) {
      part = ["core", "petal", "tower", "obelisk"].includes(p.kind) ? [GNOSIS_PART.woken, silverArrival(p.x - centre.east, p.y - centre.north, key), 0] : [GNOSIS_PART.none, 0, 0];
      if (p.kind === "confluence") {
        const index = CONFLUENCE_ANGLES.findIndex((a) => Math.abs(Math.cos(a * deg) - Math.cos(p.angle)) < 1e-9 && Math.abs(Math.sin(a * deg) - Math.sin(p.angle)) < 1e-9);
        const gold = [GNOSIS_PART.confluenceGold, -1, index], stone = [GNOSIS_PART.confluencePier, -1, index];
        const c = Math.cos(p.angle), s = Math.sin(p.angle);
        const at = (u, v) => [p.x + u * c - v * s, p.y + u * s + v * c];
        const GOLD_KIND = KIND2.confluence + 100;
        const h = p.length / 2, pier = 0.03, pierTop = 0.17;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const [x, y] = at(u * (h - pier / 2), v * (h - pier / 2));
          part = stone;
          box(x, y, p.angle, pier, pier, 0, pierTop, KIND2.confluence);
          part = gold;
          box(x, y, p.angle, pier * 1.3, pier * 1.3, pierTop, pierTop + 8e-3, GOLD_KIND);
          box(x, y, p.angle, 0.01, 0.01, pierTop + 8e-3, pierTop + 0.1, GOLD_KIND);
        }
        for (const [u, v, a] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) {
          const [x, y] = at(u * (h - pier / 2), v * (h - pier / 2));
          part = stone;
          box(x, y, p.angle + a * deg, p.length - pier, 0.014, pierTop - 0.022, pierTop, KIND2.confluence);
        }
        part = gold;
        const tiers = 6, base = pierTop + 0.01, rise = 0.036;
        let prev = null;
        for (let k = 0; k < tiers; k++) {
          const half = h * (0.95 - 0.72 * k / tiers), z2 = base + k * rise;
          for (const [u, v, a] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) {
            const [x, y] = at(u * half, v * half);
            box(x, y, p.angle + a * deg, 2 * half + 0.01, 0.01, z2, z2 + 0.01, GOLD_KIND);
          }
          if (prev !== null)
            for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
              const mid = (half + prev) / 2;
              const [x, y] = at(u * mid, v * mid);
              box(x, y, p.angle, 8e-3, 8e-3, z2 - rise, z2, GOLD_KIND);
            }
          prev = half;
        }
        for (let k = 0; k < 16; k++) {
          const a = k / 16 * 2 * Math.PI, rr = h * 0.78;
          const [x, y] = at(rr * Math.cos(a), rr * Math.sin(a));
          box(x, y, p.angle + a + Math.PI / 2, 2 * Math.PI * rr / 16 + 4e-3, 8e-3, base + 2.5 * rise, base + 2.5 * rise + 0.01, GOLD_KIND);
        }
        box(p.x, p.y, p.angle + 45 * deg, 0.014, 0.014, base + (tiers - 1) * rise, base + tiers * rise + 0.16, GOLD_KIND);
        continue;
      }
      let z = 0;
      for (let k = 0; k < p.steps; k++) {
        const shrink = 1 - k / (p.steps + 1);
        const share = p.steps === 1 ? 1 : k === p.steps - 1 ? 0.12 : 0.88 / (p.steps - 1);
        const top = z + p.height * share;
        const crown = p.steps > 1 && k === p.steps - 1 ? 100 : 0;
        box(p.x, p.y, p.angle, p.length * shrink, p.depth * shrink, z, top, KIND2[p.kind] + 10 * p.tone + crown);
        z = top;
      }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), kinds: new Float32Array(kinds), gnosis: new Float32Array(gnosis), indices: new Uint32Array(indices) };
  }

  // js/oikoumene/gl/gnosis.js
  var GNOSIS_DEEP = [0.2, 0.03, 0.5];
  var GNOSIS = [0.55, 0.14, 1];
  var GNOSIS_HOT = [0.88, 0.66, 1];
  var SILVER = [0.8, 0.8, 0.95];
  var GNOSIS_WAKE = [0.08, 0.4];
  var GATHER_FLOOR = 0.5;
  var sinDeg = (d) => Math.sin(d * Math.PI / 180);
  var NET_START = sinDeg(-8);
  var NET_END = sinDeg(-26);
  var SPIRE_START = sinDeg(-26);
  var SPIRE_END = sinDeg(-37);
  var CONFLUENCE_RISE = 0.3;
  var SILVER_AFTER = 0.6;
  var SILVER_CREST = 0.05;
  var WAKE_SPAN = 0.15;
  var SPIRE_SLUICE = 0.2;
  var SPIRE_CLIMB = 0.8;
  var SPIRE_STAGGER = 0.06;
  var NET_CREST = 0.04;
  var f2 = (v) => v.toFixed(4);
  var GNOSIS_GLSL = `
vec3 gnosisColour(float level) {
  vec3 c = mix(vec3(${GNOSIS_DEEP.map(f2).join(", ")}), vec3(${GNOSIS.map(f2).join(", ")}), smoothstep(0., .6, level));
  return mix(c, vec3(${GNOSIS_HOT.map(f2).join(", ")}), smoothstep(.75, 1.3, level)) * level;
}
vec3 silverColour(float level) {
  return mix(vec3(${GNOSIS.map(f2).join(", ")}) * .6, vec3(${SILVER.map(f2).join(", ")}), smoothstep(.1, .7, level)) * level;
}
// Light climbing a part (coordinate 0 at its start, 1 at its end) behind a front at \`front\` (0\u20131, past 1 once
// done): filled below the front, a crest riding it.
float climb(float coord, float front, float crest) {
  float ahead = coord - front;
  return (1. - smoothstep(-crest, 0., ahead)) + .9 * exp(-ahead * ahead / (crest * crest)) * step(.001, front);
}`;
  var clamp01 = (x) => Math.min(1, Math.max(0, x));
  var smooth01 = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  var network = null;
  function gnosisLayout() {
    if (!network)
      network = __spreadProps(__spreadValues({}, gnosisNetwork()), { silverMax: silverNetwork().maxCost });
    return network;
  }
  function gnosisState(frame) {
    var _a2, _b2;
    const { maxCost, confluences, silverMax } = gnosisLayout();
    const brightness = GATHER_FLOOR + (1 - GATHER_FLOOR) * ((_b2 = (_a2 = frame.reading) == null ? void 0 : _a2.phase) != null ? _b2 : 1);
    const wake = smooth01(GNOSIS_WAKE[1], GNOSIS_WAKE[0], frame.day);
    const sunZ = frame.sun[2];
    const netSpan = maxCost + NET_CREST * 3;
    const netFront = clamp01((NET_START - sunZ) / (NET_START - NET_END)) * netSpan;
    const confluence = confluences.map((c) => clamp01((netFront - c.arrive) / CONFLUENCE_RISE));
    const first = Math.min(...confluences.map((c) => c.arrive)) + CONFLUENCE_RISE * SILVER_AFTER;
    const silverStart = NET_START + (NET_END - NET_START) * first / netSpan;
    const silverFront = clamp01((silverStart - sunZ) / (silverStart - SPIRE_START)) * (silverMax + SILVER_CREST * 3 + WAKE_SPAN);
    const late = clamp01((SPIRE_START - sunZ) / (SPIRE_START - SPIRE_END));
    const spire = [0, 1, 2, 3].map((k) => clamp01((late - k * SPIRE_STAGGER) / (1 - 3 * SPIRE_STAGGER)));
    return { brightness, wake, netFront, confluence, silverFront, spire };
  }

  // js/oikoumene/gl/academy.js
  var NEAR_KM4 = 1;
  var SHADOW_SIZE = 4096;
  var SHADOW_EXTENT = 4.25;
  var SHADOW_DEPTH = 6;
  var SHADOW_GLSL = `
uniform highp sampler2DShadow uShadowMap;
uniform vec3 uShadowCentre, uShadowRight, uShadowUp, uShadowForward;
uniform float uShadowOn;
float sunShadow(vec3 p, vec3 n) {
  if (uShadowOn < .5) return 1.;
  vec3 q = p - uShadowCentre + n * .0015;
  vec3 s = vec3(dot(q, uShadowRight) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowUp) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowForward) / ${SHADOW_DEPTH.toFixed(1)}) * .5 + .5;
  if (any(lessThan(s.xy, vec2(0.))) || any(greaterThan(s.xy, vec2(1.)))) return 1.;
  float texel = 1. / ${SHADOW_SIZE.toFixed(1)};
  float ref = s.z - .0004;
  return .25 * (texture(uShadowMap, vec3(s.xy + vec2(-.6, -.6) * texel, ref)) + texture(uShadowMap, vec3(s.xy + vec2(.6, -.6) * texel, ref))
    + texture(uShadowMap, vec3(s.xy + vec2(-.6, .6) * texel, ref)) + texture(uShadowMap, vec3(s.xy + vec2(.6, .6) * texel, ref)));
}`;
  var SHADOW_UNIFORMS = ["uShadowMap", "uShadowCentre", "uShadowRight", "uShadowUp", "uShadowForward", "uShadowOn"];
  var PLACE_GLSL = `vec3 place(vec3 a) { return vec3(a.xy, uLevelZ + a.z - dot(a.xy, a.xy) / ${(2 * moonRadius).toFixed(1)}); }`;
  var shadowVertexSource = `#version 300 es
precision highp float;
uniform float uLevelZ;
uniform vec3 uShadowCentre, uShadowRight, uShadowUp, uShadowForward;
layout(location = 0) in vec3 aPos;
${PLACE_GLSL}
void main() {
  vec3 q = place(aPos) - uShadowCentre;
  gl_Position = vec4(dot(q, uShadowRight) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowUp) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowForward) / ${SHADOW_DEPTH.toFixed(1)}, 1.);
}`;
  var shadowFragmentSource = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() { fragColor = vec4(1.); }`;
  var vertexSource10 = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aKind;
layout(location = 3) in vec3 aGnosis;
out vec3 vPos;
out vec3 vNormal;
out vec3 vGnosis;
out vec3 vWorld;
flat out float vKind;
${PROJECTION_GLSL}
${PLACE_GLSL}
void main() {
  // On the city floor (its level relative to the eye, falling away with the moon's curve).
  vec3 p = place(aPos);
  vPos = p;
  vNormal = aNormal;
  vKind = aKind;
  vGnosis = aGnosis;
  vWorld = aPos;
  float w = paniniDepth(p);
  gl_Position = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM4.toFixed(4)}, w);
}`;
  var fragmentSource10 = `#version 300 es
precision highp float;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight;
uniform float uGnosis, uWake, uSeconds, uSilverFront;
uniform vec2 uVortexFlare;
uniform vec4 uConfluence, uSpire;
in vec3 vPos;
in vec3 vNormal;
in vec3 vGnosis;
in vec3 vWorld;
flat in float vKind;
out vec4 fragColor;
${SHADOW_GLSL}
${GNOSIS_GLSL}
float windowHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
// Gnosis in the academy (gl/gnosis.js): vGnosis = (part, how far along its climb, which confluence or spire);
// parts 1 a confluence's gold, 2 its piers, 3 a spire's helix, 4 its crown, 5 a building the silver wakes (its
// "along" the silver's arrival in km; sim/city.js GNOSIS_PART). \`windows\`, \`lamps\`: the walls' and the roof's
// warm glow, \`crowned\`: a rosette core's or tower's gold crown.
vec3 gnosisLight(float windows, float lamps, bool crowned, bool roof) {
  float part = floor(vGnosis.x + .5);
  if (part < .5) return vec3(0.);
  int index = int(vGnosis.z + .5);
  float coord = vGnosis.y, level;
  // (A vortex still eating at dawn keeps flaring: the filigree in flight always reaches it. Everything else sleeps
  // with the gnosis.)
  if (part < 5.5 && uWake <= 0.) return vec3(0.);
  if (part > 5.5) {
    // A vortex's gold ribbons, flaring purple as it eats the filigree, the light running down them to the water.
    float flare = index == 0 ? uVortexFlare.x : uVortexFlare.y;
    if (flare <= 0.) return vec3(0.);
    float run = .6 + .4 * sin(6.2832 * (coord * 3. + uSeconds * .7));
    return gnosisColour(flare * run * (.6 + .5 * (1. - coord))) * uGnosis;
  }
  if (part > 4.5) {
    // Woken (2026-12-09; the user saw only a uniform grey, the sheen then on every stepped building's top): seen from
    // above, its light is a warm glow on its roof and walls (individual lights were a pixel wide and twinkled);
    // only the true crowns (rosette cores', towers') catch the silver.
    float woken = smoothstep(coord, coord + ${WAKE_SPAN.toFixed(3)}, uSilverFront);
    if (woken <= 0.) return vec3(0.);
    vec3 warm = vec3(1., .7, .36);
    vec3 light = crowned ? silverColour(.55) : roof ? warm * lamps : warm * windows * .85;
    // A brief silver flush as it wakes.
    float flush = (woken - .35) / .2;
    light += silverColour(.5) * exp(-flush * flush) * .6;
    return light * woken * uGnosis * smoothstep(.8, 1., uWake);
  }
  if (part < 2.5) {
    // A confluence: the light rising from the crossing up the piers, through the gold tiers to the needle.
    level = climb(coord, uConfluence[index] * 1.12, .05) * (.8 + .2 * sin(6.2832 * (coord * 4. - uSeconds * .3)));
    if (part > 1.5) level *= .35;
  } else {
    float sp = uSpire[index];
    if (part < 3.5) {
      // The helix: climbing its flanges, streaming upward once lit.
      float up = clamp((sp - ${SPIRE_SLUICE.toFixed(3)}) / ${(SPIRE_CLIMB - SPIRE_SLUICE).toFixed(3)}, 0., 1.);
      level = climb(coord, up * 1.08, .04) * (.72 + .28 * sin(6.2832 * (coord * 9. - uSeconds * .35)));
    } else {
      // The crown: blooming outward along its petals from the heart, flaring as it opens.
      float bloom = clamp((sp - ${SPIRE_CLIMB.toFixed(3)}) / ${(1 - SPIRE_CLIMB).toFixed(3)}, 0., 1.);
      float flare = 1. + .6 * exp(-(bloom - .85) * (bloom - .85) / .015);
      level = climb(coord, bloom * 1.15, .12) * flare * (.85 + .15 * sin(uSeconds * .7 + float(index)));
    }
  }
  return gnosisColour(level) * uGnosis * smoothstep(.8, 1., uWake);
}
void main() {
  vec3 n = normalize(vNormal);
  // kind (0 spire, 1 obelisk, 2 rosette core, 3 petal, 4 tower, 5 gold spiral, 6 confluence) + 10\xB7tone + 100 on a crown (sim/city.js academyMesh).
  float crown = step(99.5, vKind);
  float rest = vKind - 100. * crown;
  float tone = floor(rest / 10. + .01);
  float kind = rest - 10. * tone;
  bool roof = n.z > .5;
  // Deco materials: obsidian spires, bronze obelisks, dark stone walls; roofs glazed lapis, verdigris or ivory by the
  // tessellation's three colours; gold crowns and landmark tops.
  vec3 wall = kind < .5 ? vec3(.055, .055, .07) : kind < 1.5 ? vec3(.36, .24, .13) : kind > 5.5 ? vec3(.12, .1, .16) : kind > 3.5 ? vec3(.3, .25, .33) : vec3(.2, .18, .22) * (1. + .08 * tone);
  vec3 glaze = tone < .5 ? vec3(.15, .26, .62) : tone < 1.5 ? vec3(.24, .55, .47) : vec3(.9, .86, .75);
  if (kind > 2.5 && kind < 3.5) glaze *= .85;
  vec3 gold = vec3(.85, .66, .3);
  float golden = max(max(crown, roof && kind < 1.5 ? 1. : 0.), kind > 4.5 && kind < 5.5 ? 1. : 0.);
  vec3 albedo = golden > .5 ? gold : roof ? glaze : wall;
  float sunUp = smoothstep(-.03, .05, uSun.z);
  float shade = sunShadow(vPos, n);
  float diffuse = max(0., dot(n, uSun)) * sunUp * shade;
  // Walls see less of the sky than roofs.
  float sky = n.z > .5 ? 1. : .72;
  float depth = length(vPos);
  float skylight = .24 * uDay * smoothstep(18., 82., depth) + uFarSkylight;
  float light = .14 + .38 * uDay * sky + .46 * uDay * diffuse + skylight;
  float haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  vec3 col = albedo * light;
  // Polish: obsidian mirrors the sky a little; gold and glaze catch the sun.
  vec3 toEye = -normalize(vPos);
  float glint = pow(max(0., dot(reflect(-uSun, n), toEye)), golden > .5 ? 12. : 40.) * sunUp * uDay * shade;
  col += (golden > .5 ? gold * 1.2 : vec3(.5)) * glint * (golden > .5 ? .8 : (roof ? .25 : (kind < .5 ? .5 : .1)));
  if (kind < .5 && !roof) col += uSkyColor * .18 * uDay;
  // Roof lights: a warm glow (the user: individual points were a pixel wide and twinkled; "the 'warm glow' DOES look
  // good"), varied gently over about 40 m so the roofs aren't uniform: far too coarse to alias at any zoom.
  vec2 lampCell = vWorld.xy / .04;
  vec2 li = floor(lampCell), lf = fract(lampCell);
  lf = lf * lf * (3. - 2. * lf);
  float vary = mix(mix(windowHash(li), windowHash(li + vec2(1., 0.)), lf.x), mix(windowHash(li + vec2(0., 1.)), windowHash(li + vec2(1., 1.)), lf.x), lf.y);
  float lamps = .053 * (.6 + .8 * vary);
  // The walls glow likewise, above the ground storey (individual windows would be under a pixel from here).
  float windows = .15 * (.6 + .8 * vary) * smoothstep(.003, .005, vWorld.z);
  // The true crowns: a rosette core's or a tower's top step.
  bool crowned = crown > .5 && (abs(kind - 2.) < .5 || abs(kind - 4.) < .5);
  // Gnosis is light of its own: over the lit colour, dimmed (not tinted) by the haze.
  fragColor = vec4(mix(col, uSkyColor + uLowColor * .35, haze) + gnosisLight(windows, lamps, crowned, roof) * (1. - haze * .6), 1.);
}`;
  var UNIFORMS2 = [
    "uForward",
    "uRight",
    "uUp",
    "uPlane",
    "uAspect",
    "uPanini",
    "uLevelZ",
    "uSun",
    "uSkyColor",
    "uLowColor",
    "uDay",
    "uFarSkylight",
    "uGnosis",
    "uWake",
    "uSeconds",
    "uConfluence",
    "uSpire",
    "uSilverFront",
    "uVortexFlare",
    ...SHADOW_UNIFORMS
  ];
  function lightFrame(sun, centre) {
    const forward = [-sun[0], -sun[1], -sun[2]];
    const up0 = Math.abs(forward[2]) > 0.999 ? [0, 1, 0] : [0, 0, 1];
    const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit2 = (v) => {
      const l = Math.hypot(...v);
      return v.map((x) => x / l);
    };
    const right = unit2(cross3(forward, up0)), up = cross3(right, forward);
    return { centre, right, up, forward };
  }
  function createAcademy(gl, key = "near") {
    const built = [];
    try {
      return buildAcademy(gl, key, built);
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }
  function buildAcademy(gl, key, built) {
    const prog = program(gl, vertexSource10, fragmentSource10);
    built.push(() => gl.deleteProgram(prog));
    const U = Object.fromEntries(UNIFORMS2.map((name) => [name, gl.getUniformLocation(prog, name)]));
    const shadowProg = program(gl, shadowVertexSource, shadowFragmentSource);
    built.push(() => gl.deleteProgram(shadowProg));
    const SU = Object.fromEntries(["uLevelZ", "uShadowCentre", "uShadowRight", "uShadowUp", "uShadowForward"].map((name) => [name, gl.getUniformLocation(shadowProg, name)]));
    const shadowMap = gl.createTexture();
    built.push(() => gl.deleteTexture(shadowMap));
    gl.bindTexture(gl.TEXTURE_2D, shadowMap);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindTexture(gl.TEXTURE_2D, null);
    const shadowBuffer = gl.createFramebuffer();
    built.push(() => gl.deleteFramebuffer(shadowBuffer));
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const circle = cityCircle(key);
    let light = null, lightKey = "", shadowOn = false;
    const vao = gl.createVertexArray();
    built.push(() => gl.deleteVertexArray(vao));
    const buffers = [];
    let count = 0;
    const ensureMesh = () => {
      if (count)
        return;
      const mesh = academyMesh(key);
      gl.bindVertexArray(vao);
      const attribute = (location2, data, size) => {
        const buffer = gl.createBuffer();
        buffers.push(buffer);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(location2);
        gl.vertexAttribPointer(location2, size, gl.FLOAT, false, 0, 0);
      };
      attribute(0, mesh.positions, 3);
      attribute(1, mesh.normals, 3);
      attribute(2, mesh.kinds, 1);
      attribute(3, mesh.gnosis, 3);
      const indexBuffer = gl.createBuffer();
      buffers.push(indexBuffer);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      count = mesh.indices.length;
    };
    const bindShadow = (glx, V, unit2) => {
      glx.activeTexture(glx.TEXTURE0 + unit2);
      glx.bindTexture(glx.TEXTURE_2D, shadowMap);
      glx.uniform1i(V.uShadowMap, unit2);
      glx.uniform1f(V.uShadowOn, shadowOn && light ? 1 : 0);
      if (light) {
        glx.uniform3fv(V.uShadowCentre, light.centre);
        glx.uniform3fv(V.uShadowRight, light.right);
        glx.uniform3fv(V.uShadowUp, light.up);
        glx.uniform3fv(V.uShadowForward, light.forward);
      }
    };
    return {
      bindShadow,
      prepare(frame, { site, width, height, eye }) {
        if (site !== key || eye === void 0)
          return;
        ensureMesh();
        shadowOn = frame.sun[2] > 0.02;
        if (!shadowOn)
          return;
        const levelZ = eye.level - eye.height;
        const lk = frame.sun.map((v) => v.toFixed(4)).join() + levelZ.toFixed(5);
        if (lk === lightKey)
          return;
        lightKey = lk;
        light = lightFrame(frame.sun, [circle.east, circle.north, levelZ - (circle.east ** 2 + circle.north ** 2) / (2 * moonRadius)]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
        gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.BLEND);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(2, 4);
        gl.useProgram(shadowProg);
        gl.uniform1f(SU.uLevelZ, levelZ);
        gl.uniform3fv(SU.uShadowCentre, light.centre);
        gl.uniform3fv(SU.uShadowRight, light.right);
        gl.uniform3fv(SU.uShadowUp, light.up);
        gl.uniform3fv(SU.uShadowForward, light.forward);
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(null);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, width, height);
      },
      draw(frame, { site, width, height, eye, seconds = 0, drain = null }) {
        var _a2, _b2;
        if (site !== key || eye === void 0)
          return;
        ensureMesh();
        gl.useProgram(prog);
        bindShadow(gl, U, 1);
        gl.bindVertexArray(vao);
        gl.uniform3fv(U.uForward, frame.forward);
        gl.uniform3fv(U.uRight, frame.right);
        gl.uniform3fv(U.uUp, frame.up);
        gl.uniform1f(U.uPlane, frame.plane);
        gl.uniform1f(U.uAspect, width / height);
        gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
        gl.uniform1f(U.uLevelZ, eye.level - eye.height);
        gl.uniform3fv(U.uSun, frame.sun);
        gl.uniform3fv(U.uSkyColor, frame.skyColor);
        gl.uniform3fv(U.uLowColor, frame.lowColor);
        gl.uniform1f(U.uDay, frame.day);
        gl.uniform1f(U.uFarSkylight, frame.farSkylight);
        const night = gnosisState(frame);
        gl.uniform1f(U.uGnosis, night.brightness);
        gl.uniform1f(U.uWake, night.wake);
        gl.uniform1f(U.uSeconds, seconds);
        gl.uniform4fv(U.uConfluence, night.confluence);
        gl.uniform4fv(U.uSpire, night.spire);
        gl.uniform1f(U.uSilverFront, night.silverFront);
        gl.uniform2fv(U.uVortexFlare, (_b2 = drain == null ? void 0 : drain.flare) != null ? _b2 : [0, 0]);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.disable(gl.BLEND);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(null);
      },
      destroy() {
        gl.deleteFramebuffer(shadowBuffer);
        gl.deleteTexture(shadowMap);
        gl.deleteProgram(shadowProg);
        for (const buffer of buffers)
          gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
      }
    };
  }

  // js/oikoumene/sim/filigree.js
  var deg2 = Math.PI / 180;
  var seedCentres2 = [0, 1, 2, 3, 4, 5].map((i) => [SEED_R * Math.cos((30 + 60 * i) * deg2), SEED_R * Math.sin((30 + 60 * i) * deg2)]);
  var FILIGREE_CIRCLES = [[0, 0, SEED_R], ...seedCentres2.map(([x, y]) => [x, y, SEED_R]), [0, 0, 2 * SEED_R], [0, 0, OUTER_R]];
  var FILIGREE_CROWNS = SPIRE_SEEDS.map((i) => seedCentres2[i]);
  var FILIGREE_VORTICES = [seedCentres2[0], seedCentres2[3]];
  var FILIGREE = {
    target: 30,
    perPulse: 5,
    interval: 10,
    speed: 0.2,
    fade: 18,
    lastCallFade: 4,
    spread: 1,
    range: 30,
    wander: 1,
    loop: 1,
    tempo: 0.1,
    cycles: 2,
    ratio: 1,
    glyph: [0, 0.21, 0],
    rail: 1,
    hunger: 0.25,
    orbit: 0.3,
    wanderlust: 0.7,
    youth: 5,
    dawn: 0.45,
    layers: 4,
    ringSize: 1.16,
    seals: true
  };
  var CROWN_Z = 0.8;
  var FILIGREE_TOLERANCE = 8e-4;
  var FILIGREE_MAX_POINTS = 8192;
  var filigreeNightSeed = (time) => Math.floor(time - 0.5);
  function seededRandom2(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function simplifyIndices(points, stride, tol) {
    const n3 = points.length / stride;
    const keep = new Uint8Array(n3);
    keep[0] = 1;
    keep[n3 - 1] = 1;
    const stack = [[0, n3 - 1]];
    while (stack.length) {
      const [i0, i1] = stack.pop();
      if (i1 <= i0 + 1)
        continue;
      const ax = points[i0 * stride], ay = points[i0 * stride + 1], dx = points[i1 * stride] - ax, dy = points[i1 * stride + 1] - ay;
      const l = Math.hypot(dx, dy);
      let worst = -1, wi = -1;
      for (let i = i0 + 1; i < i1; i++) {
        const ex = points[i * stride] - ax, ey = points[i * stride + 1] - ay;
        const d = l > 1e-9 ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey);
        if (d > worst) {
          worst = d;
          wi = i;
        }
      }
      if (worst > tol) {
        keep[wi] = 1;
        stack.push([i0, wi], [wi, i1]);
      }
    }
    const out = [];
    for (let i = 0; i < n3; i++)
      if (keep[i])
        out.push(i);
    return out;
  }
  function pulsePlan(inFlight, settings = FILIGREE, jitter = 0.5) {
    const fill = inFlight / settings.target;
    const count = Math.max(0, Math.min(settings.perPulse, Math.round(settings.perPulse * (1.15 - fill))));
    const wait = settings.interval * (0.2 + 0.8 * Math.min(2.5, fill) ** 1.5) * (0.8 + 0.4 * jitter);
    return { count, wait };
  }
  function bloomRings(seed, settings = FILIGREE) {
    const r = seededRandom2(Math.imul(seed, 2246822519) ^ 1540483477);
    const rings = [];
    const ring = (crown, fn, z) => {
      const pts = [];
      const n3 = Math.ceil(2 * Math.PI / 4e-3);
      for (let i = 0; i <= n3; i++) {
        const [x, y] = fn(2 * Math.PI * i / n3);
        pts.push(x, y, z, 0);
      }
      const all = new Float32Array(pts), keep = simplifyIndices(all, 4, FILIGREE_TOLERANCE);
      const points = new Float32Array(keep.length * 4);
      keep.forEach((k, j) => points.set(all.subarray(k * 4, k * 4 + 4), j * 4));
      rings.push({ crown, points });
    };
    FILIGREE_CROWNS.forEach(([sx, sy], crown) => {
      for (let l = 0; l < settings.layers; l++) {
        const R1 = (0.12 + 0.5 * settings.ringSize) * (1 - 0.2 * l), k = [5, 6, 7, 8, 9, 11, 12, 13][Math.floor(r() * 8)];
        const d = R1 * (0.25 + 0.5 * r()), sign = l % 2 ? 1 : -1, turn = r() * 2 * Math.PI, q = R1 / k * (k + sign);
        const z = CROWN_Z + 0.012 * l;
        ring(crown, (t) => {
          const u = t + turn;
          return [sx + q * Math.cos(u) - sign * d * Math.cos((k + sign) * u), sy + q * Math.sin(u) - d * Math.sin((k + sign) * u)];
        }, z);
        if (l === 0 && settings.seals)
          for (const rr of [R1 * 1.08 + d, R1 * 1.13 + d])
            ring(crown, (t) => [sx + rr * Math.cos(t), sy + rr * Math.sin(t)], z);
      }
    });
    return rings;
  }

  // js/oikoumene/gl/filigree.js
  var MAX_STRANDS = 96;
  var MAX_RINGS = 32;
  var WIDTH_KM = 5e-3;
  var MIN_PX = 1.3;
  var RING_WIDTH_KM = 8e-3;
  var RING_REST = 0.6;
  var RING_FLARE = 1.8;
  var NEAR_KM5 = 1;
  var TRACE_TIMEOUT = 30;
  var SUMMON_AHEAD = 1;
  var DRAIN_S = 6;
  var FLARE_FADE = 1.2;
  var MAX_DROPS = 16;
  var HEART_FADE = 8e-3;
  var HEART_REST = 0.3;
  var HEAD_PX = 9;
  var AGE_STOPS = [[0, 275, 100, 62], [0.5, 222, 92, 66], [1, 228, 30, 86]];
  var hslToRgb = (h, s, l) => {
    s /= 100;
    l /= 100;
    const k = (n3) => (n3 + h / 30) % 12, a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map((n3) => l - a * Math.max(-1, Math.min(k(n3) - 3, Math.min(9 - k(n3), 1))));
  };
  var AGE_RGB = AGE_STOPS.map(([t, h, s, l]) => [t, ...hslToRgb(h, s, l)]);
  var f3 = (v) => v.toFixed(4);
  var vertexSource11 = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
uniform vec2 uCentre, uResolution;
uniform float uAge, uTravel, uFade, uWidthKm;
// Since last call (s; negative before it): from then on every trail fades over uCallFade.
uniform float uCallAge, uCallFade;
// A bloom ring: scaled about its crown as the crown blooms (uBloom 0\u20131, which also fades it in), flaring with each
// pulse (uBoost). Strands draw with uBloom 1, uBoost 1.
uniform vec2 uBloomCentre;
uniform float uBloom, uBoost;
layout(location = 0) in vec4 aA;
layout(location = 1) in vec4 aB;
out float vAlpha;
out float vSide;
out float vLife;
out float vPx;
out float vDepth;
${PROJECTION_GLSL}
vec3 place(vec4 p) {
  vec2 q = p.xy + uCentre;
  return vec3(q, uLevelZ + p.z - dot(q, q) / ${(2 * moonRadius).toFixed(1)});
}
vec4 project(vec3 p) {
  float w = paniniDepth(p);
  return vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM5.toFixed(4)}, w);
}
void main() {
  // The quad's corner: 0, 1 at A; 2, 3 at B; even on one side, odd on the other.
  bool atB = gl_VertexID >= 2;
  float side = (gl_VertexID & 1) == 0 ? -1. : 1.;
  vec4 ra = vec4(uBloomCentre + (aA.xy - uBloomCentre) * uBloom, aA.zw), rb = vec4(uBloomCentre + (aB.xy - uBloomCentre) * uBloom, aB.zw);
  vec3 pa = place(ra), pb = place(rb);
  vec4 ca = project(pa), cb = project(pb);
  if (ca.w <= ${NEAR_KM5.toFixed(4)} || cb.w <= ${NEAR_KM5.toFixed(4)}) {
    gl_Position = vec4(2., 2., 2., 1.); vAlpha = 0.; vSide = 0.; vLife = 0.; vPx = 1.; vDepth = 0.; return;
  }
  vec2 sa = ca.xy / ca.w * uResolution * .5, sb = cb.xy / cb.w * uResolution * .5;
  vec2 d = sb - sa;
  float l = length(d);
  vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0., 1.);
  vec4 c = atB ? cb : ca;
  // Its true width on screen, and the least it is drawn at (dimmed to match when thinner).
  float px = uWidthKm / c.w * uResolution.y * .5 / uPlane;
  float drawn = max(px, ${MIN_PX.toFixed(2)});
  // Half-width with room for the soft halo (the core is the middle third).
  float halfWidth = drawn * 1.5;
  c.xy += n * side * halfWidth / (uResolution * .5) * c.w;
  gl_Position = c;
  // Fade by the time since the head passed this point; nothing ahead of the head.
  float t = atB ? aB.w : aA.w;
  float age = uAge - t;
  vAlpha = age < 0. ? 0. : pow(max(0., 1. - age / uFade), 1.5) * min(1., px / ${MIN_PX.toFixed(2)}) * uBloom * uBoost;
  // After last call: faded fast from when the call came, or from when the head passed, whichever is later.
  if (uCallAge >= 0. && age >= 0.) vAlpha *= pow(max(0., 1. - min(age, uCallAge) / uCallFade), 1.5);
  vSide = side;
  vLife = t / max(uTravel, 1e-3);
  vPx = drawn;
  vDepth = length(atB ? pb : pa);
}`;
  var fragmentSource11 = `#version 300 es
precision highp float;
uniform float uGlow, uDay;
in float vAlpha;
in float vSide;
in float vLife;
in float vPx;
in float vDepth;
out vec4 fragColor;
vec3 ageColour(float t) {
  t = clamp(t, 0., 1.);
  vec3 a = vec3(${AGE_RGB[0].slice(1).map(f3).join(", ")}), b = vec3(${AGE_RGB[1].slice(1).map(f3).join(", ")}), c = vec3(${AGE_RGB[2].slice(1).map(f3).join(", ")});
  return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.);
}
void main() {
  if (vAlpha <= 0.) discard;
  // Across the ribbon: a crisp core (a third of the width, its edges softened over a pixel) and a soft halo.
  float v = abs(vSide) * 1.5;
  float aa = .75 / vPx;
  float core = 1. - smoothstep(.5 - aa, .5 + aa, v);
  float halo = exp(-v * v * 4.) * .3;
  float haze = (1. - exp(-vDepth * .009)) * (.24 + .32 * uDay);
  fragColor = vec4(ageColour(vLife) * (core + halo) * vAlpha * uGlow * (1. - haze * .6), 1.);
}`;
  var UNIFORMS3 = [
    "uForward",
    "uRight",
    "uUp",
    "uPlane",
    "uAspect",
    "uPanini",
    "uLevelZ",
    "uCentre",
    "uResolution",
    "uAge",
    "uTravel",
    "uFade",
    "uGlow",
    "uDay",
    "uBloomCentre",
    "uBloom",
    "uBoost",
    "uCallAge",
    "uCallFade",
    "uWidthKm"
  ];
  var headVertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
uniform vec2 uCentre, uResolution;
layout(location = 0) in vec4 aHead;
out vec2 vCorner;
out float vLife;
out float vDepth;
out float vFlicker;
${PROJECTION_GLSL}
void main() {
  vec2 q = aHead.xy + uCentre;
  vec3 p = vec3(q, uLevelZ + aHead.z - dot(q, q) / ${(2 * moonRadius).toFixed(1)});
  float w = paniniDepth(p);
  if (w <= ${NEAR_KM5.toFixed(4)}) { gl_Position = vec4(2., 2., 2., 1.); vCorner = vec2(0.); vLife = 0.; vDepth = 0.; vFlicker = 0.; return; }
  vCorner = vec2((gl_VertexID & 1) == 0 ? -1. : 1., gl_VertexID >= 2 ? 1. : -1.);
  vec4 c = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM5.toFixed(4)}, w);
  c.xy += vCorner * ${(HEAD_PX / 2).toFixed(1)} / (uResolution * .5) * c.w;
  gl_Position = c;
  // w packs the spark's id (whole part, for a steady flicker phase) and its life 0\u20131 (the fraction).
  vLife = fract(aHead.w) / .999;
  vDepth = length(p);
  vFlicker = floor(aHead.w);
}`;
  var headFragmentSource = `#version 300 es
precision highp float;
uniform float uGlow, uDay, uSeconds;
in vec2 vCorner;
in float vLife;
in float vDepth;
in float vFlicker;
out vec4 fragColor;
vec3 ageColour(float t) {
  t = clamp(t, 0., 1.);
  vec3 a = vec3(${AGE_RGB[0].slice(1).map(f3).join(", ")}), b = vec3(${AGE_RGB[1].slice(1).map(f3).join(", ")}), c = vec3(${AGE_RGB[2].slice(1).map(f3).join(", ")});
  return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.);
}
void main() {
  float r = length(vCorner);
  if (r >= 1.) discard;
  // A hot core and a soft glow, flickering a little, each head on its own phase.
  float flicker = .82 + .18 * sin(uSeconds * 9. + vFlicker * 2.4) * sin(uSeconds * 5.3 + vFlicker * 1.7);
  float light = (exp(-r * r * 14.) * 1.6 + exp(-r * r * 3.5) * .45) * flicker;
  float haze = (1. - exp(-vDepth * .009)) * (.24 + .32 * uDay);
  vec3 col = mix(ageColour(vLife), vec3(1.), .25 * exp(-r * r * 30.));
  fragColor = vec4(col * light * uGlow * (1. - haze * .6), 1.);
}`;
  var HEAD_UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uLevelZ", "uCentre", "uResolution", "uGlow", "uDay", "uSeconds"];
  function createFiligree(gl, options = {}) {
    const built = [];
    try {
      return buildFiligree(gl, options, built);
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }
  function buildFiligree(gl, { trace, key = "near", settings = FILIGREE } = {}, built) {
    const prog = program(gl, vertexSource11, fragmentSource11);
    built.push(() => gl.deleteProgram(prog));
    const U = Object.fromEntries(UNIFORMS3.map((name) => [name, gl.getUniformLocation(prog, name)]));
    const headProg = program(gl, headVertexSource, headFragmentSource);
    built.push(() => gl.deleteProgram(headProg));
    const HU = Object.fromEntries(HEAD_UNIFORMS.map((name) => [name, gl.getUniformLocation(headProg, name)]));
    const headBuffer = gl.createBuffer();
    built.push(() => gl.deleteBuffer(headBuffer));
    gl.bindBuffer(gl.ARRAY_BUFFER, headBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_STRANDS * 16, gl.DYNAMIC_DRAW);
    const headVao = gl.createVertexArray();
    built.push(() => gl.deleteVertexArray(headVao));
    gl.bindVertexArray(headVao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    const heads = new Float32Array(MAX_STRANDS * 4);
    const buffer = gl.createBuffer();
    built.push(() => gl.deleteBuffer(buffer));
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, (MAX_STRANDS + MAX_RINGS) * FILIGREE_MAX_POINTS * 16, gl.DYNAMIC_DRAW);
    const vao = gl.createVertexArray();
    built.push(() => gl.deleteVertexArray(vao));
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribDivisor(0, 1);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);
    const circle = cityCircle(key);
    const slots = new Array(MAX_STRANDS).fill(null);
    const pending = /* @__PURE__ */ new Map();
    let nextId = 1, seed = null, now2 = 0;
    const nextPulse = [Infinity, Infinity, Infinity, Infinity];
    const pulses = [0, 0, 0, 0];
    let open = [false, false, false, false], lastCall = false;
    let arrivals = [], heartCharge = 0, fed = false, lastCallAt = null, lastUpdate = null;
    let rings = [];
    const pulsedAt = [-Infinity, -Infinity, -Infinity, -Infinity];
    const setRings = (s) => {
      rings = bloomRings(s, settings).slice(0, MAX_RINGS).map(({ crown, points }, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, (MAX_STRANDS + i) * FILIGREE_MAX_POINTS * 16, points);
        return { crown, count: points.length / 4 };
      });
    };
    const inFlight = () => slots.reduce((n3, s) => n3 + (s && now2 - s.born < s.travel ? 1 : 0), 0);
    const ask = (spec, slot = null) => {
      const id = nextId++;
      pending.set(id, { spec, asked: now2, slot });
      trace(__spreadValues({ id, seed }, spec));
    };
    const clear = () => {
      slots.fill(null);
      pending.clear();
      arrivals = [];
      heartCharge = 0;
      fed = false;
      lastCallAt = null;
    };
    function receive({ id, points, travel, end }) {
      const wait = pending.get(id);
      if (!wait)
        return;
      pending.delete(id);
      const count = points.length / 4;
      let slot = wait.slot;
      if (slot !== null && (!slots[slot] || slots[slot].id !== wait.spec.replaces))
        return;
      if (slot !== null && now2 - slots[slot].born > wait.spec.summonAt)
        return;
      if (slot === null) {
        slot = slots.indexOf(null);
        if (slot < 0) {
          let oldest = -Infinity;
          slots.forEach((s, i) => {
            const gone = now2 - s.born - s.travel;
            if (gone > oldest) {
              oldest = gone;
              slot = i;
            }
          });
        }
        slots[slot] = __spreadValues({ id, born: now2, travel, count, end }, wait.spec);
      } else {
        Object.assign(slots[slot], { travel, count, end, summoned: true });
      }
      slots[slot].points = points;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, slot * FILIGREE_MAX_POINTS * 16, points);
    }
    function update(frame, time) {
      const s = filigreeNightSeed(time);
      if (s !== seed) {
        seed = s;
        clear();
        lastCall = false;
        nextPulse.fill(Infinity);
        pulses.fill(0);
        setRings(s);
      }
      for (const [id, w] of pending)
        if (now2 - w.asked > TRACE_TIMEOUT)
          pending.delete(id);
      const night = gnosisState(frame);
      const wasOpen = open.some(Boolean);
      open = night.spire.map((v) => v >= 0.999 && night.wake > 0);
      if (open.some(Boolean)) {
        if (lastCall) {
          lastCall = false;
          lastCallAt = null;
          nextPulse.fill(Infinity);
        }
        let alive = inFlight() + [...pending.values()].filter((w) => w.slot === null).length;
        open.forEach((isOpen, crown) => {
          if (!isOpen) {
            nextPulse[crown] = Infinity;
            return;
          }
          if (nextPulse[crown] === Infinity)
            nextPulse[crown] = now2 + crown * 0.3;
          while (now2 >= nextPulse[crown]) {
            const { count, wait } = pulsePlan(alive, settings, Math.random());
            for (let index = 0; index < count; index++) {
              ask({ crown, pulse: pulses[crown], index, speed: settings.speed });
              alive++;
            }
            pulses[crown]++;
            if (count)
              pulsedAt[crown] = now2;
            nextPulse[crown] += wait;
          }
        });
      } else if (wasOpen && !lastCall) {
        lastCall = true;
        lastCallAt = now2;
        slots.forEach((st, slot) => {
          if (!st || st.summoned || now2 - st.born >= st.travel)
            return;
          ask({ crown: st.crown, pulse: st.pulse, index: st.index, speed: st.speed, summonAt: now2 - st.born + SUMMON_AHEAD, replaces: st.id }, slot);
        });
      }
      slots.forEach((st, i) => {
        if (!st)
          return;
        if (!st.eaten && now2 - st.born >= st.travel && st.end !== null && st.end !== void 0) {
          st.eaten = true;
          arrivals.push({ vortex: st.end, at: st.born + st.travel });
        }
        const life = lastCallAt === null ? settings.fade : Math.min(settings.fade, Math.max(0, lastCallAt - st.born - st.travel) + settings.lastCallFade);
        if (now2 - st.born > st.travel + life)
          slots[i] = null;
      });
      const dt = lastUpdate === null ? 0 : Math.max(0, now2 - lastUpdate);
      heartCharge *= Math.exp(-dt * HEART_FADE);
      for (const a of arrivals) {
        const reach = a.at + DRAIN_S;
        if (reach <= now2 && reach > now2 - dt) {
          heartCharge += 1;
          fed = true;
        }
      }
      lastUpdate = now2;
      arrivals = arrivals.filter((a) => now2 - a.at < DRAIN_S + 1 / FLARE_FADE * 6);
    }
    function drain() {
      const drops = [], flare = [0, 0];
      for (const a of arrivals) {
        const age = now2 - a.at;
        if (age < 0)
          continue;
        flare[a.vortex] += Math.exp(-age * FLARE_FADE);
        if (age < DRAIN_S) {
          const f5 = age / DRAIN_S;
          drops.push({ vortex: a.vortex, f: f5 ** 1.4, strength: 1 - 0.3 * f5 });
        }
      }
      const heart = Math.max(1 - Math.exp(-heartCharge * 0.6), fed ? HEART_REST : 0);
      return { drops: drops.slice(-MAX_DROPS), flare: flare.map((v) => Math.min(1.5, v)), heart };
    }
    return {
      receive,
      drain,
      draw(frame, { site, width, height, eye, seconds, time }) {
        var _a2, _b2;
        if (site !== key || eye === void 0) {
          if (slots.some(Boolean) || pending.size)
            clear();
          return;
        }
        now2 = seconds;
        update(frame, time);
        const night = gnosisState(frame);
        const glow = night.brightness;
        const bloomOf = (crown) => {
          const b = Math.max(0, Math.min(1, (night.spire[crown] - SPIRE_CLIMB) / (1 - SPIRE_CLIMB)));
          return b * b * (3 - 2 * b);
        };
        if (glow <= 0 || !slots.some(Boolean) && ![0, 1, 2, 3].some((c) => bloomOf(c) > 0))
          return;
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.uniform3fv(U.uForward, frame.forward);
        gl.uniform3fv(U.uRight, frame.right);
        gl.uniform3fv(U.uUp, frame.up);
        gl.uniform1f(U.uPlane, frame.plane);
        gl.uniform1f(U.uAspect, width / height);
        gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
        gl.uniform1f(U.uLevelZ, eye.level - eye.height);
        gl.uniform2f(U.uCentre, circle.east, circle.north);
        gl.uniform2f(U.uResolution, width, height);
        gl.uniform1f(U.uFade, settings.fade);
        gl.uniform1f(U.uGlow, glow);
        gl.uniform1f(U.uDay, frame.day);
        gl.uniform2f(U.uBloomCentre, 0, 0);
        gl.uniform1f(U.uBloom, 1);
        gl.uniform1f(U.uBoost, 1);
        gl.uniform1f(U.uCallAge, lastCallAt === null ? -1 : now2 - lastCallAt);
        gl.uniform1f(U.uCallFade, settings.lastCallFade);
        gl.uniform1f(U.uWidthKm, WIDTH_KM);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        slots.forEach((st, slot) => {
          if (!st || st.count < 2)
            return;
          const base = slot * FILIGREE_MAX_POINTS * 16;
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, base);
          gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, base + 16);
          gl.uniform1f(U.uAge, now2 - st.born);
          gl.uniform1f(U.uTravel, st.travel);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.count - 1);
        });
        gl.uniform1f(U.uAge, 0);
        gl.uniform1f(U.uTravel, 1);
        gl.uniform1f(U.uWidthKm, RING_WIDTH_KM);
        rings.forEach(({ crown, count }, i) => {
          const bloom = bloomOf(crown);
          if (bloom <= 0 || count < 2)
            return;
          const base = (MAX_STRANDS + i) * FILIGREE_MAX_POINTS * 16;
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, base);
          gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, base + 16);
          gl.uniform2fv(U.uBloomCentre, FILIGREE_CROWNS[crown]);
          gl.uniform1f(U.uBloom, bloom);
          gl.uniform1f(U.uBoost, RING_REST * (1 + RING_FLARE * Math.exp(-(now2 - pulsedAt[crown]) * 2)));
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - 1);
        });
        let n3 = 0;
        slots.forEach((st) => {
          if (!st || !st.points)
            return;
          const age = now2 - st.born, pts = st.points, count = pts.length / 4;
          if (age <= 0 || age >= st.travel)
            return;
          let lo = 0, hi = count - 1;
          while (hi - lo > 1) {
            const m = lo + hi >> 1;
            if (pts[m * 4 + 3] <= age)
              lo = m;
            else
              hi = m;
          }
          const t0 = pts[lo * 4 + 3], t1 = pts[hi * 4 + 3], k = Math.min(1, Math.max(0, (age - t0) / (t1 - t0 || 1)));
          for (let c = 0; c < 3; c++)
            heads[n3 * 4 + c] = pts[lo * 4 + c] + (pts[hi * 4 + c] - pts[lo * 4 + c]) * k;
          heads[n3 * 4 + 3] = st.id % 997 + Math.min(1, age / st.travel) * 0.999;
          n3++;
        });
        if (n3) {
          gl.useProgram(headProg);
          gl.bindVertexArray(headVao);
          gl.bindBuffer(gl.ARRAY_BUFFER, headBuffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, heads.subarray(0, n3 * 4));
          gl.uniform3fv(HU.uForward, frame.forward);
          gl.uniform3fv(HU.uRight, frame.right);
          gl.uniform3fv(HU.uUp, frame.up);
          gl.uniform1f(HU.uPlane, frame.plane);
          gl.uniform1f(HU.uAspect, width / height);
          gl.uniform1f(HU.uPanini, (_b2 = frame.panini) != null ? _b2 : 0);
          gl.uniform1f(HU.uLevelZ, eye.level - eye.height);
          gl.uniform2f(HU.uCentre, circle.east, circle.north);
          gl.uniform2f(HU.uResolution, width, height);
          gl.uniform1f(HU.uGlow, glow);
          gl.uniform1f(HU.uDay, frame.day);
          gl.uniform1f(HU.uSeconds, now2);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n3);
        }
        gl.depthMask(true);
        gl.disable(gl.DEPTH_TEST);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(null);
      },
      destroy() {
        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
        gl.deleteBuffer(headBuffer);
        gl.deleteVertexArray(headVao);
        gl.deleteProgram(headProg);
      }
    };
  }

  // js/oikoumene/gl/city-floor.js
  var BENDS = FILIGREE_VORTICES;
  var LENSES = cityLenses();
  var LENS_RIM_SLOPE = 0.95;
  var LENS_MIRROR = 0.34;
  var LENS_GIANT = [0.93, 0.8, 0.62];
  var LENS_GIANT_NIGHT = 0.025;
  var f4 = (v) => v.toFixed(4);
  var IRIS_RATIO = IRIS_FRACTION / PUPIL_FRACTION;
  var WELL_LENS = 0.3;
  var WELL_POOL = 0.8;
  var WELL_STAGGER = 0.2;
  var RIPPLE_RINGS = 2.2;
  var RIPPLE_SPEED = 0.16;
  var LAP_REACH = 1.1;
  var NET_PULSE = 0.42;
  var NET_PULSE_SPEED = 0.022;
  var vertexSource12 = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
layout(location = 0) in vec3 aPos;
out vec3 vPos;
${PROJECTION_GLSL}
void main() {
  // The city's level relative to the eye, falling away with the moon's curve.
  vec3 p = vec3(aPos.xy, uLevelZ - dot(aPos.xy, aPos.xy) / ${(2 * moonRadius).toFixed(1)});
  vPos = p;
  float w = paniniDepth(p);
  gl_Position = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w * .5, w);
}`;
  var fragmentSource12 = `#version 300 es
precision highp float;
uniform sampler2D uFloor;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform vec2 uCentre;
uniform float uRadius, uDay, uFarSkylight;
uniform vec3 uGiant;
uniform float uGiantSize;
uniform int uOne;
uniform vec3 uLenses[${LENSES.length}];
uniform float uGnosis, uWake, uSeconds;
uniform sampler2D uNetMask, uNetDistance;
uniform float uNetOn, uNetScale, uNetFront;
uniform vec4 uSpire;
uniform float uSilverFront, uSilverScale;
// The drain (gl/filigree.js): drops in the river's middle leg (xy where they are, z strength), the two bend pools and
// the heart (eye frame), each vortex's flare and the heart's glow.
uniform vec3 uDrops[${MAX_DROPS}];
uniform vec2 uBendA, uBendB, uHeartAt, uVortexFlare;
uniform float uHeart;
in vec3 vPos;
out vec4 fragColor;
${SHADOW_GLSL}
// What a lens mirrors in direction R: the sky (paler low down, the ground's dark below the horizon), the giant lit by
// the sun with its phase, and the sun's glint.
// \`soft\`: the change in R's direction across a pixel (radians), to smooth the giant's limb.
vec3 lensReflection(vec3 R, float soft) {
  vec3 sky = mix(uSkyColor + uLowColor * .45, uSkyColor * .8, smoothstep(0., .55, R.z));
  sky = mix(sky, uLowColor * .12 + vec3(.01), smoothstep(.02, -.08, R.z));
  float gc = dot(R, uGiant);
  float limb = sqrt(1. - uGiantSize * uGiantSize);
  float w = uGiantSize * soft + 1e-4;
  float onGiant = smoothstep(limb - w, limb + w, gc);
  if (onGiant > 0.) {
    // The point on the giant's sphere this ray meets, and its light.
    vec3 q = (R - uGiant * gc) / uGiantSize;
    float qq = min(1., dot(q, q));
    vec3 N = q - uGiant * sqrt(1. - qq);
    float lit = smoothstep(-.04, .18, dot(N, uSun));
    // A hint of its bands, across its disc as the lens sees it.
    float band = .9 + .1 * sin(q.z * 19.);
    vec3 giant = vec3(${LENS_GIANT.map(f4).join(", ")}) * band * (${f4(LENS_GIANT_NIGHT)} + lit * (.75 + .25 * qq));
    sky = mix(sky, giant, onGiant);
  }
  float sunUp = smoothstep(-.02, .03, uSun.z);
  return sky + vec3(1., .96, .88) * sunUp * (pow(max(0., dot(R, uSun)), 900.) * 40. + pow(max(0., dot(R, uSun)), 60.) * .5);
}
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p), u = fract(p);
  u = u * u * (3. - 2. * u);
  float a = mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), u.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), u.x), u.y);
  float b = mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), u.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), u.x), u.y);
  return mix(a, b, u.z);
}
// Noise round the circle at angle ang (r: its radius in noise cells, so the angular detail; no seam at \xB1\u03C0), along w.
float ring(float ang, float r, float w) { return noise3(vec3(cos(ang) * r, sin(ang) * r, w)); }
// Gnosis's colour for a level 0\u20131+: deep, then the bright purple, then hot at the top.
${GNOSIS_GLSL}
// The liquid in an iris pool: s the distance from the lens's centre in pupil radii, ang the angle round it,
// fine how much of the ripples' detail the pixel can show, k the lens's own phase.
float pool(float s, float ang, float fine, float k) {
  float t = uSeconds;
  // Wavering rings travelling outward from the lens, bent by a slow swirl.
  float warp = ring(ang, 1.2, k + t * .05) * 1.4;
  float rings = .5 + .5 * sin(6.2832 * (s * ${f4(RIPPLE_RINGS)} - t * ${f4(RIPPLE_SPEED * RIPPLE_RINGS)}) + warp * 3.);
  float churn = ring(ang, 1.6, k + s * 2. - t * .3) * ring(ang + 1., 3.2, s * 3.5 - t * .45 - k);
  float source = exp(-(s - 1.) * 1.1);
  float meniscus = smoothstep(${f4(IRIS_RATIO)} - .55, ${f4(IRIS_RATIO)} - .04, s);
  float breathe = .85 + .15 * sin(t * .5 + k * 1.7);
  return breathe * (.42 + .55 * source + .4 * meniscus + fine * (.22 * rings + .5 * churn - .2));
}
// The lens at this point of the floor, if any: rgb its colour, a its cover (0 outside every lens); and the gnosis's
// light here (\`glow\`), from the lens, its pool and the lapping past its rim. \`px\`: a pixel's footprint on the floor
// (km), taken outside the loop (derivatives are undefined in non-uniform control flow).
vec4 lens(vec3 p, float px, out vec3 glow) {
  glow = vec3(0.);
  vec4 surface = vec4(0.);
  float reach = ${f4(IRIS_RATIO + LAP_REACH)};
  for (int i = 0; i < ${LENSES.length} * uOne; i++) {
    vec2 d = p.xy - uLenses[i].xy;
    float a = uLenses[i].z;
    float dist = length(d);
    if (dist > a * reach) continue;
    float s = dist / a, k = float(i) * 2.39;
    float ang = atan(d.y, d.x);
    float fine = 1. - smoothstep(.08, .3, px / a);
    if (uWake > 0.) {
      // This eye's own wake, and how far its light has welled out (pupil radii; ragged, a little ahead in places).
      float w = clamp((uWake - fract(k * .618) * ${f4(WELL_STAGGER)}) / ${f4(1 - WELL_STAGGER)}, 0., 1.);
      float front = w < ${f4(WELL_LENS)} ? w / ${f4(WELL_LENS)}
        : 1. + (${f4(IRIS_RATIO)} - 1.) * smoothstep(0., 1., (w - ${f4(WELL_LENS)}) / ${f4(WELL_POOL - WELL_LENS)});
      float rag = (ring(ang, 1.8, k + uSeconds * .08) - .5) * .35 * smoothstep(1., 1.3, front);
      float ahead = s - front - rag;
      float filled = 1. - smoothstep(-.12, .04, ahead);
      // The crest: a bright swell riding the front, gone once the pool is full.
      float crest = exp(-ahead * ahead / .02) * (1. - smoothstep(${f4(WELL_POOL - 0.05)}, ${f4(WELL_POOL + 0.1)}, w)) * step(.001, w);
      float brimmed = smoothstep(${f4(WELL_POOL - 0.05)}, 1., w);
      if (s < 1.) {
        // The lens lit from within: brightest at its heart, slowly turning light inside the glass.
        float swirl = ring(ang + uSeconds * .2, 1.2, k + s * 3. - uSeconds * .25);
        glow += gnosisColour((.75 + .55 * (1. - s * s) + fine * .25 * (swirl - .5)) * filled + .5 * crest) * uGnosis;
      } else if (s < ${f4(IRIS_RATIO)}) {
        float edge = 1. - smoothstep(${f4(IRIS_RATIO)} - px / a, ${f4(IRIS_RATIO)}, s);
        glow += gnosisColour(pool(s, ang, fine, k) * filled + .6 * crest) * uGnosis * edge;
      } else {
        // Lapping over the gold rim in slow tongues, and a soft light on the garden round it.
        float lap = smoothstep(.5, .85, ring(ang, 2.2, uSeconds * .12 + k));
        float past = s - ${f4(IRIS_RATIO)};
        float tongue = lap * (1. - smoothstep(0., ${f4(LAP_REACH)} * (.4 + .6 * lap), past));
        float halo = exp(-past * 3.2) * .3;
        glow += gnosisColour((.55 * tongue + halo) * brimmed) * uGnosis;
      }
    }
    if (s > 1.05) continue;
    float cover = 1. - smoothstep(a - px, a, dist);
    // The dome's normal: tilting outward linearly to LENS_RIM_SLOPE at the rim.
    float tilt = min(s, 1.) * ${f4(LENS_RIM_SLOPE)};
    vec3 n = vec3(d / max(dist, 1e-7) * sin(tilt), cos(tilt));
    vec3 v = normalize(p);
    vec3 R = reflect(v, n);
    float cosine = max(0., -dot(v, n));
    float mirror = ${f4(LENS_MIRROR)} + (1. - ${f4(LENS_MIRROR)}) * pow(1. - cosine, 5.);
    // The glass itself: near black, a faint violet depth; its inner light shows less where it mirrors more.
    vec3 body = vec3(.012, .008, .02);
    glow *= mix(1., 1. - mirror, cover);
    surface = vec4(body + lensReflection(R, 2. * ${f4(LENS_RIM_SLOPE)} * px / a) * mirror, cover);
  }
  return surface;
}
void main() {
  vec2 uv = (vPos.xy - uCentre) / (2. * uRadius) + .5;
  vec4 floorColour = texture(uFloor, uv);
  // The rim smoothed over a pixel, whatever the texture's resolution there.
  float r = length(vPos.xy - uCentre);
  float rim = 1. - smoothstep(uRadius - fwidth(r), uRadius, r);
  float alpha = floorColour.a * rim;
  if (alpha <= 0.) discard;
  // The terrain's light and haze (gl/surface.js): level ground, so the sun's height is its diffuse term.
  float depth = length(vPos);
  float skylight = .24 * uDay * smoothstep(18., 82., depth) + uFarSkylight;
  // The academy's shadows fall on it (gl/academy.js).
  float light = .14 + .38 * uDay + .46 * uDay * max(0., uSun.z) * sunShadow(vPos, vec3(0., 0., 1.)) + skylight;
  float haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  vec3 lit = floorColour.rgb * light;
  // The lenses carry their own light (a mirror's, not the floor's diffuse).
  vec2 footprint = fwidth(vPos.xy);
  vec3 glow;
  vec4 l = lens(vPos, max(footprint.x, footprint.y), glow);
  lit = mix(lit, l.rgb, l.a);
  // The network: twin canals of liquid light along the sigil's circles, filling from the pools behind a crest.
  if (uNetOn > 0. && uNetFront > 0.) {
    vec4 m = texture(uNetMask, uv);
    float network = uGnosis * smoothstep(${f4(WELL_POOL)}, 1., uWake);
    if (m.r + m.g > .002) {
      ivec2 size = textureSize(uNetDistance, 0);
      vec2 q = texelFetch(uNetDistance, clamp(ivec2(uv * vec2(size)), ivec2(0), size - 1), 0).rg * 255.;
      float code = q.x * 256. + q.y;
      if (code > ${SPIRE_CODE - 0.5} && code < 65534.5) {
        // A spire's sluice, from its eye to its foot: filled over the spire's first phase.
        float k = floor((code - ${SPIRE_CODE}.) / ${SPIRE_SPAN}.);
        float along = (code - ${SPIRE_CODE}. - k * ${SPIRE_SPAN}.) / ${SPIRE_SPAN - 1}.;
        float sp = k < .5 ? uSpire.x : k < 1.5 ? uSpire.y : k < 2.5 ? uSpire.z : uSpire.w;
        float level = climb(along, clamp(sp / ${f4(SPIRE_SLUICE)}, 0., 1.) * 1.1, .08);
        level *= .7 + .3 * sin(6.2832 * (along * 3. - uSeconds * .2));
        glow += (gnosisColour(level) * m.r + gnosisColour(level * .55) * m.g * .3) * network;
      } else if (code < ${SPIRE_CODE}.) {
        float D = code / ${SPIRE_CODE - 1}. * uNetScale;
        float ahead = D - uNetFront;
        float filled = 1. - smoothstep(-${f4(NET_CREST)}, 0., ahead);
        float crest = exp(-ahead * ahead / ${f4(NET_CREST * NET_CREST)});
        float pulse = .5 + .5 * sin(6.2832 * (D / ${f4(NET_PULSE)} - uSeconds * ${f4(NET_PULSE_SPEED / NET_PULSE)}));
        float level = filled * (.62 + .38 * pulse) + .85 * crest;
        glow += (gnosisColour(level) * m.r + gnosisColour(level * .55) * m.g * .3) * network;
      }
    }
    if (m.b > .004 && uSilverFront > 0.) {
      // The silver: the confluences' spill and the glyphwork round every rosette, behind its own front.
      ivec2 size = textureSize(uNetDistance, 0);
      vec2 q = texelFetch(uNetDistance, clamp(ivec2(uv * vec2(size)), ivec2(0), size - 1), 0).ba * 255.;
      float code = q.x * 256. + q.y;
      if (code < 65534.5) {
        float S = code / 65534. * uSilverScale;
        float ahead = S - uSilverFront;
        float level = (1. - smoothstep(-${f4(SILVER_CREST)}, 0., ahead)) * (.7 + .3 * sin(6.2832 * (S / .3 - uSeconds * .08)))
          + .9 * exp(-ahead * ahead / ${f4(SILVER_CREST * SILVER_CREST)});
        glow += silverColour(level * .85) * m.b * network;
      }
    }
  }
  // The gnosis is light of its own: added over the floor, dimmed (not tinted) by the haze.
  // The drain: drops of light running down the river's middle leg from the bend pools to the heart; the bend pools
  // flaring as their vortices eat; the heart brightening with each drop that arrives.
  // (Not gated by the wake: drops already in the river reach the heart, and the heart keeps a shimmer into the
  // morning, dimmed by daylight; the filigree feeding them always finishes its course.)
  {
    float gate = uGnosis;
    vec2 leg = uBendB - uBendA;
    float legLength = length(leg);
    vec2 dir = leg / legLength, rel = vPos.xy - uBendA;
    float along = dot(rel, dir), across = abs(rel.x * dir.y - rel.y * dir.x);
    if (across < .12 && along > -.4 && along < legLength + .4) {
      float water = 1. - smoothstep(.07, .09, across);
      float drops = 0.;
      for (int i = 0; i < ${MAX_DROPS} * uOne; i++) {
        if (uDrops[i].z <= 0.) continue;
        vec2 d = vPos.xy - uDrops[i].xy;
        // Drawn out along the leg, the width of the water across it.
        float a = dot(d, dir), c = d.x * dir.y - d.y * dir.x;
        drops += uDrops[i].z * exp(-a * a / .006 - c * c / .004);
      }
      glow += gnosisColour(min(1.4, drops * 1.2)) * water * gate;
    }
    for (int v = 0; v < 2 * uOne; v++) {
      float flare = v == 0 ? uVortexFlare.x : uVortexFlare.y;
      if (flare <= 0.) continue;
      float d = length(vPos.xy - (v == 0 ? uBendA : uBendB));
      float ripple = .75 + .25 * sin(d * 60. - uSeconds * 4.);
      glow += gnosisColour(flare * .8 * ripple) * (1. - smoothstep(.3, .36, d)) * gate;
    }
    float dh = length(vPos.xy - uHeartAt);
    if (uHeart > 0. && dh < .34) {
      float ripple = .8 + .2 * sin(dh * 45. - uSeconds * 2.);
      float shimmer = .85 + .15 * sin(uSeconds * 1.3 + dh * 20.);
      // Daylight dims it to a shimmer.
      float heart = uHeart * mix(1., .22, smoothstep(.05, .5, uDay)) * shimmer;
      glow += gnosisColour((.35 + .9 * heart) * ripple) * heart * (1. - smoothstep(.26, .32, dh)) * gate;
    }
  }
  vec3 col = mix(lit, uSkyColor + uLowColor * .35, haze) + glow * (1. - haze * .6);
  fragColor = vec4(col * alpha, alpha);
}`;
  var UNIFORMS4 = [
    "uForward",
    "uRight",
    "uUp",
    "uPlane",
    "uAspect",
    "uPanini",
    "uLevelZ",
    "uFloor",
    "uSun",
    "uSkyColor",
    "uLowColor",
    "uCentre",
    "uRadius",
    "uDay",
    "uFarSkylight",
    "uGiant",
    "uGiantSize",
    "uOne",
    "uLenses",
    "uGnosis",
    "uWake",
    "uSeconds",
    "uNetMask",
    "uNetDistance",
    "uNetOn",
    "uNetScale",
    "uNetFront",
    "uSpire",
    "uSilverFront",
    "uSilverScale",
    "uDrops",
    "uBendA",
    "uBendB",
    "uHeartAt",
    "uVortexFlare",
    "uHeart",
    ...SHADOW_UNIFORMS
  ];
  var CITY_BAND_ROWS = 256;
  function createCityFloor(gl, key = "near") {
    const prog = program(gl, vertexSource12, fragmentSource12);
    const U = Object.fromEntries(UNIFORMS4.map((name) => [name, gl.getUniformLocation(prog, name)]));
    const mesh = cityFloorMesh(key);
    const circle = cityCircle(key);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const count = mesh.indices.length;
    let tex = null;
    let net = null;
    const uploads = [];
    const lensData = new Float32Array(LENSES.flat());
    return {
      setTexture({ size, data }) {
        uploads.push({ size, data, mip: true, row: 0, tex: null, done: (next) => {
          if (tex)
            gl.deleteTexture(tex);
          tex = next;
        } });
      },
      setGnosis({ size, masks, distance: distance2, scale, maxCost, silverScale }) {
        const pending = { mask: null, distance: null };
        const finish = () => {
          if (!pending.mask || !pending.distance)
            return;
          if (net) {
            gl.deleteTexture(net.mask);
            gl.deleteTexture(net.distance);
          }
          net = { mask: pending.mask, distance: pending.distance, scale, maxCost, silverScale };
        };
        uploads.push({ size, data: masks, mip: true, row: 0, tex: null, done: (t) => {
          pending.mask = t;
          finish();
        } });
        uploads.push({ size, data: distance2, mip: false, row: 0, tex: null, done: (t) => {
          pending.distance = t;
          finish();
        } });
      },
      pump(rows = CITY_BAND_ROWS) {
        const job = uploads[0];
        if (!job)
          return;
        const { size } = job;
        if (!job.tex) {
          job.tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, job.tex);
          gl.texStorage2D(gl.TEXTURE_2D, job.mip ? Math.floor(Math.log2(size)) + 1 : 1, gl.RGBA8, size, size);
        }
        gl.bindTexture(gl.TEXTURE_2D, job.tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const r0 = job.row, r1 = Math.min(size, r0 + rows);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, size, r1 - r0, gl.RGBA, gl.UNSIGNED_BYTE, job.data.subarray(r0 * size * 4, r1 * size * 4));
        job.row = r1;
        if (r1 < size) {
          gl.bindTexture(gl.TEXTURE_2D, null);
          return;
        }
        if (job.mip) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
          if (aniso)
            gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        uploads.shift();
        job.done(job.tex);
      },
      draw(frame, { site, width, height, eye, shadow, seconds = 0, drain = null }) {
        var _a2, _b2, _c2, _d2;
        if (site !== key || !tex || eye === void 0)
          return;
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(U.uFloor, 0);
        if (shadow)
          shadow(gl, U, 1);
        else
          gl.uniform1f(U.uShadowOn, 0);
        gl.uniform3fv(U.uForward, frame.forward);
        gl.uniform3fv(U.uRight, frame.right);
        gl.uniform3fv(U.uUp, frame.up);
        gl.uniform1f(U.uPlane, frame.plane);
        gl.uniform1f(U.uAspect, width / height);
        gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
        gl.uniform1f(U.uLevelZ, eye.level - eye.height);
        gl.uniform3fv(U.uSun, frame.sun);
        gl.uniform3fv(U.uSkyColor, frame.skyColor);
        gl.uniform3fv(U.uLowColor, frame.lowColor);
        gl.uniform2f(U.uCentre, circle.east, circle.north);
        gl.uniform1f(U.uRadius, circle.radius);
        gl.uniform1f(U.uDay, frame.day);
        gl.uniform1f(U.uFarSkylight, frame.farSkylight);
        gl.uniform3fv(U.uGiant, frame.giant);
        gl.uniform1f(U.uGiantSize, frame.size);
        gl.uniform1i(U.uOne, 1);
        gl.uniform3fv(U.uLenses, lensData);
        const night = gnosisState(frame);
        gl.uniform1f(U.uGnosis, night.brightness);
        gl.uniform1f(U.uWake, night.wake);
        gl.uniform1f(U.uSeconds, seconds);
        const dropData = new Float32Array(MAX_DROPS * 3);
        ((_b2 = drain == null ? void 0 : drain.drops) != null ? _b2 : []).forEach(({ vortex, f: f5, strength }, i) => {
          const [bx, by] = BENDS[vortex];
          dropData.set([circle.east + bx * (1 - f5), circle.north + by * (1 - f5), strength], i * 3);
        });
        gl.uniform3fv(U.uDrops, dropData);
        gl.uniform2f(U.uBendA, circle.east + BENDS[0][0], circle.north + BENDS[0][1]);
        gl.uniform2f(U.uBendB, circle.east + BENDS[1][0], circle.north + BENDS[1][1]);
        gl.uniform2f(U.uHeartAt, circle.east, circle.north);
        gl.uniform2fv(U.uVortexFlare, (_c2 = drain == null ? void 0 : drain.flare) != null ? _c2 : [0, 0]);
        gl.uniform1f(U.uHeart, (_d2 = drain == null ? void 0 : drain.heart) != null ? _d2 : 0);
        gl.uniform1f(U.uNetOn, net ? 1 : 0);
        if (net) {
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, net.mask);
          gl.uniform1i(U.uNetMask, 2);
          gl.activeTexture(gl.TEXTURE3);
          gl.bindTexture(gl.TEXTURE_2D, net.distance);
          gl.uniform1i(U.uNetDistance, 3);
          gl.activeTexture(gl.TEXTURE0);
          gl.uniform1f(U.uNetScale, net.scale);
          gl.uniform1f(U.uNetFront, night.netFront);
          gl.uniform4fv(U.uSpire, night.spire);
          gl.uniform1f(U.uSilverFront, night.silverFront);
          gl.uniform1f(U.uSilverScale, net.silverScale);
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(null);
      },
      destroy() {
        for (const job of uploads)
          if (job.tex)
            gl.deleteTexture(job.tex);
        if (tex)
          gl.deleteTexture(tex);
        if (net) {
          gl.deleteTexture(net.mask);
          gl.deleteTexture(net.distance);
        }
        gl.deleteBuffer(buffer);
        gl.deleteBuffer(indexBuffer);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(prog);
      }
    };
  }

  // js/oikoumene/sim/egregore.js
  var EGREGORE = {
    heightKm: 4,
    baseKm: 1.5,
    turnDays: 4,
    dwellDays: 4,
    lingerKm: [12, 25]
  };
  var DOCK_DAY = 360;
  var SITES_ROUND = ["near", "alsos", "rim", "far"];
  var POLE_EVERY = 4;
  var TARGET_KM_PER_DAY = 115;
  var MIN_KM_PER_DAY = 60;
  var MAX_KM_PER_DAY = 170;
  var WAYPOINT_KM = 1400;
  var MAX_MEANDER_KM = 2400;
  var toVector = (lat, lon) => {
    const p = lat * rad2, l = lon * rad2;
    return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
  };
  var toLatLon = (v) => [Math.asin(clamp2(v[2], -1, 1)) / rad2, Math.atan2(v[1], v[0]) / rad2];
  var arc = (a, b) => Math.acos(clamp2(dot2(a, b), -1, 1));
  function slerp(a, b, f5) {
    const w = arc(a, b);
    if (w < 1e-9)
      return a.slice();
    const s = Math.sin(w), ka = Math.sin((1 - f5) * w) / s, kb = Math.sin(f5 * w) / s;
    return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
  }
  function generator(seed) {
    let t = seed * 2654435761 >>> 0;
    return () => {
      t = t + 1831565813 >>> 0;
      let r = Math.imul(t ^ t >>> 15, 1 | t);
      r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r;
      return ((r ^ r >>> 14) >>> 0) / 4294967296;
    };
  }
  function landTest(maps) {
    if (!maps)
      return () => true;
    return (v) => {
      const [lat, lon] = toLatLon(v);
      const x = wrap(Math.floor((lon / 360 + 0.5) * maps.width), maps.width);
      const y = clamp2(Math.floor((0.5 - lat / 180) * maps.height), 0, maps.height - 1);
      return maps.elevation[y * maps.width + x] > 0;
    };
  }
  var DOCK = toVector(-90, 0);
  var siteVector = (key) => toVector(sites[key].lat, sites[key].lon);
  function offset(v, bearing, km) {
    let east = cross2([0, 0, 1], v);
    east = Math.hypot(...east) > 1e-9 ? unit(east) : [0, 1, 0];
    const north = cross2(v, east), b = bearing * rad2, a = km / moonRadius;
    return unit(v.map((c, i) => c * Math.cos(a) + (east[i] * Math.sin(b) + north[i] * Math.cos(b)) * Math.sin(a)));
  }
  function tourStops(year) {
    const rng = generator(year * 7919 + 13);
    const start = year * 2 % SITES_ROUND.length;
    const chosen = [SITES_ROUND[start], SITES_ROUND[(start + 1) % SITES_ROUND.length]];
    if (rng() < 0.4)
      chosen.push(SITES_ROUND[(start + 2) % SITES_ROUND.length]);
    const east = rng() < 0.5;
    chosen.sort((a, b) => (east ? 1 : -1) * (sites[a].lon - sites[b].lon));
    if (year % POLE_EVERY === POLE_EVERY - 1)
      chosen.splice(Math.ceil(chosen.length / 2), 0, "pole");
    const [near, far] = EGREGORE.lingerKm;
    const stops = chosen.map((key) => ({ key, v: offset(siteVector(key), rng() * 360, near + (far - near) * rng()) }));
    return [{ key: "dock", v: DOCK }, ...stops, { key: "dock", v: DOCK }];
  }
  function legPath(a, b, meander, rng, land) {
    const length = arc(a, b) * moonRadius;
    const steps = Math.max(1, Math.round(length / WAYPOINT_KM));
    const points = [a];
    for (let i = 1; i < steps; i++) {
      const on = slerp(a, b, i / steps);
      const axis = cross2(a, b);
      const side = Math.hypot(...axis) > 1e-9 ? unit(axis) : unit(cross2(on, [1, 0, 0]));
      let pick = on;
      for (let tries = 0; tries < 6; tries++) {
        const push = (rng() * 2 - 1) * meander / moonRadius;
        const candidate = unit(on.map((c, k) => c * Math.cos(push) + side[k] * Math.sin(push)));
        pick = candidate;
        if (land(candidate))
          break;
      }
      points.push(pick);
    }
    points.push(b);
    return points;
  }
  var pathLength = (points) => points.slice(1).reduce((sum, p, i) => sum + arc(points[i], p), 0) * moonRadius;
  function buildTour(year, maps = null) {
    const land = landTest(maps);
    const stops = tourStops(year);
    const dwell = EGREGORE.dwellDays * (stops.length - 2);
    const travelDays = DOCK_DAY - dwell;
    const legsFor = (meander) => {
      const rng = generator(year * 104729 + 7);
      return stops.slice(1).map((stop, i) => legPath(stops[i].v, stop.v, meander, rng, land));
    };
    let low = 0, high = MAX_MEANDER_KM, paths = legsFor(0);
    const total = (ps) => ps.reduce((sum, p) => sum + pathLength(p), 0);
    if (total(paths) / travelDays < TARGET_KM_PER_DAY) {
      for (let i = 0; i < 14; i++) {
        const mid = (low + high) / 2, ps = legsFor(mid);
        if (total(ps) / travelDays < TARGET_KM_PER_DAY) {
          low = mid;
          paths = ps;
        } else
          high = mid;
      }
    }
    const km = total(paths);
    const kmPerDay = clamp2(km / travelDays, MIN_KM_PER_DAY, MAX_KM_PER_DAY);
    let day = 0;
    const legs = [], visits = [];
    paths.forEach((points, i) => {
      const lengths = [0];
      for (let k = 1; k < points.length; k++)
        lengths.push(lengths[k - 1] + arc(points[k - 1], points[k]) * moonRadius);
      const days = travelDays * lengths[lengths.length - 1] / km;
      legs.push({ from: stops[i].key, to: stops[i + 1].key, points, lengths, start: day, end: day + days });
      day += days;
      if (i < paths.length - 1) {
        visits.push({ key: stops[i + 1].key, v: stops[i + 1].v, arrive: day, leave: day + EGREGORE.dwellDays });
        day += EGREGORE.dwellDays;
      }
    });
    return { year, legs, visits, kmPerDay };
  }
  var EASE_DAYS = 1.5;
  function alongLeg(leg, days) {
    const T = leg.end - leg.start, L = leg.lengths[leg.lengths.length - 1];
    const r = Math.min(EASE_DAYS, T / 4), v = L / (T - r), t = clamp2(days, 0, T);
    const s = t < r ? v * t * t / (2 * r) : t > T - r ? L - v * (T - t) * (T - t) / (2 * r) : v * (t - r / 2);
    let k = 1;
    while (k < leg.lengths.length - 1 && leg.lengths[k] < s)
      k++;
    const a = leg.lengths[k - 1], b = leg.lengths[k];
    return slerp(leg.points[k - 1], leg.points[k], b > a ? (s - a) / (b - a) : 0);
  }
  function createItinerary(maps = null) {
    const tours = /* @__PURE__ */ new Map();
    const tour = (year) => {
      if (!tours.has(year))
        tours.set(year, buildTour(year, maps));
      return tours.get(year);
    };
    function at(time) {
      var _a2;
      const inRound = wrap(time, calendarRound);
      const year = Math.floor(inRound / solarYear), day = inRound - year * solarYear;
      const turn = wrap(tau * time / EGREGORE.turnDays, tau);
      let vector = DOCK, docked = day >= DOCK_DAY, over = null;
      if (!docked) {
        const t = tour(year);
        const visit = t.visits.find((v) => day >= v.arrive && day < v.leave);
        if (visit) {
          over = visit.key;
          vector = visit.v;
        } else {
          const leg = (_a2 = t.legs.find((l) => day >= l.start && day < l.end)) != null ? _a2 : t.legs[t.legs.length - 1];
          vector = alongLeg(leg, day - leg.start);
        }
      }
      const [lat, lon] = toLatLon(vector);
      return { vector, lat, lon, turn, docked, over };
    }
    function visitsBetween(from, to) {
      const out = [];
      for (let start = Math.floor(from / solarYear) * solarYear; start < to; start += solarYear) {
        const year = Math.floor(wrap(start, calendarRound) / solarYear);
        for (const v of tour(year).visits) {
          const arrive = start + v.arrive, leave = start + v.leave;
          if (leave > from && arrive < to)
            out.push({ key: v.key, arrive, leave });
        }
      }
      return out;
    }
    return { at, tour, visitsBetween };
  }
  function egregoreFrom(where2, position) {
    const centreKm = moonRadius + EGREGORE.baseKm + EGREGORE.heightKm / 2;
    const body = position.vector.map((c) => c * centreKm);
    const eye = where2.zenith.map((c) => {
      var _a2;
      return c * (moonRadius + ((_a2 = where2.height) != null ? _a2 : 0));
    });
    const local = where2.local(body.map((c, i) => c - eye[i]));
    return { local, distance: Math.hypot(...local) };
  }

  // js/oikoumene/gl/egregore.js
  var EGREGORE_LOOK = {
    refract: 0.88,
    scramble: 1,
    flip: 0.85,
    dispersion: 0.2,
    waves: 0.2,
    waveSpeed: 0.67,
    reflect: 0.61,
    sheen: 0.9,
    ghosts: 0.25,
    tint: 1,
    glow: 1.3,
    glowHue: 0.12,
    edges: 2,
    haze: 400
  };
  var EGREGORE_RANGE_KM = 320;
  var vertexSource13 = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`;
  var n2 = (value) => Number(value).toFixed(5);
  function fragmentSource13(look) {
    return `#version 300 es
// Egregore
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uPixel, uDay, uSeconds, uTurn, uHalf;
uniform vec3 uForward, uRight, uUp, uCentre, uHaze;
uniform sampler2D uFrame, uVistaDepth;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale;
uniform int uOne;
const float REFRACT = ${n2(look.refract)}, SCRAMBLE = ${n2(look.scramble)}, FLIP = ${n2(look.flip)};
const float DISPERSION = ${n2(look.dispersion)}, WAVES = ${n2(look.waves)}, WAVE_SPEED = ${n2(look.waveSpeed)};
const float REFLECT = ${n2(look.reflect)}, SHEEN = ${n2(look.sheen)}, GHOSTS = ${n2(look.ghosts)}, TINT = ${n2(look.tint)};
const float GLOW = ${n2(look.glow)}, GLOW_HUE = ${n2(look.glowHue)}, EDGES = ${n2(look.edges)}, HAZE_KM = ${n2(look.haze)};
const float PI = 3.14159265;
${PROJECTION_GLSL}
${VISTA_TEXEL_GLSL}

float hash1(float x) { return fract(sin(x) * 43758.5453123); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
mat2 rot(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
// The sketch's tone curve and its inverse: the copied frame is display values; the crystal composes in linear light.
vec3 toDisplay(vec3 x) { return pow(1. - exp(-max(x, 0.) * 1.25), vec3(1. / 2.2)); }
vec3 fromDisplay(vec3 c) { return -log(1. - min(pow(max(c, 0.), vec3(2.2)), vec3(.995))) / 1.25; }
// Where a view direction lands on the screen (0\u20131): the inverse of paniniRay. Behind the view: (-1, -1).
vec2 screenOf(vec3 d) {
  float x = dot(d, uRight), y = dot(d, uUp), z = dot(d, uForward);
  float w = uPanini * length(vec2(x, z)) + z;
  if (w <= 1e-4) return vec2(-1.);
  vec2 plane = (uPanini + 1.) * vec2(x, y) / w;
  return (plane / uPixel + .5 * uResolution) / uResolution;
}
vec2 mirrored(vec2 uv) { vec2 m = mod(uv, 2.); return mix(m, 2. - m, step(1., m)); }
vec3 behind(vec2 uv) { return fromDisplay(texture(uFrame, mirrored(uv)).rgb); }
// The octahedron |x| + |y| + |z| <= s (y up, its points on the axes) as four slabs: entry and exit, with normals.
bool octahedron(vec3 ro, vec3 rd, float s, out float tIn, out float tOut, out vec3 nIn, out vec3 nOut) {
  tIn = -1e9; tOut = 1e9; nIn = vec3(0., 1., 0.); nOut = vec3(0., 1., 0.);
  for (int k = 0; k < 4 * uOne; k++) {
    vec3 m = k == 0 ? vec3(1, 1, 1) : k == 1 ? vec3(1, 1, -1) : k == 2 ? vec3(1, -1, 1) : vec3(1, -1, -1);
    float d = dot(m, rd), o = dot(m, ro);
    if (abs(d) < 1e-7) { if (abs(o) > s) return false; continue; }
    float t1 = (-s - o) / d, t2 = (s - o) / d;
    vec3 n1 = -m, n2 = m;
    if (t1 > t2) { float tt = t1; t1 = t2; t2 = tt; vec3 nn = n1; n1 = n2; n2 = nn; }
    if (t1 > tIn) { tIn = t1; nIn = n1; }
    if (t2 < tOut) { tOut = t2; nOut = n2; }
  }
  nIn = normalize(nIn); nOut = normalize(nOut);
  return tIn < tOut && tIn > 0.;
}
float facetId(vec3 nn) { return (nn.x > 0. ? 1. : 0.) + (nn.y > 0. ? 2. : 0.) + (nn.z > 0. ? 4. : 0.); }

void main() {
  vec2 here = gl_FragCoord.xy / uResolution;
  vec3 r = paniniRay((gl_FragCoord.xy - .5 * uResolution) * uPixel);
  // Only near the crystal (its circumscribed sphere, with a margin).
  float dist = length(uCentre);
  if (dot(r, uCentre / dist) < cos(asin(min(1., uHalf * 1.05 / dist)))) discard;
  // Into the crystal's frame: x and z across (turned about the vertical), y up; the eye at ro (km).
  vec2 c = vec2(cos(uTurn), sin(uTurn));
  vec3 ax = vec3(c.x, c.y, 0.), az = vec3(-c.y, c.x, 0.);
  vec3 ro = -vec3(dot(uCentre, ax), uCentre.z, dot(uCentre, az));
  vec3 rd = vec3(dot(r, ax), r.z, dot(r, az));
  float s = uHalf, tIn, tOut; vec3 nIn, nOut;
  if (!octahedron(ro, rd, s, tIn, tOut, nIn, nOut)) discard;
  // Terrain in front of it (vista depth, km; 0 is no hit).
  float terrain = texelFetch(uVistaDepth, vistaTexel(r), 0).r;
  if (terrain > 0. && terrain < tIn) discard;
  vec3 pIn = ro + rd * tIn, pOut = ro + rd * tOut;
  float fIn = facetId(nIn), fOut = facetId(nOut);
  // Waves across the faces.
  vec3 fa = normalize(cross(nIn, vec3(0., 1., 0.))), fb = cross(nIn, fa);
  vec2 fc = vec2(dot(pIn, fa), dot(pIn, fb)) / s;
  float tw = uSeconds * WAVE_SPEED;
  vec2 wave = vec2(noise2(fc * 3. + vec2(tw * .3, fIn * 13.)) - .5, noise2(fc * 3. + vec2(fIn * 7., -tw * .25)) - .5)
    + .125 * vec2(sin(fc.x * 9. + fc.y * 4. + tw * 1.3), sin(fc.y * 8. - fc.x * 3. - tw));
  vec3 nn = normalize(nIn + WAVES * .35 * (fa * wave.x + fb * wave.y));
  // The normal back in the eye's frame.
  vec3 nW = ax * nn.x + az * nn.z + vec3(0., 0., nn.y);
  vec2 centreUV = screenOf(uCentre / dist);
  float aspect = uResolution.x / uResolution.y;
  // Transmission: the real scene behind, refracted, then scrambled per pair of facets crossed; dispersed per colour.
  vec2 refr = (screenOf(normalize(refract(r, nW, 1. / 1.6))) - here) * REFRACT * 2.;
  float pair = fIn * 8. + fOut;
  float angle = (hash1(pair * 3.1 + 1.) - .5) * 2. * PI * SCRAMBLE;
  bool flipped = hash1(pair * 5.7 + 2.) < FLIP;
  vec2 shift = (vec2(hash1(pair * 7.3), hash1(pair * 9.1)) - .5) * .25 * SCRAMBLE;
  vec3 through;
  for (int k = 0; k < 3 * uOne; k++) {
    float spread = 1. + DISPERSION * (float(k) - 1.) * .12;
    vec2 rel = rot(angle * spread) * ((here - centreUV) * vec2(aspect, 1.));
    if (flipped) rel.x = -rel.x;
    through[k] = behind(centreUV + rel / vec2(aspect, 1.) + (shift + refr) * spread)[k];
  }
  float thick = clamp((tOut - tIn) / (2. * s), 0., 1.);
  through *= mix(vec3(1.), vec3(.62, .64, .68), TINT) * (1. - .25 * TINT * thick);
  // Reflection, with a thin-film sheen.
  vec2 rUV = screenOf(reflect(r, nW));
  if (rUV.x < 0.) rUV = here + nW.xy * .2;
  float cosv = max(dot(-r, nW), 0.);
  float fresnel = .04 + .96 * pow(1. - cosv, 5.);
  vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + cosv * 2.2 + (wave.x + wave.y) * 1.5 + fIn * .37));
  vec3 reflected = behind(rUV + wave * .03) * mix(vec3(1.), film * 1.4, SHEEN);
  vec3 crystal = mix(through, reflected, clamp(fresnel * (1. + 2. * REFLECT) + REFLECT * .15, 0., .95));
  // Glimpses inside, only at grazing angles, flickering.
  vec3 mid = (pIn + pOut) * .5 / s;
  float floors = sin(mid.y * 40. + sin(mid.x * 7.) * 2.) * sin(mid.x * 33. + mid.z * 29.);
  crystal += vec3(.75, .78, .85) * GHOSTS * pow(1. - cosv, 3.) * max(floors, 0.) * (.5 + .5 * sin(uSeconds * .7 + pair)) * .5;
  // The amphilyke's faint glow, stronger on the edges and by night.
  float night = 1. - uDay;
  vec3 glowColour = mix(vec3(.62, .72, 1.), vec3(1., .82, .62), GLOW_HUE);
  float edgeD = min(abs(pIn.x), min(abs(pIn.y), abs(pIn.z))) / s;
  float edge = exp(-edgeD / .02) + .4 * exp(-edgeD / .08);
  crystal += glowColour * (GLOW * .06 * (.4 + .6 * night) + EDGES * .12 * edge * (.25 + .75 * night));
  // Its own aerial perspective, toward the scene's haze.
  crystal = mix(crystal, fromDisplay(uHaze), (1. - exp(-tIn / HAZE_KM)) * .8);
  fragColor = vec4(toDisplay(crystal), 1.);
}`;
  }
  var UNIFORMS5 = [
    "uResolution",
    "uPixel",
    "uDay",
    "uSeconds",
    "uTurn",
    "uHalf",
    "uForward",
    "uRight",
    "uUp",
    "uCentre",
    "uHaze",
    "uFrame",
    "uVistaDepth",
    "uVistaSize",
    "uVistaRowScale",
    "uOne",
    "uPanini"
  ];
  function createEgregore(gl, { vistaDepth }) {
    const built = [];
    try {
      let copyFrame = function(width, height) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, frameTexture);
        if (size[0] !== width || size[1] !== height) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, width, height, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          size = [width, height];
        }
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
      };
      const prog = program(gl, vertexSource13, fragmentSource13(EGREGORE_LOOK));
      built.push(() => gl.deleteProgram(prog));
      const vao = fullscreenTriangle(gl);
      built.push(() => gl.deleteVertexArray(vao));
      const frameTexture = gl.createTexture();
      built.push(() => gl.deleteTexture(frameTexture));
      const U = Object.fromEntries(UNIFORMS5.map((name) => [name, gl.getUniformLocation(prog, name)]));
      let size = [0, 0];
      return {
        draw(frame, u) {
          var _a2;
          if (!u.centre)
            return;
          const distance2 = Math.hypot(...u.centre);
          if (!(distance2 < EGREGORE_RANGE_KM))
            return;
          const vista = vistaDepth();
          if (!(vista == null ? void 0 : vista.texture))
            return;
          copyFrame(u.width, u.height);
          gl.useProgram(prog);
          gl.bindVertexArray(vao);
          gl.disable(gl.BLEND);
          gl.uniform2f(U.uResolution, u.width, u.height);
          gl.uniform1f(U.uPixel, frame.pixel);
          gl.uniform1f(U.uDay, frame.day);
          gl.uniform1f(U.uSeconds, u.seconds);
          gl.uniform1f(U.uTurn, u.turn);
          gl.uniform1f(U.uHalf, EGREGORE.heightKm / 2);
          gl.uniform3fv(U.uForward, frame.forward);
          gl.uniform3fv(U.uRight, frame.right);
          gl.uniform3fv(U.uUp, frame.up);
          gl.uniform1f(U.uPanini, (_a2 = frame.panini) != null ? _a2 : 0);
          gl.uniform3fv(U.uCentre, u.centre);
          gl.uniform3fv(U.uHaze, frame.hazeTarget);
          gl.uniform1i(U.uOne, 1);
          gl.uniform1i(U.uFrame, 0);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, vista.texture);
          gl.uniform1i(U.uVistaDepth, 1);
          gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1]);
          gl.uniform1f(U.uVistaRowScale, vista.rowScale);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindVertexArray(null);
          gl.activeTexture(gl.TEXTURE0);
        },
        destroy() {
          gl.deleteTexture(frameTexture);
          gl.deleteVertexArray(vao);
          gl.deleteProgram(prog);
        }
      };
    } catch (error) {
      for (const release of built.reverse()) {
        try {
          release();
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
      throw error;
    }
  }

  // js/oikoumene/sim/calendar.js
  var eclipseSigns = [
    "Warp-and-Weft",
    "Key-and-Gate",
    "Lantern-and-Eye",
    "Beating Heart",
    "Duelist\u2019s Mask",
    "Unburnt Book",
    "Sundered Wolf",
    "Hollow Skull",
    "Golden Lion",
    "Fiend Engine",
    "Soldier-and-Brother",
    "Falling Leaf",
    "Dreaming Serpent"
  ];
  var solarMonths = [
    "Pachnon",
    "Glaukon",
    "Selason",
    "Auxesis",
    "Epiklysis",
    "Ardeusis",
    "Ombroessa",
    "Anthoessa",
    "Koralloessa",
    "Eschareion",
    "Typheion",
    "Kaumateion",
    "Sykophoria",
    "Botryophoria",
    "Stachyophoria",
    "Phyllokrypta",
    "Omichlokrypta",
    "Spodokrypta"
  ];
  var yearDirections = ["Sunwise", "Widdershins", "Emberwise", "Rosewise"];
  var yearEndDays = ["Ken\u014Dsis", "Anapsis", "Z\u0113t\u0113sis", "Euthyna", "Nostos"];
  var monthLength = 20;
  function formatDate(time) {
    const minutes = Math.floor((time + 1e-8) * 1440);
    const dayInRound = Math.floor(minutes / 1440) % calendarRound;
    const eclipseSign = eclipseSigns[dayInRound % eclipseSigns.length];
    const solarDay = dayInRound % solarYear;
    const month = solarMonths[Math.floor(solarDay / monthLength)];
    const solarDate = month ? solarDay % monthLength + 1 + " " + month : yearEndDays[solarDay - solarMonths.length * monthLength];
    const solarYearIndex = Math.floor(dayInRound / solarYear);
    const eclipseYearIndex = Math.floor(dayInRound / eclipseYear);
    const yearDirection = yearDirections[solarYearIndex % yearDirections.length];
    const yearNumbers = solarYearIndex + 1 + ":" + (eclipseYearIndex + 1);
    const hours = String(Math.floor(minutes % 1440 / 60)).padStart(2, "0");
    const minute = String(minutes % 60).padStart(2, "0");
    return {
      date: eclipseSign + " " + solarDate + ", " + yearDirection + " " + yearNumbers,
      clock: hours + ":" + minute
    };
  }
  var civilDayAt = (time) => clamp2(time - newYearTotality, 0, calendarRound);

  // js/oikoumene/sim/alsos-mist.js
  var FOG_BUILD_PER_HOUR = 0.22;
  var FOG_BURN_PER_HOUR = 0.9;
  var FOG_HISTORY_HOURS = 30;
  var FOG_STEP_HOURS = 0.25;
  var FOG_ECLIPSE_BOOST = 2.5;
  var FOG_LOW_KM = -0.45;
  var HIGH_DAY_TOP_KM = 0.035;
  var alsos = sites.alsos;
  var where = locationFor(alsos.lat, alsos.lon, 0);
  var CLIMATE = [
    ["Pachnon", 0.8, 1.4, -0.12, 0, 3, 0.3, 5e-3, 0.25, -1],
    ["Glaukon", 0.8, 1.3, -0.1, 0.05, 3.5, 0.35, 5e-3, 0.2, -0.9],
    ["Selason", 0.9, 1.1, -0.08, 0.1, 4, 0.4, 0.01, 0.12, -0.6],
    ["Auxesis", 1, 1, -0.06, 0.2, 4.5, 0.45, 0.015, 0.05, -0.1],
    ["Epiklysis", 1.3, 0.55, -0.035, 0.25, 5.5, 0.65, 0.03, 0, 0.8],
    ["Ardeusis", 1.3, 0.55, -0.035, 0.35, 5, 0.6, 0.03, 0, 0.9],
    ["Ombroessa", 1.35, 0.5, -0.03, 0.3, 6.5, 0.75, 0.04, 0, 1],
    ["Anthoessa", 1, 0.8, -0.05, 0.55, 4, 0.45, 0.01, 0, 0.4],
    ["Koralloessa", 0.6, 1.1, -0.09, 0.8, 3.5, 0.4, 3e-3, 0, 0],
    ["Eschareion", 0.35, 1.4, -0.13, 1, 3, 0.35, 0, 0, 0],
    ["Typheion", 0.4, 1.3, -0.12, 1, 4, 0.5, 0, 0, 0],
    ["Kaumateion", 0.35, 1.4, -0.13, 0.95, 3, 0.35, 0, 0, 0],
    ["Sykophoria", 0.6, 1.1, -0.09, 0.8, 3.5, 0.4, 3e-3, 0, 0],
    ["Botryophoria", 0.8, 1, -0.07, 0.6, 4, 0.45, 0.01, 0, 0.1],
    ["Stachyophoria", 1, 0.9, -0.06, 0.45, 4.5, 0.5, 0.015, 0, 0.2],
    ["Phyllokrypta", 1.25, 0.7, -0.04, 0.3, 3.5, 0.4, 0.06, 0.15, 0.3],
    ["Omichlokrypta", 1.5, 0.5, -0.025, 0.2, 1.8, 0.15, 0.3, 0.35, 0.5],
    ["Spodokrypta", 1.3, 0.65, -0.04, 0.1, 2.5, 0.25, 0.08, 0.3, -0.4],
    ["year-end", 1.3, 0.6, -0.035, 0.05, 1.5, 0.15, 0.08, 0.3, -0.5]
  ].map(([name, fog, burn, top, haze, wind, gust, high, floor, tone]) => ({ name, fog, burn, top, haze, wind, gust, high, floor, tone }));
  var CLIMATE_KEYS = ["fog", "burn", "top", "haze", "wind", "gust", "high", "floor", "tone"];
  var CLIMATE_DAYS = CLIMATE.map((_, i) => i < solarMonths.length ? (i + 0.5) * monthLength : solarMonths.length * monthLength + (solarYear - solarMonths.length * monthLength) / 2);
  function climateAt(time) {
    const day = (time % solarYear + solarYear) % solarYear;
    let i = CLIMATE_DAYS.findIndex((d) => d > day) - 1;
    if (i === -2)
      i = CLIMATE.length - 1;
    const from = i < 0 ? CLIMATE.length - 1 : i, to = (from + 1) % CLIMATE.length;
    const start = CLIMATE_DAYS[from] - (i < 0 ? solarYear : 0);
    const end = CLIMATE_DAYS[to] + (to === 0 && i >= 0 ? solarYear : 0);
    const f5 = smooth(0, 1, (day - start) / (end - start));
    const out = { name: f5 < 0.5 ? CLIMATE[from].name : CLIMATE[to].name };
    for (const key of CLIMATE_KEYS)
      out[key] = mix(CLIMATE[from][key], CLIMATE[to][key], f5);
    return out;
  }
  function spellAt(time) {
    return 0.35 + 1.3 * clamp2(0.7 * noise(time / 3.2, 17.3) + 0.3 * noise(time / 1.1, -4.1), 0, 1);
  }
  var LOCAL_NOON = (() => {
    let best = -2, at = 0;
    for (let m = 0; m < 1440; m += 5) {
      const z = skyAt(newYearTotality + 100 + m / 1440, where).sun[2];
      if (z > best) {
        best = z;
        at = m / 1440;
      }
    }
    return ((newYearTotality + 100 + at) % 1 + 1) % 1;
  })();
  function highDayAt(time) {
    const night = Math.floor(time - LOCAL_NOON);
    return hash(night, 9157) < climateAt(night + LOCAL_NOON + 0.5).high ? 1 : 0;
  }
  function burning(sky) {
    var _a2;
    return smooth(0, 0.57, sky.sun[2]) * (1 - clamp2((_a2 = sky.coverage) != null ? _a2 : 0, 0, 1));
  }
  function fogAt(time, sky = (t) => skyAt(t, where)) {
    var _a2;
    let fog = 0;
    for (let hours = FOG_HISTORY_HOURS; hours > 0; hours -= FOG_STEP_HOURS) {
      const s = sky(time - hours / 24);
      const night = 1 - smooth(-0.06, 0.05, s.sun[2]);
      const eclipse = Math.max(0, clamp2((_a2 = s.coverage) != null ? _a2 : 0, 0, 1) - night);
      const at = time - hours / 24;
      const climate = climateAt(at), spell = spellAt(at);
      const witching = witchingAt(at);
      const readiness = Math.max(climate.fog * spell, highDayAt(at) * 1.6, witching * 1.8);
      const floor = Math.max(climate.floor, 0.45 * witching);
      const build = FOG_BUILD_PER_HOUR * readiness * (night + FOG_ECLIPSE_BOOST * eclipse);
      fog += FOG_STEP_HOURS * (build * (1 - fog) - FOG_BURN_PER_HOUR * climate.burn * burning(s) * Math.max(0, fog - floor));
      fog = clamp2(fog, 0, 1);
    }
    return fog;
  }
  var SNOW_CHANCE = { Pachnon: 0.25, Glaukon: 0.15, Selason: 0.05, Spodokrypta: 0.1, "year-end": 0.1 };
  var SNOW_FALLS = 0.55;
  var SNOW_FADE_DAYS = 0.9;
  function snowAt(time) {
    var _a2;
    let lying = 0;
    const latest = Math.floor(time - LOCAL_NOON);
    for (let night = latest; night > latest - 4; night--) {
      const chance = (_a2 = SNOW_CHANCE[climateAt(night + LOCAL_NOON + 0.5).name]) != null ? _a2 : 0;
      if (!(hash(night, 4421) < chance))
        continue;
      const age = time - (night + LOCAL_NOON + SNOW_FALLS);
      lying = Math.max(lying, age < 0 ? smooth(-0.1, 0, age) : Math.exp(-age / SNOW_FADE_DAYS));
    }
    return lying;
  }
  function witchingAt(time) {
    const day = (time % solarYear + solarYear) % solarYear;
    const start = solarMonths.length * monthLength, span = solarYear - start;
    if (day < start)
      return 0;
    return Math.pow(Math.sin(Math.PI * (day - start) / span), 0.6);
  }
  function fogState(fog, time) {
    const climate = climateAt(time);
    const spell = spellAt(time);
    const high = highDayAt(time);
    const top = high ? HIGH_DAY_TOP_KM : climate.top + 0.02 * (spell - 1);
    return {
      level: mix(FOG_LOW_KM, top, Math.pow(fog, 0.8)),
      amount: smooth(0.02, 0.3, fog),
      haze: climate.haze * clamp2(1.25 - 0.5 * spell, 0, 1),
      tone: climate.tone,
      climate,
      spell,
      high,
      solarDay: (time % solarYear + solarYear) % solarYear,
      rime: clamp2(-1.5 * climate.tone - 0.5, 0, 1) * smooth(0.45, 0.85, fog),
      snow: snowAt(time),
      witching: witchingAt(time)
    };
  }
  function createFogClock(sky) {
    let lastTime = null, last = null;
    return (time) => {
      if (time !== lastTime) {
        lastTime = time;
        last = fogState(fogAt(time, sky), time);
      }
      return last;
    };
  }
  var MIST_WIND_HEADING = 0.6;
  var MIST_WIND_SWING = 0.45;
  var MIST_WIND_SPEED = 45e-4;
  var MIST_DRIFT_WRAP = 2e3;
  function windAt(seconds, climate = null) {
    var _a2;
    const gust = (_a2 = climate == null ? void 0 : climate.gust) != null ? _a2 : 0.4;
    const mean = climate ? climate.wind / 1e3 : MIST_WIND_SPEED;
    const heading = MIST_WIND_HEADING + MIST_WIND_SWING * (0.5 + gust) / 0.9 * 2 * (noise(seconds / 700, 3.1) - 0.5);
    const speed = mean * (1 - gust + 2 * gust * noise(seconds / 90, 7.7));
    return { direction: [Math.cos(heading), Math.sin(heading)], speed };
  }
  function createMistWind() {
    let last = null;
    const drift = [0, 0];
    return (seconds, climate = null, witching = 0) => {
      const wind = windAt(seconds, climate);
      const dt = last === null ? 0 : clamp2(seconds - last, 0, 0.25);
      last = seconds;
      const along = 1 - 2 * witching;
      drift[0] = (drift[0] + along * wind.direction[0] * wind.speed * dt) % MIST_DRIFT_WRAP;
      drift[1] = (drift[1] + along * wind.direction[1] * wind.speed * dt) % MIST_DRIFT_WRAP;
      return { drift: [drift[0], drift[1]], direction: wind.direction, speed: wind.speed };
    };
  }

  // js/oikoumene/camera.js
  var ZOOM_PER_PIXEL2 = 0.02;
  var ZOOM_TAU_MS2 = 220;
  var PAN_WEIGHT_MS2 = 300;
  var FOV_MIN = 20 * rad2;
  var FOV_MAX = 78 * rad2;
  var ALTITUDE_LIMIT = 89.9 * rad2;
  var KEY_PAN_STEP = 8 * rad2;
  var KEY_FOV_STEP = 3 * rad2;
  var WHEEL_LIMIT = 150;
  var ZOOM_SNAP = 0.01 * rad2;
  var SETTLE_POSITION = 1e-4;
  var SETTLE_VELOCITY = 1e-6;
  var clampFov = (fov) => clamp2(fov, FOV_MIN, FOV_MAX);
  var clampAltitude = (altitude) => clamp2(altitude, -ALTITUDE_LIMIT, ALTITUDE_LIMIT);
  var wrapBearing = (bearing) => wrap(bearing, tau);
  function nearestBearing(goal, state) {
    return goal + tau * Math.round((state - goal) / tau);
  }
  function springStep(position, velocity, goal, dt) {
    if (PAN_WEIGHT_MS2 <= 0)
      return { position: goal, velocity: 0 };
    const omega = 2 / PAN_WEIGHT_MS2, x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = position - goal, temp = (velocity + omega * change) * dt;
    return {
      position: goal + (change + temp) * decay,
      velocity: (velocity - omega * temp) * decay
    };
  }
  function easeZoom(fov, goal, dt) {
    const next = fov + (goal - fov) * (1 - Math.exp(-dt / ZOOM_TAU_MS2));
    return Math.abs(goal - next) < ZOOM_SNAP ? goal : next;
  }
  function wheelPixels({ deltaY, deltaMode }, viewportHeight) {
    const dy = deltaY * (deltaMode === 1 ? 33 : deltaMode === 2 ? viewportHeight : 1);
    return clamp2(dy, -WHEEL_LIMIT, WHEEL_LIMIT);
  }
  var pinchFov = (startFov, startDistance, distance2) => clampFov(startFov * startDistance / distance2);
  var VIEW_OVERRIDES = {
    near: { azimuth: 300, elevation: 55 },
    pole: { azimuth: 181, elevation: 11 },
    alsos: { azimuth: 265, elevation: 4 },
    rim: { azimuth: 253, elevation: -3 },
    far: { azimuth: 303, elevation: 14 }
  };
  function siteViewDegrees(siteKey) {
    var _a2;
    const site = sites[siteKey];
    if (!site)
      throw new Error(`Unknown observation site: ${siteKey}`);
    const view = (_a2 = VIEW_OVERRIDES[siteKey]) != null ? _a2 : site;
    return { azimuth: view.azimuth, elevation: view.elevation };
  }
  function siteDefaults(siteKey) {
    const view = siteViewDegrees(siteKey);
    return { bearing: view.azimuth * rad2, altitude: view.elevation * rad2 };
  }
  var settled = (position, velocity, goal) => Math.abs(goal - position) < SETTLE_POSITION && Math.abs(velocity) < SETTLE_VELOCITY;
  function createSurfaceCamera({ bearing, altitude, fieldOfView: fieldOfView3 }) {
    const state = {
      bearing: wrapBearing(bearing),
      altitude: clampAltitude(altitude),
      fieldOfView: clampFov(fieldOfView3)
    };
    const goal = { bearing: state.bearing, altitude: state.altitude };
    const velocity = { bearing: 0, altitude: 0 };
    let fovGoal = state.fieldOfView;
    const pointers = /* @__PURE__ */ new Map();
    let drag = null;
    let pinch = null;
    function setGoalAndState(view) {
      state.bearing = goal.bearing = wrapBearing(view.bearing);
      state.altitude = goal.altitude = clampAltitude(view.altitude);
      velocity.bearing = velocity.altitude = 0;
    }
    function step(dt) {
      goal.bearing = nearestBearing(goal.bearing, state.bearing);
      const bearing2 = springStep(state.bearing, velocity.bearing, goal.bearing, dt);
      const altitude2 = springStep(state.altitude, velocity.altitude, goal.altitude, dt);
      const snapBearing = settled(bearing2.position, bearing2.velocity, goal.bearing);
      const snapAltitude = settled(altitude2.position, altitude2.velocity, goal.altitude);
      state.bearing = wrapBearing(snapBearing ? goal.bearing : bearing2.position);
      state.altitude = clampAltitude(snapAltitude ? goal.altitude : altitude2.position);
      velocity.bearing = snapBearing ? 0 : bearing2.velocity;
      velocity.altitude = snapAltitude ? 0 : altitude2.velocity;
      state.fieldOfView = easeZoom(state.fieldOfView, fovGoal, dt);
    }
    function reset(siteKey) {
      const defaults = siteDefaults(siteKey);
      setGoalAndState(defaults);
    }
    function setView(view) {
      setGoalAndState(view);
      state.fieldOfView = fovGoal = clampFov(view.fieldOfView);
    }
    function pinchGeometry() {
      const [a, b] = [...pointers.values()];
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    }
    function onPointerDown(e) {
      if (e.button !== 0 || pointers.size >= 2)
        return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      attachedCanvas.setPointerCapture(e.pointerId);
      if (pointers.size === 1) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      } else {
        drag = null;
        pinch = { startDistance: pinchGeometry(), startFov: state.fieldOfView };
      }
    }
    function onPointerMove(e) {
      const p = pointers.get(e.pointerId);
      if (!p)
        return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pinch && pointers.size === 2) {
        fovGoal = pinchFov(pinch.startFov, pinch.startDistance, pinchGeometry());
        return;
      }
      if (drag && drag.id === e.pointerId) {
        const sensitivity = state.fieldOfView / Math.max(attachedCanvas.clientHeight, 1);
        goal.bearing += (drag.x - e.clientX) * sensitivity;
        goal.altitude = clampAltitude(goal.altitude + (e.clientY - drag.y) * sensitivity);
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
    }
    function release(e) {
      if (!pointers.has(e.pointerId))
        return;
      pointers.delete(e.pointerId);
      if (drag && drag.id === e.pointerId)
        drag = null;
      if (pinch && pointers.size < 2)
        pinch = null;
    }
    function onKeyDown(e) {
      switch (e.key) {
        case "ArrowLeft":
          goal.bearing -= KEY_PAN_STEP;
          break;
        case "ArrowRight":
          goal.bearing += KEY_PAN_STEP;
          break;
        case "ArrowUp":
          goal.altitude = clampAltitude(goal.altitude + KEY_PAN_STEP);
          break;
        case "ArrowDown":
          goal.altitude = clampAltitude(goal.altitude - KEY_PAN_STEP);
          break;
        case "+":
        case "=":
          fovGoal = clampFov(fovGoal - KEY_FOV_STEP);
          break;
        case "-":
          fovGoal = clampFov(fovGoal + KEY_FOV_STEP);
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    function onWheel(e) {
      e.preventDefault();
      const dy = wheelPixels(e, attachedCanvas.clientHeight);
      if (!dy)
        return;
      fovGoal = clampFov(fovGoal + dy * ZOOM_PER_PIXEL2 * rad2);
    }
    let attachedCanvas = null;
    function attach(canvas2) {
      attachedCanvas = canvas2;
      const listeners = [
        ["pointerdown", onPointerDown],
        ["pointermove", onPointerMove],
        ["pointerup", release],
        ["pointercancel", release],
        ["lostpointercapture", release],
        ["keydown", onKeyDown],
        ["wheel", onWheel, { passive: false }]
      ];
      for (const [type, fn, options] of listeners)
        canvas2.addEventListener(type, fn, options);
      return function detach() {
        for (const [type, fn, options] of listeners)
          canvas2.removeEventListener(type, fn, options);
        pointers.clear();
        drag = null;
        pinch = null;
        attachedCanvas = null;
      };
    }
    return { state, step, reset, attach, setView };
  }

  // js/oikoumene/sim/globe.js
  var sin4 = Math.sin;
  var cos4 = Math.cos;
  var globeHeightScale = 3e-5;
  function globeConstants(maps) {
    const globePeakMetres = maps.elevation.reduce((highest, metres) => Math.max(highest, metres), 0);
    const globeOuterRadius = 1.005 + globePeakMetres * globeHeightScale;
    return { globeHeightScale, globePeakMetres, globeOuterRadius };
  }
  function globeRadiusAt(latitude, longitude, maps) {
    const x = wrap(longitude / tau + 0.5, 1) * maps.width - 0.5;
    const y = clamp2((0.5 - latitude / Math.PI) * maps.height - 0.5, 0, maps.height - 1);
    const left = wrap(Math.floor(x), maps.width);
    const right = (left + 1) % maps.width;
    const north = Math.floor(y) * maps.width;
    const south = Math.min(Math.floor(y) + 1, maps.height - 1) * maps.width;
    const fraction = x - Math.floor(x);
    const metres = mix(mix(maps.elevation[north + left], maps.elevation[north + right], fraction), mix(maps.elevation[south + left], maps.elevation[south + right], fraction), y - Math.floor(y));
    return 1 + Math.max(0, metres) * globeHeightScale;
  }
  function cameraBasis(yaw, pitch) {
    const view = [cos4(pitch) * cos4(yaw), cos4(pitch) * sin4(yaw), sin4(pitch)];
    const right = [-sin4(yaw), cos4(yaw), 0];
    return { view, right, up: cross2(view, right) };
  }
  var constantsCache = /* @__PURE__ */ new WeakMap();
  function cachedConstants(maps) {
    if (!constantsCache.has(maps))
      constantsCache.set(maps, globeConstants(maps));
    return constantsCache.get(maps);
  }
  function globeRay(u, v, basis, maps) {
    const { globeOuterRadius: Ro } = cachedConstants(maps);
    const s2 = u * u + v * v;
    if (s2 >= Ro * Ro)
      return null;
    const { view, right, up } = basis;
    const p = [0, 1, 2].map((i) => u * right[i] + v * up[i]);
    let lat = 0, lon = 0;
    const under = (d) => {
      const x = p[0] + d * view[0], y = p[1] + d * view[1], z = p[2] + d * view[2];
      const r = Math.sqrt(s2 + d * d);
      lat = Math.asin(clamp2(z / r, -1, 1));
      lon = Math.atan2(y, x);
      return r <= globeRadiusAt(lat, lon, maps) + 1e-7;
    };
    const near = Math.sqrt(Ro * Ro - s2);
    const far = s2 < 1 ? Math.sqrt(1 - s2) : -near;
    const stepSize = s2 < 0.88 ? 0.036 : 0.018;
    const steps = Math.max(4, Math.ceil((near - far) / stepSize));
    let above = near, below = null;
    for (let i = 1; i <= steps; i++) {
      const d = mix(near, far, i / steps);
      if (under(d)) {
        below = d;
        break;
      }
      above = d;
    }
    if (below === null)
      return null;
    for (let k = 0; k < 5; k++) {
      const m = 0.5 * (above + below);
      if (under(m))
        below = m;
      else
        above = m;
    }
    under(below);
    return { depth: below, lat, lon };
  }

  // js/oikoumene/diagrams.js
  var sin5 = Math.sin;
  var cos5 = Math.cos;
  var hypot = Math.hypot;
  var stars = Array.from({ length: 1700 }, (_, i) => {
    const z = 2 * hash(i, 357) - 1, theta = tau * hash(i, 122), ring = Math.sqrt(1 - z * z);
    return { direction: [ring * cos5(theta), ring * sin5(theta), z], l: hash(i, 721) ** 3 };
  });
  function drawStars(ctx, width, height, { forward, right, up }, focalLength, transform, visibility) {
    ctx.fillStyle = "#e8ddff";
    for (const star of stars) {
      const direction = transform ? transform(star.direction) : star.direction;
      const depth = dot2(direction, forward);
      if (depth <= 0)
        continue;
      const x = width / 2 + focalLength * dot2(direction, right) / depth;
      const y = height / 2 - focalLength * dot2(direction, up) / depth;
      if (x < 0 || x >= width || y < 0 || y >= height)
        continue;
      ctx.globalAlpha = star.l * (visibility ? visibility(direction) : 1);
      const size = 0.65 + star.l * 0.85;
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
  }
  function drawSpace(ctx, width, height, camera) {
    ctx.fillStyle = "#040309";
    ctx.fillRect(0, 0, width, height);
    drawStars(ctx, width, height, __spreadProps(__spreadValues({}, camera), { forward: camera.view.map((value) => -value) }), height / 2);
  }
  var plainColour = [0.42, 0.36, 0.55];
  var rimColour = [0.63, 0.32, 0.81];
  function litSphere(sun, ambient) {
    return (nx, ny, nz, limb, rgb) => {
      const sunlit = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
      const lighting = ambient + (1.025 - ambient) * sunlit ** 0.69;
      const edge = 0.29 * limb ** 4 * sunlit;
      for (let i = 0; i < 3; i++)
        rgb[i] = mix(plainColour[i] * lighting, rimColour[i], edge);
    };
  }
  function drawDrakon(ctx, center, radius, camera, axes, sun, art) {
    const { devicePixelRatio, paintOpts, raster } = art;
    const size = Math.min(240, Math.max(12, Math.ceil(radius * 2 * Math.min(devicePixelRatio || 1, 2))));
    if (raster.canvas.width !== size || !raster.pixels) {
      raster.canvas.width = raster.canvas.height = size;
      raster.pixels = raster.context.createImageData(size, size);
    }
    const paint = paintOpts.cloud ? drakonSurface(axes, sun, 0.17, paintOpts) : litSphere(sun, 0.17);
    const { view, right, up } = camera;
    const { data } = raster.pixels;
    const rgb = [0, 0, 0];
    for (let row = 0; row < size; row++) {
      const v = 1 - 2 * (row + 0.5) / size;
      for (let col = 0; col < size; col++) {
        const u = 2 * (col + 0.5) / size - 1;
        const r2 = u * u + v * v, i = (row * size + col) * 4;
        if (r2 >= 1) {
          data[i + 3] = 0;
          continue;
        }
        const z = Math.sqrt(1 - r2);
        paint(u * right[0] + v * up[0] + z * view[0], u * right[1] + v * up[1] + z * view[1], u * right[2] + v * up[2] + z * view[2], 1 - z, rgb);
        const rim = 0.085 * (1 - z) ** 8;
        data[i] = (rgb[0] + rim) * 255;
        data[i + 1] = (rgb[1] + rim * 0.6) * 255;
        data[i + 2] = (rgb[2] + rim * 1.5) * 255;
        data[i + 3] = 255 * clamp2((1 - Math.sqrt(r2)) * size / 2, 0, 1);
      }
    }
    raster.context.putImageData(raster.pixels, 0, 0);
    ctx.drawImage(raster.canvas, center[0] - radius, center[1] - radius, 2 * radius, 2 * radius);
  }
  function canvasFrame(element, devicePixelRatio) {
    const width = element.clientWidth;
    const height = element.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
    if (element.width !== pixelWidth || element.height !== pixelHeight) {
      element.width = pixelWidth;
      element.height = pixelHeight;
    }
    const ctx = element.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = "11px system-ui, sans-serif";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    return { ctx, width, height };
  }
  function strokePath(ctx, points, color, dash = [], lineWidth = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dash);
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function disc(ctx, [x, y], radius, color, outline) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    if (color) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  function drawSolarOrbit(element, geometry, camera, art) {
    const { ctx, width, height } = canvasFrame(element, art.devicePixelRatio);
    if (!width || !height)
      return;
    ctx.font = "12px system-ui, sans-serif";
    const center = [width * 0.5, height * 0.5];
    const basis = cameraBasis(camera.yaw, camera.pitch);
    const { right, up } = basis;
    drawSpace(ctx, width, height, basis);
    const apsis = geometry.solar.longitude - geometry.solar.anomaly + Math.PI;
    const diagramEccentricity = 0.46;
    const majorAxis = [cos5(apsis), sin5(apsis), 0];
    const radius = Math.min(height * 0.42 / (1 + diagramEccentricity * Math.abs(dot2(majorAxis, up))), width * 0.27);
    const project = (vector) => [center[0] + radius * dot2(vector, right), center[1] - radius * dot2(vector, up)];
    const atAngle = (anomaly) => {
      const r = (1 - diagramEccentricity ** 2) / (1 + diagramEccentricity * cos5(anomaly));
      return project([r * cos5(apsis + anomaly), r * sin5(apsis + anomaly), 0]);
    };
    const giant = atAngle(geometry.solar.anomaly);
    strokePath(ctx, Array.from({ length: 97 }, (_, i) => atAngle(i * tau / 96)), "#806990");
    drawArrow(ctx, atAngle(0.47), atAngle(0.65), "#e0b7ef");
    strokePath(ctx, [center, giant], "#a07b63", [], 1.2);
    const nodeLength = Math.min(radius * 0.63, width * 0.13);
    const nodeEnds = (node) => {
      const axis = [cos5(node), sin5(node), 0];
      return [-1, 1].map((sign) => [
        giant[0] + sign * dot2(axis, right) * nodeLength,
        giant[1] - sign * dot2(axis, up) * nodeLength
      ]);
    };
    strokePath(ctx, nodeEnds(geometry.nodes.actual), "#d2a2f3", [], 1.8);
    drawEschara(ctx, center, 9);
    const toward = [cos5(geometry.solar.longitude), sin5(geometry.solar.longitude), 0];
    drawDrakon(ctx, giant, Math.min(17, height * 0.087), basis, geometry.drakonAxes, toward, art);
  }
  function drawEschara(ctx, center, radius) {
    const glow = ctx.createRadialGradient(...center, radius * 0.4, ...center, radius * 4.2);
    glow.addColorStop(0, "#fff4d5");
    glow.addColorStop(0.22, "#ffd48cb8");
    glow.addColorStop(0.52, "#f6a35c4a");
    glow.addColorStop(1, "#e88a4100");
    disc(ctx, center, radius * 4.2, glow);
    disc(ctx, center, radius, "#ffdda4");
    disc(ctx, center, radius * 0.72, "#fffbed");
  }
  var auroraFloor = 1e-3;
  var auroraHalo = { width: 5, factor: 0.18 };
  var auroraCore = { width: 1.2, factor: 0.55 };
  var auroraFootprint = { radius: 3, factor: 0.6 };
  var tubeRGB = (along, whiten = 0) => tubeColour(along).map((value) => Math.round(255 * (value + (1 - value) * whiten)));
  var auroraAlpha = (factor, intensity) => clamp2(factor * intensity / BASELINE * 0.5, 0, 1);
  var rgba = (colour, alpha) => `rgba(${colour[0]},${colour[1]},${colour[2]},${alpha})`;
  function auroraSegments(arcs, depth) {
    const back = [], front = [];
    for (const arc2 of arcs) {
      for (let i = 1; i < arc2.length; i++) {
        const segment = [arc2[i - 1], arc2[i], (i - 0.5) / (arc2.length - 1)];
        (depth(segment[0]) + depth(segment[1]) <= 0 ? back : front).push(segment);
      }
    }
    return { back, front };
  }
  function strokeAuroraSegments(ctx, segments, project, glow) {
    for (const [a, b, along] of segments) {
      const points = [project(a), project(b)];
      const pulse = tubePulse(along, glow.seconds, glow.surge);
      const boost = 1 + 1.5 * pulse;
      strokePath(ctx, points, rgba(tubeRGB(along), auroraAlpha(auroraHalo.factor * boost, glow.intensity)), [], auroraHalo.width * (1 + 0.4 * pulse));
      strokePath(ctx, points, rgba(tubeRGB(along, 0.3 * Math.min(1, pulse)), auroraAlpha(auroraCore.factor * boost, glow.intensity)), [], auroraCore.width);
    }
  }
  function drawMoonOrbit(element, geometry, coverage, camera, following, zenith, art, aurora = null) {
    const { ctx, width, height } = canvasFrame(element, art.devicePixelRatio);
    if (!width || !height)
      return;
    ctx.font = "12px system-ui, sans-serif";
    const toward = [cos5(geometry.solar.longitude), sin5(geometry.solar.longitude), 0];
    const center = [width * 0.5, height * 0.5];
    if (following) {
      const [x, y, z] = geometry.moon;
      camera.yaw = Math.atan2(y, x);
      camera.pitch = Math.atan2(z, hypot(x, y));
    }
    const basis = cameraBasis(camera.yaw, camera.pitch);
    const { view, right, up } = basis;
    drawSpace(ctx, width, height, basis);
    const scale = Math.min(height * 0.39, width * 0.32);
    const project = (vector) => [center[0] + scale * dot2(vector, right), center[1] - scale * dot2(vector, up)];
    const depth = (vector) => dot2(vector, view);
    const glow = (aurora == null ? void 0 : aurora.tube) && aurora.intensity > auroraFloor ? aurora : null;
    const arcs = glow ? [glow.tube.north, glow.tube.south].map((arc2) => arc2.map((point2) => geometry.toSolarPlane(point2.map((value) => value / distance)))) : [];
    const segments = glow ? auroraSegments(arcs, depth) : null;
    const circle = Array.from({ length: 81 }, (_, i) => {
      const a = i * tau / 80;
      return [cos5(a), sin5(a), 0];
    });
    const orbit = circle.map((_, i) => geometry.toSolarPlane(orbitPoint(tau * i / 80)));
    const bodyRadius = scale * giantRadius / distance;
    const sx = dot2(toward, right), sy = -dot2(toward, up);
    const projection = hypot(sx, sy);
    if (projection > 0.08) {
      const x = sx / projection, y = sy / projection;
      const inset = Math.min(width, height) * 0.09;
      const limit = Math.min((width / 2 - inset) / Math.abs(x), (height / 2 - inset) / Math.abs(y));
      const offset2 = Math.min(scale * 1.9, limit);
      ctx.globalAlpha = smooth(0.08, 0.28, projection);
      drawEschara(ctx, [center[0] + x * offset2, center[1] + y * offset2], 6.5 / geometry.solar.range);
      ctx.globalAlpha = 1;
    }
    strokePath(ctx, circle.map(project), "#a490b495", [3, 4]);
    strokePath(ctx, orbit.map(project), "#9974b2", [], 1.45);
    const moonRadiusOnScreen = Math.max(5.5, scale * moonRadius / distance * 1.2);
    const moonInFront = depth(geometry.moon) >= 0;
    if (!following && !moonInFront)
      drawOrbitMoon(ctx, project, depth, geometry, coverage, scale, moonRadiusOnScreen, zenith);
    if (glow)
      strokeAuroraSegments(ctx, segments.back, project, glow);
    drawDrakon(ctx, center, bodyRadius, basis, geometry.drakonAxes, toward, art);
    for (let i = 1; i < orbit.length; i++) {
      if (depth(orbit[i - 1]) + depth(orbit[i]) > 0) {
        strokePath(ctx, [project(orbit[i - 1]), project(orbit[i])], "#d2a2f3", [], 2);
      }
    }
    if (glow) {
      strokeAuroraSegments(ctx, segments.front, project, glow);
      for (const arc2 of arcs) {
        const foot = arc2[arc2.length - 1];
        if (depth(foot) >= 0)
          disc(ctx, project(foot), auroraFootprint.radius, rgba(tubeRGB(1), auroraAlpha(auroraFootprint.factor, glow.intensity)));
      }
    }
    if (!following && moonInFront)
      drawOrbitMoon(ctx, project, depth, geometry, coverage, scale, moonRadiusOnScreen, zenith);
  }
  function drawOrbitMoon(ctx, project, depth, geometry, coverage, scale, moonRadiusOnScreen, zenith) {
    const moon = project(geometry.moon);
    const eclipsed = coverage > 1e-3;
    if (eclipsed)
      disc(ctx, moon, 12, "#e9bbfa30", "#ecbdf6");
    disc(ctx, moon, moonRadiusOnScreen, eclipsed ? "#a882c6" : "#d6c8e6", "#f6e7ff");
    const axis = geometry.toSurfaceFrame([0, 0, 1]);
    const axisLength = (moonRadiusOnScreen + 9) / scale;
    const poles = [-1, 1].map((sign) => project(geometry.moon.map((coordinate, i) => coordinate + sign * axis[i] * axisLength)));
    const axisColor = "#eee6f49e";
    if (hypot(poles[1][0] - poles[0][0], poles[1][1] - poles[0][1]) < 3) {
      disc(ctx, moon, 2, null, axisColor);
    } else {
      strokePath(ctx, poles, "#30243e", [2, 2], 2.2);
      strokePath(ctx, poles, axisColor, [2, 2], 1);
    }
    const normal = geometry.toSurfaceFrame(zenith);
    const normalPoint = (length) => project(geometry.moon.map((coordinate, i) => coordinate + normal[i] * length));
    const foot = normalPoint(moonRadiusOnScreen / scale);
    const tip = normalPoint((moonRadiusOnScreen + 28) / scale);
    strokePath(ctx, [foot, tip], "#ffce86", depth(normal) < 0 ? [3, 2] : [], 2);
    disc(ctx, tip, 2.3, "#ffce86", "#3b2542");
  }
  function drawArrow(ctx, start, end, color) {
    const dx = end[0] - start[0], dy = end[1] - start[1];
    const length = hypot(dx, dy);
    if (length < 1)
      return;
    const x = dx / length, y = dy / length;
    strokePath(ctx, [start, end], color, [], 1.6);
    strokePath(ctx, [
      [end[0] - 7 * x + 4 * y, end[1] - 7 * y - 4 * x],
      end,
      [end[0] - 7 * x - 4 * y, end[1] - 7 * y + 4 * x]
    ], color, [], 1.6);
  }
  var viewDefaults = {
    systemOrbit: { yaw: -tau / 4, pitch: tau / 4 },
    moonOrbit: { yaw: epochLongitude + 56 * rad2, pitch: 32 * rad2 }
  };
  function shadowIndex(reading) {
    if (reading.coverage >= 0.999)
      return 3;
    if (reading.coverage > 1e-3)
      return 2;
    return alt(reading.sun) > -reading.solar.radius ? 0 : 1;
  }
  var fieldOfView = tau / 4;
  var keySteps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  var keyStep = 8 * rad2;
  var pitchLimit = tau / 4;
  var defaultOffscreen = () => document.createElement("canvas");
  function createDiagrams({
    solarCanvas,
    moonCanvas,
    followButton,
    resetButtons = [],
    cameras,
    followMoon = false,
    onChange = () => {
    },
    getDevicePixelRatio = () => globalThis.devicePixelRatio,
    makeOffscreen = defaultOffscreen
  }) {
    const toRadians2 = ({ yaw, pitch }) => ({ yaw: yaw * rad2, pitch: pitch * rad2 });
    const views = {
      systemOrbit: toRadians2(cameras.systemOrbit),
      moonOrbit: toRadians2(cameras.moonOrbit)
    };
    let followingMoon = !!followMoon;
    const visible = { eschara: true, drakon: true };
    const rasters = {
      eschara: makeRaster(makeOffscreen),
      drakon: makeRaster(makeOffscreen)
    };
    const listeners = [];
    const listen = (target, type, fn) => {
      target.addEventListener(type, fn);
      listeners.push(() => target.removeEventListener(type, fn));
    };
    let last = null;
    const artFor = (key) => ({
      devicePixelRatio: getDevicePixelRatio(),
      paintOpts: { rotation: cloudRotation(last.time), cloud: last.cloud, weather: last.weather },
      raster: rasters[key]
    });
    function drawSolar() {
      drawSolarOrbit(solarCanvas, last.geometry, views.systemOrbit, artFor("eschara"));
    }
    function drawMoon() {
      var _a2, _b2;
      const { reading, geometry, location: location2 } = last;
      drawMoonOrbit(moonCanvas, geometry, reading.coverage, views.moonOrbit, followingMoon, location2.zenith, artFor("drakon"), { tube: last.tube, intensity: last.aurora, seconds: (_b2 = (_a2 = last.weather) == null ? void 0 : _a2.seconds) != null ? _b2 : 0, surge: surgeLevel(last.time) });
      const shadows = moonCanvas.dataset.labelShadows.split("|");
      const shadow = shadows[shadowIndex(reading)];
      moonCanvas.setAttribute("aria-label", moonCanvas.dataset.labelTemplate.split("{shadow}").join(shadow));
    }
    function redraw(id) {
      if (!last)
        return;
      if (id === "systemOrbit" && visible.eschara)
        drawSolar();
      if (id === "moonOrbit" && visible.drakon)
        drawMoon();
    }
    function setTracking(active) {
      followingMoon = active;
      followButton.setAttribute("aria-pressed", String(active));
    }
    function turnView(id, yaw, pitch) {
      if (id === "moonOrbit" && followingMoon)
        setTracking(false);
      const camera = views[id];
      camera.yaw = wrap(camera.yaw + yaw, tau);
      camera.pitch = clamp2(camera.pitch + pitch, -pitchLimit, pitchLimit);
      redraw(id);
      onChange();
    }
    const panels = [
      { id: "systemOrbit", element: solarCanvas },
      { id: "moonOrbit", element: moonCanvas }
    ];
    for (const { id, element } of panels) {
      let drag = null;
      listen(element, "pointerdown", (event) => {
        if (event.button !== 0 || drag)
          return;
        element.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      });
      listen(element, "pointermove", (event) => {
        if ((drag == null ? void 0 : drag.id) !== event.pointerId)
          return;
        const sensitivity = fieldOfView / Math.max(element.clientHeight, 1);
        turnView(id, (drag.x - event.clientX) * sensitivity, (event.clientY - drag.y) * sensitivity);
        drag.x = event.clientX;
        drag.y = event.clientY;
      });
      listen(element, "lostpointercapture", () => {
        drag = null;
      });
      listen(element, "keydown", (event) => {
        const step = keySteps[event.key];
        if (!step)
          return;
        event.preventDefault();
        turnView(id, step[0] * keyStep, step[1] * keyStep);
      });
    }
    listen(followButton, "click", () => {
      setTracking(!followingMoon);
      redraw("moonOrbit");
      onChange();
    });
    followButton.setAttribute("aria-pressed", String(followingMoon));
    for (const button of resetButtons) {
      const id = button.dataset.reset;
      if (!(id in viewDefaults))
        continue;
      listen(button, "click", () => {
        if (id === "moonOrbit")
          setTracking(false);
        views[id] = __spreadValues({}, viewDefaults[id]);
        redraw(id);
        onChange();
      });
    }
    return {
      draw({ time, reading, geometry, location: location2, cloud: cloud2, weather, tube = null, aurora = 0 }) {
        last = { time, reading, geometry, location: location2, cloud: cloud2, weather, tube, aurora };
        if (visible.eschara)
          drawSolar();
        if (visible.drakon)
          drawMoon();
      },
      setVisible(key, isVisible) {
        if (!(key in visible))
          throw new Error(`Unknown diagram: ${key}`);
        visible[key] = !!isVisible;
      },
      get cameras() {
        return {
          systemOrbit: { yaw: views.systemOrbit.yaw / rad2, pitch: views.systemOrbit.pitch / rad2 },
          moonOrbit: { yaw: views.moonOrbit.yaw / rad2, pitch: views.moonOrbit.pitch / rad2 }
        };
      },
      get followMoon() {
        return followingMoon;
      },
      destroy() {
        while (listeners.length)
          listeners.pop()();
      }
    };
  }
  function makeRaster(makeOffscreen) {
    const canvas2 = makeOffscreen();
    return { canvas: canvas2, context: canvas2.getContext("2d"), pixels: null };
  }

  // js/oikoumene/sim/orbit-geometry.js
  var sin6 = Math.sin;
  var cos6 = Math.cos;
  function orbitGeometry(time, solar = solarOrbitAt(time)) {
    const nodes = nodeAngles(time, solar);
    const frame = moonFrame(time);
    const ct = cos6(tilt), st = sin6(tilt);
    const rotatePlane = (node) => {
      const cn = cos6(node), sn = sin6(node);
      return ([x, y, z]) => {
        const inPlane = y * ct + z * st;
        return [x * cn - inPlane * sn, x * sn + inPlane * cn, -y * st + z * ct];
      };
    };
    const toSolarPlane = rotatePlane(nodes.actual);
    return {
      solar,
      nodes,
      toSolarPlane,
      drakonAxes: drakonAxes(frame, toSolarPlane),
      toSurfaceFrame: (vector) => toSolarPlane(frame.fromBody(vector)),
      moon: toSolarPlane(frame.moon)
    };
  }
  function surfaceLight(nx, ny, nz, sun, giant, radius, sineRadius) {
    if (nx * sun[0] + ny * sun[1] + nz * sun[2] <= -sineRadius)
      return 0;
    const gx = giant[0] - moonRadius * nx;
    const gy = giant[1] - moonRadius * ny;
    const gz = giant[2] - moonRadius * nz;
    const range2 = gx * gx + gy * gy + gz * gz;
    const towardSun = gx * sun[0] + gy * sun[1] + gz * sun[2];
    if (towardSun <= 0)
      return 1;
    const range3 = Math.sqrt(range2);
    const edge2 = range2 - towardSun * towardSun;
    const margin = range3 * sineRadius;
    if (edge2 < (giantRadius - margin) ** 2)
      return 3;
    if (edge2 > (giantRadius + margin) ** 2)
      return 1;
    const separation = Math.acos(clamp2(towardSun / range3, -1, 1));
    const cover = covered(separation, Math.asin(giantRadius / range3), radius);
    return cover >= 0.999 ? 3 : cover > 1e-3 ? 2 : 1;
  }

  // js/oikoumene/gl/globe.js
  var globeLight = [[0.62, 0.64, 0.78], [1.05, 1.04, 1.02], [0.86, 0.72, 0.93], [0.62, 0.44, 0.76]];
  var fieldOfView2 = tau / 4;
  var keySteps2 = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  var keyStep2 = 8 * rad2;
  var pitchLimit2 = tau / 4;
  var spotTolerance = 0.035;
  var resetView = { yaw: 0, pitch: 14 };
  var auroraFloor2 = 1e-3;
  var auroraInterval = 33;
  var vertexSource14 = `#version 300 es
layout(location = 0) in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;
  function fragmentSource14(mapWidth2, mapHeight2) {
    return `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uRelief;      // R32F raw metres, width x height, row 0 = north
uniform sampler2D uColors;      // RGBA8 surface colours
uniform sampler2D uShade;       // R32F hillshade (terrainShade)

uniform vec3 uView;
// Always 1: loop counts are multiplied by it so Direct3D's compiler cannot unroll them.
uniform int uOne;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uCentrePx;         // device px, gl_FragCoord space
uniform float uRadiusPx;        // device px per unit sphere radius
uniform vec3 uSun;              // body frame, unit
uniform vec3 uGiant;            // km, body frame, Drakon centre from the moon centre
uniform float uSolarRadius;
uniform float uSineRadius;
uniform float uOuter;           // globeOuterRadius (Ro)
uniform float uHeightScale;     // globeHeightScale
uniform float uGiantRadius;     // km
uniform float uMoonRadius;      // km
uniform vec3 uGlobeLight[4];
uniform vec3 uAuroraEntry[2];   // unit body-frame entry directions (north, south)
uniform float uAuroraI;         // intensity, 0 when there is no glow
// The Egregore (sim/egregore.js): its direction (body frame, unit; w 1 when shown) and its trail, newest first.
uniform vec4 uEgregore;
uniform vec3 uTrail[${EGREGORE_TRAIL}];
// The tube's colour where it enters the moon: its teal end (sim/aurora.js tubeColour).
const int EGREGORE_TRAIL = ${EGREGORE_TRAIL};
// Its colours: the amphilyke's cool glow, a lit face and a shaded one.
const vec3 EGREGORE_GLOW = vec3(.68, .76, .98);
const vec3 EGREGORE_LIT = vec3(.86, .89, .95), EGREGORE_SHADE = vec3(.46, .5, .6);
const vec3 AURORA_COLOR = vec3(${TUBE_TEAL.map((value) => value.toFixed(3)).join(", ")});

const float TAU = 6.283185307179586;
const float PI = 3.141592653589793;
const int MAP_W = ${mapWidth2};
const int MAP_H = ${mapHeight2};

out vec4 fragColor;

// globeRadiusAt: texel-centre bilinear on metres, then max(0, .) and the height scale.
float reliefRadius(float lat, float lon) {
  float f = lon / TAU + 0.5;
  f = f - floor(f);
  float x = f * float(MAP_W) - 0.5;
  float y = clamp((0.5 - lat / PI) * float(MAP_H) - 0.5, 0.0, float(MAP_H - 1));
  int xi = int(floor(x));
  int left = xi < 0 ? xi + MAP_W : xi;
  int right = left + 1;
  if (right >= MAP_W) right -= MAP_W;
  float fx = x - floor(x);
  int yi = int(floor(y));
  int southRow = min(yi + 1, MAP_H - 1);
  float fy = y - floor(y);
  float nw = texelFetch(uRelief, ivec2(left, yi), 0).r;
  float ne = texelFetch(uRelief, ivec2(right, yi), 0).r;
  float sw = texelFetch(uRelief, ivec2(left, southRow), 0).r;
  float se = texelFetch(uRelief, ivec2(right, southRow), 0).r;
  float metres = mix(mix(nw, ne, fx), mix(sw, se, fx), fy);
  return 1.0 + max(0.0, metres) * uHeightScale;
}

// One sample of the march (panels-map \xA72.4 under()). Sets lat/lon; true if the point is inside relief.
bool under(vec3 p, float s2, float d, out float lat, out float lon) {
  vec3 P = p + d * uView;
  float r = max(sqrt(s2 + d * d), 1e-9);
  lat = asin(clamp(P.z / r, -1.0, 1.0));
  lon = atan(P.y, P.x);
  return r <= reliefRadius(lat, lon) + 1e-7;
}

// covered() from handoff 253\u2013259.
float covered(float separation, float large, float small) {
  if (separation >= large + small) return 0.0;
  if (separation <= large - small) return 1.0;
  float a = acos(clamp((separation * separation + small * small - large * large) / (2.0 * separation * small), -1.0, 1.0));
  float b = acos(clamp((separation * separation + large * large - small * small) / (2.0 * separation * large), -1.0, 1.0));
  return clamp((small * small * (a - sin(a) * cos(a)) + large * large * (b - sin(b) * cos(b))) / (PI * small * small), 0.0, 1.0);
}

// surfaceLight (orbit-geometry.js): 0 night, 1 day, 2 partial, 3 total.
int surfaceLightState(vec3 n, vec3 sun, vec3 giant, float radius, float sineRadius) {
  if (dot(n, sun) <= -sineRadius) return 0;
  vec3 g = giant - uMoonRadius * n;
  float range2 = dot(g, g);
  float towardSun = dot(g, sun);
  if (towardSun <= 0.0) return 1;
  float range = sqrt(range2);
  float edge2 = range2 - towardSun * towardSun;
  float margin = range * sineRadius;
  float inner = uGiantRadius - margin;
  float outer = uGiantRadius + margin;
  if (edge2 < inner * inner) return 3;
  if (edge2 > outer * outer) return 1;
  float separation = acos(clamp(towardSun / range, -1.0, 1.0));
  float cover = covered(separation, asin(clamp(uGiantRadius / range, -1.0, 1.0)), radius);
  return cover >= 0.999 ? 3 : (cover > 0.001 ? 2 : 1);
}

// The Egregore's marker: a small diamond (an octahedron, point down, one side lit) hovering at its position, with a soft
// glow; nothing when it is round the back of the globe. Returns colour and coverage.
vec4 egregoreMarker() {
  if (uEgregore.w < .5 || dot(uEgregore.xyz, uView) < .05) return vec4(0.);
  vec3 at = uEgregore.xyz * (uOuter + .01);
  vec2 centre = uCentrePx + vec2(dot(at, uRight), dot(at, uUp)) * uRadiusPx;
  float size = max(8., uRadiusPx * .06);
  vec2 d = (gl_FragCoord.xy - centre) / size;
  float shape = abs(d.x) / .62 + abs(d.y);
  float body = 1. - smoothstep(.92, 1.02, shape);
  float glow = exp(-max(shape - 1., 0.) * 3.) * .45;
  vec3 face = mix(EGREGORE_SHADE, EGREGORE_LIT, step(d.x, 0.)) * (d.y > 0. ? 1. : .85);
  // The waist (its widest edge) catches the glow.
  face += EGREGORE_GLOW * .35 * (1. - smoothstep(0., .08, abs(d.y))) * body;
  return vec4(mix(EGREGORE_GLOW * glow, face, body), max(body, glow));
}
// The Egregore's trail on the surface at n: faint, fading toward its oldest end; 0\u20131.
float egregoreTrail(vec3 n) {
  if (uEgregore.w < .5) return 0.;
  float width = 1.6 / uRadiusPx, best = 0.;
  for (int i = 0; i < (EGREGORE_TRAIL - 1) * uOne; i++) {
    vec3 a = uTrail[i], b = uTrail[i + 1], ab = b - a;
    float l2 = dot(ab, ab);
    if (l2 < 1e-12) continue;
    float t = clamp(dot(n - a, ab) / l2, 0., 1.);
    float d = length(n - (a + ab * t));
    float age = (float(i) + t) / float(EGREGORE_TRAIL - 1);
    best = max(best, (1. - smoothstep(width * .5, width * 1.5, d)) * (1. - age) * .7);
  }
  return best;
}

void main() {
  vec4 marker = egregoreMarker();
  if (marker.a > .98) { fragColor = vec4(marker.rgb, 1.); return; }
  vec2 uv = (gl_FragCoord.xy - uCentrePx) / uRadiusPx;
  float s2 = dot(uv, uv);
  float Ro = uOuter;
  if (s2 >= Ro * Ro) { if (marker.a > .01) { fragColor = vec4(marker.rgb, marker.a); return; } discard; }
  vec3 p = uv.x * uRight + uv.y * uUp;
  float nearD = sqrt(Ro * Ro - s2);
  float farD = s2 < 1.0 ? sqrt(1.0 - s2) : -nearD;
  float stepSize = s2 < 0.88 ? 0.036 : 0.018;
  int steps = max(4, int(ceil((nearD - farD) / stepSize)));
  float aboveD = nearD;
  float belowD = 1e9;
  bool hit = false;
  float lat = 0.0;
  float lon = 0.0;
  for (int i = 1; i <= 96 * uOne; i++) {
    if (i > steps) break;
    float d = mix(nearD, farD, float(i) / float(steps));
    if (under(p, s2, d, lat, lon)) { belowD = d; hit = true; break; }
    aboveD = d;
  }
  if (!hit) { if (marker.a > .01) { fragColor = vec4(marker.rgb, marker.a); return; } discard; }
  for (int k = 0; k < 5; k++) {
    float m = 0.5 * (aboveD + belowD);
    if (under(p, s2, m, lat, lon)) belowD = m; else aboveD = m;
  }
  under(p, s2, belowD, lat, lon);

  float cl = cos(lat);
  vec3 n = vec3(cl * cos(lon), cl * sin(lon), sin(lat));
  int light = surfaceLightState(n, uSun, uGiant, uSolarRadius, uSineRadius);
  float fLon = lon / TAU + 0.5;
  fLon = fLon - floor(fLon);
  int mapCol = clamp(int(floor(fLon * float(MAP_W))), 0, MAP_W - 1);
  int mapRow = clamp(int(floor((0.5 - lat / PI) * float(MAP_H))), 0, MAP_H - 1);
  vec3 colour = texelFetch(uColors, ivec2(mapCol, mapRow), 0).rgb;
  float hillshade = texelFetch(uShade, ivec2(mapCol, mapRow), 0).r;
  float shading = (0.82 + 0.18 * max(0.0, dot(n, uView))) * hillshade;
  vec3 mul = light == 0 ? uGlobeLight[0] : (light == 1 ? uGlobeLight[1] : (light == 2 ? uGlobeLight[2] : uGlobeLight[3]));
  vec3 col = clamp(colour * mul * shading, 0.0, 1.0);
  // The aurora glow is added after the light multiply, so it survives daylight, and only on the
  // ray's hit point, so the relief occludes it.
  for (int i = 0; i < 2; i++) {
    float w = acos(clamp(dot(n, uAuroraEntry[i]), -1.0, 1.0)) / 0.09;
    col += AURORA_COLOR * uAuroraI * 1.4 * exp(-w * w);
  }
  col = mix(col, EGREGORE_GLOW, egregoreTrail(n));
  col = mix(col, marker.rgb, marker.a);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
  }
  var EGREGORE_TRAIL = 24;
  var uniformNames = [
    "uOne",
    "uRelief",
    "uColors",
    "uShade",
    "uView",
    "uRight",
    "uUp",
    "uCentrePx",
    "uRadiusPx",
    "uSun",
    "uGiant",
    "uSolarRadius",
    "uSineRadius",
    "uOuter",
    "uHeightScale",
    "uGiantRadius",
    "uMoonRadius",
    "uGlobeLight",
    "uAuroraEntry",
    "uAuroraI",
    "uEgregore",
    "uTrail"
  ];
  function setupGL(gl, maps, constants, made) {
    made.prog = program(gl, vertexSource14, fragmentSource14(maps.width, maps.height));
    made.vao = fullscreenTriangle(gl);
    const elevation = maps.elevation instanceof Float32Array ? maps.elevation : Float32Array.from(maps.elevation);
    made.textures.push(texture(gl, {
      width: maps.width,
      height: maps.height,
      internalFormat: gl.R32F,
      format: gl.RED,
      type: gl.FLOAT,
      data: elevation,
      filter: gl.NEAREST
    }));
    made.textures.push(texture(gl, {
      width: maps.width,
      height: maps.height,
      internalFormat: gl.RGBA8,
      format: gl.RGBA,
      type: gl.UNSIGNED_BYTE,
      data: maps.colors,
      filter: gl.NEAREST
    }));
    made.textures.push(texture(gl, {
      width: maps.width,
      height: maps.height,
      internalFormat: gl.R32F,
      format: gl.RED,
      type: gl.FLOAT,
      data: terrainShade(maps),
      filter: gl.NEAREST
    }));
    const uniforms = {};
    gl.useProgram(made.prog);
    for (const name of uniformNames)
      uniforms[name] = gl.getUniformLocation(made.prog, name);
    gl.uniform1i(uniforms.uRelief, 0);
    gl.uniform1i(uniforms.uColors, 1);
    gl.uniform1i(uniforms.uShade, 2);
    gl.uniform1i(uniforms.uOne, 1);
    gl.uniform1f(uniforms.uOuter, constants.globeOuterRadius);
    gl.uniform1f(uniforms.uHeightScale, constants.globeHeightScale);
    gl.uniform1f(uniforms.uGiantRadius, giantRadius);
    gl.uniform1f(uniforms.uMoonRadius, moonRadius);
    gl.uniform3fv(uniforms.uGlobeLight, globeLight.flat());
    return { prog: made.prog, vao: made.vao, textures: made.textures, uniforms };
  }
  function releaseGL(gl, { prog = null, vao = null, textures = [] } = {}) {
    var _a2;
    if (prog)
      gl.deleteProgram(prog);
    for (const texture2 of textures)
      gl.deleteTexture(texture2);
    if (vao)
      gl.deleteVertexArray(vao);
    (_a2 = gl.getExtension("WEBGL_lose_context")) == null ? void 0 : _a2.loseContext();
  }
  function createGlobe({
    canvas: canvas2,
    spots = [],
    maps,
    camera,
    onChange = () => {
    },
    resetButton = null,
    getDevicePixelRatio = () => globalThis.devicePixelRatio
  }) {
    const staticLabel = canvas2.getAttribute("aria-label");
    let view = { yaw: camera.yaw * rad2, pitch: camera.pitch * rad2 };
    let visible = true;
    let dirty = true;
    let renderedKey = null;
    let renderedAt = -Infinity;
    let renderedGlowing = false;
    let last = null;
    let destroyed = false;
    const listeners = [];
    const listen = (target, type, fn) => {
      target.addEventListener(type, fn);
      listeners.push(() => target.removeEventListener(type, fn));
    };
    const constants = globeConstants(maps);
    const spotData = spots.map((button) => {
      const site = sites[button.dataset.site];
      return { button, direction: site ? locationFor(site.lat, site.lon).zenith : null };
    });
    for (const { button } of spotData)
      button.hidden = true;
    let gpu = null;
    const made = { prog: null, vao: null, textures: [] };
    let gl = null;
    try {
      gl = canvas2.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: false });
      if (gl)
        gpu = __spreadValues({ gl }, setupGL(gl, maps, constants, made));
    } catch (error) {
      console.error("Moon globe disabled:", error);
      gpu = null;
      if (gl) {
        try {
          releaseGL(gl, made);
        } catch (releaseError) {
          console.error(releaseError);
        }
      }
    }
    function hideSpots() {
      var _a2;
      const doc2 = (_a2 = canvas2.ownerDocument) != null ? _a2 : globalThis.document;
      for (const { button } of spotData) {
        if ((doc2 == null ? void 0 : doc2.activeElement) === button)
          canvas2.focus();
        button.hidden = true;
      }
    }
    listen(canvas2, "webglcontextlost", (event) => {
      event.preventDefault();
      gpu = null;
      hideSpots();
      if (staticLabel != null)
        canvas2.setAttribute("aria-label", staticLabel);
    });
    function render({ time, reading, frame, siteKey, tube = null, aurora = 0, egregore = null }, ratio) {
      var _a2, _b2, _c2, _d2;
      const cssWidth = canvas2.clientWidth, cssHeight = canvas2.clientHeight;
      if (!cssWidth || !cssHeight)
        return false;
      const pixelWidth = Math.round(cssWidth * ratio), pixelHeight = Math.round(cssHeight * ratio);
      if (canvas2.width !== pixelWidth || canvas2.height !== pixelHeight) {
        canvas2.width = pixelWidth;
        canvas2.height = pixelHeight;
      }
      const { gl: gl2, prog, vao, textures, uniforms } = gpu;
      const basis = cameraBasis(view.yaw, view.pitch);
      const solar = (_a2 = reading == null ? void 0 : reading.solar) != null ? _a2 : solarOrbitAt(time);
      const bodyFrame = frame != null ? frame : moonFrame(time);
      const sun = starAt(time, bodyFrame, solar);
      const giant = bodyFrame.toBody(bodyFrame.moon).map((value) => -distance * value);
      const sineRadius = Math.sin(solar.radius);
      const Ro = constants.globeOuterRadius;
      const radius = Math.min(cssWidth * 0.43, cssHeight * 0.44, 0.49 * Math.min(cssWidth, cssHeight) / Ro);
      const center = [cssWidth / 2, cssHeight / 2];
      gl2.viewport(0, 0, pixelWidth, pixelHeight);
      gl2.useProgram(prog);
      gl2.uniform3fv(uniforms.uView, basis.view);
      gl2.uniform3fv(uniforms.uRight, basis.right);
      gl2.uniform3fv(uniforms.uUp, basis.up);
      gl2.uniform2f(uniforms.uCentrePx, pixelWidth / 2, pixelHeight / 2);
      gl2.uniform1f(uniforms.uRadiusPx, radius * ratio);
      const glowing = Boolean(tube) && aurora > auroraFloor2;
      const entries = tube ? [bodyFrame.toBody(tube.entry.north), bodyFrame.toBody(tube.entry.south)] : [[0, 0, 0], [0, 0, 0]];
      gl2.uniform3fv(uniforms.uAuroraEntry, [...entries[0], ...entries[1]]);
      gl2.uniform1f(uniforms.uAuroraI, glowing ? aurora : 0);
      gl2.uniform4f(uniforms.uEgregore, ...egregore ? egregore.vector : [0, 0, 1], egregore ? 1 : 0);
      gl2.uniform3fv(uniforms.uTrail, egregore ? egregore.trail.flat() : new Float32Array(EGREGORE_TRAIL * 3));
      gl2.uniform3fv(uniforms.uSun, sun);
      gl2.uniform3fv(uniforms.uGiant, giant);
      gl2.uniform1f(uniforms.uSolarRadius, solar.radius);
      gl2.uniform1f(uniforms.uSineRadius, sineRadius);
      textures.forEach((texture2, unit2) => {
        gl2.activeTexture(gl2.TEXTURE0 + unit2);
        gl2.bindTexture(gl2.TEXTURE_2D, texture2);
      });
      gl2.clearColor(0, 0, 0, 0);
      gl2.clear(gl2.COLOR_BUFFER_BIT);
      gl2.bindVertexArray(vao);
      gl2.drawArrays(gl2.TRIANGLES, 0, 3);
      const doc2 = (_b2 = canvas2.ownerDocument) != null ? _b2 : globalThis.document;
      for (const { button, direction } of spotData) {
        if (!direction) {
          button.hidden = true;
          continue;
        }
        const height = globeRadiusAt(alt(direction), Math.atan2(direction[1], direction[0]), maps);
        const horizontal = height * dot2(direction, basis.right);
        const vertical = height * dot2(direction, basis.up);
        const depth = height * dot2(direction, basis.view);
        const ray = globeRay(horizontal, vertical, basis, maps);
        const spotVisible = depth >= 0 && (ray === null || ray.depth <= depth + spotTolerance);
        if (!spotVisible && (doc2 == null ? void 0 : doc2.activeElement) === button)
          canvas2.focus();
        button.hidden = !spotVisible;
        if (spotVisible) {
          button.style.left = `${center[0] + radius * horizontal}px`;
          button.style.top = `${center[1] - radius * vertical}px`;
        }
      }
      const selected = (_c2 = spotData.find(({ button }) => button.dataset.site === siteKey)) == null ? void 0 : _c2.button;
      const centreState = surfaceLight(basis.view[0], basis.view[1], basis.view[2], sun, giant, solar.radius, sineRadius);
      const stateText = canvas2.dataset.labelStates.split("|")[centreState];
      const siteName = selected ? (_d2 = selected.getAttribute("aria-label")) != null ? _d2 : "" : "";
      const visibilityText = canvas2.dataset.labelVisibility.split("|")[!selected || selected.hidden ? 1 : 0];
      canvas2.setAttribute("aria-label", canvas2.dataset.labelTemplate.split("{state}").join(stateText).split("{site}").join(siteName).split("{visibility}").join(visibilityText));
      return true;
    }
    const currentRatio = () => Math.min(getDevicePixelRatio() || 1, 2);
    function refresh() {
      if (last)
        draw(last);
    }
    function turn(yaw, pitch) {
      view.yaw = wrap(view.yaw + yaw, tau);
      view.pitch = clamp2(view.pitch + pitch, -pitchLimit2, pitchLimit2);
      dirty = true;
      onChange();
      refresh();
    }
    let drag = null;
    listen(canvas2, "pointerdown", (event) => {
      if (event.button !== 0 || drag)
        return;
      canvas2.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    listen(canvas2, "pointermove", (event) => {
      if ((drag == null ? void 0 : drag.id) !== event.pointerId)
        return;
      const sensitivity = fieldOfView2 / Math.max(canvas2.clientHeight, 1);
      turn((drag.x - event.clientX) * sensitivity, (event.clientY - drag.y) * sensitivity);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    listen(canvas2, "lostpointercapture", () => {
      drag = null;
    });
    listen(canvas2, "keydown", (event) => {
      const step = keySteps2[event.key];
      if (!step)
        return;
      event.preventDefault();
      turn(step[0] * keyStep2, step[1] * keyStep2);
    });
    if (resetButton) {
      listen(resetButton, "click", () => {
        view = { yaw: resetView.yaw * rad2, pitch: resetView.pitch * rad2 };
        dirty = true;
        onChange();
        refresh();
      });
    }
    function draw(args) {
      var _a2, _b2, _c2, _d2;
      if (destroyed || !gpu || !visible)
        return;
      last = args;
      const ratio = currentRatio();
      const key = [args.time, view.yaw, view.pitch, args.siteKey, canvas2.clientWidth, canvas2.clientHeight, ratio].join("|");
      const glowing = Boolean(args.tube) && args.aurora > auroraFloor2;
      const now2 = (_d2 = args.now) != null ? _d2 : (_c2 = (_b2 = (_a2 = globalThis.performance) == null ? void 0 : _a2.now) == null ? void 0 : _b2.call(_a2)) != null ? _c2 : 0;
      if (glowing) {
        if (!dirty && now2 - renderedAt < auroraInterval)
          return;
      } else if (!dirty && key === renderedKey && !renderedGlowing) {
        return;
      }
      if (render(args, ratio)) {
        dirty = false;
        renderedKey = key;
        renderedAt = now2;
        renderedGlowing = glowing;
      }
    }
    return {
      draw,
      setVisible(next) {
        const shown = !!next;
        if (shown && !visible)
          dirty = true;
        visible = shown;
      },
      get camera() {
        return { yaw: view.yaw / rad2, pitch: view.pitch / rad2 };
      },
      destroy() {
        if (destroyed)
          return;
        destroyed = true;
        while (listeners.length)
          listeners.pop()();
        if (gpu) {
          releaseGL(gpu.gl, gpu);
          gpu = null;
        }
        for (const { button } of spotData)
          button.hidden = true;
        last = null;
      }
    };
  }

  // js/oikoumene/timeline.js
  var rateCurveScale = 0.015;
  var fastestRate = 12;
  var rateFromSlider = (s) => s === 1 ? fastestRate : rateCurveScale * Math.expm1(s * Math.log1p(fastestRate / rateCurveScale));
  function rateLabel(rate) {
    let text = "0 \xB7 Paused";
    if (rate > 0) {
      const [amount, unit2] = rate >= 1 ? [rate, "days"] : rate >= 1 / 24 ? [rate * 24, "hours"] : rate >= 1 / 1440 ? [rate * 1440, "min"] : [rate * 86400, "sec"];
      text = Number(amount.toPrecision(2)) + " " + unit2 + "/sec";
    }
    return text;
  }
  var spanFromZoom = (z) => calendarRound ** (1 - z);
  var zoomFromSpan = (span) => 1 - Math.log(span) / Math.log(calendarRound);
  function zoomLabel(span) {
    return span === calendarRound ? "Full round \xB7 52 years" : span >= solarYear * 2 ? Number((span / solarYear).toPrecision(2)) + " years" : span === 1 ? "1 day" : span < 2 ? Number(span.toPrecision(2)) + " days" : Math.round(span) + " days";
  }
  var centerWindow = (day, span) => clamp2(day - span / 2, 0, calendarRound - span);
  var isNewYear = (civil) => Math.abs(civil - Math.round(civil / eclipseYear) * eclipseYear) < 1e-8;
  function scrubKeyTarget(key, { day, shiftKey, windowStart, windowSpan, trackWidth }) {
    const offset2 = windowSpan / Math.max(100, trackWidth);
    const arrow = shiftKey ? 1 / 1440 : Math.max(offset2, 1 / 1440);
    switch (key) {
      case "ArrowLeft":
      case "ArrowDown":
        return day - arrow;
      case "ArrowRight":
      case "ArrowUp":
        return day + arrow;
      case "Home":
        return windowStart;
      case "End":
        return windowStart + windowSpan;
      case "PageUp":
        return (Math.ceil((day - 1e-8) / eclipseYear) - 1) * eclipseYear;
      case "PageDown":
        return (Math.floor((day + 1e-8) / eclipseYear) + 1) * eclipseYear;
      default:
        return null;
    }
  }
  function newYearSnap(clickDay, { windowStart, windowSpan, trackWidth }) {
    const pixelsPerDay = trackWidth / windowSpan;
    if (pixelsPerDay * eclipseYear < 26)
      return null;
    const newYear = Math.round(clickDay / eclipseYear) * eclipseYear;
    if (newYear >= windowStart - 1e-9 && newYear <= windowStart + windowSpan + 1e-9 && Math.abs(newYear - clickDay) * pixelsPerDay <= 5)
      return newYear;
    return null;
  }

  // js/oikoumene/state.js
  var defaultView = (key) => {
    const { azimuth, elevation } = siteViewDegrees(key);
    return { bearing: azimuth, altitude: elevation };
  };
  var STORAGE_KEY = "oikoumene-observatory";
  var DEFAULT_FOV = 62;
  var MAX_FOV = 78;
  var isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);
  var isUnit = (value) => isFiniteNumber(value) && value >= 0 && value <= 1;
  var isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  var defaultCameras = () => ({
    systemOrbit: { yaw: -90, pitch: 90 },
    moonOrbit: { yaw: epochLongitude / rad2 + 56, pitch: 32 },
    moonGlobe: { yaw: 0, pitch: 14 }
  });
  var restoreCamera = (value, fallback) => {
    if (!isPlainObject(value) || !isFiniteNumber(value.yaw) || !isFiniteNumber(value.pitch) || value.pitch < -90 || value.pitch > 90)
      return __spreadValues({}, fallback);
    const yaw = value.yaw >= 0 && value.yaw < 360 ? value.yaw : wrap(value.yaw, 360);
    return { yaw, pitch: value.pitch };
  };
  function defaultState({ narrow = false } = {}) {
    const site = defaultView(defaultSite);
    return {
      panels: { eschara: !narrow, drakon: !narrow, oikoumene: !narrow },
      site: defaultSite,
      simDay: newYearTotality,
      rate: 0,
      zoom: zoomFromSpan(365),
      view: { bearing: site.bearing, altitude: site.altitude, fieldOfView: DEFAULT_FOV },
      cameras: defaultCameras(),
      followMoon: false
    };
  }
  function restoreState(raw, { narrow = false } = {}) {
    const fallback = defaultState({ narrow });
    if (typeof raw !== "string")
      return fallback;
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
    if (!isPlainObject(saved))
      return fallback;
    const site = siteOrder.includes(saved.site) ? saved.site : defaultSite;
    const fallbackView = defaultView(site);
    const view = isPlainObject(saved.view) ? saved.view : {};
    const panels = isPlainObject(saved.panels) ? saved.panels : {};
    const panelState = (key) => typeof panels[key] === "boolean" ? panels[key] : !narrow;
    const cameras = isPlainObject(saved.cameras) ? saved.cameras : {};
    const defaultCams = defaultCameras();
    return {
      panels: {
        eschara: panelState("eschara"),
        drakon: panelState("drakon"),
        oikoumene: panelState("oikoumene")
      },
      site,
      simDay: isFiniteNumber(saved.simDay) ? clamp2(saved.simDay, newYearTotality, cycle) : fallback.simDay,
      rate: isUnit(saved.rate) ? saved.rate : fallback.rate,
      zoom: isUnit(saved.zoom) ? saved.zoom : fallback.zoom,
      view: {
        bearing: isFiniteNumber(view.bearing) ? wrap(view.bearing, 360) : fallbackView.bearing,
        altitude: isFiniteNumber(view.altitude) && view.altitude >= -89.9 && view.altitude <= 89.9 ? view.altitude : fallbackView.altitude,
        fieldOfView: isFiniteNumber(view.fieldOfView) && view.fieldOfView >= 20 ? Math.min(view.fieldOfView, MAX_FOV) : DEFAULT_FOV
      },
      cameras: {
        systemOrbit: restoreCamera(cameras.systemOrbit, defaultCams.systemOrbit),
        moonOrbit: restoreCamera(cameras.moonOrbit, defaultCams.moonOrbit),
        moonGlobe: restoreCamera(cameras.moonGlobe, defaultCams.moonGlobe)
      },
      followMoon: typeof saved.followMoon === "boolean" ? saved.followMoon : fallback.followMoon
    };
  }
  var serializeState = (state) => JSON.stringify(state);

  // js/oikoumene/ui.js
  var SAVE_DELAY_MS = 2e3;
  var CLICK_SLOP_PX = 4;
  var TRACK_EVENTS_MIN_PX_PER_DAY = 0.55;
  var TRACK_SEASONS_MIN_PX = 25;
  function storageArea() {
    var _a2;
    try {
      return (_a2 = globalThis.localStorage) != null ? _a2 : null;
    } catch (e) {
      return null;
    }
  }
  function safeStorage(area = storageArea()) {
    return {
      read() {
        try {
          const value = area == null ? void 0 : area.getItem(STORAGE_KEY);
          return typeof value === "string" ? value : null;
        } catch (e) {
          return null;
        }
      },
      write(value) {
        try {
          area == null ? void 0 : area.setItem(STORAGE_KEY, value);
        } catch (e) {
        }
      }
    };
  }
  function createPersistence(storage = safeStorage()) {
    var _a2, _b2;
    let pending = null;
    let timer = null;
    const flush = () => {
      if (pending !== null) {
        storage.write(pending);
        pending = null;
      }
      clearTimeout(timer);
      timer = null;
    };
    const onPageHide = () => flush();
    (_b2 = (_a2 = globalThis.window) == null ? void 0 : _a2.addEventListener) == null ? void 0 : _b2.call(_a2, "pagehide", onPageHide);
    return {
      read: () => storage.read(),
      save(state) {
        pending = serializeState(state);
        if (timer === null)
          timer = setTimeout(flush, SAVE_DELAY_MS);
      },
      destroy() {
        var _a3, _b3;
        (_b3 = (_a3 = globalThis.window) == null ? void 0 : _a3.removeEventListener) == null ? void 0 : _b3.call(_a3, "pagehide", onPageHide);
        flush();
      }
    };
  }
  function createTimeBar(root, callbacks) {
    const { getTime, seek, getSiteKey, onRate, onZoom, onSite, requestEvents } = callbacks;
    const cleanups = [];
    const listen = (element, type, fn) => {
      element.addEventListener(type, fn);
      cleanups.push(() => element.removeEventListener(type, fn));
    };
    const dateElement = root.querySelector("[data-calendar-date]");
    const clockElement = root.querySelector("[data-calendar-clock]");
    const track = root.querySelector("[data-track]");
    const scrub = root.querySelector("[data-scrub]");
    const rate = root.querySelector("[data-rate]");
    const rateValue = root.querySelector("[data-rate-value]");
    const zoom = root.querySelector("[data-zoom]");
    const zoomValue = root.querySelector("[data-zoom-value]");
    const siteSelect = root.querySelector("[data-site-select]");
    const siteButtons = [...root.querySelectorAll("[data-site]")];
    let windowStart = 0;
    let windowSpan = solarYear;
    let timelineCache = null;
    const seasonCache = /* @__PURE__ */ new Map();
    const eventCache = /* @__PURE__ */ new Map();
    const pendingEvents = /* @__PURE__ */ new Set();
    const civilNow = () => civilDayAt(getTime());
    const markTrack = (className, day, duration) => {
      const mark = track.ownerDocument.createElement("span");
      mark.className = className;
      mark.style.left = (day - windowStart) / windowSpan * 100 + "%";
      if (duration !== void 0)
        mark.style.width = duration / windowSpan * 100 + "%";
      return mark;
    };
    function eventsFor(site, year) {
      const key = site + ":" + year;
      if (eventCache.has(key))
        return eventCache.get(key);
      if (!pendingEvents.has(key)) {
        pendingEvents.add(key);
        requestEvents(site, year);
      }
      return void 0;
    }
    function renderTimeline() {
      var _a2;
      const width = track.clientWidth;
      if (!width)
        return;
      const pixelsPerDay = width / windowSpan;
      const showEvents = pixelsPerDay >= TRACK_EVENTS_MIN_PX_PER_DAY;
      const showSeasons = pixelsPerDay * eclipseYear >= TRACK_SEASONS_MIN_PX;
      const end = windowStart + windowSpan;
      const site = getSiteKey();
      if ((timelineCache == null ? void 0 : timelineCache.start) === windowStart && timelineCache.span === windowSpan && timelineCache.width === width && timelineCache.site === site)
        return;
      const firstYear = Math.floor(windowStart / solarYear);
      const lastYear = Math.ceil(end / solarYear);
      const marks = [];
      if (showSeasons) {
        for (let year = firstYear; year < lastYear; year++) {
          if (!seasonCache.has(year))
            seasonCache.set(year, eclipseSeasons(year));
          for (const [start, stop] of seasonCache.get(year)) {
            const left = Math.max(start, windowStart), right = Math.min(stop, end);
            if (right > left)
              marks.push(markTrack("season", left, right - left));
          }
        }
      }
      if (showEvents) {
        for (let year = firstYear; year < lastYear; year++) {
          for (const event of (_a2 = eventsFor(site, year)) != null ? _a2 : []) {
            if (event.day >= windowStart && event.day <= end) {
              marks.push(markTrack(event.visible ? "event visible" : "event", event.day));
            }
          }
        }
      }
      for (let day = Math.ceil((windowStart - 1e-9) / eclipseYear) * eclipseYear; day <= end + 1e-9; day += eclipseYear) {
        marks.push(markTrack("yearmark", day));
      }
      track.replaceChildren(...marks);
      timelineCache = { start: windowStart, span: windowSpan, width, site };
    }
    let lastValueText = null;
    function update() {
      var _a2;
      const civil = civilNow();
      const { date, clock } = formatDate(civil);
      if (dateElement.textContent !== date)
        dateElement.textContent = date;
      if (clockElement.textContent !== clock)
        clockElement.textContent = clock;
      if (civil < windowStart - 1e-9 || civil > windowStart + windowSpan + 1e-9) {
        windowStart = centerWindow(civil, windowSpan);
      }
      const position = String(clamp2((civil - windowStart) / windowSpan, 0, 1));
      if (scrub.value !== position)
        scrub.value = position;
      const newYearSuffix = isNewYear(civil) ? (_a2 = scrub.dataset.labelNewYear) != null ? _a2 : "" : "";
      const valueText = date + ", " + clock + newYearSuffix;
      if (lastValueText !== valueText) {
        scrub.setAttribute("aria-valuetext", valueText);
        lastValueText = valueText;
      }
      renderTimeline();
    }
    function showRate(playbackRate) {
      const text = rateLabel(playbackRate);
      rateValue.textContent = text;
      rate.setAttribute("aria-valuetext", text);
    }
    function showZoom(span) {
      const text = zoomLabel(span);
      zoomValue.textContent = text;
      zoom.setAttribute("aria-valuetext", text + " in view");
    }
    function setRateSlider(position) {
      rate.value = String(position);
      showRate(rateFromSlider(position));
    }
    function setZoomSlider(position) {
      zoom.value = String(position);
      windowSpan = spanFromZoom(position);
      windowStart = centerWindow(civilNow(), windowSpan);
      showZoom(windowSpan);
    }
    function syncSite(key) {
      siteSelect.value = key;
      for (const button of siteButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.site === key));
      }
    }
    function receiveEvents(site, year, events) {
      const key = site + ":" + year;
      eventCache.set(key, events);
      pendingEvents.delete(key);
      timelineCache = null;
      renderTimeline();
    }
    function forgetPendingEvents() {
      pendingEvents.clear();
    }
    zoom.value = String(zoomFromSpan(solarYear));
    showRate(rateFromSlider(Number(rate.value)));
    showZoom(windowSpan);
    listen(rate, "input", () => {
      showRate(rateFromSlider(Number(rate.value)));
      onRate(rate);
    });
    listen(zoom, "input", () => {
      windowSpan = spanFromZoom(Number(zoom.value));
      windowStart = centerWindow(civilNow(), windowSpan);
      showZoom(windowSpan);
      onZoom(zoom);
      update();
    });
    listen(scrub, "input", () => {
      seek(newYearTotality + windowStart + Number(scrub.value) * windowSpan);
    });
    listen(scrub, "keydown", (event) => {
      const target = scrubKeyTarget(event.key, {
        day: civilNow(),
        shiftKey: event.shiftKey,
        windowStart,
        windowSpan,
        trackWidth: track.clientWidth
      });
      if (target === null)
        return;
      event.preventDefault();
      seek(newYearTotality + target);
    });
    let pointerStart;
    listen(scrub, "pointerdown", (event) => {
      pointerStart = event.clientX;
    });
    listen(scrub, "pointercancel", () => {
      pointerStart = void 0;
    });
    listen(scrub, "pointerup", (event) => {
      const wasClick = pointerStart !== void 0 && Math.abs(event.clientX - pointerStart) < CLICK_SLOP_PX;
      pointerStart = void 0;
      if (!wasClick)
        return;
      const pixelsPerDay = track.clientWidth / windowSpan;
      const clickDay = windowStart + (event.clientX - track.getBoundingClientRect().left) / pixelsPerDay;
      const snapped = newYearSnap(clickDay, { windowStart, windowSpan, trackWidth: track.clientWidth });
      if (snapped !== null)
        seek(newYearTotality + snapped);
    });
    listen(siteSelect, "change", () => onSite(siteSelect.value));
    for (const button of siteButtons) {
      listen(button, "click", () => onSite(button.dataset.site));
    }
    function destroy() {
      while (cleanups.length)
        cleanups.pop()();
    }
    return { update, setRateSlider, setZoomSlider, syncSite, receiveEvents, forgetPendingEvents, destroy };
  }
  function createPanelToggles(root, { panels, onToggle = () => {
  } }) {
    const cleanups = [];
    const sections = [...root.querySelectorAll("[data-panel]")];
    const sectionFor = (key) => {
      var _a2;
      return (_a2 = sections.find((section) => section.dataset.panel === key)) != null ? _a2 : null;
    };
    const render = (button, section, shown) => {
      button.setAttribute("aria-pressed", String(shown));
      if (section)
        section.hidden = !shown;
    };
    for (const button of root.querySelectorAll("[data-toggle]")) {
      const key = button.dataset.toggle;
      const section = sectionFor(key);
      render(button, section, panels[key]);
      const onClick = () => {
        var _a2;
        const shown = !panels[key];
        if (!shown && (section == null ? void 0 : section.contains((_a2 = root.ownerDocument) == null ? void 0 : _a2.activeElement)))
          button.focus();
        panels[key] = shown;
        render(button, section, shown);
        onToggle(key, shown);
      };
      button.addEventListener("click", onClick);
      cleanups.push(() => button.removeEventListener("click", onClick));
    }
    function destroy() {
      while (cleanups.length)
        cleanups.pop()();
    }
    return { destroy };
  }

  // js/oikoumene/sim/surface-frame.js
  var nightSky = [0.014, 0.012, 0.037];
  function surfaceSunAppearance({ solar, separation, radius }) {
    const scale = solar.range ** -0.5;
    const clearOfDrakon = smooth(0.75 * rad2, 2.5 * rad2, separation - radius);
    return {
      discRadius: solar.radius * mix(1, scale, clearOfDrakon),
      glareFalloff: 135 / scale ** 2,
      glareBrightness: solar.flux ** 0.9
    };
  }
  var PANINI_FROM = 50 * Math.PI / 180;
  var PANINI_FULL = 100 * Math.PI / 180;
  function paniniStrength(fieldOfView3) {
    const t = Math.min(1, Math.max(0, (fieldOfView3 - PANINI_FROM) / (PANINI_FULL - PANINI_FROM)));
    return t * t * (3 - 2 * t);
  }
  function surfaceFrame({ time, siteKey, location: location2, camera, heightPx }) {
    const { bearing, altitude, fieldOfView: fieldOfView3 } = camera;
    const forward = point(bearing, altitude), right = point(bearing + tau / 4, 0), up = cross2(right, forward);
    const frame = moonFrame(time);
    const reading = skyAt(time, location2, frame);
    const sz = reading.sun[2], gz = reading.giant[2];
    const axes = drakonAxes(frame, (vector) => location2.local(frame.toBody(vector)));
    const plane = Math.tan(fieldOfView3 / 2);
    const pixel = 2 * plane / heightPx;
    const size = reading.size, size2 = size * size;
    const giantLimit = Math.sqrt(1 - (size * 1.035) ** 2);
    const exactLimb = Math.sqrt(1 - size2);
    const { discRadius, glareFalloff, glareBrightness } = surfaceSunAppearance(reading);
    const sunLimit = Math.cos(discRadius);
    const sinLimit = Math.sqrt(1 - sunLimit * sunLimit);
    const solarBrightness = reading.solar.flux ** 0.6;
    const day = clamp2(smooth(-0.19, 0.12, sz) * (1 - 0.93 * reading.coverage) * solarBrightness, 0, 1);
    const blush = Math.exp(-Math.abs(sz) * 10) * (1 - 0.68 * reading.coverage);
    const planetGlow = reading.phase * Math.max(0, gz + 0.16);
    const skyColor = [mix(nightSky[0], 0.17, day), mix(nightSky[1], 0.37, day), mix(nightSky[2], 0.61, day)];
    const lowColor = [
      mix(0.035, 0.34, day) + planetGlow * 0.09,
      mix(0.017, 0.31, day) + planetGlow * 0.033,
      mix(0.053, 0.31, day) + planetGlow * 0.12
    ];
    const polar = siteKey === "pole", rim = siteKey === "rim", far = siteKey === "far";
    const forest = siteKey === "alsos";
    const seaHorizon = location2.height > 0 ? -Math.sqrt(1 - (moonRadius / (moonRadius + location2.height)) ** 2) : 0;
    const floralNight = polar ? 1 - smooth(-0.26, -0.065, sz) : 0;
    const starVisibility = 1 - smooth(0.02, 0.43, day);
    const hazeTarget = skyColor.map((c, i) => c + 0.35 * lowColor[i]);
    const rimSea = skyColor.map((c, i) => c + lowColor[i] * [0.28, 0.36, 0.43][i]);
    const hazeAmp = 0.24 + 0.32 * day;
    const lightBase = 0.14 + 0.38 * day;
    const lightDiffuse = 0.46 * day;
    const skyNear = 0.24 * day;
    const farSkylight = far ? 0.11 * day : 0;
    const shineAmp = 0.01 * (0.25 + 0.75 * day);
    const reflectAmp = 0.22 * day;
    const glareAmp = (1 - 0.94 * reading.coverage) * 0.6 * glareBrightness;
    return {
      forward,
      right,
      up,
      frame,
      reading,
      sun: reading.sun,
      giant: reading.giant,
      prime: axes.prime,
      east: axes.east,
      north: axes.north,
      plane,
      pixel,
      size,
      giantLimit,
      exactLimb,
      discRadius,
      sunLimit,
      sinLimit,
      glareFalloff,
      glareBrightness,
      day,
      blush,
      skyColor,
      lowColor,
      polar,
      rim,
      far,
      forest,
      seaHorizon,
      floralNight,
      observerHeight: location2.height,
      coverage: reading.coverage,
      starVisibility,
      hazeTarget,
      rimSea,
      hazeAmp,
      lightBase,
      lightDiffuse,
      skyNear,
      farSkylight,
      shineAmp,
      reflectAmp,
      glareAmp,
      panini: paniniStrength(fieldOfView3)
    };
  }

  // js/oikoumene/overlay.js
  function createOverlay() {
    function draw(ctx, view) {
    }
    function destroy() {
    }
    return { draw, destroy };
  }

  // js/oikoumene/index.js
  var CONTEXT_OPTIONS = { alpha: false, antialias: false, premultipliedAlpha: false };
  var MAX_STEP_MS = 120;
  var INITIAL_FIELD_OF_VIEW = 62 * rad2;
  var NARROW_QUERY = "(max-width: 640px)";
  var DIAGRAM_INTERVAL_MS = 65;
  var ECLIPSE_SHOW_IN_MS = 600;
  var ECLIPSE_SHOW_OUT_MS = 1500;
  var ECLIPSE_SHOW_IN_DAYS = 0.04;
  var ECLIPSE_SHOW_OUT_DAYS = 0.15;
  var SINGULAR_SHOW_IN_MS = 1e3;
  var SINGULAR_SHOW_OUT_MS = 4e3;
  var MOSS_STEP_MS = 700;
  var LIGHT_MAP_MS = 150;
  var dpr = () => Math.min(globalThis.devicePixelRatio || 1, 2);
  var toRadians = (view) => ({
    bearing: view.bearing * rad2,
    altitude: view.altitude * rad2,
    fieldOfView: view.fieldOfView * rad2
  });
  var degrees = (radians) => Math.round(radians / rad2 * 10) / 10;
  async function fetchPixels(url) {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`Failed to load ${url}`);
    return imagePixels(await response.blob());
  }
  function createOikoumene(root) {
    var _a2, _b2, _c2, _d2, _e2, _f, _g, _h;
    const cleanups = [];
    const loadTrace = createLoadTrace();
    const alsosFog = createFogClock();
    const alsosWind = createMistWind();
    const headingReadout = /[?&]heading\b/.test((_b2 = (_a2 = globalThis.location) == null ? void 0 : _a2.search) != null ? _b2 : "") ? document.createElement("div") : null;
    let headingShown = 0;
    if (headingReadout) {
      headingReadout.style.cssText = "position:absolute;top:8px;left:8px;z-index:50;pointer-events:none;padding:4px 8px;font:12px monospace;color:#dde;background:rgba(0,0,0,.55);border-radius:3px;white-space:pre";
      root.appendChild(headingReadout);
      cleanups.push(() => headingReadout.remove());
    }
    const compass = (degrees2) => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round((degrees2 % 360 + 360) % 360 / 22.5) % 16];
    function showHeading(mist) {
      const now2 = performance.now();
      if (now2 - headingShown < 250)
        return;
      headingShown = now2;
      const { bearing, altitude, fieldOfView: fieldOfView3 } = camera.state;
      const deg3 = (x) => x * 180 / Math.PI;
      const b = (deg3(bearing) % 360 + 360) % 360;
      let text = `looking ${b.toFixed(0)}\xB0 ${compass(b)} \xB7 ${deg3(altitude).toFixed(0)}\xB0 up \xB7 fov ${deg3(fieldOfView3).toFixed(0)}\xB0`;
      if (mist) {
        const toward = (deg3(Math.atan2(mist.direction[0], mist.direction[1])) % 360 + 360) % 360;
        text += `
fog top ${(mist.level * 1e3).toFixed(0)} m \xB7 showing ${mist.amount.toFixed(2)} \xB7 wind toward ${toward.toFixed(0)}\xB0 ${compass(toward)} ${(mist.speed * 1e3).toFixed(1)} m/s`;
        text += `
climate ${mist.climate.name} \xB7 spell ${mist.spell.toFixed(2)} \xB7 haze ${mist.haze.toFixed(2)} \xB7 tone ${mist.tone.toFixed(2)} \xB7 floor ${mist.climate.floor.toFixed(2)}${mist.high ? " \xB7 HIGH DAY" : ""}`;
        text += `
day of year ${mist.solarDay.toFixed(1)} \xB7 rime ${mist.rime.toFixed(2)} \xB7 snow ${mist.snow.toFixed(2)}${mist.witching > 0 ? ` \xB7 WITCHING ${mist.witching.toFixed(2)}` : ""}`;
      }
      headingReadout.textContent = text;
    }
    setShaderListener((event) => loadTrace.shader(event));
    cleanups.push(() => setShaderListener(null));
    let destroyed = false;
    const listen = (element, type, fn, options) => {
      element.addEventListener(type, fn, options);
      cleanups.push(() => element.removeEventListener(type, fn, options));
    };
    const surface = root.querySelector("[data-surface]");
    const overlay = root.querySelector("[data-overlay]");
    const octx = (_d2 = (_c2 = overlay == null ? void 0 : overlay.getContext) == null ? void 0 : _c2.call(overlay, "2d")) != null ? _d2 : null;
    const fallback = root.querySelector("[data-fallback]");
    const message = root.querySelector("[data-message]");
    let failureShown = false;
    const showMessage = (key, busy = false) => {
      var _a3, _b3, _c3;
      if (!message)
        return;
      if (key === "labelFailed") {
        failureShown = true;
        loadTrace.end("failed");
      }
      message.textContent = (_a3 = message.dataset[key]) != null ? _a3 : "";
      if (busy && key !== "labelFailed")
        (_b3 = message.setAttribute) == null ? void 0 : _b3.call(message, "data-busy", "");
      else
        (_c3 = message.removeAttribute) == null ? void 0 : _c3.call(message, "data-busy");
      message.hidden = false;
    };
    const hideMessage = () => {
      if (message && !failureShown && !focusing)
        message.hidden = true;
    };
    let focusing = false, focusFrames = 0;
    const showFallback = () => {
      if (fallback)
        fallback.hidden = false;
    };
    function resize() {
      const scale = dpr();
      const width = Math.round(root.clientWidth * scale);
      const height = Math.round(root.clientHeight * scale);
      for (const canvas2 of [surface, overlay]) {
        if (canvas2 && (canvas2.width !== width || canvas2.height !== height)) {
          canvas2.width = width;
          canvas2.height = height;
        }
      }
      octx == null ? void 0 : octx.clearRect(0, 0, overlay.width, overlay.height);
    }
    resize();
    const resizer = new ResizeObserver(resize);
    resizer.observe(root);
    cleanups.push(() => resizer.disconnect());
    const player = (_e2 = root.ownerDocument) == null ? void 0 : _e2.getElementById("music-player");
    if (player) {
      const fitAbovePlayer = () => {
        root.style.bottom = `${player.offsetHeight}px`;
      };
      const playerResizer = new ResizeObserver(fitAbovePlayer);
      playerResizer.observe(player);
      fitAbovePlayer();
      cleanups.push(() => playerResizer.disconnect());
    }
    let gl = null;
    try {
      gl = (_f = surface == null ? void 0 : surface.getContext("webgl2", CONTEXT_OPTIONS)) != null ? _f : null;
    } catch (error) {
      console.error(error);
      gl = null;
    }
    let contextLost = false;
    if (gl) {
      listen(surface, "webglcontextlost", (event) => {
        event.preventDefault();
        contextLost = true;
        showFallback();
      });
      cleanups.push(() => {
        var _a3;
        return (_a3 = gl.getExtension("WEBGL_lose_context")) == null ? void 0 : _a3.loseContext();
      });
    } else {
      showFallback();
    }
    const narrow = Boolean((_h = (_g = globalThis.matchMedia) == null ? void 0 : _g.call(globalThis, NARROW_QUERY)) == null ? void 0 : _h.matches);
    const persistence = createPersistence();
    cleanups.push(() => persistence.destroy());
    const state = restoreState(persistence.read(), { narrow });
    let time = state.simDay;
    let site = state.site;
    let rateSlider = state.rate;
    let zoomSlider = state.zoom;
    const panels = state.panels;
    const playbackRate = () => rateFromSlider(rateSlider);
    let location2 = locationFor(sites[site].lat, sites[site].lon, 0);
    const weather = createWeather();
    let epoch = null;
    let last = null;
    let eclipseShown = 0;
    let singularShown = 0;
    const camera = createSurfaceCamera(__spreadProps(__spreadValues({}, siteDefaults(site)), { fieldOfView: INITIAL_FIELD_OF_VIEW }));
    camera.setView(toRadians(state.view));
    if (surface)
      cleanups.push(camera.attach(surface));
    let maps = null;
    let cloud2 = null;
    const vistas = /* @__PURE__ */ new Map();
    const pendingVistas = /* @__PURE__ */ new Set();
    const vistaRequested = /* @__PURE__ */ new Map();
    let logReadyHook = null;
    let cloudApplied = false;
    let vistaOnGPU = null;
    let vistaWanted = null;
    let vistaWorker = null;
    let stars2 = null;
    let sceneGL = null;
    let auroraGL = null;
    let flowersGL = null;
    let shrineGL = null;
    let mossGL = null;
    let mistGL = null;
    let treelineGL = null;
    let whiteTowerGL = null;
    let egregoreGL = null;
    let itinerary = null;
    let parkTreesGL = null;
    let cityFloorGL = null;
    let academyGL = null;
    let filigreeGL = null;
    let cityFloorTexture = null;
    let cityGnosis = null;
    let treelineMask = null;
    let lightMapAt = -Infinity;
    let frameNow = 0;
    let mossField = null;
    let mossSteppedAt = null;
    let mossFrac = 1;
    let meadow = null;
    let meadowOnGPU = false;
    let overlayRenderer = null;
    let eventsWorker = null;
    let loadState = "loading";
    const queuedEvents = [];
    let raf = null;
    let diagrams = null;
    let globe = null;
    let diagramsDirty = true;
    let diagramAt = -Infinity;
    function pause() {
      rateSlider = 0;
      timeBar.setRateSlider(0);
    }
    const timeBar = createTimeBar(root, {
      getTime: () => time,
      seek(simTime) {
        pause();
        time = clamp2(simTime, newYearTotality, cycle);
        diagramsDirty = true;
      },
      getSiteKey: () => site,
      onRate(slider) {
        rateSlider = Number(slider.value);
        if (playbackRate() > 0 && time === cycle) {
          time = newYearTotality;
          diagramsDirty = true;
        }
      },
      onZoom(slider) {
        zoomSlider = Number(slider.value);
      },
      onSite: chooseSite,
      requestEvents
    });
    cleanups.push(() => timeBar.destroy());
    timeBar.setRateSlider(rateSlider);
    timeBar.setZoomSlider(zoomSlider);
    timeBar.syncSite(site);
    const solarCanvas = root.querySelector("[data-diagram='systemOrbit']");
    const moonCanvas = root.querySelector("[data-diagram='moonOrbit']");
    const globeCanvas = root.querySelector("[data-globe]");
    diagrams = createDiagrams({
      solarCanvas,
      moonCanvas,
      followButton: root.querySelector("[data-follow-moon]"),
      resetButtons: [...root.querySelectorAll("[data-reset]")],
      cameras: state.cameras,
      followMoon: state.followMoon,
      onChange: () => saveIfChanged(),
      makeOffscreen: () => root.ownerDocument.createElement("canvas")
    });
    cleanups.push(() => diagrams.destroy());
    diagrams.setVisible("eschara", panels.eschara);
    diagrams.setVisible("drakon", panels.drakon);
    const toggles = createPanelToggles(root, {
      panels,
      onToggle(key, shown) {
        if (key === "oikoumene")
          globe == null ? void 0 : globe.setVisible(shown);
        else
          diagrams.setVisible(key, shown);
        if (shown)
          diagramsDirty = true;
        saveIfChanged();
      }
    });
    cleanups.push(() => toggles.destroy());
    const panelResizer = new ResizeObserver(() => {
      diagramsDirty = true;
    });
    for (const canvas2 of [solarCanvas, moonCanvas, globeCanvas])
      panelResizer.observe(canvas2);
    cleanups.push(() => panelResizer.disconnect());
    function applySurface() {
      if (!sceneGL)
        return;
      if (cloud2 && !cloudApplied) {
        sceneGL.setCloudMap(cloud2);
        cloudApplied = true;
      }
      const wanted = vistas.has(site) ? site : null;
      if (wanted !== vistaWanted) {
        sceneGL.setVista(wanted === null ? null : vistas.get(wanted));
        vistaWanted = wanted;
        vistaOnGPU = null;
      }
      applyFlowers();
    }
    function applyFlowers() {
      if (meadowOnGPU || site !== "pole" || !sceneGL || !flowersGL || !maps)
        return;
      meadow != null ? meadow : meadow = buildMeadow(maps);
      flowersGL.setMeadow(meadow);
      mossField != null ? mossField : mossField = createMossField(buildMossPatches(maps));
      mossGL == null ? void 0 : mossGL.setField(mossField);
      meadowOnGPU = true;
    }
    const surfaceReady = () => Boolean(sceneGL && cloudApplied);
    const glReady = () => Boolean(gl && !contextLost && stars2);
    function requestVista(key) {
      if (!vistaWorker || vistas.has(key) || pendingVistas.has(key))
        return;
      pendingVistas.add(key);
      vistaRequested.set(key, performance.now());
      loadTrace.note(`vista ${key} requested`);
      vistaWorker.postMessage({ type: "vista", key });
    }
    function receiveVista(key, vista, source = "worker", timings = null) {
      var _a3;
      pendingVistas.delete(key);
      const worker = Object.entries(timings != null ? timings : {}).map(([step, ms2]) => `${step} ${Math.round(ms2)} ms`).join(", ");
      loadTrace.note(`vista ${key} received from the ${source}, ${Math.round(performance.now() - ((_a3 = vistaRequested.get(key)) != null ? _a3 : 0))} ms after its request${worker ? ` (in the worker: ${worker})` : ""}`);
      if (key !== site)
        return;
      vistas.set(key, vista);
      applySurface();
      if (cloud2)
        hideMessage();
      logReadyHook == null ? void 0 : logReadyHook();
    }
    function startWorker(url, elevation, colours) {
      let worker;
      try {
        worker = new Worker(url);
      } catch (error) {
        console.error(error);
        showMessage("labelFailed");
        return;
      }
      vistaWorker = worker;
      cleanups.push(() => worker.terminate());
      worker.onmessage = ({ data }) => {
        if (destroyed)
          return;
        if (data.type === "vista") {
          receiveVista(data.key, data.vista, data.source, data.timings);
          return;
        } else if (data.type === "treeline") {
          treelineMask = data.mask;
          treelineGL == null ? void 0 : treelineGL.setMask(treelineMask);
        } else if (data.type === "cityUnbaked")
          buildCityElsewhere();
        else
          receiveCity(data);
        applySurface();
        if (cloud2 && vistas.has(site))
          hideMessage();
      };
      worker.onerror = (event) => {
        var _a3;
        console.error((_a3 = event == null ? void 0 : event.error) != null ? _a3 : event);
        showMessage("labelFailed");
        forgetCityRequest();
      };
      worker.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: elevation.slice(), colors: colours.slice() });
      requestVista(site);
      worker.postMessage({ type: "treeline" });
      requestCity();
    }
    let cityRequested = false;
    let cityBuildQueued = false;
    function receiveCity(data) {
      loadTrace.note(`city ${data.type === "cityFloor" ? `floor texture (${data.source})` : "gnosis textures"} received`);
      if (data.type === "cityFloor") {
        cityFloorTexture = data.texture;
        cityFloorGL == null ? void 0 : cityFloorGL.setTexture(cityFloorTexture);
      } else if (data.type === "cityGnosis") {
        cityGnosis = data.gnosis;
        cityFloorGL == null ? void 0 : cityFloorGL.setGnosis(cityGnosis);
      }
    }
    function buildCityElsewhere() {
      if (eventsWorker)
        eventsWorker.postMessage({ type: "cityBuild" });
      else
        cityBuildQueued = true;
    }
    function forgetCityRequest() {
      if (cityGnosis)
        return;
      cityRequested = false;
      cityBuildQueued = false;
    }
    function requestCity() {
      if (cityRequested || site !== "near" || !vistaWorker)
        return;
      cityRequested = true;
      const d = root.dataset;
      vistaWorker.postMessage({ type: "cityFloor", baked: d.cityMeta ? { meta: d.cityMeta, floor: d.cityFloor, masks: d.cityMasks, canals: d.cityCanals, silver: d.citySilver } : null });
    }
    function startShaderLab() {
      const parallel = Boolean(gl.getExtension("KHR_parallel_shader_compile"));
      loadTrace.setContext(`renderer ${gl.getParameter(gl.RENDERER)}; shaders compile in the background: ${parallel ? "yes" : "no"}`);
      const scene = sceneShaderSources();
      const variant = (define2) => () => ({ vertex: scene.vertex, fragment: withDefines(scene.fragment, [define2]) });
      const lab = createShaderLab(gl, __spreadProps(__spreadValues({
        scene: () => ({ vertex: scene.vertex, fragment: scene.fragment })
      }, Object.fromEntries(Object.entries(scene.variants).map(([name, define2]) => [name, variant(define2)]))), {
        drakon: variant("DRAKON_PASS"),
        canopyBake: () => ({ vertex: scene.vertex, fragment: scene.canopyBake }),
        whiteTower: () => whiteTowerShaderSources(),
        pillarTower: () => shrineShaderSources()
      }));
      if (typeof window === "undefined")
        return;
      window.observatoryShaderLab = lab;
      cleanups.push(() => {
        if (window.observatoryShaderLab === lab)
          delete window.observatoryShaderLab;
      });
    }
    function startGL(sky, background, starAtlasImage) {
      if (!gl)
        return;
      const built = [];
      try {
        const starLayer = createStars(gl, { sky, background, starAtlasImage });
        built.push(() => starLayer.destroy());
        const scene = createSurface(gl);
        built.push(() => scene.destroy());
        const ribbons = createAurora(gl, { vistaDepth: () => scene.vistaState() });
        built.push(() => ribbons.destroy());
        const shrine = createShrine(gl);
        built.push(() => shrine.destroy());
        stars2 = starLayer;
        sceneGL = scene;
        if (maps)
          scene.setFarRing(buildFarRing("rim", maps));
        auroraGL = ribbons;
        shrineGL = shrine;
        applySurface();
        cleanups.push(...built);
        startShaderLab();
      } catch (error) {
        console.error(error);
        stars2 = null;
        sceneGL = null;
        auroraGL = null;
        flowersGL = null;
        shrineGL = null;
        mossGL = null;
        mistGL = null;
        treelineGL = null;
        whiteTowerGL = null;
        egregoreGL = null;
        parkTreesGL = null;
        cityFloorGL = null;
        academyGL = null;
        filigreeGL = null;
        for (const release of built) {
          try {
            release();
          } catch (releaseError) {
            console.error(releaseError);
          }
        }
        showFallback();
      }
    }
    const SITE_RENDERERS = {
      pole: ["flowers", "moss", "mist", "treeline", "whiteTower"],
      near: ["cityFloor", "academy", "filigree"],
      far: ["parkTrees"]
    };
    const rendererState = {};
    function buildRenderer(name) {
      if (rendererState[name] || !sceneGL)
        return;
      const vistaDepth = () => sceneGL.vistaState();
      try {
        let made;
        if (name === "flowers")
          made = flowersGL = createFlowers(gl, { vistaDepth });
        else if (name === "moss")
          made = mossGL = createMoss(gl, { vistaDepth });
        else if (name === "mist")
          made = mistGL = createMist(gl, { vistaDepth });
        else if (name === "treeline") {
          made = treelineGL = createTreeline(gl);
          if (treelineMask)
            treelineGL.setMask(treelineMask);
        } else if (name === "whiteTower")
          made = whiteTowerGL = createWhiteTower(gl);
        else if (name === "egregore")
          made = egregoreGL = createEgregore(gl, { vistaDepth });
        else if (name === "parkTrees")
          made = parkTreesGL = createParkTrees(gl);
        else if (name === "cityFloor") {
          made = cityFloorGL = createCityFloor(gl);
          if (cityFloorTexture)
            cityFloorGL.setTexture(cityFloorTexture);
          if (cityGnosis)
            cityFloorGL.setGnosis(cityGnosis);
        } else if (name === "academy")
          made = academyGL = createAcademy(gl);
        else if (name === "filigree")
          made = filigreeGL = createFiligree(gl, { trace: (spec) => eventsWorker == null ? void 0 : eventsWorker.postMessage(__spreadValues({ type: "filigree" }, spec)) });
        rendererState[name] = "built";
        cleanups.push(() => made.destroy());
      } catch (error) {
        console.error(error);
        rendererState[name] = "failed";
      }
    }
    function buildSiteRenderers(key) {
      var _a3;
      const names = (_a3 = SITE_RENDERERS[key]) != null ? _a3 : [];
      if (names.every((name) => rendererState[name]))
        return;
      for (const name of names)
        buildRenderer(name);
      if (key === "pole")
        applyFlowers();
    }
    const siteRenderersReady = (key) => {
      var _a3;
      return ((_a3 = SITE_RENDERERS[key]) != null ? _a3 : []).every((name) => rendererState[name]);
    };
    function chooseSite(key) {
      if (!sites[key])
        return;
      loadTrace.begin(`site ${key}`);
      site = key;
      for (const other of [...vistas.keys()])
        if (other !== key)
          vistas.delete(other);
      location2 = maps ? siteLocation(key, maps) : locationFor(sites[key].lat, sites[key].lon, 0);
      camera.reset(key);
      timeBar.syncSite(key);
      diagramsDirty = true;
      requestVista(key);
      requestCity();
      applySurface();
      if (!failureShown) {
        showMessage("labelFocusing", true);
        focusing = true;
        focusFrames = 0;
      }
    }
    function settled2(f5) {
      return vistaOnGPU === site && Boolean(sceneGL == null ? void 0 : sceneGL.settled(f5)) && siteRenderersReady(site) && (site !== "pole" || (whiteTowerGL == null ? void 0 : whiteTowerGL.settled) !== false);
    }
    let prefetchStarted = false;
    function startPrefetch() {
      if (prefetchStarted || destroyed || !maps)
        return;
      prefetchStarted = true;
      let prefetcher;
      try {
        prefetcher = new Worker(root.dataset.worker);
      } catch (error) {
        console.error(error);
        return;
      }
      cleanups.push(() => prefetcher.terminate());
      prefetcher.onmessage = ({ data }) => {
        if (data.type === "prefetched")
          loadTrace.note(`vista ${data.key} prepared ahead`);
      };
      prefetcher.onerror = (event) => {
        var _a3;
        return console.error((_a3 = event == null ? void 0 : event.error) != null ? _a3 : event);
      };
      prefetcher.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: maps.elevation.slice(), colors: maps.colors.slice() });
      prefetcher.postMessage({ type: "prefetch", keys: siteOrder.filter((key) => key !== site) });
    }
    function sendEvents(siteKey, year) {
      if (!eventsWorker)
        return;
      const { lat, lon } = sites[siteKey];
      const height = maps ? observerHeightKm(siteKey, maps) : 0;
      eventsWorker.postMessage({ type: "events", site: siteKey, year, lat, lon, height });
    }
    function requestEvents(siteKey, year) {
      if (loadState === "loading")
        queuedEvents.push([siteKey, year]);
      else
        sendEvents(siteKey, year);
    }
    function startEventsWorker() {
      if (eventsWorker || destroyed)
        return;
      try {
        eventsWorker = new Worker(root.dataset.worker);
      } catch (error) {
        console.error(error);
        queuedEvents.length = 0;
        return;
      }
      cleanups.push(() => eventsWorker.terminate());
      eventsWorker.onmessage = ({ data }) => {
        if (destroyed)
          return;
        if (data.type === "filigree") {
          filigreeGL == null ? void 0 : filigreeGL.receive(data);
          return;
        }
        if (data.type === "cityFloor" || data.type === "cityGnosis") {
          receiveCity(data);
          return;
        }
        if (data.type !== "events")
          return;
        timeBar.receiveEvents(data.site, data.year, data.events);
      };
      eventsWorker.onerror = (event) => {
        var _a3;
        console.error((_a3 = event == null ? void 0 : event.error) != null ? _a3 : event);
        timeBar.forgetPendingEvents();
        forgetCityRequest();
      };
      for (const [siteKey, year] of queuedEvents.splice(0))
        sendEvents(siteKey, year);
      if (cityBuildQueued) {
        cityBuildQueued = false;
        eventsWorker.postMessage({ type: "cityBuild" });
      }
    }
    const localStarMatrix = (f5) => starMatrix((vector) => location2.local(f5.frame.toBody(celestialToOrbit(vector))));
    const frameAt = (heightPx) => surfaceFrame({ time, siteKey: site, location: location2, camera: camera.state, heightPx });
    const overlayReady = () => Boolean(overlayRenderer && octx && maps);
    function drawOverlay(f5) {
      var _a3;
      if (!octx)
        return;
      octx.clearRect(0, 0, overlay.width, overlay.height);
      if (!f5 || !overlayReady() || overlay.width === 0 || overlay.height === 0)
        return;
      const frame2 = overlay.height === surface.height ? f5 : frameAt(overlay.height);
      overlayRenderer.draw(octx, {
        f: frame2,
        vista: (_a3 = vistas.get(site)) != null ? _a3 : null,
        maps,
        site,
        dpr: dpr(),
        width: overlay.width,
        height: overlay.height
      });
    }
    function drawFrame(f5, starMatrix2) {
      var _a3, _b3, _c3, _d3;
      const width = surface.width, height = surface.height;
      const scale = dpr();
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      stars2.draw({
        starMatrix: starMatrix2,
        forward: f5.forward,
        right: f5.right,
        up: f5.up,
        plane: f5.plane,
        aspect: width / height,
        seaHorizon: f5.seaHorizon,
        visibility: f5.starVisibility,
        dpr: scale,
        viewport: [width, height],
        fieldOfViewDeg: camera.state.fieldOfView / rad2,
        panini: f5.panini
      });
      const aurora = auroraState({ time, wallSeconds: weather.seconds, frame: f5.frame, location: location2, day: f5.day });
      if (sceneGL == null ? void 0 : sceneGL.pumpVista()) {
        vistaOnGPU = vistaWanted;
        applyFlowers();
        loadTrace.note(`vista ${vistaOnGPU} all on the GPU`);
      }
      cityFloorGL == null ? void 0 : cityFloorGL.pump();
      const allowCompile = !focusing || focusFrames >= 2;
      if (allowCompile)
        buildSiteRenderers(site);
      const fog = site === "alsos" ? alsosFog(time) : null;
      const mist = fog ? __spreadValues(__spreadValues({}, fog), alsosWind(weather.seconds, fog.climate, fog.witching)) : null;
      if (headingReadout)
        showHeading(mist);
      if (surfaceReady())
        sceneGL.draw(f5, weather, { time, width, height, aurora, allowCompile, mist });
      if (surfaceReady()) {
        auroraGL.draw(__spreadProps(__spreadValues({}, aurora), {
          forward: f5.forward,
          right: f5.right,
          up: f5.up,
          plane: f5.plane,
          aspect: width / height,
          seaHorizon: f5.seaHorizon,
          panini: f5.panini
        }));
      }
      if (surfaceReady() && itinerary && vistaOnGPU === site) {
        const position = itinerary.at(time);
        const { local } = egregoreFrom(locationFor(sites[site].lat, sites[site].lon, 0), position);
        local[2] -= eyeAboveGroundKm(site);
        if (!egregoreGL && allowCompile && Math.hypot(...local) < EGREGORE_RANGE_KM)
          buildRenderer("egregore");
        egregoreGL == null ? void 0 : egregoreGL.draw(f5, { width, height, seconds: weather.seconds, centre: local, turn: position.turn });
      }
      const waves = site === "pole" ? activeWaves(weather.seconds) : [];
      const wavesPacked = packWaves(waves);
      if (surfaceReady() && mossGL && mossField && vistaOnGPU === site) {
        mossGL.draw({
          waves: wavesPacked,
          panini: f5.panini,
          site,
          night: mossNight(f5.floralNight),
          day: f5.day,
          stepFrac: mossFrac,
          forward: f5.forward,
          right: f5.right,
          up: f5.up,
          plane: f5.plane,
          aspect: width / height
        });
      }
      const open = kindOpenness({
        floralNight: f5.floralNight,
        nightProgress: longNightProgress(time),
        surgeOpen: surgeBloom(time),
        eclipseOpen: eclipseShown,
        singularOpen: singularShown
      });
      const flowerFrame = {
        site,
        floralNight: f5.floralNight,
        open,
        seconds: weather.seconds,
        day: f5.day,
        waves: wavesPacked,
        panini: f5.panini,
        forward: f5.forward,
        right: f5.right,
        up: f5.up,
        plane: f5.plane,
        pixel: f5.pixel,
        aspect: width / height
      };
      const flowersOn = surfaceReady() && flowersGL && vistaOnGPU === site;
      if (flowersOn)
        flowersGL.draw(__spreadProps(__spreadValues({}, flowerFrame), { skipKind: KIND.SINGULAR }));
      if (surfaceReady() && mistGL && meadow && vistaOnGPU === site) {
        if (frameNow - lightMapAt >= LIGHT_MAP_MS) {
          const moss = mossField ? mossField.patches.map((patch, p) => ({
            centre: patch.centre,
            cells: patch.cells,
            cellKm: patch.cellKm,
            alive: mossField.alive(p) / mossField.state[p].live
          })) : [];
          mistGL.setLightMap(buildLightMap({ flowers: meadow.flowers, open, night: mossNight(f5.floralNight), moss, waves }));
          lightMapAt = frameNow;
        }
        mistGL.draw(f5, { site, seconds: weather.seconds, width, height });
      }
      if (surfaceReady() && whiteTowerGL)
        whiteTowerGL.draw(f5, { site, width, height, lights: f5.floralNight, seconds: weather.seconds, allowCompile });
      if (surfaceReady() && treelineGL)
        treelineGL.draw(f5, { site, seconds: weather.seconds, width, height, cityLights: (whiteTowerGL == null ? void 0 : whiteTowerGL.drawing) ? f5.floralNight : 0 });
      if (flowersOn && open[KIND.SINGULAR] > 0)
        flowersGL.draw(__spreadProps(__spreadValues({}, flowerFrame), { onlyKind: KIND.SINGULAR }));
      if (surfaceReady() && parkTreesGL)
        parkTreesGL.draw(f5, { site, width, height });
      if (surfaceReady() && academyGL)
        academyGL.prepare(f5, { site, width, height, eye: (_a3 = vistas.get(site)) == null ? void 0 : _a3.eye });
      const drain = site === "near" && filigreeGL ? filigreeGL.drain() : null;
      if (surfaceReady() && cityFloorGL)
        cityFloorGL.draw(f5, { site, width, height, eye: (_b3 = vistas.get(site)) == null ? void 0 : _b3.eye, shadow: academyGL == null ? void 0 : academyGL.bindShadow, seconds: weather.seconds, drain });
      if (surfaceReady() && academyGL)
        academyGL.draw(f5, { site, width, height, eye: (_c3 = vistas.get(site)) == null ? void 0 : _c3.eye, seconds: weather.seconds, drain });
      if (surfaceReady() && filigreeGL)
        filigreeGL.draw(f5, { site, width, height, eye: (_d3 = vistas.get(site)) == null ? void 0 : _d3.eye, seconds: weather.seconds, time });
      if (surfaceReady() && shrineGL)
        shrineGL.draw(f5, { site, width, height });
    }
    const roundCamera = ({ yaw, pitch }) => ({ yaw: Math.round(yaw * 10) / 10, pitch: Math.round(pitch * 10) / 10 });
    function snapshot() {
      const { bearing, altitude, fieldOfView: fieldOfView3 } = camera.state;
      return {
        panels,
        site,
        simDay: time,
        rate: rateSlider,
        zoom: zoomSlider,
        view: { bearing: degrees(bearing), altitude: degrees(altitude), fieldOfView: degrees(fieldOfView3) },
        cameras: {
          systemOrbit: roundCamera(diagrams ? diagrams.cameras.systemOrbit : state.cameras.systemOrbit),
          moonOrbit: roundCamera(diagrams ? diagrams.cameras.moonOrbit : state.cameras.moonOrbit),
          moonGlobe: roundCamera(globe ? globe.camera : state.cameras.moonGlobe)
        },
        followMoon: diagrams ? diagrams.followMoon : state.followMoon
      };
    }
    let savedText = serializeState(snapshot());
    function saveIfChanged() {
      const text = serializeState(snapshot());
      if (text === savedText)
        return;
      savedText = text;
      persistence.save(snapshot());
    }
    function drawPanels(now2) {
      const bodyFrame = moonFrame(time);
      const tube = fluxTube(bodyFrame, time);
      const aurora = auroraIntensity(time, weather.seconds);
      if (diagrams && (panels.eschara || panels.drakon)) {
        if (diagramsDirty || now2 - diagramAt >= DIAGRAM_INTERVAL_MS) {
          const reading = skyAt(time, location2, bodyFrame);
          diagrams.draw({ time, reading, geometry: orbitGeometry(time, reading.solar), location: location2, cloud: cloud2, weather, tube, aurora });
          diagramsDirty = false;
          diagramAt = now2;
        }
      }
      const egregore = itinerary ? {
        vector: itinerary.at(time).vector,
        trail: Array.from({ length: EGREGORE_TRAIL }, (_, k) => itinerary.at(time - k).vector)
      } : null;
      globe == null ? void 0 : globe.draw({ time, frame: bodyFrame, siteKey: site, tube, aurora, now: now2, egregore });
    }
    function frame(now2) {
      frameNow = now2;
      raf = requestAnimationFrame(frame);
      loadTrace.frame(now2);
      if (epoch === null)
        epoch = now2;
      const dt = last === null ? 0 : Math.min(MAX_STEP_MS, now2 - last);
      last = now2;
      if (playbackRate() > 0) {
        time += dt / 1e3 * playbackRate();
        if (time >= cycle) {
          time = cycle;
          pause();
        }
      }
      timeBar.update();
      saveIfChanged();
      weather.update((now2 - epoch) / 1e3);
      if (site === "pole" && mossField) {
        const night = longNightIndex(time);
        if (mossField.night !== night) {
          mossField.reseed(night);
          mossGL == null ? void 0 : mossGL.upload();
          mossSteppedAt = now2;
        } else if (mossSteppedAt === null || now2 - mossSteppedAt >= MOSS_STEP_MS) {
          const progress = longNightProgress(time);
          mossField.step(progress > 0 && progress < 1);
          mossGL == null ? void 0 : mossGL.upload();
          mossSteppedAt = now2;
        }
        mossFrac = clamp2((now2 - mossSteppedAt) / MOSS_STEP_MS, 0, 1);
      }
      if (site === "pole") {
        const target = eclipseBloomAt(time, location2);
        const rate = playbackRate();
        const rising = target > eclipseShown;
        const cap = rate > 0 ? 1e3 * (rising ? ECLIPSE_SHOW_IN_DAYS : ECLIPSE_SHOW_OUT_DAYS) / rate : Infinity;
        const tau2 = Math.max(1, Math.min(rising ? ECLIPSE_SHOW_IN_MS : ECLIPSE_SHOW_OUT_MS, cap));
        eclipseShown += (target - eclipseShown) * (1 - Math.exp(-dt / tau2));
        const bloom = newYearBloom(time);
        const bloomTau = Math.max(1, Math.min(bloom > singularShown ? SINGULAR_SHOW_IN_MS : SINGULAR_SHOW_OUT_MS, rate > 0 ? 1e3 * 0.15 / rate : Infinity));
        singularShown += (bloom - singularShown) * (1 - Math.exp(-dt / bloomTau));
      } else {
        eclipseShown = 0;
        singularShown = 0;
      }
      camera.step(dt);
      const sized = surface.width > 0 && surface.height > 0;
      const f5 = sized && (glReady() || overlayReady()) ? frameAt(surface.height) : null;
      if (f5 && glReady())
        drawFrame(f5, localStarMatrix(f5));
      if (focusing && f5 && glReady()) {
        focusFrames++;
        if (focusFrames === 2)
          loadTrace.note("loading message painted: heavy compiles may start");
        if (cloud2 && settled2(f5)) {
          focusing = false;
          hideMessage();
          loadTrace.end("settled");
        }
      }
      if (!focusing && !prefetchStarted && vistaOnGPU === site)
        startPrefetch();
      drawOverlay(f5);
      drawPanels(now2);
    }
    raf = requestAnimationFrame(frame);
    cleanups.push(() => cancelAnimationFrame(raf));
    const settleLoading = () => {
      loadState = maps ? "ready" : "failed";
      startEventsWorker();
    };
    showMessage("labelLoading", true);
    focusing = true;
    loadTrace.begin(`first load (site ${site})`);
    const timing = (label) => loadTrace.note(label);
    let readyLogged = false;
    const logReady = () => {
      if (!readyLogged && cloud2 && vistas.has(site)) {
        readyLogged = true;
        timing("sky ready (message hidden)");
      }
    };
    logReadyHook = logReady;
    Promise.all([fetchPixels(root.dataset.clouds), fetchPixels(root.dataset.lightning)]).then(([colour, lightning]) => {
      if (destroyed)
        return;
      cloud2 = cloudFromImages(colour, lightning);
      timing("cloud images loaded and decoded");
      logReady();
      diagramsDirty = true;
      applySurface();
      if (vistas.has(site))
        hideMessage();
    }).catch((error) => {
      if (destroyed)
        return;
      console.error(error);
      showMessage("labelFailed");
    });
    Promise.all([
      loadSky({ skyUrl: root.dataset.sky, backgroundUrl: root.dataset.background }),
      fetchPixels(root.dataset.starAtlas),
      fetchPixels(root.dataset.colors),
      fetchPixels(root.dataset.heightmap)
    ]).then(([{ sky, background }, starAtlasImage, colours, heightmap]) => {
      if (destroyed)
        return;
      timing("sky, star atlas and maps loaded");
      const elevation = decodeHeightmapRG(heightmap.data);
      maps = { width: mapWidth, height: mapHeight, elevation, colors: colours.data };
      itinerary = createItinerary(maps);
      location2 = siteLocation(site, maps);
      overlayRenderer = createOverlay();
      cleanups.push(() => overlayRenderer.destroy());
      startWorker(root.dataset.worker, elevation, colours.data);
      startGL(sky, background, starAtlasImage);
      timing("renderers built");
      globe = createGlobe({
        canvas: globeCanvas,
        spots: [...root.querySelectorAll("[data-site]")],
        maps,
        camera: state.cameras.moonGlobe,
        onChange: () => saveIfChanged(),
        resetButton: root.querySelector("[data-reset='moonGlobe']")
      });
      cleanups.push(() => globe.destroy());
      globe.setVisible(panels.oikoumene);
      diagramsDirty = true;
      settleLoading();
    }).catch((error) => {
      if (destroyed)
        return;
      console.error(error);
      showMessage("labelFailed");
      settleLoading();
    });
    function destroy() {
      while (cleanups.length) {
        const cleanup = cleanups.pop();
        try {
          cleanup();
        } catch (error) {
          console.error(error);
        }
      }
      destroyed = true;
    }
    return { destroy };
  }
  var Oikoumene = {
    mounted() {
      this.oikoumene = createOikoumene(this.el);
    },
    destroyed() {
      if (this.oikoumene)
        this.oikoumene.destroy();
    }
  };

  // js/app.js
  var Hooks2 = {};
  Hooks2.Observatory = Observatory;
  Hooks2.Oikoumene = Oikoumene;
  Hooks2.SceneFocusManager = {
    mounted() {
      this.handleEvent("focus_post_input", () => {
        requestAnimationFrame(() => {
          const input = document.getElementById("post-content-input");
          if (input) {
            input.focus();
          }
        });
      });
      this._handleSceneKeys = (e) => {
        if (e.ctrlKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          this.pushEvent("cycle_scene", {
            direction: e.key === "ArrowUp" ? "up" : "down"
          });
        }
      };
      window.addEventListener("keydown", this._handleSceneKeys);
      this._handleVisibility = () => {
        this.pushEvent("tab_visibility_changed", { visible: !document.hidden });
      };
      document.addEventListener("visibilitychange", this._handleVisibility);
      this.pushEvent("tab_visibility_changed", { visible: !document.hidden });
    },
    destroyed() {
      if (this._handleSceneKeys) {
        window.removeEventListener("keydown", this._handleSceneKeys);
      }
      if (this._handleVisibility) {
        document.removeEventListener("visibilitychange", this._handleVisibility);
      }
    }
  };
  Hooks2.ChatScrollManager = {
    mounted() {
      this._currentSceneId = this.el.dataset.sceneId || null;
      this._wasNearBottom = true;
      this._loadingMore = false;
      this._scrollHeightBeforeUpdate = 0;
      this._scrollTopBeforeUpdate = 0;
      this._lastReportedPostId = null;
      this._readTrackTimer = null;
      this.scrollToBottom();
      this._trackReadPosts = () => {
        if (this.el.dataset.smartUnread !== "true")
          return;
        const posts = this.el.querySelectorAll("[data-post-id]");
        const containerBottom = this.el.getBoundingClientRect().bottom;
        let maxId = null;
        for (const post of posts) {
          if (post.getBoundingClientRect().top < containerBottom) {
            const id = parseInt(post.dataset.postId, 10);
            if (!maxId || id > maxId)
              maxId = id;
          }
        }
        if (maxId && maxId > (this._lastReportedPostId || 0)) {
          this._lastReportedPostId = maxId;
          this.pushEvent("mark_posts_read", { post_id: maxId });
        }
      };
      this.el.addEventListener("scroll", () => {
        clearTimeout(this._readTrackTimer);
        this._readTrackTimer = setTimeout(this._trackReadPosts, 600);
      });
      this._sentinel = this.el.querySelector("#load-more-sentinel");
      this._observer = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && this.el.dataset.hasMore === "true" && !this._loadingMore) {
          this._loadingMore = true;
          this.pushEvent("load_more_posts", {});
        }
      }, { root: this.el, threshold: 0 });
      this._observer.observe(this._sentinel);
      this.handleEvent("new_post_received", ({ is_own_post }) => {
        if (is_own_post) {
          this.scrollToBottom();
        } else {
          if (this._wasNearBottom) {
            this.scrollToBottom();
          }
        }
      });
      this.handleEvent("scroll_to_bottom", () => {
        if (this.isNearBottom()) {
          this.scrollToBottom();
        }
      });
      this.handleEvent("scroll_to_bottom_bugfix", () => {
        this.scrollToBottom();
      });
      this.handleEvent("posts_loaded", () => {
        this._loadingMore = false;
        const delta = this.el.scrollHeight - this._scrollHeightBeforeUpdate;
        if (delta > 0) {
          this.el.scrollTop = this._scrollTopBeforeUpdate + delta;
        }
      });
    },
    beforeUpdate() {
      this._wasNearBottom = this.isNearBottom();
      this._scrollHeightBeforeUpdate = this.el.scrollHeight;
      this._scrollTopBeforeUpdate = this.el.scrollTop;
    },
    updated() {
      const newSceneId = this.el.dataset.sceneId || null;
      if (newSceneId !== this._currentSceneId) {
        clearTimeout(this._readTrackTimer);
        this._readTrackTimer = null;
        this._currentSceneId = newSceneId;
        this._loadingMore = false;
        this._lastReportedPostId = null;
        const smartUnread = this.el.dataset.smartUnread === "true";
        const divider = this.el.querySelector("#unread-divider");
        if (smartUnread && divider) {
          requestAnimationFrame(() => {
            divider.scrollIntoView({ block: "start" });
          });
        } else {
          this.scrollToBottom();
        }
        if (this._observer && this._sentinel) {
          this._observer.unobserve(this._sentinel);
          this._observer.observe(this._sentinel);
        }
      }
    },
    destroyed() {
      if (this._observer)
        this._observer.disconnect();
      clearTimeout(this._readTrackTimer);
    },
    scrollToBottom() {
      requestAnimationFrame(() => {
        this.el.scrollTop = this.el.scrollHeight;
      });
    },
    isNearBottom() {
      const threshold = 200;
      return this.el.scrollHeight - this.el.scrollTop - this.el.clientHeight < threshold;
    }
  };
  Hooks2.PostContentInput = {
    mounted() {
      this.currentSceneId = null;
      this.typingTimer = null;
      this.isTyping = false;
      this.initForScene();
      this.el.addEventListener("input", () => {
        const storageKey = `draft_post_${this.currentSceneId}`;
        const hasContent = this.el.value.trim() !== "";
        if (hasContent) {
          localStorage.setItem(storageKey, this.el.value);
        } else {
          localStorage.removeItem(storageKey);
        }
        if (!this.isTyping) {
          this.isTyping = true;
          this.pushEvent("typing_state", { typing: true, has_buffer: hasContent });
        }
        clearTimeout(this.typingTimer);
        this.typingTimer = setTimeout(() => {
          this.isTyping = false;
          this.pushEvent("typing_state", {
            typing: false,
            has_buffer: this.el.value.trim() !== ""
          });
        }, 3e3);
      });
      this.handleEvent("post_submitted", () => {
        const storageKey = `draft_post_${this.currentSceneId}`;
        localStorage.removeItem(storageKey);
        clearTimeout(this.typingTimer);
        this.isTyping = false;
        this.pushEvent("typing_state", { typing: false, has_buffer: false });
      });
      this.el.focus();
      this.el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && e.ctrlKey) {
          e.preventDefault();
          const form = this.el.closest("form");
          if (form) {
            const submitEvent = new Event("submit", { bubbles: true, cancelable: true });
            form.dispatchEvent(submitEvent);
          }
        }
        if (e.key === " " && e.ctrlKey) {
          e.preventDefault();
          this.pushEvent("toggle_narrative_mode", {});
        }
        if (e.key === "g" && e.ctrlKey) {
          e.preventDefault();
          document.dispatchEvent(new Event("grimoire:toggle"));
        }
      });
    },
    updated() {
      const newSceneId = this.el.dataset.sceneId;
      if (newSceneId !== this.currentSceneId) {
        this.initForScene();
      }
    },
    initForScene() {
      const newSceneId = this.el.dataset.sceneId;
      this.currentSceneId = newSceneId;
      this.isTyping = false;
      clearTimeout(this.typingTimer);
      const storageKey = `draft_post_${newSceneId}`;
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        this.el.value = saved;
        this.pushEvent("update_post_content", { content: saved });
        this.pushEvent("typing_state", { typing: false, has_buffer: true });
      } else {
        this.el.value = "";
        this.pushEvent("typing_state", { typing: false, has_buffer: false });
      }
    },
    destroyed() {
      clearTimeout(this.typingTimer);
    }
  };
  Hooks2.Grimoire = {
    mounted() {
      this.textareaId = this.el.dataset.textareaId;
      this.trigger = this.el.querySelector(".grimoire-trigger");
      this.popover = this.el.querySelector(".grimoire-popover");
      this.glyphsContainer = this.el.querySelector(".grimoire-glyphs");
      this.addInput = this.el.querySelector(".grimoire-add-input");
      this.addBtn = this.el.querySelector(".grimoire-add-btn");
      this.selectedIndex = 0;
      this.loadGlyphs();
      this.renderGlyphs();
      this.trigger.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.togglePopover();
      });
      this.addBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.showAddInput();
      });
      this.addInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.addGlyph();
        } else if (e.key === "Escape") {
          e.preventDefault();
          this.hideAddInput();
        }
      });
      this.popover.addEventListener("keydown", (e) => {
        var _a2;
        if (this.addInput.style.display !== "none")
          return;
        const items = this.getNavItems();
        if (!items.length)
          return;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          this.selectedIndex = (this.selectedIndex + 1) % items.length;
          this.focusSelected(items);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          this.selectedIndex = (this.selectedIndex - 1 + items.length) % items.length;
          this.focusSelected(items);
        } else if (e.key === "Enter") {
          e.preventDefault();
          (_a2 = items[this.selectedIndex]) == null ? void 0 : _a2.click();
        } else if (e.key === "Escape") {
          e.preventDefault();
          this.closePopover();
        }
      });
      this._outsideClick = (e) => {
        if (this.popover.style.display !== "none" && !this.el.contains(e.target)) {
          this.popover.style.display = "none";
        }
      };
      document.addEventListener("click", this._outsideClick);
      this._toggleHandler = () => this.togglePopover();
      document.addEventListener("grimoire:toggle", this._toggleHandler);
    },
    destroyed() {
      document.removeEventListener("click", this._outsideClick);
      document.removeEventListener("grimoire:toggle", this._toggleHandler);
    },
    getNavItems() {
      const btns = Array.from(this.glyphsContainer.querySelectorAll(".grimoire-glyph-btn"));
      btns.push(this.addBtn);
      return btns;
    },
    focusSelected(items) {
      items = items || this.getNavItems();
      if (items[this.selectedIndex]) {
        items[this.selectedIndex].focus();
      }
    },
    loadGlyphs() {
      try {
        this.glyphs = JSON.parse(localStorage.getItem("grimoire_glyphs") || "[]");
      } catch (e) {
        this.glyphs = [];
      }
    },
    saveGlyphs() {
      localStorage.setItem("grimoire_glyphs", JSON.stringify(this.glyphs));
    },
    togglePopover() {
      if (this.popover.style.display === "none") {
        this.loadGlyphs();
        this.renderGlyphs();
        this.hideAddInput();
        this.popover.style.display = "block";
        this.selectedIndex = 0;
        this.focusSelected();
      } else {
        this.closePopover();
      }
    },
    closePopover() {
      this.popover.style.display = "none";
      this.hideAddInput();
      const textarea = document.getElementById(this.textareaId);
      if (textarea)
        textarea.focus();
    },
    showAddInput() {
      this.addInput.style.display = "block";
      this.addInput.value = "";
      this.addInput.focus();
    },
    hideAddInput() {
      this.addInput.style.display = "none";
      this.addInput.value = "";
    },
    renderGlyphs() {
      this.glyphsContainer.innerHTML = "";
      this.glyphs.forEach((g, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "grimoire-glyph-btn";
        btn.textContent = g.glyph;
        btn.tabIndex = -1;
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          this.insertGlyph(g.glyph);
        });
        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          this.glyphs.splice(i, 1);
          this.saveGlyphs();
          this.renderGlyphs();
          this.selectedIndex = Math.min(this.selectedIndex, this.getNavItems().length - 1);
          this.focusSelected();
        });
        const removeBtn = document.createElement("span");
        removeBtn.className = "grimoire-glyph-remove";
        removeBtn.textContent = "\xD7";
        removeBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.glyphs.splice(i, 1);
          this.saveGlyphs();
          this.renderGlyphs();
          this.selectedIndex = Math.min(this.selectedIndex, this.getNavItems().length - 1);
          this.focusSelected();
        });
        const wrapper = document.createElement("div");
        wrapper.className = "grimoire-glyph-wrapper";
        wrapper.appendChild(btn);
        wrapper.appendChild(removeBtn);
        this.glyphsContainer.appendChild(wrapper);
      });
    },
    addGlyph() {
      const glyph = this.addInput.value.trim();
      if (!glyph)
        return;
      this.glyphs.push({ glyph });
      this.saveGlyphs();
      this.renderGlyphs();
      this.hideAddInput();
      this.selectedIndex = this.glyphs.length - 1;
      this.focusSelected();
    },
    insertGlyph(glyph) {
      const textarea = document.getElementById(this.textareaId);
      if (!textarea)
        return;
      textarea.focus();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const text = textarea.value;
      if (start !== end) {
        const selected = text.substring(start, end);
        const newText = text.substring(0, start) + glyph + selected + glyph + text.substring(end);
        textarea.value = newText;
        textarea.selectionStart = start;
        textarea.selectionEnd = end + glyph.length * 2;
      } else {
        const newText = text.substring(0, start) + glyph + glyph + text.substring(start);
        textarea.value = newText;
        textarea.selectionStart = textarea.selectionEnd = start + glyph.length;
      }
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      this.popover.style.display = "none";
      this.hideAddInput();
      textarea.focus();
    }
  };
  Hooks2.LibraryBodyEditor = {
    mounted() {
      const slug = this.el.dataset.folioSlug;
      this.storageKey = slug ? `library_body_${slug}` : null;
      this.textarea = document.getElementById("library-body-textarea");
      if (this.storageKey && this.textarea) {
        this.baseValue = this.textarea.value;
        const raw = localStorage.getItem(this.storageKey);
        if (raw) {
          try {
            const draft = JSON.parse(raw);
            if (draft.base === this.baseValue) {
              this.textarea.value = draft.content;
              this.textarea.dispatchEvent(new Event("input", { bubbles: true }));
            } else {
              localStorage.removeItem(this.storageKey);
            }
          } catch (_e2) {
            localStorage.removeItem(this.storageKey);
          }
        }
        this._inputHandler = () => {
          if (this.textarea.value.trim()) {
            localStorage.setItem(this.storageKey, JSON.stringify({
              content: this.textarea.value,
              base: this.baseValue
            }));
          } else {
            localStorage.removeItem(this.storageKey);
          }
        };
        this.textarea.addEventListener("input", this._inputHandler);
      }
      this.handleEvent("body_saved", () => {
        if (this.storageKey)
          localStorage.removeItem(this.storageKey);
      });
      const cancelBtn = this.el.querySelector("[phx-click='cancel_edit_body']");
      if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
          if (this.storageKey)
            localStorage.removeItem(this.storageKey);
        });
      }
      this.el.querySelectorAll("[data-insert-tag]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tagName = btn.dataset.insertTag;
          const textarea = document.getElementById("library-body-textarea");
          if (!textarea)
            return;
          const start = textarea.selectionStart;
          const end = textarea.selectionEnd;
          const selected = textarea.value.substring(start, end);
          const insert = `[${tagName}]${selected}[/${tagName}]`;
          textarea.value = textarea.value.substring(0, start) + insert + textarea.value.substring(end);
          const newPos = start + insert.length - `[/${tagName}]`.length;
          textarea.setSelectionRange(newPos, newPos);
          textarea.focus();
          textarea.dispatchEvent(new Event("input", { bubbles: true }));
        });
      });
    },
    destroyed() {
      if (this.textarea && this._inputHandler) {
        this.textarea.removeEventListener("input", this._inputHandler);
      }
    }
  };
  Hooks2.OOCContentInput = {
    mounted() {
      this.currentSceneId = null;
      this.initForScene();
      this.el.addEventListener("input", () => {
        const storageKey = `draft_ooc_${this.currentSceneId}`;
        if (this.el.value.trim()) {
          localStorage.setItem(storageKey, this.el.value);
        } else {
          localStorage.removeItem(storageKey);
        }
      });
      this.handleEvent("post_submitted", () => {
        const storageKey = `draft_ooc_${this.currentSceneId}`;
        localStorage.removeItem(storageKey);
      });
      this.el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && e.ctrlKey) {
          e.preventDefault();
          const form = this.el.closest("form");
          if (form) {
            const submitEvent = new Event("submit", { bubbles: true, cancelable: true });
            form.dispatchEvent(submitEvent);
          }
        }
        if (e.key === " " && e.ctrlKey) {
          e.preventDefault();
          this.pushEvent("toggle_narrative_mode", {});
        }
      });
    },
    updated() {
      const newSceneId = this.el.dataset.sceneId;
      if (newSceneId !== this.currentSceneId) {
        this.initForScene();
      }
    },
    initForScene() {
      const newSceneId = this.el.dataset.sceneId;
      this.currentSceneId = newSceneId;
      const storageKey = `draft_ooc_${newSceneId}`;
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        this.el.value = saved;
        this.pushEvent("update_post_content", { ooc_content: saved });
      } else {
        this.el.value = "";
      }
    }
  };
  Hooks2.BBSBoardSort = {
    mounted() {
      this.setupSortable();
    },
    updated() {
      this.setupSortable();
    },
    setupSortable() {
      const managing = this.el.dataset.manage === "true";
      if (managing && !this.sortable) {
        this.sortable = new Sortable(this.el, {
          animation: 150,
          handle: "[data-drag-handle]",
          ghostClass: "opacity-50",
          onEnd: () => {
            const ids = Array.from(this.el.querySelectorAll("[data-id]")).map((el) => el.dataset.id);
            this.pushEvent("reorder_boards", { ids });
          }
        });
      } else if (!managing && this.sortable) {
        this.sortable.destroy();
        this.sortable = null;
      }
    },
    destroyed() {
      if (this.sortable)
        this.sortable.destroy();
    }
  };
  Hooks2.Sortable = {
    mounted() {
      new Sortable(this.el, {
        animation: 150,
        ghostClass: "opacity-50",
        onEnd: (event) => {
          this.pushEvent("reorder_song", {
            new_order: event.newIndex,
            song_id: event.item.dataset.id
          });
        }
      });
    }
  };
  Hooks2.ContentDragDrop = {
    mounted() {
      this.setupDragDrop();
    },
    updated() {
      this.setupDragDrop();
    },
    setupDragDrop() {
      const hook = this;
      const container = this.el;
      container.querySelectorAll("[data-draggable]").forEach((item) => {
        item.setAttribute("draggable", "true");
        item.ondragstart = (e) => {
          e.dataTransfer.setData("text/plain", JSON.stringify({
            id: item.dataset.id,
            type: item.dataset.type
          }));
          e.dataTransfer.effectAllowed = "move";
          item.classList.add("opacity-50");
        };
        item.ondragend = () => {
          item.classList.remove("opacity-50");
          container.querySelectorAll(".drop-highlight").forEach((el) => {
            el.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
          });
        };
      });
      container.querySelectorAll("[data-drop-folder]").forEach((folder) => {
        folder.ondragover = (e) => {
          const raw = e.dataTransfer.types.includes("text/plain");
          if (!raw)
            return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          folder.classList.add("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
        };
        folder.ondragleave = (e) => {
          if (!folder.contains(e.relatedTarget)) {
            folder.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
          }
        };
        folder.ondrop = (e) => {
          e.preventDefault();
          folder.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
          let data;
          try {
            data = JSON.parse(e.dataTransfer.getData("text/plain"));
          } catch (e2) {
            return;
          }
          const targetFolderId = folder.dataset.dropFolder;
          if (data.type === "folder" && data.id === targetFolderId)
            return;
          hook.pushEvent("drop_into_folder", {
            item_id: data.id,
            item_type: data.type,
            folder_id: targetFolderId
          });
        };
      });
      const parentZone = container.querySelector("[data-drop-parent]");
      if (parentZone) {
        parentZone.ondragover = (e) => {
          if (!e.dataTransfer.types.includes("text/plain"))
            return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          parentZone.classList.add("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
        };
        parentZone.ondragleave = (e) => {
          if (!parentZone.contains(e.relatedTarget)) {
            parentZone.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
          }
        };
        parentZone.ondrop = (e) => {
          e.preventDefault();
          parentZone.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
          let data;
          try {
            data = JSON.parse(e.dataTransfer.getData("text/plain"));
          } catch (e2) {
            return;
          }
          hook.pushEvent("drop_into_parent", {
            item_id: data.id,
            item_type: data.type
          });
        };
      }
    }
  };
  Hooks2.TooltipUpdater = {
    mounted() {
      const templateId = this.el.dataset.tooltipTemplate;
      const template = document.getElementById(templateId);
      if (template && window.tippy) {
        this.tippy = window.tippy(this.el, {
          content: template.innerHTML,
          allowHTML: true,
          theme: "light-border",
          placement: "bottom"
        });
      } else {
        console.warn("Tippy not available or template not found:", templateId);
      }
    },
    updated() {
      const templateId = this.el.dataset.tooltipTemplate;
      const template = document.getElementById(templateId);
      if (template && this.tippy) {
        this.tippy.destroy();
        this.tippy = window.tippy(this.el, {
          content: template.innerHTML,
          allowHTML: true,
          theme: "light-border",
          placement: "bottom"
        });
      }
    },
    destroyed() {
      if (this.tippy) {
        this.tippy.destroy();
      }
    }
  };
  Hooks2.LibraryProlegomenonTOC = {
    mounted() {
      this.buildTOC();
    },
    updated() {
      this.buildTOC();
    },
    destroyed() {
      if (this._toc) {
        this._toc.remove();
        this._toc = null;
      }
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
      }
    },
    buildTOC() {
      const el = this.el;
      const headings = Array.from(el.querySelectorAll("h1, h2, h3"));
      if (headings.length < 2) {
        if (this._toc) {
          this._toc.remove();
          this._toc = null;
        }
        return;
      }
      const slugCounts = {};
      headings.forEach((h) => {
        const base = h.textContent.trim().toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");
        slugCounts[base] = (slugCounts[base] || 0) + 1;
        h.id = slugCounts[base] > 1 ? `${base}-${slugCounts[base]}` : base;
      });
      const items = headings.map((h) => {
        const indent = (parseInt(h.tagName[1]) - 1) * 14;
        return `<li style="padding-left:${indent}px"><a class="library-toc-link" href="#${h.id}">${h.textContent.trim()}</a></li>`;
      }).join("");
      if (!this._toc) {
        this._toc = document.createElement("div");
        this._toc.className = "library-prolog-toc";
        document.body.appendChild(this._toc);
      }
      const annotationsEl = document.getElementById("folio-toc");
      const annotationsLink = annotationsEl ? `<div class="library-prolog-toc-footer"><a class="library-toc-link" href="#folio-toc">annotations \u2193</a></div>` : "";
      this._toc.innerHTML = `<div class="library-prolog-toc-header"><a class="library-toc-link" href="#">\u2191 top</a></div><div class="library-prolog-toc-title">Contents</div><ul class="library-prolog-toc-list">${items}</ul>${annotationsLink}`;
      this.positionTOC();
      if (!this._resizeObserver) {
        this._resizeObserver = new ResizeObserver(() => this.positionTOC());
        this._resizeObserver.observe(document.documentElement);
      }
    },
    positionTOC() {
      if (!this._toc)
        return;
      const rect = this.el.getBoundingClientRect();
      const tocWidth = 360;
      const gap = 0;
      const rightMargin = window.innerWidth - rect.right;
      if (rightMargin < tocWidth + gap) {
        this._toc.style.display = "none";
        return;
      }
      this._toc.style.display = "block";
      this._toc.style.position = "fixed";
      this._toc.style.top = "calc(100px + 1rem)";
      this._toc.style.left = `${rect.right + gap}px`;
      this._toc.style.width = `${Math.min(tocWidth, rightMargin - gap)}px`;
    }
  };
  Hooks2.LibraryComposer = {
    mounted() {
      this.initSortable();
      this.initShiftClick();
      this.initRangeHover();
      this.initRangeClick();
    },
    updated() {
      if (this.sortable) {
        this.sortable.destroy();
      }
      this.initSortable();
    },
    destroyed() {
      if (this.sortable) {
        this.sortable.destroy();
      }
      if (this._clickSuppressor) {
        this.el.removeEventListener("click", this._clickSuppressor, true);
      }
      if (this.onDocClick) {
        document.removeEventListener("click", this.onDocClick);
      }
      if (this._onMouseover) {
        document.removeEventListener("mouseover", this._onMouseover);
      }
      if (this._onMouseout) {
        document.removeEventListener("mouseout", this._onMouseout);
      }
      if (this._onRangeClick) {
        document.removeEventListener("click", this._onRangeClick, true);
      }
    },
    initSortable() {
      const list = this.el.querySelector("#composer-entry-list") || this.el;
      this.justDragged = false;
      this.sortable = new Sortable(list, {
        animation: 150,
        ghostClass: "opacity-50",
        handle: ".drag-handle",
        onStart: (event) => {
          this.justDragged = false;
          const groupId = event.item.dataset.groupId;
          this.groupSnapshot = groupId ? Array.from(list.querySelectorAll(`[data-group-id="${groupId}"]`)).map((el) => el.dataset.entryId) : null;
        },
        onEnd: (event) => {
          this.justDragged = true;
          const draggedEl = event.item;
          const draggedGroupId = draggedEl.dataset.groupId;
          if (draggedGroupId && this.groupSnapshot) {
            const groupEls = this.groupSnapshot.map((id) => list.querySelector(`[data-entry-id="${id}"]`)).filter(Boolean);
            const draggedRank = groupEls.indexOf(draggedEl);
            for (const el of groupEls.slice(0, draggedRank)) {
              list.insertBefore(el, draggedEl);
            }
            let anchor = draggedEl.nextSibling;
            for (const el of groupEls.slice(draggedRank + 1)) {
              list.insertBefore(el, anchor);
              anchor = el.nextSibling;
            }
          }
          const items = list.querySelectorAll("[data-entry-id]");
          const orderedIds = Array.from(items).map((el) => el.dataset.entryId).filter(Boolean).join(",");
          this.pushEvent("reorder_entries", { ids: orderedIds });
        }
      });
      this._clickSuppressor = (e) => {
        if (this.justDragged) {
          this.justDragged = false;
          e.stopPropagation();
          e.preventDefault();
        }
      };
      this.el.addEventListener("click", this._clickSuppressor, true);
    },
    initShiftClick() {
      this.onDocClick = (e) => {
        const postEl = e.target.closest("[id^='browser-post-']");
        if (!postEl || !e.shiftKey)
          return;
        e.preventDefault();
        e.stopPropagation();
        const postId = postEl.id.replace("browser-post-", "");
        const sceneEl = postEl.closest("[data-scene-id]");
        const sceneId = sceneEl ? sceneEl.dataset.sceneId : null;
        if (postId && sceneId) {
          this.pushEvent("shift_select_post", {
            "post-id": postId,
            "scene-id": sceneId
          });
        }
      };
      document.addEventListener("click", this.onDocClick);
    },
    initRangeHover() {
      this._clearRangePreview = () => {
        document.querySelectorAll(".browser-range-preview").forEach((el) => el.classList.remove("browser-range-preview"));
      };
      this._onMouseover = (e) => {
        const panel = document.getElementById("scene-browser-panel");
        const anchorId = panel == null ? void 0 : panel.dataset.rangeAnchorId;
        if (!anchorId)
          return;
        const postEl = e.target.closest("[id^='browser-post-']");
        if (!postEl)
          return;
        const sceneEl = postEl.closest("[data-scene-id]");
        if (!sceneEl)
          return;
        const anchorEl = document.getElementById(`browser-post-${anchorId}`);
        if (!anchorEl)
          return;
        const allPosts = Array.from(sceneEl.querySelectorAll("[id^='browser-post-']"));
        if (!allPosts.includes(anchorEl))
          return;
        const anchorIdx = allPosts.indexOf(anchorEl);
        const hoveredIdx = allPosts.indexOf(postEl);
        const start = Math.min(anchorIdx, hoveredIdx);
        const end = Math.max(anchorIdx, hoveredIdx);
        allPosts.forEach((el, i) => {
          el.classList.toggle("browser-range-preview", i >= start && i <= end);
        });
      };
      this._onMouseout = (e) => {
        var _a2;
        if (!((_a2 = e.relatedTarget) == null ? void 0 : _a2.closest("[id^='browser-post-']"))) {
          this._clearRangePreview();
        }
      };
      document.addEventListener("mouseover", this._onMouseover);
      document.addEventListener("mouseout", this._onMouseout);
    },
    initRangeClick() {
      this._onRangeClick = (e) => {
        const panel = document.getElementById("scene-browser-panel");
        const anchorId = panel == null ? void 0 : panel.dataset.rangeAnchorId;
        if (!anchorId)
          return;
        if (e.shiftKey)
          return;
        if (e.target.closest("[data-from-btn]"))
          return;
        const postEl = e.target.closest("[id^='browser-post-']");
        if (!postEl)
          return;
        e.preventDefault();
        e.stopPropagation();
        this._clearRangePreview();
        const postId = postEl.id.replace("browser-post-", "");
        const sceneEl = postEl.closest("[data-scene-id]");
        const sceneId = sceneEl == null ? void 0 : sceneEl.dataset.sceneId;
        if (postId && sceneId) {
          this.pushEvent("add_range", {
            "from-post-id": anchorId,
            "to-post-id": postId,
            "scene-id": sceneId
          });
        }
      };
      document.addEventListener("click", this._onRangeClick, true);
    }
  };
  Hooks2.LibrarySceneTooltip = {
    mounted() {
      this.initTooltips();
    },
    updated() {
      this.initTooltips();
    },
    initTooltips() {
      if (!window.tippy)
        return;
      this.el.querySelectorAll("[data-scene-name]").forEach((el) => {
        if (el._tippy)
          el._tippy.destroy();
        const sceneName = el.dataset.sceneName;
        const sceneSlug = el.dataset.sceneSlug || "";
        const wrap2 = document.createElement("div");
        wrap2.className = "library-scene-tooltip";
        const label = document.createElement("span");
        label.textContent = "from: ";
        if (sceneSlug && /^[a-z0-9-]+$/.test(sceneSlug)) {
          const a = document.createElement("a");
          a.href = "/scenes/archives/" + sceneSlug;
          a.textContent = sceneName;
          wrap2.append(label, a);
        } else {
          const name = document.createElement("span");
          name.textContent = sceneName;
          wrap2.append(label, name);
        }
        window.tippy(el, {
          content: wrap2,
          allowHTML: true,
          interactive: !!sceneSlug,
          theme: "library-scene",
          trigger: "mouseenter",
          placement: "left",
          delay: [300, 0]
        });
      });
    }
  };
  Hooks2.CardReferenceTooltip = {
    _initTooltips() {
      const links = this.el.querySelectorAll("a.card-reference[data-card-img]");
      links.forEach((link) => {
        if (link._cardRefInit)
          return;
        link._cardRefInit = true;
        link.addEventListener("click", (e) => e.stopPropagation());
        const imgSrc = link.getAttribute("data-card-img");
        if (imgSrc && window.tippy) {
          window.tippy(link, {
            content: `<img src="${imgSrc}" class="card-reference-tooltip-img" />`,
            allowHTML: true,
            placement: "top",
            delay: [200, 0],
            theme: "card-reference"
          });
        }
      });
    },
    mounted() {
      this._initTooltips();
    },
    updated() {
      this._initTooltips();
    }
  };
  Hooks2.MusicPlayer = {
    mounted() {
      const MP = "[MusicPlayer]";
      const audio = document.getElementById("audio-player");
      const volumeControl = document.getElementById("volume-control");
      const songTitle = document.getElementById("song-title");
      const queuedBy = document.getElementById("queued-by");
      const queueList = document.getElementById("queue-list");
      const manualPlayBtn = document.getElementById("manual-play-btn");
      console.log(MP, "Hook mounted");
      const savedVolume = localStorage.getItem("volume");
      const userVolume = savedVolume !== null ? parseFloat(savedVolume) : 0.5;
      audio.volume = userVolume;
      volumeControl.value = userVolume * 100;
      console.log(MP, "Volume restored from localStorage:", {
        raw: savedVolume,
        parsed: userVolume,
        slider: volumeControl.value
      });
      this.isMainTab = true;
      this.channel = new BroadcastChannel("strangepaths_music");
      setTimeout(() => {
        console.log(MP, "Sending cross-tab ping");
        this.channel.postMessage({ type: "ping" });
      }, 50);
      this.channel.onmessage = (event) => {
        if (event.data.type === "pong") {
          console.log(MP, "Received pong \u2014 another tab is active, muting audio output (slider stays at user value)");
          this.isMainTab = false;
          audio.volume = 0;
          manualPlayBtn == null ? void 0 : manualPlayBtn.classList.remove("hidden");
        } else if (event.data.type === "ping") {
          console.log(MP, "Received ping from another tab, responding with pong");
          this.channel.postMessage({ type: "pong" });
        }
      };
      setTimeout(() => {
        if (this.isMainTab) {
          audio.volume = userVolume;
          console.log(MP, "Confirmed main tab \u2014 volume set to", userVolume);
        } else {
          console.log(MP, "Confirmed secondary tab \u2014 audio muted, user volume preserved as", userVolume);
        }
      }, 150);
      manualPlayBtn.classList.add("hidden");
      manualPlayBtn.addEventListener("click", () => {
        this.isMainTab = true;
        const vol = localStorage.getItem("volume");
        const restoreVol = vol !== null ? parseFloat(vol) : 0.5;
        audio.volume = restoreVol;
        volumeControl.value = restoreVol * 100;
        console.log(MP, "Manual play clicked \u2014 claiming main tab, restoring volume to", restoreVol);
        audio.play();
        manualPlayBtn.classList.add("hidden");
      });
      let currentSongId = null;
      audio.addEventListener("timeupdate", () => {
        const progress = audio.currentTime / audio.duration * 100;
        const progressFill = document.getElementById("progress-fill");
        if (progressFill) {
          progressFill.style.width = `${progress || 0}%`;
        }
      });
      volumeControl.addEventListener("input", (e) => {
        const volume = e.target.value / 100;
        audio.volume = volume;
        localStorage.setItem("volume", volume);
        console.log(MP, "Volume slider changed:", volume);
        if (volume == 0) {
          manualPlayBtn.classList.remove("hidden");
        }
      });
      this.handleEvent("play_song", ({ song_id, title, link, queued_by, start_position }) => {
        console.log(MP, "Received play_song:", {
          song_id,
          title,
          queued_by,
          start_position,
          isMainTab: this.isMainTab,
          audioVolume: audio.volume
        });
        currentSongId = song_id;
        audio.src = link;
        audio.load();
        if (!this.isMainTab) {
          console.log(MP, "Secondary tab \u2014 showing manual play button, not autoplaying");
          manualPlayBtn == null ? void 0 : manualPlayBtn.classList.remove("hidden");
        } else {
          const startPlayback = () => {
            if (start_position) {
              audio.currentTime = start_position;
            }
            audio.play().catch((err) => {
              console.warn(MP, "Autoplay blocked:", err.message);
              manualPlayBtn == null ? void 0 : manualPlayBtn.classList.remove("hidden");
            });
          };
          if (audio.readyState >= 1) {
            console.log(MP, "Primary tab \u2014 metadata ready, playing immediately");
            startPlayback();
          } else {
            console.log(MP, "Primary tab \u2014 waiting for metadata before playing");
            audio.addEventListener("loadedmetadata", () => {
              console.log(MP, "Metadata loaded, starting playback");
              startPlayback();
            }, { once: true });
          }
        }
        songTitle.textContent = title;
        queuedBy.textContent = `Queued by ${queued_by}`;
      });
      this.handleEvent("queue_update", ({ now_playing, queue, queue_length }) => {
        console.log(MP, "Queue update:", { now_playing, queue_length, items: queue.length });
        if (queueList) {
          queueList.innerHTML = queue.map((item, i) => `<li>${i + 1}. ${item.title} (by ${item.queued_by})</li>`).join("");
        }
      });
      this.handleEvent("stopped", () => {
        console.log(MP, "Received stop \u2014 pausing audio, clearing source");
        audio.pause();
        audio.src = "";
        currentSongId = null;
      });
      audio.addEventListener("ended", () => {
        console.log(MP, "Song ended, currentSongId:", currentSongId);
        if (currentSongId) {
          console.log(MP, "Pushing song_ended event to server");
          this.pushEvent("song_ended", { song_id: currentSongId });
        }
      });
      audio.addEventListener("error", () => {
        const err = audio.error;
        console.error(MP, "Audio element error:", {
          code: err == null ? void 0 : err.code,
          message: err == null ? void 0 : err.message,
          src: audio.src,
          currentSongId
        });
      });
      audio.addEventListener("stalled", () => {
        console.warn(MP, "Audio stalled \u2014 network may be slow", {
          src: audio.src,
          currentTime: audio.currentTime,
          readyState: audio.readyState
        });
      });
      audio.addEventListener("waiting", () => {
        console.log(MP, "Audio waiting for data (buffering)", {
          currentTime: audio.currentTime,
          readyState: audio.readyState
        });
      });
    },
    destroyed() {
      console.log("[MusicPlayer]", "Hook destroyed \u2014 closing BroadcastChannel");
      if (this.channel) {
        this.channel.close();
      }
    }
  };
  Hooks2.ActivityNotifier = {
    mounted() {
      this.COALESCE_DEBOUNCE_MS = 1500;
      this.COALESCE_MAX_MS = 12e3;
      this.TOAST_TTL_MS = 6e3;
      this.TOAST_CAP = 4;
      this.SOUNDS = {
        scene: "/audio/notif/scene.mp3",
        library: "/audio/notif/library.mp3",
        bbs: "/audio/notif/bbs.mp3",
        rumor: "/audio/notif/rumor.mp3"
      };
      this.NOUN = {
        scene: "post",
        library: "update",
        bbs: "post",
        rumor: "node"
      };
      this.SOURCE_LABEL = {
        scene: "Scene",
        library: "Library",
        bbs: "Linkpearl",
        rumor: "Rumor map"
      };
      this.audio = {};
      Object.keys(this.SOUNDS).forEach((s) => {
        const a = new Audio(this.SOUNDS[s]);
        a.preload = "auto";
        a.volume = 0.5;
        this.audio[s] = a;
      });
      this.pending = {};
      this.isPrimary = false;
      this._toastRoot = null;
      this._releasePrimary = null;
      if (navigator.locks && typeof navigator.locks.request === "function") {
        navigator.locks.request("sp_notif_primary", { mode: "exclusive" }, () => {
          this.isPrimary = true;
          return new Promise((resolve) => {
            this._releasePrimary = resolve;
          });
        }).catch(() => {
          this.isPrimary = true;
        });
      } else {
        this.isPrimary = true;
      }
      this.handleEvent("activity", (payload) => this.onActivity(payload));
    },
    destroyed() {
      if (this._releasePrimary)
        this._releasePrimary();
      Object.values(this.pending).forEach((p) => {
        clearTimeout(p.timer);
        clearTimeout(p.maxTimer);
      });
    },
    currentContext() {
      const el = document.querySelector("[data-notif-context]");
      return el ? el.getAttribute("data-notif-context") : null;
    },
    onActivity(payload) {
      if (!this.isPrimary)
        return;
      if (payload.context_key && payload.context_key === this.currentContext() && document.hasFocus()) {
        return;
      }
      const source = payload.source;
      const st = this.pending[source] || { count: 0, payload: null, timer: null, maxTimer: null };
      st.count += 1;
      st.payload = payload;
      clearTimeout(st.timer);
      st.timer = setTimeout(() => this.fire(source), this.COALESCE_DEBOUNCE_MS);
      if (!st.maxTimer) {
        st.maxTimer = setTimeout(() => this.fire(source), this.COALESCE_MAX_MS);
      }
      this.pending[source] = st;
    },
    fire(source) {
      const st = this.pending[source];
      if (!st)
        return;
      clearTimeout(st.timer);
      clearTimeout(st.maxTimer);
      delete this.pending[source];
      const p = st.payload;
      const count = st.count;
      const cues = p.cues || {};
      const noun = this.NOUN[source] || "update";
      const label = this.SOURCE_LABEL[source] || "Activity";
      const headline = count > 1 ? `${count} new ${noun}s in ${p.title}` : p.title ? `${p.title}` : "New activity";
      const body = count > 1 ? "" : p.excerpt || "";
      const who = count === 1 && p.actor_name ? p.actor_name : null;
      const contextLine = who ? `${label} \xB7 ${who}` : label;
      const notifTitle = `${label} \xB7 ${headline}`;
      const notifBody = who && body ? `${who}: ${body}` : body || who || "";
      if (cues.sound && this.audio[source]) {
        try {
          this.audio[source].currentTime = 0;
          const pr = this.audio[source].play();
          if (pr && pr.catch)
            pr.catch(() => {
            });
        } catch (_e2) {
        }
      }
      const hidden = document.hidden;
      if (cues.web && hidden && typeof window.Notification !== "undefined" && Notification.permission === "granted") {
        try {
          const n3 = new Notification(notifTitle, { body: notifBody, tag: source, renotify: false, data: { url: p.url } });
          n3.onclick = (ev) => {
            ev.preventDefault();
            window.focus();
            if (p.url)
              window.location = p.url;
            n3.close();
          };
        } catch (_e2) {
          this.toast(contextLine, headline, body, p.url, source);
        }
      } else if (cues.web && !hidden) {
        this.toast(contextLine, headline, body, p.url, source);
      } else if (cues.sound && !hidden) {
        this.toast(contextLine, headline, body, p.url, source);
      }
    },
    ensureToastRoot() {
      if (this._toastRoot && document.body.contains(this._toastRoot))
        return this._toastRoot;
      const root = document.createElement("div");
      root.className = "notif-toast-stack";
      root.id = "notif-toast-stack";
      document.body.appendChild(root);
      this._toastRoot = root;
      return root;
    },
    toast(context, title, body, url, source) {
      const root = this.ensureToastRoot();
      while (root.children.length >= this.TOAST_CAP)
        root.removeChild(root.firstChild);
      const el = document.createElement(url ? "a" : "div");
      el.className = "notif-toast";
      if (source)
        el.dataset.source = source;
      if (url) {
        el.href = url;
      }
      el.innerHTML = (context ? `<span class="notif-toast-source"></span>` : "") + `<span class="notif-toast-title"></span>` + (body ? `<span class="notif-toast-body"></span>` : "");
      if (context)
        el.querySelector(".notif-toast-source").textContent = context;
      el.querySelector(".notif-toast-title").textContent = title;
      if (body)
        el.querySelector(".notif-toast-body").textContent = body;
      const kill = () => {
        if (el.parentNode)
          el.parentNode.removeChild(el);
      };
      el.addEventListener("click", (e) => {
        if (!url)
          e.preventDefault();
        kill();
      });
      setTimeout(kill, this.TOAST_TTL_MS);
      root.appendChild(el);
    }
  };
  Hooks2.PinnedScenes = {
    mounted() {
      const stored = localStorage.getItem("pinnedSceneIds");
      const ids = stored ? JSON.parse(stored) : [];
      this.pushEvent("restore_pinned_scenes", { ids });
      this.handleEvent("update_pinned_scenes", ({ ids: ids2 }) => {
        localStorage.setItem("pinnedSceneIds", JSON.stringify(ids2));
      });
    }
  };
  Hooks2.TemenosMoveReporter = {
    mounted() {
      canvas = document.getElementById("temenos");
      this.el.addEventListener("mousemove", (e) => {
        this.pushEvent("move", getMousePosition(canvas, e));
      });
    }
  };
  Hooks2.Temenos = {
    menuIds: ["avatarmenu", "temenosmenu", "cardmenu", "amountSubmenu"],
    removeMenu(id) {
      var el = document.getElementById(id);
      if (el) {
        el.remove();
      }
    },
    clearMenus() {
      this.menuIds.forEach((id) => this.removeMenu(id));
    },
    mounted() {
      this.handleEvent("loadAvatarMenu", (e) => {
        this.removeMenu("avatarmenu");
        var template = document.getElementById("avatarmenuTemplate");
        var a = template.cloneNode(true);
        a.id = "avatarmenu";
        a.style.position = "fixed";
        a.style.height = 400 + "px";
        a.style.left = e.x + "px";
        a.style.top = e.y + "px";
        document.body.appendChild(a);
        var avatarmenu = new wheelnav("avatarmenu");
        avatarmenu.selectedNavItemIndex = null;
        avatarmenu.slicePathFunction = slicePath().MenuSliceWithoutLine;
        avatarmenu.navAngle = 270;
        avatarmenu.titleHeight = 40;
        avatarmenu.hoverPercent = 1;
        avatarmenu.animateeffect = "none";
        avatarmenu.clickModeRotate = false;
        avatarmenu.colors = [
          "#b11c98",
          "#f5f5f5",
          "#CC6644",
          "#c1c76f",
          "#66CC44",
          "#CCCCCC",
          "#FF5555"
        ];
        avatarmenu.wheelRadius = avatarmenu.wheelRadius * 0.83;
        avatarmenu.createWheel(["\u{1F4D6}", "\u27A1\uFE0F", "\u2694\uFE0F", "\u{1F3F9}", "\u2795", "\u{1F6E1}\uFE0F", "\u2716\uFE0F"]);
        avatarmenu.navItems[0].navigateFunction = () => menuClick("avatarHand");
        avatarmenu.navItems[1].navigateFunction = () => menuClick("avatarMove");
        avatarmenu.navItems[2].navigateFunction = () => menuClick("avatarStress");
        avatarmenu.navItems[3].navigateFunction = () => menuClick("avatarPierce");
        avatarmenu.navItems[4].navigateFunction = () => menuClick("avatarRecover");
        avatarmenu.navItems[5].navigateFunction = () => menuClick("avatarDefend");
        avatarmenu.navItems[6].navigateFunction = () => menuClick("avatarDelete");
        avatarmenu.setTooltips(["Hand", "Move", "Stress", "Pierce", "Recover", "Defend", "Delete"]);
      });
      this.handleEvent("loadTemenosMenu", (e) => {
        this.removeMenu("temenosmenu");
        var template = document.getElementById("temenosmenuTemplate");
        var a = template.cloneNode(true);
        a.id = "temenosmenu";
        a.style.position = "fixed";
        a.style.height = 400 + "px";
        a.style.left = e.x + "px";
        a.style.top = e.y + "px";
        document.body.appendChild(a);
        var temenosmenu = new wheelnav("temenosmenu");
        temenosmenu.selectedNavItemIndex = null;
        temenosmenu.slicePathFunction = slicePath().MenuSliceWithoutLine;
        temenosmenu.navAngle = 270;
        temenosmenu.titleHeight = 40;
        temenosmenu.hoverPercent = 1.3;
        temenosmenu.clickModeRotate = false;
        temenosmenu.wheelRadius = temenosmenu.wheelRadius * 0.83;
        if (e.gm) {
          if (e.current_showhide) {
            temenosmenu.createWheel(["\u2795", "\u{1F4CD}", "\u{1F648}", "\u{1F3AF}"]);
            temenosmenu.navItems[0].navigateFunction = () => menuClick("temenosPlace");
            temenosmenu.navItems[1].navigateFunction = () => menuClick("temenosCounter");
            temenosmenu.navItems[2].navigateFunction = () => menuClick("temenosToggleHide");
            temenosmenu.navItems[3].navigateFunction = () => menuClick("temenosTarget");
            temenosmenu.setTooltips(["Place Avatar", "Counters", "GM Screen", "Target"]);
          } else {
            temenosmenu.createWheel(["\u2795", "\u{1F4CD}", "\u{1F441}\uFE0F", "\u{1F3AF}"]);
            temenosmenu.navItems[0].navigateFunction = () => menuClick("temenosPlace");
            temenosmenu.navItems[1].navigateFunction = () => menuClick("temenosCounter");
            temenosmenu.navItems[2].navigateFunction = () => menuClick("temenosToggleHide");
            temenosmenu.navItems[3].navigateFunction = () => menuClick("temenosTarget");
            temenosmenu.setTooltips(["Place Avatar", "Counters", "Reveal", "Target"]);
          }
        } else {
          temenosmenu.createWheel(["\u2795", "\u{1F4CD}", "\u{1F3AF}"]);
          temenosmenu.navItems[0].navigateFunction = () => menuClick("temenosPlace");
          temenosmenu.navItems[1].navigateFunction = () => menuClick("temenosCounter");
          temenosmenu.navItems[2].navigateFunction = () => menuClick("temenosTarget");
          temenosmenu.setTooltips(["Place Avatar", "Counters", "Target"]);
        }
      });
      this.handleEvent("loadCardMenu", (e) => {
        this.removeMenu("cardmenu");
        var template = document.getElementById("cardmenuTemplate");
        var a = template.cloneNode(true);
        a.id = "cardmenu";
        a.style.position = "fixed";
        a.style.height = 400 + "px";
        a.style.left = e.x + "px";
        a.style.top = e.y + "px";
        document.body.appendChild(a);
        var cardmenu = new wheelnav("cardmenu");
        cardmenu.selectedNavItemIndex = null;
        cardmenu.slicePathFunction = slicePath().MenuSliceWithoutLine;
        cardmenu.navAngle = 270;
        cardmenu.titleHeight = 40;
        cardmenu.hoverPercent = 1;
        cardmenu.animateeffect = "none";
        cardmenu.clickModeRotate = false;
        cardmenu.wheelRadius = cardmenu.wheelRadius * 0.83;
        cardmenu.colors = [
          "#5555FF",
          "#f5f5f5",
          "#2D9E46",
          "#000000",
          "#000000",
          "#b11c98",
          "#FF5555"
        ];
        cardmenu.createWheel(["\u{1F5D1}\uFE0F", "\u27A1\uFE0F", "\u2194\uFE0F", "\u{1F4D8}", "\u{1F451}\u{1F4D8}", "\u{1F4D6}", "\u2716\uFE0F"]);
        cardmenu.navItems[0].navigateFunction = () => menuClick("cardDiscard");
        cardmenu.navItems[1].navigateFunction = () => menuClick("cardMove");
        cardmenu.navItems[2].navigateFunction = () => menuClick("cardCopy");
        cardmenu.navItems[3].navigateFunction = () => menuClick("cardToDeck");
        cardmenu.navItems[4].navigateFunction = () => menuClick("cardToTopDeck");
        cardmenu.navItems[5].navigateFunction = () => menuClick("cardToHand");
        cardmenu.navItems[6].navigateFunction = () => menuClick("cardDestroy");
        cardmenu.setTooltips(["Discard", "Move", "Copy", "Add To Deck", "Add To Top Of Deck", "Add To Hand", "Destroy"]);
      });
      this.handleEvent("loadAmountSubmenu", (e) => {
        this.removeMenu("amountSubmenu");
        var template = document.getElementById("amountSubmenuTemplate");
        var submenu = template.cloneNode(true);
        submenu.id = "amountSubmenu";
        submenu.style.position = "fixed";
        submenu.style.height = 500 + "px";
        submenu.style.left = e.x - 305 + "px";
        submenu.style.top = e.y - 55 + "px";
        document.body.appendChild(submenu);
        var amountSubmenu = new wheelnav("amountSubmenu");
        amountSubmenu.slicePathFunction = slicePath().StarSlice;
        var baseColor;
        var variance;
        var angle;
        switch (e.type) {
          case "Defend":
            baseColor = "#CCCCCC";
            variance = 10;
            angle = 160;
            break;
          case "Recover":
            baseColor = "#66CC44";
            variance = 30;
            angle = 110;
            break;
          case "Stress":
            baseColor = "#CC6644";
            variance = 20;
            angle = 10;
            break;
          case "Pierce":
            baseColor = "#c1c76f";
            variance = 30;
            angle = 60;
            break;
          default:
            baseColor = "#222222";
            variance = 0;
            angle = 0;
            break;
        }
        amountSubmenu.colors = [];
        for (let i = 0; i < 10; i++) {
          amountSubmenu.colors.push(...[randomCloseColor(baseColor, variance)]);
        }
        amountSubmenu.hoverPercent = 1.3;
        amountSubmenu.animateeffect = "linear";
        amountSubmenu.animatetime = 300;
        amountSubmenu.clickModeRotate = false;
        amountSubmenu.navAngle = angle;
        amountSubmenu.sliceSelectedAttr = {};
        amountSubmenu.lineSelectedAttr = {};
        amountSubmenu.titleSelectedAttr = {};
        amountSubmenu.wheelRadius = amountSubmenu.wheelRadius * 0.65;
        amountSubmenu.selectedNavItemIndex = null;
        amountSubmenu.createWheel(["\u2160", "\u2161", "\u2162", "\u2163", "\u2164", "\u2165", "\u2166", "\u2167", "\u2168", "\u2169"]);
        for (let i = 0; i < amountSubmenu.navItems.length; i++) {
          amountSubmenu.navItems[i].navigateFunction = function(index) {
            return function() {
              menuClick("amount" + (index + 1));
            };
          }(i);
        }
        amountSubmenu.setTooltips(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
      });
      this.handleEvent("drawLeaderLine", (e) => {
        lineOpts = { hide: true, gradient: true, startPlugColor: "rgba(90, 90, 255, 0.8", endPlugColor: "rgba(255, 30, 100, 1.0)", dash: { animation: true } };
        var line = new LeaderLine(document.getElementById(e.src), document.getElementById(e.tgt), lineOpts);
        line.show("draw");
        setTimeout(() => {
          line.hide("fade");
          setTimeout(() => {
            line.remove();
          }, 1e3);
        }, 1e4);
      });
      this.el.addEventListener("menuClick", (e) => {
        this.pushEvent("menuClick", { e: e.detail });
      });
      this.handleEvent("unloadAvatarMenu", () => this.removeMenu("avatarmenu"));
      this.handleEvent("unloadTemenosMenu", () => this.removeMenu("temenosmenu"));
      this.handleEvent("unloadCardMenu", () => this.removeMenu("cardmenu"));
      this.handleEvent("unloadAmountSubmenu", () => this.removeMenu("amountSubmenu"));
      this.pushEvent("context", this.el.getBoundingClientRect());
      this.el.addEventListener("click", (e) => {
        this.pushEvent("click", getMousePosition(this.el, e));
      });
      this.el.addEventListener("mousemove", (e) => {
        this.pushEvent("move", getMousePosition(this.el, e));
      });
      var ctx = this.el.getContext("2d");
      ctx.strokeStyle = "black";
      ctx.lineWidth = 1;
      ctx.moveTo(200, 0);
      ctx.lineTo(200, 200);
      ctx.moveTo(100, 0);
      ctx.lineTo(100, 200);
      ctx.stroke();
    },
    destroyed() {
      this.clearMenus();
    }
  };
  Hooks2.RumorMapViewport = {
    mounted() {
      let isPanning = false;
      let hasDragged = false;
      let startX, startY;
      let mouseDownX, mouseDownY;
      const world = document.getElementById("rumor-map-world");
      let touchState = {
        isPanning: false,
        isPinching: false,
        startDistance: null,
        startZoom: 1,
        lastTouch: null
      };
      const getTouchDistance = (touch1, touch2) => {
        return Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
      };
      this.getCurrentZoom = () => {
        const transformMatch = world.style.transform.match(/scale\(([\d.]+)\)/);
        return transformMatch ? parseFloat(transformMatch[1]) : 1;
      };
      const rect = this.el.getBoundingClientRect();
      this.pushEvent("set_viewport_dimensions", {
        width: rect.width,
        height: rect.height
      });
      this.el.addEventListener("wheel", (e) => {
        e.preventDefault();
        const rect2 = this.el.getBoundingClientRect();
        const mouseX = e.clientX - rect2.left;
        const mouseY = e.clientY - rect2.top;
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        this.pushEvent("zoom", {
          delta,
          mouseX,
          mouseY
        });
      });
      this.el.addEventListener("mousedown", (e) => {
        const canvasEl = document.getElementById("rumor-map-connections");
        if (canvasEl && canvasEl.__rumorClaimPointer && canvasEl.__rumorClaimPointer("mousedown", e)) {
          return;
        }
        if (e.target === this.el || e.target.id === "rumor-map-world") {
          isPanning = true;
          hasDragged = false;
          startX = e.clientX;
          startY = e.clientY;
          mouseDownX = e.clientX;
          mouseDownY = e.clientY;
          this.el.style.cursor = "grabbing";
        }
      });
      this.el.addEventListener("mousemove", (e) => {
        if (isPanning) {
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (Math.abs(e.clientX - mouseDownX) > 3 || Math.abs(e.clientY - mouseDownY) > 3) {
            hasDragged = true;
          }
          startX = e.clientX;
          startY = e.clientY;
          this.pushEvent("pan", { dx, dy });
        }
      });
      const endPan = () => {
        isPanning = false;
        this.el.style.cursor = "default";
        setTimeout(() => {
          hasDragged = false;
        }, 50);
      };
      this.el.addEventListener("mouseup", endPan);
      this.el.addEventListener("mouseleave", endPan);
      this.el.addEventListener("click", (e) => {
        const canvasEl = document.getElementById("rumor-map-connections");
        if (canvasEl && canvasEl.__rumorClaimPointer && canvasEl.__rumorClaimPointer("click", e)) {
          return;
        }
        if ((e.target === this.el || e.target.id === "rumor-map-world") && !hasDragged) {
          if (e.shiftKey) {
            const rect2 = this.el.getBoundingClientRect();
            const transformMatch = world.style.transform.match(/translate3d\(([^,]+)px,\s*([^,]+)px,\s*[^)]+\)\s*scale\(([\d.]+)\)/);
            if (!transformMatch)
              return;
            const panX = parseFloat(transformMatch[1]);
            const panY = parseFloat(transformMatch[2]);
            const zoom = parseFloat(transformMatch[3]);
            const screenX = e.clientX - rect2.left;
            const screenY = e.clientY - rect2.top;
            const worldX = (screenX - panX) / zoom;
            const worldY = (screenY - panY) / zoom;
            this.pushEvent("create_node", { x: worldX, y: worldY });
          } else {
            this.pushEvent("deselect_node", {});
          }
        }
      });
      this.el.addEventListener("touchstart", (e) => {
        const touchCount = e.touches.length;
        if (touchCount === 1) {
          if (e.target === this.el || e.target.id === "rumor-map-world") {
            touchState.isPanning = true;
            touchState.lastTouch = {
              clientX: e.touches[0].clientX,
              clientY: e.touches[0].clientY
            };
          }
        } else if (touchCount === 2) {
          touchState.isPinching = true;
          touchState.isPanning = false;
          touchState.startDistance = getTouchDistance(e.touches[0], e.touches[1]);
          touchState.startZoom = this.getCurrentZoom();
          e.preventDefault();
        }
      }, { passive: false });
      this.el.addEventListener("touchmove", (e) => {
        if (touchState.isPanning && e.touches.length === 1) {
          const touch = e.touches[0];
          const dx = touch.clientX - touchState.lastTouch.clientX;
          const dy = touch.clientY - touchState.lastTouch.clientY;
          touchState.lastTouch = {
            clientX: touch.clientX,
            clientY: touch.clientY
          };
          this.pushEvent("pan", { dx, dy });
          e.preventDefault();
        } else if (touchState.isPinching && e.touches.length === 2) {
          const currentDistance = getTouchDistance(e.touches[0], e.touches[1]);
          const scale = currentDistance / touchState.startDistance;
          const rect2 = this.el.getBoundingClientRect();
          const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect2.left;
          const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect2.top;
          const newZoom = touchState.startZoom * scale;
          const currentZoom = this.getCurrentZoom();
          const delta = newZoom / currentZoom;
          this.pushEvent("zoom", {
            delta,
            mouseX: centerX,
            mouseY: centerY
          });
          e.preventDefault();
        }
      }, { passive: false });
      this.el.addEventListener("touchend", (e) => {
        if (e.touches.length === 0) {
          touchState.isPanning = false;
          touchState.isPinching = false;
        } else if (e.touches.length === 1 && touchState.isPinching) {
          touchState.isPinching = false;
          touchState.isPanning = true;
          touchState.lastTouch = {
            clientX: e.touches[0].clientX,
            clientY: e.touches[0].clientY
          };
        }
      });
      this.el.addEventListener("touchcancel", () => {
        touchState.isPanning = false;
        touchState.isPinching = false;
      });
      let animationFrameId = null;
      const updateLinesDuringTransition = () => {
        window.dispatchEvent(new CustomEvent("viewport-transformed"));
        animationFrameId = requestAnimationFrame(updateLinesDuringTransition);
      };
      world.addEventListener("transitionstart", (e) => {
        if (e.propertyName === "transform") {
          updateLinesDuringTransition();
        }
      });
      world.addEventListener("transitionend", (e) => {
        if (e.propertyName === "transform") {
          if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
          }
          window.dispatchEvent(new CustomEvent("viewport-transformed"));
        }
      });
    },
    updated() {
      window.dispatchEvent(new CustomEvent("viewport-transformed"));
    }
  };
  Hooks2.RumorMapNode = {
    mounted() {
      let isDragging = false;
      let startX, startY;
      let initialNodeX, initialNodeY;
      const dragHandle = this.el.querySelector(".node-drag-handle");
      const isAnchor = this.el.dataset.isAnchor === "true";
      if (isAnchor) {
        dragHandle.style.cursor = "default";
      }
      dragHandle.addEventListener("mousedown", (e) => {
        if (isAnchor) {
          return;
        }
        if (e.target === dragHandle || e.target.closest(".node-drag-handle") === dragHandle) {
          isDragging = true;
          e.stopPropagation();
          startX = e.clientX;
          startY = e.clientY;
          initialNodeX = parseFloat(this.el.style.left) || 0;
          initialNodeY = parseFloat(this.el.style.top) || 0;
          this.el.classList.add("dragging");
          dragHandle.style.cursor = "grabbing";
        }
      });
      document.addEventListener("mousemove", (e) => {
        if (isDragging) {
          e.preventDefault();
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          const world = document.getElementById("rumor-map-world");
          const transformMatch = world.style.transform.match(/scale\(([\d.]+)\)/);
          const zoom = transformMatch ? parseFloat(transformMatch[1]) : 1;
          const deltaXPixels = dx / zoom;
          const deltaYPixels = dy / zoom;
          const newX = initialNodeX + deltaXPixels;
          const newY = initialNodeY + deltaYPixels;
          this.el.style.left = `${newX}px`;
          this.el.style.top = `${newY}px`;
          initialNodeX = newX;
          initialNodeY = newY;
          startX = e.clientX;
          startY = e.clientY;
          window.dispatchEvent(new CustomEvent("node-moved", {
            detail: { nodeId: this.el.dataset.nodeId }
          }));
        }
      });
      document.addEventListener("mouseup", () => {
        if (isDragging) {
          isDragging = false;
          this.el.classList.remove("dragging");
          dragHandle.style.cursor = "move";
          const nodeId = this.el.dataset.nodeId;
          const finalX = parseFloat(this.el.style.left);
          const finalY = parseFloat(this.el.style.top);
          this.pushEvent("update_node_position", {
            node_id: nodeId,
            x: finalX,
            y: finalY
          });
        }
      });
      this.handleEvent("node_position_updated", ({ node_id }) => {
        if (this.el.dataset.nodeId === node_id.toString()) {
          window.dispatchEvent(new CustomEvent("node-moved", {
            detail: { nodeId: node_id.toString() }
          }));
        }
      });
    }
  };
  Hooks2.RumorMapSearch = {
    mounted() {
      this._timer = null;
      this._onInput = () => {
        clearTimeout(this._timer);
        this._timer = setTimeout(() => {
          window.dispatchEvent(new CustomEvent("rumor-search", { detail: { query: this.el.value } }));
        }, 120);
      };
      this.el.addEventListener("input", this._onInput);
    },
    destroyed() {
      clearTimeout(this._timer);
      this.el.removeEventListener("input", this._onInput);
    }
  };
  Hooks2.RumorMap = {
    mounted() {
      this.canvas = this.el;
      this.ctx = this.canvas.getContext("2d");
      this.viewport = document.getElementById("rumor-map-viewport");
      this.world = document.getElementById("rumor-map-world");
      this.connections = {};
      this.pairIndex = {};
      this.matchedNodeIds = null;
      this.matchedPrimaryConnIds = null;
      this.editingConnId = null;
      this._justDraggedHandle = false;
      this._lineMenuEl = null;
      this.applyNodeDimming = () => {
        document.querySelectorAll("#nodes-container [data-node-id]").forEach((el) => {
          const dim = this.matchedNodeIds !== null && !this.matchedNodeIds.has(el.dataset.nodeId);
          el.style.opacity = dim ? "0.2" : "";
        });
      };
      this.applySearch = (rawQuery) => {
        const query = (rawQuery || "").trim().toLowerCase();
        if (!query) {
          this.matchedNodeIds = null;
          this.matchedPrimaryConnIds = null;
          this.applyNodeDimming();
          this.redraw();
          return;
        }
        const matchedNodeIds = /* @__PURE__ */ new Set();
        const matchedPrimaryConnIds = /* @__PURE__ */ new Set();
        document.querySelectorAll("#nodes-container [data-node-id]").forEach((el) => {
          const title = (el.dataset.title || "").toLowerCase();
          const content = (el.dataset.content || "").toLowerCase();
          if (title.includes(query) || content.includes(query)) {
            matchedNodeIds.add(el.dataset.nodeId);
          }
        });
        Object.values(this.connections).forEach((c) => {
          const label = (c.conn.label || "").toLowerCase();
          if (label.includes(query)) {
            const primaryId = (c.isMerged ? c.partner : c.conn.id).toString();
            matchedPrimaryConnIds.add(primaryId);
            matchedNodeIds.add(c.fromId.toString());
            matchedNodeIds.add(c.toId.toString());
          }
        });
        Object.values(this.connections).forEach((c) => {
          if (c.isMerged)
            return;
          if (matchedNodeIds.has(c.fromId.toString()) || matchedNodeIds.has(c.toId.toString())) {
            matchedPrimaryConnIds.add(c.conn.id.toString());
          }
        });
        this.matchedNodeIds = matchedNodeIds;
        this.matchedPrimaryConnIds = matchedPrimaryConnIds;
        this.applyNodeDimming();
        this.redraw();
      };
      window.addEventListener("rumor-search", (e) => this.applySearch(e.detail.query));
      this.resizeCanvas = () => {
        const dpr2 = window.devicePixelRatio || 1;
        const rect = this.viewport.getBoundingClientRect();
        this.canvas.width = rect.width * dpr2;
        this.canvas.height = rect.height * dpr2;
        this.canvas.style.width = `${rect.width}px`;
        this.canvas.style.height = `${rect.height}px`;
        this.redraw();
      };
      this.getWorldTransform = () => {
        const match = this.world.style.transform.match(/translate3d\(([^,]+)px,\s*([^,]+)px,\s*[^)]+\)\s*scale\(([\d.]+)\)/);
        if (!match)
          return { panX: 0, panY: 0, zoom: 1 };
        return { panX: parseFloat(match[1]), panY: parseFloat(match[2]), zoom: parseFloat(match[3]) };
      };
      this.drawArrowhead = (x, y, angle, color, zoom) => {
        const size = 10 / zoom;
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-size, size * 0.5);
        ctx.lineTo(-size, -size * 0.5);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
      };
      this.nodeRadius = (el) => {
        const scaleMatch = el.style.transform && el.style.transform.match(/scale\(([\d.]+)\)/);
        const scale = scaleMatch ? parseFloat(scaleMatch[1]) : 1;
        return (el.offsetWidth || 0) / 2 * scale;
      };
      this.computeConnectionPoints = (c) => {
        const fromEl = document.getElementById(`node-${c.fromId}`);
        const toEl = document.getElementById(`node-${c.toId}`);
        if (!fromEl || !toEl)
          return null;
        const x1 = parseFloat(fromEl.style.left) || 0;
        const y1 = parseFloat(fromEl.style.top) || 0;
        const x2 = parseFloat(toEl.style.left) || 0;
        const y2 = parseFloat(toEl.style.top) || 0;
        const waypoints = c.conn.waypoints || [];
        const firstTarget = waypoints.length ? waypoints[0] : { x: x2, y: y2 };
        const lastTarget = waypoints.length ? waypoints[waypoints.length - 1] : { x: x1, y: y1 };
        const d1x = firstTarget.x - x1, d1y = firstTarget.y - y1;
        const d1 = Math.hypot(d1x, d1y) || 1;
        const sx = x1 + d1x / d1 * this.nodeRadius(fromEl);
        const sy = y1 + d1y / d1 * this.nodeRadius(fromEl);
        const d2x = x2 - lastTarget.x, d2y = y2 - lastTarget.y;
        const d2 = Math.hypot(d2x, d2y) || 1;
        const ex = x2 - d2x / d2 * this.nodeRadius(toEl);
        const ey = y2 - d2y / d2 * this.nodeRadius(toEl);
        return [{ x: sx, y: sy }, ...waypoints, { x: ex, y: ey }];
      };
      this.computeSegGeoms = (points, zoom) => {
        const segGeoms = [];
        if (points.length === 2) {
          const p1 = points[0], p2 = points[1];
          const dx = p2.x - p1.x, dy = p2.y - p1.y;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = -dy / dist, ny = dx / dist;
          const bend = Math.min(dist * 0.09, 30 / zoom);
          const c1x = p1.x + dx / 3 + nx * bend, c1y = p1.y + dy / 3 + ny * bend;
          const c2x = p1.x + dx * 2 / 3 + nx * bend, c2y = p1.y + dy * 2 / 3 + ny * bend;
          segGeoms.push({ sx: p1.x, sy: p1.y, c1x, c1y, c2x, c2y, ex: p2.x, ey: p2.y });
        } else {
          const alpha = 0.5;
          const knotDist = (a, b) => Math.pow(Math.hypot(b.x - a.x, b.y - a.y), alpha) || 1e-6;
          for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i], p2 = points[i + 1];
            const p0 = points[i - 1] || { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y };
            const p3 = points[i + 2] || { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };
            const t0 = 0;
            const t1 = t0 + knotDist(p0, p1);
            const t2 = t1 + knotDist(p1, p2);
            const t3 = t2 + knotDist(p2, p3);
            const m1x = (t2 - t1) * ((p1.x - p0.x) / (t1 - t0) - (p2.x - p0.x) / (t2 - t0) + (p2.x - p1.x) / (t2 - t1));
            const m1y = (t2 - t1) * ((p1.y - p0.y) / (t1 - t0) - (p2.y - p0.y) / (t2 - t0) + (p2.y - p1.y) / (t2 - t1));
            const m2x = (t2 - t1) * ((p2.x - p1.x) / (t2 - t1) - (p3.x - p1.x) / (t3 - t1) + (p3.x - p2.x) / (t3 - t2));
            const m2y = (t2 - t1) * ((p2.y - p1.y) / (t2 - t1) - (p3.y - p1.y) / (t3 - t1) + (p3.y - p2.y) / (t3 - t2));
            const c1x = p1.x + m1x / 3, c1y = p1.y + m1y / 3;
            const c2x = p2.x - m2x / 3, c2y = p2.y - m2y / 3;
            segGeoms.push({ sx: p1.x, sy: p1.y, c1x, c1y, c2x, c2y, ex: p2.x, ey: p2.y });
          }
        }
        return segGeoms;
      };
      this.drawConnection = (c, zoom) => {
        const points = this.computeConnectionPoints(c);
        if (!points)
          return;
        const segGeoms = this.computeSegGeoms(points, zoom);
        c._segGeoms = segGeoms;
        const isDimmed = this.matchedPrimaryConnIds !== null && !this.matchedPrimaryConnIds.has(c.conn.id.toString());
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.15 : 1;
        ctx.beginPath();
        segGeoms.forEach((g, i) => {
          if (i === 0)
            ctx.moveTo(g.sx, g.sy);
          ctx.bezierCurveTo(g.c1x, g.c1y, g.c2x, g.c2y, g.ex, g.ey);
        });
        ctx.strokeStyle = c.color;
        ctx.lineWidth = (c.size || 2) / zoom;
        if (c.dash === "dashed") {
          ctx.setLineDash([10 / zoom, 6 / zoom]);
        } else if (c.dash === "dotted") {
          ctx.setLineDash([2 / zoom, 5 / zoom]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        const last = segGeoms[segGeoms.length - 1];
        this.drawArrowhead(last.ex, last.ey, Math.atan2(last.ey - last.c2y, last.ex - last.c2x), c.color, zoom);
        if (c.bidirectional) {
          const first = segGeoms[0];
          this.drawArrowhead(first.sx, first.sy, Math.atan2(first.sy - first.c1y, first.sx - first.c1x), c.color, zoom);
        }
        if (this.editingConnId !== null && c.conn.id.toString() === this.editingConnId.toString()) {
          this.drawEditHandles(points, segGeoms, zoom);
        }
        ctx.restore();
      };
      this.bezierMidpoint = (g) => ({
        x: 0.125 * g.sx + 0.375 * g.c1x + 0.375 * g.c2x + 0.125 * g.ex,
        y: 0.125 * g.sy + 0.375 * g.c1y + 0.375 * g.c2y + 0.125 * g.ey
      });
      this.drawEditHandles = (points, segGeoms, zoom) => {
        const ctx = this.ctx;
        const r = 6 / zoom;
        const ghostR = 4 / zoom;
        segGeoms.forEach((g) => {
          const { x: mx, y: my } = this.bezierMidpoint(g);
          ctx.beginPath();
          ctx.arc(mx, my, ghostR, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
          ctx.fill();
        });
        for (let i = 1; i < points.length - 1; i++) {
          ctx.beginPath();
          ctx.arc(points[i].x, points[i].y, r, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = 1 / zoom;
          ctx.fill();
          ctx.stroke();
        }
      };
      this.redraw = () => {
        this.applyNodeDimming();
        const dpr2 = window.devicePixelRatio || 1;
        const { panX, panY, zoom } = this.getWorldTransform();
        const ctx = this.ctx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.setTransform(dpr2 * zoom, 0, 0, dpr2 * zoom, dpr2 * panX, dpr2 * panY);
        Object.values(this.connections).forEach((c) => {
          if (c.isMerged)
            return;
          this.drawConnection(c, zoom);
        });
      };
      this.lineTippy = window.tippy ? window.tippy(document.createElement("div"), { trigger: "manual", placement: "top", offset: [0, 12], allowHTML: false }) : null;
      this._hoveredConnId = null;
      const sampleBezier = (g, n3 = 20) => {
        const pts = [];
        for (let i = 0; i <= n3; i++) {
          const t = i / n3, mt = 1 - t;
          pts.push([
            mt * mt * mt * g.sx + 3 * mt * mt * t * g.c1x + 3 * mt * t * t * g.c2x + t * t * t * g.ex,
            mt * mt * mt * g.sy + 3 * mt * mt * t * g.c1y + 3 * mt * t * t * g.c2y + t * t * t * g.ey
          ]);
        }
        return pts;
      };
      const distToSegment = (px, py, x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        let t = lenSq ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      };
      const findHoveredConnection = (localX, localY, threshold) => {
        for (const c of Object.values(this.connections)) {
          if (c.isMerged || !c._segGeoms)
            continue;
          for (const g of c._segGeoms) {
            const pts = sampleBezier(g);
            for (let i = 0; i < pts.length - 1; i++) {
              if (distToSegment(localX, localY, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= threshold) {
                return c;
              }
            }
          }
        }
        return null;
      };
      this._findHoveredConnection = findHoveredConnection;
      this.viewport.addEventListener("mousemove", (e) => {
        if (!this.lineTippy)
          return;
        const rect = this.viewport.getBoundingClientRect();
        const { panX, panY, zoom } = this.getWorldTransform();
        const localX = (e.clientX - rect.left - panX) / zoom;
        const localY = (e.clientY - rect.top - panY) / zoom;
        const hit = findHoveredConnection(localX, localY, 8 / zoom);
        if (hit) {
          const fromEl = document.getElementById(`node-${hit.fromId}`);
          const toEl = document.getElementById(`node-${hit.toId}`);
          const fromTitle = fromEl && fromEl.dataset.title || "?";
          const toTitle = toEl && toEl.dataset.title || "?";
          const label = hit.conn.label && hit.conn.label.trim() !== "" ? hit.conn.label : null;
          const text = label ? `${label} (${fromTitle} \u2192 ${toTitle})` : `${fromTitle} \u2192 ${toTitle}`;
          this.lineTippy.setProps({
            getReferenceClientRect: () => new DOMRect(e.clientX, e.clientY, 0, 0)
          });
          this.lineTippy.setContent(text);
          this.lineTippy.show();
          this._hoveredConnId = hit.conn.id;
        } else if (this._hoveredConnId !== null) {
          this.lineTippy.hide();
          this._hoveredConnId = null;
        }
      });
      this.viewport.addEventListener("mouseleave", () => {
        if (this.lineTippy)
          this.lineTippy.hide();
        this._hoveredConnId = null;
      });
      this.hideLineMenu = () => {
        if (this._lineMenuEl) {
          this._lineMenuEl.remove();
          this._lineMenuEl = null;
        }
      };
      this.showLineMenu = (hit, clientX, clientY) => {
        this.hideLineMenu();
        const menu = document.createElement("div");
        menu.style.cssText = `position: fixed; z-index: 50; background: #1a1a1a; border: 1px solid #444; border-radius: 6px; padding: 4px; display: flex; flex-direction: column; box-shadow: 0 4px 12px rgba(0,0,0,0.5); left: ${clientX}px; top: ${clientY}px;`;
        const makeButton = (label, onClick) => {
          const btn = document.createElement("button");
          btn.textContent = label;
          btn.style.cssText = "padding: 6px 12px; text-align: left; background: none; border: none; color: #ddd; cursor: pointer; white-space: nowrap; font-size: 13px;";
          btn.addEventListener("mouseenter", () => {
            btn.style.background = "#333";
          });
          btn.addEventListener("mouseleave", () => {
            btn.style.background = "none";
          });
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.hideLineMenu();
            onClick();
          });
          return btn;
        };
        menu.appendChild(makeButton("Edit path", () => {
          this.editingConnId = hit.conn.id;
          this.redraw();
        }));
        document.body.appendChild(menu);
        this._lineMenuEl = menu;
        setTimeout(() => {
          document.addEventListener("click", () => this.hideLineMenu(), { once: true });
        }, 0);
      };
      this.hitTestHandle = (localX, localY, zoom) => {
        const c = this.connections[this.editingConnId];
        if (!c)
          return null;
        const points = this.computeConnectionPoints(c);
        if (!points)
          return null;
        const segGeoms = this.computeSegGeoms(points, zoom);
        const hitR = 12 / zoom;
        for (let i = 1; i < points.length - 1; i++) {
          if (Math.hypot(localX - points[i].x, localY - points[i].y) <= hitR) {
            return { kind: "move", index: i - 1 };
          }
        }
        for (let i = 0; i < segGeoms.length; i++) {
          const { x: mx, y: my } = this.bezierMidpoint(segGeoms[i]);
          if (Math.hypot(localX - mx, localY - my) <= hitR) {
            return { kind: "insert", insertAt: i };
          }
        }
        return null;
      };
      this.localCoordsFromEvent = (e) => {
        const rect = this.viewport.getBoundingClientRect();
        const { panX, panY, zoom } = this.getWorldTransform();
        return { x: (e.clientX - rect.left - panX) / zoom, y: (e.clientY - rect.top - panY) / zoom, zoom };
      };
      this.startHandleDrag = (handleHit, e) => {
        const c = this.connections[this.editingConnId];
        if (!c)
          return;
        if (!c.conn.waypoints)
          c.conn.waypoints = [];
        let index;
        if (handleHit.kind === "insert") {
          const { x, y } = this.localCoordsFromEvent(e);
          c.conn.waypoints.splice(handleHit.insertAt, 0, { x, y });
          index = handleHit.insertAt;
        } else {
          index = handleHit.index;
        }
        const onMove = (moveEvent) => {
          const { x, y } = this.localCoordsFromEvent(moveEvent);
          c.conn.waypoints[index] = { x, y };
          this.redraw();
        };
        const onUp = () => {
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("mouseup", onUp);
          this._justDraggedHandle = true;
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
      };
      this.commitPathEdit = () => {
        const c = this.connections[this.editingConnId];
        if (c) {
          this.pushEvent("update_connection_path", {
            connection_id: this.editingConnId.toString(),
            waypoints: c.conn.waypoints || []
          });
        }
        this.editingConnId = null;
        this.redraw();
      };
      this.viewport.addEventListener("contextmenu", (e) => {
        if (this.editingConnId === null)
          return;
        const { x, y, zoom } = this.localCoordsFromEvent(e);
        const hit = this.hitTestHandle(x, y, zoom);
        if (hit && hit.kind === "move") {
          e.preventDefault();
          const c = this.connections[this.editingConnId];
          c.conn.waypoints.splice(hit.index, 1);
          this.redraw();
        }
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.editingConnId !== null) {
          this.commitPathEdit();
        }
      });
      this.claimPointer = (type, e) => {
        if (type === "mousedown" && this.editingConnId !== null) {
          const { x, y, zoom } = this.localCoordsFromEvent(e);
          const handleHit = this.hitTestHandle(x, y, zoom);
          if (handleHit) {
            this.startHandleDrag(handleHit, e);
            return true;
          }
          return false;
        }
        if (type === "click") {
          if (this._justDraggedHandle) {
            this._justDraggedHandle = false;
            return true;
          }
          if (this.editingConnId !== null) {
            this.commitPathEdit();
            return true;
          }
          const { x, y, zoom } = this.localCoordsFromEvent(e);
          const hit = findHoveredConnection(x, y, 8 / zoom);
          if (hit) {
            this.showLineMenu(hit, e.clientX, e.clientY);
            return true;
          }
        }
        return false;
      };
      this.canvas.__rumorClaimPointer = this.claimPointer;
      this._resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this._resizeObserver.observe(this.viewport);
      this.resizeCanvas();
      window.addEventListener("node-moved", () => this.redraw());
      window.addEventListener("viewport-transformed", () => this.redraw());
      this.handleEvent("draw_connection", (conn) => {
        this.drawConnectionFromData(conn);
      });
      this.handleEvent("update_connection", (conn) => {
        if (this.editingConnId !== null && conn.id.toString() === this.editingConnId.toString()) {
          return;
        }
        const entry = this.connections[conn.id];
        if (entry) {
          entry.conn = conn;
          entry.color = this.getConnColor(conn);
          const lineStyle = conn.line_style || {};
          entry.size = lineStyle.size || 2;
          entry.dash = lineStyle.dash;
          this.redraw();
        } else {
          this.drawConnectionFromData(conn);
        }
      });
      this.handleEvent("remove_connection", ({ connection_id }) => {
        this.removeConnection(connection_id);
      });
      this.handleEvent("remove_deleted_node_connections", ({ node_id }) => {
        const nodeIdStr = node_id.toString();
        const toRemove = Object.keys(this.connections).filter((connId) => {
          const c = this.connections[connId];
          return c.fromId.toString() === nodeIdStr || c.toId.toString() === nodeIdStr;
        });
        toRemove.forEach((connId) => {
          if (this.connections[connId])
            this.removeConnection(connId, true);
        });
      });
      this.handleEvent("remove_node_element", ({ node_id }) => {
        const nodeEl = document.getElementById(`node-${node_id}`);
        if (nodeEl)
          nodeEl.remove();
      });
      const savedHidden = localStorage.getItem("rumor_hidden_layers");
      if (savedHidden) {
        try {
          const hiddenIds = JSON.parse(savedHidden);
          if (Array.isArray(hiddenIds) && hiddenIds.length > 0) {
            this.pushEvent("restore_layer_visibility", { hidden_ids: hiddenIds });
          }
        } catch (_e2) {
        }
      }
      this.handleEvent("layer_visibility_saved", ({ hidden_ids }) => {
        localStorage.setItem("rumor_hidden_layers", JSON.stringify(hidden_ids));
      });
    },
    getPairKey(a, b) {
      const na = Number(a), nb = Number(b);
      return [Math.min(na, nb), Math.max(na, nb)].join("-");
    },
    getConnColor(conn) {
      return conn.line_style && conn.line_style.color || this.getColorForCategory(conn.category);
    },
    drawConnectionFromData(conn) {
      const pairKey = this.getPairKey(conn.from_id, conn.to_id);
      const existing = this.pairIndex[pairKey];
      if (existing && !existing.secondaryId) {
        const primaryEntry = this.connections[existing.primaryId];
        if (primaryEntry && !primaryEntry.isMerged && primaryEntry.color === this.getConnColor(conn)) {
          primaryEntry.bidirectional = true;
          primaryEntry.partner = conn.id;
          this.connections[conn.id] = {
            fromId: conn.from_id,
            toId: conn.to_id,
            conn,
            isMerged: true,
            partner: existing.primaryId
          };
          this.pairIndex[pairKey].secondaryId = conn.id;
          this.redraw();
          return;
        }
      }
      const startEl = document.getElementById(`node-${conn.from_id}`);
      const endEl = document.getElementById(`node-${conn.to_id}`);
      if (!startEl || !endEl) {
        console.error("Could not find nodes for connection", conn);
        return;
      }
      const lineStyle = conn.line_style || {};
      this.connections[conn.id] = {
        fromId: conn.from_id,
        toId: conn.to_id,
        conn,
        color: this.getConnColor(conn),
        size: lineStyle.size || 2,
        dash: lineStyle.dash,
        isMerged: false,
        bidirectional: false,
        partner: null
      };
      this.pairIndex[pairKey] = { primaryId: conn.id, secondaryId: null };
      this.redraw();
    },
    removeConnection(connId, skipPromotion = false) {
      const entry = this.connections[connId];
      if (!entry)
        return;
      const pairKey = this.getPairKey(entry.fromId, entry.toId);
      if (entry.isMerged) {
        const primary = this.connections[entry.partner];
        if (primary) {
          primary.bidirectional = false;
          primary.partner = null;
        }
        if (this.pairIndex[pairKey])
          this.pairIndex[pairKey].secondaryId = null;
        delete this.connections[connId];
        this.redraw();
        return;
      }
      if (entry.partner) {
        if (skipPromotion) {
          delete this.connections[entry.partner];
          delete this.connections[connId];
          delete this.pairIndex[pairKey];
          this.redraw();
        } else {
          const secondaryConn = this.connections[entry.partner].conn;
          delete this.connections[entry.partner];
          delete this.connections[connId];
          delete this.pairIndex[pairKey];
          this.drawConnectionFromData(secondaryConn);
        }
        return;
      }
      delete this.connections[connId];
      delete this.pairIndex[pairKey];
      this.redraw();
    },
    getColorForCategory(category) {
      const colors = {
        "red": "#ef4444",
        "blue": "#3b82f6",
        "green": "#43e106",
        "white": "#ceb900",
        "black": "#ffe6ff",
        "redacted": "#a855f7",
        "secret": "#a855f7"
      };
      return colors[category] || "#9ca3af";
    },
    destroyed() {
      if (this._resizeObserver)
        this._resizeObserver.disconnect();
      if (this.lineTippy)
        this.lineTippy.destroy();
      if (this.hideLineMenu)
        this.hideLineMenu();
      this.connections = {};
      this.pairIndex = {};
    }
  };
  function getMousePosition(canvas2, e) {
    var rect = canvas2.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left) / (rect.right - rect.left) * 100),
      y: Math.round((e.clientY - rect.top) / (rect.bottom - rect.top) * 100),
      context: rect
    };
  }
  function randomCloseColor(inputColor, variance = 10) {
    let r, g, b;
    if (inputColor.startsWith("#")) {
      const hex = inputColor.replace("#", "");
      r = parseInt(hex.substr(0, 2), 16);
      g = parseInt(hex.substr(2, 2), 16);
      b = parseInt(hex.substr(4, 2), 16);
    } else if (inputColor.startsWith("rgb")) {
      const matches = inputColor.match(/\d+/g);
      r = parseInt(matches[0]);
      g = parseInt(matches[1]);
      b = parseInt(matches[2]);
    } else {
      throw new Error("Invalid color format. Use hex (#RRGGBB) or rgb(r, g, b)");
    }
    const randomOffset = () => Math.random() * variance * 2 - variance;
    const clamp3 = (val) => Math.max(0, Math.min(255, Math.round(val)));
    const newR = clamp3(r + randomOffset());
    const newG = clamp3(g + randomOffset());
    const newB = clamp3(b + randomOffset());
    const toHex = (n3) => n3.toString(16).padStart(2, "0");
    return `#${toHex(newR)}${toHex(newG)}${toHex(newB)}`;
  }
  Hooks2.RumorDetailPanel = {
    mounted() {
      this.el.addEventListener("wheel", (e) => {
        e.stopPropagation();
      }, { passive: true });
    }
  };
  Hooks2.RumorNodeCopyLink = {
    mounted() {
      this.handleClick = async (e) => {
        e.preventDefault();
        const nodeId = this.el.dataset.nodeId;
        if (!nodeId)
          return;
        const url = `${window.location.origin}/rumor?node=${nodeId}`;
        try {
          await navigator.clipboard.writeText(url);
          const original = this.el.innerHTML;
          this.el.textContent = "Copied!";
          setTimeout(() => {
            this.el.innerHTML = original;
          }, 1500);
        } catch (err) {
          console.error("Failed to copy node link:", err);
        }
      };
      this.el.addEventListener("click", this.handleClick);
    },
    destroyed() {
      if (this.handleClick)
        this.el.removeEventListener("click", this.handleClick);
    }
  };
  Hooks2.RumorHistoryPanel = {
    mounted() {
      this.el.addEventListener("wheel", (e) => {
        e.stopPropagation();
      }, { passive: true });
    }
  };
  Hooks2.EditNodeModal = {
    mounted() {
      this.el.addEventListener("wheel", (e) => {
        e.stopPropagation();
      }, { passive: true });
    }
  };
  Hooks2.CreateConnectionButton = {
    mounted() {
      this.el.addEventListener("click", (e) => {
        const toNodeSelect = document.getElementById("connection-to-node-id");
        if (toNodeSelect) {
          const toNodeId = toNodeSelect.value;
          const fromNodeId = this.el.getAttribute("phx-value-from-node-id");
          this.pushEvent("create_connection_from_modal", {
            "from-node-id": fromNodeId,
            "to-node-id": toNodeId
          });
        }
        e.stopPropagation();
      });
    }
  };
  Hooks2.CopyPlaintext = {
    mounted() {
      this.handleEvent("copy_to_clipboard", ({ text }) => {
        navigator.clipboard.writeText(text).then(() => {
          const btn = this.el;
          const original = btn.textContent;
          btn.textContent = "Copied!";
          setTimeout(() => {
            btn.textContent = original;
          }, 1500);
        });
      });
    }
  };
  Hooks2.BBSScrollManager = {
    mounted() {
      this.handleEvent("bbs-scroll-to-bottom", ({ post_id }) => {
        const el = document.getElementById("post-" + post_id) || this.el.lastElementChild;
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }
  };
  Hooks2.BBSReplyForm = {
    mounted() {
      this.handleEvent("bbs-insert-quote", ({ post_id, author, thread_id, board, excerpt, same_thread }) => {
        const textarea = this.el.querySelector("textarea[name*='content']");
        if (!textarea)
          return;
        const safeAuthor = author.replace(/["[\]\n]/g, "");
        const quoteTag = `[quote id=${post_id} author="${safeAuthor}" thread_id=${thread_id} board="${board}"]
${excerpt}
[/quote]

`;
        const start = textarea.selectionStart;
        const before = textarea.value.substring(0, start);
        const after = textarea.value.substring(textarea.selectionEnd);
        textarea.value = before + quoteTag + after;
        textarea.selectionStart = textarea.selectionEnd = start + quoteTag.length;
        textarea.focus();
        this.el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      this.handleEvent("bbs-reply-form-clear", () => {
        const textarea = this.el.querySelector("textarea[name*='content']");
        if (textarea) {
          textarea.value = "";
        }
      });
    }
  };
  Hooks2.BBSQuotePopover = {
    mounted() {
      this.initPopovers();
    },
    updated() {
      this.initPopovers();
    },
    initPopovers() {
      if (!window.tippy)
        return;
      this.el.querySelectorAll("[data-bbs-popover]").forEach((el) => {
        if (el._tippy) {
          el._tippy.destroy();
        }
        const author = el.dataset.quoteAuthor || "Unknown";
        const excerpt = el.dataset.quoteExcerpt || "";
        const url = el.dataset.quoteUrl || "#";
        const wrap2 = document.createElement("div");
        wrap2.className = "bbs-popover";
        const strong = document.createElement("strong");
        strong.textContent = author;
        const p = document.createElement("p");
        p.textContent = excerpt;
        const a = document.createElement("a");
        a.textContent = "\u2197 go to post";
        if (/^\/bbs\//.test(url)) {
          a.href = url;
        }
        wrap2.append(strong, p, a);
        window.tippy(el, {
          content: wrap2,
          allowHTML: true,
          interactive: true,
          theme: "bbs",
          trigger: "click",
          placement: "top"
        });
      });
    }
  };
  Hooks2.LibraryCopyEntryLink = {
    mounted() {
      this.handleClick = async (e) => {
        e.preventDefault();
        const anchor = this.el.dataset.anchor;
        if (!anchor)
          return;
        const url = window.location.href.split("#")[0] + "#" + anchor;
        try {
          await navigator.clipboard.writeText(url);
          this.el.textContent = "copied!";
          clearTimeout(this.resetTimer);
          this.resetTimer = setTimeout(() => {
            this.el.textContent = "\xB6 copy link";
          }, 1500);
        } catch (err) {
          console.error("Failed to copy entry link:", err);
        }
      };
      this.el.addEventListener("click", this.handleClick);
    },
    destroyed() {
      clearTimeout(this.resetTimer);
      if (this.handleClick)
        this.el.removeEventListener("click", this.handleClick);
    }
  };
  Hooks2.BBSCopyLink = {
    mounted() {
      this.handleClick = async (e) => {
        var _a2;
        e.preventDefault();
        const postId = (_a2 = this.el.closest("[id^=post-]")) == null ? void 0 : _a2.id;
        if (postId) {
          const url = window.location.href.split("#")[0] + "#" + postId;
          try {
            await navigator.clipboard.writeText(url);
            const originalText = this.el.textContent;
            this.el.textContent = "Copied!";
            setTimeout(() => {
              this.el.textContent = originalText;
            }, 1500);
          } catch (err) {
            console.error("Failed to copy link:", err);
          }
        }
      };
      this.el.addEventListener("click", this.handleClick);
    },
    destroyed() {
      if (this.handleClick) {
        this.el.removeEventListener("click", this.handleClick);
      }
    }
  };
  Hooks2.BBSCopyQuote = {
    mounted() {
      this.handleClick = (e) => {
        e.preventDefault();
        this.pushEvent("copy_quote", { post_id: this.el.dataset.postId });
      };
      this.el.addEventListener("click", this.handleClick);
      this.handleEvent("bbs-copy-quote", async ({ text }) => {
        try {
          await navigator.clipboard.writeText(text);
          const originalText = this.el.textContent;
          this.el.textContent = "\u2713";
          setTimeout(() => {
            this.el.textContent = originalText;
          }, 1500);
        } catch (err) {
          console.error("Failed to copy quote:", err);
        }
      });
    },
    destroyed() {
      if (this.handleClick) {
        this.el.removeEventListener("click", this.handleClick);
      }
    }
  };
  Hooks2.ComposerKeepalive = {
    mounted() {
      this._active = false;
      this._onActivity = () => {
        this._active = true;
      };
      document.addEventListener("scroll", this._onActivity, { passive: true, capture: true });
      document.addEventListener("mousemove", this._onActivity, { passive: true });
      document.addEventListener("keydown", this._onActivity, { passive: true });
      this._interval = setInterval(() => {
        if (this._active) {
          this._active = false;
          this.pushEvent("keepalive", {});
        }
      }, 6e4);
    },
    destroyed() {
      clearInterval(this._interval);
      document.removeEventListener("scroll", this._onActivity, { capture: true });
      document.removeEventListener("mousemove", this._onActivity);
      document.removeEventListener("keydown", this._onActivity);
    }
  };
  Hooks2.NPCQuickSwitch = {
    mounted() {
      this._pins = this._loadPins();
      this._isOpen = false;
      this._focusedIdx = -1;
      this._filteredItems = [];
      this._modal = document.createElement("div");
      this._modal.className = "npc-qs-overlay";
      this._modal.style.display = "none";
      this._modal.innerHTML = `
      <div class="npc-qs-modal">
        <div class="npc-qs-header">
          <span class="npc-qs-title">Quick-switch NPC</span>
          <button class="npc-qs-close" type="button" aria-label="Close">\u2715</button>
        </div>
        <input class="npc-qs-search" type="text" placeholder="Search\u2026" autocomplete="off" spellcheck="false" />
        <div class="npc-qs-list"></div>
        <div class="npc-qs-footer">
          <button class="npc-qs-reset-btn" type="button">\u21BA Reset to Dragon basis</button>
        </div>
      </div>
    `;
      document.body.appendChild(this._modal);
      this._modal.querySelector(".npc-qs-reset-btn").addEventListener("click", () => {
        this.pushEvent("reset_to_dragon_basis", {});
        this._close();
      });
      this.el.addEventListener("click", () => this._open());
      this._modal.addEventListener("click", (e) => {
        if (e.target === this._modal)
          this._close();
      });
      this._modal.querySelector(".npc-qs-close").addEventListener("click", () => this._close());
      this._searchEl = this._modal.querySelector(".npc-qs-search");
      this._searchEl.addEventListener("input", () => {
        this._focusedIdx = -1;
        this._render();
      });
      this._handleKeydown = (e) => {
        if (!this._isOpen)
          return;
        if (e.key === "Escape") {
          e.preventDefault();
          this._close();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          this._moveFocus(1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          this._moveFocus(-1);
        } else if (e.key === "Enter") {
          e.preventDefault();
          this._selectFocused();
        }
      };
      document.addEventListener("keydown", this._handleKeydown);
    },
    updated() {
      if (this._isOpen)
        this._render();
    },
    destroyed() {
      this._modal.remove();
      document.removeEventListener("keydown", this._handleKeydown);
    },
    _loadPins() {
      try {
        return JSON.parse(localStorage.getItem("npc-pins") || "[]");
      } catch (e) {
        return [];
      }
    },
    _savePins() {
      localStorage.setItem("npc-pins", JSON.stringify(this._pins));
    },
    _getPresets() {
      try {
        return JSON.parse(this.el.dataset.presets || "[]");
      } catch (e) {
        return [];
      }
    },
    _open() {
      this._isOpen = true;
      this._focusedIdx = -1;
      this._modal.style.display = "flex";
      this._render();
      requestAnimationFrame(() => this._searchEl.focus());
    },
    _close() {
      this._isOpen = false;
      this._modal.style.display = "none";
      this._searchEl.value = "";
    },
    _render() {
      const query = this._searchEl.value.toLowerCase().trim();
      const presets = this._getPresets();
      const existingIds = new Set(presets.map((p) => p.id));
      this._pins = this._pins.filter((id) => existingIds.has(id));
      const pinSet = new Set(this._pins);
      const filtered = presets.filter((p) => {
        if (!query)
          return true;
        return (p.name || "").toLowerCase().includes(query) || (p.narrative_author_name || "").toLowerCase().includes(query);
      });
      const alpha = (a, b) => (a.name || "").localeCompare(b.name || "");
      const pinned = filtered.filter((p) => pinSet.has(p.id)).sort(alpha);
      const rest = filtered.filter((p) => !pinSet.has(p.id)).sort(alpha);
      this._filteredItems = [...pinned, ...rest];
      this._focusedIdx = Math.min(this._focusedIdx, this._filteredItems.length - 1);
      const listEl = this._modal.querySelector(".npc-qs-list");
      listEl.innerHTML = "";
      if (this._filteredItems.length === 0) {
        listEl.innerHTML = '<div class="npc-qs-empty">No NPCs found</div>';
        return;
      }
      const colorMap = { red: "#ef4444", green: "#22c55e", blue: "#3b82f6", white: "#e2e8f0", black: "#9ca3af", redacted: "#7c3aed" };
      let shownSep = false;
      this._filteredItems.forEach((preset, idx) => {
        const isPinned = pinSet.has(preset.id);
        if (!isPinned && !shownSep && pinned.length > 0) {
          shownSep = true;
          const sep = document.createElement("div");
          sep.className = "npc-qs-separator";
          listEl.appendChild(sep);
        }
        const item = document.createElement("button");
        item.type = "button";
        item.className = "npc-qs-item" + (isPinned ? " npc-qs-item--pinned" : "") + (idx === this._focusedIdx ? " npc-qs-item--focused" : "");
        item.dataset.idx = idx;
        const dotColor = colorMap[preset.color_category] || "#7c3aed";
        const authorName = preset.narrative_author_name || preset.name || "";
        const presetName = preset.name || "";
        const showSubname = authorName !== presetName && presetName;
        const avatarHtml = preset.avatar_path ? `<img src="${this._esc(preset.avatar_path)}" class="npc-qs-avatar" alt="" />` : `<div class="npc-qs-avatar npc-qs-avatar--placeholder"></div>`;
        item.innerHTML = `
        ${avatarHtml}
        <div class="npc-qs-item-text">
          <span class="npc-qs-item-author">${this._esc(authorName)}</span>
          ${showSubname ? `<span class="npc-qs-item-name">${this._esc(presetName)}</span>` : ""}
        </div>
        <span class="npc-qs-color-dot" style="background:${dotColor}"></span>
        <button type="button" class="npc-qs-pin-btn" data-preset-id="${preset.id}" title="${isPinned ? "Unpin" : "Pin"}">${isPinned ? "\u2605" : "\u2606"}</button>
      `;
        item.addEventListener("click", (e) => {
          if (e.target.closest(".npc-qs-pin-btn"))
            return;
          this._select(preset.id);
        });
        item.querySelector(".npc-qs-pin-btn").addEventListener("click", (e) => {
          e.stopPropagation();
          this._togglePin(preset.id);
        });
        listEl.appendChild(item);
      });
    },
    _moveFocus(dir) {
      const len = this._filteredItems.length;
      if (len === 0)
        return;
      if (this._focusedIdx === -1 && dir === -1) {
        this._focusedIdx = len - 1;
      } else {
        this._focusedIdx = (this._focusedIdx + dir + len) % len;
      }
      this._render();
      const focused = this._modal.querySelector(".npc-qs-item--focused");
      if (focused)
        focused.scrollIntoView({ block: "nearest" });
    },
    _selectFocused() {
      if (this._focusedIdx >= 0 && this._filteredItems[this._focusedIdx]) {
        this._select(this._filteredItems[this._focusedIdx].id);
      }
    },
    _select(id) {
      this.pushEvent("load_preset", { preset_id: String(id) });
      this._close();
    },
    _togglePin(id) {
      const idx = this._pins.indexOf(id);
      if (idx >= 0) {
        this._pins.splice(idx, 1);
      } else {
        this._pins.push(id);
      }
      this._savePins();
      this._render();
    },
    _esc(str) {
      return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
  };
  Hooks2.TagFilterInput = {
    mounted() {
      this.allTags = JSON.parse(this.el.dataset.allTags || "[]");
      this.datalist = document.getElementById(this.el.getAttribute("list"));
      this._onInput = () => this._updateOptions();
      this.el.addEventListener("input", this._onInput);
    },
    updated() {
      this.allTags = JSON.parse(this.el.dataset.allTags || "[]");
      this._updateOptions();
    },
    destroyed() {
      this.el.removeEventListener("input", this._onInput);
    },
    _updateOptions() {
      const value = this.el.value;
      const parts = value.split(",");
      const completedParts = parts.slice(0, -1).map((t) => t.trim()).filter((t) => t !== "");
      const currentToken = parts[parts.length - 1].trim().toLowerCase();
      const prefix = completedParts.length > 0 ? completedParts.join(", ") + ", " : "";
      const selectedLower = new Set(completedParts.map((t) => t.toLowerCase()));
      const matches = this.allTags.filter((tag) => {
        const tl = tag.toLowerCase();
        return tl.includes(currentToken) && !selectedLower.has(tl);
      });
      while (this.datalist.firstChild)
        this.datalist.removeChild(this.datalist.firstChild);
      matches.forEach((tag) => {
        const opt = document.createElement("option");
        opt.value = prefix + tag;
        this.datalist.appendChild(opt);
      });
    }
  };
  var csrfToken = document.querySelector("meta[name='csrf-token']").getAttribute("content");
  var liveSocket = new LiveSocket("/live", Socket, {
    dom: {
      onBeforeElUpdated(from, to) {
        if (from._x_dataStack) {
          window.Alpine.clone(from, to);
        }
        if (from._tippy && from.getAttribute("x-tooltip.raw") !== to.getAttribute("x-tooltip.raw")) {
          from._tippy.destroy();
        }
      },
      onNodeAdded(node) {
        if (window.Alpine && node.nodeType === 1) {
          window.Alpine.initTree(node);
        }
      }
    },
    params: { _csrf_token: csrfToken },
    hooks: Hooks2
  });
  import_topbar.default.config({ barColors: { 0: "#29d" }, shadowColor: "rgba(0, 0, 0, .3)" });
  window.addEventListener("phx:page-loading-start", (info) => import_topbar.default.show());
  window.addEventListener("phx:page-loading-stop", (info) => import_topbar.default.hide());
  liveSocket.connect();
  liveSocket.enableDebug();
  window.liveSocket = liveSocket;
})();
/**
 * @license MIT
 * topbar 1.0.0, 2021-01-06
 * https://buunguyen.github.io/topbar
 * Copyright (c) 2021 Buu Nguyen
 */
