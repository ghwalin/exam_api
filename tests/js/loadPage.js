/**
 * Test harness: loads one of the static pages (static/*.html) into jsdom and
 * runs its real scripts, with the network and the external libraries replaced:
 *  - fetch() is answered from the `routes` argument (no backend needed)
 *  - js/config.js (git-ignored, contains tenant ids) is replaced by a stub
 *  - external resources (CDN scripts, css) are not loaded
 *  - msal (login library) is a no-op stub
 */
const fs = require("fs");
const path = require("path");
const {JSDOM, ResourceLoader, VirtualConsole} = require("jsdom");

const STATIC_DIR = path.resolve(__dirname, "..", "..", "static");
const CONFIG_STUB = `
const API_URL = "http://api.test";
const MSALCONFIG = {};
const LOGINSCOPES = {scopes: []};
const GRAPHCONFIG = {};
`;

class LocalLoader extends ResourceLoader {
    fetch(url) {
        const {pathname, protocol} = new URL(url);
        if (protocol !== "file:" && !url.startsWith("http://localhost/")) return null;
        const file = path.join(STATIC_DIR, decodeURIComponent(pathname));
        if (!file.endsWith(".js")) return Promise.resolve(Buffer.from(""));
        if (path.basename(file) === "config.js") return Promise.resolve(Buffer.from(CONFIG_STUB));
        return Promise.resolve(fs.readFileSync(file));
    }
}

/**
 * @param page    file name in static/, e.g. "eventExams.html"
 * @param options.routes   {"/events": [...], ...} JSON bodies by URL path
 * @param options.session  sessionStorage entries, e.g. {email, role}
 * @returns {Promise<JSDOM>} resolves when the page and its scripts have loaded
 */
async function loadPage(page, {routes = {}, session = {}} = {}) {
    const html = fs.readFileSync(path.join(STATIC_DIR, page), "utf8");
    const virtualConsole = new VirtualConsole();   // keep test output quiet

    const dom = new JSDOM(html, {
        url: "http://localhost/" + page,
        runScripts: "dangerously",
        resources: new LocalLoader(),
        pretendToBeVisual: true,
        virtualConsole,
        beforeParse(window) {
            for (const [key, value] of Object.entries(session)) {
                window.sessionStorage.setItem(key, value);
            }
            window.msal = {
                PublicClientApplication: class {
                    handleRedirectPromise() { return Promise.resolve(null); }
                    getAllAccounts() { return []; }
                },
                LogLevel: {},
            };
            // jsdom does not implement innerText; map it to textContent
            Object.defineProperty(window.HTMLElement.prototype, "innerText", {
                get() { return this.textContent; },
                set(value) { this.textContent = value; },
            });
            window.fetch = async (url) => {
                const route = new URL(url).pathname;
                if (!(route in routes)) return {ok: false, status: 404};
                return {ok: true, status: 200, json: async () => routes[route], text: async () => JSON.stringify(routes[route])};
            };
        },
    });

    await new Promise(resolve => dom.window.addEventListener("load", resolve));
    return dom;
}

/** waits until condition() is true (the page scripts poll with timers) */
async function waitFor(condition, timeout = 3000) {
    const start = Date.now();
    while (!condition()) {
        if (Date.now() - start > timeout) throw new Error("waitFor: timeout");
        await new Promise(resolve => setTimeout(resolve, 20));
    }
}

module.exports = {loadPage, waitFor};
