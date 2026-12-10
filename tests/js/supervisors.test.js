/**
 * Both supervisors of an event must be shown, one below the other
 * (tab "Aufsicht", static/eventExams.html) resp. comma separated in the
 * one-line field of the exam list (static/examList.html).
 */
const {loadPage, waitFor} = require("./loadPage");

const EVENT_UUID = "11111111-1111-1111-1111-111111111111";
const routes = {
    "/events": [{
        event_uuid: EVENT_UUID,
        timestamp: "2099-01-01T10:00:00",
        rooms: ["H100"],
        supervisors: ["first@example.test", "second@example.test"],
        status: "open",
    }],
    "/exams": [],
};
const session = {email: "first@example.test", role: "teacher", access: "t", refresh: "t"};

const doms = [];
afterEach(() => {
    // stops the polling timers of the page scripts, so jest can exit
    doms.splice(0).forEach(dom => dom.window.close());
});

async function open(page, options) {
    const dom = await loadPage(page, options);
    doms.push(dom);
    return dom;
}

async function selectEvent(dom, selectId) {
    const {document, Event} = dom.window;
    const select = document.getElementById(selectId);
    await waitFor(() => select.querySelector(`option[value="${EVENT_UUID}"]`));
    select.value = EVENT_UUID;
    select.dispatchEvent(new Event("change"));
}

test("Aufsicht tab shows both supervisors, one per line", async () => {
    const dom = await open("eventExams.html", {routes, session});
    await selectEvent(dom, "dateSearch");

    const span = dom.window.document.getElementById("email");
    expect(span.textContent).toBe("first@example.test\nsecond@example.test");
    expect(dom.window.getComputedStyle(span).whiteSpace).toBe("pre-line");
});

test("exam list shows both supervisors comma separated in the input field", async () => {
    const dom = await open("examList.html", {routes, session});
    await selectEvent(dom, "event_uuid");

    const field = dom.window.document.getElementById("supervisor");
    expect(field.value).toBe("first@example.test, second@example.test");
});

test("an event without supervisors shows an empty field, not 'undefined'", async () => {
    const empty = {...routes, "/events": [{...routes["/events"][0], supervisors: []}]};
    const dom = await open("eventExams.html", {routes: empty, session});
    await selectEvent(dom, "dateSearch");

    expect(dom.window.document.getElementById("email").textContent).toBe("");
});
